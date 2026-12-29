'use strict';
// Telas do Norte: Hoje, Estudo, Metas e Dados. Treino e Finanças abrem as cópias dos apps em quadros próprios.
const N = window.Norte, C = window.ContasCore;
const { h, filhos, icone, rola, janela, fechar, confirmar, avisar, calmo } = window.UI;
const $ = (id) => document.getElementById(id);
const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIA1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const TODOS = [0, 1, 2, 3, 4, 5, 6];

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
let dia = N.hoje(), diaAberto = N.hoje(), area = null, ajustando = false;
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
// ---------- paisagem ----------
const cena = window.NorteCena.criar($('cena'));
const horaTeste = Number(new URLSearchParams(location.search).get('hora') || NaN); // ?hora=19 mostra outra hora
const FIXA = 'norte-paisagem-parada';
const CAMERA = { hoje: { x: 0, y: 0, z: 1.22, D: .46 }, estudo: { x: .5, y: -.02, z: 1.75, D: .30 }, metas: { x: .1, y: .30, z: 1.75, D: .20 }, dados: { x: -.4, y: .5, z: 1.05, D: .2 } };
let cores = {};
function aplicarHora() {
  const d = new Date(), hr = Number.isNaN(horaTeste) ? d.getHours() + d.getMinutes() / 60 : horaTeste;
  const p = window.NorteCena.paleta(hr), css = window.NorteCena.css;
  cores = { '--chao': css(p.chao), '--painel': css(p.painel), '--luz': css(p.luz), '--ceu1': css(p.zenite), '--ceu2': css(p.horizonte) };
  cena?.hora(hr);
  pintar(document.documentElement);
  for (const q of $('modulos').children) if (q.contentDocument?.documentElement) pintar(q.contentDocument.documentElement);
  document.querySelector('meta[name="theme-color"]').content = area in MODULOS ? cores['--chao'] : cores['--ceu1'];
}
const pintar = (raiz) => { for (const [k, v] of Object.entries(cores)) raiz.style.setProperty(k, v); };
let rolagem = 0;
window.addEventListener('scroll', () => { rolagem ||= requestAnimationFrame(() => {
  rolagem = 0;
  const y = Math.max(0, scrollY), alt = $('cena').offsetHeight;
  if (!calmo.matches) $('paisagem').style.transform = `translate3d(0, ${-y * .5}px, 0)`;
  cena?.pausar(area in MODULOS || y > alt * 1.3);
}); }, { passive: true });

