/* ═══════════════════════════════════════════════════════════════
   MOTOR DO AQUÁRIO — o que todos os animais compartilham
   · tela de letras com profundidade (z-buffer) e brilho (bloom)
   · câmera 3D, luz, mar ao fundo, bolhas
   · som calmo com muito espaço (reverb), instrumentos básicos
   · mãos pela câmera (MediaPipe) ou mouse, com pinça
   Cada página só cria o seu bicho e diz o que acontece no toque.
   ═══════════════════════════════════════════════════════════════ */
(() => {
"use strict";
const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = rng(11);
const $ = id => document.getElementById(id);

const MAR = window.MAR = { TAU, PI, clamp, smooth, rng, rnd, stats: { notas: 0 } };

/* ═════════════ som ═════════════ */
const PENTA = [0, 2, 4, 7, 9];
MAR.PENTA = PENTA;
MAR.nota = (i, base) => base + 12 * Math.floor(i / 5) + PENTA[((i % 5) + 5) % 5];
MAR.hz = m => 440 * Math.pow(2, (m - 69) / 12);
MAR.AC = null;
function impulso(seg){
  const AC = MAR.AC, n = Math.floor(AC.sampleRate * seg), b = AC.createBuffer(2, n, AC.sampleRate);
  for (let c = 0; c < 2; c++){
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4);
  }
  return b;
}
const audioProntos = [];
MAR.aoLigarSom = fn => { if (MAR.AC) fn(MAR.AC); else audioProntos.push(fn); };
MAR.initAudio = function(){
  if (MAR.AC){ MAR.AC.resume && MAR.AC.resume(); return; }
  const AC = MAR.AC = new (window.AudioContext || window.webkitAudioContext)();
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
  const out = AC.createGain(); out.gain.value = .85;
  comp.connect(out); out.connect(AC.destination);
  const bus = MAR.bus = AC.createGain();
  const dry = AC.createGain(); dry.gain.value = .55;
  const verb = AC.createConvolver(); verb.buffer = impulso(MAR.reverbSeg || 5.5);
  const wet = AC.createGain(); wet.gain.value = .75;
  bus.connect(dry); dry.connect(comp);
  bus.connect(verb); verb.connect(wet); wet.connect(comp);
  MAR.comp = comp;
  while (audioProntos.length) audioProntos.shift()(AC);
};
MAR.panner = function(x){
  const AC = MAR.AC;
  if (!AC.createStereoPanner) return null;
  const p = AC.createStereoPanner(); p.pan.value = clamp(x * 2 - 1, -1, 1) * .7; return p;
};
function saida(node, x){
  const p = MAR.panner(x);
  if (p){ node.connect(p); p.connect(MAR.bus); } else node.connect(MAR.bus);
}
/* sino suave: celesta debaixo d'água */
MAR.sino = function(m, vel, x){
  const AC = MAR.AC; if (!AC) return;
  const t = AC.currentTime, f = MAR.hz(m);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.2 * vel, t + .008);
  g.gain.exponentialRampToValueAtTime(.0001, t + 3.2);
  saida(g, x);
  for (const [mul, a, dec] of [[1, 1, 3.2], [2.005, .22, 1.4], [4.01, .06, .6]]){
    const o = AC.createOscillator(); o.type = "sine"; o.frequency.value = f * mul;
    const og = AC.createGain(); og.gain.setValueAtTime(a, t); og.gain.exponentialRampToValueAtTime(.0001, t + dec);
    o.connect(og); og.connect(g); o.start(t); o.stop(t + dec + .05);
  }
  MAR.stats.notas++;
};
/* grave redondo */
MAR.grave = function(m, vel, x){
  const AC = MAR.AC; if (!AC) return;
  const t = AC.currentTime, f = MAR.hz(m);
  const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(380 + vel * 900, t);
  lp.frequency.exponentialRampToValueAtTime(220, t + 2.5);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.42 * vel, t + .03);
  g.gain.exponentialRampToValueAtTime(.0001, t + 3.8);
  lp.connect(g); saida(g, x);
  for (const [mul, a, type] of [[1, 1, "sine"], [2, .3, "sine"], [3, .08, "triangle"]]){
    const o = AC.createOscillator(); o.type = type; o.frequency.value = f * mul;
    const og = AC.createGain(); og.gain.value = a;
    o.connect(og); og.connect(lp); o.start(t); o.stop(t + 3.9);
  }
  MAR.stats.notas++;
};
/* marimba: madeira quente, ataque redondo */
MAR.marimba = function(m, vel, x){
  const AC = MAR.AC; if (!AC) return;
  const t = AC.currentTime, f = MAR.hz(m);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.34 * vel, t + .004);
  g.gain.exponentialRampToValueAtTime(.0001, t + 1.9);
  const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1800 + vel * 2600; lp.Q.value = .4;
  g.connect(lp); saida(lp, x);
  for (const [mul, a, dec] of [[1, 1, 1.9], [3.93, .22 * vel, .35], [10.2, .05 * vel, .12], [.5, .12, 1.2]]){
    const o = AC.createOscillator(); o.type = "sine"; o.frequency.value = f * mul;
    const og = AC.createGain(); og.gain.setValueAtTime(a, t); og.gain.exponentialRampToValueAtTime(.0001, t + dec);
    o.connect(og); og.connect(g); o.start(t); o.stop(t + dec + .05);
  }
  MAR.stats.notas++;
};
/* ruído filtrado: jato, sopro, tinta */
MAR.sopro = function(x, dur = .7, f0 = 300, f1 = 1800, ganho = .07, q = 1.4){
  const AC = MAR.AC; if (!AC) return;
  const t = AC.currentTime, n = Math.floor(AC.sampleRate * dur);
  const b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(); s.buffer = b;
  const bp = AC.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = q;
  bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur * .9);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(ganho, t + Math.min(.08, dur * .2));
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(bp); bp.connect(g); saida(g, x);
  s.start(t);
};
/* voz contínua: um pad com ganho controlável (acorde de MIDIs) */
MAR.pad = function(midis, tipo = "sine", corte = 900){
  const AC = MAR.AC;
  const g = AC.createGain(); g.gain.value = 0;
  const f = AC.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = corte; f.Q.value = .5;
  g.connect(f); f.connect(MAR.bus);
  const oscs = [];
  for (const m of midis) for (const dt of [-4, 4]){
    const o = AC.createOscillator(); o.type = tipo; o.frequency.value = MAR.hz(m); o.detune.value = dt;
    const og = AC.createGain(); og.gain.value = .05;
    o.connect(og); og.connect(g); o.start(); oscs.push(o);
  }
  return { g, f, oscs };
};

