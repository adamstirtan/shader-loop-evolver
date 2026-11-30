const PATTERNS = ['Ooze waves', 'Grid cells', 'Voronoi', 'Rings', 'Blobs', 'Interference'];
const COORDS = ['Normal', 'Kaleidoscope', 'Tunnel', 'Mirror grid', 'Polar'];
const GENE_COUNT = 18;
const POPULATION_SIZE = 12;

const vertexSource = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;

const fragmentSource = `
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_pattern;
uniform float u_coord;
uniform float u_density;
uniform float u_scale;
uniform float u_warp;
uniform float u_noiseAmt;
uniform float u_twist;
uniform float u_contrast;
uniform float u_glow;
uniform float u_paletteShift;
uniform float u_paletteRange;
uniform float u_seed;
uniform float u_edge;
uniform float u_vignette;
uniform float u_grain;
uniform float u_symmetry;
uniform float u_palettePreset;
uniform vec3 u_customA;
uniform vec3 u_customB;
uniform vec3 u_customC;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.55;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.52; }
  return v;
}
vec2 rot(vec2 p, float a) { float c = cos(a); float s = sin(a); return mat2(c, -s, s, c) * p; }
vec2 coordTransform(vec2 p, float t) {
  if (u_coord < 0.5) return p;
  if (u_coord < 1.5) {
    float seg = floor(4.0 + u_symmetry * 8.0);
    float a = atan(p.y, p.x);
    float r = length(p);
    float slice = 6.28318 / seg;
    a = mod(a, slice);
    a = abs(a - slice * 0.5);
    return vec2(cos(a), sin(a)) * r;
  }
  if (u_coord < 2.5) {
    float a = atan(p.y, p.x) / 3.14159;
    float r = -log(max(length(p), 0.001));
    return vec2(a * 2.0, r * 0.75 + t * 0.25);
  }
  if (u_coord < 3.5) {
    vec2 q = abs(fract(p * (1.5 + u_scale * 2.0)) - 0.5);
    return q * 3.0 - 0.75;
  }
  return vec2(atan(p.y, p.x) * 1.2, length(p) * 2.0);
}
vec3 palette(float t) {
  float x = fract(t + u_paletteShift);
  if (u_palettePreset > 7.5) {
    vec3 ab = mix(u_customA, u_customB, smoothstep(0.0, 0.55, x));
    return mix(ab, u_customC, smoothstep(0.45, 1.0, x));
  }
  vec3 a = vec3(0.52, 0.48, 0.55);
  vec3 b = vec3(0.48, 0.50, 0.48) * (0.55 + u_paletteRange);
  vec3 d = vec3(0.0, 0.18, 0.42);
  if (u_palettePreset > 0.5 && u_palettePreset < 1.5) { d = vec3(0.55, 0.42, 0.18); }
  else if (u_palettePreset > 1.5 && u_palettePreset < 2.5) { d = vec3(0.0, 0.28, 0.58); }
  else if (u_palettePreset > 2.5 && u_palettePreset < 3.5) { d = vec3(0.72, 0.05, 0.35); }
  else if (u_palettePreset > 3.5 && u_palettePreset < 4.5) { d = vec3(0.22, 0.62, 0.05); }
  else if (u_palettePreset > 4.5 && u_palettePreset < 5.5) { a = vec3(0.72, 0.68, 0.74); b *= 0.55; d = vec3(0.1, 0.32, 0.55); }
  else if (u_palettePreset > 5.5 && u_palettePreset < 6.5) { a = vec3(0.55); b = vec3(0.45); d = vec3(0.0); }
  else if (u_palettePreset > 6.5) { a = vec3(0.42, 0.24, 0.58); b = vec3(0.52, 0.36, 0.48) * (0.7 + u_paletteRange * 0.5); d = vec3(0.78, 0.08, 0.46); }
  return a + b * cos(6.28318 * (x + d));
}
float voronoi(vec2 p, float t) {
  vec2 ip = floor(p); vec2 fp = fract(p);
  float f1 = 8.0; float f2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = hash2(ip + g + u_seed);
      o = 0.5 + 0.42 * sin(t * 1.0 + 6.28318 * o);
      float d = length(g + o - fp);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
    }
  }
  return f2 - f1;
}
float field(vec2 p, float t) {
  vec2 q = coordTransform(p, t);
  q = rot(q, u_twist * 1.8 + sin(t * 0.5) * 0.08 * u_twist);
  q.x += sin(q.y * 2.1 + t * 1.0 + u_seed) * 0.18 * u_warp;
  q.y += cos(q.x * 1.7 - t * 0.5) * 0.12 * u_warp;
  float n = fbm(q * (1.1 + u_scale) + vec2(u_seed, -u_seed * 0.7));
  float h = 0.0;
  if (u_pattern < 0.5) {
    float waves = sin(q.x * 1.4 + q.y * u_density + n * 5.5 * u_noiseAmt + t * 1.5);
    float ribbons = sin(q.y * u_density * 0.72 - q.x * 2.2 + n * 4.0 - t * 1.0);
    h = waves * 0.65 + ribbons * 0.35;
  } else if (u_pattern < 1.5) {
    vec2 gp = q * (2.0 + u_density * 0.45);
    vec2 cell = abs(fract(gp) - 0.5);
    float line = min(cell.x, cell.y);
    float box = max(cell.x, cell.y);
    float pulse = sin(t * 1.0 + hash(floor(gp) + u_seed) * 6.28318);
    h = smoothstep(0.02, 0.16 + u_edge * 0.18, line) * 0.8 + box * 0.35 + pulse * 0.18 + n * 0.25 * u_noiseAmt;
  } else if (u_pattern < 2.5) {
    float v = voronoi(q * (1.6 + u_density * 0.28), t);
    h = smoothstep(0.0, 0.22 + u_edge * 0.25, v) * 1.4 - 0.45 + n * 0.35 * u_noiseAmt;
  } else if (u_pattern < 3.5) {
    float r = length(q);
    float a = atan(q.y, q.x);
    h = sin(r * u_density * 1.6 - t * 1.5 + sin(a * (3.0 + u_symmetry * 7.0) + t * 0.5) * (0.4 + u_warp));
  } else if (u_pattern < 4.5) {
    float blobs = fbm(q * (1.4 + u_scale * 1.5) + vec2(sin(t * 0.5), cos(t * 1.0)) * 0.25 + u_seed);
    h = smoothstep(0.32, 0.72, blobs + sin(t * 1.0 + q.x) * 0.04) * 1.6 - 0.8;
  } else {
    float a = sin(dot(q, vec2(1.0, 0.35)) * u_density + t * 1.5);
    float b = sin(dot(q, vec2(-0.7, 1.0)) * u_density * 0.83 - t * 1.0);
    float c = sin(length(q) * u_density * 0.9 + n * 3.0 * u_noiseAmt + t * 0.5);
    h = (a + b + c) / 3.0;
  }
  return h;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_resolution) / min(u_resolution.x, u_resolution.y);
  float t = mod(u_time, 12.566370614359172);
  float h = field(uv, t);
  float e = 0.035;
  float hx = field(uv + vec2(e, 0.0), t) - h;
  float hy = field(uv + vec2(0.0, e), t) - h;
  vec3 normal = normalize(vec3(-hx * (4.0 + u_contrast * 7.0), -hy * (4.0 + u_contrast * 7.0), 1.0));
  vec3 lightDir = normalize(vec3(0.35, 0.55, 0.85));
  float diffuse = clamp(dot(normal, lightDir) * 0.5 + 0.5, 0.0, 1.0);
  float spec = pow(clamp(dot(reflect(-lightDir, normal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 18.0 + u_edge * 55.0);
  float fresnel = pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.2);
  vec3 col = palette(h * (0.18 + u_paletteRange * 0.22) + diffuse * 0.42 + uv.y * 0.06);
  col *= 0.3 + diffuse * (0.65 + u_contrast * 0.65);
  col += spec * vec3(1.0, 0.98, 0.92) * (0.35 + u_glow);
  col += fresnel * palette(h * 0.2 + 0.55) * u_glow * 0.75;
  col += pow(clamp(1.0 - abs(h), 0.0, 1.0), 7.0) * vec3(0.35, 0.75, 1.0) * u_glow * 0.3;
  float vignette = smoothstep(1.55, 0.25, length(uv));
  col *= 1.0 - u_vignette * 0.35 + vignette * u_vignette * 0.35;
  col += (hash(gl_FragCoord.xy + floor(t * 24.0)) - 0.5) * 0.05 * u_grain;
  gl_FragColor = vec4(col, 1.0);
}
`;

