// Escritório dos robôs em 3D (Three.js). Um andar só, com duas alas (PC e banco) e o portal no meio.
// Movimento só quando significa alguma coisa: robô parado fica apagado na base de recarga, na porta da própria sala;
// quem está trabalhando acende e entra na sala; quem falhou fica na porta, em vermelho; só o Gerente circula,
// indo até a porta das salas que têm pendência. Parado, o desenho roda a poucos quadros por segundo (leve no computador).
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';
let THREE = null;

// posições das salas em cada ala (unidades 3D; cada ala é um piso de 14 x 9; as alas ficam lado a lado no mesmo andar)
const SALAS3D = {
  pc: { whatsapp: [-4.4, -2.5], renasoft: [0, -2.5], fechamento: [4.4, -2.5], coletas: [-3.6, 2.2], portaria: [3.6, 2.2] },
  banco: { umov: [-4.4, -2.5], planilha: [0, -2.5], locais: [4.4, -2.5], usuarios: [-3.6, 2.2], banco: [3.2, 2.2] },
};
const ORDEM = ['pc', 'banco'];
const OFF = { pc: -7.9, banco: 7.9 }; // deslocamento de cada ala no eixo x (o portal fica em x = 0)
const ALT = 4.2, LARG = 14, PROF = 9;