/* ═════════════ tela de letras ═════════════ */
const RAMP = MAR.RAMP = ".:-;!i1tfjlrxnuvczsXYUJCLQ0OZmwqpdbkhao#MW&8%B@$";
let cv, ctx, grid, gctx, glow, wctx, BLOOM = false;
let W = 0, H = 0, DPR = 1, cw = 8, lh = 10, cols = 1, rows = 1;
let zb, chb, cr, cg, cb;
const CH = []; for (let i = 0; i < 128; i++) CH[i] = String.fromCharCode(i);
const aoRedimensionar = [];
MAR.aoRedimensionar = fn => aoRedimensionar.push(fn);
function resize(){
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  for (const c of [cv, grid]){ c.width = W * DPR; c.height = H * DPR; }
  glow.width = (W * DPR) >> 1; glow.height = (H * DPR) >> 1;
  lh = clamp(H / (MAR.linhas || 82), 8, 15);
  const fs = lh / 1.18;
  gctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gctx.font = fs + 'px ui-monospace, "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace';
  gctx.textBaseline = "top";
  cw = gctx.measureText("M").width || fs * .6;
  cols = Math.max(1, Math.floor(W / cw)); rows = Math.max(1, Math.floor(H / lh));
  const n = cols * rows;
  zb = new Float32Array(n); chb = new Uint8Array(n);
  cr = new Uint8ClampedArray(n); cg = new Uint8ClampedArray(n); cb = new Uint8ClampedArray(n);
  MAR.W = W; MAR.H = H; MAR.cw = cw; MAR.lh = lh;
  for (const fn of aoRedimensionar) fn(W, H);
}
const put = MAR.put = function(sx, sy, z, code, r, g, b){
  const cx = (sx / cw) | 0, cy = (sy / lh) | 0;
  if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
  const i = cy * cols + cx;
  if (z > zb[i]){ zb[i] = z; chb[i] = code; cr[i] = r; cg[i] = g; cb[i] = b; }
};
MAR.slopeChar = function(dx, dy, flat){
  let a = Math.atan2(-dy, dx) * 180 / PI; if (a < 0) a += 180;
  if (a < 22.5 || a >= 157.5) return flat;
  if (a < 67.5) return 47;
  if (a < 112.5) return 124;
  return 92;
};
MAR.rampa = (shade, jitter = 0) => RAMP.charCodeAt(clamp(Math.floor(shade * (RAMP.length - 1) + jitter), 0, RAMP.length - 1));
MAR.texto = function(sx, sy, z, str, r, g, b){
  for (let i = 0; i < str.length; i++) put(sx + i * cw, sy, z, str.charCodeAt(i), r, g, b);
};

/* ═════════════ câmera 3D ═════════════ */
const CAMZ = 7;
const P = MAR.P = new Float32Array(3);       // tela: x, y, profundidade
const N = MAR.N = new Float32Array(3);       // normal girada
let ESP = 1, cY = 1, sY = 0, cR = 1, sR = 0, cP = Math.cos(.22), sP = Math.sin(.22), dX = 0, dY = 0, OX = 0, OY = 0, SC = 1;
/* pose: posição na tela (frações), escala em px por unidade, giro (yaw), inclinação no plano (roll) e câmera */
MAR.pose = function(o){
  cY = Math.cos(o.yaw || 0); sY = Math.sin(o.yaw || 0);
  cR = Math.cos(o.roll || 0); sR = Math.sin(o.roll || 0);
  const pc = o.cam === undefined ? .22 : o.cam;
  cP = Math.cos(pc); sP = Math.sin(pc);
  dX = o.dX || 0; dY = o.dY || 0;
  OX = o.x * W; OY = o.y * H; SC = o.sc;
  ESP = o.espelho ? -1 : 1;
};
MAR.xf = function(x, y, z){
  const x1 = x * cY + z * sY, z1 = -x * sY + z * cY;
  let x2 = x1 * cR - y * sR, y2 = x1 * sR + y * cR;
  x2 += dX; y2 += dY;
  const y3 = y2 * cP - z1 * sP, z3 = y2 * sP + z1 * cP;
  const f = CAMZ / (CAMZ - z3);
  P[0] = OX + ESP * x2 * SC * f; P[1] = OY - y3 * SC * f; P[2] = z3;
};
MAR.xfn = function(x, y, z){
  const x1 = x * cY + z * sY, z1 = -x * sY + z * cY;
  const x2 = x1 * cR - y * sR, y2 = x1 * sR + y * cR;
  N[0] = ESP * x2; N[1] = y2 * cP - z1 * sP; N[2] = y2 * sP + z1 * cP;
};
const LX = -.45, LY = .62, LZ = .64;
/* luz de uma normal já girada (N) */
MAR.luz = function(){
  const lam = Math.max(0, N[0] * LX + N[1] * LY + N[2] * LZ);
  return clamp(.04 + .62 * lam + .2 * Math.max(0, N[2]));
};
/* ondas de luz que correm pela pele a partir de um toque (em px) */
MAR.luzOnda = function(ondas, sx, sy, now){
  let L = 0;
  for (const r of ondas){
    const age = (now - r.t0) / 1000;
    const d = Math.hypot(sx - r.x, sy - r.y);
    L += Math.exp(-(((d - age * r.v) / r.w) ** 2)) * Math.max(0, 1 - age / r.life) * r.a;
  }
  return Math.min(1.2, L);
};