function makeRenderer(canvas) {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true });
  if (!gl) throw new Error('WebGL unavailable');
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const names = ['u_resolution','u_time','u_pattern','u_coord','u_density','u_scale','u_warp','u_noiseAmt','u_twist','u_contrast','u_glow','u_paletteShift','u_paletteRange','u_seed','u_edge','u_vignette','u_grain','u_symmetry','u_palettePreset','u_customA','u_customB','u_customC'];
  const uniforms = Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)]));
  return {
    draw(genome, time) {
      const g = decode(genome);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uniforms.u_resolution, canvas.width, canvas.height);
      gl.uniform1f(uniforms.u_time, time * g.speed);
      gl.uniform1f(uniforms.u_pattern, g.pattern);
      gl.uniform1f(uniforms.u_coord, g.coord);
      gl.uniform1f(uniforms.u_density, g.density);
      gl.uniform1f(uniforms.u_scale, g.scale);
      gl.uniform1f(uniforms.u_warp, g.warp);
      gl.uniform1f(uniforms.u_noiseAmt, g.noiseAmt);
      gl.uniform1f(uniforms.u_twist, g.twist);
      gl.uniform1f(uniforms.u_contrast, g.contrast);
      gl.uniform1f(uniforms.u_glow, g.glow);
      gl.uniform1f(uniforms.u_paletteShift, g.paletteShift);
      gl.uniform1f(uniforms.u_paletteRange, g.paletteRange);
      gl.uniform1f(uniforms.u_seed, g.seed);
      gl.uniform1f(uniforms.u_edge, g.edge);
      gl.uniform1f(uniforms.u_vignette, g.vignette);
      gl.uniform1f(uniforms.u_grain, g.grain);
      gl.uniform1f(uniforms.u_symmetry, g.symmetry);
      gl.uniform1f(uniforms.u_palettePreset, Number(palettePresetInput.value));
      gl.uniform3fv(uniforms.u_customA, hexToRgb(customAInput.value));
      gl.uniform3fv(uniforms.u_customB, hexToRgb(customBInput.value));
      gl.uniform3fv(uniforms.u_customC, hexToRgb(customCInput.value));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  };
}

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function randomGenome() { return Array.from({ length: GENE_COUNT }, () => Math.random()); }
function decode(genome) {
  const g = genome.map(clamp01);
  return {
    pattern: Math.min(PATTERNS.length - 1, Math.floor(g[0] * PATTERNS.length)),
    coord: Math.min(COORDS.length - 1, Math.floor(g[1] * COORDS.length)),
    density: 2 + g[2] * 14,
    scale: g[3] * 2,
    warp: g[4] * 2.2,
    noiseAmt: g[5] * 1.6,
    twist: g[6] * 2 - 1,
    contrast: g[7],
    glow: g[8] * 1.8,
    paletteShift: g[9],
    paletteRange: g[10],
    speed: 0.5 + Math.floor(g[11] * 4) * 0.5,
    seed: g[12] * 20,
    edge: g[13],
    vignette: g[14],
    grain: g[15],
    symmetry: g[16],
    wild: g[17]
  };
}
function label(genome) {
  const g = decode(genome);
  return `${PATTERNS[g.pattern]} · ${COORDS[g.coord]}`;
}
function genomeCode(genome) { return genome.map(v => v.toFixed(3)).join(','); }
function mutate(genome, rate, wildBoost = 0) {
  return genome.map((v, i) => {
    const discrete = i === 0 || i === 1;
    const chance = discrete ? rate * 0.85 + wildBoost : rate + wildBoost;
    if (Math.random() > chance) return v;
    if (discrete && Math.random() < 0.5) return Math.random();
    return clamp01(v + (Math.random() * 2 - 1) * (0.18 + wildBoost * 0.7));
  });
}
function crossover(a, b) {
  return a.map((v, i) => {
    if (i === 0 || i === 1) return Math.random() < 0.5 ? v : b[i];
    return Math.random() < 0.5 ? v : (Math.random() < 0.5 ? b[i] : clamp01((v + b[i]) / 2));
  });
}
function pickParents(selected) {
  if (selected.length === 1) return [selected[0], selected[0]];
  const a = selected[Math.floor(Math.random() * selected.length)];
  let b = selected[Math.floor(Math.random() * selected.length)];
  if (b === a) b = selected[(selected.indexOf(a) + 1) % selected.length];
  return [a, b];
}