// ---------- navegação ----------
const AREAS = [['hoje', 'Hoje', 'sun-horizon'], ['treino', 'Treino', 'barbell'], ['financas', 'Finanças', 'wallet'], ['estudo', 'Estudo', 'book-open'], ['metas', 'Metas', 'mountains']];
const MODULOS = { treino: 'treino/index.html', financas: 'financas/index.html' };
const ir = (a) => { location.hash = a; };
$('menu').append(h('i', { className: 'guia' }), ...AREAS.map(([id, nome, ic]) => h('button', { onclick: () => ir(id), 'data-area': id }, h('span', { className: 'par-ic' }, icone(ic), icone(ic + '-fill', 'cheia')), h('span', {}, nome))));
function modulo(id) {
  let q = $('modulos').querySelector(`[data-area="${id}"]`);
  if (!q) {
    q = h('iframe', { title: AREAS.find((a) => a[0] === id)[1], allow: 'screen-wake-lock; autoplay', className: 'abrindo' });
    q.addEventListener('load', () => { pintar(q.contentDocument.documentElement); requestAnimationFrame(() => q.classList.remove('abrindo')); });
    q.src = MODULOS[id];
    q.dataset.area = id;
    $('modulos').append(q);
  }
  return q;
}
let entrada;
function abrirArea() {
  const alvo = location.hash.slice(1), antes = area;
  area = AREAS.some((a) => a[0] === alvo) || alvo === 'dados' ? alvo : 'hoje';
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  const mod = area in MODULOS;
  if (mod) modulo(area);
  for (const q of $('modulos').children) q.hidden = q.dataset.area !== area;
  $('modulos').hidden = !mod;
  $('tela').hidden = mod;
  $('paisagem').hidden = mod;
  const i = AREAS.findIndex((a) => a[0] === area);
  $('menu').style.setProperty('--i', Math.max(0, i));
  $('menu').classList.toggle('sem-guia', i < 0);
  for (const b of $('menu').querySelectorAll('button')) {
    if (b.dataset.area === area) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  ajustando = false;
  aplicarHora();
  cena?.pausar(mod);
  if (mod) return;
  if (area !== antes) {
    window.scrollTo(0, 0);
    cena?.camera(CAMERA[area]);
    $('tela').replaceChildren(); // tela nova entra em sequência; dentro da mesma tela, só o que mudou se move
    $('tela').classList.add('entrando');
    clearTimeout(entrada);
    entrada = setTimeout(() => $('tela').classList.remove('entrando'), 1100);
  }
  desenhar(); atualizar();
}
function desenhar() {
  if (area in MODULOS) return;
  const aviso = N.aviso();
  $('tela').className = $('tela').className.replace(/tela-\w+/g, '').trim() + ' tela-' + area;
  filhos($('tela'), [aviso && h('p', { className: 'faixa' }, aviso), ...{ hoje: telaHoje, estudo: telaEstudo, metas: telaMetas, dados: telaDados }[area]()].flat(Infinity).filter(Boolean));
}
const campo = (rotulo, el, dica) => h('label', { className: 'campo' }, h('span', {}, rotulo), el, dica && h('small', {}, dica));
const texto = (value, extra = {}) => h('input', { value: value ?? '', maxLength: 60, autocomplete: 'off', ...extra });
const numero = (value, extra = {}) => texto(value == null ? '' : String(value).replace('.', ','), { inputMode: 'decimal', ...extra });
const escolha = (ops, valor, onchange) => { const s = h('select', { onchange }, ops.map(([v, t]) => new Option(t, v))); s.value = valor; return s; };

// ---------- Hoje ----------
const SUGESTOES = [
  { nome: 'Lavar a louça', dias: TODOS, icone: 'fork-knife' }, { nome: 'Arrumar a cama', dias: TODOS, icone: 'bed' }, { nome: 'Limpar a casa', dias: [6], icone: 'broom' },
  { nome: 'Lavar roupa', dias: [6], icone: 'washing-machine' }, { nome: 'Levar o lixo', dias: [1, 3, 5], icone: 'trash' },
  { nome: 'Treinar', dias: [1, 2, 4, 5], tipo: 'treino', icone: 'barbell' }, { nome: 'Estudar', dias: [1, 2, 3, 4, 5], tipo: 'estudo', min: 30, icone: 'book-open' },
];
// ícone sugerido pelo nome, enquanto a pessoa não escolhe um
const PISTAS = [[/lou[çc]a|cozinh|jantar|almo[çc]o|comer/i, 'fork-knife'], [/cama|dormir|sono/i, 'bed'], [/roupa/i, 'washing-machine'], [/lixo/i, 'trash'], [/limp|casa|varrer|faxina|arrum/i, 'broom'], [/trein|academia|muscula/i, 'barbell'], [/estud|ler|leitura|livro|curso|ingl[êe]s/i, 'book-open'], [/[áa]gua/i, 'drop'], [/corr/i, 'person-simple-run'], [/caminh|andar/i, 'person-simple-walk'], [/rem[ée]dio|vitamina/i, 'pill'], [/planta|regar/i, 'plant'], [/cachorr|pet|gato/i, 'dog'], [/mercado|compras/i, 'shopping-cart'], [/rezar|orar|ora[çc]|b[íi]blia|igreja/i, 'hands-praying'], [/medita/i, 'brain'], [/dente/i, 'tooth'], [/banho/i, 'shower'], [/banheiro/i, 'bathtub'], [/caf[ée]/i, 'coffee'], [/celular|tela/i, 'device-mobile-slash'], [/carro/i, 'car'], [/m[úu]sica|viol[ãa]o/i, 'music-note'], [/fruta|salada|dieta/i, 'carrot']];
const ESCOLHAS = 'star fork-knife cooking-pot bed broom house-line washing-machine t-shirt trash bathtub barbell person-simple-run person-simple-walk heart drop carrot coffee pill shower tooth moon-stars sun book-open brain hands-praying music-note plant dog shopping-cart car device-mobile-slash'.split(' ');
const iconeDe = (x) => (ESCOLHAS.includes(x.icone) ? x.icone : PISTAS.find(([r]) => r.test(x.nome))?.[1] ?? 'star');
const ALGARISMOS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
const saudacao = () => { const x = new Date().getHours(); return x < 5 ? 'Boa madrugada' : x < 12 ? 'Bom dia' : x < 18 ? 'Boa tarde' : 'Boa noite'; };
let antesPct = null;
function telaHoje() {
  const lista = N.doDia(e, dia, treino), ok = lista.filter((x) => x.ok).length, hj = N.hoje(), resta = lista.length - ok;
  const pct = lista.length ? ok / lista.length : 0;
  cena?.progresso(pct, ok, lista.length);
  const d = N.data(dia), ini = N.semana(dia), temRotina = e.habitos.some((x) => !x.ate);
  const faltam = SUGESTOES.filter((s) => !e.habitos.some((x) => !x.ate && x.nome === s.nome));
  const frase = !temRotina ? 'Monte sua rotina' : !lista.length ? 'Dia livre' : !resta ? 'Dia completo' : dia !== hj ? `${ok} de ${lista.length} feitos` : ok ? [resta === 1 ? 'Falta ' : 'Faltam ', rola(resta)] : saudacao();
  const sob = !temRotina ? 'Toque no que você quer fazer todo dia ou toda semana.' : !lista.length ? 'Nenhum hábito marcado para este dia.' : !resta ? `${lista.length === 1 ? 'O hábito do dia está feito' : `Os ${lista.length < 10 ? ALGARISMOS[lista.length] : lista.length} hábitos estão feitos`}.`
    : dia !== hj ? 'Toque para corrigir o que faltou marcar.' : ok ? `${ok} de ${lista.length} ${ok === 1 ? 'feito' : 'feitos'} hoje.` : `${plural(lista.length, 'hábito', 'hábitos')} para hoje. Cada um acende uma luz no lago.`;
  if (antesPct?.dia === dia && antesPct.pct < 1 && pct === 1) navigator.vibrate?.([12, 60, 12, 60, 28]);
  antesPct = { dia, pct };
  return [
    h('header', { className: 'capa', k: 'capa' },
      h('div', { className: 'capa-topo' },
        h('p', {}, `${DIA[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]}`),
        h('button', { className: 'redondo vidro', 'aria-label': 'Dados e ajustes', onclick: () => ir('dados') }, icone('sliders-horizontal'))),
      h('div', { className: 'capa-base' }, h('h1', {}, frase), h('p', {}, sob))),
    h('div', { className: 'semana', k: 'semana' },
      h('button', { className: 'passo', 'aria-label': 'Semana anterior', onclick: () => { dia = N.soma(ini, -1); desenhar(); } }, icone('caret-left')),
      TODOS.map((i) => {
        const x = N.soma(ini, i), l = N.doDia(e, x, treino), f = l.filter((y) => y.ok).length;
        return h('button', { disabled: x > hj, className: 'dia' + (l.length && f === l.length ? ' completo' : ''), 'aria-current': x === dia ? 'date' : null, 'aria-label': `${DIA[N.data(x).getDay()]} ${curta(x)}: ${f} de ${l.length}`, onclick: () => { dia = x; desenhar(); } },
          h('span', {}, DIA1[N.data(x).getDay()]), h('i', {}, h('u', { css: { '--p': l.length ? f / l.length : 0 } })), h('b', {}, String(Number(x.slice(8)))));
      }),
      h('button', { className: 'passo', 'aria-label': 'Próxima semana', disabled: N.soma(ini, 7) > hj, onclick: () => { const p = N.soma(ini, 7); dia = N.soma(p, 6) > hj ? hj : p; desenhar(); } }, icone('caret-right'))),
    h('section', { k: 'rotina', className: 'rotina' },
      h('div', { className: 'topo' }, h('h2', {}, 'Rotina'), h('div', { className: 'par-bt' },
        temRotina && lista.length ? h('button', { k: 'aj', className: 'leve', 'aria-pressed': String(ajustando), onclick: () => { ajustando = !ajustando; desenhar(); } }, ajustando ? 'Pronto' : 'Editar') : null,
        h('button', { k: 'novo', className: 'redondo', 'aria-label': 'Novo hábito', onclick: () => editarHabito() }, icone('plus')))),
      lista.length ? h('div', { className: 'pecas' + (ajustando ? ' ajustando' : '') }, lista.map(pecaHabito)) : null,
      dia === hj && faltam.length && e.habitos.filter((x) => !x.ate).length < 4 ? h('div', { className: 'sugestoes' }, faltam.map((s) => h('button', { k: s.nome, onclick: () => mudar(() => e.habitos.push(novoHabito(s)), `${s.nome}: ${quais(s.dias)}`) }, icone(s.icone), s.nome))) : null),
    dia === hj ? h('section', { k: 'areas', className: 'mosaico' }, cartaoTreino(), cartaoEstudo(), cartaoFin(), cartaoMetas()) : h('button', { k: 'volta', className: 'borda', onclick: () => { dia = hj; desenhar(); } }, 'Voltar para hoje'),
  ];
}
const novoHabito = (s) => ({ id: N.novoId(), nome: s.nome, dias: s.dias, tipo: s.tipo ?? 'manual', min: s.min ?? 30, icone: s.icone, desde: N.semana(N.hoje()) });
function pecaHabito({ h: x, ok }) {
  const seq = N.sequencia(e, x, treino), auto = x.tipo !== 'manual';
  const sub = x.tipo === 'estudo' && !ok ? `${N.minutosNoDia(e, dia)} de ${x.min} min` : seq > 1 ? `${seq} seguidas` : x.tipo === 'treino' && !ok ? 'Marca ao treinar' : '';
  let segura;
  const parar = () => clearTimeout(segura);
  return h('button', { k: x.id, className: 'peca' + (ok ? ' feita' : ''), 'aria-pressed': auto || ajustando ? null : String(ok), 'aria-label': ajustando ? `Editar ${x.nome}` : auto ? `${x.nome}: ${ok ? 'feito' : 'abrir'}` : `${x.nome}: ${ok ? 'feito' : 'a fazer'}`,
    onpointerdown: () => { parar(); segura = setTimeout(() => { segura = 'foi'; navigator.vibrate?.(15); editarHabito(x); }, 550); },
    onpointerup: () => { if (segura !== 'foi') parar(); }, onpointerleave: () => { if (segura !== 'foi') parar(); }, onpointercancel: parar, oncontextmenu: (ev) => ev.preventDefault(),
    onclick: (ev) => {
      if (segura === 'foi') { segura = null; return; }
      if (ajustando) return editarHabito(x);
      if (auto) return ir(x.tipo);
      const p = ev.currentTarget, r = p.getBoundingClientRect(), cx = ev.clientX || r.left + r.width / 2, cy = ev.clientY || r.top + r.height / 2;
      p.style.setProperty('--x', `${cx - r.left}px`); p.style.setProperty('--y', `${cy - r.top}px`); // a cor nasce onde o dedo tocou
      if (!ok) { navigator.vibrate?.(9); cena?.onda(cx); }
      mudar(() => {
        const f = (e.feitos[dia] ??= {});
        if (f[x.id]) delete f[x.id]; else f[x.id] = 1;
        if (!Object.keys(f).length) delete e.feitos[dia];
      });
    } },
  h('span', { className: 'peca-topo' }, icone(iconeDe(x)), h('span', { className: 'sinal' }, ajustando ? icone('pencil-simple') : auto && !ok ? icone('arrow-up-right') : h('svg:svg', { viewBox: '0 0 24 24', class: 'traco' }, h('svg:path', { d: 'M5 12.8l4.4 4.4L19 7.4', pathLength: 1 })))),
  h('span', { className: 'peca-nome' }, x.nome, sub ? h('small', {}, sub) : null));
}
function editarHabito(x) {
  const nome = texto(x?.nome, { required: true, placeholder: 'Ex.: Lavar a louça' });
  const caixas = [1, 2, 3, 4, 5, 6, 0].map((d) => h('label', {}, h('input', { type: 'checkbox', value: d, checked: x ? x.dias.includes(d) : true }), h('span', { title: DIA[d] }, DIA1[d])));
  const atual = x && ESCOLHAS.includes(x.icone) ? x.icone : null;
  const desenhos = h('fieldset', { className: 'desenhos' }, h('legend', {}, 'Ícone'), h('div', {}, ESCOLHAS.map((n) => h('label', {}, h('input', { type: 'radio', name: 'ic', value: n, checked: n === atual, 'aria-label': n }), h('span', {}, icone(n))))));
  const min = numero(x?.min ?? 30), cMin = campo('Minutos no dia', min);
  const tipo = escolha([['manual', 'Eu marco'], ['treino', 'Sozinho, ao concluir um treino'], ['estudo', 'Sozinho, ao estudar o suficiente']], x?.tipo ?? 'manual', () => { cMin.hidden = tipo.value !== 'estudo'; });
  cMin.hidden = tipo.value !== 'estudo';
  janela(x ? 'Editar hábito' : 'Novo hábito', [campo('Nome', nome), h('fieldset', { className: 'dias' }, h('legend', {}, 'Dias'), caixas), desenhos, campo('Como marca', tipo), cMin], {
    salvar: () => {
      const dias = caixas.map((c) => c.firstChild).filter((c) => c.checked).map((c) => Number(c.value)), m = lerNum(min.value);
      if (!nome.value.trim()) return 'Escreva o nome do hábito.';
      if (!dias.length) return 'Escolha pelo menos um dia.';
      if (tipo.value === 'estudo' && !(m >= 1 && m <= 1440)) return 'Informe os minutos, de 1 a 1440.';
      const v = { nome: nome.value.trim(), dias, tipo: tipo.value, min: tipo.value === 'estudo' ? Math.round(m) : x?.min ?? 30, icone: desenhos.querySelector(':checked')?.value ?? iconeDe({ nome: nome.value }) };
      mudar(() => { if (x) Object.assign(x, v); else e.habitos.push(novoHabito(v)); });
    },
    // sai da rotina a partir de hoje; o que já foi marcado continua valendo
    rotuloExcluir: 'Tirar da rotina',
    excluir: x && (async () => (await confirmar(`Tirar “${x.nome}” da rotina?`, 'O que já foi marcado continua guardado.', 'Tirar')) && mudar(() => { x.ate = N.hoje(); }, `${x.nome} saiu da rotina`)),
  });
}
const cartao = (cls, alvo, titulo, ...corpo) => h('button', { k: cls, className: 'cartao ' + cls, onclick: () => ir(alvo) }, h('span', { className: 'titulo' }, titulo, icone('arrow-up-right')), corpo);
const barra = (pct) => h('span', { className: 'barra' }, h('i', { css: { '--p': Math.min(1, pct) } }));
const sub = (...t) => h('span', { className: 'sub' }, t);
function cartaoTreino() {
  const s = treino.sessoes, ini = N.semana(N.hoje()), n = s.filter((x) => x.dia >= ini).length, ult = s.at(-1), alvo = treino.metaSemana;
  if (!s.length && !treino.aberto) return cartao('c-treino', 'treino', 'Treino', sub('Comece um treino ou traga os seus em Ajustes.'));
  return cartao('c-treino', 'treino', 'Treino',
    h('span', { className: 'grande' }, rola(n), h('small', {}, ` de ${alvo}`)),
    h('span', { className: 'anilhas', css: { '--n': Math.max(alvo, n) } }, Array.from({ length: Math.min(7, Math.max(alvo, n)) }, (_, i) => h('i', { className: i < n ? 'on' : '' }))),
    sub(treino.aberto ? 'Em andamento' : `${ult.nome || 'Treino'}, ${quando(ult.dia)}`));
}
function cartaoFin() {
  if (erroFin) return cartao('c-fin', 'financas', 'Finanças', sub('Não consegui ler os dados: ' + erroFin));
  if (!fin) return cartao('c-fin', 'financas', 'Finanças', sub('Cadastre a primeira conta ou traga as suas em Ajustes.'));
  const mais = fin.contas.length - 3, hj = N.hoje();
  return cartao('c-fin', 'financas', `A pagar em ${MES[Number(fin.mk.slice(5)) - 1]}`,
    h('span', { className: 'grande' }, rola(reais(fin.falta).replace(/\s/g, ' '))),
    h('span', { className: 'linha-barra' }, barra(fin.total ? fin.pagas / fin.total : 0), h('small', {}, `${fin.pagas} de ${fin.total} pagas`)),
    fin.contas.length ? h('span', { className: 'contas' }, fin.contas.slice(0, 3).map((c) => h('span', { k: c.nome + c.vence, className: c.vence < hj ? 'atrasada' : '' }, h('b', {}, String(Number(c.vence.slice(8)))), h('span', {}, c.nome, h('small', {}, `${c.vence < hj ? 'venceu' : 'vence'} ${quando(c.vence)}`)), h('span', {}, reais(c.cents)))), mais > 0 ? h('small', { k: 'mais' }, `e mais ${mais} nos próximos dias`) : null)
      : sub('Nada vence nos próximos 7 dias.'));
}
const daSemana = (mat) => { const i = N.semana(N.hoje()); return C.sum(e.estudos.filter((x) => x.dia >= i && x.dia <= N.hoje() && (!mat || x.materia === mat)), (x) => x.min); };
const ativas = () => e.materias.filter((m) => !m.arquivada);
function cartaoEstudo() {
  const alvo = C.sum(ativas(), (m) => m.horas * 60), n = daSemana();
  return cartao('c-estudo', 'estudo', 'Estudo', ativas().length || n
    ? [h('span', { className: 'grande' }, rola(horas(n))), alvo ? barra(n / alvo) : null,
      sub(e.cronometro ? 'Cronômetro ligado' : N.minutosNoDia(e, N.hoje()) ? `${horas(N.minutosNoDia(e, N.hoje()))} hoje` : alvo ? `de ${horas(alvo)} na semana` : 'nesta semana')]
    : sub('Cadastre o que você quer estudar neste ano.'));
}
const ESTADO = { concluida: 'Concluída', futura: 'Ainda não começou', encerrada: 'Prazo encerrado', ritmo: 'No ritmo', atras: 'Atrás do ritmo', 'sem-dados': 'Sem dados ainda' };
function cartaoMetas() {
  const l = e.metas.map((m) => ({ m, a: N.andamento(m, ctx()) })).filter((x) => ['ritmo', 'atras', 'sem-dados'].includes(x.a.estado)).sort((x, y) => (x.a.pct - x.a.tempo) - (y.a.pct - y.a.tempo)).slice(0, 2);
  return cartao('c-metas', 'metas', 'Metas', l.length ? l.map(({ m, a }) => h('span', { k: m.id, className: 'mini' }, h('span', {}, h('span', {}, m.nome), h('b', {}, rola(Math.floor(a.pct * 100)), '%')), subida(m, a)))
    : sub(e.metas.length ? 'Nenhuma meta em andamento agora.' : 'Escreva sua primeira meta do ano.'));
}
// A meta como uma subida: o cume é o alvo, o ponto é você, a bandeira é onde você deveria estar hoje.
const perfis = new Map(), CUME = .88; // o cume fica a 88% da largura; depois dele a montanha desce
function perfil(id) {
  if (perfis.has(id)) return perfis.get(id);
  let s = [...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
  const al = () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return s / 2 ** 32; };
  const ruido = (n) => { const v = Array.from({ length: n + 1 }, al); return (t) => { const i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i; return v[i] + (v[i + 1] - v[i]) * f; }; };
  const r1 = ruido(5), r2 = ruido(13), r3 = ruido(38);
  const alt = (t) => { const x = Math.min(1, t), solto = Math.sin(Math.min(1, x * 1.02) * Math.PI) ** .7; return t > 1 ? Math.max(.05, 1 - (t - 1) * 5.2 + (r3((t - 1) * 6) - .5) * .12) : Math.max(.05, .07 + .93 * x ** 1.5 + solto * ((r1(x) - .42) * .46 + (r2(x) - .5) * .22 + (r3(x) - .5) * .09)); };
  const pts = Array.from({ length: 113 }, (_, i) => [i / 112 * 300, 100 - alt(i / 112 / CUME) * 92]);
  const linha = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
  const r = { alt: (t) => alt(t) * 92, linha, area: linha + 'V100H0Z' };
  perfis.set(id, r); return r;
}
function subida(m, a, grande) {
  const p = perfil(m.id), svg = (cls) => h('svg:svg', { viewBox: '0 0 300 100', preserveAspectRatio: 'none', class: cls, 'aria-hidden': 'true' }, h('svg:path', { d: p.area }), h('svg:path', { d: p.linha, class: 'crista' }));
  return h('span', { className: 'subida' + (grande ? ' alta' : ''), css: { '--p': a.pct * CUME, '--y': p.alt(a.pct) } }, svg('fundo'), h('span', { className: 'trilha' }, svg('feito')),
    a.estado === 'futura' || a.estado === 'concluida' || a.estado === 'sem-dados' ? null : h('i', { className: 'bandeira', css: { '--p': a.tempo * CUME, '--y': p.alt(a.tempo) }, title: 'Onde você deveria estar hoje' }), h('i', { className: 'voce' }));
}
// ---------- Estudo ----------
const nomeMat = (id) => e.materias.find((m) => m.id === id)?.nome ?? 'Sem matéria';
const relogio = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, '0')).join(':'); };
const tempo = (ms) => { const r = relogio(ms); return r.startsWith('00:') ? r.slice(3) : r; };
setInterval(() => {
  const cr = e.cronometro, r = $('relogio');
  if (!r || !cr || document.hidden) return;
  filhos(r, [rola(tempo(Date.now() - cr.inicio))]);
  marcar($('mostrador'), (Math.floor((Date.now() - cr.inicio) / 1000) % 60) + 1);
}, 1000);
function marcar(svg, n) { svg?.querySelectorAll('line').forEach((l, i) => l.classList.toggle('on', i < n)); }
function mostrador(acesos) {
  return h('svg:svg', { viewBox: '-150 -150 300 300', class: 'mostrador', id: 'mostrador', 'aria-hidden': 'true' }, Array.from({ length: 60 }, (_, i) => {
    const a = i * 6 * Math.PI / 180, r1 = i % 5 ? 132 : 126, s = Math.sin(a), c = -Math.cos(a);
    return h('svg:line', { x1: s * r1, y1: c * r1, x2: s * 144, y2: c * 144, class: i < acesos ? 'on' : '' });
  }));
}
function telaEstudo() {
  const mats = ativas(), cr = e.cronometro, ini = N.semana(N.hoje()), alvo = C.sum(mats, (m) => m.horas * 60), n = daSemana();
  const porDia = TODOS.map((i) => N.minutosNoDia(e, N.soma(ini, i))), topo = Math.max(60, ...porDia), hj = N.dias(ini, N.hoje());
  cena?.progresso(alvo ? Math.min(1, n / alvo) * .99 : .5, 0, 0);
  const sel = mats.length ? escolha(mats.map((m) => [m.id, m.nome]), cr?.materia ?? e.estudos.at(-1)?.materia ?? mats[0].id) : null;
  if (sel) { sel.id = 'materia'; sel.setAttribute('aria-label', 'Matéria'); if (!sel.value) sel.value = mats[0].id; }
  const qual = () => $('materia')?.value || mats[0].id;
  return [
    h('header', { className: 'cab', k: 'cab' }, h('h1', {}, 'Estudo')),
    h('section', { className: 'crono' + (cr ? ' ligado' : ''), k: cr ? 'ligado' : 'parado' },
      h('div', { className: 'vidro' }, mostrador(cr ? (Math.floor((Date.now() - cr.inicio) / 1000) % 60) + 1 : alvo ? Math.round(Math.min(1, n / alvo) * 60) : 0),
        h('div', {}, cr ? [h('span', {}, nomeMat(cr.materia)), h('strong', { id: 'relogio' }, rola(tempo(Date.now() - cr.inicio)))] : [h('strong', {}, rola(horas(n))), h('span', {}, alvo ? `de ${horas(alvo)} na semana` : 'nesta semana')])),
      !mats.length && !cr ? [h('p', { className: 'suave' }, 'Cadastre uma matéria, um curso ou um livro para contar o tempo.'), h('button', { className: 'cheio', onclick: () => editarMateria() }, 'Nova matéria')]
        : cr ? [h('button', { className: 'cheio', onclick: parar }, icone('stop-fill'), 'Parar e registrar'),
          h('button', { className: 'leve', onclick: async () => (await confirmar('Descartar este tempo?', 'O cronômetro para e nada é registrado.', 'Descartar')) && mudar(() => { e.cronometro = null; }) }, 'Descartar')]
          : [h('span', { className: 'seletor' }, sel, icone('caret-right')), h('button', { className: 'cheio', onclick: () => { const m = qual(); mudar(() => { e.cronometro = { materia: m, inicio: Date.now() }; }); } }, icone('play-fill'), 'Começar a estudar'),
            h('button', { className: 'leve', onclick: () => registrar({ materia: qual() }) }, 'Registrar tempo já estudado')]),
    h('section', { k: 'sem' }, h('h2', {}, 'Semana'), h('div', { className: 'grafico' }, porDia.map((m, i) => h('div', { className: i === hj ? 'hoje' : '', 'aria-label': `${DIA[(i + 1) % 7]}: ${horas(m)}` }, h('small', {}, m ? horas(m) : ''), h('i', {}, h('u', { css: { '--p': m / topo } })), h('span', {}, DIA1[(i + 1) % 7]))))),
    mats.length ? h('section', { k: 'mats' }, h('div', { className: 'topo' }, h('h2', {}, 'Matérias'), h('button', { className: 'redondo', 'aria-label': 'Nova matéria', onclick: () => editarMateria() }, icone('plus'))),
      h('ul', { className: 'lista' }, mats.map((m) => { const x = daSemana(m.id); return h('li', { k: m.id }, h('button', { onclick: () => editarMateria(m) }, h('span', { className: 'par' }, h('span', {}, m.nome), h('span', {}, m.horas ? `${horas(x)} de ${horas(m.horas * 60)}` : horas(x))), m.horas ? barra(x / (m.horas * 60)) : null)); }))) : null,
    e.estudos.length ? h('section', { k: 'regs' }, h('h2', {}, 'Últimos registros'), h('ul', { className: 'lista' }, [...e.estudos].sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : b.criado - a.criado)).slice(0, 10).map((x) => h('li', { k: x.id }, h('button', { onclick: () => registrar(x, true) }, h('span', { className: 'par' }, h('span', {}, nomeMat(x.materia), x.nota ? h('small', {}, x.nota) : null), h('span', {}, horas(x.min), h('small', {}, quando(x.dia))))))))) : null,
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
    excluir: existente && (async () => (await confirmar('Excluir este registro?', 'O tempo sai das suas horas de estudo.', 'Excluir')) && mudar(() => { e.estudos = e.estudos.filter((y) => y !== x); }, 'Registro excluído')),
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
    rotuloExcluir: 'Tirar da lista',
    excluir: m && (async () => {
      if (e.cronometro?.materia === m.id) { avisar('Pare o cronômetro desta matéria antes.'); return false; }
      return (await confirmar(`Tirar “${m.nome}” da lista?`, 'O tempo já registrado continua contando.', 'Tirar')) && mudar(() => { m.arquivada = true; });
    }),
  });
}