export async function criarEscritorio3D({ andares, salas, onSala, onAndar, onRobo, alta = false }) {
  if (!THREE) THREE = await import(THREE_URL);
  const T = THREE;
  const el = document.createElement('div');
  el.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;border-radius:14px;background:linear-gradient(#2B3A55 0%,#5D6F8E 55%,#1A1C22 100%);touch-action:none';
  const camada = document.createElement('div'); camada.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:Poppins,system-ui,sans-serif';
  const renderer = new T.WebGLRenderer({ antialias: alta, alpha: true, powerPreference: alta ? 'high-performance' : 'low-power' });
  let pr = alta ? Math.min(window.devicePixelRatio || 1, 1.25) : 1; renderer.setPixelRatio(pr);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const forte = false; // sem sombras (pesavam no computador)
  renderer.shadowMap.enabled = forte; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  el.appendChild(renderer.domElement); el.appendChild(camada);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;cursor:grab';

  const cena = new T.Scene();
  cena.fog = new T.Fog(0x3A4558, 55, 130);
  const cam = new T.PerspectiveCamera(38, 1, 0.1, 220);
  // ambiente para reflexos (vidro, metal): uma sala com painéis de luz, pré-filtrada
  { const env = new T.Scene(); env.background = new T.Color(0x20242E);
    const pl = (c, w, h, x, y, z, ry, rx = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    pl(0xFFFFFF, 20, 6, 0, 18, 0, 0, Math.PI / 2); pl(0x9FB8E0, 30, 10, 0, 5, -18, 0); pl(0xFFE2C0, 30, 8, 0, 4, 18, Math.PI); pl(0x3A3430, 60, 60, 0, -6, 0, 0, -Math.PI / 2);
    const pm = new T.PMREMGenerator(renderer); cena.environment = pm.fromScene(env, 0.04).texture; pm.dispose(); }
  cena.add(new T.HemisphereLight(0xDDE6FF, 0x3A2E24, 0.55));
  const sol = new T.DirectionalLight(0xFFF1DE, 2.2); sol.position.set(14, 34, 18); sol.castShadow = forte;
  sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -16, right: 16, top: 22, bottom: -14, near: 1, far: 90 }); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.02;
  sol.target.position.set(0, 6, 0); cena.add(sol, sol.target);
  const luzPortal = new T.PointLight(0xDB2242, 6, 14, 1.6); if (alta) cena.add(luzPortal);

  const mat = (c, extra = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.05, ...extra });
  // texturas desenhadas em canvas (sem baixar imagens)
  const tela = (w, h, fn, rep = [1, 1]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return t; };
  const texMadeira = tela(512, 512, (g, w, h) => { for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 64; x < w; x += 128) { const v = 120 + Math.random() * 40; g.fillStyle = `rgb(${v * 0.78 | 0},${v * 0.58 | 0},${v * 0.4 | 0})`; g.fillRect(x, y, 128, 32);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(x, y, 128, 32); for (let k = 0; k < 6; k++) { g.strokeStyle = `rgba(60,35,20,${0.08 + Math.random() * 0.1})`; g.lineWidth = 1; g.beginPath(); const yy = y + 4 + Math.random() * 24; g.moveTo(x, yy); g.bezierCurveTo(x + 40, yy + 3, x + 80, yy - 3, x + 128, yy); g.stroke(); } } }, [3.5, 2.25]);
  const texConcreto = tela(256, 256, (g, w, h) => { g.fillStyle = '#6E6B68'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { const v = 90 + Math.random() * 40; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [6, 1]);
  const texCarpete = tela(128, 128, (g, w, h) => { g.fillStyle = '#5E6470'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { const v = Math.random() * 60; g.fillStyle = `rgba(${v},${v},${v},.25)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } }, [2, 1.5]);
  const texAsfalto = tela(256, 256, (g, w, h) => { g.fillStyle = '#23252A'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = 30 + Math.random() * 40; g.fillStyle = `rgba(${v},${v},${v + 5},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }, [12, 12]);
  const vidroM = new T.MeshStandardMaterial({ color: 0xA9C8EE, metalness: 0.9, roughness: 0.06, transparent: true, opacity: 0.22, depthWrite: false });
  const metalM = new T.MeshStandardMaterial({ color: 0x9AA0AA, metalness: 0.85, roughness: 0.3 });
  const pretoM = new T.MeshStandardMaterial({ color: 0x141418, metalness: 0.2, roughness: 0.45 });
  const madeiraMesa = new T.MeshStandardMaterial({ color: 0xB08A64, roughness: 0.55 });
  const cil = (rt, rb, h, m, seg = 16) => new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
  const caixa = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
  const clicaveis = [], luminarias = [], clicaveisR = [];
  const lumM = new T.MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0xFFF4E0, emissiveIntensity: 1.4 });
  const andaresG = {};

  // ===== rótulos HTML projetados na tela =====
  const rotulos = [];
  function rotulo(html, obj, dy, estilo = '') {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;will-change:transform;' + estilo;
    d.innerHTML = html; camada.appendChild(d);
    const r = { d, obj, dy, vis: true }; rotulos.push(r); return r;
  }

  // ===== terreno em volta: asfalto, calçada e gramado =====
  { const chao = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshStandardMaterial({ map: texAsfalto, roughness: 0.95 })); chao.rotation.x = -Math.PI / 2; chao.position.y = -0.24; chao.receiveShadow = true; cena.add(chao);
    const calc = caixa(LARG + 4, 0.08, PROF + 4, mat(0x8E8A84, { roughness: 0.9 })); calc.position.y = -0.2; calc.receiveShadow = true; cena.add(calc);
    const grama = caixa(LARG + 10, 0.05, 4, mat(0x2F5A33, { roughness: 1 })); grama.position.set(0, -0.21, -PROF / 2 - 5); cena.add(grama);
    for (let x = -14; x <= 14; x += 4) { const f = caixa(1.6, 0.01, 0.18, mat(0xE8E2C8, { roughness: 0.8 })); f.position.set(x, -0.235, PROF / 2 + 5); cena.add(f); } }

  function planta(x, z) { const p = new T.Group(); p.position.set(x, 0, z);
    const vaso = cil(0.24, 0.18, 0.45, mat(0xE9E4DA, { roughness: 0.5 })); vaso.position.y = 0.225; p.add(vaso);
    const fm = mat(0x2E6B3E, { roughness: 0.8 }), fm2 = mat(0x3F8A52, { roughness: 0.8 });
    for (let i = 0; i < 9; i++) { const f = new T.Mesh(new T.ConeGeometry(0.09, 0.7 + Math.random() * 0.3, 5), i % 2 ? fm : fm2); const a = i / 9 * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.08, 0.75, Math.sin(a) * 0.08); f.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); p.add(f); }
    return p; }
  function cadeira(cx, cz, rot = 0) { const c = new T.Group(); c.position.set(cx, 0, cz); c.rotation.y = rot;
    const base = cil(0.24, 0.24, 0.03, pretoM, 5); base.position.y = 0.06; c.add(base); const haste = cil(0.03, 0.03, 0.3, metalM, 8); haste.position.y = 0.22; c.add(haste);
    const as = caixa(0.42, 0.07, 0.42, pretoM); as.position.y = 0.4; c.add(as); const enc = caixa(0.42, 0.45, 0.06, pretoM); enc.position.set(0, 0.66, 0.2); c.add(enc); return c; }

  // ===== prédio =====
  ORDEM.forEach((id, i) => {
    const a = andares.find(x => x.id === id); if (!a) return;
    const g = new T.Group(); g.position.set(OFF[id], 0, 0); cena.add(g);
    const corA = new T.Color(a.cor);
    const laje = caixa(LARG + 0.3, 0.26, PROF + 0.3, mat(0xFFFFFF, { map: texConcreto, roughness: 0.9 })); laje.position.y = -0.13; g.add(laje); laje.userData = { andar: id }; clicaveis.push(laje);
    const piso = new T.Mesh(new T.PlaneGeometry(LARG - 0.2, PROF - 0.2), new T.MeshStandardMaterial({ map: id === 'banco' ? texConcreto : texMadeira, roughness: id === 'banco' ? 0.85 : 0.45, metalness: 0.02 }));
    piso.rotation.x = -Math.PI / 2; piso.position.y = 0.006; piso.receiveShadow = true; g.add(piso);
    // forro com luminárias (aparece por baixo da laje do andar de cima)
    // faixa colorida do andar e colunas
    const faixa = caixa(LARG, 0.06, 0.12, mat(corA, { emissive: corA, emissiveIntensity: 0.6 })); faixa.position.set(0, -0.05, PROF / 2 + 0.02); g.add(faixa);
    const hC = ALT - 0.26;
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1]].forEach(([sx, sz]) => { const c = caixa(0.34, hC, 0.34, mat(0xD9D6D0, { roughness: 0.6 })); c.position.set(sx * (LARG / 2 - 0.17), hC / 2, sz * (PROF / 2 - 0.17)); g.add(c); });
    // pele de vidro no fundo e na lateral esquerda, com caixilhos
    const vF = caixa(LARG - 0.4, hC, 0.04, vidroM); vF.position.set(0, hC / 2, -PROF / 2 + 0.1); vF.userData.semSombra = true; g.add(vF);
    const vL = caixa(0.04, hC, PROF - 0.4, vidroM); vL.position.set(-LARG / 2 + 0.1, hC / 2, 0); vL.userData.semSombra = true; g.add(vL);
    for (let x = -LARG / 2 + 1.75; x < LARG / 2; x += 1.75) { const m = caixa(0.06, hC, 0.08, pretoM); m.position.set(x, hC / 2, -PROF / 2 + 0.1); g.add(m); }
    for (let z = -PROF / 2 + 1.5; z < PROF / 2; z += 1.5) { const m = caixa(0.08, hC, 0.06, pretoM); m.position.set(-LARG / 2 + 0.1, hC / 2, z); g.add(m); }
    [0.9, hC - 0.04].forEach(y => { const t1 = caixa(LARG - 0.4, 0.06, 0.08, pretoM); t1.position.set(0, y, -PROF / 2 + 0.1); g.add(t1); const t2 = caixa(0.08, 0.06, PROF - 0.4, pretoM); t2.position.set(-LARG / 2 + 0.1, y, 0); g.add(t2); });
    // guarda-corpo de vidro na frente e na lateral direita (deixa ver dentro)
    const gc = caixa(LARG - 0.4, 0.9, 0.03, vidroM); gc.position.set(0, 0.45, PROF / 2 - 0.1); gc.userData.semSombra = true; g.add(gc);
    const gc2 = caixa(0.03, 0.9, PROF - 0.4, vidroM); gc2.position.set(LARG / 2 - 0.1, 0.45, 0); gc2.userData.semSombra = true; g.add(gc2);
    const cor1 = caixa(LARG - 0.4, 0.05, 0.06, metalM); cor1.position.set(0, 0.92, PROF / 2 - 0.1); g.add(cor1); const cor2 = caixa(0.06, 0.05, PROF - 0.4, metalM); cor2.position.set(LARG / 2 - 0.1, 0.92, 0); g.add(cor2);
    // plantas em vasos
    [[-6.2, 3.7], [6.2, 3.7], [6.2, -3.7], [-6.2, -3.7], [-1.8, 3.6]].forEach(([x, z]) => g.add(planta(x, z)));
    const placa = rotulo(`<div style="display:flex;flex-direction:column;align-items:flex-start;border-left:4px solid ${a.cor};padding:2px 8px;background:#0B0A0Ccc;border-radius:0 8px 8px 0"><b style="font-size:13px;color:${a.cor}">${a.nome}</b><span style="font-size:10px;color:#C9C9CC">${a.sub}</span></div>`, null, 0, 'transform:translate(0,-50%);pointer-events:auto;cursor:pointer');
    placa.pos = new T.Vector3(OFF[id] - LARG / 2 + 0.3, 0.2, PROF / 2 + 0.6); placa.andar = id;
    placa.d.onclick = () => onAndar && onAndar(id);
    andaresG[id] = { g, i, placa, salas: {} };
    // salas do andar
    Object.entries(SALAS3D[id] || {}).forEach(([k, [x, z]]) => {
      const f = salas[k] || (k === 'portaria' ? { sala: 'Portaria', nome: 'Segurança LGPD' } : null); if (!f) return;
      const s = new T.Group(); s.position.set(x, 0, z); g.add(s);
      const w = k === 'banco' ? 6 : 3.2, d = 2.2;
      const tapete = caixa(w, 0.02, d, new T.MeshStandardMaterial({ map: texCarpete, color: k === 'banco' ? 0x9AA0AA : 0xFFFFFF, roughness: 1 })); tapete.position.y = 0.02; tapete.receiveShadow = true; s.add(tapete);
      const linhas = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(w, 0.06, d)), new T.LineBasicMaterial({ color: 0x4A4552 })); linhas.position.y = 0.05; s.add(linhas);
      const vidro = caixa(w, 1.1, 0.03, vidroM); vidro.position.set(0, 0.55, d / 2); vidro.userData.semSombra = true; s.add(vidro); const vt = caixa(w, 0.04, 0.05, metalM); vt.position.set(0, 1.1, d / 2); s.add(vt);
      const telas = [];
      const mesa = (mx, mz) => { const t = caixa(1.15, 0.05, 0.6, madeiraMesa); t.position.set(mx, 0.6, mz); s.add(t);
        [[-0.52, -0.25], [0.52, -0.25], [-0.52, 0.25], [0.52, 0.25]].forEach(([px, pz]) => { const p = caixa(0.04, 0.58, 0.04, metalM); p.position.set(mx + px, 0.29, mz + pz); s.add(p); });
        const pe = caixa(0.06, 0.16, 0.06, metalM); pe.position.set(mx, 0.7, mz - 0.18); s.add(pe); const bs = caixa(0.22, 0.015, 0.14, metalM); bs.position.set(mx, 0.63, mz - 0.18); s.add(bs);
        const m = caixa(0.66, 0.4, 0.03, pretoM); m.position.set(mx, 0.97, mz - 0.2); s.add(m);
        const tl = caixa(0.62, 0.36, 0.005, new T.MeshStandardMaterial({ color: 0x1C1D24, emissive: 0x000000, roughness: 0.2, metalness: 0.1 })); tl.position.set(mx, 0.97, mz - 0.183); s.add(tl); telas.push(tl);
        const tec = caixa(0.42, 0.015, 0.13, pretoM); tec.position.set(mx - 0.05, 0.63, mz + 0.05); s.add(tec); const mou = caixa(0.06, 0.02, 0.1, pretoM); mou.position.set(mx + 0.3, 0.63, mz + 0.06); s.add(mou);
        s.add(cadeira(mx, mz + 0.55, 0)); };
      if (k === 'banco') { for (let r = -2.5; r <= 2.5; r += 1) { const rk = caixa(0.7, 1.9, 0.8, mat(0x25242B)); rk.position.set(r, 0.95, -0.5); s.add(rk);
          for (let l = 0; l < 4; l++) { const led = caixa(0.08, 0.05, 0.01, mat(0x4CD98A, { emissive: 0x4CD98A, emissiveIntensity: 1 })); led.position.set(r + 0.25, 0.4 + l * 0.4, -0.09); led.userData.pisca = Math.random() * 6; s.add(led); telas.push(led); } } }
      else if (k === 'planilha') { [-1.1, -0.35, 0.4].forEach(ax => { const ar = caixa(0.6, 1.3, 0.5, mat(0x4A4F5A)); ar.position.set(ax, 0.65, -0.7); s.add(ar); }); mesa(1, 0.2); }
      else if (k === 'whatsapp') { const cel = caixa(0.6, 1.2, 0.08, mat(0x1B1A1F)); cel.position.set(-1, 0.75, -0.7); s.add(cel); const tc = caixa(0.5, 1, 0.01, mat(0x0F4A2A, { emissive: 0x000000 })); tc.position.set(-1, 0.75, -0.65); s.add(tc); telas.push(tc);
        [0, 0.5, 1].forEach(px => { const cp = caixa(0.32, 0.02, 0.6, mat(0xECEAE3)); cp.position.set(px, 0.6, -0.2); cp.rotation.y = (px - 0.5) * 0.4; s.add(cp); }); mesa(0.6, 0.5); }
      else if (k === 'renasoft') { mesa(-0.6, 0); mesa(0.6, 0); const imp = caixa(0.7, 0.4, 0.5, mat(0x3A3942)); imp.position.set(1.2, 0.2, -0.75); s.add(imp); const fo = caixa(0.45, 0.01, 0.6, mat(0xECEAE3)); fo.position.set(1.2, 0.42, -0.5); s.add(fo); }
      else if (k === 'usuarios') { const bal = caixa(2.4, 0.9, 0.5, mat(0x5A4636)); bal.position.set(0, 0.45, -0.6); s.add(bal); const sof = caixa(1.6, 0.4, 0.6, mat(0x7E4A5A)); sof.position.set(0, 0.2, 0.6); s.add(sof); mesa(0.9, -0.6); }
      else if (k === 'locais') { const mp = caixa(1.8, 1.1, 0.06, mat(0x2A3A2E)); mp.position.set(-0.5, 0.9, -0.9); s.add(mp); for (let p = 0; p < 4; p++) { const pin = caixa(0.1, 0.1, 0.03, mat(0xFF9640, { emissive: 0xFF9640, emissiveIntensity: 0.8 })); pin.position.set(-1.1 + p * 0.4, 0.8 + (p % 2) * 0.3, -0.86); s.add(pin); } mesa(0.9, 0.1); }
      else if (k === 'portaria') { const cab = caixa(1.6, 1, 1.1, mat(0x16151A)); cab.position.set(0, 0.5, 0); s.add(cab); const tp = caixa(1.6, 0.06, 1.1, mat(0x4D9FFF, { emissive: 0x4D9FFF, emissiveIntensity: 0.4 })); tp.position.set(0, 1.03, 0); s.add(tp); }
      else { mesa(-1, 0); mesa(0.2, 0); mesa(1.3, 0.1); }
      const alvo = caixa(w, 1.2, d, new T.MeshBasicMaterial({ visible: false })); alvo.position.y = 0.6; alvo.userData = { sala: k, andar: id }; s.add(alvo); clicaveis.push(alvo);
      const lb = rotulo(`<div data-r style="font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#A9A9AD;background:#121115dd;border:1px solid #3A3942;border-radius:6px;padding:2px 7px">${f.sala}</div>`, s, 1.45, 'pointer-events:auto;cursor:pointer');
      lb.d.onclick = () => onSala && onSala(k);
      lb.sala = true; andaresG[id].salas[k] = { s, telas, linhas, lb, w, d, x, z, cor: null, nome: f.sala };
    });
  });

  // ===== portal: poço de vidro e cabine do elevador =====
  const altura = ALT;
  const poco = caixa(1.7, altura, 1.7, vidroM); poco.userData.semSombra = true; poco.position.set(0, altura / 2 - 0.1, 0); cena.add(poco);
  const pocoL = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.7, altura, 1.7)), new T.LineBasicMaterial({ color: 0xDB2242 })); pocoL.position.copy(poco.position); cena.add(pocoL);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const cx = cv.getContext('2d');
  cx.fillStyle = '#1A1012'; cx.fillRect(0, 0, 256, 256); cx.strokeStyle = '#DB2242'; cx.lineWidth = 14; cx.strokeRect(10, 10, 236, 236);
  cx.fillStyle = '#DB2242'; cx.font = 'bold 84px Poppins, sans-serif'; cx.textAlign = 'center'; cx.fillText('GSM', 128, 140); cx.fillStyle = '#F2F2F3'; cx.font = '600 30px Poppins, sans-serif'; cx.fillText('PORTAL', 128, 190);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const cabine = caixa(1.3, 1.5, 1.3, [mat(0x1A1012, { map: tex }), mat(0x1A1012, { map: tex }), mat(0xDB2242, { emissive: 0xDB2242, emissiveIntensity: 0.5 }), mat(0x1A1012), mat(0x1A1012, { map: tex }), mat(0x1A1012, { map: tex })]);
  cena.add(cabine); const lbPortal = rotulo('<b style="font-size:11px;color:#F2F2F3;background:#1A1012dd;border:1px solid #DB2242;border-radius:7px;padding:2px 8px">Portal de Fechamento</b>', cabine, 1.1);
  let cabAlvo = 0;
  { const pas = caixa(1.9, 0.26, 1.5, mat(0xFFFFFF, { map: texConcreto, roughness: 0.9 })); pas.position.set(0, -0.13, 1.5); cena.add(pas);
    [-0.72, 0.72].forEach(dz => { const c = caixa(1.9, 0.05, 0.05, metalM); c.position.set(0, 0.5, 1.5 + dz); cena.add(c); }); }

  // ===== robôs =====
  const robos = {}, GER = 'gerente-robos';
  // geometrias compartilhadas por todos os robôs (antes cada robô criava as suas)
  const GEO = { cab: new T.SphereGeometry(0.22, 20, 14), vis: new T.SphereGeometry(0.205, 20, 10, -0.9, 1.8, 1.05, 0.75), olho: new T.CapsuleGeometry(0.022, 0.03, 4, 8), faixa: new T.TorusGeometry(0.235, 0.018, 8, 28),
    ant: new T.CylinderGeometry(0.012, 0.012, 0.14, 6), bola: new T.SphereGeometry(0.035, 10, 8), pesc: new T.CylinderGeometry(0.05, 0.06, 0.06, 10), tronco: new T.CapsuleGeometry(0.15, 0.14, 6, 14), peito: new T.CircleGeometry(0.06, 18),
    cint: new T.CylinderGeometry(0.16, 0.16, 0.04, 18), perna: new T.CapsuleGeometry(0.045, 0.16, 4, 8), pe: new T.BoxGeometry(0.09, 0.04, 0.14), braco: new T.CapsuleGeometry(0.038, 0.18, 4, 8), mao: new T.SphereGeometry(0.045, 10, 8),
    sombra: new T.CircleGeometry(0.24, 16), alvo: new T.BoxGeometry(0.6, 1.25, 0.6) };
  const juntaM = new T.MeshStandardMaterial({ color: 0x2A2C33, metalness: 0.6, roughness: 0.4 }), visM = new T.MeshStandardMaterial({ color: 0x0B0C10, metalness: 0.9, roughness: 0.08 });
  const sombraM = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }), alvoM = new T.MeshBasicMaterial({ visible: false });
  const CASCO_ON = new T.Color(0xE9ECF1), CASCO_OFF = new T.Color(0x7E828B), COR_FALHA = new T.Color('#FF5A6E');
  // corpo articulado (cabeça, pernas e braços se mexem): só é montado quando o robô anda ou trabalha
  function corpo(M) {
    const g = new T.Group(), ms = (geo, m) => new T.Mesh(geo, m);
    const cab = ms(GEO.cab, M.casco); cab.scale.set(1.1, 0.85, 1); cab.position.y = 0.86; g.add(cab);
    const vis = ms(GEO.vis, M.vis); vis.scale.set(1.12, 0.86, 1.02); vis.position.y = 0.86; g.add(vis);
    [-0.075, 0.075].forEach(ox => { const o = ms(GEO.olho, M.olho); o.rotation.z = Math.PI / 2; o.position.set(ox, 0.87, 0.205); g.add(o); });
    const fx = ms(GEO.faixa, M.cor); fx.rotation.x = Math.PI / 2; fx.position.y = 0.8; g.add(fx);
    const ant = ms(GEO.ant, M.junta); ant.position.set(0.1, 1.07, -0.05); g.add(ant);
    const bola = ms(GEO.bola, M.olho); bola.position.set(0.1, 1.15, -0.05); g.add(bola);
    const pesc = ms(GEO.pesc, M.junta); pesc.position.y = 0.66; g.add(pesc);
    const tronco = ms(GEO.tronco, M.casco); tronco.scale.set(1.15, 1, 0.85); tronco.position.y = 0.46; g.add(tronco);
    const peito = ms(GEO.peito, M.olho); peito.position.set(0, 0.5, 0.135); g.add(peito);
    const cint = ms(GEO.cint, M.cor); cint.position.y = 0.32; cint.scale.z = 0.85; g.add(cint);
    const pernas = [-0.08, 0.08].map(ox => { const p = new T.Group(); p.position.set(ox, 0.3, 0); const c = ms(GEO.perna, M.junta); c.position.y = -0.13; p.add(c); const pe = ms(GEO.pe, M.casco); pe.position.set(0, -0.27, 0.02); p.add(pe); g.add(p); return p; });
    const bracos = [-0.21, 0.21].map(ox => { const b = new T.Group(); b.position.set(ox, 0.56, 0); const c = ms(GEO.braco, M.casco); c.position.y = -0.12; b.add(c); const m = ms(GEO.mao, M.cor); m.position.y = -0.26; b.add(m); g.add(b); return b; });
    return { g, cab, pernas, bracos };
  }
  // parado, o robô é desenhado com 5 peças prontas (em vez de 20), as mesmas para todos
  const PARADO = (() => { const marca = { casco: {}, cor: {}, olho: {}, junta: {}, vis: {} }, m = corpo(marca), out = {}; m.g.updateMatrixWorld(true);
    const inv = m.g.matrixWorld.clone().invert();
    Object.keys(marca).forEach(k => { const lista = []; m.g.traverse(x => { if (x.isMesh && x.material === marca[k]) lista.push(x); }); out[k] = juntarGeo(lista, inv); }); return out; })();
  function novoRobo(r) {
    const g = new T.Group(), cor = new T.Color(r.cor);
    const M = { casco: new T.MeshStandardMaterial({ color: CASCO_OFF, metalness: 0.35, roughness: 0.28 }), cor: new T.MeshStandardMaterial({ color: cor, metalness: 0.4, roughness: 0.35, emissive: cor, emissiveIntensity: 0.04 }),
      olho: new T.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.12 }), junta: juntaM, vis: visM };
    const parado = new T.Group(); Object.keys(PARADO).forEach(k => parado.add(new T.Mesh(PARADO[k], M[k]))); g.add(parado);
    const sombra = new T.Mesh(GEO.sombra, sombraM); sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.035; g.add(sombra);
    const alvoR = new T.Mesh(GEO.alvo, alvoM); alvoR.position.y = 0.62; alvoR.userData = { robo: r.jobname }; g.add(alvoR); clicaveisR.push(alvoR);
    cena.add(g);
    const lb = rotulo('', g, 1.35);
    lb.d.style.pointerEvents = 'auto'; lb.d.style.cursor = 'pointer'; lb.d.onclick = () => onRobo && onRobo(o.r.jobname);
    const o = { g, M, parado, art: null, lb, alvoR, cor, fase: Math.random() * 6, andar: null, r, vaga: null, posto: null, rota: [], chave: '', modo: '' };
    return o;
  }
  // ===== bases de recarga: uma por robô, na porta da sala dele (2 desenhos para todas as bases) =====
  const MAXV = 64, vagaDe = {};
  const bases = new T.InstancedMesh(new T.CylinderGeometry(0.27, 0.29, 0.03, 20), new T.MeshStandardMaterial({ color: 0x1B1A20, roughness: 0.6, metalness: 0.2 }), MAXV);
  const aros = new T.InstancedMesh(new T.TorusGeometry(0.245, 0.014, 6, 28).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xFFFFFF }), MAXV);
  bases.count = aros.count = 0; bases.frustumCulled = aros.frustumCulled = false; cena.add(bases, aros);
  const salaDe = k => { const id = ORDEM.find(a => SALAS3D[a][k]), S = id && andaresG[id] && andaresG[id].salas[k]; return S ? { id, S } : null; };
  function arrumarVagas(lista) {
    Object.keys(vagaDe).forEach(k => delete vagaDe[k]);
    const porSala = {}; lista.forEach(r => { (porSala[r.f] = porSala[r.f] || []).push(r); });
    const m4 = new T.Matrix4(), c = new T.Color(); let n = 0;
    Object.keys(porSala).sort().forEach(k => { const s = salaDe(k); if (!s) return; const S = s.S, rs = porSala[k].slice().sort((a, b) => (a.jobname < b.jobname ? -1 : 1));
      const passo = Math.min(0.74, (S.w - 0.5) / Math.max(1, rs.length - 1)), z = S.z + S.d / 2 + 0.5; // em fila na frente da sala, do lado de quem olha
      rs.forEach((r, i) => { const x = OFF[s.id] + S.x + (i - (rs.length - 1) / 2) * passo; vagaDe[r.jobname] = { x, z, i, sala: k, andar: s.id };
        if (n >= MAXV) return; m4.makeTranslation(x, 0.022, z); bases.setMatrixAt(n, m4); m4.makeTranslation(x, 0.042, z); aros.setMatrixAt(n, m4);
        aros.setColorAt(n, r.est === 'falha' ? c.copy(COR_FALHA) : c.set(r.cor).multiplyScalar(0.55)); n++; }); });
    bases.count = aros.count = n; bases.instanceMatrix.needsUpdate = aros.instanceMatrix.needsUpdate = true; if (aros.instanceColor) aros.instanceColor.needsUpdate = true;
  }
  // ===== o Gerente é o único que circula: vai até a porta de cada sala com pendência, fica um tempo e segue para a próxima =====
  const ger = { alvos: [], i: 0, espera: 0, naPorta: false, sala: null }, ZL = -0.15; // ZL: faixa do meio do corredor
  function portaDe(k) { const s = salaDe(k); if (!s) return null; const fundo = s.S.z < 0;
    return { x: OFF[s.id] + s.S.x + s.S.w / 2 - 0.15, z: fundo ? s.S.z + s.S.d / 2 + 1.12 : s.S.z - s.S.d / 2 - 1.12, rot: fundo ? Math.PI : 0 }; }
  function caminho(p, d) { // sai reto até a faixa do meio, anda por ela e entra reto no destino; para trocar de ala, contorna o elevador pela frente
    const R = []; if (Math.abs(p.z - ZL) > 0.2) R.push(new T.Vector2(p.x, ZL));
    if (p.x * d.x < 0) { const sg = Math.sign(p.x); R.push(new T.Vector2(sg * 1.7, ZL), new T.Vector2(sg * 1.7, 1.5), new T.Vector2(-sg * 1.7, 1.5), new T.Vector2(-sg * 1.7, ZL)); }
    if (Math.abs(d.z - ZL) > 0.2) R.push(new T.Vector2(d.x, ZL));
    R.push(new T.Vector2(d.x, d.z)); return R; }
  const gira = (o, ang, k) => { let da = ang - o.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 0.02) return false; o.g.rotation.y += da * Math.min(1, k); return true; };

  // ===== câmera (órbita própria: arrastar gira, roda/pinça aproxima) =====
  const orb = { th: 0.0, ph: 0.95, r: 30, alvo: new T.Vector3(0, 0.3, 0.5) }, dest = { th: 0.0, ph: 0.95, r: 30, alvo: new T.Vector3(0, 0.3, 0.5) };
  let arrasto = null, pinca = null, ativoAte = 0;
  const acordar = (ms = 700) => { ativoAte = Math.max(ativoAte, performance.now() + ms); }; // mantém o desenho a 30 quadros por segundo enquanto algo se mexe
  const cvs = renderer.domElement;
  // dica com o nome e a situação do robô ao passar o mouse (os parados não têm etiqueta)
  const dica = document.createElement('div'); dica.style.cssText = 'position:absolute;left:0;top:0;display:none;z-index:3;white-space:nowrap;font-size:11px;line-height:1.35;color:#F2F2F3;background:#121115f2;border:1px solid #3A3942;border-radius:8px;padding:4px 9px;box-shadow:0 4px 14px #0008'; camada.appendChild(dica);
  const semTag = t => String(t == null ? '' : t).replace(/[<>&]/g, '');
  const situacao = o => { const r = o.r, j = r.jobname; if (r.est === 'falha') return 'falhou na última saída'; if (j === GER && ger.alvos.length) return `de plantão · ${totalPend} pendência(s) aberta(s)`;
    if (r.est === 'viajando') return 'trabalhando agora'; return nota[j] ? `na base · ${nota[j]}` : prox[j] ? `na base · próxima saída ${prox[j]}` : 'na base de recarga'; };
  cvs.addEventListener('pointerdown', e => { arrasto = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; cvs.setPointerCapture(e.pointerId); cvs.style.cursor = 'grabbing'; dica.style.display = 'none'; acordar(); });
  cvs.addEventListener('pointermove', e => { if (!arrasto) { const b = cvs.getBoundingClientRect(); ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ptr, cam);
      const hr = ray.intersectObjects(clicaveisR.filter(m => visivel(m)), false)[0], o = hr && robos[hr.object.userData.robo]; cvs.style.cursor = o ? 'pointer' : 'grab';
      if (o) { dica.innerHTML = `<b style="color:${o.r.est === 'falha' ? '#FF5A6E' : o.r.cor}">${semTag(o.r.nome)}</b><br><span style="color:#A9A9AD">${semTag(situacao(o))}</span>`; dica.style.display = ''; const x = e.clientX - b.left, y = e.clientY - b.top; dica.style.transform = `translate(${Math.min(x + 14, b.width - 230)}px,${y + 16}px)`; }
      else dica.style.display = 'none'; return; }
    if (pinca) return; dest.th -= (e.clientX - arrasto.x) * 0.006; dest.ph = Math.min(1.45, Math.max(0.35, dest.ph - (e.clientY - arrasto.y) * 0.004)); arrasto.x = e.clientX; arrasto.y = e.clientY; acordar(); });
  cvs.addEventListener('pointerleave', () => { dica.style.display = 'none'; });
  cvs.addEventListener('pointerup', e => { cvs.style.cursor = 'grab'; if (arrasto && Math.hypot(e.clientX - arrasto.x0, e.clientY - arrasto.y0) < 6) clique(e); arrasto = null; });
  cvs.addEventListener('wheel', e => { e.preventDefault(); dest.r = Math.min(60, Math.max(9, dest.r * (1 + Math.sign(e.deltaY) * 0.1))); acordar(); }, { passive: false });
  cvs.addEventListener('touchstart', e => { if (e.touches.length === 2) pinca = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }, { passive: true });
  cvs.addEventListener('touchmove', e => { if (e.touches.length === 2 && pinca) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); dest.r = Math.min(60, Math.max(9, dest.r * pinca / d)); pinca = d; acordar(); } }, { passive: true });
  cvs.addEventListener('touchend', () => { pinca = null; });
  const ray = new T.Raycaster(), ptr = new T.Vector2();
  function clique(e) { const b = cvs.getBoundingClientRect(); ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ptr, cam);
    const hr = ray.intersectObjects(clicaveisR.filter(m => m.parent && visivel(m)), false)[0]; if (hr) { onRobo && onRobo(hr.object.userData.robo); return; }
    const hit = ray.intersectObjects(clicaveis.filter(m => m.parent && visivel(m)), false)[0]; if (!hit) return;
    if (hit.object.userData.sala) onSala && onSala(hit.object.userData.sala); else if (hit.object.userData.andar) onAndar && onAndar(hit.object.userData.andar); }
  const visivel = m => { let o = m; while (o) { if (!o.visible) return false; o = o.parent; } return true; };

  // ===== estado e atualização =====
  const estado = { andar: 'predio', robos: [] };
  function focar(andar) {
    estado.andar = andar; // o andar é um só: as duas alas ficam sempre à vista; escolher uma ala só aproxima a câmera
    if (andar === 'predio' || OFF[andar] == null) { dest.alvo.set(0, 0.3, 0.5); dest.r = 30; dest.ph = 0.95; dest.th = 0; }
    else { dest.alvo.set(OFF[andar], 0.2, 0.3); dest.r = 15.5; dest.ph = 0.8; dest.th = 0; }
  }
  let pend = {}, prox = {}, nota = {}, topo = new Set(), totalPend = 0, livre = 0, desvio = 0;
  function ajustarDesvio() { // quanto dá para empurrar sem cortar o lado direito do prédio
    const w = tw || el.clientWidth || 800, h = th || el.clientHeight || 500, folga = (w - h * (estado.andar === 'predio' ? 1.7 : 1.55)) / 2;
    const d = livre ? Math.round(Math.max(0, Math.min(livre + 16 - folga, Math.max(0, folga - 8)))) : 0;
    if (d === desvio) return; desvio = d; if (d) cam.setViewOffset(w, h, -d, 0, w, h); else cam.clearViewOffset(); }
  function atualizar(lista, andar, opts = {}) {
    if (andar !== estado.andar) focar(andar);
    estado.robos = lista; pend = opts.pend || {}; prox = opts.prox || {}; nota = opts.nota || {}; topo = new Set(opts.proxTop || []); livre = +opts.livreEsq || 0; ajustarDesvio(); totalPend = Object.values(pend).reduce((a, n) => a + (+n || 0), 0);
    arrumarVagas(lista);
    const vivos = new Set(), ativos = {};
    lista.forEach(r => { const v = vagaDe[r.jobname]; if (!v) return; vivos.add(r.jobname);
      let o = robos[r.jobname]; if (!o) { o = robos[r.jobname] = novoRobo(r); o.g.position.set(v.x, 0, v.z); } // nasce na base, não mais num ponto sorteado
      o.r = r; o.andar = v.andar; o.vaga = v;
      if (r.est === 'viajando') { const s = salaDe(r.f), i = (ativos[r.f] = (ativos[r.f] || 0) + 1) - 1; o.posto = s ? { x: OFF[s.id] + s.S.x - 0.8 + i * 0.8, z: s.S.z + 0.55 } : null; } else o.posto = null; });
    Object.keys(robos).forEach(k => { if (!vivos.has(k)) { cena.remove(robos[k].g); robos[k].lb.d.remove(); const ir = rotulos.indexOf(robos[k].lb); if (ir >= 0) rotulos.splice(ir, 1); const i = clicaveisR.indexOf(robos[k].alvoR); if (i >= 0) clicaveisR.splice(i, 1); delete robos[k]; } });
    // ronda do Gerente: salas com pendência, da esquerda para a direita (a Portaria é a sala dele e fica de fora)
    const novos = Object.keys(pend).filter(k => +pend[k] > 0 && k !== 'portaria' && salaDe(k)).sort((a, b) => portaDe(a).x - portaDe(b).x);
    const atual = ger.alvos.length ? ger.alvos[ger.i % ger.alvos.length] : null, ia = novos.indexOf(atual);
    ger.alvos = novos; if (ia >= 0) ger.i = ia; else { ger.i = 0; ger.naPorta = false; }
    // salas acesas e com o número de pendências no nome
    ORDEM.forEach(id => Object.entries((andaresG[id] || {}).salas || {}).forEach(([k, S]) => {
      const rs = lista.filter(r => r.f === k), fa = rs.find(r => r.est === 'falha'), on = rs.find(r => r.est === 'viajando');
      const c = fa ? '#FF5A6E' : on ? on.cor : null; S.cor = c;
      S.linhas.material.color.set(c || '#4A4552');
      S.telas.forEach(t => { if (t.userData.pisca != null) return; t.material.emissive.set(c || '#000000'); t.material.emissiveIntensity = c ? 0.9 : 0; t.material.color.set(c ? '#121115' : '#2C2B33'); });
      const np = +pend[k] || 0, tr = rs.filter(r => r.est === 'viajando' && !(r.jobname === GER && novos.length));
      const htm = `${S.nome}${np ? ` <span style="color:#F2B544">● ${np}</span>` : ''}${tr.length ? `<div style="font-weight:600;letter-spacing:0;text-transform:none;color:${tr[0].cor};margin-top:1px">${semTag(tr.map(r => r.nome).join(', '))} · trabalhando</div>` : ''}`;
      if (S.lb.htm !== htm) { S.lb.htm = htm; S.lb.d.firstChild.innerHTML = htm; S.lb.d.firstChild.title = np ? `${np} pendência(s) aberta(s) nesta sala` : ''; }
      S.lb.d.firstChild.style.color = c || '#A9A9AD'; S.lb.d.firstChild.style.borderColor = c || (np ? '#F2B544' : '#3A3942');
    }));
    acordar(1200);
    if (pronto && el.isConnected) { passo(performance.now(), 0); pintar(); }
  }

  // ===== animação =====
  const tmp = new T.Vector3(); let ultimo = performance.now(), ligado = true, raf = 0;
  let tw = 0, th = 0, tp = 0, pronto = false;
  function tamanho() { const w = el.clientWidth || 800, h = el.clientHeight || 500; if (w === tw && h === th && pr === tp) return; tw = w; th = h; tp = pr;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix(); desvio = 0; ajustarDesvio(); if (pronto) pintar(); }
  new ResizeObserver(() => tamanho()).observe(el);
  let nq = 0, algumTrab = false;
  function quadro(t) {
    raf = requestAnimationFrame(quadro);
    if (!el.isConnected || !visivelTela || document.hidden) { ultimo = t; return; }
    // ritmo do desenho: 30 quadros/s só quando algo anda ou a câmera se mexe; ~10 com robô trabalhando; ~4 com tudo parado (só as luzes piscam)
    const rapido = t < ativoAte;
    if (t - ultimo < (rapido ? 32 : algumTrab ? 100 : 260)) return;
    const dtr = Math.min(1, (t - ultimo) / 1000); ultimo = t; nq++;
    if (rapido && dtr < 0.2) { ritmo.n++; ritmo.soma += dtr; if (ritmo.n >= 60) { const fps = ritmo.n / ritmo.soma; ritmo.n = 0; ritmo.soma = 0; // computador lento: baixa a resolução
      if (fps < 24 && ritmo.nivel === 0) { ritmo.nivel = 1; if (pr > 1) { pr = 1; renderer.setPixelRatio(pr); tamanho(); } }
      else if (fps < 20 && ritmo.nivel === 1) { ritmo.nivel = 2; pr = 0.75; renderer.setPixelRatio(pr); tamanho(); } } }
    if (renderer.shadowMap.enabled && nq % 3 === 0) renderer.shadowMap.needsUpdate = true;
    passo(t, dtr); pintar(); pronto = true;
  }
  function passo(t, dtr) { // dtr: segundos desde o último quadro (0 = só reposiciona, sem andar)
    const dt = Math.min(t < ativoAte ? 0.05 : 0.12, dtr);
    const k = 1 - Math.pow(0.002, dt);
    if (Math.abs(dest.th - orb.th) + Math.abs(dest.ph - orb.ph) + Math.abs(dest.r - orb.r) * 0.05 + orb.alvo.distanceTo(dest.alvo) > 0.002) acordar(200);
    orb.th += (dest.th - orb.th) * k; orb.ph += (dest.ph - orb.ph) * k; orb.r += (dest.r - orb.r) * k; orb.alvo.lerp(dest.alvo, k);
    cam.position.set(orb.alvo.x + orb.r * Math.sin(orb.ph) * Math.sin(orb.th), orb.alvo.y + orb.r * Math.cos(orb.ph), orb.alvo.z + orb.r * Math.sin(orb.ph) * Math.cos(orb.th));
    cam.lookAt(orb.alvo);
    // elevador
    cabine.position.set(0, cabine.position.y + (cabAlvo + 0.8 - cabine.position.y) * (1 - Math.pow(0.05, dt)), 0);
    luzPortal.position.set(0, cabine.position.y + 0.5, 0); luzPortal.intensity = 5 + Math.sin(t / 400) * 1.5;
    // leds do data center
    ORDEM.forEach(id => Object.values((andaresG[id] || {}).salas || {}).forEach(S => S.telas.forEach(l => { if (l.userData.pisca != null) l.material.emissiveIntensity = (Math.sin(t / 300 + l.userData.pisca) > 0.2) ? 1.2 : 0.1; })));
    // robôs
    let mexe = false, trabN = 0;
    for (const j in robos) { const o = robos[j], r = o.r, trab = r.est === 'viajando', falha = r.est === 'falha', p = o.g.position;
      // destino: trabalhando entra na sala; parado ou com falha fica na base, na porta da sala; o Gerente vai até as salas com pendência
      let d = o.vaga, rot = 0, chave = 'v', ronda = false;
      if (j === GER && !falha && ger.alvos.length) { const ks = ger.alvos[ger.i % ger.alvos.length], pt = portaDe(ks); if (pt) { ronda = true; d = pt; rot = pt.rot; chave = 'p' + ks; ger.sala = ks; } }
      else if (trab && o.posto) { d = o.posto; rot = Math.PI; chave = 't'; }
      if (d && (o.chave !== chave || o.dx !== d.x || o.dz !== d.z)) { o.chave = chave; o.dx = d.x; o.dz = d.z; o.rota = j === GER ? caminho(p, d) : [new T.Vector2(d.x, d.z)]; if (j === GER) ger.naPorta = false; }
      let anda = false; p.y = 0;
      if (o.rota.length) { const a = o.rota[0], dx = a.x - p.x, dz = a.y - p.z, dist = Math.hypot(dx, dz);
        if (dist > 0.04) { const sp = Math.min(1, (trab || ronda ? 1.6 : 1.2) * dt / dist); p.x += dx * sp; p.z += dz * sp; anda = true; gira(o, Math.atan2(dx, dz), dt * 8); }
        else { o.rota.shift(); if (!o.rota.length && ronda) { ger.naPorta = true; ger.espera = 18; } else if (o.rota.length) anda = true; } }
      let virando = false; if (!anda) virando = gira(o, rot, dt * 5);
      if (ronda && ger.naPorta && ger.alvos.length > 1) { ger.espera -= dtr; if (ger.espera <= 0) { ger.i = (ger.i + 1) % ger.alvos.length; ger.naPorta = false; } }
      if (anda || virando) mexe = true; if (trab) trabN++;
      // parado usa o corpo de 5 peças; andando ou trabalhando usa o articulado (montado na primeira vez que precisa)
      const animado = anda || trab;
      if (animado && !o.art) { o.art = corpo(o.M); o.g.add(o.art.g); }
      if (o.art) o.art.g.visible = animado; o.parado.visible = !animado;
      if (animado) { const A = o.art; o.fase += dt * (anda ? 9 : 2);
        A.pernas[0].rotation.x = anda ? Math.sin(o.fase) * 0.6 : 0; A.pernas[1].rotation.x = anda ? -Math.sin(o.fase) * 0.6 : 0;
        A.bracos[0].rotation.x = trab && !anda ? Math.sin(o.fase * 3) * 0.5 - 0.8 : -Math.sin(o.fase) * 0.5; A.bracos[1].rotation.x = trab && !anda ? -Math.sin(o.fase * 3) * 0.5 - 0.8 : Math.sin(o.fase) * 0.5;
        A.cab.position.y = 0.86 + (trab && !anda ? Math.abs(Math.sin(o.fase * 2)) * 0.03 : 0); }
      // aceso só quem trabalha (e o Gerente de plantão); parado fica apagado; falha pisca em vermelho
      const modo = falha ? 'f' : trab ? 't' : ronda ? 'r' : 'p';
      if (o.modo !== modo) { o.modo = modo; o.M.casco.color.copy(modo === 't' || modo === 'r' ? CASCO_ON : CASCO_OFF); o.M.olho.color.copy(falha ? COR_FALHA : o.cor); o.M.olho.emissive.copy(falha ? COR_FALHA : o.cor);
        o.M.olho.emissiveIntensity = modo === 't' ? 1.6 : modo === 'r' ? 1.1 : 0.12; o.M.cor.emissiveIntensity = modo === 't' ? 0.45 : modo === 'r' ? 0.3 : 0.04; }
      if (falha) o.M.olho.emissiveIntensity = Math.sin(t / 150) > 0 ? 1.6 : 0.2;
      // etiqueta: nome só de quem trabalha, falhou ou está de plantão; parado mostra só a hora da próxima saída (os 3 próximos; na ala aproximada, todos)
      let txt = '', c = '#A9A9AD', mini = false;
      if (falha) { txt = `! ${r.nome}`; c = '#FF5A6E'; }
      else if (ronda) { const n = +pend[ger.sala] || 0, S = salaDe(ger.sala); txt = ger.naPorta ? `${r.nome} · ${n} pendência${n > 1 ? 's' : ''} aqui` : `${r.nome} · indo ver ${S ? S.S.nome : ''}`; c = '#F2B544'; }
      else if (prox[j] && (estado.andar !== 'predio' || topo.has(j))) { txt = prox[j]; mini = true; }
      const ch = txt + c;
      if (o.lb.txt !== ch) { o.lb.txt = ch; o.lb.d.innerHTML = txt ? `<span title="${semTag(r.nome)}${mini ? ' · próxima saída ' + semTag(txt) : falha ? ' · falhou na última saída' : ''}" style="font:600 ${mini ? 9 : 10}px 'JetBrains Mono',ui-monospace,monospace;color:${c};background:#121115dd;border:1px solid ${mini ? '#34333B' : c};border-radius:7px;padding:${mini ? '0 4px' : '1px 6px'}">${semTag(txt)}</span>` : ''; }
      const vi = o.vaga ? o.vaga.i : 0; o.lb.py = !txt ? 0 : mini ? (vi % 2 ? -13 : 0) : ronda ? -16 : -(vi % 3) * 15;
      const andV = andaresG[o.andar] && andaresG[o.andar].g.visible; o.g.visible = !!andV; o.lb.oculto = !txt || !andV;
    }
    if (mexe) acordar(250); algumTrab = trabN > 0;
  }
  function pintar() {
    // rótulos
    const w = el.clientWidth, h = el.clientHeight;
    rotulos.forEach(L => {
      if (L.pos) tmp.copy(L.pos); else { L.obj.getWorldPosition(tmp); tmp.y += L.dy; }
      const dono = L.obj || null; const vis = !L.oculto && (!dono || visivel(dono)) && (L.andar == null || andaresG[L.andar].g.visible);
      tmp.project(cam);
      if (!vis || tmp.z > 1) { if (L.d.style.display !== 'none') L.d.style.display = 'none'; return; }
      if (L.d.style.display === 'none') L.d.style.display = '';
      const tr = `translate(${((tmp.x * 0.5 + 0.5) * w).toFixed(1)}px,${((-tmp.y * 0.5 + 0.5) * h + (L.py || 0)).toFixed(1)}px) translate(${L.pos ? '0,-50%' : '-50%,-100%'})`;
      if (L.tr !== tr) { L.tr = tr; L.d.style.transform = tr; }
    });
    renderer.render(cena, cam);
  }
  cena.traverse(m => { if (m.isMesh && !m.userData.semSombra) { m.castShadow = forte && m.geometry.type !== 'PlaneGeometry'; m.receiveShadow = forte; } });
  // ===== desempenho: funde os objetos parados de cada andar (milhares de peças viram poucas) =====
  Object.values(andaresG).forEach(A => { Object.values(A.salas).forEach(S => S.telas.forEach(t => { t.userData.vivo = true; })); });
  clicaveis.forEach(m => { m.userData.vivo = true; });
  const chave = m => [m.type, m.color && m.color.getHex(), m.map ? m.map.uuid : '', m.metalness, m.roughness, m.transparent, m.opacity, m.emissive && m.emissive.getHex(), m.emissiveIntensity, m.side, m.visible].join('|');
  function juntarGeo(lista, inv) { // várias peças viram uma geometria só, no espaço do grupo
    const pos = [], nor = [], uv = [], idx = [], v = new T.Vector3(); let base = 0;
    lista.forEach(m => { const geo = m.geometry, mt = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld), nm = new T.Matrix3().getNormalMatrix(mt);
      const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mt); pos.push(v.x, v.y, v.z); if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); } else nor.push(0, 1, 0); if (U) uv.push(U.getX(i), U.getY(i)); else uv.push(0, 0); }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(geo.index.getX(i) + base); else for (let i = 0; i < P.count; i++) idx.push(i + base);
      base += P.count; });
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); bg.setIndex(idx); return bg;
  }
  function fundir(g) {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), grupos = new Map();
    g.traverse(m => { if (!m.isMesh || m.userData.vivo || Array.isArray(m.material) || !m.material.visible) return;
      const k = chave(m.material) + '|' + (m.userData.lum ? 1 : 0) + (m.castShadow ? 1 : 0) + (m.receiveShadow ? 1 : 0); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(m); });
    grupos.forEach(lista => { if (lista.length < 2) return;
      const nova = new T.Mesh(juntarGeo(lista, inv), lista[0].material); nova.castShadow = lista[0].castShadow; nova.receiveShadow = lista[0].receiveShadow; nova.userData = { lum: lista[0].userData.lum };
      lista.forEach(m => { m.parent.remove(m); m.geometry.dispose(); }); g.add(nova); });
  }
  Object.values(andaresG).forEach(A => fundir(A.g));
  luminarias.length = 0; Object.values(andaresG).forEach(A => A.g.children.forEach(c => { if (c.userData.lum) luminarias.push(c); }));
  // mede o ritmo nos trechos a 30 quadros/s: se ficar lento, baixa a resolução
  const ritmo = { n: 0, soma: 0, nivel: 0 };
  let visivelTela = true; new IntersectionObserver(es => { visivelTela = es[0].isIntersecting; }).observe(el);
  focar('predio'); tamanho(); acordar(1500); raf = requestAnimationFrame(quadro);
  return { el, atualizar, focar, destruir() { cancelAnimationFrame(raf); renderer.dispose(); el.remove(); } };
}