const previewCanvas = document.getElementById('preview');
const thumbCanvas = document.getElementById('thumbGl');
const preview = makeRenderer(previewCanvas);
const thumbs = makeRenderer(thumbCanvas);
const populationEl = document.getElementById('population');
const statusEl = document.getElementById('status');
const breedButton = document.getElementById('breed');
const generationEl = document.getElementById('generation');
const selectedCountEl = document.getElementById('selectedCount');
const previewTitle = document.getElementById('previewTitle');
const genomeText = document.getElementById('genomeText');
const mutationInput = document.getElementById('mutation');
const aspectSelect = document.getElementById('aspect');
const palettePresetInput = document.getElementById('palettePreset');
const customAInput = document.getElementById('customA');
const customBInput = document.getElementById('customB');
const customCInput = document.getElementById('customC');

let population = [];
let selected = new Set();
let previewIndex = 0;
let generation = 0;
let start = performance.now();
let thumbCursor = 0;
let cardCanvases = [];

function shuffled(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function seededPopulation() {
  const patterns = shuffled([...Array(PATTERNS.length).keys(), ...Array(PATTERNS.length).keys()]);
  const coords = shuffled(Array.from({ length: POPULATION_SIZE }, (_, i) => i % COORDS.length));
  return patterns.map((pattern, i) => {
    const g = randomGenome();
    g[0] = (pattern + 0.5) / PATTERNS.length;
    g[1] = (coords[i] + 0.5) / COORDS.length;
    g[9] = (i / POPULATION_SIZE + Math.random() * 0.08) % 1;
    return g;
  });
}
function genomeDistance(a, b) {
  let total = 0;
  for (let i = 0; i < GENE_COUNT; i++) {
    const weight = i === 0 || i === 1 ? 2.4 : 1;
    total += Math.abs(a[i] - b[i]) * weight;
  }
  return total / (GENE_COUNT + 2.8);
}
function countBy(pop, key) {
  const counts = new Map();
  pop.forEach(genome => {
    const value = decode(genome)[key];
    counts.set(value, (counts.get(value) || 0) + 1);
  });
  return counts;
}
function tooSimilar(candidate, pop) {
  return pop.some(genome => genomeDistance(candidate, genome) < 0.16);
}
function respectsQuotas(candidate, pop) {
  const g = decode(candidate);
  return (countBy(pop, 'pattern').get(g.pattern) || 0) < 4 && (countBy(pop, 'coord').get(g.coord) || 0) < 5;
}
function diverseCandidate(makeCandidate, pop, fallback) {
  let candidate = makeCandidate();
  for (let attempt = 0; attempt < 14; attempt++) {
    if (!tooSimilar(candidate, pop) && respectsQuotas(candidate, pop)) return candidate;
    candidate = mutate(candidate, 0.28, 0.08);
  }
  return fallback ? fallback() : candidate;
}
function renderPopulation() {
  populationEl.innerHTML = '';
  cardCanvases = [];
  population.forEach((genome, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card';
    button.dataset.index = String(index);
    const canvas = document.createElement('canvas');
    canvas.width = 180; canvas.height = 320;
    const title = document.createElement('strong');
    title.textContent = `#${index + 1} ${label(genome)}`;
    const detail = document.createElement('span');
    const g = decode(genome);
    detail.textContent = `density ${g.density.toFixed(1)} · warp ${g.warp.toFixed(2)} · glow ${g.glow.toFixed(2)} · speed ${g.speed.toFixed(1)}x`;
    button.append(canvas, title, detail);
    button.addEventListener('click', () => {
      previewIndex = index;
      if (selected.has(index)) selected.delete(index); else selected.add(index);
      syncSelection();
    });
    populationEl.append(button);
    cardCanvases.push(canvas);
  });
  syncSelection();
  drawAllThumbs(0);
}
function drawAllThumbs(time) {
  population.forEach((genome, index) => {
    thumbs.draw(genome, time);
    const ctx = cardCanvases[index]?.getContext('2d');
    if (ctx) ctx.drawImage(thumbCanvas, 0, 0);
  });
}
function syncSelection() {
  document.querySelectorAll('.card').forEach(card => {
    const index = Number(card.dataset.index);
    card.classList.toggle('selected', selected.has(index));
    card.classList.toggle('previewing', index === previewIndex);
  });
  breedButton.disabled = selected.size === 0;
  generationEl.textContent = `Generation ${generation}`;
  selectedCountEl.textContent = `${selected.size} parent${selected.size === 1 ? '' : 's'} selected`;
  const genome = population[previewIndex];
  previewTitle.textContent = `#${previewIndex + 1} ${label(genome)}`;
  genomeText.textContent = genomeCode(genome);
  statusEl.textContent = selected.size ? 'Breed when ready. Selected parents are outlined.' : 'Select one or more loops as parents.';
}
function breed(wild = false) {
  const parents = [...selected].map(i => population[i]);
  if (!parents.length && !wild) return;
  const rate = Number(mutationInput.value) + (wild ? 0.2 : 0.05);
  const next = [];
  if (parents.length) next.push(...parents.slice(0, 2).map(g => [...g]));
  const parentPatterns = new Set(parents.map(g => decode(g).pattern));
  const missingPatterns = PATTERNS.map((_, i) => i).filter(pattern => !parentPatterns.has(pattern));
  shuffled(missingPatterns).slice(0, wild ? 4 : 3).forEach(pattern => {
    if (next.length >= POPULATION_SIZE) return;
    next.push(diverseCandidate(() => {
      const immigrant = randomGenome();
      immigrant[0] = (pattern + 0.5) / PATTERNS.length;
      return immigrant;
    }, next, randomGenome));
  });
  while (next.length < POPULATION_SIZE) {
    const immigrantChance = wild ? 0.32 : (parentPatterns.size <= 1 ? 0.24 : 0.14);
    if (!parents.length || Math.random() < immigrantChance) {
      next.push(diverseCandidate(randomGenome, next, randomGenome));
    } else {
      next.push(diverseCandidate(() => {
        const [a, b] = pickParents(parents);
        return mutate(crossover(a, b), rate, wild ? 0.14 : 0.04);
      }, next, randomGenome));
    }
  }
  population = shuffled(next).slice(0, POPULATION_SIZE);
  selected = new Set();
  previewIndex = 0;
  generation += 1;
  renderPopulation();
  statusEl.textContent = wild ? 'Wild generation bred. Pick the strange ones you like.' : 'New generation bred with diversity guards. Pick parents again.';
}
function setAspect() {
  const value = aspectSelect.value;
  previewCanvas.classList.toggle('portrait', value === '9:16');
  previewCanvas.classList.toggle('square', value === '1:1');
  if (value === '9:16') { previewCanvas.width = 540; previewCanvas.height = 960; }
  else if (value === '1:1') { previewCanvas.width = 800; previewCanvas.height = 800; }
  else { previewCanvas.width = 960; previewCanvas.height = 540; }
}
function frame(now) {
  const time = (now - start) / 1000;
  preview.draw(population[previewIndex], time);
  const index = thumbCursor % POPULATION_SIZE;
  thumbs.draw(population[index], time);
  const ctx = cardCanvases[index]?.getContext('2d');
  if (ctx) ctx.drawImage(thumbCanvas, 0, 0);
  thumbCursor += 1;
  requestAnimationFrame(frame);
}

document.getElementById('breed').addEventListener('click', () => breed(false));
document.getElementById('wild').addEventListener('click', () => breed(true));
document.getElementById('reset').addEventListener('click', () => {
  population = seededPopulation();
  selected = new Set(); previewIndex = 0; generation = 0; renderPopulation();
});
aspectSelect.addEventListener('change', setAspect);
[palettePresetInput, customAInput, customBInput, customCInput].forEach(input => {
  input.addEventListener('input', () => drawAllThumbs((performance.now() - start) / 1000));
});
document.getElementById('savePng').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = previewCanvas.toDataURL('image/png');
  a.download = `shader-loop-gen${generation}-${previewIndex + 1}.png`;
  a.click();
});
document.getElementById('copyGenome').addEventListener('click', async () => {
  await navigator.clipboard.writeText(genomeCode(population[previewIndex]));
  statusEl.textContent = 'Genome copied.';
});
document.getElementById('record').addEventListener('click', () => {
  if (!previewCanvas.captureStream || !window.MediaRecorder) {
    statusEl.textContent = 'Video recording is not available in this browser.';
    return;
  }
  const mimeType = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type)) || '';
  const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
  const stream = previewCanvas.captureStream(30);
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks = [];
  recorder.ondataavailable = event => chunks.push(event.data);
  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `shader-loop-gen${generation}-${previewIndex + 1}-15s.${extension}`;
    a.click();
    URL.revokeObjectURL(a.href);
    statusEl.textContent = '15-second video saved. Add your song in your editor or Instagram.';
  };
  recorder.start();
  statusEl.textContent = 'Recording 15 seconds...';
  setTimeout(() => recorder.stop(), 15000);
});

population = seededPopulation();
setAspect();
renderPopulation();
requestAnimationFrame(frame);
