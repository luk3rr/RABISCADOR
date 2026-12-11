// ==UserScript==
// @name         Caneta S Pen para páginas web
// @namespace    caneta-spen
// @version      2.0
// @description  Desenha só com a caneta (o dedo continua rolando a página): cores, marca-texto, formas, tinta temporária, brilho, borracha no botão da S Pen e screenshot.
// @match        https://www.tecconcursos.com.br/*
// @require      https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window.self) return;

  // ================= Configuração =================
  const CORES = ['#111111', '#e53935', '#1e63d6', '#2e7d32', '#ffe600', '#ff9800', '#8e24aa', '#ff4fa3', '#00bcd4'];
  const FERRAMENTAS = [
    { id: 'livre',    icone: '✒️', nome: 'Caneta' },
    { id: 'marca',    icone: '🖍️', nome: 'Marca-texto' },
    { id: 'rect',     icone: '▭',  nome: 'Retângulo' },
    { id: 'elipse',   icone: '◯',  nome: 'Círculo' },
    { id: 'tri',      icone: '△',  nome: 'Triângulo' },
    { id: 'borracha', icone: '🧽', nome: 'Borracha' },
  ];
  const NOME_GRUPO = { livre: 'Caneta', marca: 'Marca-texto', forma: 'Formas' };
  const PADRAO = {
    ativo: false,
    ferramenta: 'livre',
    cor:       { livre: '#1e63d6', marca: '#ffe600', forma: '#e53935' },
    largura:   { livre: 3,         marca: 18,        forma: 3 },
    opacidade: { livre: 1,         marca: 0.4,       forma: 1 },
    brilho: 0,          // 0 = sem brilho
    temporario: false,  // tinta que some
    segundos: 3,
  };

  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem('canetaSpenCfg') || 'null'); } catch (e) { /* ignora */ }
  cfg = Object.assign({}, PADRAO, cfg || {});
  for (const k of ['cor', 'largura', 'opacidade']) cfg[k] = Object.assign({}, PADRAO[k], cfg[k] || {});
  const salvar = () => { try { localStorage.setItem('canetaSpenCfg', JSON.stringify(cfg)); } catch (e) { /* ignora */ } };
  const grupo = f => (f === 'livre' || f === 'marca') ? f : 'forma';
  const grupoAtual = () => grupo(cfg.ferramenta === 'borracha' ? 'livre' : cfg.ferramenta);

  // ================= Estado =================
  const strokes = [];
  let atual = null;
  let penDown = false;
  let moveu = false;
  let inicio = null;
  let ultimoTraco = 0;

  // ================= Canvas sobreposto (não captura toques) =================
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '2147483646', mixBlendMode: 'multiply',
  });
  document.documentElement.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let dpr = 1;

  function redimensionar() {
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    pedirDesenho();
  }

  // ================= Âncora: página ou caixa rolável =================
  function acharRolagem(el) {
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.nodeType === 1) {
        const s = getComputedStyle(el);
        const rolavel = /(auto|scroll)/.test(s.overflowY + ' ' + s.overflowX);
        if (rolavel && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) return el;
      }
      el = (el.parentNode instanceof ShadowRoot) ? el.parentNode.host : el.parentNode;
    }
    return null;
  }
  function origem(sc) {
    if (!sc) return { x: -window.scrollX, y: -window.scrollY };
    const r = sc.getBoundingClientRect();
    return { x: r.left + sc.clientLeft - sc.scrollLeft, y: r.top + sc.clientTop - sc.scrollTop };
  }
  function paraConteudo(sc, x, y) {
    const o = origem(sc);
    return [x - o.x, y - o.y];
  }

  // ================= Desenho =================
  let pendente = false;
  function pedirDesenho() {
    if (pendente) return;
    pendente = true;
    requestAnimationFrame(() => { pendente = false; desenhar(); });
  }

  function verticesForma(s, o) {
    const [a, b] = s.pts;
    const x1 = a[0] + o.x, y1 = a[1] + o.y, x2 = b[0] + o.x, y2 = b[1] + o.y;
    if (s.tipo === 'rect') return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
    if (s.tipo === 'tri') {
      const top = Math.min(y1, y2), base = Math.max(y1, y2);
      return [[(x1 + x2) / 2, top], [Math.max(x1, x2), base], [Math.min(x1, x2), base]];
    }
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = Math.abs(x2 - x1) / 2, ry = Math.abs(y2 - y1) / 2;
    const pts = [];
    for (let i = 0; i < 72; i++) {
      const t = i / 72 * Math.PI * 2;
      pts.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
    }
    return pts;
  }
  const ehLivre = s => s.tipo === 'livre' || s.tipo === 'marca';

  function tracar(s, fator, c = ctx, escala = dpr) {
    if (s.sc && !s.sc.isConnected) return;
    if (!s.pts.length || (!ehLivre(s) && s.pts.length < 2)) return;
    const o = origem(s.sc);
    c.save();
    if (s.sc) {
      const r = s.sc.getBoundingClientRect();
      c.beginPath();
      c.rect(r.left, r.top, r.width, r.height);
      c.clip();
    }
    c.globalAlpha = s.alpha * fator;
    c.strokeStyle = s.cor;
    c.lineWidth = s.largura;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (s.brilho) { c.shadowColor = s.cor; c.shadowBlur = s.brilho * escala; }
    c.beginPath();
    if (ehLivre(s)) {
      s.pts.forEach((p, i) => {
        const x = p[0] + o.x, y = p[1] + o.y;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      });
      if (s.pts.length === 1) c.lineTo(s.pts[0][0] + o.x + 0.1, s.pts[0][1] + o.y);
    } else {
      verticesForma(s, o).forEach((p, i) => { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
      c.closePath();
    }
    c.stroke();
    c.restore();
  }

  function desenhar() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const agora = performance.now();
    let animar = false;
    for (let i = strokes.length - 1; i >= 0; i--) {
      const s = strokes[i];
      if (s.ttl && s.fim && agora - s.fim > s.ttl) strokes.splice(i, 1);
    }
    for (const s of strokes) {
      let f = 1;
      if (s.ttl) {
        animar = true;
        if (s.fim) f = Math.max(0, Math.min(1, (s.ttl - (agora - s.fim)) / 800));
      }
      tracar(s, f);
    }
    if (animar) pedirDesenho(); // mantém a animação da tinta temporária
  }

  // ================= Borracha =================
  function pontosTela(s, o) {
    if (ehLivre(s)) return s.pts.map(p => [p[0] + o.x, p[1] + o.y]);
    if (s.pts.length < 2) return [];
    const v = verticesForma(s, o), out = [];
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
      for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    return out;
  }
  function apagarEm(cx, cy) {
    const R = 16;
    for (let i = strokes.length - 1; i >= 0; i--) {
      const s = strokes[i];
      if (s.sc && !s.sc.isConnected) continue;
      const o = origem(s.sc);
      if (pontosTela(s, o).some(p => Math.hypot(p[0] - cx, p[1] - cy) < R + s.largura / 2)) strokes.splice(i, 1);
    }
    pedirDesenho();
  }

  // ================= Eventos: só a caneta desenha =================
  const naBarra = e => e.composedPath().includes(host);
  // Botão lateral da S Pen: costuma chegar como "botão secundário" (2) ou "borracha" (32).
  const temBotao = e => (e.buttons & 2) !== 0 || (e.buttons & 32) !== 0;

  function comecarTraco() {
    const f = cfg.ferramenta, g = grupo(f);
    atual = {
      tipo: f, sc: acharRolagem(inicio.target),
      cor: cfg.cor[g], largura: cfg.largura[g], alpha: cfg.opacidade[g],
      brilho: f === 'marca' ? 0 : cfg.brilho,
      ttl: cfg.temporario ? cfg.segundos * 1000 : 0, fim: 0, pts: [],
    };
    const p = paraConteudo(atual.sc, inicio.x, inicio.y);
    atual.pts.push(p);
    if (!ehLivre(atual)) atual.pts.push(p.slice());
    strokes.push(atual);
  }
  function finalizarTraco() {
    if (atual && atual.ttl) atual.fim = performance.now();
    atual = null;
  }

  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'pen') return;
    marcarCaneta();
    if (!cfg.ativo || naBarra(e)) return;
    penDown = true;
    moveu = false;
    inicio = { x: e.clientX, y: e.clientY, target: e.target };
    if (temBotao(e)) {           // apertou o botão da caneta: apaga na hora
      moveu = true;
      e.preventDefault();
      apagarEm(e.clientX, e.clientY);
    }
    // Sem botão: espera mover; um toque rápido continua sendo clique normal.
  }, { capture: true, passive: false });

  document.addEventListener('pointermove', e => {
    if (!penDown || e.pointerType !== 'pen') return;
    const btn = temBotao(e);
    const apagar = btn || cfg.ferramenta === 'borracha';
    if (!moveu) {
      if (!btn && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 4) return;
      moveu = true;
      if (!apagar) comecarTraco();
    }
    e.preventDefault();
    const evs = (e.getCoalescedEvents && e.getCoalescedEvents().length) ? e.getCoalescedEvents() : [e];
    if (apagar) {
      if (atual) finalizarTraco();
      for (const ev of evs) apagarEm(ev.clientX, ev.clientY);
    } else if (atual) {
      if (ehLivre(atual)) for (const ev of evs) atual.pts.push(paraConteudo(atual.sc, ev.clientX, ev.clientY));
      else atual.pts[1] = paraConteudo(atual.sc, e.clientX, e.clientY);
    }
    pedirDesenho();
  }, { capture: true, passive: false });

  function fim(e) {
    if (e.pointerType !== 'pen' || !penDown) return;
    finalizarTraco();
    if (moveu) ultimoTraco = Date.now();
    penDown = false;
    pedirDesenho();
  }
  document.addEventListener('pointerup', fim, true);
  document.addEventListener('pointercancel', fim, true);

  // Impede que o arrasto da CANETA role a página (o dedo continua livre).
  document.addEventListener('touchmove', e => {
    if (penDown && cfg.ativo) e.preventDefault();
  }, { capture: true, passive: false });

  const recente = () => Date.now() - ultimoTraco < 400;
  document.addEventListener('click', e => {
    if (recente() && !naBarra(e)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('contextmenu', e => {
    if (cfg.ativo && (penDown || recente())) e.preventDefault();
  }, true);

  window.addEventListener('scroll', pedirDesenho, { capture: true, passive: true });
  window.addEventListener('resize', redimensionar);
  if (window.ResizeObserver) new ResizeObserver(pedirDesenho).observe(document.body);

  // ================= Screenshot =================
  async function screenshot() {
    if (typeof html2canvas !== 'function') { aviso('Screenshot indisponível aqui. Use o print do Android.'); return; }
    aviso('Gerando imagem…', 15000);
    host.style.visibility = 'hidden';
    try {
      const base = await html2canvas(document.documentElement, {
        x: window.scrollX, y: window.scrollY, width: innerWidth, height: innerHeight,
        scale: dpr, useCORS: true, logging: false, backgroundColor: '#ffffff',
        ignoreElements: el => el === canvas || el === host,
      });
      const out = document.createElement('canvas');
      out.width = base.width; out.height = base.height;
      const o = out.getContext('2d');
      o.drawImage(base, 0, 0);
      o.globalCompositeOperation = 'multiply';
      o.drawImage(canvas, 0, 0, out.width, out.height);
      const blob = await new Promise(r => out.toBlob(r, 'image/png'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'anotacao-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      aviso('Imagem salva em Downloads ✔');
    } catch (err) {
      console.error('[caneta-spen]', err);
      aviso('Não deu para capturar esta página. Use o print do Android.');
    } finally {
      host.style.visibility = '';
    }
  }

  // ================= Interface =================
  const host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: '0', top: '0', width: '0', height: '0', zIndex: '2147483647' });
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      * { box-sizing: border-box; }
      .esc { display: none !important; }
      button { all: unset; flex: none; min-width: 40px; height: 40px; border-radius: 10px;
               display: grid; place-items: center; font: 19px system-ui, sans-serif; cursor: pointer; color: #222; }
      button.sel { background: #dde7ff; box-shadow: inset 0 0 0 2px #1e63d6; }
      .flut { position: fixed; right: 14px; bottom: 14px; width: 50px; height: 50px; border-radius: 50%;
              background: #fff; box-shadow: 0 2px 10px rgba(0,0,0,.3); font-size: 22px; }
      .barra { position: fixed; left: 0; right: 0; bottom: 0; display: flex; gap: 2px; align-items: center;
               padding: 6px 8px calc(6px + env(safe-area-inset-bottom)); background: rgba(255,255,255,.97);
               box-shadow: 0 -2px 10px rgba(0,0,0,.2); overflow-x: auto; scrollbar-width: none;
               font: 14px system-ui, sans-serif; -webkit-user-select: none; user-select: none; }
      .sep { flex: none; width: 1px; height: 28px; background: #ddd; margin: 0 6px; }
      .grp { display: flex; gap: 2px; flex: none; }
      .bola { width: 24px; height: 24px; border-radius: 50%; border: 2px solid rgba(0,0,0,.2); }
      .pick { flex: none; width: 40px; height: 40px; display: grid; place-items: center; }
      .pick input { width: 30px; height: 30px; padding: 0; border: none; background: none; border-radius: 50%; }
      #st { flex: none; width: 8px; height: 8px; border-radius: 50%; background: #bbb; margin: 0 4px; }
      #st.ok { background: #2e7d32; }
      .painel { position: fixed; right: 8px; bottom: 64px; width: min(340px, calc(100vw - 16px));
                background: #fff; border-radius: 14px; box-shadow: 0 4px 18px rgba(0,0,0,.25);
                padding: 12px 14px; display: grid; gap: 10px; font: 14px system-ui, sans-serif; color: #222; }
      .painel label { display: grid; grid-template-columns: 92px 1fr 44px; align-items: center; gap: 8px; }
      .painel input[type=range] { width: 100%; }
      .painel .v { text-align: right; font-variant-numeric: tabular-nums; color: #555; }
      #prev { width: 100%; height: 44px; background: #fafafa; border-radius: 8px; }
      .toast { position: fixed; left: 50%; bottom: 74px; transform: translateX(-50%); background: #222; color: #fff;
               padding: 8px 14px; border-radius: 18px; font: 14px system-ui, sans-serif; max-width: 90vw; }
    </style>
    <button class="flut" id="abrir" title="Ligar caneta">✏️</button>
    <div class="barra esc" id="barra">
      <span id="st" title="Caneta detectada?"></span>
      <span class="grp" id="ferr"></span>
      <span class="sep"></span>
      <span class="grp" id="cores"></span>
      <label class="pick" title="Outra cor"><input type="color" id="corPick"></label>
      <span class="sep"></span>
      <button id="temp" title="Tinta temporária (some sozinha)">⏳</button>
      <button id="aj" title="Ajustes: espessura, opacidade, brilho">⚙️</button>
      <button id="undo" title="Desfazer">↩️</button>
      <button id="lim" title="Limpar tudo">🗑️</button>
      <button id="foto" title="Screenshot">📷</button>
      <button id="fechar" title="Desligar caneta">✕</button>
    </div>
    <div class="painel esc" id="painel">
      <b>Ajustes: <span id="nomeG"></span></b>
      <label>Espessura <input type="range" id="larg" min="1" max="40" step="0.5"><span class="v" id="vLarg"></span></label>
      <label>Opacidade <input type="range" id="opac" min="10" max="100" step="5"><span class="v" id="vOpac"></span></label>
      <label>Brilho <input type="range" id="bri" min="0" max="30" step="1"><span class="v" id="vBri"></span></label>
      <label>Some após <input type="range" id="seg" min="1" max="15" step="1"><span class="v" id="vSeg"></span></label>
      <canvas id="prev" width="600" height="88"></canvas>
    </div>
    <div class="toast esc" id="toast"></div>`;
  const $ = id => root.getElementById(id);

  FERRAMENTAS.forEach(f => {
    const b = document.createElement('button');
    b.title = f.nome; b.textContent = f.icone; b.dataset.f = f.id;
    b.addEventListener('click', () => { cfg.ferramenta = f.id; salvar(); atualizarUI(); });
    $('ferr').appendChild(b);
  });
  CORES.forEach(c => {
    const b = document.createElement('button');
    b.title = c; b.dataset.c = c;
    b.innerHTML = `<span class="bola" style="background:${c}"></span>`;
    b.addEventListener('click', () => definirCor(c));
    $('cores').appendChild(b);
  });
  function definirCor(c) {
    if (cfg.ferramenta === 'borracha') cfg.ferramenta = 'livre';
    cfg.cor[grupoAtual()] = c;
    salvar(); atualizarUI();
  }
  $('corPick').addEventListener('input', e => definirCor(e.target.value));

  $('abrir').addEventListener('click', () => { cfg.ativo = true; salvar(); atualizarUI(); });
  $('fechar').addEventListener('click', () => { cfg.ativo = false; salvar(); atualizarUI(); });
  $('temp').addEventListener('click', () => {
    cfg.temporario = !cfg.temporario; salvar(); atualizarUI();
    aviso(cfg.temporario ? `Tinta temporária: some após ${cfg.segundos}s` : 'Tinta normal');
  });
  $('aj').addEventListener('click', () => $('painel').classList.toggle('esc'));
  $('undo').addEventListener('click', () => { strokes.pop(); pedirDesenho(); });
  $('lim').addEventListener('click', () => { strokes.length = 0; pedirDesenho(); });
  $('foto').addEventListener('click', screenshot);

  $('larg').addEventListener('input', e => { cfg.largura[grupoAtual()] = +e.target.value; salvar(); atualizarUI(); });
  $('opac').addEventListener('input', e => { cfg.opacidade[grupoAtual()] = +e.target.value / 100; salvar(); atualizarUI(); });
  $('bri').addEventListener('input', e => { cfg.brilho = +e.target.value; salvar(); atualizarUI(); });
  $('seg').addEventListener('input', e => { cfg.segundos = +e.target.value; salvar(); atualizarUI(); });

  function atualizarUI() {
    $('abrir').classList.toggle('esc', cfg.ativo);
    $('barra').classList.toggle('esc', !cfg.ativo);
    if (!cfg.ativo) $('painel').classList.add('esc');
    const g = grupoAtual();
    root.querySelectorAll('#ferr button').forEach(b => b.classList.toggle('sel', b.dataset.f === cfg.ferramenta));
    root.querySelectorAll('#cores button').forEach(b =>
      b.classList.toggle('sel', cfg.ferramenta !== 'borracha' && b.dataset.c.toLowerCase() === cfg.cor[g].toLowerCase()));
    $('corPick').value = cfg.cor[g];
    $('temp').classList.toggle('sel', cfg.temporario);
    $('nomeG').textContent = NOME_GRUPO[g];
    $('larg').value = cfg.largura[g];        $('vLarg').textContent = cfg.largura[g];
    $('opac').value = Math.round(cfg.opacidade[g] * 100); $('vOpac').textContent = Math.round(cfg.opacidade[g] * 100) + '%';
    $('bri').value = cfg.brilho;              $('vBri').textContent = cfg.brilho;
    $('seg').value = cfg.segundos;            $('vSeg').textContent = cfg.segundos + 's';
    previa();
  }

  function previa() {
    const pv = $('prev'), c = pv.getContext('2d');
    const g = grupoAtual(), esc = 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, pv.width, pv.height);
    c.setTransform(esc, 0, 0, esc, 0, 0);
    c.save();
    c.globalAlpha = cfg.opacidade[g];
    c.strokeStyle = cfg.cor[g];
    c.lineWidth = cfg.largura[g];
    c.lineCap = 'round';
    if (g !== 'marca' && cfg.brilho) { c.shadowColor = cfg.cor[g]; c.shadowBlur = cfg.brilho * esc; }
    c.beginPath();
    c.moveTo(20, 28);
    c.bezierCurveTo(90, 0, 180, 44, 280, 16);
    c.stroke();
    c.restore();
  }

  let tAviso = 0;
  function aviso(msg, ms = 2200) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('esc');
    clearTimeout(tAviso);
    tAviso = setTimeout(() => t.classList.add('esc'), ms);
  }
  function marcarCaneta() { $('st').classList.add('ok'); }

  document.documentElement.appendChild(host);
  atualizarUI();
  redimensionar();
})();
