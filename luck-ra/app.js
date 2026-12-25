{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
// Progreso de p dentro del tramo [a, b]
const seg = (p, a, b) => (b <= a ? +(p >= a) : clamp((p - a) / (b - a)));
const inOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out = t => 1 - Math.pow(1 - t, 3);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RED = '#ff2f45', BLUE = '#69c3f2', INK = '#0b0b0e';

// Números repetibles, para que los dibujos salgan siempre iguales
function seeded(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mix(a, b, t) {
  const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const x = n(a), y = n(b);
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], t))).join(' ')})`;
}

/* ---------- Dibujos repetitivos ---------- */

function drawDetails() {
  let s = '';
  for (let x = 90; x < 540; x += 30) s += `<path d="M${x} 128V466"/>`;
  for (let y = 150; y < 470; y += 30) s += `<path d="M68 ${y}H532"/>`;
  $('.net').innerHTML = s;

  const penta = (cx, cy, r, rot) => 'M' + [0, 1, 2, 3, 4].map(i => {
    const a = rot + i * Math.PI * .4;
    return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join('L') + 'Z';
  const up = -Math.PI / 2;
  s = `<path d="${penta(300, 350, 50, up)}"/>`;
  for (let i = 0; i < 5; i++) {
    const a = up + i * Math.PI * .4, b = a + Math.PI * .2;
    const at = (r, g) => `${(300 + r * Math.cos(g)).toFixed(1)} ${(350 + r * Math.sin(g)).toFixed(1)}`;
    s += `<path fill="none" d="M${at(50, a)}L${at(100, a)}M${at(100, a)}L${at(112, b)}M${at(100, a)}L${at(112, a - Math.PI * .2)}"/>`;
    s += `<path d="M${at(112, b)}L${at(140, b - .26)}L${at(157, b - .2)}A158 158 0 0 1 ${at(157, b + .2)}L${at(140, b + .26)}Z"/>`;
  }
  $('.ball').innerHTML = s;

  s = '';
  for (const x of [44, 492]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) s += `<circle cx="${x + 8 + i * 24}" cy="${48 + j * 24}" r="8"/>`;
  $('.bulbs').innerHTML = s;

  s = '';
  for (let i = 0; i < 9; i++) {
    const x = 154 + i * 34, c = [RED, '#fff', BLUE][i % 3];
    s += `<path d="M${x} 374v-52c0-8 5-10 5-20v-10h10v10c0 10 5 12 5 20v52z" fill="${c}"/>`;
  }
  $('.bottles').innerHTML = s;

  s = '';
  for (let i = 0; i < 8; i++) {
    const t = 120 + i * 45, b = 72 + i * 57, c = i % 2 ? '#fff' : RED, d = i % 2 ? '#d3d9df' : '#c9152b';
    s += `<path d="M${t} 160h45L${b + 57} 250H${b}z" fill="${c}"/><path d="M${b} 250h57v12a28.5 28.5 0 0 1-57 0z" fill="${d}"/>`;
  }
  $('.awning').innerHTML = s;

  $('.knobs').innerHTML = [0, 1, 2, 3, 4].map(i => `<circle cx="${196 + i * 40}" cy="277" r="12"/>`).join('') + `<circle cx="446" cy="277" r="7" fill="${RED}"/>`;
  s = '';
  for (let x = 184; x < 460; x += 14) s += `<path d="M${x} 326V518"/>`;
  $('.grille').innerHTML = s;
  s = '';
  for (let y = 84; y < 330; y += 24) s += `<path d="M286 ${y}h30"/>`;
  $('.frets').innerHTML = s;

  s = '';
  for (let i = 0; i < 25; i++) {
    const h = 40 + 280 * Math.abs(Math.sin(i * .9) * Math.cos(i * .37));
    s += `<rect x="${i * 16 + 3}" y="${(200 - h / 2).toFixed(0)}" width="10" height="${h.toFixed(0)}" rx="5"/>`;
  }
  $('.wave').innerHTML = s;
}

/* ---------- Escenas ---------- */

const draw = {};

// Portada: un campo rojo con las letras caladas, que crecen hasta mostrar todo
{
  const cv = $('.cut'), c = cv.getContext('2d'), stage = $('.stage'), shade = $('.shade'), hint = $('.hint');
  let w, h, dpr, lines, size, focus;
  const font = s => `900 expanded ${s}px Archivo, "Arial Black", sans-serif`;
  function fit() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    lines = w / h < .75 ? ['LU', 'CK', 'RA'] : w / h < 2.3 ? ['LUCK', 'RA'] : ['LUCK RA'];
    c.font = font(100);
    const wide = Math.max(...lines.map(t => c.measureText(t).width));
    size = Math.min(100 * w * .92 / wide, h * .66 / (lines.length * .74 + (lines.length - 1) * .1));
    // Punto de fuga: el palo de la L, para que el zoom termine dentro de la letra
    c.font = font(size);
    const m = c.measureText(lines[0]).width, gap = size * .84;
    const y0 = h * .49 + size * .36 - (lines.length - 1) * gap / 2;
    const stem = c.measureText('L').width * .24;
    focus = { x: w / 2 - m / 2 + stem, y: y0 - size * .36, y0, gap };
  }
  draw.hero = p => {
    const z = calm ? 0 : seg(p, .04, .66), k = Math.pow(calm ? 1 : 90, inOut(z) * z);
    const gone = z >= 1 || (calm && p > .5);
    cv.style.visibility = gone ? 'hidden' : 'visible';
    if (!gone) {
      const t = out(clamp(z * 1.5));
      const cx = lerp(focus.x, w / 2, t), cy = lerp(focus.y, h / 2, t);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = RED; c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-out';
      c.translate(cx, cy); c.scale(k, k); c.translate(-focus.x, -focus.y);
      c.font = font(size); c.textAlign = 'center';
      lines.forEach((t, i) => c.fillText(t, w / 2, focus.y0 + i * focus.gap));
    }
    shade.style.opacity = lerp(.12, 0, seg(p, .1, .6));
    hint.style.opacity = 1 - seg(p, .03, .14);
    if (!calm) stage.style.transform = `scale(${lerp(1.25, 1, out(seg(p, 0, .8))).toFixed(4)})`;
  };
  draw.hero.fit = fit;
}

// Palabras que se encienden
{
  const el = $('.words p');
  el.innerHTML = el.textContent.trim().split(/\s+/).map(t => `<span>${t}</span>`).join(' ');
  const sp = $$('span', el);
  draw.words = p => {
    const n = seg(p, .06, .82) * (sp.length + 3);
    sp.forEach((s, i) => { s.style.opacity = lerp(.14, 1, clamp((n - i) / 3)).toFixed(3); });
  };
}

// Antes: cuatro cuadros que se relevan
{
  const pin = $('.before .pin'), steps = $$('.step').map(el => ({
    el, copy: $('.copy', el), art: $('.art', el),
    spin: $('[data-spin]', el), sway: $('[data-sway]', el), rise: $$('[data-rise]', el),
  }));
  const bg = [BLUE, '#ffffff', '#eef2f5', '#69c3f2'];
  bg[1] = '#ffd9dd';
  const n = steps.length;
  draw.before = p => {
    const at = clamp(p * n, 0, n - .001), i = Math.floor(at), f = at - i;
    pin.style.background = i < n - 1 ? mix(bg[i], bg[i + 1], seg(f, .78, 1)) : bg[i];
    steps.forEach((s, j) => {
      const enter = j ? seg(at, j - .1, j + .14) : 1, leave = j < n - 1 ? seg(at, j + .74, j + .92) : 0;
      const v = enter * (1 - leave), on = v > 0;
      s.el.style.visibility = on ? 'visible' : 'hidden';
      if (!on) return;
      const m = calm ? 0 : 1, a = 1 - out(enter), b = leave * leave, local = clamp(at - j, 0, 1);
      s.copy.style.opacity = v.toFixed(3);
      s.copy.style.transform = `translate3d(0,${((a * 70 - b * 70) * m).toFixed(1)}px,0)`;
      s.art.style.opacity = clamp(v * 1.4).toFixed(3);
      s.art.style.transform = `translate3d(${((a * 40 - b * 30) * m).toFixed(2)}%,0,0) rotate(${((a * 10 - b * 8) * m).toFixed(2)}deg) scale(${(1 - (a * .12 + b * .1) * m).toFixed(3)})`;
      if (s.spin) s.spin.style.transform = `rotate(${(local * 260 * m).toFixed(1)}deg)`;
      if (s.sway) s.sway.style.transform = `rotate(${(Math.sin(local * 7) * 5 * m).toFixed(2)}deg)`;
      s.rise.forEach((r, k) => {
        const e = j ? out(seg(at, j - .06 + k * .07, j + .16 + k * .07)) : 1;
        r.style.transform = `translate3d(0,${(-(1 - e) * r.dataset.rise * 2.2 * m).toFixed(1)}px,0)`;
      });
    });
  };
}

// Años: cuentakilómetros
{
  const pin = $('.years .pin'), box = $('.odo'), notes = $$('.notes article');
  const years = [2017, 2021, 2022], bg = [INK, BLUE, RED], fg = ['#ffffff', INK, INK];
  box.innerHTML = '<i></i>'.repeat(4);
  const cols = $$('i', box);
  cols.forEach(c => { c.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => `<b>${d}</b>`).join(''); });
  draw.years = p => {
    const s = seg(p, 0, .92) * 2.999, i = Math.min(2, Math.floor(s)), f = i < 2 ? inOut(seg(s - i, .62, 1)) : 0;
    const j = Math.min(2, i + 1), y = lerp(years[i], years[j], f);
    pin.style.background = mix(bg[i], bg[j], f);
    pin.style.color = mix(fg[i], fg[j], f);
    [1000, 100, 10, 1].forEach((u, k) => {
      // Cada rueda gira solo cuando la de su derecha pasa por el 9, como un cuentakilómetros
      let d = Math.floor(y / u) % 10;
      const rest = (y % u) / u;
      d += u === 1 ? y % 1 : Math.max(0, (rest * 10 - 9 - (u > 10 ? .9 : 0)));
      cols[k].style.transform = `translate3d(0,${(-d).toFixed(3)}em,0)`;
    });
    notes.forEach((n, k) => {
      const e = k ? seg(s, k - .16, k + .06) : 1, l = k < 2 ? seg(s, k + .56, k + .74) : 0, m = calm ? 0 : 40;
      n.style.opacity = (e * (1 - l)).toFixed(3);
      n.style.transform = `translate3d(0,${((1 - out(e)) * m - l * m).toFixed(1)}px,0)`;
    });
  };
}

// Discos: el scroll vertical mueve la fila hacia el costado
{
  const track = $('.track'), covers = $$('.cover');
  let run = 0;
  draw.side = p => {
    track.style.transform = `translate3d(${(-run * seg(p, .03, .97)).toFixed(1)}px,0,0)`;
    if (calm) return;
    covers.forEach(c => {
      const q = (c.x0 - run * p) / innerWidth - .3;
      c.style.transform = `perspective(1100px) rotateY(${(clamp(q, -1, 1) * -26).toFixed(2)}deg)`;
    });
  };
  draw.side.fit = () => {
    run = Math.max(0, track.scrollWidth - innerWidth);
    covers.forEach(c => { c.x0 = c.parentElement.offsetLeft; });
  };
}

// Hoy: la foto crece de tarjeta a pantalla completa
{
  const ph = $('.photo');
  draw.now = p => {
    const t = calm ? 1 : inOut(seg(p, 0, .52)), wide = innerWidth >= innerHeight, k = 1 - t;
    ph.style.clipPath = `inset(${(15 * k).toFixed(2)}% ${((wide ? 8 : 16) * k).toFixed(2)}% ${(12 * k).toFixed(2)}% ${((wide ? 58 : 16) * k).toFixed(2)}% round ${(36 * k).toFixed(1)}px)`;
    if (!calm && ph.firstElementChild) ph.firstElementChild.style.transform = `scale(${lerp(1.22, 1, out(seg(p, 0, 1))).toFixed(4)})`;
  };
}

/* ---------- 3D ---------- */

function makeGL(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  return r;
}

function initDisc() {
  const cv = $('.disc .gl'), pin = $('.disc .pin'), tags = $$('.tags li');
  const gl = makeGL(cv);
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 60);

  // Estudio de luces suaves que se refleja en el vinilo
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x16161a);
  const soft = (x, y, z, sx, sy, k, col = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  soft(-6, 7, 3, 5, 5, 9); soft(7, 5, -4, 3, 7, 6); soft(0, 9, -6, 9, 2, 5); soft(5, 3, 8, 6, 1.2, 4); soft(-8, 1, -5, 2, 6, 3, 0xbfe6ff);
  const pm = new THREE.PMREMGenerator(gl);
  scene.environment = pm.fromScene(room, .02).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-3, 6, 4); scene.add(key);

  // Surcos: relieve a lo largo del radio
  const g = document.createElement('canvas'); g.width = 4; g.height = 2048;
  const gc = g.getContext('2d'), rnd = seeded(7);
  for (let y = 0; y < 2048; y++) {
    const band = [420, 700, 985, 1260, 1540].some(b => Math.abs(y - b) < 7);
    const v = band ? 150 : 90 + (y % 4 < 2 ? 90 : 0) + rnd() * 40;
    gc.fillStyle = `rgb(${v},${v},${v})`; gc.fillRect(0, y, 4, 1);
  }
  const groove = new THREE.CanvasTexture(g); groove.anisotropy = 8;

  const R = 2, T = .035;
  const prof = [[.07, T], [.72, T], [.74, T * .8], [R - .05, T * .8], [R - .02, T], [R, 0], [R - .02, -T], [.07, -T]].map(a => new THREE.Vector2(...a));
  const body = new THREE.LatheGeometry(prof, 160);
  // El surco se mapea según el radio real, no según el largo del perfil
  const pos = body.attributes.position, uv = body.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, Math.hypot(pos.getX(i), pos.getZ(i)) / R);
  const vinyl = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0f, roughness: .34, metalness: .15, bumpMap: groove, bumpScale: 1.2, anisotropy: .85, clearcoat: .35, clearcoatRoughness: .22, side: THREE.DoubleSide });

  const label = (title, sub, bg, fg) => {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 1024, 1024);
    x.strokeStyle = fg; x.lineWidth = 5; x.beginPath(); x.arc(512, 512, 470, 0, 7); x.stroke();
    x.fillStyle = fg; x.textAlign = 'center';
    let s = 150; do { x.font = `900 expanded ${s}px Archivo, "Arial Black", sans-serif`; s -= 4; } while (x.measureText(title).width > 760);
    x.fillText(title, 512, 340);
    x.font = '600 58px Archivo, Arial, sans-serif'; x.fillText(sub, 512, 740);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: .75, envMapIntensity: .7, transparent: true });
  };
  const disk = new THREE.RingGeometry(.07, .7, 96);
  const names = [['PIANO', 'tunga-tunga', RED, '#ffffff'], ['BAJO', 'el pulso', BLUE, INK], ['ACORDEÓN', 'la melodía', '#ffffff', INK], ['VIOLÍN', 'la respuesta', INK, '#ffffff']];
  const all = new THREE.Group(), discs = [];
  names.forEach(n => {
    const d = new THREE.Group();
    d.add(new THREE.Mesh(body, vinyl));
    const l = new THREE.Mesh(disk, label(...n)); l.rotation.x = -Math.PI / 2; l.position.y = T + .003; d.add(l);
    d.label = l; discs.push(d); all.add(d);
  });
  const hit = new THREE.Mesh(disk, label('LA MOROCHA', 'Luck Ra, BM', RED, '#ffffff'));
  hit.rotation.x = -Math.PI / 2; hit.position.y = T + .006; discs[0].add(hit);
  scene.add(all);

  const v = new THREE.Vector3(), edge = new THREE.Vector3();
  let w, h, tall, spin = 0, last = 0;
  draw.disc = (p, now) => {
    const dt = Math.min(50, now - last); last = now;
    const intro = out(seg(p, 0, .2)), ex = inOut(seg(p, .18, .32)) * (1 - inOut(seg(p, .48, .6)));
    const face = inOut(seg(p, .56, .72)), dive = inOut(seg(p, .74, .9));
    if (!calm) spin += dt * .0009 * (1 - ex * .85) * (1 + face * 1.4);
    hit.material.opacity = seg(p, .5, .58); hit.visible = hit.material.opacity > 0;
    discs.forEach((d, i) => {
      d.position.y = (1.5 - i) * lerp(.075, tall ? 1.3 : .98, ex);
      d.rotation.y = spin + i * .5 * ex;
    });
    // De perfil al inicio, tres cuartos al separarse, de frente al final
    all.rotation.x = lerp(lerp(.95, .42, ex), Math.PI / 2 - .12, face) - (1 - intro) * .5;
    all.rotation.z = lerp(-.12, 0, Math.max(face, ex));
    const base = tall ? 13.2 : 10.4;
    all.position.set(tall ? -1.15 * ex : -.9 * ex, lerp(lerp(-.62, tall ? .35 : .42, ex), lerp(tall ? -1 : -1.45, 0, dive), face), 0);
    cam.position.set(0, 0, lerp(lerp(base, base * (tall ? 1.36 : 1.14), ex), 2.1, dive));
    cam.lookAt(0, 0, 0);
    // La cámara entra en la etiqueta roja hasta llenar la pantalla
    pin.style.background = dive > .5 ? mix('#ffffff', RED, seg(dive, .7, 1)) : '#ffffff';
    cv.style.opacity = 1 - seg(p, .82, .9);
    gl.render(scene, cam);
    const op = seg(ex, .72, 1);
    tags.forEach((t, i) => {
      t.style.opacity = op;
      if (!op) return;
      v.set(0, 0, 0); discs[i].getWorldPosition(v); v.project(cam);
      edge.set(all.position.x + R, 0, 0).project(cam);
      const x = tall ? (edge.x * .5 + .5) * w + 8 : (edge.x * .5 + .5) * w + 34;
      const y = (-v.y * .5 + .5) * h - t.offsetHeight / 2;
      t.style.transform = `translate3d(${Math.min(x, w - t.offsetWidth - 14).toFixed(1)}px,${y.toFixed(1)}px,0)`;
    });
  };
  draw.disc.live = true;
  draw.disc.fit = () => {
    w = pin.clientWidth; h = pin.clientHeight; tall = w / h < .9;
    gl.setSize(w, h, false); cam.aspect = w / h;
    cam.fov = tall ? 42 : 32; cam.updateProjectionMatrix();
  };
}

function initVelez() {
  const cv = $('.velez .gl'), pin = $('.velez .pin'), num = $('.count b');
  const gl = makeGL(cv);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .1, 400);
  scene.fog = new THREE.Fog(0x07070c, 60, 210);
  const N = 40000, r = seeded(1910), P = new Float32Array(N * 3), A = new Float32Array(N), C = new Float32Array(N * 3);
  const cols = [[1, 1, 1], [1, .93, .86], [.62, .86, 1], [1, .42, .48]];
  // 15.000 en el campo y 25.000 en las tribunas
  for (let i = 0; i < N; i++) {
    let x, y, z;
    if (i < 15000) { x = (r() - .5) * 62; z = -26 + Math.pow(r(), .85) * 66; y = 1.6 + r() * .5; }
    else {
      const row = Math.floor(r() * 34), a = lerp(-.16, 1.16, r()) * Math.PI, q = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 3.2) + Math.pow(Math.abs(Math.sin(a)), 3.2), 1 / 3.2);
      const gap = row > 15 ? 3 : 0;
      x = Math.cos(a) * q * (38 + row * .95 + gap); z = 4 + Math.sin(a) * q * (42 + row * .95 + gap);
      y = 3 + row * .72 + gap * 1.3 + r() * .25;
    }
    P.set([x, y, z], i * 3);
    // La ola de luces arranca cerca del escenario
    A[i] = clamp((z + 30) / 130 * .72 + r() * .3, 0, .985);
    const k = r(); C.set(cols[k < .6 ? 0 : k < .8 ? 1 : k < .92 ? 2 : 3], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('at', new THREE.BufferAttribute(A, 1));
  geo.setAttribute('tint', new THREE.BufferAttribute(C, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { on: { value: 0 }, t: { value: 0 }, s: { value: 1 } },
    vertexShader: `attribute float at;attribute vec3 tint;uniform float on,t,s;varying vec3 c;varying float a;
      void main(){float l=smoothstep(at,at+.02,on);float tw=.72+.28*sin(t*1.7+at*900.);
      vec3 q=position;q.x+=sin(t*1.3+at*300.)*.12*l;vec4 m=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;
      gl_PointSize=clamp(s*mix(.42,.62,l)/-m.z,1.5,s*.03);c=mix(vec3(.36,.44,.72),tint,l);a=mix(.5,tw,l);}`,
    fragmentShader: `varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);float k=smoothstep(.5,0.,d);gl_FragColor=vec4(c*(k*1.35),a*k);}`,
  });
  scene.add(new THREE.Points(geo, mat));

  // Escenario
  const box = (x, y, z, a, b, c, col) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), new THREE.MeshBasicMaterial({ color: col, fog: false })); m.position.set(x, y, z); scene.add(m); return m; };
  box(0, 1.4, -36, 46, 2.8, 12, 0x15151c); box(0, 20.6, -38, 48, 1.1, 2, 0x2a2a34);
  box(-23.4, 10, -38, 1, 21, 2, 0x2a2a34); box(23.4, 10, -38, 1, 21, 2, 0x2a2a34);
  const scr = document.createElement('canvas'); scr.width = 1024; scr.height = 420;
  const sc = scr.getContext('2d'); sc.fillStyle = RED; sc.fillRect(0, 0, 1024, 420);
  sc.fillStyle = '#fff'; sc.textAlign = 'center';
  let fs = 260; do { sc.font = `900 expanded ${fs}px Archivo, "Arial Black", sans-serif`; fs -= 6; } while (sc.measureText('LUCK RA').width > 940);
  sc.fillText('LUCK RA', 512, 210 + fs * .37);
  const tex = new THREE.CanvasTexture(scr); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(36, 14.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }));
  screen.position.set(0, 11.8, -38); scene.add(screen);

  const beams = [];
  const bm = c => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, k: { value: 0 } },
    vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float h;uniform vec3 c;uniform float k;void main(){gl_FragColor=vec4(c,1.)*pow(h,2.2)*k;}' });
  for (let i = 0; i < 10; i++) {
    const L = 60, g = new THREE.ConeGeometry(3.4, L, 24, 1, true); g.translate(0, -L / 2, 0);
    const m = new THREE.Mesh(g, bm(i % 2 ? BLUE : RED)); m.position.set(-20 + i * 4.44, 20.4, -36.5); m.i = i; beams.push(m); scene.add(m);
  }

  let shown = -1;
  const look = new THREE.Vector3();
  draw.velez = (p, now) => {
    const on = seg(p, .26, .64), t = calm ? 0 : now / 1000;
    mat.uniforms.on.value = on * 1.02; mat.uniforms.t.value = t;
    screen.material.opacity = seg(p, .22, .34);
    beams.forEach(b => {
      b.material.uniforms.k.value = .62 * seg(p, .22, .4);
      b.rotation.set(-1.02 + Math.sin(t * .5 + b.i) * .13, 0, (b.i - 4.5) * .085 + Math.sin(t * .7 + b.i * 1.3) * .12);
    });
    // Vista aérea, bajada hasta el público y plano final contra el escenario
    const a = calm ? 1 : inOut(seg(p, .02, .6)), b = calm ? 0 : inOut(seg(p, .6, 1)), far = cam.aspect < .9 ? 1.25 : 1;
    cam.position.set(lerp(lerp(46, 0, a), 0, b), lerp(lerp(92, 34, a), 7.5, b) * far, lerp(lerp(86, 78, a), 30, b) * far);
    look.set(0, lerp(lerp(0, 13, a), 11, b) - (cam.aspect < .9 ? 9 * a : 0), lerp(-2, -30, a)); cam.lookAt(look);
    const n = Math.round(on * N / 50) * 50;
    if (n !== shown) { shown = n; num.textContent = n.toLocaleString('es-AR'); }
    gl.render(scene, cam);
  };
  draw.velez.live = true;
  draw.velez.fit = () => {
    const w = pin.clientWidth, h = pin.clientHeight;
    gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .9 ? 62 : 46; cam.updateProjectionMatrix();
    mat.uniforms.s.value = Math.min(h, w * 1.3) * gl.getPixelRatio();
  };
}

/* ---------- Motor de scroll ---------- */

const scenes = $$('[data-scene]').map(el => ({
  el, name: el.dataset.scene, last: -1,
  fades: $$('[data-in]', el).map(n => ({ n, r: n.dataset.in.split(',').map(Number) })),
}));
const bar = $('nav .bar'), links = $$('nav .links a'), targets = links.map(a => $(a.getAttribute('href')));
let sy = scrollY, prev = 0, ends = [], total = 1, dirty = true, current = -1;

function measure() {
  const y = scrollY;
  scenes.forEach(s => {
    const b = s.el.getBoundingClientRect();
    s.top = b.top + y; s.h = b.height; s.view = s.el.firstElementChild.clientHeight;
    draw[s.name]?.fit?.(); s.last = -1;
  });
  ends = targets.map(t => t.getBoundingClientRect().top + y);
  total = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  dirty = true;
}

function frame(now) {
  requestAnimationFrame(frame);
  const y = scrollY, dt = Math.min(64, now - prev); prev = now;
  // Suaviza la rueda del mouse sin secuestrar el scroll nativo
  sy = calm || Math.abs(y - sy) > innerHeight * 3 ? y : sy + (y - sy) * (1 - Math.exp(-dt / 85));
  if (Math.abs(y - sy) < .3) sy = y;
  for (const s of scenes) {
    if (sy + innerHeight < s.top - 80 || sy > s.top + s.h + 80) continue;
    const p = clamp((sy - s.top) / Math.max(1, s.h - s.view)), fn = draw[s.name];
    if (p === s.last && !fn?.live && !dirty) continue;
    s.last = p;
    fn?.(p, now);
    for (const { n, r } of s.fades) {
      const a = seg(p, r[0], r[1]), b = r[3] > r[2] ? seg(p, r[2], r[3]) : 0, m = calm ? 0 : 1;
      n.style.opacity = (a * (1 - b)).toFixed(3);
      n.style.transform = `translate3d(0,${((1 - out(a)) * 50 * m - b * 50 * m).toFixed(1)}px,0)`;
    }
  }
  bar.style.transform = `scaleX(${clamp(sy / total).toFixed(4)})`;
  let c = -1; ends.forEach((t, i) => { if (y >= t - innerHeight * .4) c = i; });
  if (c !== current) {
    current = c;
    const row = links[0].parentElement;
    row.scrollLeft = c < 0 ? 0 : links[c].offsetLeft - row.offsetLeft - row.clientWidth / 2 + links[c].offsetWidth / 2;
    links.forEach((a, i) => { a.classList.toggle('on', i === c); if (i === c) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  dirty = false;
}

/* ---------- Arranque ---------- */

drawDetails();

const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.awards h2,.t,.listen h2').forEach(n => { n.classList.add('rise'); seen.observe(n); });

const fonts = document.fonts ? Promise.race([
  Promise.all([document.fonts.load('900 expanded 100px Archivo', 'LUCK RA'), document.fonts.load('600 58px Archivo')]),
  new Promise(r => setTimeout(r, 2500)),
]).catch(() => {}) : Promise.resolve();

measure();
requestAnimationFrame(frame);
fonts.then(() => {
  // Sin WebGL la historia se lee igual: solo faltan las dos escenas 3D
  for (const init of [initDisc, initVelez]) { try { init(); } catch (e) { console.warn('Escena 3D no disponible', e); } }
  if (!draw.velez) $('.count b').textContent = '40.000';
  if (!draw.disc) { $('.tags').classList.add('flat'); }
  measure();
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(measure, 120); });
addEventListener('load', measure);
}