/* ═════════════ mar ao fundo e bolhas ═════════════ */
const STARS = Array.from({ length: 300 }, () => ({ x: rnd(), y: rnd(), sp: .5 + rnd() * 2, ph: rnd() * TAU, c: rnd(), big: rnd() < .025 }));
MAR.correnteX = 0; MAR.correnteY = -.004;
function mar(t){
  for (const s of STARS){
    const b = .16 + .36 * (.5 + .5 * Math.sin(t * s.sp + s.ph));
    const v = b * 200;
    const sx = ((s.x + t * MAR.correnteX * s.sp) % 1 + 1) % 1 * W;
    const sy = ((s.y + t * MAR.correnteY * s.sp) % 1 + 1) % 1 * H;
    put(sx, sy, -1e9, s.c < .75 ? 46 : s.c < .92 ? 43 : 42, v, v * 1.02, v * 1.12);
    if (s.big && b > .48){
      const d = v * .55;
      put(sx - cw, sy, -1e9, 45, d, d, d); put(sx + cw, sy, -1e9, 45, d, d, d);
      put(sx, sy - lh, -1e9, 124, d, d, d); put(sx, sy + lh, -1e9, 124, d, d, d);
    }
  }
}
const BOLHAS = MAR.BOLHAS = [];
MAR.soltaBolhas = function(x, y, n, cor, forca = 1, opt = {}){
  for (let i = 0; i < n; i++){
    if (BOLHAS.length > 420) BOLHAS.shift();
    const a = opt.ang !== undefined ? opt.ang + (rnd() - .5) * (opt.abre || 1) : rnd() * TAU;
    const v = (20 + rnd() * 70) * forca;
    BOLHAS.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opt.ang !== undefined ? 0 : 30 * forca),
      vida: (opt.vida || 1.6) + rnd() * 1.4, idade: 0, cor, s: rnd(),
      sobe: opt.sobe === undefined ? 22 : opt.sobe, arrasto: opt.arrasto || 1.8, chars: opt.chars || null, z: opt.z || 7 });
  }
};
function passoBolhas(dt){
  for (let i = BOLHAS.length - 1; i >= 0; i--){
    const b = BOLHAS[i];
    b.idade += dt;
    if (b.idade > b.vida){ BOLHAS.splice(i, 1); continue; }
    b.vx *= Math.exp(-b.arrasto * dt); b.vy = b.vy * Math.exp(-b.arrasto * dt) - b.sobe * dt;
    b.x += (b.vx + Math.sin(b.idade * 3 + b.s * 9) * 8) * dt; b.y += b.vy * dt;
    const u = b.idade / b.vida, f = (1 - u);
    let code;
    if (b.chars){ code = b.chars.charCodeAt(Math.min(b.chars.length - 1, Math.floor(u * b.chars.length))); }
    else code = u < .5 ? (b.s < .5 ? 111 : 42) : (b.s < .6 ? 46 : 44);
    put(b.x, b.y, b.z, code, b.cor[0] * f, b.cor[1] * f, b.cor[2] * f);
  }
}

/* ═════════════ mãos ═════════════ */
const OSSOS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const PONTAS = [4, 8, 12, 16, 20];
const maoNova = () => ({ on: false, visto: 0, lm: null, tips: [], prev: [], px: 0, py: 0, ab: 1, pin: false, armado: false,
  pega: null, speed: 0, abertura: 2, tAberta: 0, fechada: false, dados: {} });
