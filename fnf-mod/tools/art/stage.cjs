// Escenario "Arena de la Montaña" en capas (parallax), con el mismo estilo de tinta que Kairo.
// Exporta funciones que devuelven SVG; render_extras.cjs las rasteriza.
const K = require('./kairo.cjs');

const INK = '#1d141b';
const f1 = (v) => v.toFixed(1);
const poly = (pts) => 'M' + pts.map((p) => `${f1(p[0])},${f1(p[1])}`).join(' L') + ' Z';

// Línea "a mano": puntos con un poco de temblor.
function wobble(pts, amp, seed) {
  const r = K.mulberry(seed);
  return pts.map(([x, y]) => [x + (r() - 0.5) * amp, y + (r() - 0.5) * amp]);
}

// Silueta de cordillera: devuelve path cerrado hacia abajo.
function ridge(seed, w, baseY, amp, step, jag, bottom) {
  const rnd = K.mulberry(seed);
  const pts = [];
  for (let x = -40; x <= w + 40; x += step) {
    const y = baseY - amp * (0.5 + 0.5 * Math.sin(x / (w / 3.1) + seed) * Math.cos(x / (w / 7.3) + seed * 2)) - rnd() * jag;
    pts.push([x, y]);
  }
  pts.push([w + 40, bottom], [-40, bottom]);
  return { d: poly(pts), pts };
}

// Nube dibujada: grupo de bultos con luz arriba y sombra abajo.
function cloud(cx, cy, w, seed, light, mid, dark, opacity = 1) {
  const r = K.mulberry(seed);
  const n = 5 + Math.floor(r() * 3);
  let base = '', top = '';
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = cx - w / 2 + t * w;
    const rad = w * (0.12 + 0.1 * Math.sin(t * Math.PI)) * (0.85 + r() * 0.3);
    const y = cy - rad * 0.35 * Math.sin(t * Math.PI);
    base += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rad)}"/>`;
    top += `<circle cx="${f1(x - rad * 0.15)}" cy="${f1(y - rad * 0.22)}" r="${f1(rad * 0.78)}"/>`;
  }
  const flat = `<rect x="${f1(cx - w / 2)}" y="${f1(cy)}" width="${f1(w)}" height="${f1(w * 0.09)}" rx="${f1(w * 0.045)}"/>`;
  return `<g opacity="${opacity}">
    <g fill="${dark}">${base}${flat}</g>
    <g fill="${mid}" transform="translate(0,-6)">${base}</g>
    <g fill="${light}" transform="translate(0,-10)">${top}</g>
  </g>`;
}

