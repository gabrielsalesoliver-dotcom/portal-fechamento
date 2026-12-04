// Escritório dos robôs em 3D (Three.js), versão leve: um andar só, aberto, com as salas distribuídas pelo piso
// e o portal no centro. Sem sombras, sem reflexos e no máximo 30 quadros por segundo. Todos os robôs andam:
// livres passeiam pelo andar, trabalhando vão para a sala deles.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';
let THREE = null;

const LARG = 24, PROF = 15;
// posição de cada sala no piso (centro), largura e a área (andar antigo) a que pertence, para a cor da faixa
const SALAS3D = {
  whatsapp: { p: [-8.4, -4.6], area: 'documentacao' },
  renasoft: { p: [-3.4, -4.6], area: 'documentacao' },
  umov: { p: [3.4, -4.6], area: 'operacao' },
  planilha: { p: [8.4, -4.6], area: 'operacao' },
  usuarios: { p: [-8.4, 4.6], area: 'terreo' },
  portaria: { p: [-3.4, 4.6], area: 'terreo' },
  locais: { p: [3.4, 4.6], area: 'operacao' },
  banco: { p: [8.4, 4.6], area: 'subsolo' },
};
const SW = 4.2, SD = 3; // tamanho da sala

export async function criarEscritorio3D({ andares, salas, onSala, onRobo, alta = false }) {
  if (!THREE) THREE = await import(THREE_URL);
  const T = THREE;
  const el = document.createElement('div');
  el.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;border-radius:14px;background:linear-gradient(#232C3D 0%,#3A4457 60%,#16171C 100%);touch-action:none';
  const camada = document.createElement('div'); camada.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:Poppins,system-ui,sans-serif';
  const renderer = new T.WebGLRenderer({ antialias: alta, alpha: true, powerPreference: 'low-power' });
  let pr = alta ? Math.min(window.devicePixelRatio || 1, 1.25) : 1; renderer.setPixelRatio(pr);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = false; // sem sombras
  el.appendChild(renderer.domElement); el.appendChild(camada);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;cursor:grab';

  const cena = new T.Scene();
  const cam = new T.PerspectiveCamera(40, 1, 0.1, 200);
  cena.add(new T.HemisphereLight(0xE6ECFF, 0x3A3028, 1.1));
  const sol = new T.DirectionalLight(0xFFF1DE, 1.6); sol.position.set(10, 26, 14); cena.add(sol);

  // materiais baratos (Lambert): sem reflexos nem cálculo de rugosidade
  const mat = (c, extra = {}) => new T.MeshLambertMaterial({ color: c, ...extra });
  const brilho = (c, i = 0.8) => new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: i });
  const caixa = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
  const cil = (rt, rb, h, m, seg = 10) => new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
  const pretoM = mat(0x18181D), metalM = mat(0x8E949E), madeiraM = mat(0xA98560), papelM = mat(0xECEAE3);
  const clicaveis = [], clicaveisR = [];
  const corArea = Object.fromEntries((andares || []).map(a => [a.id, a.cor]));

  // ===== rótulos HTML projetados na tela =====
  const rotulos = [];
  function rotulo(html, obj, dy, estilo = '') {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;left:0;top:0;white-space:nowrap;will-change:transform;' + estilo;
    d.innerHTML = html; camada.appendChild(d);
    const r = { d, obj, dy }; rotulos.push(r); return r;
  }

  // ===== piso único =====
  const estaticos = new T.Group(); cena.add(estaticos);
  { const tx = document.createElement('canvas'); tx.width = tx.height = 256; const g = tx.getContext('2d');
    g.fillStyle = '#8A6A4C'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); for (let x = (y / 32 % 2) * 64; x < 256; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
    const tex = new T.CanvasTexture(tx); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(6, 4);
    const piso = new T.Mesh(new T.PlaneGeometry(LARG, PROF), new T.MeshLambertMaterial({ map: tex })); piso.rotation.x = -Math.PI / 2; cena.add(piso);
    const base = caixa(LARG + 0.6, 0.4, PROF + 0.6, mat(0x3A3942)); base.position.y = -0.21; estaticos.add(base);
    // paredes baixas no fundo e à esquerda, para dar contorno sem tapar a vista
    const pf = caixa(LARG, 1.4, 0.2, mat(0xD9D6D0)); pf.position.set(0, 0.7, -PROF / 2 - 0.1); estaticos.add(pf);
    const pe = caixa(0.2, 1.4, PROF, mat(0xD9D6D0)); pe.position.set(-LARG / 2 - 0.1, 0.7, 0); estaticos.add(pe);
    // corredor central
    const cor = caixa(LARG - 1, 0.01, 2.6, mat(0x5C5F68)); cor.position.y = 0.006; estaticos.add(cor);
    [[-11, 6.6], [11, 6.6], [11, -6.6], [-11, -6.6], [0, -6.6]].forEach(([x, z]) => { const v = cil(0.26, 0.2, 0.45, mat(0xE9E4DA)); v.position.set(x, 0.22, z); estaticos.add(v); const f = new T.Mesh(new T.IcosahedronGeometry(0.42, 0), mat(0x3F7A4E)); f.position.set(x, 0.75, z); estaticos.add(f); });
  }

  // ===== portal no centro =====
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const cx = cv.getContext('2d');
  cx.fillStyle = '#1A1012'; cx.fillRect(0, 0, 256, 128); cx.fillStyle = '#DB2242'; cx.font = 'bold 60px Poppins, sans-serif'; cx.textAlign = 'center'; cx.fillText('GSM', 128, 70); cx.fillStyle = '#F2F2F3'; cx.font = '600 24px Poppins, sans-serif'; cx.fillText('PORTAL', 128, 106);
  const texP = new T.CanvasTexture(cv); texP.colorSpace = T.SRGBColorSpace;
  const portal = new T.Group(); cena.add(portal);
  { const pd = cil(1.1, 1.2, 0.2, mat(0x2A2830), 20); pd.position.y = 0.1; portal.add(pd);
    const tm = new T.MeshLambertMaterial({ map: texP }); const tot = caixa(1.3, 1.9, 0.5, [mat(0x1A1012), mat(0x1A1012), brilho(0xDB2242, 0.6), mat(0x1A1012), tm, tm]); tot.position.y = 1.15; portal.add(tot); }
  const anel = new T.Mesh(new T.TorusGeometry(1.35, 0.05, 6, 40), brilho(0xDB2242, 1)); anel.rotation.x = Math.PI / 2; anel.position.y = 0.25; portal.add(anel);
  rotulo('<b style="font-size:11px;color:#F2F2F3;background:#1A1012dd;border:1px solid #DB2242;border-radius:7px;padding:2px 8px">Portal de Fechamento</b>', portal, 2.5, 'transform:translate(-50%,-100%)');

  // ===== salas =====
  const salas3 = {};
  Object.entries(SALAS3D).forEach(([k, def]) => {
    const f = salas[k] || (k === 'portaria' ? { sala: 'Portaria', nome: 'Segurança e LGPD' } : null); if (!f) return;
    const [x, z] = def.p, ca = corArea[def.area] || '#8E8D96';
    const s = new T.Group(); s.position.set(x, 0, z); estaticos.add(s);
    const tapete = caixa(SW, 0.03, SD, mat(0x50545E)); tapete.position.y = 0.015; s.add(tapete);
    const faixa = caixa(SW, 0.04, 0.12, brilho(new T.Color(ca), 0.5)); faixa.position.set(0, 0.03, z < 0 ? SD / 2 : -SD / 2); s.add(faixa);
    const contorno = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(SW, 0.05, SD)), new T.LineBasicMaterial({ color: 0x4A4552 })); contorno.position.y = 0.04; s.add(contorno);
    // divisória baixa no fundo da sala
    const div = caixa(SW, 0.9, 0.08, mat(0x6A6E78)); div.position.set(0, 0.45, z < 0 ? -SD / 2 : SD / 2); s.add(div);
    const telas = [];
    const fundo = z < 0 ? -1 : 1; // lado da divisória
    const mesa = (mx, mz) => { const t = caixa(1.2, 0.06, 0.6, madeiraM); t.position.set(mx, 0.62, mz); s.add(t);
      const p = caixa(1.1, 0.58, 0.5, metalM); p.position.set(mx, 0.3, mz); p.scale.set(1, 1, 0.1); s.add(p);
      const m = caixa(0.66, 0.4, 0.04, pretoM); m.position.set(mx, 0.98, mz + fundo * 0.2); s.add(m);
      const tl = caixa(0.6, 0.34, 0.01, new T.MeshLambertMaterial({ color: 0x23242C, emissive: 0x000000 })); tl.position.set(mx, 0.98, mz + fundo * 0.2 - fundo * 0.03); s.add(tl); telas.push(tl); };
    if (k === 'banco') { for (let r = -1.5; r <= 1.5; r += 1) { const rk = caixa(0.7, 1.7, 0.7, mat(0x25242B)); rk.position.set(r, 0.85, fundo * 0.8); s.add(rk);
        for (let l = 0; l < 3; l++) { const led = caixa(0.1, 0.06, 0.02, new T.MeshLambertMaterial({ color: 0x4CD98A, emissive: 0x4CD98A, emissiveIntensity: 1 })); led.position.set(r + 0.2, 0.5 + l * 0.45, fundo * 0.44); led.userData.pisca = Math.random() * 6; s.add(led); telas.push(led); } } }
    else if (k === 'planilha') { [-1.3, -0.6].forEach(ax => { const ar = caixa(0.6, 1.3, 0.5, mat(0x4A4F5A)); ar.position.set(ax, 0.65, fundo * 0.95); s.add(ar); }); mesa(0.9, fundo * 0.3); }
    else if (k === 'whatsapp') { const cel = caixa(0.6, 1.2, 0.08, mat(0x1B1A1F)); cel.position.set(-1.2, 0.75, fundo * 0.9); s.add(cel); const tc = caixa(0.5, 1, 0.01, new T.MeshLambertMaterial({ color: 0x0F4A2A, emissive: 0x000000 })); tc.position.set(-1.2, 0.75, fundo * 0.85); s.add(tc); telas.push(tc);
      [0, 0.5].forEach(px => { const cp = caixa(0.32, 0.02, 0.5, papelM); cp.position.set(px - 0.3, 0.66, fundo * 0.3); s.add(cp); }); mesa(0.9, fundo * 0.3); }
    else if (k === 'renasoft') { mesa(-0.8, fundo * 0.3); mesa(0.7, fundo * 0.3); const imp = caixa(0.6, 0.4, 0.5, mat(0x3A3942)); imp.position.set(1.6, 0.2, fundo * 1); s.add(imp); }
    else if (k === 'usuarios') { const bal = caixa(2.4, 0.9, 0.5, mat(0x5A4636)); bal.position.set(-0.4, 0.45, fundo * 0.8); s.add(bal); const sof = caixa(1.4, 0.4, 0.6, mat(0x7E4A5A)); sof.position.set(0.9, 0.2, -fundo * 0.6); s.add(sof); }
    else if (k === 'locais') { const mp = caixa(1.8, 1.1, 0.06, mat(0x2A3A2E)); mp.position.set(-0.6, 0.9, fundo * 1.1); s.add(mp); for (let p = 0; p < 4; p++) { const pin = caixa(0.1, 0.1, 0.03, brilho(0xFF9640, 0.8)); pin.position.set(-1.2 + p * 0.4, 0.8 + (p % 2) * 0.3, fundo * 1.06); s.add(pin); } mesa(1, fundo * 0.3); }
    else if (k === 'portaria') { const cab = caixa(1.6, 1, 1.1, mat(0x16151A)); cab.position.set(0, 0.5, fundo * 0.6); s.add(cab); const tp = caixa(1.6, 0.06, 1.1, brilho(0x4D9FFF, 0.4)); tp.position.set(0, 1.03, fundo * 0.6); s.add(tp); }
    else { mesa(-0.9, fundo * 0.3); mesa(0.6, fundo * 0.3); }
    const alvo = caixa(SW, 1.2, SD, new T.MeshBasicMaterial({ visible: false })); alvo.position.y = 0.6; alvo.userData = { sala: k }; s.add(alvo); clicaveis.push(alvo);
    const lb = rotulo(`<div data-r style="font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#C9C9CC;background:#121115dd;border:1px solid ${ca}88;border-left:3px solid ${ca};border-radius:6px;padding:2px 7px">${f.sala}</div>`, s, 1.7, 'transform:translate(-50%,-100%);pointer-events:auto;cursor:pointer');
    lb.d.onclick = () => onSala && onSala(k);
    salas3[k] = { s, telas, contorno, lb, x, z, fundo };
  });

  // ===== robôs (peças simples, poucos polígonos) =====
  const robos = {};
  const geo = { cab: new T.SphereGeometry(0.22, 14, 10), olho: new T.SphereGeometry(0.035, 6, 4), tronco: new T.CapsuleGeometry(0.15, 0.14, 3, 8), perna: new T.CapsuleGeometry(0.045, 0.16, 2, 6), braco: new T.CapsuleGeometry(0.038, 0.18, 2, 6), sombra: new T.CircleGeometry(0.26, 14) };
  const cascoM = mat(0xE9ECF1), juntaM = mat(0x2A2C33), sombraM = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
  function novoRobo(r) {
    const g = new T.Group(); const cor = new T.Color(r.cor);
    const olhoM = new T.MeshLambertMaterial({ color: cor, emissive: cor, emissiveIntensity: 1 }), mCab = new T.MeshLambertMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.15 });
    const cab = new T.Mesh(geo.cab, cascoM); cab.scale.set(1.1, 0.85, 1); cab.position.y = 0.86; g.add(cab);
    const vis = caixa(0.32, 0.12, 0.05, pretoM); vis.position.set(0, 0.87, 0.19); g.add(vis);
    [-0.07, 0.07].forEach(ox => { const o = new T.Mesh(geo.olho, olhoM); o.position.set(ox, 0.87, 0.22); g.add(o); });
    const ant = new T.Mesh(geo.olho, olhoM); ant.position.set(0.1, 1.12, -0.05); g.add(ant);
    const tronco = new T.Mesh(geo.tronco, cascoM); tronco.scale.set(1.15, 1, 0.85); tronco.position.y = 0.46; g.add(tronco);
    const cint = cil(0.16, 0.16, 0.05, mCab, 12); cint.position.y = 0.33; g.add(cint);
    const pernas = [-0.08, 0.08].map(ox => { const p = new T.Group(); p.position.set(ox, 0.3, 0); const c = new T.Mesh(geo.perna, juntaM); c.position.y = -0.14; p.add(c); g.add(p); return p; });
    const bracos = [-0.21, 0.21].map(ox => { const b = new T.Group(); b.position.set(ox, 0.56, 0); const c = new T.Mesh(geo.braco, cascoM); c.position.y = -0.12; b.add(c); g.add(b); return b; });
    const sb = new T.Mesh(geo.sombra, sombraM); sb.rotation.x = -Math.PI / 2; sb.position.y = 0.02; g.add(sb);
    cena.add(g);
    const lb = rotulo('', g, 1.35, 'transform:translate(-50%,-100%)');
    const alvoR = caixa(0.6, 1.25, 0.6, new T.MeshBasicMaterial({ visible: false })); alvoR.position.y = 0.62; alvoR.userData = { robo: r.jobname }; g.add(alvoR); clicaveisR.push(alvoR);
    lb.d.style.pointerEvents = 'auto'; lb.d.style.cursor = 'pointer'; lb.d.onclick = () => onRobo && onRobo(o.r.jobname);
    const o = { g, cab, mCab, olhoM, pernas, bracos, lb, alvoR, fase: Math.random() * 6, alvo: null, espera: Math.random() * 2, r };
    return o;
  }
  // ponto livre no corredor/andar, fora das salas e do portal
  function sorteia() {
    for (let t = 0; t < 30; t++) { const x = (Math.random() - 0.5) * (LARG - 2), z = (Math.random() - 0.5) * (PROF - 2);
      if (Math.hypot(x, z) < 1.8) continue;
      if (Object.values(salas3).some(S => Math.abs(x - S.x) < SW / 2 + 0.2 && Math.abs(z - S.z) < SD / 2 + 0.2)) continue;
      return new T.Vector2(x, z); }
    return new T.Vector2((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 1.6);
  }

  // ===== câmera (arrastar gira, roda/pinça aproxima) =====
  const BASE = { th: 0.45, ph: 0.92, r: 30 };
  const orb = { ...BASE, alvo: new T.Vector3(0, 0, 0.6) }, dest = { ...BASE, alvo: new T.Vector3(0, 0, 0.6) };
  let auto = false, arrasto = null, pinca = null, ultimaInteracao = 0;
  const cvs = renderer.domElement;
  const ray = new T.Raycaster(), ptr = new T.Vector2();
  const aponta = e => { const b = cvs.getBoundingClientRect(); ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ptr, cam); };
  cvs.addEventListener('pointerdown', e => { arrasto = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; cvs.setPointerCapture(e.pointerId); cvs.style.cursor = 'grabbing'; });
  let ultimoHover = 0;
  cvs.addEventListener('pointermove', e => {
    if (!arrasto) { const agora = performance.now(); if (agora - ultimoHover < 120) return; ultimoHover = agora; aponta(e); cvs.style.cursor = ray.intersectObjects(clicaveisR, false).length || ray.intersectObjects(clicaveis, false).length ? 'pointer' : 'grab'; return; }
    if (pinca) return; dest.th -= (e.clientX - arrasto.x) * 0.006; dest.ph = Math.min(1.35, Math.max(0.35, dest.ph - (e.clientY - arrasto.y) * 0.004)); arrasto.x = e.clientX; arrasto.y = e.clientY; ultimaInteracao = performance.now(); });
  cvs.addEventListener('pointerup', e => { cvs.style.cursor = 'grab'; if (arrasto && Math.hypot(e.clientX - arrasto.x0, e.clientY - arrasto.y0) < 6) clique(e); arrasto = null; });
  cvs.addEventListener('wheel', e => { e.preventDefault(); dest.r = Math.min(48, Math.max(8, dest.r * (1 + Math.sign(e.deltaY) * 0.1))); ultimaInteracao = performance.now(); }, { passive: false });
  cvs.addEventListener('touchstart', e => { if (e.touches.length === 2) pinca = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }, { passive: true });
  cvs.addEventListener('touchmove', e => { if (e.touches.length === 2 && pinca) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); dest.r = Math.min(48, Math.max(8, dest.r * pinca / d)); pinca = d; } }, { passive: true });
  cvs.addEventListener('touchend', () => { pinca = null; });
  function clique(e) { aponta(e);
    const hr = ray.intersectObjects(clicaveisR, false)[0]; if (hr) { onRobo && onRobo(hr.object.userData.robo); return; }
    const hit = ray.intersectObjects(clicaveis, false)[0]; if (hit && hit.object.userData.sala) onSala && onSala(hit.object.userData.sala); }

  // ===== estado e atualização =====
  const estado = { robos: [] };
  function focar() { dest.alvo.set(0, 0, 0.6); dest.r = BASE.r; dest.ph = BASE.ph; }
  function atualizar(lista, _andar, opts = {}) {
    auto = !!opts.auto;
    estado.robos = lista;
    const vivos = new Set();
    lista.forEach(r => { if (!SALAS3D[r.f] || !salas3[r.f]) return; vivos.add(r.jobname);
      let o = robos[r.jobname]; if (!o) { o = robos[r.jobname] = novoRobo(r); const p = sorteia(); o.g.position.set(p.x, 0, p.y); }
      o.r = r; });
    Object.keys(robos).forEach(k => { if (!vivos.has(k)) { cena.remove(robos[k].g); robos[k].lb.d.remove(); const i = clicaveisR.indexOf(robos[k].alvoR); if (i >= 0) clicaveisR.splice(i, 1); rotulos.splice(rotulos.indexOf(robos[k].lb), 1); delete robos[k]; } });
    // salas acesas
    Object.entries(salas3).forEach(([k, S]) => {
      const rs = lista.filter(r => r.f === k), fa = rs.find(r => r.est === 'falha'), on = rs.find(r => r.est === 'viajando');
      const c = fa ? '#FF5A6E' : on ? on.cor : null;
      S.contorno.material.color.set(c || '#4A4552');
      S.telas.forEach(t => { if (t.userData.pisca != null) return; t.material.emissive.set(c || '#000000'); t.material.emissiveIntensity = c ? 0.9 : 0; });
      S.lb.d.firstChild.style.color = c || '#C9C9CC';
    });
  }

  // ===== animação: no máximo 30 quadros por segundo, parada quando a tela não aparece =====
  const tmp = new T.Vector3(); let ultimo = performance.now(), raf = 0, nq = 0;
  function tamanho() { const w = el.clientWidth || 800, h = el.clientHeight || 500; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(tamanho).observe(el);
  const corFalha = new T.Color('#FF5A6E');
  function quadro(t) {
    raf = requestAnimationFrame(quadro);
    if (!el.isConnected || !visivelTela || document.hidden) { ultimo = t; return; }
    if (t - ultimo < 33) return;
    const dt = Math.min(0.06, (t - ultimo) / 1000); ultimo = t; nq++;
    if (auto && t - ultimaInteracao > 4000) dest.th += dt * 0.1;
    const k = 1 - Math.pow(0.002, dt);
    orb.th += (dest.th - orb.th) * k; orb.ph += (dest.ph - orb.ph) * k; orb.r += (dest.r - orb.r) * k; orb.alvo.lerp(dest.alvo, k);
    cam.position.set(orb.alvo.x + orb.r * Math.sin(orb.ph) * Math.sin(orb.th), orb.alvo.y + orb.r * Math.cos(orb.ph), orb.alvo.z + orb.r * Math.sin(orb.ph) * Math.cos(orb.th));
    cam.lookAt(orb.alvo);
    anel.rotation.z += dt * 0.6;
    if (nq % 3 === 0) Object.values(salas3).forEach(S => S.telas.forEach(l => { if (l.userData.pisca != null) l.material.emissiveIntensity = (Math.sin(t / 300 + l.userData.pisca) > 0.2) ? 1.2 : 0.1; }));
    // robôs
    const ocupados = {};
    estado.robos.forEach(x => { if (x.est === 'viajando' || x.est === 'falha') (ocupados[x.f] = ocupados[x.f] || []).push(x.jobname); });
    Object.values(robos).forEach(o => {
      const r = o.r, S = salas3[r.f];
      const trab = r.est === 'viajando', falha = r.est === 'falha';
      let alvo = o.alvo;
      if ((trab || falha) && S) { const n = ocupados[r.f] || [], i = Math.max(0, n.indexOf(r.jobname)); alvo = new T.Vector2(S.x - 0.7 + i * 0.7, S.z - S.fundo * 0.35); o.alvo = null; }
      else if (!alvo) { o.espera -= dt; if (o.espera <= 0) { o.alvo = sorteia(); alvo = o.alvo; } }
      const p = o.g.position;
      let anda = false;
      if (alvo) { const dx = alvo.x - p.x, dz = alvo.y - p.z, dist = Math.hypot(dx, dz);
        if (dist > 0.05) { const v = (trab ? 1.8 : 0.9) * dt, s = Math.min(1, v / dist); p.x += dx * s; p.z += dz * s; anda = true;
          const ang = Math.atan2(dx, dz); let da = ang - o.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); o.g.rotation.y += da * Math.min(1, dt * 8); }
        else if (!trab && !falha) { o.alvo = null; o.espera = 0.6 + Math.random() * 2; }
        else { const ang = S && S.fundo < 0 ? Math.PI : 0; let da = ang - o.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); o.g.rotation.y += da * Math.min(1, dt * 5); } }
      o.fase += dt * (anda ? 9 : 2);
      o.pernas[0].rotation.x = anda ? Math.sin(o.fase) * 0.6 : 0; o.pernas[1].rotation.x = anda ? -Math.sin(o.fase) * 0.6 : 0;
      o.bracos[0].rotation.x = trab && !anda ? Math.sin(o.fase * 3) * 0.5 - 0.8 : anda ? -Math.sin(o.fase) * 0.5 : 0; o.bracos[1].rotation.x = trab && !anda ? -Math.sin(o.fase * 3) * 0.5 - 0.8 : anda ? Math.sin(o.fase) * 0.5 : 0;
      o.cab.position.y = 0.86 + (trab && !anda ? Math.abs(Math.sin(o.fase * 2)) * 0.03 : 0);
      if (falha) { o.olhoM.emissive.copy(corFalha); o.olhoM.emissiveIntensity = Math.sin(t / 150) > 0 ? 1.6 : 0.2; } else { o.olhoM.emissive.set(r.cor); o.olhoM.emissiveIntensity = trab ? 1.6 : 0.6; }
      o.mCab.emissiveIntensity = trab ? 0.5 : 0.15;
      // etiqueta: sempre para quem trabalha ou falhou; para os livres só quando a câmera está perto
      o.lb.oculto = !(trab || falha || orb.r < 20);
      const est = falha ? 'f' : trab ? 't' : 'l';
      if (o.lb.est !== est || o.lb.nome !== r.nome) { o.lb.est = est; o.lb.nome = r.nome;
        const c = falha ? '#FF5A6E' : trab ? r.cor : '#A9A9AD', txt = `${falha ? '! ' : ''}${r.nome}${falha ? ' · falhou' : trab ? ' · trabalhando' : ''}`;
        o.lb.d.innerHTML = `<span style="font:600 10px 'JetBrains Mono',ui-monospace,monospace;color:${c};background:#121115dd;border:1px solid ${c};border-radius:7px;padding:1px 6px">${txt.replace(/[<>&]/g, '')}</span>`; }
    });
    // rótulos
    const w = el.clientWidth, h = el.clientHeight;
    rotulos.forEach(L => {
      L.obj.getWorldPosition(tmp); tmp.y += L.dy; tmp.project(cam);
      if (L.oculto || tmp.z > 1) { if (L.d.style.display !== 'none') L.d.style.display = 'none'; return; }
      if (L.d.style.display === 'none') L.d.style.display = '';
      L.d.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * w).toFixed(1)}px,${((-tmp.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%,-100%)`;
    });
    renderer.render(cena, cam);
  }

  // ===== desempenho: funde as peças paradas (centenas viram poucas) =====
  Object.values(salas3).forEach(S => S.telas.forEach(t => { t.userData.vivo = true; }));
  clicaveis.forEach(m => { m.userData.vivo = true; });
  const chave = m => [m.type, m.color && m.color.getHex(), m.map ? m.map.uuid : '', m.transparent, m.opacity, m.emissive && m.emissive.getHex(), m.emissiveIntensity, m.visible].join('|');
  function fundir(g) {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), grupos = new Map();
    g.traverse(m => { if (!m.isMesh || m.userData.vivo || Array.isArray(m.material) || !m.material.visible) return;
      const k = chave(m.material); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(m); });
    grupos.forEach(lista => { if (lista.length < 2) return;
      const pos = [], nor = [], uv = [], idx = []; let base = 0;
      lista.forEach(m => { const gm = m.geometry; const mt = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld), nm = new T.Matrix3().getNormalMatrix(mt);
        const P = gm.attributes.position, N = gm.attributes.normal, U = gm.attributes.uv, v = new T.Vector3();
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mt); pos.push(v.x, v.y, v.z); if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); } else nor.push(0, 1, 0); if (U) uv.push(U.getX(i), U.getY(i)); else uv.push(0, 0); }
        if (gm.index) for (let i = 0; i < gm.index.count; i++) idx.push(gm.index.getX(i) + base); else for (let i = 0; i < P.count; i++) idx.push(i + base);
        base += P.count; });
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); bg.setIndex(idx);
      const nova = new T.Mesh(bg, lista[0].material);
      lista.forEach(m => { m.parent.remove(m); m.geometry.dispose(); }); g.add(nova); });
  }
  fundir(estaticos);
  let visivelTela = true; new IntersectionObserver(es => { visivelTela = es[0].isIntersecting; }).observe(el);
  focar(); tamanho(); raf = requestAnimationFrame(quadro);
  return { el, atualizar, focar, destruir() { cancelAnimationFrame(raf); renderer.dispose(); el.remove(); } };
}