// ---------- Metas ----------
const ctx = () => ({ e, treino, fin });
const soNum = (m, v) => (v == null ? '—' : m.fonte === 'reserva' ? reais(Math.round(v * 100)) : num(v));
const valorTxt = (m, v) => { const u = m.fonte === 'manual' ? m.unidade : m.fonte === 'reserva' ? '' : N.FONTES[m.fonte].unidade; return soNum(m, v) + (u && v != null ? ' ' + u : ''); };
function telaMetas() {
  const l = e.metas.map((m) => ({ m, a: N.andamento(m, ctx()) })), ano = N.hoje().slice(0, 4), diaAno = N.dias(`${ano}-01-01`, N.hoje()) + 1, tot = N.dias(`${ano}-01-01`, `${ano}-12-31`) + 1;
  cena?.progresso(.99, 0, 0);
  const grupos = [['Em andamento', ['ritmo', 'atras', 'sem-dados']], ['Começam depois', ['futura']], ['Concluídas', ['concluida']], ['Prazo encerrado', ['encerrada']]];
  return [
    h('header', { className: 'cab cume', k: 'cab' }, h('div', {}, h('h1', {}, 'Metas'), h('p', {}, tot === diaAno ? `Último dia de ${ano}` : `Dia ${diaAno} de ${tot} em ${ano}`)), h('button', { className: 'redondo vidro', 'aria-label': 'Nova meta', onclick: () => editarMeta() }, icone('plus'))),
    !l.length ? h('section', { className: 'vazio', k: 'vazio' }, h('p', {}, 'Uma meta pode subir sozinha com seus treinos, horas de estudo, hábitos, peso ou reserva. Ou você mesmo atualiza o número.'), h('button', { className: 'cheio', onclick: () => editarMeta() }, 'Nova meta'))
      : h('p', { className: 'chave', k: 'chave' }, h('span', {}, h('i', { className: 'voce' }), 'onde você está'), h('span', {}, h('i', { className: 'bandeira' }), 'onde deveria estar hoje')),
    ...grupos.map(([nome, est]) => { const g = l.filter((x) => est.includes(x.a.estado)); return g.length ? h('section', { k: nome }, h('h2', {}, nome), g.map(cartaoMeta)) : null; }),
  ];
}
function cartaoMeta({ m, a }) {
  const ref = m.fonte === 'rotina' ? e.habitos.find((x) => x.id === m.ref)?.nome : m.fonte === 'estudo' && m.ref ? nomeMat(m.ref) : null;
  const desce = (m.base ?? 0) > m.alvo;
  return h('article', { className: 'meta', k: m.id },
    h('button', { className: 'meta-topo', 'aria-label': `Editar ${m.nome}`, onclick: () => editarMeta(m) }, h('h3', {}, m.nome), h('span', { className: 'estado ' + a.estado }, ESTADO[a.estado])),
    subida(m, a, true),
    h('div', { className: 'meta-base' },
      h('p', { className: 'grande' }, rola(desce ? valorTxt(m, a.valor) : soNum(m, a.valor)), h('small', {}, desce ? ` alvo ${valorTxt(m, m.alvo)}` : ` de ${valorTxt(m, m.alvo)}`)),
      m.fonte === 'manual' ? h('button', { className: 'borda', onclick: () => {
        const v = numero(a.valor, { required: true });
        janela(m.nome, campo(`Valor atual${m.unidade ? ` (${m.unidade})` : ''}`, v), { salvar: () => { const n = lerNum(v.value); if (n == null || Number.isNaN(n)) return 'Informe um número.'; mudar(() => { m.valor = n; }, 'Meta atualizada'); } });
      } }, 'Atualizar') : null),
    h('p', { className: 'sub' }, [a.estado === 'atras' && `Para estar no ritmo hoje: ${valorTxt(m, m.fonte === 'peso' || m.fonte === 'reserva' || m.fonte === 'manual' || m.fonte === 'estudo' ? a.esperado : Math.ceil(a.esperado))}`, a.estado === 'futura' && `Começa ${quando(m.inicio)}`, `até ${curta(m.fim)}/${m.fim.slice(0, 4)}`, ref].filter(Boolean).join(' · ')));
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
    excluir: m && (async () => (await confirmar(`Excluir a meta “${m.nome}”?`, 'Seus registros não mudam.', 'Excluir')) && mudar(() => { e.metas = e.metas.filter((x) => x !== m); }, 'Meta excluída')),
  });
}