// ---------------------------------------------------------------------------
// 1. Cielo (scroll 0.1)
// ---------------------------------------------------------------------------
function skySVG(W, H) {
  const rnd = K.mulberry(42);
  let stars = '';
  for (let i = 0; i < 220; i++) {
    const x = rnd() * W, y = rnd() * H * 0.42, r = 0.8 + rnd() * 2.4;
    const op = (0.25 + rnd() * 0.65) * (1 - y / (H * 0.5));
    stars += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="#fff6e8" opacity="${op.toFixed(2)}"/>`;
    if (r > 2.7) stars += `<path d="M${f1(x - 9)},${f1(y)} L${f1(x + 9)},${f1(y)} M${f1(x)},${f1(y - 9)} L${f1(x)},${f1(y + 9)}" stroke="#fff6e8" stroke-width="1.4" opacity="${(op * 0.8).toFixed(2)}"/>`;
  }
  const sunX = W * 0.5, sunY = H * 0.74;
  let clouds = '';
  const cl = [
    [0.12, 0.5, 700], [0.34, 0.42, 520], [0.7, 0.47, 820], [0.9, 0.4, 480],
    [0.22, 0.63, 900], [0.58, 0.6, 640], [0.84, 0.66, 760], [0.45, 0.7, 520],
  ];
  cl.forEach(([fx, fy, w], i) => {
    const near = fy > 0.58;
    clouds += cloud(W * fx, H * fy, w, 300 + i, near ? '#ffc79a' : '#f59bb0', near ? '#f08a83' : '#c45f93', near ? '#b24a6e' : '#7a3a78', near ? 0.95 : 0.8);
  });
  // Bandas finas que cruzan el sol.
  let bands = '';
  for (let i = 0; i < 5; i++) {
    const y = sunY - 120 + i * 62, w = 900 - Math.abs(i - 2) * 160;
    bands += `<rect x="${f1(sunX - w / 2 + (i % 2 ? 80 : -60))}" y="${f1(y)}" width="${f1(w)}" height="${10 + (i % 3) * 4}" rx="7" fill="#ff8f6a" opacity="0.75"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#140b2b"/><stop offset="0.3" stop-color="#341650"/>
        <stop offset="0.5" stop-color="#7d2a68"/><stop offset="0.64" stop-color="#d24f6b"/>
        <stop offset="0.78" stop-color="#ff8f5e"/><stop offset="1" stop-color="#ffd38c"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#fff2cf" stop-opacity="1"/><stop offset="0.25" stop-color="#ffd27a" stop-opacity="0.85"/>
        <stop offset="0.6" stop-color="#ff8a5c" stop-opacity="0.35"/><stop offset="1" stop-color="#ff6a5c" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    ${stars}
    <ellipse cx="${sunX}" cy="${sunY}" rx="1100" ry="760" fill="url(#glow)"/>
    <circle cx="${sunX}" cy="${sunY}" r="190" fill="#fff0c4"/>
    <circle cx="${sunX}" cy="${sunY}" r="190" fill="none" stroke="#ffd98f" stroke-width="18" opacity="0.7"/>
    ${bands}
    ${clouds}
  </svg>`;
}

// ---------------------------------------------------------------------------
// 2. Montañas lejanas con pagoda (scroll 0.25)
// ---------------------------------------------------------------------------
function pagoda(x, y, s, fill, light) {
  // Torre de 3 pisos con techos curvos (silueta lejana, ventanas encendidas).
  let g = '';
  const floors = [[0, 120, 70], [70, 96, 58], [128, 74, 46]];
  floors.forEach(([dy, w, h], i) => {
    const by = -dy;
    g += `<rect x="${-w / 2 + 14}" y="${by - h}" width="${w - 28}" height="${h}" fill="${fill}"/>`;
    g += `<rect x="${-8}" y="${by - h + 18}" width="16" height="${h - 30}" fill="#ffcf7a" opacity="0.9"/>`;
    const rw = w * 0.82;
    g += `<path d="M${-rw},${by - h + 6} Q${-rw * 0.5},${by - h - 4} 0,${by - h - 24} Q${rw * 0.5},${by - h - 4} ${rw},${by - h + 6} L${rw * 0.7},${by - h + 14} L${-rw * 0.7},${by - h + 14} Z" fill="${fill}"/>`;
    g += `<path d="M${-rw},${by - h + 6} Q${-rw * 0.5},${by - h - 4} 0,${by - h - 24}" stroke="${light}" stroke-width="3" fill="none" opacity="0.7"/>`;
  });
  g += `<rect x="-3" y="-232" width="6" height="40" fill="${fill}"/>`;
  return `<g transform="translate(${x},${y}) scale(${s})">${g}</g>`;
}

function farSVG(W, H) {
  const r1 = ridge(3, W, 700, 360, 50, 50, H);
  const r2 = ridge(11, W, 860, 300, 40, 40, H);
  const r3 = ridge(19, W, 1040, 200, 32, 28, H);
  // Pico más alto para la pagoda (cerca del centro-izquierda).
  let peakX = W * 0.38, peakY = 1e9;
  for (const [x, y] of r2.pts) if (x > W * 0.3 && x < W * 0.46 && y < peakY) { peakY = y; peakX = x; }
  // Cascada lejana.
  const fallX = W * 0.66;
  let fall = '';
  for (let i = 0; i < 4; i++) fall += `<rect x="${f1(fallX + i * 9)}" y="760" width="5" height="${300 + i * 40}" fill="#f4c6d8" opacity="${0.35 + i * 0.1}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a7a" stop-opacity="0"/><stop offset="1" stop-color="#ff9a7a" stop-opacity="0.35"/></linearGradient></defs>
    <path d="${r1.d}" fill="#9a4a80"/>
    <path d="${r1.d}" fill="url(#haze)"/>
    ${fall}
    <path d="${r2.d}" fill="#73366f"/>
    ${pagoda(peakX, peakY + 8, 1.1, '#4a2050', '#c46a8e')}
    <path d="${r3.d}" fill="#52245a"/>
    <rect y="${H - 260}" width="${W}" height="260" fill="url(#haze)"/>
  </svg>`;
}

// ---------------------------------------------------------------------------
// 3. Acantilados cercanos con pinos y rocas flotantes (scroll 0.5)
// ---------------------------------------------------------------------------
function pine(x, y, h, fill, edge) {
  let g = `<rect x="${f1(x - h * 0.03)}" y="${f1(y - h * 0.2)}" width="${f1(h * 0.06)}" height="${f1(h * 0.22)}" fill="${edge}"/>`;
  for (let i = 0; i < 4; i++) {
    const ty = y - h * 0.15 - i * h * 0.2, w = h * (0.42 - i * 0.08);
    g += `<path d="M${f1(x - w)},${f1(ty)} Q${f1(x)},${f1(ty - h * 0.05)} ${f1(x + w)},${f1(ty)} L${f1(x)},${f1(ty - h * 0.32)} Z" fill="${fill}" stroke="${edge}" stroke-width="3"/>`;
  }
  return g;
}

function floatingRock(x, y, s, seed) {
  const r = K.mulberry(seed);
  const bottom = wobble([[-130, 0], [130, 0], [96, 44], [40, 150 + r() * 40], [-10, 96], [-80, 70]], 10, seed);
  const top = wobble([[-138, 2], [138, 2], [112, -22], [-104, -26]], 6, seed + 1);
  return `<g transform="translate(${x},${y}) scale(${s})">
    <path d="${poly(bottom)}" fill="#3a2142" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M-60,30 L-20,60 L10,120" stroke="#5a3462" stroke-width="10" fill="none" stroke-linecap="round"/>
    <path d="${poly(top)}" fill="#7d9a5c" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M-100,-14 L90,-16" stroke="#a8c47a" stroke-width="6" stroke-linecap="round"/>
    <path d="M30,2 L32,${80 + r() * 60}" stroke="#bfe2f0" stroke-width="6" opacity="0.7"/>
  </g>`;
}

function midSVG(W, H) {
  const left = wobble([[-40, 260], [180, 230], [360, 300], [520, 420], [640, 560], [700, 760], [760, H], [-40, H]], 14, 5);
  const right = wobble([[W + 40, 220], [W - 240, 250], [W - 420, 330], [W - 560, 470], [W - 660, 640], [W - 720, H], [W + 40, H]], 14, 6);
  const base = ridge(27, W, 980, 120, 30, 22, H);
  let trees = '';
  const rT = K.mulberry(71);
  for (let i = 0; i < 9; i++) trees += pine(40 + i * 70 + rT() * 30, 280 + i * 14 + rT() * 30, 150 + rT() * 90, '#2a1636', INK);
  for (let i = 0; i < 9; i++) trees += pine(W - 60 - i * 70 - rT() * 30, 250 + i * 18 + rT() * 30, 150 + rT() * 90, '#2a1636', INK);
  for (let i = 0; i < 26; i++) {
    const x = 700 + i * ((W - 1400) / 25) + rT() * 30;
    trees += pine(x, 990 - 40 * Math.sin(i), 90 + rT() * 60, '#3a1d45', '#24122c');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <path d="${base.d}" fill="#3d1c48"/>
    <path d="${poly(left)}" fill="#2f1638" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M60,420 L180,520 L240,700 M300,380 L420,520" stroke="#4a2656" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="${poly(right)}" fill="#2f1638" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M${W - 120},400 L${W - 260},520 L${W - 300},720" stroke="#4a2656" stroke-width="12" fill="none" stroke-linecap="round"/>
    ${trees}
    ${floatingRock(W * 0.3, 300, 1.0, 81)}${floatingRock(W * 0.72, 210, 1.25, 82)}
    ${floatingRock(W * 0.5, 120, 0.55, 83)}${floatingRock(W * 0.86, 520, 0.6, 84)}${floatingRock(W * 0.16, 620, 0.5, 85)}
  </svg>`;
}

// ---------------------------------------------------------------------------
// 4. Templo detrás de la arena (scroll 0.85)
// ---------------------------------------------------------------------------
function kiEmblem(cx, cy, r, color, ink) {
  // Emblema de Kairo: círculo con dos trazos de ki (como su marca bajo el ojo).
  return `<g>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${r * 0.16}"/>
    <path d="M${cx - r * 0.45},${cy - r * 0.15} L${cx + r * 0.35},${cy - r * 0.42} M${cx - r * 0.35},${cy + r * 0.32} L${cx + r * 0.45},${cy + r * 0.05}" stroke="${color}" stroke-width="${r * 0.2}" stroke-linecap="round"/>
    ${ink ? `<circle cx="${cx}" cy="${cy}" r="${r * 1.08}" fill="none" stroke="${ink}" stroke-width="3"/>` : ''}
  </g>`;
}

function templeSVG(outW, outH) {
  const W = 2600, H = 1000; // diseño; se escala al tamaño de salida
  const cx = W / 2, ground = H - 40;
  const stone = '#b7a29a', stoneDark = '#857069', roof = '#3a2a4a', roofLight = '#5d4a72';
  const col = (x) => `
    <rect x="${x - 48}" y="${ground - 560}" width="96" height="560" fill="${stone}" stroke="${INK}" stroke-width="8"/>
    <rect x="${x + 14}" y="${ground - 560}" width="34" height="560" fill="${stoneDark}"/>
    <rect x="${x - 66}" y="${ground - 40}" width="132" height="40" fill="${stoneDark}" stroke="${INK}" stroke-width="8"/>
    <rect x="${x - 60}" y="${ground - 590}" width="120" height="36" fill="${stoneDark}" stroke="${INK}" stroke-width="8"/>`;
  const banner = (x, top, len) => `
    <path d="M${x - 46},${top} L${x + 46},${top} L${x + 46},${top + len} L${x},${top + len - 40} L${x - 46},${top + len} Z" fill="#c8243a" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M${x + 20},${top} L${x + 20},${top + len - 22}" stroke="#8e1527" stroke-width="18" opacity="0.7"/>
    <rect x="${x - 46}" y="${top}" width="92" height="14" fill="#f2b950" stroke="${INK}" stroke-width="5"/>
    ${kiEmblem(x, top + 90, 28, '#f2b950')}`;
  const roofPath = `M${cx - 760},${ground - 600} Q${cx - 520},${ground - 610} ${cx - 400},${ground - 700} L${cx + 400},${ground - 700} Q${cx + 520},${ground - 610} ${cx + 760},${ground - 600} L${cx + 640},${ground - 640} L${cx - 640},${ground - 640} Z`;
  // Escalones laterales y muros bajos.
  const wall = (x0, x1) => `<path d="M${x0},${ground} L${x0},${ground - 150} L${x1},${ground - 150} L${x1},${ground} Z" fill="${stoneDark}" stroke="${INK}" stroke-width="7"/>
    <path d="M${x0},${ground - 150} L${x1},${ground - 150}" stroke="${stone}" stroke-width="10"/>`;
  // Faroles colgando del techo.
  const lantern = (x, y) => `<path d="M${x},${ground - 640} L${x},${y - 34}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="${x}" cy="${y}" rx="34" ry="42" fill="#ff7a45" stroke="${INK}" stroke-width="6"/>
    <ellipse cx="${x - 8}" cy="${y - 6}" rx="16" ry="24" fill="#ffd27a"/>
    <rect x="${x - 22}" y="${y - 50}" width="44" height="12" fill="${roof}" stroke="${INK}" stroke-width="4"/>
    <rect x="${x - 22}" y="${y + 38}" width="44" height="12" fill="${roof}" stroke="${INK}" stroke-width="4"/>
    <circle cx="${x}" cy="${y}" r="110" fill="url(#lglow)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${W} ${H}">
    <defs><radialGradient id="lglow"><stop offset="0" stop-color="#ffc070" stop-opacity="0.5"/><stop offset="1" stop-color="#ff9050" stop-opacity="0"/></radialGradient></defs>
    ${wall(40, cx - 620)}${wall(cx + 620, W - 40)}
    <rect x="${cx - 560}" y="${ground - 600}" width="1120" height="46" fill="${stoneDark}" stroke="${INK}" stroke-width="7"/>
    ${col(cx - 520)}${col(cx + 520)}
    <path d="${roofPath}" fill="${roof}" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M${cx - 740},${ground - 604} Q${cx - 520},${ground - 614} ${cx - 400},${ground - 690}" stroke="${roofLight}" stroke-width="8" fill="none"/>
    <rect x="${cx - 420}" y="${ground - 760}" width="840" height="64" fill="${stone}" stroke="${INK}" stroke-width="8"/>
    <rect x="${cx - 420}" y="${ground - 712}" width="840" height="16" fill="${stoneDark}"/>
    ${kiEmblem(cx, ground - 728, 22, '#c8243a')}
    ${banner(cx - 330, ground - 640, 300)}${banner(cx + 330, ground - 640, 300)}
    ${lantern(cx - 150, ground - 520)}${lantern(cx + 150, ground - 520)}
  </svg>`;
}

// ---------------------------------------------------------------------------
// 5. Público de monjes (bopper, 4 frames)
// ---------------------------------------------------------------------------
function crowdFrame(W, H, frame) {
  const bob = [0, 9, 13, 5][frame];
  const rnd = K.mulberry(12);
  let g = '';
  const people = 15;
  for (let i = 0; i < people; i++) {
    const x = 90 + i * ((W - 180) / (people - 1)) + (rnd() - 0.5) * 40;
    const tall = 0.9 + rnd() * 0.25;
    const lag = i % 2 ? bob : [0, 4, 11, 11][frame]; // dos grupos un poco desfasados
    const y = H - 6 + lag * 0.5;
    const robe = ['#3d2a52', '#5a2d3e', '#2f3a5a', '#55303f'][i % 4];
    const robeLight = ['#56406e', '#7a4055', '#46557a', '#704052'][i % 4];
    const h = 210 * tall;
    const hx = 0, hy = -h * 0.86 - lag * 0.35, hr = 27 * tall;
    const cheer = i % 3 === 0;
    const armUp = cheer ? `<path d="M30,${f1(-h * 0.6)} Q${f1(52 + lag * 0.6)},${f1(-h * 0.8)} ${f1(46 + lag)},${f1(-h * 1.02 - lag)}" stroke="${robe}" stroke-width="20" fill="none" stroke-linecap="round"/>
        <path d="M30,${f1(-h * 0.6)} Q${f1(52 + lag * 0.6)},${f1(-h * 0.8)} ${f1(46 + lag)},${f1(-h * 1.02 - lag)}" stroke="${INK}" stroke-width="26" fill="none" stroke-linecap="round" opacity="0" />
        <circle cx="${f1(46 + lag)}" cy="${f1(-h * 1.04 - lag)}" r="12" fill="#e0b08a" stroke="${INK}" stroke-width="4"/>` : '';
    g += `<g transform="translate(${f1(x)},${f1(y)})">
      <path d="M-58,0 Q-52,${f1(-h * 0.62)} -26,${f1(-h * 0.76)} L26,${f1(-h * 0.76)} Q52,${f1(-h * 0.62)} 58,0 Z" fill="${robe}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M-26,${f1(-h * 0.76)} Q-40,${f1(-h * 0.5)} -44,0" stroke="${robeLight}" stroke-width="10" fill="none" opacity="0.7"/>
      <path d="M-24,${f1(-h * 0.76)} L0,${f1(-h * 0.42)} L24,${f1(-h * 0.76)}" fill="none" stroke="#f2b950" stroke-width="6"/>
      ${armUp}
      <circle cx="${hx}" cy="${f1(hy)}" r="${f1(hr)}" fill="#e0b08a" stroke="${INK}" stroke-width="6"/>
      <path d="M${f1(-hr * 0.45)},${f1(hy - 2)} l8,0 M${f1(hr * 0.15)},${f1(hy - 2)} l8,0" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      <path d="M${f1(-hr * 0.25)},${f1(hy + hr * 0.4)} q${f1(hr * 0.3)},${f1(cheer ? 10 : 4)} ${f1(hr * 0.55)},0" stroke="${INK}" stroke-width="4" fill="${cheer ? '#7a2a3a' : 'none'}"/>
      <path d="M${f1(-hr * 0.95)},${f1(hy - hr * 0.2)} Q0,${f1(hy - hr * 1.5)} ${f1(hr * 0.95)},${f1(hy - hr * 0.2)}" fill="none" stroke="#c9946f" stroke-width="5" opacity="0.6"/>
    </g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${g}</svg>`;
}

// ---------------------------------------------------------------------------
// 6. Piso de la arena (scroll 1.0)
// ---------------------------------------------------------------------------
function floorSVG(W, H, top) {
  const rnd = K.mulberry(99);
  const cx = W / 2;
  let tiles = '';
  const rows = [[top + 4, top + 90], [top + 90, top + 196], [top + 196, top + 320], [top + 320, top + 470]];
  rows.forEach(([y0, y1], r) => {
    const n = 18 + r * 2;
    const s0 = 1 + r * 0.16, s1 = 1 + (r + 1) * 0.16;
    const half = W * 0.42;
    for (let i = 0; i < n; i++) {
      const a = -half + (2 * half) * i / n, b = -half + (2 * half) * (i + 1) / n;
      const pts = [[cx + a * s0, y0], [cx + b * s0, y0], [cx + b * s1, y1], [cx + a * s1, y1]];
      const shade = ['#a58c83', '#9b8279', '#ad948a'][(i * 7 + r * 3) % 3];
      tiles += `<path d="${poly(pts)}" fill="${shade}" stroke="#2a1d26" stroke-width="5"/>`;
      if (rnd() < 0.3) tiles += `<path d="M${f1(cx + (a + b) / 2 * s0)},${f1(y0 + 10)} l${f1(rnd() * 40 - 20)},${f1((y1 - y0) * 0.4)} l${f1(rnd() * 30 - 15)},${f1((y1 - y0) * 0.3)}" stroke="#4a3540" stroke-width="4" fill="none" opacity="0.7"/>`;
    }
  });
  // Círculo de combate con el emblema dorado (en perspectiva).
  const ringY = top + 150;
  const ring = `<g transform="translate(${cx},${ringY}) scale(1,0.26)">
      <circle r="560" fill="none" stroke="#c8243a" stroke-width="34" opacity="0.85"/>
      <circle r="500" fill="none" stroke="#f2b950" stroke-width="10"/>
      ${kiEmblem(0, 0, 200, '#f2b950')}
    </g>`;
  // Borde frontal de la plataforma (muro con moldura dorada).
  const edgeY = top + 470;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e5560"/><stop offset="1" stop-color="#2a1a26"/></linearGradient>
      <linearGradient id="surf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb47a" stop-opacity="0.35"/><stop offset="0.4" stop-color="#ffb47a" stop-opacity="0"/></linearGradient>
    </defs>
    <path d="M-20,${top} L${W + 20},${top} L${W + 20},${H} L-20,${H} Z" fill="url(#wall)" stroke="${INK}" stroke-width="8"/>
    ${tiles}
    <rect x="-20" y="${top}" width="${W + 40}" height="${edgeY - top}" fill="url(#surf)"/>
    ${ring}
    <rect x="-20" y="${top - 4}" width="${W + 40}" height="14" fill="#cdb2a6" stroke="${INK}" stroke-width="5"/>
    <rect x="-20" y="${edgeY}" width="${W + 40}" height="26" fill="#f2b950" stroke="${INK}" stroke-width="7"/>
    <rect x="-20" y="${edgeY + 26}" width="${W + 40}" height="${H - edgeY}" fill="#3a2430"/>
    ${Array.from({ length: Math.ceil(W / 260) }, (_, i) => `<rect x="${i * 260 + 20}" y="${edgeY + 60}" width="200" height="120" fill="#4a2f3c" stroke="${INK}" stroke-width="5"/>`).join('')}
  </svg>`;
}

// ---------------------------------------------------------------------------
// 7. Braseros y fuego animado (8 frames)
// ---------------------------------------------------------------------------
function brazierSVG(W, H) {
  const cx = W / 2, b = H - 8;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <path d="M${cx - 60},${b} L${cx - 36},${b - 150} L${cx + 36},${b - 150} L${cx + 60},${b} Z" fill="#6b5560" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M${cx + 14},${b - 150} L${cx + 30},${b}" stroke="#4a3540" stroke-width="18"/>
    <path d="M${cx - 110},${b - 150} L${cx + 110},${b - 150} L${cx + 80},${b - 220} L${cx - 80},${b - 220} Z" fill="#3a2a4a" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <rect x="${cx - 112}" y="${b - 168}" width="224" height="18" fill="#f2b950" stroke="${INK}" stroke-width="5"/>
    <rect x="${cx - 76}" y="${b - 24}" width="152" height="24" fill="#4a3540" stroke="${INK}" stroke-width="6"/>
  </svg>`;
}

function fireFrame(W, H, frame) {
  const cx = W / 2, b = H - 10;
  const t = frame / 8 * Math.PI * 2;
  const tongue = (dx, h, w, ph, col) => {
    const sway = Math.sin(t + ph) * w * 0.35;
    const tipX = cx + dx + sway * 1.4, tipY = b - h * (0.88 + 0.12 * Math.sin(t * 2 + ph));
    return `<path d="M${f1(cx + dx - w)},${b} Q${f1(cx + dx - w * 0.9 + sway * 0.5)},${f1(b - h * 0.5)} ${f1(tipX)},${f1(tipY)} Q${f1(cx + dx + w * 0.9 + sway * 0.5)},${f1(b - h * 0.45)} ${f1(cx + dx + w)},${b} Z" fill="${col}"/>`;
  };
  let s = `<defs><radialGradient id="fg${frame}"><stop offset="0" stop-color="#ffb060" stop-opacity="0.45"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient></defs>`;
  s += `<circle cx="${cx}" cy="${b - 70}" r="${f1(170 + 12 * Math.sin(t))}" fill="url(#fg${frame})"/>`;
  s += tongue(-34, 150, 40, 0.0, '#e2402e') + tongue(30, 170, 44, 1.7, '#e2402e') + tongue(0, 230, 56, 3.1, '#ff6a2e');
  s += tongue(-14, 160, 34, 4.2, '#ff9a3d') + tongue(16, 130, 28, 5.3, '#ffc24a') + tongue(0, 90, 22, 2.2, '#fff0a8');
  const sp = K.mulberry(500 + frame);
  for (let i = 0; i < 5; i++) {
    const x = cx + (sp() - 0.5) * 140, y = b - 180 - sp() * 140;
    s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(3 + sp() * 4)}" fill="#ffd27a" opacity="${(0.5 + sp() * 0.5).toFixed(2)}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g stroke="${INK}" stroke-width="0">${s}</g></svg>`;
}

// ---------------------------------------------------------------------------
// 8. Primer plano: rocas oscuras en las esquinas (scroll 1.3, por delante de todo)
// ---------------------------------------------------------------------------
function foregroundSVG(W, H) {
  const left = wobble([[-30, H + 20], [-30, H - 300], [120, H - 360], [260, H - 300], [420, H - 180], [520, H - 40], [560, H + 20]], 16, 31);
  const right = wobble([[W + 30, H + 20], [W + 30, H - 340], [W - 160, H - 400], [W - 320, H - 300], [W - 470, H - 150], [W - 560, H + 20]], 16, 32);
  const grass = (x0, n, seed) => {
    const r = K.mulberry(seed);
    let g = '';
    for (let i = 0; i < n; i++) {
      const x = x0 + i * 26 + r() * 10, h = 60 + r() * 70;
      g += `<path d="M${f1(x)},${H} Q${f1(x + 10)},${f1(H - h * 0.6)} ${f1(x + 18 + r() * 20)},${f1(H - h)}" stroke="#1a0f1e" stroke-width="10" fill="none" stroke-linecap="round"/>`;
    }
    return g;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <path d="${poly(left)}" fill="#1a0f1e"/>
    <path d="M60,${H - 300} L200,${H - 320}" stroke="#3a2340" stroke-width="12" stroke-linecap="round"/>
    <path d="${poly(right)}" fill="#1a0f1e"/>
    <path d="M${W - 80},${H - 330} L${W - 240},${H - 330}" stroke="#3a2340" stroke-width="12" stroke-linecap="round"/>
    ${grass(480, 8, 41)}${grass(W - 760, 9, 42)}
  </svg>`;
}

module.exports = { skySVG, farSVG, midSVG, templeSVG, crowdFrame, floorSVG, brazierSVG, fireFrame, foregroundSVG };