const MAOS = MAR.MAOS = { L: maoNova(), R: maoNova() };
MAR.modo = "parado";
let video = null;
MAR.ganchos = { aoTocar: null, aoBeliscar: null, aoSoltar: null, aoFechar: null, cena: null, hud: null };
function paraTela(p){
  const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
  const va = vw / vh, sa = W / H;
  let x = p.x, y = p.y;
  if (sa > va){ const vis = va / sa; y = (y - .5) / vis + .5; }
  else { const vis = sa / va; x = (x - .5) / vis + .5; }
  return { x: x * W, y: y * H };
}
function onResults(res){
  if (MAR.modo !== "camera") return;
  const lms = (res && res.multiHandLandmarks) || [];
  const now = performance.now();
  const lista = lms.map(lm => lm.map(paraTela));
  lista.sort((a, b) => a[0].x - b[0].x);
  if (lista.length === 1){
    const vivo = s => MAOS[s].on && now - MAOS[s].visto < 350;
    const s = vivo("L") && !vivo("R") ? "L" : vivo("R") && !vivo("L") ? "R" : (lista[0][8].x < W / 2 ? "L" : "R");
    atualizaMao(MAOS[s], lista[0], now);
  } else if (lista.length >= 2){
    atualizaMao(MAOS.L, lista[0], now); atualizaMao(MAOS.R, lista[1], now);
  }
}
MAR.onResults = onResults;
function atualizaMao(m, lm, now){
  if (!m.on || now - m.visto > 400){ m.prev = []; m.armado = false; if (m.pin){ m.pin = false; gancho("aoSoltar", m, now); } m.px = 0; m.py = 0; }
  const palma = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y) || 50;
  const ab = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / palma;
  const rx = (lm[4].x + lm[8].x) / 2, ry = (lm[4].y + lm[8].y) / 2;
  const dt = Math.max(.012, (now - (m.visto || now - 33)) / 1000);
  m.prev = m.tips.map(p => ({ x: p.x, y: p.y }));
  m.tips = PONTAS.map(i => ({ x: lm[i].x, y: lm[i].y }));
  const sp = m.prev.length ? Math.hypot(m.tips[1].x - m.prev[1].x, m.tips[1].y - m.prev[1].y) / dt : 0;
  m.speed += (sp - m.speed) * .4;
  m.lm = lm; m.on = true; m.visto = now; m.palma = palma;
  m.px += (rx - m.px) * (m.px ? .6 : 1); m.py += (ry - m.py) * (m.py ? .6 : 1);
  m.ab += (ab - m.ab) * .8;
  // mão fechada (soco): os quatro dedos perto do punho
  let mx = 0, soma = 0;
  for (const i of [8, 12, 16, 20]){ const d = Math.hypot(lm[i].x - lm[0].x, lm[i].y - lm[0].y) / palma; soma += d; mx = Math.max(mx, d); }
  m.abertura = soma / 4;
  if (m.abertura > 1.55) m.tAberta = now;
  // soco de verdade: até o dedo mais esticado está dobrado, e polegar e indicador não estão se tocando
  const fechadaAgora = mx < 1.18 && ab > .38;
  if (fechadaAgora && !m.fechada && now - m.tAberta < 320) gancho("aoFechar", m, now);
  m.fechada = fechadaAgora;
  if (!m.pin){
    if (m.ab > .5) m.armado = true;
    if (m.armado && m.ab < .34){ m.pin = true; m.armado = false; gancho("aoBeliscar", m, now); }
  } else if (m.ab > .5){ m.pin = false; gancho("aoSoltar", m, now); }
  gancho("aoTocar", m, now, dt);
}
function gancho(nome, ...a){ const f = MAR.ganchos[nome]; if (f) f(...a); }
/* mouse: a ponta do cursor é um dedo; segurar o botão é beliscar; duplo clique é fechar a mão */
const mouse = MAR.mouse = { x: -1e4, y: -1e4, down: false };
function passoMouse(now){
  if (MAR.modo !== "mouse") return;
  const m = MAOS.R;
  const dt = Math.max(.012, (now - (m.visto || now - 16)) / 1000);
  m.prev = m.tips.map(p => ({ x: p.x, y: p.y }));
  m.tips = [{ x: mouse.x, y: mouse.y }, { x: mouse.x, y: mouse.y }];
  const sp = m.prev.length ? Math.hypot(mouse.x - m.prev[1].x, mouse.y - m.prev[1].y) / dt : 0;
  m.speed += (sp - m.speed) * .4;
  m.on = mouse.x > -1e3; m.visto = now; m.lm = null; m.px = mouse.x; m.py = mouse.y; m.ab = mouse.down ? .2 : .9;
  if (mouse.down && !m.pin){ m.pin = true; gancho("aoBeliscar", m, now); }
  else if (!mouse.down && m.pin){ m.pin = false; gancho("aoSoltar", m, now); }
  if (m.on) gancho("aoTocar", m, now, dt);
}
MAR.dedos = function(now){
  const out = [];
  for (const s of ["L", "R"]){
    const m = MAOS[s];
    if (m.on && now - m.visto < 250) for (let f = 1; f < m.tips.length; f++) out.push(m.tips[f]);
  }
  return out;
};
MAR.maosAtivas = now => ["L", "R"].map(s => MAOS[s]).filter(m => m.on && now - m.visto < 250);
function desenhaMaos(now){
  for (const s of ["L", "R"]){
    const m = MAOS[s];
    if (!m.on || now - m.visto > 250) continue;
    if (m.lm){
      for (const [a, b] of OSSOS){
        const A = m.lm[a], B = m.lm[b];
        const n = Math.max(2, Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) / cw));
        for (let i = 0; i <= n; i++){ const u = i / n; put(A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, 6, 46, 95, 140, 190); }
      }
      for (let i = 0; i < 21; i++) put(m.lm[i].x, m.lm[i].y, 6.5, 43, 110, 150, 200);
      for (const p of m.tips) put(p.x, p.y, 6.6, 111, 200, 225, 255);
    } else put(m.px, m.py, 6.6, 43, 200, 225, 255);
    const r = m.pin ? 6 : clamp((m.ab - .34) / .6) * 26 + 6;
    for (let i = 0; i < 14; i++){
      const a = i / 14 * TAU;
      put(m.px + Math.cos(a) * r, m.py + Math.sin(a) * r * .9, 6.4, m.pin ? 64 : 46, m.pin ? 255 : 120, m.pin ? 210 : 170, m.pin ? 240 : 220);
    }
  }
}

