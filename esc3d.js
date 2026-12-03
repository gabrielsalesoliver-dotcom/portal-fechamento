// Escritório dos robôs em 3D (Three.js). Prédio com andares empilhados, portal-elevador no centro,
// robôs que andam pelo andar quando estão livres e vão para a sala quando trabalham.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';
let THREE = null;

// posições das salas em cada andar (unidades 3D; piso de 14 x 9, elevador no centro)
const SALAS3D = {
  documentacao: { whatsapp: [-3.6, -2.2], renasoft: [3.6, -2.2] },
  operacao: { umov: [-4, -2.2], planilha: [4, -2.2], locais: [4, 2.1] },
  terreo: { usuarios: [-4, -2.2], portaria: [0, 3] },
  subsolo: { banco: [0, -2.4] },
};
const ORDEM = ['subsolo', 'terreo', 'operacao', 'documentacao'];
const ALT = 4.2, LARG = 14, PROF = 9;

export async function criarEscritorio3D({ andares, salas, onSala, onAndar }) {
  if (!THREE) THREE = await import(THREE_URL);
  const T = THREE;
  const el = document.createElement('div');
  el.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;border-radius:14px;background:radial-gradient(ellipse at 50% 30%,#1D2333,#0B0A0C 75%);touch-action:none';
  const camada = document.createElement('div'); camada.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:Poppins,system-ui,sans-serif';
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = T.SRGBColorSpace;
  el.appendChild(renderer.domElement); el.appendChild(camada);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;cursor:grab';

  const cena = new T.Scene();
  cena.fog = new T.Fog(0x0B0A0C, 40, 90);
  const cam = new T.PerspectiveCamera(38, 1, 0.1, 200);
  cena.add(new T.HemisphereLight(0xCFD8FF, 0x2A231E, 1.1));
  const sol = new T.DirectionalLight(0xFFFFFF, 1.3); sol.position.set(12, 30, 16); cena.add(sol);
  const luzPortal = new T.PointLight(0xDB2242, 6, 14, 1.6); cena.add(luzPortal);

  const mat = (c, extra = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.05, ...extra });
  const caixa = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
  const clicaveis = [];
  const andaresG = {};

  // ===== rótulos HTML projetados na tela =====
  const rotulos = [];
  function rotulo(html, obj, dy, estilo = '') {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;will-change:transform;' + estilo;
    d.innerHTML = html; camada.appendChild(d);
    const r = { d, obj, dy, vis: true }; rotulos.push(r); return r;
  }

  // ===== prédio =====
  ORDEM.forEach((id, i) => {
    const a = andares.find(x => x.id === id); if (!a) return;
    const g = new T.Group(); g.position.y = i * ALT; cena.add(g);
    const corA = new T.Color(a.cor);
    const laje = caixa(LARG, 0.22, PROF, mat(0x2E2620)); laje.position.y = -0.11; g.add(laje); laje.userData = { andar: id }; clicaveis.push(laje);
    // piso de tábuas
    const tab = mat(0x3A2F26);
    for (let x = -LARG / 2 + 0.5; x < LARG / 2; x += 1) { const t = caixa(0.96, 0.02, PROF - 0.2, tab); t.position.set(x, 0.01, 0); g.add(t); }
    // faixa colorida do andar e colunas
    const faixa = caixa(LARG, 0.06, 0.12, mat(corA, { emissive: corA, emissiveIntensity: 0.6 })); faixa.position.set(0, -0.05, PROF / 2 + 0.02); g.add(faixa);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const c = caixa(0.3, ALT, 0.3, mat(0x3E3C46)); c.position.set(sx * (LARG / 2 - 0.15), ALT / 2, sz * (PROF / 2 - 0.15)); g.add(c); });
    // parede de fundo baixa com janelas
    const fundo = caixa(LARG, 1.2, 0.12, mat(0x24222A)); fundo.position.set(0, 0.6, -PROF / 2 + 0.06); g.add(fundo);
    for (let x = -5; x <= 5; x += 2.5) { const j = caixa(1.6, 0.6, 0.02, mat(0x6FA8DC, { emissive: 0x284A6A, emissiveIntensity: 0.6 })); j.position.set(x, 0.75, -PROF / 2 + 0.13); g.add(j); }
    // plantas
    [[-6.3, 3.8], [6.3, 3.8], [6.3, -3.8], [-6.3, -3.8]].forEach(([x, z]) => { const v = caixa(0.4, 0.35, 0.4, mat(0x5A4636)); v.position.set(x, 0.18, z); g.add(v); const f = new T.Mesh(new T.SphereGeometry(0.38, 10, 8), mat(0x2F6B45)); f.position.set(x, 0.62, z); g.add(f); });
    const placa = rotulo(`<div style="display:flex;flex-direction:column;align-items:flex-start;border-left:4px solid ${a.cor};padding:2px 8px;background:#0B0A0Ccc;border-radius:0 8px 8px 0"><b style="font-size:13px;color:${a.cor}">${a.nome}</b><span style="font-size:10px;color:#C9C9CC">${a.sub}</span></div>`, null, 0, 'transform:translate(0,-50%);pointer-events:auto;cursor:pointer');
    placa.pos = new T.Vector3(-LARG / 2 - 0.4, i * ALT + 0.4, PROF / 2); placa.andar = id;
    placa.d.onclick = () => onAndar && onAndar(id);
    andaresG[id] = { g, i, placa, salas: {} };
    // salas do andar
    Object.entries(SALAS3D[id] || {}).forEach(([k, [x, z]]) => {
      const f = salas[k] || (k === 'portaria' ? { sala: 'Portaria', nome: 'Segurança LGPD' } : null); if (!f) return;
      const s = new T.Group(); s.position.set(x, 0, z); g.add(s);
      const w = k === 'banco' ? 6 : 3.2, d = 2.2;
      const tapete = caixa(w, 0.03, d, mat(0x1D1B21)); tapete.position.y = 0.03; s.add(tapete);
      const linhas = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(w, 0.06, d)), new T.LineBasicMaterial({ color: 0x4A4552 })); linhas.position.y = 0.05; s.add(linhas);
      const vidro = caixa(w, 0.9, 0.05, mat(0x8FB8E8, { transparent: true, opacity: 0.18 })); vidro.position.set(0, 0.45, d / 2); s.add(vidro);
      const telas = [];
      const mesa = (mx, mz) => { const t = caixa(1.1, 0.08, 0.55, mat(0x5A4636)); t.position.set(mx, 0.55, mz); s.add(t);
        [[-0.48, -0.22], [0.48, -0.22], [-0.48, 0.22], [0.48, 0.22]].forEach(([px, pz]) => { const p = caixa(0.05, 0.55, 0.05, mat(0x3A2E25)); p.position.set(mx + px, 0.27, mz + pz); s.add(p); });
        const m = caixa(0.6, 0.38, 0.04, mat(0x121115)); m.position.set(mx, 0.85, mz - 0.18); s.add(m);
        const tl = caixa(0.54, 0.32, 0.01, mat(0x2C2B33, { emissive: 0x000000 })); tl.position.set(mx, 0.85, mz - 0.155); s.add(tl); telas.push(tl); };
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
      lb.sala = true; andaresG[id].salas[k] = { s, telas, linhas, lb, w, d, x, z, cor: null };
    });
  });

  // ===== portal: poço de vidro e cabine do elevador =====
  const altura = ORDEM.length * ALT;
  const poco = caixa(1.7, altura, 1.7, mat(0x9FC2F0, { transparent: true, opacity: 0.12, depthWrite: false })); poco.position.set(0, altura / 2 - 0.1, 0); cena.add(poco);
  const pocoL = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.7, altura, 1.7)), new T.LineBasicMaterial({ color: 0xDB2242 })); pocoL.position.copy(poco.position); cena.add(pocoL);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const cx = cv.getContext('2d');
  cx.fillStyle = '#1A1012'; cx.fillRect(0, 0, 256, 256); cx.strokeStyle = '#DB2242'; cx.lineWidth = 14; cx.strokeRect(10, 10, 236, 236);
  cx.fillStyle = '#DB2242'; cx.font = 'bold 84px Poppins, sans-serif'; cx.textAlign = 'center'; cx.fillText('GSM', 128, 140); cx.fillStyle = '#F2F2F3'; cx.font = '600 30px Poppins, sans-serif'; cx.fillText('PORTAL', 128, 190);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const cabine = caixa(1.3, 1.5, 1.3, [mat(0x1A1012, { map: tex }), mat(0x1A1012, { map: tex }), mat(0xDB2242, { emissive: 0xDB2242, emissiveIntensity: 0.5 }), mat(0x1A1012), mat(0x1A1012, { map: tex }), mat(0x1A1012, { map: tex })]);
  cena.add(cabine); const lbPortal = rotulo('<b style="font-size:11px;color:#F2F2F3;background:#1A1012dd;border:1px solid #DB2242;border-radius:7px;padding:2px 8px">Portal de Fechamento</b>', cabine, 1.1);
  let cabAlvo = ALT;

  // ===== robôs =====
  const robos = {};
  function novoRobo(r) {
    const g = new T.Group(); const cor = new T.Color(r.cor), corpo = new T.Color(r.corpo || '#2C2B33');
    const mCab = mat(cor, { emissive: cor, emissiveIntensity: 0.15 });
    const cab = caixa(0.46, 0.34, 0.38, mCab); cab.position.y = 0.78; g.add(cab);
    const vis = caixa(0.36, 0.2, 0.02, mat(0x121115)); vis.position.set(0, 0.79, 0.2); g.add(vis);
    const olhoM = mat(cor, { emissive: cor, emissiveIntensity: 1.2 });
    [-0.08, 0.08].forEach(ox => { const o = caixa(0.06, 0.06, 0.01, olhoM); o.position.set(ox, 0.8, 0.215); g.add(o); });
    const ant = caixa(0.03, 0.16, 0.03, mat(0x8E8D96)); ant.position.y = 1.02; g.add(ant);
    const bola = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), olhoM); bola.position.y = 1.12; g.add(bola);
    const tronco = caixa(0.34, 0.34, 0.26, mat(corpo)); tronco.position.y = 0.43; g.add(tronco);
    const pernas = [-0.09, 0.09].map(ox => { const p = caixa(0.09, 0.26, 0.09, mat(0x3A3942)); p.position.set(ox, 0.13, 0); g.add(p); return p; });
    const bracos = [-0.23, 0.23].map(ox => { const b = caixa(0.08, 0.26, 0.08, mat(corpo)); b.position.set(ox, 0.45, 0); g.add(b); return b; });
    const sombra = new T.Mesh(new T.CircleGeometry(0.28, 16), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })); sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.02; g.add(sombra);
    cena.add(g);
    const lb = rotulo('', g, 1.35);
    const o = { g, cab, mCab, olhoM, pernas, bracos, lb, fase: Math.random() * 6, alvo: null, espera: Math.random() * 2, andar: null, r };
    return o;
  }
  function sorteia(o) { // ponto livre no andar, longe do elevador
    for (let t = 0; t < 20; t++) { const x = (Math.random() - 0.5) * (LARG - 2), z = (Math.random() - 0.5) * (PROF - 2.4) + 0.6; if (Math.hypot(x, z) > 1.6) return new T.Vector2(x, z); }
    return new T.Vector2(2, 2);
  }

  // ===== câmera (órbita própria: arrastar gira, roda/pinça aproxima) =====
  const orb = { th: 0.75, ph: 1.05, r: 34, alvo: new T.Vector3(0, ALT * 1.6, 0) }, dest = { th: 0.75, ph: 1.05, r: 34, alvo: new T.Vector3(0, ALT * 1.6, 0) };
  let auto = false, arrasto = null, pinca = null, ultimaInteracao = 0;
  const cvs = renderer.domElement;
  cvs.addEventListener('pointerdown', e => { arrasto = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; cvs.setPointerCapture(e.pointerId); cvs.style.cursor = 'grabbing'; });
  cvs.addEventListener('pointermove', e => { if (!arrasto || pinca) return; dest.th -= (e.clientX - arrasto.x) * 0.006; dest.ph = Math.min(1.45, Math.max(0.35, dest.ph - (e.clientY - arrasto.y) * 0.004)); arrasto.x = e.clientX; arrasto.y = e.clientY; ultimaInteracao = performance.now(); });
  cvs.addEventListener('pointerup', e => { cvs.style.cursor = 'grab'; if (arrasto && Math.hypot(e.clientX - arrasto.x0, e.clientY - arrasto.y0) < 6) clique(e); arrasto = null; });
  cvs.addEventListener('wheel', e => { e.preventDefault(); dest.r = Math.min(60, Math.max(9, dest.r * (1 + Math.sign(e.deltaY) * 0.1))); ultimaInteracao = performance.now(); }, { passive: false });
  cvs.addEventListener('touchstart', e => { if (e.touches.length === 2) pinca = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }, { passive: true });
  cvs.addEventListener('touchmove', e => { if (e.touches.length === 2 && pinca) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); dest.r = Math.min(60, Math.max(9, dest.r * pinca / d)); pinca = d; } }, { passive: true });
  cvs.addEventListener('touchend', () => { pinca = null; });
  const ray = new T.Raycaster(), ptr = new T.Vector2();
  function clique(e) { const b = cvs.getBoundingClientRect(); ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ptr, cam);
    const hit = ray.intersectObjects(clicaveis.filter(m => m.parent && visivel(m)), false)[0]; if (!hit) return;
    if (hit.object.userData.sala && estado.andar !== 'predio') onSala && onSala(hit.object.userData.sala); else if (hit.object.userData.andar) onAndar && onAndar(hit.object.userData.andar); }
  const visivel = m => { let o = m; while (o) { if (!o.visible) return false; o = o.parent; } return true; };

  // ===== estado e atualização =====
  const estado = { andar: 'predio', robos: [] };
  function focar(andar) {
    estado.andar = andar; const i = ORDEM.indexOf(andar);
    ORDEM.forEach((id, j) => { const A = andaresG[id]; if (!A) return; A.g.visible = andar === 'predio' || j === i; });
    poco.visible = pocoL.visible = andar === 'predio'; if (andar !== 'predio') cabAlvo = i * ALT;
    if (andar === 'predio') { dest.alvo.set(0, ALT * 1.6, 0); dest.r = 33; dest.ph = 1.12; }
    else { dest.alvo.set(0, i * ALT + 0.2, 0.3); dest.r = 15.5; dest.ph = 0.72; }
  }
  function atualizar(lista, andar, opts = {}) {
    auto = !!opts.auto; if (andar !== estado.andar) focar(andar);
    estado.robos = lista;
    const vivos = new Set();
    lista.forEach(r => { const id = ORDEM.find(a => SALAS3D[a][r.f]); if (!id) return; vivos.add(r.jobname);
      let o = robos[r.jobname]; if (!o) { o = robos[r.jobname] = novoRobo(r); const p = sorteia(o); o.g.position.set(p.x, ORDEM.indexOf(id) * ALT, p.y); }
      o.r = r; o.andar = id; });
    Object.keys(robos).forEach(k => { if (!vivos.has(k)) { cena.remove(robos[k].g); robos[k].lb.d.remove(); delete robos[k]; } });
    // salas acesas
    ORDEM.forEach(id => Object.entries((andaresG[id] || {}).salas || {}).forEach(([k, S]) => {
      const rs = lista.filter(r => r.f === k), fa = rs.find(r => r.est === 'falha'), on = rs.find(r => r.est === 'viajando');
      const c = fa ? '#FF5A6E' : on ? on.cor : null; S.cor = c;
      S.linhas.material.color.set(c || '#4A4552');
      S.telas.forEach(t => { if (t.userData.pisca != null) return; t.material.emissive.set(c || '#000000'); t.material.emissiveIntensity = c ? 0.9 : 0; t.material.color.set(c ? '#121115' : '#2C2B33'); });
      S.lb.d.firstChild.style.color = c || '#A9A9AD'; S.lb.d.firstChild.style.borderColor = c || '#3A3942';
    }));
    const ativo = lista.find(r => r.est === 'viajando'); const idA = ativo && ORDEM.find(a => SALAS3D[a][ativo.f]); if (idA && estado.andar === 'predio') cabAlvo = ORDEM.indexOf(idA) * ALT;
  }

  // ===== animação =====
  const tmp = new T.Vector3(); let ultimo = performance.now(), ligado = true, raf = 0;
  function tamanho() { const w = el.clientWidth || 800, h = el.clientHeight || 500; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(tamanho).observe(el);
  function quadro(t) {
    raf = requestAnimationFrame(quadro);
    if (!el.isConnected) return;
    const dt = Math.min(0.05, (t - ultimo) / 1000); ultimo = t;
    if (auto && t - ultimaInteracao > 4000) dest.th += dt * 0.12;
    const k = 1 - Math.pow(0.002, dt);
    orb.th += (dest.th - orb.th) * k; orb.ph += (dest.ph - orb.ph) * k; orb.r += (dest.r - orb.r) * k; orb.alvo.lerp(dest.alvo, k);
    cam.position.set(orb.alvo.x + orb.r * Math.sin(orb.ph) * Math.sin(orb.th), orb.alvo.y + orb.r * Math.cos(orb.ph), orb.alvo.z + orb.r * Math.sin(orb.ph) * Math.cos(orb.th));
    cam.lookAt(orb.alvo);
    // elevador
    cabine.position.set(0, cabine.position.y + (cabAlvo + 0.8 - cabine.position.y) * (1 - Math.pow(0.05, dt)), 0);
    luzPortal.position.set(0, cabine.position.y + 0.5, 0); luzPortal.intensity = 5 + Math.sin(t / 400) * 1.5;
    // leds do data center
    ORDEM.forEach(id => Object.values((andaresG[id] || {}).salas || {}).forEach(S => S.telas.forEach(l => { if (l.userData.pisca != null) l.material.emissiveIntensity = (Math.sin(t / 300 + l.userData.pisca) > 0.2) ? 1.2 : 0.1; })));
    // robôs
    Object.values(robos).forEach(o => {
      const r = o.r, y0 = ORDEM.indexOf(o.andar) * ALT, S = (andaresG[o.andar] || {}).salas[r.f];
      const trab = r.est === 'viajando', falha = r.est === 'falha';
      let alvo = o.alvo;
      if ((trab || falha) && S) { const n = estado.robos.filter(x => x.f === r.f && (x.est === 'viajando' || x.est === 'falha')), i = Math.max(0, n.indexOf(r)); alvo = new T.Vector2(S.x - 0.8 + i * 0.8, S.z + 0.55); o.alvo = null; }
      else if (!alvo) { o.espera -= dt; if (o.espera <= 0) { o.alvo = sorteia(o); alvo = o.alvo; } }
      const p = o.g.position; p.y = y0;
      let anda = false;
      if (alvo) { const dx = alvo.x - p.x, dz = alvo.y - p.z, dist = Math.hypot(dx, dz);
        if (dist > 0.05) { const v = (trab ? 1.6 : 0.7) * dt, s = Math.min(1, v / dist); p.x += dx * s; p.z += dz * s; anda = true;
          const ang = Math.atan2(dx, dz); let da = ang - o.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); o.g.rotation.y += da * Math.min(1, dt * 8); }
        else if (!trab && !falha) { o.alvo = null; o.espera = 1 + Math.random() * 4; }
        else { let da = Math.PI - o.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); o.g.rotation.y += da * Math.min(1, dt * 5); } }
      o.fase += dt * (anda ? 9 : 2);
      o.pernas[0].rotation.x = anda ? Math.sin(o.fase) * 0.6 : 0; o.pernas[1].rotation.x = anda ? -Math.sin(o.fase) * 0.6 : 0;
      o.bracos[0].rotation.x = trab && !anda ? Math.sin(o.fase * 3) * 0.5 - 0.8 : anda ? -Math.sin(o.fase) * 0.5 : 0; o.bracos[1].rotation.x = trab && !anda ? -Math.sin(o.fase * 3) * 0.5 - 0.8 : anda ? Math.sin(o.fase) * 0.5 : 0;
      o.cab.position.y = 0.78 + (trab && !anda ? Math.abs(Math.sin(o.fase * 2)) * 0.04 : 0);
      const cor = falha ? new T.Color('#FF5A6E') : new T.Color(r.cor);
      o.olhoM.emissive.copy(cor); o.olhoM.emissiveIntensity = falha ? (Math.sin(t / 150) > 0 ? 1.6 : 0.2) : trab ? 1.6 : 0.5; o.mCab.emissiveIntensity = trab ? 0.45 : 0.1;
      // etiqueta
      const mostra = estado.andar !== 'predio' || trab || falha;
      const txt = `${r.nome}${falha ? ' · falhou' : trab ? ' · trabalhando' : ''}`;
      if (o.lb.txt !== txt || o.lb.cor !== (falha ? 'f' : trab ? 't' : 'l')) { o.lb.txt = txt; o.lb.cor = falha ? 'f' : trab ? 't' : 'l';
        const c = falha ? '#FF5A6E' : trab ? r.cor : '#8E8D96';
        o.lb.d.innerHTML = `<span style="font:600 10px 'JetBrains Mono',ui-monospace,monospace;color:${c};background:#121115dd;border:1px solid ${c};border-radius:7px;padding:1px 6px">${falha ? '! ' : ''}${txt.replace(/[<>&]/g, '')}</span>`; }
      const andV = andaresG[o.andar] && andaresG[o.andar].g.visible; o.g.visible = !!andV; o.lb.oculto = !mostra || !andV;
    });
    // rótulos
    const w = el.clientWidth, h = el.clientHeight;
    rotulos.forEach(L => {
      if (L.pos) tmp.copy(L.pos); else { L.obj.getWorldPosition(tmp); tmp.y += L.dy; }
      const dono = L.obj || null; const vis = !L.oculto && !(L.sala && estado.andar === 'predio') && (!dono || visivel(dono)) && (L.andar == null || andaresG[L.andar].g.visible);
      tmp.project(cam);
      if (!vis || tmp.z > 1) { if (L.d.style.display !== 'none') L.d.style.display = 'none'; return; }
      if (L.d.style.display === 'none') L.d.style.display = '';
      L.d.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px,${(-tmp.y * 0.5 + 0.5) * h}px) translate(${L.pos ? '0,-50%' : '-50%,-100%'})`;
    });
    renderer.render(cena, cam);
  }
  focar('predio'); tamanho(); raf = requestAnimationFrame(quadro);
  return { el, atualizar, focar, destruir() { cancelAnimationFrame(raf); renderer.dispose(); el.remove(); } };
}
