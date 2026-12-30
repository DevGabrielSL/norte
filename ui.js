'use strict';
// Peças de interface do Norte: criação e atualização de elementos, números que rolam, janelas e avisos.
(function (root) {
  const SVG = 'http://www.w3.org/2000/svg';
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');

  // Um só ouvinte por evento; a função pode ser trocada quando a tela é atualizada.
  function ligar(el, tipo, fn) {
    el.__on ??= {};
    if (!(tipo in el.__on)) el.addEventListener(tipo, (ev) => el.__on[tipo]?.(ev));
    el.__on[tipo] = fn;
  }
  // Cria elementos sem interpretar texto como HTML.
  function h(tag, props = {}, ...filhos) {
    const [t, ns] = tag.startsWith('svg:') ? [tag.slice(4), true] : [tag, false];
    const el = ns ? document.createElementNS(SVG, t) : document.createElement(t);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'k') el.__k = v;
      else if (k.startsWith('on')) ligar(el, k.slice(2), v);
      else if (k === 'css') { el.__css = v; for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x); }
      else if (!ns && k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : v);
    }
    el.append(...filhos.flat(Infinity).filter((x) => x != null && x !== false));
    return el;
  }
  // Atualiza "a" para ficar igual a "b" sem recriar o que já existe: é o que deixa as transições acontecerem.
  function morfar(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || a.__k !== b.__k) { a.replaceWith(b); return; }
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
    for (const { name, value } of [...b.attributes]) if (name !== 'style' && a.getAttribute(name) !== value) a.setAttribute(name, value);
    for (const { name } of [...a.attributes]) if (name !== 'style' && !b.hasAttribute(name)) a.removeAttribute(name);
    for (const p in a.__css || {}) if (!(p in (b.__css || {}))) a.style.removeProperty(p);
    for (const [p, v] of Object.entries(b.__css || {})) if (a.style.getPropertyValue(p) !== String(v)) a.style.setProperty(p, v);
    a.__css = b.__css;
    if (a.type === 'checkbox') a.checked = b.checked; // depois de um toque, o atributo sozinho não muda a chave
    for (const t in a.__on || {}) if (!b.__on?.[t]) a.__on[t] = null;
    for (const t in b.__on || {}) ligar(a, t, b.__on[t]);
    filhos(a, [...b.childNodes]);
  }
  function filhos(a, novos) {
    const chaves = new Map([...a.childNodes].filter((x) => x.__k != null).map((x) => [x.__k, x]));
    let atual = a.firstChild;
    for (const n of novos) {
      const igual = n.__k != null ? chaves.get(n.__k) : atual && atual.__k == null && atual.nodeName === n.nodeName ? atual : null;
      if (igual) {
        if (igual === atual) atual = atual.nextSibling; else a.insertBefore(igual, atual);
        morfar(igual, n);
      } else a.insertBefore(n, atual);
    }
    while (atual) { const s = atual.nextSibling; atual.remove(); atual = s; }
  }

  const icone = (n, cls = '') => h('svg:svg', { viewBox: '0 0 256 256', class: 'ic ' + cls, 'aria-hidden': 'true' }, h('svg:path', { d: root.ICONES[n] ?? root.ICONES.star }));
  // Número em que cada algarismo rola até o novo valor.
  function rola(texto, cls = '') {
    const cs = [...String(texto)];
    return h('span', { className: 'rola ' + cls }, h('span', { className: 'so-leitor' }, String(texto)),
      h('span', { className: 'rola-v', 'aria-hidden': 'true' }, cs.map((c, i) => {
        const k = 'p' + (cs.length - i) + (/\d/.test(c) ? 'n' : 's' + c);
        return /\d/.test(c) ? h('span', { k, className: 'dg', 'data-d': c }, h('span', { css: { '--d': c } }, '0\n1\n2\n3\n4\n5\n6\n7\n8\n9')) : h('span', { k, className: 'sg' }, c === ' ' ? '\u00a0' : c);
      })));
  }

  // ---------- janelas: sobem de baixo e podem ser arrastadas para fechar ----------
  const CURVA = 'cubic-bezier(.32,.72,0,1)';
  // tira a janela da página e avisa quem a abriu, uma vez só
  function encerrar(d) { if (d.open) d.close(); d.remove(); const f = d.__aoFechar; d.__aoFechar = null; f?.(); }
  function fechar(d, vel = 0) {
    if (!d.open || d.__saindo) return;
    if (calmo.matches) { encerrar(d); return; }
    d.__saindo = true;
    const de = d.style.transform || 'none';
    d.classList.add('saindo');
    const an = d.animate([{ transform: de }, { transform: 'translateY(105%)' }], { duration: Math.max(160, 300 - vel * 80), easing: CURVA, fill: 'forwards' });
    an.onfinish = () => encerrar(d); setTimeout(encerrar, 420, d); // garante o fechamento se a animação for interrompida
  }
  function arrastar(d, alca) {
    let y0 = null, dy = 0, t0 = 0;
    ligar(alca, 'pointerdown', (ev) => { if (ev.target.closest('button')) return; y0 = ev.clientY; dy = 0; t0 = ev.timeStamp; alca.setPointerCapture(ev.pointerId); d.style.transition = 'none'; });
    ligar(alca, 'pointermove', (ev) => { if (y0 == null) return; dy = ev.clientY - y0; if (dy < 0) dy /= 6; d.style.transform = `translateY(${dy}px)`; });
    const solta = (ev) => {
      if (y0 == null) return;
      const v = dy / Math.max(1, ev.timeStamp - t0); y0 = null;
      if (dy > 110 || v > .55) return fechar(d, v);
      d.style.transition = `transform .45s ${CURVA}`; d.style.transform = '';
    };
    ligar(alca, 'pointerup', solta); ligar(alca, 'pointercancel', solta);
  }
  // campos: elementos; salvar(): devolve um texto de erro ou nada quando deu certo
  function janela(titulo, campos, { salvar, rotulo = 'Salvar', excluir, rotuloExcluir = 'Excluir' } = {}) {
    const erro = h('p', { className: 'erro', role: 'alert', hidden: true });
    const alca = h('div', { className: 'alca' }, h('i'), h('div', { className: 'topo' }, h('h2', {}, titulo), h('button', { type: 'button', className: 'redondo', 'aria-label': 'Fechar', onclick: () => fechar(d) }, icone('x'))));
    const d = h('dialog', { 'aria-label': titulo },
      h('form', { noValidate: false, onsubmit: (ev) => {
        ev.preventDefault();
        const m = salvar?.();
        erro.hidden = !m; erro.textContent = m || '';
        if (!m) fechar(d);
        else if (!calmo.matches) erro.animate([{ transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], 260);
      } },
      alca, campos, erro,
      h('div', { className: 'acoes' },
        excluir && h('button', { type: 'button', className: 'perigo', onclick: async () => { if (await excluir() !== false) fechar(d); } }, rotuloExcluir),
        salvar && h('button', { className: 'cheio' }, rotulo))));
    ligar(d, 'cancel', (ev) => { ev.preventDefault(); fechar(d); });
    ligar(d, 'click', (ev) => { if (ev.target === d && ev.clientY < d.getBoundingClientRect().top) fechar(d); }); // toque fora
    ligar(d, 'close', () => encerrar(d));
    arrastar(d, alca);
    document.body.append(d);
    d.showModal();
    if (matchMedia('(pointer: coarse)').matches) document.activeElement?.blur?.(); // o teclado só abre quando a pessoa toca no campo
    return d;
  }
  const confirmar = (titulo, texto, rotulo) => new Promise((ok) => {
    let sim = false;
    const d = janela(titulo, texto ? h('p', { className: 'suave' }, texto) : null, { salvar: () => { sim = true; }, rotulo });
    d.classList.add('curta');
    d.__aoFechar = () => ok(sim);
  });

  let tAviso;
  function avisar(msg) {
    const el = document.getElementById('aviso');
    clearTimeout(tAviso);
    el.textContent = msg; el.hidden = false;
    if (!calmo.matches) el.animate([{ transform: 'translate(-50%, 24px) scale(.94)', opacity: 0 }, { transform: 'translate(-50%, 0) scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.2,.3,1)' });
    tAviso = setTimeout(() => {
      if (calmo.matches) { el.hidden = true; return; }
      el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, 12px)' }], { duration: 200 }).onfinish = () => { el.hidden = true; };
    }, 4500);
  }
  root.UI = { h, filhos, ligar, icone, rola, janela, fechar, confirmar, avisar, calmo };
})(window);