/* gota: um "plic" de bolha, a altura cai rapidinho */
MAR.gota = function(m, vel, x){
  const AC = MAR.AC; if (!AC) return;
  const t = AC.currentTime, f = MAR.hz(m);
  const o = AC.createOscillator(); o.type = "sine";
  o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + .045);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.26 * vel, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + .55);
  o.connect(g); saida(g, x); o.start(t); o.stop(t + .6);
  MAR.stats.notas++;
};

/* tambor de madeira (casco da tartaruga): ataque seco, corpo redondo */
MAR.tambor = function(m, vel, x){
  const AC = MAR.AC; if (!AC) return;
  const t = AC.currentTime, f = MAR.hz(m);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.5 * vel, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + .9);
  const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900 + vel * 1800;
  g.connect(lp); saida(lp, x);
  for (const [mul, a, dec] of [[1, 1, .9], [2.76, .35, .18], [5.4, .12, .06]]){
    const o = AC.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(f * mul * 1.35, t); o.frequency.exponentialRampToValueAtTime(f * mul, t + .025);
    const og = AC.createGain(); og.gain.setValueAtTime(a, t); og.gain.exponentialRampToValueAtTime(.0001, t + dec);
    o.connect(og); og.connect(g); o.start(t); o.stop(t + dec + .05);
  }
  const n = Math.floor(AC.sampleRate * .03), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(); s.buffer = b;
  const bp = AC.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f * 6; bp.Q.value = 2;
  const ng = AC.createGain(); ng.gain.value = .12 * vel;
  s.connect(bp); bp.connect(ng); ng.connect(g); s.start(t);
  MAR.stats.notas++;
};
/* assobio de golfinho: sobe e desce, afinado na escala */
MAR.assobio = function(m, vel, x, sobe = 5, dur = .45){
  const AC = MAR.AC; if (!AC) return;
  const t = AC.currentTime, f = MAR.hz(m), f2 = MAR.hz(m + sobe);
  const o = AC.createOscillator(); o.type = "sine";
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + dur * .45);
  o.frequency.exponentialRampToValueAtTime(f * .94, t + dur);
  const vib = AC.createOscillator(); vib.frequency.value = 9;
  const vg = AC.createGain(); vg.gain.value = f * .012; vib.connect(vg); vg.connect(o.frequency);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.11 * vel, t + .03); g.gain.setValueAtTime(.11 * vel, t + dur * .8);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur + .1);
  o.connect(g); saida(g, x); o.start(t); vib.start(t); o.stop(t + dur + .15); vib.stop(t + dur + .15);
  MAR.stats.notas++;
};
/* cliques: o sonar do golfinho */
MAR.cliques = function(n, x){
  const AC = MAR.AC; if (!AC) return;
  const t0 = AC.currentTime;
  const len = Math.floor(AC.sampleRate * .004), b = AC.createBuffer(1, len, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  for (let k = 0; k < n; k++){
    const t = t0 + k * (.035 + k * .004);
    const s = AC.createBufferSource(); s.buffer = b;
    const bp = AC.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 3800; bp.Q.value = 3;
    const g = AC.createGain(); g.gain.value = .09;
    s.connect(bp); bp.connect(g); saida(g, x); s.start(t);
  }
};

/* ═════════════ os pequenos: bichos para pegar com a pinça ═════════════
   O mesmo jeito das águas-vivas pequenas: nadam na esquerda, passar a mão
   encosta (um som suave), beliscar segura, soltar faz disparar. Cada página
   só diz como desenhar e que som cada gesto faz. */
MAR.criaPequenos = function(cfg){
  const lista = [];
  for (let i = 0; i < cfg.n; i++){
    lista.push(Object.assign({
      i, x: .08 + (i % 3) * .11 + rnd() * .03, y: .25 + Math.floor(i / 3) * .3 + (i % 2) * .08,
      vx: 0, vy: 0, sc: 30, hold: 0, kick: 0, glowT: 0, hover: 0, ultToque: 0, ultNado: 0,
      base: cfg.notas[i % cfg.notas.length], ph: rnd() * 6.28, ang: 0, periodo: (cfg.nado || 2.6) * (.8 + rnd() * .5),
    }, cfg.novo ? cfg.novo(i) : {}));
  }
  const zona = () => cfg.zona || { x0: .05, x1: W < 700 ? .34 : .38, y0: .14, y1: .8 };
  const pegos = new Map();                       // mão → bicho
  const centro = p => ({ x: p.x * W + (cfg.centroDx || 0) * p.sc, y: p.y * H + (cfg.centroDy || 0) * p.sc });
  const g = {
    lista,
    layout(){ for (const p of lista) p.sc = cfg.tamanho ? cfg.tamanho(W, H) : Math.max(14, Math.min(H * .06, W * .05)); },
    passo(t, dt, now){
      const z = zona();
      for (const p of lista){
        let mao = null;
        for (const [m, q] of pegos) if (q === p) mao = m;
        if (mao){
          p.x += ((mao.px + p.ox * .4) / W - p.x) * .35;
          p.y += ((mao.py + p.oy * .4) / H - p.y) * .35;
          p.vx = p.vy = 0;
        } else if (cfg.alvo){
          // nada junto com o grupo: mola até o lugar dele na formação
          const a = cfg.alvo(p, t);
          const per = cfg.periodo || 0;
          if (per && Math.abs(a.x - p.x) > per / 2) p.x += Math.sign(a.x - p.x) * per;   // deu a volta na tela
          const tvx = p.ax0 === undefined ? 0 : (a.x - p.ax0) / Math.max(dt, .001);
          const tvy = p.ay0 === undefined ? 0 : (a.y - p.ay0) / Math.max(dt, .001);
          p.ax0 = a.x; p.ay0 = a.y;
          const k = cfg.mola || 2.4;
          p.vx += ((a.x - p.x) * k * k - (p.vx - (Math.abs(tvx) < 2 ? tvx : 0)) * 2 * k) * dt;
          p.vy += ((a.y - p.y) * k * k - (p.vy - (Math.abs(tvy) < 2 ? tvy : 0)) * 2 * k) * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
        } else {
          // nada de tempos em tempos
          if (t - p.ultNado > p.periodo){
            p.ultNado = t;
            const a = cfg.direcaoNado ? cfg.direcaoNado(p) : -PI / 2 + (rnd() - .5) * 1.2;
            const f = (cfg.forcaNado || 26);
            p.vx += Math.cos(a) * f / W; p.vy += Math.sin(a) * f / H;
            p.kick = Math.max(p.kick, .35);
          }
          p.vy += (cfg.afunda === undefined ? 9 : cfg.afunda) / H * dt;
          p.vx *= Math.exp(-.9 * dt); p.vy *= Math.exp(-.9 * dt);
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x < z.x0) p.vx += (z.x0 - p.x) * 7 * dt; if (p.x > z.x1) p.vx -= (p.x - z.x1) * 7 * dt;
          if (p.y < z.y0) p.vy += (z.y0 - p.y) * 8 * dt; if (p.y > z.y1) p.vy -= (p.y - z.y1) * 8 * dt;
          for (const q of lista){
            if (q === p) continue;
            const dx = (p.x - q.x) * W, dy = (p.y - q.y) * H, d = Math.hypot(dx, dy) || 1;
            const lim = p.sc * 3.2;
            if (d < lim){ p.vx += dx / d * (lim - d) / lim * 30 / W * dt; p.vy += dy / d * (lim - d) / lim * 30 / H * dt; }
          }
        }
        p.kick *= Math.exp(-dt * 2.6);
        p.hover *= Math.exp(-dt * 3);
        p.glowT = Math.max(p.glowT * Math.exp(-dt * 1.4), p.hover * .5);
        // para onde está indo (para virar o corpo)
        const sp = Math.hypot(p.vx * W, p.vy * H);
        if (sp > 4 && !p.hold){ const alvo = Math.atan2(p.vy * H, p.vx * W); let d = alvo - p.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); p.ang += d * Math.min(1, dt * 2.2); }
        if (cfg.passo) cfg.passo(p, t, dt, now);
      }
    },
    desenha(t, now, dedos){
      const per = cfg.periodo || 0;
      for (const p of lista){
        // perto da borda: desenha também do outro lado, para a volta não ter buraco
        if (per){
          const x0 = p.x, m = p.sc * 2 / W;
          if (x0 < m){ p.x = x0 + per; cfg.desenha(p, t, now, dedos); p.x = x0; }
          else if (x0 > 1 - m){ p.x = x0 - per; cfg.desenha(p, t, now, dedos); p.x = x0; }
        }
        cfg.desenha(p, t, now, dedos);
      }
    },
    toque(m, now){
      for (const p of lista){
        if (p.hold) continue;
        const c = centro(p), R = p.sc * (cfg.raioToque || 1.6);
        let toque = false, q0 = null;
        for (let f = 1; f < m.tips.length; f++){ const q = m.tips[f]; if (Math.hypot(q.x - c.x, q.y - c.y) < R){ toque = true; q0 = q; break; } }
        if (toque) p.hover = 1;
        if (toque && m.speed > 120 && now - p.ultToque > 900){
          p.ultToque = now;
          p.kick = Math.max(p.kick, .4); p.glowT = Math.min(1, p.glowT + .4);
          const dx = c.x - q0.x, dy = c.y - q0.y, dd = Math.hypot(dx, dy) || 1;
          p.vx += dx / dd * 45 / W; p.vy += dy / dd * 45 / H;
          if (cfg.aoEncostar) cfg.aoEncostar(p, m, now);
        }
      }
    },
    belisca(m, now){
      let best = null, bd = 1e9;
      for (const p of lista){
        if (p.hold) continue;
        const c = centro(p), d = Math.hypot(m.px - c.x, m.py - c.y);
        if (d < p.sc * (cfg.raioPega || 2.4) + 14 && d < bd){ bd = d; best = p; }
      }
      if (!best) return false;
      pegos.set(m, best);
      best.hold = 1; best.kick = 1; best.glowT = 1;
      best.ox = best.x * W - m.px; best.oy = best.y * H - m.py;
      if (cfg.aoPegar) cfg.aoPegar(best, m, now);
      return true;
    },
    solta(m, now){
      const p = pegos.get(m);
      if (!p) return false;
      pegos.delete(m);
      p.hold = 0; p.kick = 1;
      const a = cfg.direcaoJato ? cfg.direcaoJato(p, m) : -PI / 2 + (rnd() - .5) * .5;
      const f = cfg.forcaJato || 150;
      p.vx += Math.cos(a) * f / W; p.vy += Math.sin(a) * f / H;
      if (cfg.aoSoltar) cfg.aoSoltar(p, m, now);
      return true;
    },
    pego: m => pegos.get(m) || null,
  };
  aoRedimensionar.push(() => g.layout());
  return g;
};

