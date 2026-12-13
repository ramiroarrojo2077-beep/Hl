#!/usr/bin/env python3
"""Firma un APK con los esquemas v1 (JAR) y v2 (APK Signature Scheme v2).

Reescribe el ZIP alineando las entradas sin comprimir (4 bytes; 4096 para .so),
igual que zipalign, y luego inserta el APK Signing Block.

Uso: apksign.py <entrada.apk> <salida.apk> <keystore.p12> <password> [alias]
"""
import base64, hashlib, struct, sys, zipfile, zlib
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import pkcs12, pkcs7

CHUNK = 1024 * 1024


def read_entries(path):
    """Devuelve (ZipInfo, bytes crudos comprimidos) por entrada, sin firmas previas."""
    out = []
    with open(path, "rb") as f, zipfile.ZipFile(path) as z:
        for info in z.infolist():
            n = info.filename
            if n.startswith("META-INF/") and (n.endswith((".SF", ".RSA", ".DSA", ".EC")) or n == "META-INF/MANIFEST.MF"):
                continue
            f.seek(info.header_offset)
            h = f.read(30)
            nlen, elen = struct.unpack("<HH", h[26:30])
            f.seek(info.header_offset + 30 + nlen + elen)
            out.append((info, f.read(info.compress_size)))
    return out


def wrap72(line):
    b = line.encode()
    if len(b) <= 70:
        return b + b"\r\n"
    res = b[:70] + b"\r\n"
    b = b[70:]
    while b:
        res += b" " + b[:69] + b"\r\n"
        b = b[69:]
    return res


def build_v1(entries, key, cert):
    import io
    sections = []
    man = b"Manifest-Version: 1.0\r\nCreated-By: 1.0 (The Deep apksign)\r\n\r\n"
    data = {}
    with zipfile.ZipFile(io.BytesIO(b"")) if False else _nullctx():
        pass
    for info, raw in entries:
        if info.filename.endswith("/"):
            continue
        content = raw if info.compress_type == 0 else zlib.decompress(raw, -15)
        d = base64.b64encode(hashlib.sha256(content).digest()).decode()
        sec = wrap72("Name: " + info.filename) + wrap72("SHA-256-Digest: " + d) + b"\r\n"
        sections.append((info.filename, sec))
        man += sec
    sf = (b"Signature-Version: 1.0\r\nCreated-By: 1.0 (Android)\r\n"
          + wrap72("SHA-256-Digest-Manifest: " + base64.b64encode(hashlib.sha256(man).digest()).decode())
          + b"X-Android-APK-Signed: 2\r\n\r\n")
    for name, sec in sections:
        sf += wrap72("Name: " + name) + wrap72("SHA-256-Digest: " + base64.b64encode(hashlib.sha256(sec).digest()).decode()) + b"\r\n"
    rsa = (pkcs7.PKCS7SignatureBuilder().set_data(sf).add_signer(cert, key, hashes.SHA256())
           .sign(serialization.Encoding.DER, [pkcs7.PKCS7Options.DetachedSignature, pkcs7.PKCS7Options.NoAttributes]))
    return [("META-INF/MANIFEST.MF", man), ("META-INF/CERT.SF", sf), ("META-INF/CERT.RSA", rsa)]


class _nullctx:
    def __enter__(self): return self
    def __exit__(self, *a): return False


def write_zip(entries, extra_files):
    """Escribe el ZIP alineado. Devuelve (bytes de entradas, bytes del directorio central, n)."""
    body = bytearray()
    cd = bytearray()
    items = []
    for info, raw in entries:
        items.append((info.filename, info.compress_type, info.CRC, raw, info.file_size, info.date_time, info.external_attr))
    for name, content in extra_files:
        c = zlib.compressobj(9, zlib.DEFLATED, -15)
        raw = c.compress(content) + c.flush()
        items.append((name, 8, zlib.crc32(content) & 0xFFFFFFFF, raw, len(content), (1980, 1, 1, 0, 0, 0), 0))
    for name, method, crc, raw, usize, dt, ext in items:
        nb = name.encode("utf-8")
        off = len(body)
        extra = b""
        if method == 0:
            align = 4096 if name.endswith(".so") else 4
            data_off = off + 30 + len(nb)
            pad = (-data_off) % align
            if pad:
                # campo extra de relleno (id 0xD935, como zipalign moderno) requiere >= 4 bytes
                while pad < 4:
                    pad += align
                extra = struct.pack("<HH", 0xD935, pad - 4) + b"\0" * (pad - 4)
        dtime = (dt[3] << 11) | (dt[4] << 5) | (dt[5] // 2)
        ddate = ((max(dt[0], 1980) - 1980) << 9) | (dt[1] << 5) | dt[2]
        flags = 0x800
        lh = struct.pack("<IHHHHHIIIHH", 0x04034B50, 20, flags, method, dtime, ddate, crc, len(raw), usize, len(nb), len(extra))
        body += lh + nb + extra + raw
        cd += struct.pack("<IHHHHHHIIIHHHHHII", 0x02014B50, 20, 20, flags, method, dtime, ddate, crc, len(raw), usize,
                          len(nb), 0, 0, 0, 0, ext, off) + nb
    return bytes(body), bytes(cd), len(items)


def eocd(n, cd_size, cd_off):
    return struct.pack("<IHHHHIIH", 0x06054B50, 0, 0, n, n, cd_size, cd_off, 0)


def chunk_digest(parts):
    digests = []
    for p in parts:
        for i in range(0, len(p), CHUNK):
            c = p[i:i + CHUNK]
            digests.append(hashlib.sha256(b"\xa5" + struct.pack("<I", len(c)) + c).digest())
    return hashlib.sha256(b"\x5a" + struct.pack("<I", len(digests)) + b"".join(digests)).digest()


def lp(b):
    return struct.pack("<I", len(b)) + b


def build_v2_block(body, cd, eocd_bytes, key, cert):
    digest = chunk_digest([body, cd, eocd_bytes])
    algo = 0x0103  # RSASSA-PKCS1-v1_5 + SHA2-256
    cert_der = cert.public_bytes(serialization.Encoding.DER)
    signed_data = lp(lp(struct.pack("<I", algo) + lp(digest))) + lp(lp(cert_der)) + lp(b"")
    sig = key.sign(signed_data, padding.PKCS1v15(), hashes.SHA256())
    pub = key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    signer = lp(signed_data) + lp(lp(struct.pack("<I", algo) + lp(sig))) + lp(pub)
    value = lp(lp(signer))
    pair = struct.pack("<Q", 4 + len(value)) + struct.pack("<I", 0x7109871A) + value
    size = len(pair) + 8 + 16
    return struct.pack("<Q", size) + pair + struct.pack("<Q", size) + b"APK Sig Block 42"


def main():
    src, dst, ks, pw = sys.argv[1:5]
    key, cert, _ = pkcs12.load_key_and_certificates(open(ks, "rb").read(), pw.encode())
    entries = read_entries(src)
    v1 = build_v1(entries, key, cert)
    body, cd, n = write_zip(entries, v1)
    # Para el digest v2, el offset del directorio central en EOCD apunta al inicio del bloque de firma (= len(body)).
    block = build_v2_block(body, cd, eocd(n, len(cd), len(body)), key, cert)
    with open(dst, "wb") as f:
        f.write(body + block + cd + eocd(n, len(cd), len(body) + len(block)))
    print("APK firmado (v1+v2):", dst)


if __name__ == "__main__":
    main()
