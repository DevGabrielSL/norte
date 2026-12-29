'use strict';
// Telas do Norte: Hoje, Estudo, Metas e Dados. Treino e Finanças abrem as cópias dos apps em quadros próprios.
const N = window.Norte, C = window.ContasCore;
const $ = (id) => document.getElementById(id);
const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIA1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const TODOS = [0, 1, 2, 3, 4, 5, 6];

// Cria elementos sem interpretar texto como HTML.
const SVG = 'http://www.w3.org/2000/svg';
function h(tag, props = {}, ...filhos) {
  const [t, ns] = tag.startsWith('svg:') ? [tag.slice(4), true] : [tag, false];
  const el = ns ? document.createElementNS(SVG, t) : document.createElement(t);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'css') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (!ns && k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : v);
  }
  el.append(...filhos.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}
const ICONES = {
  hoje: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 4v4M4.5 9.5l2 2M19.5 9.5l-2 2',
  treino: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12',
  financas: 'M4 7h15a1 1 0 0 1 1 1v11H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12v3M16 13.5h.01',
  estudo: 'M12 6c-2-1.6-5-2-8-1.6V19c3-.4 6 0 8 1.6 2-1.6 5-2 8-1.6V4.4c-3-.4-6 0-8 1.6zM12 6v14.5',
  metas: 'M5 21V4M5 4h12l-2.5 4L17 12H5',
  mais: 'M12 5v14M5 12h14', seta: 'M9 5l7 7-7 7', ok: 'M5 12.5l4.5 4.5L19 7.5',
  dados: 'M12 3v11M8 10l4 4 4-4M4 20h16', fechar: 'M6 6l12 12M18 6L6 18',
};
const icone = (n) => h('svg:svg', { viewBox: '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, h('svg:path', { d: ICONES[n] }));

// ---------- textos ----------
const reais = (c) => (c == null ? 'sem valor' : (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const num = (v, casas = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas });
const horas = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`);
const curta = (d) => `${d.slice(8)}/${d.slice(5, 7)}`;
const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
function quando(d) {
  const n = N.dias(N.hoje(), d);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  return n < 0 ? (n > -7 ? `${-n} dias atrás` : curta(d)) : n < 7 ? DIA[N.data(d).getDay()] : curta(d);
}
const quais = (dias) => (dias.length === 7 ? 'todo dia' : [1, 2, 3, 4, 5, 6, 0].filter((d) => dias.includes(d)).map((d) => DIA[d].slice(0, 3)).join(', '));
// aceita "7,5" e "1.200,50"; vazio = null, inválido = NaN
function lerNum(t) {
  const s = String(t).trim();
  if (!s) return null;
  return /^-?\d{1,3}(\.\d{3})+(,\d+)?$|^-?\d+([.,]\d+)?$/.test(s) ? Number(/,/.test(s) || /^-?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s) : NaN;
}

// ---------- estado ----------
let e = N.carregar();
let treino = N.resumoTreino(null), fin = null, erroFin = null;
let dia = N.hoje(), diaAberto = N.hoje(), area = null;
function mudar(fn, msg) {
  fn();
  try { N.gravar(e); } catch { avisar('Não consegui salvar: o armazenamento do celular está cheio.'); return; }
  navigator.storage?.persist?.();
  desenhar();
  if (msg) avisar(msg);
}
async function atualizar() {
  if (N.hoje() !== diaAberto) { diaAberto = N.hoje(); dia = diaAberto; }
  try { treino = N.resumoTreino(await N.lerTreino()); } catch (err) { avisar('Não consegui ler os treinos: ' + err.message); }
  try { fin = N.resumoFin(N.lerFin()); erroFin = null; } catch (err) { fin = null; erroFin = err.message; }
  desenhar();
}
let tAviso;
function avisar(msg) {
  $('aviso').textContent = msg;
  $('aviso').hidden = false;
  clearTimeout(tAviso);
  tAviso = setTimeout(() => { $('aviso').hidden = true; }, 5000);
}

// ---------- navegação ----------
const AREAS = [['hoje', 'Hoje'], ['treino', 'Treino'], ['financas', 'Finanças'], ['estudo', 'Estudo'], ['metas', 'Metas']];
const MODULOS = { treino: 'treino/index.html', financas: 'financas/index.html' };
const ir = (a) => { location.hash = a; };
$('menu').append(...AREAS.map(([id, nome]) => h('button', { onclick: () => ir(id), 'data-area': id }, icone(id), h('span', {}, nome))));
function modulo(id) {
  let q = $('modulos').querySelector(`[data-area="${id}"]`);
  if (!q) {
    q = h('iframe', { title: AREAS.find((a) => a[0] === id)[1], src: MODULOS[id], allow: 'screen-wake-lock; autoplay' });
    q.dataset.area = id;
    $('modulos').append(q);
  }
  return q;
}
function abrirArea() {
  const alvo = location.hash.slice(1);
  area = AREAS.some((a) => a[0] === alvo) || alvo === 'dados' ? alvo : 'hoje';
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  const mod = area in MODULOS;
  if (mod) modulo(area);
  for (const q of $('modulos').children) q.hidden = q.dataset.area !== area;
  $('modulos').hidden = !mod;
  $('tela').hidden = mod;
  for (const b of $('menu').children) {
    if (b.dataset.area === area) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  if (!mod) { window.scrollTo(0, 0); desenhar(); atualizar(); }
}
function desenhar() {
  if (area in MODULOS) return;
  const aviso = N.aviso();
  $('tela').className = 'tela-' + area;
  $('tela').replaceChildren(...[aviso && h('p', { className: 'faixa' }, aviso), ...{ hoje: telaHoje, estudo: telaEstudo, metas: telaMetas, dados: telaDados }[area]()].filter(Boolean));
}

// ---------- janelas ----------
// campos: elementos; salvar(): devolve um texto de erro ou nada quando deu certo
function janela(titulo, campos, { salvar, rotulo = 'Salvar', excluir } = {}) {
  const erro = h('p', { className: 'erro', role: 'alert', hidden: true });
  const d = h('dialog', { 'aria-label': titulo },
    h('form', { onsubmit: (ev) => {
      ev.preventDefault();
      const m = salvar?.();
      erro.hidden = !m;
      erro.textContent = m || '';
      if (!m) d.close();
    } },
    h('div', { className: 'topo' }, h('h2', {}, titulo), h('button', { type: 'button', className: 'so-icone', 'aria-label': 'Fechar', onclick: () => d.close() }, icone('fechar'))),
    campos, erro,
    h('div', { className: 'acoes' },
      excluir && h('button', { type: 'button', className: 'perigo', onclick: () => { if (excluir() !== false) d.close(); } }, 'Excluir'),
      salvar && h('button', { className: 'cheio' }, rotulo))));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}
const campo = (rotulo, el, dica) => h('label', { className: 'campo' }, h('span', {}, rotulo), el, dica && h('small', {}, dica));
const texto = (value, extra = {}) => h('input', { value: value ?? '', maxLength: 60, autocomplete: 'off', ...extra });
const numero = (value, extra = {}) => texto(value == null ? '' : String(value).replace('.', ','), { inputMode: 'decimal', ...extra });
const escolha = (ops, valor, onchange) => { const s = h('select', { onchange }, ops.map(([v, t]) => new Option(t, v))); s.value = valor; return s; };

// ---------- Hoje ----------
function sol(pct, legenda) {
  const g = h('svg:svg', { viewBox: '0 0 360 118', class: 'sol', role: 'img', 'aria-label': legenda },
    h('svg:defs', {},
      h('svg:linearGradient', { id: 'gsol', x1: 0, y1: 0, x2: 0, y2: 1 }, h('svg:stop', { offset: 0, 'stop-color': '#ffe08a' }), h('svg:stop', { offset: 1, 'stop-color': '#ff2e93' })),
      h('svg:clipPath', { id: 'ceu' }, h('svg:rect', { x: 0, y: 0, width: 360, height: 106 }))),
    h('svg:g', { 'clip-path': 'url(#ceu)' }, h('svg:circle', { cx: 180, cy: 142 - pct * 84, r: 44, fill: 'url(#gsol)' })),
    h('svg:path', { d: 'M8 106h344', stroke: '#ffc54d', 'stroke-width': 2, 'stroke-linecap': 'round' }),
    h('svg:path', { d: 'M120 112h120M150 117h60', stroke: '#ff6b3d', 'stroke-width': 1.5, 'stroke-linecap': 'round', opacity: .25 + pct * .75 }));
  return g;
}
const SUGESTOES = [
  { nome: 'Lavar a louça', dias: TODOS }, { nome: 'Arrumar a cama', dias: TODOS }, { nome: 'Limpar a casa', dias: [6] },
  { nome: 'Lavar roupa', dias: [6] }, { nome: 'Levar o lixo', dias: [1, 3, 5] },
  { nome: 'Treinar', dias: [1, 2, 4, 5], tipo: 'treino' }, { nome: 'Estudar', dias: [1, 2, 3, 4, 5], tipo: 'estudo', min: 30 },
];
function telaHoje() {
  const lista = N.doDia(e, dia, treino), ok = lista.filter((x) => x.ok).length, hj = N.hoje();
  const pct = lista.length ? ok / lista.length : 0;
  const legenda = !lista.length ? 'Nenhum hábito neste dia' : pct === 1 ? 'Dia completo' : `${ok} de ${lista.length} feitos`;
  const d = N.data(dia), ini = N.semana(dia);
  const faltam = SUGESTOES.filter((s) => !e.habitos.some((x) => !x.ate && x.nome === s.nome));
  return [
    h('header', { className: 'cab' },
      h('div', {}, h('h1', {}, dia === hj ? 'Hoje' : DIA[d.getDay()]), h('p', {}, `${dia === hj ? DIA[d.getDay()] + ', ' : ''}${d.getDate()} de ${MES[d.getMonth()]}`)),
      h('button', { className: 'so-icone', 'aria-label': 'Dados e backup', onclick: () => ir('dados') }, icone('dados'))),
    sol(pct, legenda),
    h('p', { className: 'legenda-sol' }, legenda),
    h('div', { className: 'semana' },
      h('button', { className: 'so-icone volta', 'aria-label': 'Semana anterior', onclick: () => { dia = N.soma(ini, -1); desenhar(); } }, icone('seta')),
      TODOS.map((i) => {
        const x = N.soma(ini, i), l = N.doDia(e, x, treino), f = l.filter((y) => y.ok).length;
        return h('button', { disabled: x > hj, className: l.length && f === l.length ? 'cheia' : f ? 'meia' : '', 'aria-current': x === dia ? 'date' : null, 'aria-label': `${DIA[N.data(x).getDay()]} ${curta(x)}: ${f} de ${l.length}`, onclick: () => { dia = x; desenhar(); } },
          h('span', {}, DIA1[N.data(x).getDay()]), h('b', {}, Number(x.slice(8))));
      }),
      h('button', { className: 'so-icone', 'aria-label': 'Próxima semana', disabled: N.soma(ini, 7) > hj, onclick: () => { const p = N.soma(ini, 7); dia = N.soma(p, 6) > hj ? hj : p; desenhar(); } }, icone('seta'))),
    h('section', {},
      h('div', { className: 'topo' }, h('h2', {}, 'Rotina'), h('button', { className: 'leve', onclick: () => editarHabito() }, icone('mais'), 'Hábito')),
      lista.length ? h('ul', { className: 'lista' }, lista.map(linhaHabito))
        : h('p', { className: 'nada' }, e.habitos.some((x) => !x.ate) ? 'Nada marcado para este dia.' : 'Comece por aqui: toque no que faz parte da sua rotina. Dá para mudar os dias depois.'),
      dia === hj && faltam.length && e.habitos.filter((x) => !x.ate).length < 4 ? h('div', { className: 'sugestoes' }, faltam.map((s) => h('button', { onclick: () => mudar(() => e.habitos.push(novoHabito(s)), `${s.nome}: ${quais(s.dias)}`) }, '+ ' + s.nome))) : null),
    dia === hj ? [cartaoTreino(), cartaoFin(), cartaoEstudo(), cartaoMetas()] : h('button', { className: 'leve centro', onclick: () => { dia = hj; desenhar(); } }, 'Voltar para hoje'),
  ].flat();
}
const novoHabito = (s) => ({ id: N.novoId(), nome: s.nome, dias: s.dias, tipo: s.tipo ?? 'manual', min: s.min ?? 30, desde: N.semana(N.hoje()) });
function linhaHabito({ h: x, ok }) {
  const seq = N.sequencia(e, x, treino), auto = x.tipo !== 'manual';
  const sub = [x.tipo === 'treino' ? 'marca sozinho ao concluir um treino' : x.tipo === 'estudo' ? `${N.minutosNoDia(e, dia)} de ${x.min} min` : null, seq > 1 ? `${seq} vezes seguidas` : null].filter(Boolean).join(' · ');
  return h('li', { className: ok ? 'feito' : '' },
    h('button', { className: 'marca', 'aria-pressed': String(ok), 'aria-label': auto ? `${x.nome}: abrir` : ok ? `Desmarcar ${x.nome}` : `Marcar ${x.nome}`, onclick: () => {
      if (auto) return ir(x.tipo);
      mudar(() => {
        const f = (e.feitos[dia] ??= {});
        if (f[x.id]) delete f[x.id]; else f[x.id] = 1;
        if (!Object.keys(f).length) delete e.feitos[dia];
      });
    } }, h('span', { className: 'bola' }, ok ? icone('ok') : auto ? icone('seta') : null), h('span', {}, x.nome, sub && h('small', {}, sub))),
    h('button', { className: 'leve', 'aria-label': `Editar ${x.nome}`, onclick: () => editarHabito(x) }, 'Editar'));
}
function editarHabito(x) {
  const nome = texto(x?.nome, { required: true, placeholder: 'Ex.: Lavar a louça' });
  const caixas = [1, 2, 3, 4, 5, 6, 0].map((d) => h('label', {}, h('input', { type: 'checkbox', value: d, checked: x ? x.dias.includes(d) : true }), h('span', { title: DIA[d] }, DIA1[d])));
  const min = numero(x?.min ?? 30), cMin = campo('Minutos no dia', min);
  const tipo = escolha([['manual', 'Eu marco'], ['treino', 'Sozinho, ao concluir um treino'], ['estudo', 'Sozinho, ao estudar o suficiente']], x?.tipo ?? 'manual', () => { cMin.hidden = tipo.value !== 'estudo'; });
  cMin.hidden = tipo.value !== 'estudo';
  janela(x ? 'Editar hábito' : 'Novo hábito', [campo('Nome', nome), h('fieldset', { className: 'dias' }, h('legend', {}, 'Dias'), caixas), campo('Como marca', tipo), cMin], {
    salvar: () => {
      const dias = caixas.map((c) => c.firstChild).filter((c) => c.checked).map((c) => Number(c.value)), m = lerNum(min.value);
      if (!nome.value.trim()) return 'Escreva o nome do hábito.';
      if (!dias.length) return 'Escolha pelo menos um dia.';
      if (tipo.value === 'estudo' && !(m >= 1 && m <= 1440)) return 'Informe os minutos, de 1 a 1440.';
      const v = { nome: nome.value.trim(), dias, tipo: tipo.value, min: tipo.value === 'estudo' ? Math.round(m) : x?.min ?? 30 };
      mudar(() => { if (x) Object.assign(x, v); else e.habitos.push(novoHabito(v)); });
    },
    // sai da rotina a partir de hoje; o que já foi marcado continua valendo
    excluir: x && (() => confirm(`Tirar “${x.nome}” da rotina? O histórico continua guardado.`) && mudar(() => { x.ate = N.hoje(); }, `${x.nome} saiu da rotina`)),
  });
}
const cartao = (cls, alvo, titulo, ...corpo) => h('button', { className: 'cartao ' + cls, onclick: () => ir(alvo) }, h('span', { className: 'titulo' }, icone(alvo), titulo, icone('seta')), corpo);
const barra = (pct, marca) => h('span', { className: 'barra' }, h('i', { css: { width: `${Math.min(100, pct * 100)}%` } }), marca != null && h('b', { css: { left: `${marca * 100}%` } }));
function cartaoTreino() {
  const s = treino.sessoes, ini = N.semana(N.hoje()), n = s.filter((x) => x.dia >= ini).length, ult = s.at(-1);
  if (!s.length && !treino.aberto) return cartao('c-treino', 'treino', 'Treino', h('span', { className: 'sub' }, 'Nenhum treino por aqui ainda. Traga os seus em Dados ou comece um agora.'));
  return cartao('c-treino', 'treino', 'Treino',
    h('span', { className: 'grande' }, `${n} de ${treino.metaSemana}`, h('small', {}, ' nesta semana')), barra(n / treino.metaSemana),
    h('span', { className: 'sub' }, treino.aberto ? 'Treino em andamento: toque para continuar.' : `Último: ${ult.nome || 'treino'}, ${quando(ult.dia)}`));
}
function cartaoFin() {
  if (erroFin) return cartao('c-fin', 'financas', 'Finanças', h('span', { className: 'sub' }, 'Não consegui ler os dados: ' + erroFin));
  if (!fin) return cartao('c-fin', 'financas', 'Finanças', h('span', { className: 'sub' }, 'Nenhuma conta por aqui ainda. Traga as suas em Dados ou cadastre a primeira.'));
  const mais = fin.contas.length - 3;
  return cartao('c-fin', 'financas', 'Finanças',
    h('span', { className: 'grande' }, reais(fin.falta), h('small', {}, ` a pagar em ${MES[Number(fin.mk.slice(5)) - 1]}`)), barra(fin.total ? fin.pagas / fin.total : 0),
    fin.contas.length ? h('span', { className: 'contas' }, fin.contas.slice(0, 3).map((c) => h('span', { className: c.vence < N.hoje() ? 'atrasada' : '' }, h('span', {}, c.nome), h('span', {}, `${c.vence < N.hoje() ? 'venceu' : 'vence'} ${quando(c.vence)} · ${reais(c.cents)}`))), mais > 0 && h('span', {}, `e mais ${mais}`))
      : h('span', { className: 'sub' }, `${fin.pagas} de ${fin.total} contas pagas. Nada vence nos próximos 7 dias.`));
}
const daSemana = (mat) => { const i = N.semana(N.hoje()); return C.sum(e.estudos.filter((x) => x.dia >= i && x.dia <= N.hoje() && (!mat || x.materia === mat)), (x) => x.min); };
const ativas = () => e.materias.filter((m) => !m.arquivada);
function cartaoEstudo() {
  const alvo = C.sum(ativas(), (m) => m.horas * 60), n = daSemana();
  return cartao('c-estudo', 'estudo', 'Estudo', ativas().length || n
    ? [h('span', { className: 'grande' }, horas(n), h('small', {}, alvo ? ` de ${horas(alvo)} nesta semana` : ' nesta semana')), alvo ? barra(n / alvo) : null,
      e.cronometro && h('span', { className: 'sub' }, 'Cronômetro ligado.')]
    : h('span', { className: 'sub' }, 'Cadastre o que você quer estudar neste ano.'));
}
const ESTADO = { concluida: 'Concluída', futura: 'Ainda não começou', encerrada: 'Prazo encerrado', ritmo: 'No ritmo', atras: 'Atrás do ritmo', 'sem-dados': 'Sem dados ainda' };
function cartaoMetas() {
  const l = e.metas.map((m) => ({ m, a: N.andamento(m, ctx()) })).filter((x) => ['ritmo', 'atras', 'sem-dados'].includes(x.a.estado)).sort((x, y) => (x.a.pct - x.a.tempo) - (y.a.pct - y.a.tempo)).slice(0, 3);
  return cartao('c-metas', 'metas', 'Metas', l.length ? l.map(({ m, a }) => h('span', { className: 'mini' }, h('span', {}, m.nome), h('span', { className: a.estado }, `${Math.floor(a.pct * 100)}%`), barra(a.pct, a.tempo)))
    : h('span', { className: 'sub' }, e.metas.length ? 'Nenhuma meta em andamento agora.' : 'Escreva sua primeira meta do ano.'));
}

// ---------- Estudo ----------
const nomeMat = (id) => e.materias.find((m) => m.id === id)?.nome ?? 'Sem matéria';
const relogio = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, '0')).join(':'); };
setInterval(() => { const r = $('relogio'); if (r && e.cronometro) r.textContent = relogio(Date.now() - e.cronometro.inicio); }, 1000);
function telaEstudo() {
  const mats = ativas(), cr = e.cronometro, ini = N.semana(N.hoje());
  const porDia = TODOS.map((i) => N.minutosNoDia(e, N.soma(ini, i))), topo = Math.max(60, ...porDia);
  const sel = mats.length ? escolha(mats.map((m) => [m.id, m.nome]), cr?.materia ?? e.estudos.at(-1)?.materia ?? mats[0].id) : null;
  if (sel && !sel.value) sel.value = mats[0].id;
  return [
    h('header', { className: 'cab' }, h('div', {}, h('h1', {}, 'Estudo'), h('p', {}, `${horas(daSemana())} nesta semana`))),
    !mats.length && !cr ? h('section', { className: 'caixa' }, h('p', { className: 'nada' }, 'Cadastre uma matéria, um curso ou um livro para começar a contar o tempo.'), h('button', { className: 'cheio', onclick: () => editarMateria() }, 'Nova matéria'))
      : h('section', { className: 'caixa crono' },
        cr ? [h('p', {}, nomeMat(cr.materia)), h('strong', { id: 'relogio' }, relogio(Date.now() - cr.inicio)),
          h('button', { className: 'cheio', onclick: parar }, 'Parar e registrar'),
          h('button', { className: 'leve centro', onclick: () => confirm('Descartar este tempo?') && mudar(() => { e.cronometro = null; }) }, 'Descartar')]
          : [campo('Matéria', sel), h('button', { className: 'cheio', onclick: () => mudar(() => { e.cronometro = { materia: sel.value, inicio: Date.now() }; }) }, 'Começar a estudar'),
            h('button', { className: 'leve centro', onclick: () => registrar({ materia: sel.value }) }, 'Registrar tempo já estudado')]),
    h('section', {}, h('h2', {}, 'Semana'), h('div', { className: 'grafico' }, porDia.map((m, i) => h('div', { 'aria-label': `${DIA[(i + 1) % 7]}: ${horas(m)}` }, h('small', {}, m ? horas(m) : ''), h('i', { css: { height: `${m / topo * 80}px` } }), h('span', {}, DIA1[(i + 1) % 7]))))),
    mats.length ? h('section', {}, h('div', { className: 'topo' }, h('h2', {}, 'Matérias'), h('button', { className: 'leve', onclick: () => editarMateria() }, icone('mais'), 'Matéria')),
      h('ul', { className: 'lista' }, mats.map((m) => { const n = daSemana(m.id); return h('li', {}, h('button', { className: 'inteira', onclick: () => editarMateria(m) }, h('span', { className: 'par' }, h('span', {}, m.nome), h('span', {}, m.horas ? `${horas(n)} de ${horas(m.horas * 60)}` : horas(n))), m.horas ? barra(n / (m.horas * 60)) : null)); }))) : null,
    e.estudos.length ? h('section', {}, h('h2', {}, 'Últimos registros'), h('ul', { className: 'lista' }, [...e.estudos].sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : b.criado - a.criado)).slice(0, 10).map((x) => h('li', {}, h('button', { className: 'inteira', onclick: () => registrar(x, true) }, h('span', { className: 'par' }, h('span', {}, nomeMat(x.materia), x.nota && h('small', {}, x.nota)), h('span', {}, `${horas(x.min)} · ${quando(x.dia)}`))))))) : null,
  ];
}
function parar() {
  const cr = e.cronometro, min = Math.max(1, Math.round((Date.now() - cr.inicio) / 60000));
  registrar({ materia: cr.materia, min, dia: C.dateKey(new Date(cr.inicio)) }, false, min > 240 ? 'O cronômetro ficou ligado por mais de 4 horas. Confira o tempo antes de salvar.' : null);
}
function registrar(x, existente, dica) {
  const mats = e.materias.filter((m) => !m.arquivada || m.id === x.materia);
  const mat = escolha(mats.map((m) => [m.id, m.nome]), x.materia), min = numero(x.min, { required: true, placeholder: '45' });
  const d = h('input', { type: 'date', value: x.dia ?? N.hoje(), max: N.hoje(), required: true }), nota = texto(x.nota, { maxLength: 140, placeholder: 'O que você estudou (opcional)' });
  janela(existente ? 'Editar registro' : 'Registrar estudo', [campo('Matéria', mat), campo('Minutos', min, dica), campo('Dia', d), campo('Anotação', nota)], {
    salvar: () => {
      const m = lerNum(min.value);
      if (!(m >= 1 && m <= 1440)) return 'Informe os minutos, de 1 a 1440.';
      if (!C.isDate(d.value) || d.value > N.hoje()) return 'Escolha um dia até hoje.';
      const v = { materia: mat.value, min: Math.round(m), dia: d.value, nota: nota.value.trim() };
      mudar(() => {
        if (existente) Object.assign(x, v);
        else { e.estudos.push({ id: N.novoId(), criado: Date.now(), ...v }); if (x.min) e.cronometro = null; }
      }, existente ? 'Registro atualizado' : `${horas(v.min)} registrados`);
    },
    excluir: existente && (() => confirm('Excluir este registro de estudo?') && mudar(() => { e.estudos = e.estudos.filter((y) => y !== x); }, 'Registro excluído')),
  });
}
function editarMateria(m) {
  const nome = texto(m?.nome, { required: true, placeholder: 'Ex.: Inglês' }), hs = numero(m?.horas || null, { placeholder: '3' });
  janela(m ? 'Editar matéria' : 'Nova matéria', [campo('Nome', nome), campo('Horas por semana', hs, 'Deixe em branco se não quiser um alvo semanal.')], {
    salvar: () => {
      const n = lerNum(hs.value) ?? 0;
      if (!nome.value.trim()) return 'Escreva o nome da matéria.';
      if (!(n >= 0 && n <= 100)) return 'Informe as horas por semana, de 0 a 100.';
      mudar(() => { if (m) Object.assign(m, { nome: nome.value.trim(), horas: n }); else e.materias.push({ id: N.novoId(), nome: nome.value.trim(), horas: n }); });
    },
    excluir: m && (() => {
      if (e.cronometro?.materia === m.id) { avisar('Pare o cronômetro desta matéria antes.'); return false; }
      return confirm(`Tirar “${m.nome}” da lista? O tempo já registrado continua contando.`) && mudar(() => { m.arquivada = true; });
    }),
  });
}

// ---------- Metas ----------
const ctx = () => ({ e, treino, fin });
const soNum = (m, v) => (v == null ? '—' : m.fonte === 'reserva' ? reais(Math.round(v * 100)) : num(v));
const valorTxt = (m, v) => { const u = m.fonte === 'manual' ? m.unidade : m.fonte === 'reserva' ? '' : N.FONTES[m.fonte].unidade; return soNum(m, v) + (u && v != null ? ' ' + u : ''); };
function telaMetas() {
  const l = e.metas.map((m) => ({ m, a: N.andamento(m, ctx()) }));
  const grupos = [['Em andamento', ['ritmo', 'atras', 'sem-dados']], ['Começam depois', ['futura']], ['Concluídas', ['concluida']], ['Prazo encerrado', ['encerrada']]];
  return [
    h('header', { className: 'cab' }, h('div', {}, h('h1', {}, 'Metas'), h('p', {}, 'O risco na barra mostra onde você deveria estar hoje.')), h('button', { className: 'leve', onclick: () => editarMeta() }, icone('mais'), 'Meta')),
    !l.length ? h('section', { className: 'caixa' }, h('p', { className: 'nada' }, 'Uma meta pode se atualizar sozinha com seus treinos, horas de estudo, hábitos, peso ou reserva. Ou você mesmo atualiza o número.'), h('button', { className: 'cheio', onclick: () => editarMeta() }, 'Nova meta')) : null,
    ...grupos.map(([nome, est]) => { const g = l.filter((x) => est.includes(x.a.estado)); return g.length ? h('section', {}, h('h2', {}, nome), g.map(cartaoMeta)) : null; }),
  ];
}
function cartaoMeta({ m, a }) {
  const ref = m.fonte === 'rotina' ? e.habitos.find((x) => x.id === m.ref)?.nome : m.fonte === 'estudo' && m.ref ? nomeMat(m.ref) : null;
  return h('article', { className: 'caixa meta' },
    h('div', { className: 'topo' }, h('h3', {}, m.nome), h('span', { className: 'estado ' + a.estado }, ESTADO[a.estado])),
    h('p', { className: 'grande' }, (m.base ?? 0) > m.alvo ? [valorTxt(m, a.valor), h('small', {}, ` · alvo: ${valorTxt(m, m.alvo)}`)] : [soNum(m, a.valor), h('small', {}, ` de ${valorTxt(m, m.alvo)}`)]),
    barra(a.pct, a.estado === 'futura' || a.estado === 'concluida' ? null : a.tempo),
    h('p', { className: 'sub' }, [a.estado === 'atras' && `Para estar no ritmo hoje: ${valorTxt(m, m.fonte === 'peso' || m.fonte === 'reserva' || m.fonte === 'manual' || m.fonte === 'estudo' ? a.esperado : Math.ceil(a.esperado))}`, a.estado === 'futura' && `Começa ${quando(m.inicio)}`, `até ${curta(m.fim)}/${m.fim.slice(0, 4)}`, ref].filter(Boolean).join(' · ')),
    h('div', { className: 'acoes' }, h('button', { className: 'leve', onclick: () => editarMeta(m) }, 'Editar'), m.fonte === 'manual' && h('button', { className: 'borda', onclick: () => {
      const v = numero(a.valor, { required: true });
      janela(m.nome, campo(`Valor atual${m.unidade ? ` (${m.unidade})` : ''}`, v), { salvar: () => { const n = lerNum(v.value); if (n == null || Number.isNaN(n)) return 'Informe um número.'; mudar(() => { m.valor = n; }, 'Meta atualizada'); } });
    } }, 'Atualizar número')));
}
function editarMeta(m) {
  const hj = N.hoje(), ano = Number(hj.slice(0, 4)), prox = hj.slice(5, 7) === '12' ? ano + 1 : ano; // em dezembro, planeja o ano que vem
  const nome = texto(m?.nome, { required: true, placeholder: 'Ex.: Treinar 180 vezes' });
  const alvo = numero(m?.alvo, { required: true }), base = numero(m?.base ?? null, { placeholder: '0' }), un = texto(m?.unidade, { maxLength: 15, placeholder: 'livros, km, páginas…' });
  const ini = h('input', { type: 'date', required: true, value: m?.inicio ?? (prox > ano ? `${prox}-01-01` : hj) }), fim = h('input', { type: 'date', required: true, value: m?.fim ?? `${prox}-12-31` });
  const ref = h('select', {}), cRef = campo('Qual', ref), cUn = campo('Unidade', un), cBase = campo('Ponto de partida', base, 'De onde você começa. Serve também para metas de diminuir, como o peso.');
  const fonte = escolha(Object.entries(N.FONTES).map(([k, f]) => [k, f.nome]), m?.fonte ?? 'manual', ajustar);
  function ajustar() {
    const f = fonte.value;
    cUn.hidden = f !== 'manual';
    cBase.hidden = f !== 'manual' && f !== 'peso';
    cRef.hidden = f !== 'rotina' && f !== 'estudo';
    ref.replaceChildren(...(f === 'rotina' ? e.habitos.filter((x) => !x.ate || x.id === m?.ref).map((x) => new Option(x.nome, x.id)) : [new Option('Todas as matérias', ''), ...e.materias.filter((x) => !x.arquivada || x.id === m?.ref).map((x) => new Option(x.nome, x.id))]));
    if (m?.fonte === f && m.ref) ref.value = m.ref;
    if (f === 'peso' && !base.value && treino.pesos.length) base.value = num(treino.pesos.at(-1).kg);
  }
  ajustar();
  janela(m ? 'Editar meta' : 'Nova meta', [campo('Nome', nome), campo('Como acompanha', fonte), cRef, campo('Quero chegar em', alvo), cBase, cUn, h('div', { className: 'dois' }, campo('Começa', ini), campo('Termina', fim))], {
    salvar: () => {
      const a = lerNum(alvo.value), b = cBase.hidden ? 0 : lerNum(base.value) ?? 0, f = fonte.value;
      if (!nome.value.trim()) return 'Escreva o nome da meta.';
      if (a == null || Number.isNaN(a)) return 'Informe o número que você quer alcançar.';
      if (Number.isNaN(b)) return 'O ponto de partida precisa ser um número.';
      if (f === 'peso' && !b) return 'Informe seu peso atual como ponto de partida.';
      if (a === b) return 'O alvo precisa ser diferente do ponto de partida.';
      if (f === 'rotina' && !ref.value) return 'Cadastre um hábito na tela Hoje antes de usar esta opção.';
      if (!C.isDate(ini.value) || !C.isDate(fim.value) || fim.value <= ini.value) return 'A data final precisa ser depois da inicial.';
      const v = { nome: nome.value.trim(), fonte: f, ref: cRef.hidden ? null : ref.value || null, alvo: a, base: b, unidade: f === 'manual' ? un.value.trim() : '', inicio: ini.value, fim: fim.value };
      mudar(() => { if (m) Object.assign(m, v); else e.metas.push({ id: N.novoId(), valor: b, ...v }); });
    },
    excluir: m && (() => confirm(`Excluir a meta “${m.nome}”?`) && mudar(() => { e.metas = e.metas.filter((x) => x !== m); }, 'Meta excluída')),
  });
}

// ---------- Dados ----------
function telaDados() {
  const arq = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { const f = arq.files[0]; arq.value = ''; if (f) importarArquivo(f); } });
  return [
    h('header', { className: 'cab' }, h('div', {}, h('h1', {}, 'Dados'), h('p', {}, 'Tudo fica neste aparelho.')), h('button', { className: 'leve', onclick: () => ir('hoje') }, 'Voltar')),
    h('section', { className: 'caixa' }, h('h2', {}, 'Trazer dos seus apps'),
      h('p', {}, 'Copia para cá os dados do Treino & Evolução e do Contas do Mês que estão neste aparelho. Os dois apps são só lidos e continuam como estão.'),
      h('button', { className: 'cheio', onclick: trazer }, 'Procurar meus dados')),
    h('section', { className: 'caixa' }, h('h2', {}, 'Backup'),
      h('p', {}, 'Um arquivo só, com rotina, estudos, metas, treinos e finanças. Ele não tem senha: guarde em lugar seguro.'),
      h('button', { className: 'borda', onclick: exportar }, 'Baixar backup'),
      h('button', { className: 'borda', onclick: () => arq.click() }, 'Importar arquivo'), arq,
      h('small', {}, 'Também aceita os backups do Treino & Evolução (sem senha) e do Contas do Mês.')),
  ];
}
const resumoArq = (x) => [
  x.treino && `${plural(N.resumoTreino(x.treino).sessoes.length, 'treino', 'treinos')} e ${plural(N.linhas(x.treino, 'weigh_ins').length, 'pesagem', 'pesagens')}`,
  x.fin && `${plural(C.alive(x.fin.bills).length, 'conta', 'contas')} em ${plural(Object.keys(x.fin.months).length, 'mês', 'meses')}`,
  x.norte && `${plural(x.norte.habitos.length, 'hábito', 'hábitos')}, ${plural(x.norte.estudos.length, 'registro de estudo', 'registros de estudo')} e ${plural(x.norte.metas.length, 'meta', 'metas')}`,
].filter(Boolean);
async function trazer() {
  const o = await N.originais();
  if (!o.fin && !o.treino) return void janela('Não encontrei dados', [h('p', {}, o.erros.length ? `Houve um problema ao ler: ${o.erros.join('; ')}.` : 'Não há dados dos dois apps neste navegador. No iPhone, cada app instalado guarda os dados separados.'), h('p', {}, 'Nesse caso, exporte o backup em cada app e use Importar arquivo, aqui embaixo.')]);
  aplicar('Trazer para o Norte', o, o.erros);
}
async function importarArquivo(f) {
  try { aplicar('Importar arquivo', N.lerArquivo(JSON.parse(await f.text())), []); } catch (err) { avisar(`Não importei: ${err instanceof SyntaxError ? 'o arquivo não é um backup' : err.message}. Nada foi alterado.`); }
}
async function aplicar(titulo, x, erros) {
  const troca = [x.treino && N.linhas(await N.lerTreino(), 'sessions').length && 'treinos', x.fin && localStorage.getItem(N.FIN) && C.alive(JSON.parse(localStorage.getItem(N.FIN)).bills || []).length && 'finanças', x.norte && (e.habitos.length || e.metas.length || e.estudos.length) && 'rotina, estudos e metas'].filter(Boolean);
  janela(titulo, [h('ul', { className: 'pontos' }, resumoArq(x).map((t) => h('li', {}, t))),
    troca.length ? h('p', { className: 'faixa' }, `Substitui o que já está no Norte em: ${troca.join('; ')}. Baixe um backup antes se quiser guardar.`) : null,
    erros.length ? h('p', { className: 'faixa' }, `Não consegui ler uma parte: ${erros.join('; ')}.`) : null], {
    rotulo: 'Copiar para o Norte',
    salvar: () => {
      (async () => {
        try {
          if (x.treino) await N.gravarTreino(x.treino);
          if (x.fin) N.gravarFin(x.fin);
          if (x.norte) { N.gravar(x.norte); e = N.carregar(); }
          $('modulos').replaceChildren(); // os módulos abrem de novo já com os dados trazidos
          navigator.storage?.persist?.();
          await atualizar();
          avisar('Dados copiados para o Norte.');
        } catch (err) { avisar('Não consegui copiar tudo: ' + err.message); }
      })();
    },
  });
}
async function exportar() {
  try {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await N.backup(e))], { type: 'application/json' }));
    h('a', { href: url, download: `norte-backup-${N.hoje()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) { avisar('Não consegui gerar o backup: ' + err.message); }
}

// ---------- início ----------
window.addEventListener('hashchange', abrirArea);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !(area in MODULOS)) atualizar(); });
window.addEventListener('storage', (ev) => { if (ev.key === N.CHAVE) { e = N.carregar(); desenhar(); } }); // outra aba do Norte
abrirArea();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const antes = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (antes) avisar('Há uma versão nova. Feche e abra o app para usar.'); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage('completar')).catch(() => {});
}