/* ═════════════ desenho e laço ═════════════ */
function pinta(){
  gctx.clearRect(0, 0, W, H);
  let letras = 0;
  for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++){
    const code = chb[i]; if (!code) continue;
    letras++;
    gctx.fillStyle = "rgb(" + cr[i] + "," + cg[i] + "," + cb[i] + ")";
    gctx.fillText(CH[code], x * cw, y * lh);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#04060a"; ctx.fillRect(0, 0, cv.width, cv.height);
  if (BLOOM){
    wctx.clearRect(0, 0, glow.width, glow.height);
    wctx.drawImage(grid, 0, 0, glow.width, glow.height);
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .75; ctx.filter = "blur(" + (3 * DPR) + "px)";
    ctx.drawImage(glow, 0, 0, cv.width, cv.height); ctx.restore();
  }
  ctx.drawImage(grid, 0, 0);
  return letras;
}
let TEMPO = 0, ultimo = 0, quadro = 0;
function tick(now){
  const dt = Math.min(.1, (now - ultimo) / 1000); ultimo = now;
  TEMPO += dt; quadro++; MAR.t = TEMPO;
  passoMouse(now);
  for (const s of ["L", "R"]){
    const m = MAOS[s];
    if (m.on && now - m.visto > 300){ if (m.pin){ m.pin = false; gancho("aoSoltar", m, now); } if (now - m.visto > 500) m.on = false; }
  }
  zb.fill(-Infinity); chb.fill(0);
  if (!MAR.semMar) mar(TEMPO);
  gancho("cena", TEMPO, dt, now);
  passoBolhas(dt);
  if (!MAR.semMaos) desenhaMaos(now);
  const letras = pinta();
  if (quadro % 6 === 0){
    const el = $("hLetras"); if (el) el.textContent = letras.toLocaleString("en-US");
    gancho("hud", MAR.stats);
  }
  requestAnimationFrame(tick);
}

