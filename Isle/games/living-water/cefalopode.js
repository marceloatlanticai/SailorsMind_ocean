/* ═══════════════════════════════════════════════════════════════
   CEFALÓPODES — o que o polvo e a lula compartilham
   · braços de tubo com ventosas, animados por ondas que correm
   · cada braço é uma escala de marimba (base grave → ponta aguda)
   · tocar: o braço se enrola no dedo e acende
   · beliscar e puxar: o braço vira corda até a sua mão, afina,
     a nota estica junto e o bicho acende até ficar branco luminoso
   · cores vivas que trocam em onda pelo corpo (como a água-viva)
   ═══════════════════════════════════════════════════════════════ */
(() => {
"use strict";
const { TAU, PI, clamp, smooth, rnd, P, N, put, xf, xfn, nota } = MAR;

/* paletas: pele, padrão escuro, pintas claras, ventosas, luz extra */
const PALETAS = [
  { pele: [255, 118, 70], escuro: [150, 40, 52], claro: [255, 205, 150], vent: [255, 214, 200], luz: 0 },     // coral
  { pele: [255, 64, 170], escuro: [120, 18, 96], claro: [255, 186, 236], vent: [255, 220, 245], luz: .1 },    // magenta
  { pele: [60, 150, 255], escuro: [18, 40, 150], claro: [180, 226, 255], vent: [214, 238, 255], luz: .15 },   // azul elétrico
  { pele: [176, 92, 255], escuro: [66, 26, 140], claro: [236, 196, 255], vent: [242, 222, 255], luz: .12 },   // violeta
  { pele: [255, 204, 60], escuro: [170, 86, 20], claro: [255, 244, 176], vent: [255, 248, 220], luz: .1 },    // ouro
  { pele: [40, 236, 204], escuro: [10, 110, 120], claro: [190, 255, 242], vent: [220, 255, 248], luz: .15 },   // turquesa
  { pele: [236, 242, 255], escuro: [168, 192, 255], claro: [255, 255, 255], vent: [255, 255, 255], luz: .7 },  // branco luminoso
];
const BRANCO = 6;

const CEF = window.CEF = { PALETAS, BRANCO, r: 0, g: 0, b: 0 };

CEF.cria = function(cfg){
  const NS = cfg.ns || 72, NM = cfg.nm || 14, NSEG = cfg.nseg || 7;
  const C = {
    o: cfg.pose,                                   // {x, y, sc, yaw, roll, cam, dX, dY}
    bracos: [],
    pal: cfg.paleta || 0, palOld: cfg.paleta || 0, onda: 9,
    brilho: 0, branco: 0, carinho: 0, palidez: 0, abre: 1, excit: 0,
    notasDesdeCor: 0, ultCor: performance.now(), voz: null,
    NS, NSEG,
  };
  for (let k = 0; k < cfg.n; k++){
    const d = cfg.braco(k);                         // {a, base:[x,y,z], len, raio, curl, gravidade, clava, notaBase}
    C.bracos.push(Object.assign({
      k, fase: rnd() * 6, fase2: rnd() * 6, gravidade: .55, curl: 1, raio: .165, clava: false, notaBase: 50,
      cx: new Float32Array(NS), cy: new Float32Array(NS), cz: new Float32Array(NS),
      tx: new Float32Array(NS), ty: new Float32Array(NS),
      sx: new Float32Array(NS), sy: new Float32Array(NS), rp: new Float32Array(NS),
      ox: new Float32Array(NS), oy: new Float32Array(NS), afina: new Float32Array(NS).fill(1),
      flash: [], toque: null, pega: null, mola: null, curlToque: 0, brilhoSeg: new Float32Array(NSEG), grau: 0,
    }, d));
  }
  // a escala de cada braço começa num grau diferente, da esquerda para a direita
  C.bracos.slice().sort((p, q) => Math.cos(p.a) - Math.cos(q.a)).forEach((b, i) => b.grau = i);
  const notaDe = (b, seg) => nota(b.grau + seg, b.notaBase);
  C.notaDe = notaDe;

  /* ── cor ──────────────────────────────────────────────── */
  C.trocaCor = function(alvo){
    const now = performance.now();
    if (now - C.ultCor < 900 && alvo === undefined) return;
    C.ultCor = now;
    C.palOld = C.pal;
    if (alvo !== undefined) C.pal = alvo;
    else { let n; do { n = Math.floor(rnd() * PALETAS.length); } while (n === C.pal); C.pal = n; }
    C.onda = 0; C.notasDesdeCor = 0;
  };
  /* cor da pele num ponto: way = 0 no alto do corpo, 1 na ponta dos braços */
  C.corEm = function(way, u, th, t, extra){
    const A = PALETAS[C.palOld], B = PALETAS[C.pal];
    const d = C.onda - way;
    const on = smooth(d / .2), banda = .9 * Math.exp(-((d / .07) ** 2));
    const mix = (a, b) => a + (b - a) * on;
    const pele = [mix(A.pele[0], B.pele[0]), mix(A.pele[1], B.pele[1]), mix(A.pele[2], B.pele[2])];
    const esc = [mix(A.escuro[0], B.escuro[0]), mix(A.escuro[1], B.escuro[1]), mix(A.escuro[2], B.escuro[2])];
    const cla = [mix(A.claro[0], B.claro[0]), mix(A.claro[1], B.claro[1]), mix(A.claro[2], B.claro[2])];
    // nuvens que passam pela pele: mais rápidas quando ele está agitado
    const vel = 1.7 + C.excit * 5;
    const nuvem = Math.pow(.5 + .5 * Math.sin(u * 9 - t * vel + th * 1.4), 3) * (.25 + C.carinho * .55 + C.excit * .3);
    const mancha = Math.sin(th * 13 + u * 30) * Math.sin(th * 7 - u * 21) > .5 ? .45 : 0;
    let r = pele[0] + (esc[0] - pele[0]) * nuvem, g = pele[1] + (esc[1] - pele[1]) * nuvem, b = pele[2] + (esc[2] - pele[2]) * nuvem;
    if (mancha){ r += (cla[0] - r) * mancha; g += (cla[1] - g) * mancha; b += (cla[2] - b) * mancha; }
    const q = Math.min(1, banda + (extra || 0) * .6 + C.branco);
    if (q > 0){ r += (255 - r) * q; g += (255 - g) * q; b += (255 - b) * q; }
    if (C.palidez > 0){ r += (226 - r) * C.palidez; g += (220 - g) * C.palidez; b += (214 - b) * C.palidez; }
    CEF.r = r; CEF.g = g; CEF.b = b;
    // quanto a mais de luz (o branco luminoso brilha de verdade)
    CEF.ganho = 1 + C.branco * .55 + (A.luz + (B.luz - A.luz) * on) * .45 + C.brilho * .35 + banda * .3;
  };

  /* ── braços: forma ────────────────────────────────────── */
  function integra(b, t){
    const lado = Math.cos(b.a) >= 0 ? 1 : -1;
    const centro = cfg.centroLeque === undefined ? 1.5 * PI : cfg.centroLeque;
    const a0 = centro + (b.a - centro) * C.abre;
    const ds = b.len / (NS - 1);
    let x = b.base[0], y = b.base[1], z = b.base[2];
    let th = a0;
    const resp = 1 + .35 * Math.sin(.7 * t + b.fase);
    for (let i = 0; i < NS; i++){
      const s = i / (NS - 1);
      // duas ondas: uma desce pelo braço, outra sobe mais devagar — fica orgânico
      const onda = (.75 * Math.sin(1.35 * t - 4.6 * s + b.fase) + .35 * Math.sin(.8 * t + 3.1 * s + b.fase2)) * (.25 + s) * (1 + C.excit * .6);
      const cai = -lado * b.gravidade * (1 - s);
      const enrola = lado * b.curl * 4.6 * smooth((s - .45) / .55) * resp * (1 + b.curlToque * .9);
      const prof = .3 * s * s * Math.sin(1.05 * t + b.fase * 2 + 2.5 * s);
      b.cx[i] = x; b.cy[i] = y; b.cz[i] = z + prof;
      const dx = Math.cos(th), dy = Math.sin(th);
      b.tx[i] = dx; b.ty[i] = dy;
      x += dx * ds; y += dy * ds;
      th += (onda + cai + enrola) * ds;
    }
  }
  /* deslocamentos na tela: curiosidade, enrolar no dedo, ser puxado, mola */
  function deslocamentos(b, now, dedos){
    b.ox.fill(0); b.oy.fill(0); b.afina.fill(1);
    // curiosos: as pontas se aproximam um pouco da mão
    const alc = C.o.sc * 1.6;
    for (const d of dedos){
      for (let i = NS >> 1; i < NS; i += 1){
        const dx = d.x - b.sx[i], dy = d.y - b.sy[i], dd = Math.hypot(dx, dy);
        if (dd < alc && dd > 1){ const s = i / (NS - 1), w = (1 - dd / alc) * s * s * .22; b.ox[i] += dx * w; b.oy[i] += dy * w; }
      }
    }
    if (b.toque){
      const age = (now - b.toque.t0) / 1000;
      const fade = Math.max(0, 1 - age / 1.1);
      if (fade <= 0) b.toque = null;
      else {
        const it = b.toque.i, F = b.toque;
        for (let i = it; i < NS; i++){
          const w = smooth((i - it) / (NS * .4)) * fade;
          if (w <= 0) continue;
          const th = w * 2.6 * F.sinal, c = Math.cos(th), s = Math.sin(th);
          const qx = b.sx[i] - F.x, qy = b.sy[i] - F.y, k = 1 - .35 * w;
          b.ox[i] += F.x + (qx * c - qy * s) * k - b.sx[i];
          b.oy[i] += F.y + (qx * s + qy * c) * k - b.sy[i];
        }
      }
    }
    if (b.pega){
      // vira corda: da base até a mão numa curva suave; o resto segue da mão
      const g = b.pega, i0 = Math.max(2, g.i0);
      const k = smooth((now - g.t0) / 180);
      const B0x = b.sx[0], B0y = b.sy[0];
      let Hx = g.m.px, Hy = g.m.py;
      let compOrig = 0;
      for (let i = 1; i <= i0; i++) compOrig += Math.hypot(b.sx[i] - b.sx[i - 1], b.sy[i] - b.sy[i - 1]);
      const maxL = compOrig * 2.1, dH = Math.hypot(Hx - B0x, Hy - B0y);
      if (dH > maxL){ Hx = B0x + (Hx - B0x) / dH * maxL; Hy = B0y + (Hy - B0y) / dH * maxL; }
      const im = i0 >> 1;
      const Cx = b.sx[im] + (Hx - b.sx[i0]) * .5, Cy = b.sy[im] + (Hy - b.sy[i0]) * .5;
      let comp = 0, px = B0x, py = B0y;
      const alvo = g.alvo || (g.alvo = new Float32Array(NS * 2));
      for (let i = 0; i <= i0; i++){
        const u = i / i0, a = (1 - u) * (1 - u), bb = 2 * u * (1 - u), c = u * u;
        const X = a * B0x + bb * Cx + c * Hx, Y = a * B0y + bb * Cy + c * Hy;
        alvo[i * 2] = X; alvo[i * 2 + 1] = Y;
        if (i) comp += Math.hypot(X - px, Y - py);
        px = X; py = Y;
      }
      // o resto do braço sai da mão, girando junto com a corda
      const tox = b.sx[Math.min(NS - 1, i0 + 1)] - b.sx[i0], toy = b.sy[Math.min(NS - 1, i0 + 1)] - b.sy[i0];
      const tnx = Hx - Cx, tny = Hy - Cy;
      const ang = Math.atan2(tny, tnx) - Math.atan2(toy, tox);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let i = i0 + 1; i < NS; i++){
        const qx = b.sx[i] - b.sx[i0], qy = b.sy[i] - b.sy[i0];
        alvo[i * 2] = Hx + qx * ca - qy * sa; alvo[i * 2 + 1] = Hy + qx * sa + qy * ca;
      }
      g.estica = compOrig > 1 ? comp / compOrig : 1;
      const fino = clamp(1 / Math.sqrt(Math.max(1, g.estica)), .42, 1);
      for (let i = 0; i < NS; i++){
        b.ox[i] = b.ox[i] * (1 - k) + (alvo[i * 2] - b.sx[i]) * k;
        b.oy[i] = b.oy[i] * (1 - k) + (alvo[i * 2 + 1] - b.sy[i]) * k;
        if (i <= i0) b.afina[i] = 1 + (fino - 1) * k * Math.sin(PI * Math.min(1, i / i0 * .9 + .1));
      }
      g.ultOx = Float32Array.from(b.ox); g.ultOy = Float32Array.from(b.oy);
    } else if (b.mola){
      // volta como mola, sem pulo
      const age = (now - b.mola.t0) / 1000;
      if (age > 1.8) b.mola = null;
      else {
        const e = Math.exp(-age * 3.6) * Math.cos(age * 8.5);
        for (let i = 0; i < NS; i++){ b.ox[i] += b.mola.ox[i] * e; b.oy[i] += b.mola.oy[i] * e; }
      }
    }
  }
  /* ── braços: desenho ──────────────────────────────────── */
  function desenha(b, t, now, dedos){
    MAR.pose(C.o);
    for (let i = 0; i < NS; i++){
      xf(b.cx[i], b.cy[i], b.cz[i]);
      b.sx[i] = P[0]; b.sy[i] = P[1];
    }
    deslocamentos(b, now, dedos);
    const wayB = cfg.wayBraco === undefined ? .3 : cfg.wayBraco;
    for (let i = 0; i < NS; i++){
      const s = i / (NS - 1);
      let r = (b.raio * Math.pow(1 - s, .9) + .016) * b.afina[i];
      if (b.clava) r *= 1 + 1.7 * Math.exp(-(((s - .87) / .075) ** 2));
      b.rp[i] = r * C.o.sc;
      const tx = b.tx[i], ty = b.ty[i];
      let n2x = ty, n2y = -tx;                         // T × (0,0,1)
      const ox = b.ox[i], oy = b.oy[i];
      const seg = Math.min(NSEG - 1, Math.max(0, Math.floor((s - .1) / .9 * NSEG)));
      const brilho = b.brilhoSeg[seg] * (s > .08 ? 1 : 0);
      let fl = 0;
      for (const f of b.flash){
        const age = (now - f.t0) / 1000, dd = Math.abs(s - f.s) - age * .9;
        fl += Math.exp(-((dd / .08) ** 2)) * Math.max(0, 1 - age / 1.2);
      }
      fl = Math.min(1, fl);
      const puxado = b.pega ? clamp((b.pega.estica - 1) * 1.5) : 0;
      C.corEm(wayB + s * (1 - wayB), .5 + s * .5, b.a + s * 3, t, fl + brilho * .4 + puxado * .5);
      const cr = CEF.r, cg = CEF.g, cb = CEF.b, ganho = CEF.ganho;
      for (let m = 0; m < NM; m++){
        const ps = m / NM * TAU + (i % 2) * (PI / NM);
        const c = Math.cos(ps), sn = Math.sin(ps);
        const nx = sn * n2x, ny = sn * n2y, nz = c;
        xf(b.cx[i] + nx * r, b.cy[i] + ny * r, b.cz[i] + nz * r);
        const sx = P[0] + ox, sy = P[1] + oy, sz = P[2];
        xfn(nx, ny, nz);
        const shade = MAR.luz();
        const lit = ((.45 + .92 * shade) * (1 - .18 * s) + fl * .4) * ganho;
        put(sx, sy, sz, MAR.rampa(Math.min(1, shade + (ganho - 1) * .4), (((i * 7 + m * 13) % 5) / 5 - .4) * 2),
          Math.min(255, cr * lit), Math.min(255, cg * lit), Math.min(255, cb * lit));
      }
      // ventosas: duas fileiras viradas para nós (na clava, mais juntas)
      const passo = b.clava && s > .78 ? 2 : 3;
      if (i % passo === 1 && s > .05 && s < .97 && (!b.clava || s > .78 || i % 6 === 1)){
        const pal = PALETAS[C.pal];
        for (const dsg of [-.5, .5]){
          const ps = dsg * (i % 6 === 1 ? 1 : .6);
          const c = Math.cos(ps), sn = Math.sin(ps);
          const nx = sn * n2x, ny = sn * n2y, nz = c;
          xf(b.cx[i] + nx * r * 1.05, b.cy[i] + ny * r * 1.05, b.cz[i] + nz * r * 1.05);
          xfn(nx, ny, nz);
          if (N[2] < -.15) continue;
          const sh = MAR.luz(), gl = brilho;
          const lit = (.62 + .7 * sh + gl * .6) * ganho;
          const code = s < .35 ? 79 : s < .7 ? 111 : 46;
          const v = pal.vent;
          put(P[0] + ox, P[1] + oy, P[2] + .09, code, Math.min(255, v[0] * lit), Math.min(255, v[1] * lit), Math.min(255, v[2] * lit));
        }
      }
    }
  }

  /* ── passo e desenho de todos ─────────────────────────── */
  C.passo = function(t, dt, now){
    C.carinho *= Math.exp(-dt * .8);
    C.palidez *= Math.exp(-dt * .55);
    C.brilho *= Math.exp(-dt * 1.4);
    C.excit *= Math.exp(-dt * .5);
    if (C.onda < 3) C.onda += dt * 1.15;
    // branco luminoso enquanto algum braço está bem esticado
    let est = 0;
    for (const b of C.bracos) if (b.pega) est = Math.max(est, b.pega.estica || 1);
    const alvoB = clamp((est - 1.25) / .7);
    C.branco += (alvoB - C.branco) * Math.min(1, dt * (alvoB > C.branco ? 5 : 1.6));
    for (const b of C.bracos){
      b.curlToque *= Math.exp(-dt * 1.2);
      for (let s = 0; s < NSEG; s++) b.brilhoSeg[s] *= Math.exp(-dt * 2.2);
      b.flash = b.flash.filter(f => now - f.t0 < 1300);
      integra(b, t);
    }
    // de tempos em tempos ele muda de cor sozinho
    if (now - C.ultCor > 22000) C.trocaCor();
    C.atualizaVoz();
  };
  C.desenhaBracos = function(t, now, dedos){ for (const b of C.bracos) desenha(b, t, now, dedos); };

  /* ── toques ───────────────────────────────────────────── */
  C.tocar = function(m, now){
    if (!m.prev.length) return;
    m.dados.ult = m.dados.ult || {};
    m.dados.ultNota = m.dados.ultNota || 0;
    for (let f = 1; f < m.tips.length; f++){
      const q = m.tips[f];
      let achou = null;
      for (const b of C.bracos){
        if (b.pega) continue;
        for (let i = 4; i < NS; i += 2){
          const d = Math.hypot(q.x - (b.sx[i] + b.ox[i]), q.y - (b.sy[i] + b.oy[i]));
          if (d < b.rp[i] * 1.5 + 9){ achou = { b, i }; break; }
        }
        if (achou) break;
      }
      if (!achou){ m.dados.ult[f] = null; continue; }
      const { b, i } = achou;
      const s = i / (NS - 1);
      const seg = Math.min(NSEG - 1, Math.max(0, Math.floor((s - .1) / .9 * NSEG)));
      const chave = b.k * 10 + seg;
      if (m.dados.ult[f] === chave) continue;
      m.dados.ult[f] = chave;
      b.ultSeg = b.ultSeg || {};
      if (now - (b.ultSeg[seg] || 0) < 200 || now - m.dados.ultNota < 55) continue;
      b.ultSeg[seg] = now; m.dados.ultNota = now;
      const vel = clamp(.38 + m.speed / 2400, .38, 1);
      MAR.marimba(notaDe(b, seg), vel, q.x / MAR.W);
      if (cfg.aoNota) cfg.aoNota(b, seg);
      b.brilhoSeg[seg] = 1;
      b.flash.push({ s, t0: now }); if (b.flash.length > 4) b.flash.shift();
      b.curlToque = Math.min(1.2, b.curlToque + .35);
      C.brilho = Math.min(1, C.brilho + .12); C.excit = Math.min(1, C.excit + .08);
      if (++C.notasDesdeCor >= 12) C.trocaCor();
      const pv = m.prev[f] || q;
      const tx = b.sx[Math.min(NS - 1, i + 2)] - b.sx[i], ty = b.sy[Math.min(NS - 1, i + 2)] - b.sy[i];
      const sinal = Math.sign(tx * (q.y - pv.y) - ty * (q.x - pv.x)) || 1;
      if (!b.toque || now - b.toque.t0 > 350) b.toque = { x: q.x, y: q.y, i, t0: now, sinal };
    }
  };
  C.beliscar = function(m, now){
    let best = null, bd = 1e9;
    for (const b of C.bracos){
      if (b.pega) continue;
      for (let i = 8; i < NS; i += 2){
        const d = Math.hypot(m.px - (b.sx[i] + b.ox[i]), m.py - (b.sy[i] + b.oy[i]));
        if (d < b.rp[i] * 2.2 + 22 && d < bd){ bd = d; best = { b, i }; }
      }
    }
    if (!best) return false;
    const { b, i } = best;
    const s = i / (NS - 1), seg = Math.min(NSEG - 1, Math.floor((s - .1) / .9 * NSEG));
    b.pega = { m, i0: i, t0: now, nota: notaDe(b, seg), estica: 1 };
    b.mola = null; b.toque = null;
    m.pega = b;
    MAR.marimba(b.pega.nota, .8, m.px / MAR.W);
    b.brilhoSeg[seg] = 1;
    C.excit = Math.min(1, C.excit + .3);
    criaVoz();
    return true;
  };
  C.soltar = function(m, now){
    const b = m.pega;
    if (!b || !b.pega || b.pega.m !== m) return false;
    m.pega = null;
    const g = b.pega, n0 = g.nota, est = g.estica || 1;
    b.mola = { ox: g.ultOx || new Float32Array(NS), oy: g.ultOy || new Float32Array(NS), t0: now };
    b.pega = null;
    // boing: a marimba desce quicando
    if (est > 1.2){
      const passos = Math.min(5, 2 + Math.round((est - 1) * 3));
      for (let k = 0; k < passos; k++) setTimeout(() => MAR.marimba(n0 + 7 - k * 3, .6 - k * .08, m.px / MAR.W), k * 75);
    }
    if (est > 1.35) C.trocaCor();
    b.curlToque = 1;
    C.brilho = 1;
    return true;
  };

  /* ── a voz do braço esticado ──────────────────────────── */
  function criaVoz(){
    if (C.voz || !MAR.AC) return;
    const AC = MAR.AC;
    const o = AC.createOscillator(); o.type = "triangle";
    const o2 = AC.createOscillator(); o2.type = "sine";
    const vib = AC.createOscillator(); vib.frequency.value = 5.5;
    const vg = AC.createGain(); vg.gain.value = 0;
    vib.connect(vg); vg.connect(o.detune); vg.connect(o2.detune);
    const g = AC.createGain(); g.gain.value = 0;
    const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1200;
    o.connect(g); o2.connect(g); g.connect(lp); lp.connect(MAR.bus);
    o.start(); o2.start(); vib.start();
    C.voz = { o, o2, g, vg, lp };
  }
  C.atualizaVoz = function(){
    if (!C.voz || !MAR.AC) return;
    let b = null;
    for (const q of C.bracos) if (q.pega && (!b || q.pega.estica > b.pega.estica)) b = q;
    const tt = MAR.AC.currentTime, v = C.voz;
    if (b){
      // a nota sobe conforme estica (até uma oitava), com vibrato quando está no limite
      const est = b.pega.estica || 1;
      const semi = clamp((est - 1) * 10, 0, 12);
      const f0 = MAR.hz(b.pega.nota) * Math.pow(2, semi / 12);
      v.o.frequency.setTargetAtTime(f0, tt, .05); v.o2.frequency.setTargetAtTime(f0 * 2, tt, .05);
      v.g.gain.setTargetAtTime(.06 + Math.min(.08, (est - 1) * .1), tt, .08);
      v.vg.gain.setTargetAtTime(4 + semi * 2, tt, .2);
      v.lp.frequency.setTargetAtTime(900 + semi * 220, tt, .1);
    } else {
      v.g.gain.setTargetAtTime(0, tt, .15);
    }
  };
  return C;
};

/* tinta: nuvem escura que cobre o bicho */
CEF.tinta = function(x, y, n = 230){
  for (let i = 0; i < n; i++){
    const tom = .7 + rnd() * .6;
    MAR.soltaBolhas(x, y, 1, [70 * tom, 42 * tom, 96 * tom], 1.6 + rnd() * 1.6,
      { chars: "@B%#&8$Wm*:.", vida: 2.6, sobe: 4, arrasto: 1.2, z: 8 + rnd() });
  }
};
})();