// ---------- Dados ----------
function telaDados() {
  const arq = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: (ev) => { const i = ev.currentTarget, f = i.files[0]; i.value = ''; if (f) importarArquivo(f); } });
  const parada = localStorage.getItem(FIXA) === '1';
  cena?.progresso(.99, 0, 0);
  return [
    h('header', { className: 'cab', k: 'cab' }, h('div', {}, h('h1', {}, 'Ajustes'), h('p', {}, 'Tudo fica guardado neste aparelho.')), h('button', { className: 'redondo vidro', 'aria-label': 'Voltar para Hoje', onclick: () => ir('hoje') }, icone('x'))),
    h('section', { className: 'bloco', k: 'trazer' }, h('h2', {}, 'Trazer dos seus apps'),
      h('p', {}, 'Copia para cá os dados do Treino & Evolução e do Contas do Mês que estão neste aparelho. Os dois apps são só lidos e continuam como estão.'),
      h('button', { className: 'cheio', onclick: trazer }, 'Procurar meus dados')),
    h('section', { className: 'bloco', k: 'bk' }, h('h2', {}, 'Backup'),
      h('p', {}, 'Um arquivo só, com rotina, estudos, metas, treinos e finanças. Ele não tem senha: guarde em lugar seguro.'),
      h('div', { className: 'dois' }, h('button', { className: 'borda', onclick: exportar }, 'Baixar backup'),
        h('button', { className: 'borda', onclick: () => document.querySelector('#tela input[type=file]').click() }, 'Importar')), arq,
      h('small', {}, 'Também aceita os backups do Treino & Evolução (sem senha) e do Contas do Mês.')),
    cena && h('section', { className: 'bloco', k: 'cena' }, h('label', { className: 'chaveta' }, h('span', {}, h('b', {}, 'Paisagem em movimento'), h('small', {}, 'Desligue para economizar bateria.')), h('input', { type: 'checkbox', role: 'switch', checked: !parada, onchange: (ev) => { localStorage.setItem(FIXA, ev.currentTarget.checked ? '0' : '1'); cena.parar(!ev.currentTarget.checked); } }))),
  ];
}
const resumoArq = (x) => [
  x.treino && `${plural(N.resumoTreino(x.treino).sessoes.length, 'treino', 'treinos')} e ${plural(N.linhas(x.treino, 'weigh_ins').length, 'pesagem', 'pesagens')}`,
  x.fin && `${plural(C.alive(x.fin.bills).length, 'conta', 'contas')} em ${plural(Object.keys(x.fin.months).length, 'mês', 'meses')}`,
  x.norte && `${plural(x.norte.habitos.length, 'hábito', 'hábitos')}, ${plural(x.norte.estudos.length, 'registro de estudo', 'registros de estudo')} e ${plural(x.norte.metas.length, 'meta', 'metas')}`,
].filter(Boolean);
async function trazer() {
  const o = await N.originais();
  if (!o.fin && !o.treino) return void janela('Não encontrei dados', [h('p', {}, o.erros.length ? `Houve um problema ao ler: ${o.erros.join('; ')}.` : 'Não há dados dos dois apps neste navegador. No iPhone, cada app instalado guarda os dados separados.'), h('p', {}, 'Nesse caso, exporte o backup em cada app e toque em Importar, aqui embaixo.')]);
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
setInterval(aplicarHora, 60000);
cena?.parar(localStorage.getItem(FIXA) === '1');
document.addEventListener('visibilitychange', () => { if (document.hidden) return; aplicarHora(); if (!(area in MODULOS)) atualizar(); });
window.addEventListener('storage', (ev) => { if (ev.key === N.CHAVE) { e = N.carregar(); desenhar(); } }); // outra aba do Norte
abrirArea();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const antes = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (antes) avisar('Há uma versão nova. Feche e abra o app para usar.'); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage('completar')).catch(() => {});
}