/* ═════════════ câmera + MediaPipe ═════════════ */
const MP = "https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240";
let hands = null, enviando = false, camOn = false;
function carrega(src, ms){
  return new Promise(res => {
    const s = document.createElement("script");
    const to = setTimeout(() => res(false), ms);
    s.onload = () => { clearTimeout(to); res(true); };
    s.onerror = () => { clearTimeout(to); res(false); };
    s.src = src; document.head.appendChild(s);
  });
}
async function bomba(){
  if (!camOn) return;
  if (!enviando && video.readyState >= 2 && hands){
    enviando = true;
    const to = setTimeout(() => { enviando = false; }, 1600);
    try { await hands.send({ image: video }); } catch(e){}
    clearTimeout(to); enviando = false;
  }
  requestAnimationFrame(bomba);
}
function estado(txt){ const e = $("state"); if (e) e.textContent = "● " + txt; }
async function ligaCamera(){
  MAR.initAudio();
  estado("opening the camera…");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }, audio: false });
    video.srcObject = stream; await video.play();
    $("intro").style.display = "none";
    estado("loading hand tracking…");
    if (!window.Hands){ const ok = await carrega(MP + "/hands.js", 15000); if (!ok || !window.Hands) throw new Error("mediapipe"); }
    if (!hands){
      hands = new window.Hands({ locateFile: f => MP + "/" + f });
      hands.setOptions({ maxNumHands: 2, modelComplexity: 0, selfieMode: true, minDetectionConfidence: .55, minTrackingConfidence: .45 });
      hands.onResults(onResults);
      await hands.initialize();
    }
    camOn = true; MAR.modo = "camera"; estado("camera");
    const b = $("bCam"); if (b){ b.classList.add("on"); b.textContent = "camera"; }
    bomba();
  } catch(err){
    const e = $("err"); e.style.display = "block";
    e.textContent = err && err.message === "mediapipe"
      ? "Hand tracking didn't load (no internet?). You can still play with the mouse."
      : "The camera didn't open (" + (err && err.name || "error") + "). Check the browser permission — or download the file and open it in Chrome. You can still play with the mouse.";
    $("intro").style.display = "flex";
    usaMouse(false);
  }
}
function usaMouse(fecha){
  MAR.initAudio();
  MAR.modo = "mouse"; estado("mouse");
  const b = $("bCam"); if (b){ b.classList.remove("on"); b.textContent = "use camera"; }
  if (fecha !== false) $("intro").style.display = "none";
}
MAR.usaMouse = usaMouse;

/* ═════════════ moldura comum da página ═════════════ */
const CSS = `
:root{--bg:#04060a;--ink:#7d8798;--dim:#343b48;--soft:#5f6879;--hi:#c9d1dd;--blue:#6ea8ff}
html,body{margin:0;height:100%;background:var(--bg);overflow:hidden;font-family:ui-monospace,"JetBrains Mono","SF Mono",Menlo,Consolas,monospace;color:var(--ink)}
#cv{position:fixed;inset:0;width:100%;height:100%;display:block;cursor:crosshair}
#video{position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0}
#topo{position:fixed;top:12px;left:16px;font-size:10.5px;color:var(--dim);letter-spacing:.02em;display:flex;gap:14px;align-items:center}
#topo a{color:var(--soft);text-decoration:none;border:1px solid #1b2130;border-radius:999px;padding:3px 9px}
#topo a:hover{color:var(--hi);border-color:#2b3446}
#state{position:fixed;top:12px;right:16px;font-size:11px;color:var(--blue);letter-spacing:.04em}
#hud{position:fixed;left:16px;bottom:12px;font-size:10.5px;line-height:1.7;color:var(--soft);pointer-events:none}
#hud .name{color:#aab3c2}
#hud .row span{margin-right:20px;white-space:nowrap}
#hud b{color:var(--hi);font-weight:400;margin-left:6px}
#ctl{position:fixed;right:16px;bottom:12px;display:flex;gap:8px}
#ctl button{font:inherit;font-size:10.5px;color:var(--soft);background:transparent;border:1px solid #1b2130;padding:5px 10px;border-radius:999px;cursor:pointer;letter-spacing:.04em}
#ctl button:hover{color:var(--hi);border-color:#2b3446}
#ctl button.on{color:var(--blue);border-color:#24365a}
#intro{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 60% 45%,rgba(20,40,90,.35),rgba(4,6,10,.92) 60%);z-index:5}
#intro .box{max-width:470px;padding:0 20px}
#intro h1{font-weight:400;font-size:13px;letter-spacing:.5em;color:var(--hi);margin:0 0 18px}
#intro p{font-size:12px;line-height:1.8;color:var(--ink);margin:0 0 10px}
#intro p em{font-style:normal;color:var(--hi)}
#intro .bt{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
#intro button,#intro a.volta{font:inherit;font-size:11.5px;letter-spacing:.08em;padding:10px 18px;border-radius:999px;cursor:pointer;background:transparent;color:var(--hi);border:1px solid #2b3446;text-decoration:none}
#intro button.pri{background:#0f1a30;border-color:#2c4a86;color:#dbe6ff}
#intro button:hover,#intro a.volta:hover{border-color:var(--blue)}
#err{display:none;color:#e88;font-size:11px;line-height:1.7;margin-top:14px}
@media (max-width:640px){#hud{display:none}}`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* cfg: { nome, dica, titulo, paragrafos:[html], hud:[[rotulo,id]], botoes:[{id,txt,title,on,onclick}] } */
MAR.monta = function(cfg){
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const hud = (cfg.hud || []).map(([r, id]) => `<span>${esc(r)}<b id="${id}">0</b></span>`).join("");
  const botoes = (cfg.botoes || []).map(b => `<button id="${b.id}" class="${b.on ? "on" : ""}" title="${esc(b.title || "")}">${esc(b.txt)}</button>`).join("");
  document.body.insertAdjacentHTML("afterbegin", `
<canvas id="cv"></canvas>
<video id="video" playsinline muted></video>
<div id="topo"><a href="index.html" title="Back to the aquarium menu">← aquarium</a><span>${esc(cfg.dica || "")}</span></div>
<div id="state">● idle</div>
<div id="hud"><div class="name">${esc(cfg.nome)}</div><div class="row">${hud}<span>letters<b id="hLetras">0</b></span></div></div>
<div id="ctl">${botoes}<button id="bCam" title="Switch between camera and mouse">camera</button></div>
<div id="intro"><div class="box"><h1>${esc(cfg.titulo)}</h1>${(cfg.paragrafos || []).map(p => `<p>${p}</p>`).join("")}
<p style="color:var(--soft)">Best with headphones, your hand about an arm's length from the camera.</p>
<div class="bt"><button class="pri" id="bStart">start with camera</button><button id="bMouse">use the mouse</button><a class="volta" href="index.html">back</a></div>
<div id="err"></div></div></div>`);
  cv = $("cv"); ctx = cv.getContext("2d");
  grid = document.createElement("canvas"); gctx = grid.getContext("2d");
  glow = document.createElement("canvas"); wctx = glow.getContext("2d");
  ctx.filter = "blur(2px)"; BLOOM = ctx.filter === "blur(2px)"; ctx.filter = "none";
  video = $("video");
  for (const b of cfg.botoes || []) $(b.id).onclick = () => b.onclick($(b.id));
  $("bStart").onclick = ligaCamera;
  $("bMouse").onclick = () => usaMouse(true);
  $("bCam").onclick = () => { if (MAR.modo === "camera"){ camOn = false; usaMouse(true); } else ligaCamera(); };
  cv.addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  cv.addEventListener("pointerdown", e => { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; MAR.initAudio(); });
  addEventListener("pointerup", () => { mouse.down = false; });
  cv.addEventListener("dblclick", () => { if (MAR.modo === "mouse") gancho("aoFechar", MAOS.R, performance.now()); });
  addEventListener("resize", resize);
};
MAR.inicia = function(){ resize(); ultimo = performance.now(); requestAnimationFrame(tick); };
MAR.setModo = m => { MAR.modo = m; };
MAR.avanca = s => { TEMPO += s; };      // usado só nos testes, para pular no tempo
})();
