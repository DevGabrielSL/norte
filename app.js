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
  agendarRotina();
  desenhar();
  if (msg) avisar(msg);
}
async function atualizar() {
  if (N.hoje() !== diaAberto) { diaAberto = N.hoje(); dia = diaAberto; }
  try { treino = N.resumoTreino(await N.lerTreino()); } catch (err) { avisar('Não consegui ler os treinos: ' + err.message); }
  lerFinancas();
  desenhar();
  receber();
  sincTreino();
  sincRotina();
  sincAcervo();
}
function lerFinancas() { try { fin = N.resumoFin(N.lerFin()); erroFin = null; } catch (err) { fin = null; erroFin = err.message; } }
// ---------- ligação com o Contas do Mês ----------
const quadroFin = () => $('modulos').querySelector('[data-area="financas"]')?.contentWindow;
let nuvemEm = 0, recebendo = null;
function receber(agora) {
  if (!N.ligacao()) return null;
  if (recebendo) return recebendo;
  const nuvem = agora || Date.now() - nuvemEm > 45000;
  if (nuvem) nuvemEm = Date.now();
  recebendo = N.receber(() => quadroFin()?.juntarNoNorte, nuvem).then((r) => {
    if (r.mudou) lerFinancas();
    if (r.mudou || nuvem) desenhar();
    quadroFin()?.showIdleStatus?.();
    return r;
  }).catch((err) => ({ erro: err.message })).finally(() => { recebendo = null; });
  return recebendo;
}
// ---------- treinos no GitHub ----------
const T = window.NorteNuvem;
const quadroTreino = () => $('modulos').querySelector('[data-area="treino"]');
let treinoEm = 0, treinoVez = null, treinoEspera = null, treinoDeNovo = false;
// Não troco os dados por baixo de quem está usando a tela de Treino nem no meio de um treino aberto nela.
function podeTrocar(doc) {
  const q = quadroTreino();
  if (!q) return true;
  if (N.linhas(doc, 'sessions').some((s) => s.status === 'in_progress')) return false;
  return area !== 'treino' || document.hidden || !q.contentWindow?.norteMexeu;
}
function sincTreino(agora) {
  if (!T.estado()) return null;
  if (treinoVez) { treinoDeNovo ||= !!agora; return treinoVez; }
  if (!agora && Date.now() - treinoEm < 120000) return null;
  treinoEm = Date.now();
  clearTimeout(treinoEspera); treinoEspera = null;
  const antes = T.ler()?.codigo;
  treinoVez = T.sincronizar(podeTrocar).then(async (r) => {
    if (r.mudou) {
      const q = quadroTreino();
      if (q) { q.remove(); if (area === 'treino') modulo('treino'); }
      treino = N.resumoTreino(await N.lerTreino());
    }
    if (r.mudou || area === 'dados' || antes !== (r.codigo ?? null)) desenhar();
    return r;
  }).catch((err) => ({ erro: err.message })).finally(() => {
    treinoVez = null;
    if (treinoDeNovo) { treinoDeNovo = false; sincTreino(true); }
  });
  return treinoVez;
}
// Chamada pela tela de Treino a cada gravação. Durante o treino junto as séries num envio a cada 3 minutos.
async function treinoGravado() {
  try { treino = N.resumoTreino(await N.lerTreino()); } catch { return; }
  if (!T.estado()) return;
  const falta = treino.aberto ? Math.max(5000, 180000 - (Date.now() - treinoEm)) : 4000;
  clearTimeout(treinoEspera);
  treinoEspera = setTimeout(() => sincTreino(true), falta);
}
window.treinoGravado = treinoGravado;
// ---------- rotina, estudos e metas no GitHub ----------
let rotinaEm = 0, rotinaVez = null, rotinaEspera = null, rotinaDeNovo = false;
function agendarRotina(ms = 2500) {
  if (!T.estado()) return;
  clearTimeout(rotinaEspera);
  rotinaEspera = setTimeout(() => sincRotina(true), ms);
}
function sincRotina(agora) {
  if (!T.estado()) return null;
  if (rotinaVez) { rotinaDeNovo ||= !!agora; return rotinaVez; }
  if (!agora && Date.now() - rotinaEm < 120000) return null;
  rotinaEm = Date.now();
  clearTimeout(rotinaEspera); rotinaEspera = null;
  rotinaVez = T.sincronizarRotina({
    ler: () => e, livre: () => !document.querySelector('dialog[open]'), registro: () => N.registro(e, treino), // com uma janela aberta, nada muda por baixo dela
    aplicar: (novo) => { const daqui = e.tarefas.filter((t) => t.local), ids = new Set(daqui.map((t) => t.id)), x = { ...novo, tarefas: [...novo.tarefas.filter((t) => !ids.has(t.id)), ...daqui], cronometro: e.cronometro }; N.gravar(x); e = x; },
  }).catch((err) => ({ erro: err.message })).then((r) => {
    rotinaVez = null;
    if (rotinaDeNovo) { rotinaDeNovo = false; agendarRotina(300); } else if (r.espera) agendarRotina(6000);
    aplicarLimites();
    if (r.mudou || area === 'rotina' || area === 'dados') desenhar();
    return r;
  });
  return rotinaVez;
}
// ---------- limites do plano ----------
// Vieram de outro aparelho junto com as metas: entram uma única vez nas Finanças daqui. O que já existe não é trocado,
// e um limite que a pessoa apagou depois não volta.
const LIMITES = 'norte-limites-ok';
function aplicarLimites() {
  const p = e.planoFin;
  if (!p || area === 'financas' || (N.ligacao() && !localStorage.getItem(N.FIN))) return; // com Finanças na tela, ou ainda sem os dados do Contas, espera
  let vistos = []; try { vistos = JSON.parse(localStorage.getItem(LIMITES)) || []; } catch { /* nenhum ainda */ }
  const novos = N.limitesFin(p).itens.filter((i) => !vistos.includes(i.x.chave)), entra = novos.filter((i) => !i.ja);
  if (!novos.length) return;
  if (entra.length) {
    try { N.gravarLimites(entra.map((i) => i.x)); } catch { return; }
    $('modulos').querySelector('[data-area="financas"]')?.remove();
    lerFinancas();
    avisar(`${plural(entra.length, 'limite do plano entrou', 'limites do plano entraram')} em Finanças.`);
  }
  localStorage.setItem(LIMITES, JSON.stringify([...vistos, ...novos.map((i) => i.x.chave)]));
}
// ---------- histórico no GitHub ----------
let acervoEm = 0;
async function sincAcervo(agora) {
  if (!T.estado() || (!agora && Date.now() - acervoEm < 600000)) return null;
  acervoEm = Date.now();
  const r = await T.sincronizarAcervo();
  if (r.erro) acervoEm = Date.now() - 480000; // tenta de novo em 2 minutos
  if (r.mudou) { await relerAcervos(); avisar('O histórico chegou do seu repositório.'); }
  return r;
}
// ---------- paisagem ----------
const cena = window.NorteCena.criar($('cena'));
const horaTeste = Number(new URLSearchParams(location.search).get('hora') || NaN); // ?hora=19 mostra outra hora
const FIXA = 'norte-paisagem-parada';
const CAMERA = { rotina: { x: -.2, y: .16, z: 1.5, D: .3 }, hoje: { x: 0, y: 0, z: 1.22, D: .46 }, estudo: { x: .5, y: -.02, z: 1.75, D: .30 }, metas: { x: .1, y: .30, z: 1.75, D: .20 }, dados: { x: -.4, y: .5, z: 1.05, D: .2 } };
for (const a of ['corpo', 'comida', 'tarefas', 'acervo', 'lembretes']) CAMERA[a] = CAMERA.metas;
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
const AREAS = [['hoje', 'Hoje', 'sun-horizon'], ['rotina', 'Rotina', 'list-checks'], ['treino', 'Treino', 'barbell'], ['financas', 'Finanças', 'wallet'], ['estudo', 'Estudo', 'book-open'], ['metas', 'Metas', 'mountains']];
const MENU_DE = { corpo: 'hoje', comida: 'hoje', trimestre: 'metas', trabalho: 'metas', dinheiro: 'metas', tarefas: 'hoje', acervo: 'dados', lembretes: 'dados' }; // telas de apoio (telas.js e tarefas.js)
const MODULOS = { treino: 'treino/index.html', financas: 'financas/index.html' };
const ir = (a) => { location.hash = a; };
$('menu').append(h('i', { className: 'guia' }), ...AREAS.map(([id, nome, ic]) => h('button', { onclick: () => ir(id), 'data-area': id }, h('span', { className: 'par-ic' }, icone(ic), icone(ic + '-fill', 'cheia')), h('span', {}, nome))));
function modulo(id) {
  let q = $('modulos').querySelector(`[data-area="${id}"]`);
  if (!q) {
    q = h('iframe', { title: AREAS.find((a) => a[0] === id)[1], allow: 'screen-wake-lock; autoplay', className: 'abrindo' });
    q.addEventListener('load', () => { if (!q.contentDocument) return; pintar(q.contentDocument.documentElement); requestAnimationFrame(() => q.classList.remove('abrindo')); });
    q.src = MODULOS[id];
    q.dataset.area = id;
    $('modulos').append(q);
  }
  return q;
}
let entrada;
function abrirArea() {
  const alvo = location.hash.slice(1), antes = area;
  area = AREAS.some((a) => a[0] === alvo) || alvo === 'dados' || alvo in MENU_DE ? alvo : 'hoje';
  const noMenu = MENU_DE[area] ?? area;
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  const mod = area in MODULOS;
  if (mod) modulo(area);
  for (const q of $('modulos').children) q.hidden = q.dataset.area !== area;
  $('modulos').hidden = !mod;
  $('tela').hidden = mod;
  $('paisagem').hidden = mod;
  const i = AREAS.findIndex((a) => a[0] === noMenu);
  $('menu').style.setProperty('--i', Math.max(0, i));
  $('menu').classList.toggle('sem-guia', i < 0);
  for (const b of $('menu').querySelectorAll('button')) {
    if (b.dataset.area === noMenu) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  ajustando = false;
  aplicarHora();
  cena?.pausar(mod);
  if (area === 'financas') receber();
  if (antes === 'treino' && area !== antes) sincTreino(true);
  if (mod) return;
  if (area !== antes) {
    window.scrollTo(0, 0);
    cena?.camera(CAMERA[area] ?? CAMERA[noMenu]);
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
  filhos($('tela'), [aviso && h('p', { className: 'faixa' }, aviso), ...{ hoje: telaHoje, rotina: telaRotina, estudo: telaEstudo, metas: telaMetas, dados: telaDados, corpo: telaCorpo, comida: telaComida, trimestre: telaTrimestre, trabalho: telaTrabalho, dinheiro: telaDinheiro, tarefas: telaTarefas, acervo: telaAcervo, lembretes: telaLembretes }[area]()].flat(Infinity).filter(Boolean));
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
const PISTAS = [[/marmita|refei|t[ée]rmica/i, 'cooking-pot'], [/toalha/i, 'bathtub'], [/panos/i, 'washing-machine'], [/animais|animal/i, 'dog'], [/lou[çc]a|cozinh|jantar|almo[çc]o|comer/i, 'fork-knife'], [/cama|dormir|sono/i, 'bed'], [/roupa/i, 'washing-machine'], [/lix[oe]/i, 'trash'], [/limp|casa|varrer|faxina|arrum/i, 'broom'], [/trein|academia|muscula/i, 'barbell'], [/estud|ler|leitura|livro|curso|ingl[êe]s/i, 'book-open'], [/[áa]gua/i, 'drop'], [/corr/i, 'person-simple-run'], [/caminh|andar/i, 'person-simple-walk'], [/rem[ée]dio|vitamina/i, 'pill'], [/planta|regar/i, 'plant'], [/cachorr|pet|gato/i, 'dog'], [/mercado|compras/i, 'shopping-cart'], [/rezar|orar|ora[çc]|b[íi]blia|igreja/i, 'hands-praying'], [/medita/i, 'brain'], [/dente/i, 'tooth'], [/banho/i, 'shower'], [/banheiro/i, 'bathtub'], [/caf[ée]/i, 'coffee'], [/celular|tela/i, 'device-mobile-slash'], [/carro/i, 'car'], [/m[úu]sica|viol[ãa]o/i, 'music-note'], [/fruta|salada|dieta/i, 'carrot']];
const ESCOLHAS = 'star fork-knife cooking-pot bed broom house-line washing-machine t-shirt trash bathtub barbell person-simple-run person-simple-walk heart drop carrot coffee pill shower tooth moon-stars sun book-open brain hands-praying music-note plant dog shopping-cart car device-mobile-slash'.split(' ');
const iconeDe = (x) => (ESCOLHAS.includes(x.icone) ? x.icone : PISTAS.find(([r]) => r.test(x.nome))?.[1] ?? 'star');
const ALGARISMOS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
const saudacao = () => { const x = new Date().getHours(); return x < 5 ? 'Boa madrugada' : x < 12 ? 'Bom dia' : x < 18 ? 'Boa tarde' : 'Boa noite'; };
function faixaSemana() {
  const hj = N.hoje(), ini = N.semana(dia);
  return h('div', { className: 'semana', k: 'semana' },
    h('button', { className: 'passo', 'aria-label': 'Semana anterior', onclick: () => { dia = N.soma(ini, -1); desenhar(); } }, icone('caret-left')),
    TODOS.map((i) => {
      const x = N.soma(ini, i), l = N.doDia(e, x, treino).filter((y) => !y.opcional), f = l.filter((y) => y.ok).length;
      return h('button', { disabled: x > hj, className: 'dia' + (l.length && f === l.length ? ' completo' : ''), 'aria-current': x === dia ? 'date' : null, 'aria-label': `${DIA[N.data(x).getDay()]} ${curta(x)}: ${f} de ${l.length}`, onclick: () => { dia = x; desenhar(); } },
        h('span', {}, DIA1[N.data(x).getDay()]), h('i', {}, h('u', { css: { '--p': l.length ? f / l.length : 0 } })), h('b', {}, String(Number(x.slice(8)))));
    }),
    h('button', { className: 'passo', 'aria-label': 'Próxima semana', disabled: N.soma(ini, 7) > hj, onclick: () => { const p = N.soma(ini, 7); dia = N.soma(p, 6) > hj ? hj : p; desenhar(); } }, icone('caret-right')));
}
let antesPct = null;
function telaHoje() {
  const tudo = N.doDia(e, dia, treino), lista = tudo.filter((x) => !x.opcional), ok = lista.filter((x) => x.ok).length, nao = lista.filter((x) => x.nao).length, hj = N.hoje(), resta = lista.length - ok - nao;
  const pct = lista.length ? ok / lista.length : 0, depois = e.habitos.filter((x) => !x.ate && x.desde > hj);
  cena?.progresso(pct, ok, lista.length);
  const d = N.data(dia), temRotina = e.habitos.some((x) => !x.ate);
  const faltam = SUGESTOES.filter((s) => !e.habitos.some((x) => !x.ate && x.nome === s.nome));
  const parada = N.pausa(e, dia);
  const frase = parada && !lista.length ? parada.nome : !temRotina ? 'Monte sua rotina' : !lista.length ? 'Dia livre' : !resta && !nao ? 'Dia completo' : !resta || dia !== hj ? `${ok} de ${lista.length} feitos` : ok ? [resta === 1 ? 'Falta ' : 'Faltam ', rola(resta)] : saudacao();
  const sob = parada && !lista.length ? `Nada é cobrado até ${curta(parada.ate)}. O que você fizer conta.` : !temRotina ? 'Toque no que você quer fazer todo dia ou toda semana.' : !lista.length ? (tudo.length ? 'Nada obrigatório. Dá para adiantar a semana.' : 'Nenhum hábito marcado para este dia.') : !resta && nao ? `Tudo marcado. ${nao === 1 ? '1 não foi feito' : `${nao} não foram feitos`}.` : !resta ? `${lista.length === 1 ? 'O hábito do dia está feito' : `Os ${lista.length < 10 ? ALGARISMOS[lista.length] : lista.length} hábitos estão feitos`}.`
    : dia !== hj ? 'Toque para corrigir o que faltou marcar.' : ok ? `${ok} de ${lista.length} ${ok === 1 ? 'feito' : 'feitos'} hoje.` : `${plural(lista.length, 'hábito', 'hábitos')} para hoje. Cada um acende uma luz no lago.`;
  if (antesPct?.dia === dia && antesPct.pct < 1 && pct === 1) navigator.vibrate?.([12, 60, 12, 60, 28]);
  antesPct = { dia, pct };
  return [
    h('header', { className: 'capa', k: 'capa' },
      h('div', { className: 'capa-topo' },
        h('p', {}, `${DIA[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]}`),
        h('button', { className: 'redondo vidro', 'aria-label': 'Dados e ajustes', onclick: () => ir('dados') }, icone('sliders-horizontal'))),
      h('div', { className: 'capa-base' }, h('h1', {}, frase), h('p', {}, sob))),
    faixaSemana(),
    h('section', { k: 'rotina', className: 'rotina' },
      h('div', { className: 'topo' }, h('h2', {}, 'Rotina'), h('div', { className: 'par-bt' },
        tudo.length ? h('button', { k: 'aj', className: 'leve', 'aria-pressed': String(ajustando), onclick: () => { ajustando = !ajustando; desenhar(); } }, ajustando ? 'Pronto' : 'Editar') : null,
        h('button', { k: 'novo', className: 'redondo', 'aria-label': 'Novo hábito', onclick: () => editarHabito() }, icone('plus')))),
      tudo.length ? h('div', { className: 'pecas' + (ajustando ? ' ajustando' : '') }, tudo.map(pecaHabito)) : null,
      dia === hj && faltam.length && e.habitos.filter((x) => !x.ate).length < 4 ? h('div', { className: 'sugestoes' }, faltam.map((s) => h('button', { k: s.nome, onclick: () => mudar(() => e.habitos.push(novoHabito(s)), `${s.nome}: ${quais(s.dias)}`) }, icone(s.icone), s.nome))) : null,
      dia === hj && depois.length ? h('details', { k: 'depois', className: 'depois' }, h('summary', {}, `${plural(depois.length, 'hábito começa', 'hábitos começam')} depois`),
        h('ul', { className: 'lista' }, depois.map((x) => h('li', { k: x.id }, h('button', { onclick: () => editarHabito(x) }, h('span', { className: 'par' }, h('span', {}, x.nome, h('small', {}, frequencia(x))), h('span', {}, curta(x.desde)))))))) : null),
    secaoTarefas(hj),
    dia === hj ? h('section', { k: 'areas', className: 'mosaico' }, cartaoTreino(), cartaoEstudo(), temPlanoCorpo() || temPlanoComida() ? [cartaoCorpo(), cartaoComida()] : null, cartaoFin(), cartaoMetas()) : h('button', { k: 'volta', className: 'borda', onclick: () => { dia = hj; desenhar(); } }, 'Voltar para hoje'),
  ];
}
const novoHabito = (s) => ({ id: N.novoId(), nome: s.nome, dias: s.dias, tipo: s.tipo ?? 'manual', min: s.min ?? 30, icone: s.icone, vezes: s.vezes ?? null, mes: s.mes ?? null, ...(s.mesVezes ? { mesVezes: s.mesVezes } : {}), ...(s.diaMes ? { diaMes: s.diaMes } : {}), ...(s.lembrete ? { lembrete: s.lembrete } : {}), desde: s.desde ?? N.semana(N.hoje()), ...(s.itens?.length ? { itens: s.itens } : {}), ...(s.prefere?.length ? { prefere: s.prefere } : {}), ...(s.porMateria ? { porMateria: true } : {}), ...(s.chave ? { chave: s.chave } : {}) });
const DESTINO = { treino: 'treino', musculacao: 'treino', corrida: 'corpo', estudo: 'estudo', refeicoes: 'comida' }; // onde se faz o que marca sozinho
const frequencia = (x) => (x.vezes ? `${x.vezes} ${x.vezes === 1 ? 'vez' : 'vezes'} por semana${x.prefere?.length ? `, de preferência ${quais(x.prefere)}` : ''}` : x.mesVezes ? `${plural(x.mesVezes, 'vez', 'vezes')} por mês` : x.diaMes ? `todo mês, ${x.diaMes === 31 ? 'no último dia' : `no dia ${x.diaMes}`}` : x.mes ? `${x.dias.map((d) => DIA[d]).join(', ')}, na ${x.mes === 5 ? 'última' : x.mes + 'ª'} vez do mês` : quais(x.dias));
const naConta = (x, n) => `${n} de ${N.flexivel(x)} ${x.vezes ? 'na semana' : 'no mês'}`;
function pecaHabito({ h: x, ok, nao, n, itens, parado }) {
  const seq = N.sequencia(e, x, treino), auto = x.tipo !== 'manual';
  const sub = x.tipo === 'estudo' && !ok && !parado ? `${N.minutosNoDia(e, dia)} de ${N.minAlvo(e, x, dia)} min` : nao ? 'Não feito' : parado ? 'Em pausa' : itens && !ok ? `${itens} de ${x.itens.length} itens` : N.flexivel(x) ? naConta(x, n) : seq > 1 ? `${seq} seguidas` : ['treino', 'musculacao'].includes(x.tipo) && !ok ? 'Marca ao treinar' : '';
  let segura;
  const parar = () => clearTimeout(segura);
  return h('button', { k: x.id, className: 'peca' + (ok ? ' feita' : nao ? ' nao' : ''), 'aria-pressed': auto || ajustando ? null : String(ok), 'aria-label': ajustando ? `Editar ${x.nome}` : auto ? `${x.nome}: ${ok ? 'feito' : 'abrir'}` : `${x.nome}: ${ok ? 'feito' : nao ? 'não feito' : 'a fazer'}`,
    onpointerdown: () => { parar(); segura = setTimeout(() => { segura = 'foi'; navigator.vibrate?.(15); editarHabito(x); }, 550); },
    onpointerup: () => { if (segura !== 'foi') parar(); }, onpointerleave: () => { if (segura !== 'foi') parar(); }, onpointercancel: parar, oncontextmenu: (ev) => ev.preventDefault(),
    onclick: (ev) => {
      if (segura === 'foi') { segura = null; return; }
      if (ajustando) return editarHabito(x);
      if (auto) return ir(DESTINO[x.tipo]);
      const p = ev.currentTarget, r = p.getBoundingClientRect(), cx = ev.clientX || r.left + r.width / 2, cy = ev.clientY || r.top + r.height / 2;
      p.style.setProperty('--x', `${cx - r.left}px`); p.style.setProperty('--y', `${cy - r.top}px`); // a cor nasce onde o dedo tocou
      if (!ok) { navigator.vibrate?.(9); cena?.onda(cx); }
      mudar(() => {
        const f = (e.feitos[dia] ??= {});
        if (f[x.id]) delete f[x.id]; else f[x.id] = 1;
        if (!Object.keys(f).length) delete e.feitos[dia];
      });
    } },
  h('span', { className: 'peca-topo' }, icone(iconeDe(x)), h('span', { className: 'sinal' }, ajustando ? icone('pencil-simple') : auto && !ok ? icone('arrow-up-right') : nao ? icone('x') : h('svg:svg', { viewBox: '0 0 24 24', class: 'traco' }, h('svg:path', { d: 'M5 12.8l4.4 4.4L19 7.4', pathLength: 1 })))),
  h('span', { className: 'peca-nome' }, x.nome, sub ? h('small', {}, sub) : null));
}
// ---------- Rotina ----------
const HIST = 14;
let aberto = null; // hábito com o checklist à mostra
function telaRotina() {
  const hj = N.hoje(), d = N.data(dia), tudo = N.doDia(e, dia, treino), lista = tudo.filter((x) => !x.opcional), ativos = e.habitos.some((x) => !x.ate);
  const ok = lista.filter((x) => x.ok).length, nao = lista.filter((x) => x.nao).length, falta = lista.length - ok - nao;
  const resto = lista.filter((x) => !x.ok && !x.nao && x.h.tipo === 'manual');
  cena?.progresso(lista.length ? ok / lista.length : 0, ok, lista.length);
  const faltam = SUGESTOES.filter((s) => !e.habitos.some((x) => !x.ate && x.nome === s.nome));
  return [
    h('header', { className: 'cab', k: 'cab' }, h('div', {}, h('h1', {}, 'Rotina'), h('p', {}, `${dia === hj ? 'Hoje, ' : ''}${DIA[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]}`)),
      h('button', { className: 'redondo vidro', 'aria-label': 'Novo hábito', onclick: () => editarHabito() }, icone('plus'))),
    faixaSemana(),
    !ativos ? h('section', { k: 'vazia' }, h('h2', {}, 'Monte sua rotina'), h('p', { className: 'suave' }, 'Traga a rotina do seu plano ou toque no que você quer acompanhar.'),
      h('button', { className: 'cheio', onclick: pedirArquivo }, 'Importar meu plano'),
      h('div', { className: 'sugestoes' }, faltam.map((s) => h('button', { k: s.nome, onclick: () => mudar(() => e.habitos.push(novoHabito(s)), `${s.nome}: ${quais(s.dias)}`) }, icone(s.icone), s.nome)))) : null,
    ativos || tudo.length ? h('section', { k: 'marcar' },
      h('div', { className: 'placar' }, h('span', { className: 'grande' }, rola(ok), h('small', {}, ` de ${plural(lista.length, 'feito', 'feitos')}`)),
        h('span', { className: 'sub' }, [nao && `${nao} não ${nao === 1 ? 'feito' : 'feitos'}`, falta && `${falta} sem marcar`].filter(Boolean).join(', ') || (lista.length ? 'Tudo marcado' : 'Nada para este dia'))),
      barra(lista.length ? ok / lista.length : 0),
      N.pausa(e, dia) ? h('p', { className: 'suave', k: 'pausa' }, `${N.pausa(e, dia).nome}: nada é cobrado até ${curta(N.pausa(e, dia).ate)}.`) : null,
      tudo.length ? h('ul', { className: 'marcas' }, tudo.map(linhaRotina)) : null,
      resto.length && (ok || nao || dia !== hj) ? h('button', { k: 'resto', className: 'borda', onclick: () => mudar(() => { const f = (e.feitos[dia] ??= {}); for (const x of resto) f[x.h.id] = 0; }, `${plural(resto.length, 'item marcado', 'itens marcados')} como não feito`) }, `Não fiz ${resto.length === 1 ? 'o que falta' : `os ${resto.length} que faltam`}`) : null,
      h('p', { className: 'copia', k: 'copia' }, copiaRotina())) : null,
    secaoHorarios(),
    historico(hj),
  ];
}
function anotarDia(x, v) {
  const f = e.feitos[dia]?.[x.id];
  if (v && f !== v) navigator.vibrate?.(9);
  mudar(() => { const y = (e.feitos[dia] ??= {}); if (y[x.id] === v) delete y[x.id]; else y[x.id] = v; if (!Object.keys(y).length) delete e.feitos[dia]; });
}
// marcar o último item do checklist conclui o hábito; desmarcar um item o reabre
function anotarItem(x, item) {
  mudar(() => {
    const y = (e.feitos[dia] ??= {}), k = `${x.id}:${item.id}`;
    if (y[k]) delete y[k]; else y[k] = 1;
    if (x.itens.every((i) => y[`${x.id}:${i.id}`])) y[x.id] = 1; else if (y[x.id] && !y[k]) delete y[x.id];
    if (!Object.keys(y).length) delete e.feitos[dia];
  });
}
function linhaRotina({ h: x, ok, nao, n, itens, parado }) {
  const auto = x.tipo !== 'manual', seq = N.sequencia(e, x, treino), veio = e.movidos.find((m) => m.h === x.id && m.para === dia && m.de !== dia);
  const det = [N.flexivel(x) ? naConta(x, n) : null, auto ? (ok ? 'marcado sozinho' : x.tipo === 'estudo' ? `${N.minutosNoDia(e, dia)} de ${N.minAlvo(e, x, dia)} min` : x.tipo === 'refeicoes' ? 'marca com as quatro refeições' : N.flexivel(x) ? null : 'marca sozinho') : nao ? 'não feito' : itens != null && !ok ? `${itens} de ${x.itens.length} itens` : N.flexivel(x) ? null : seq > 1 ? `${seq} seguidas` : ok ? 'feito' : null, parado && 'em pausa', veio && `era ${quando(veio.de)}`].filter(Boolean).join(', ');
  const bt = (v, ic, rot, on) => h('button', { className: 'marca-bt ' + (v ? 'sim' : 'nao'), 'aria-pressed': String(on), 'aria-label': `${x.nome}: ${rot}`, onclick: () => anotarDia(x, v) }, icone(ic));
  return h('li', { k: x.id, className: ok ? 'feita' : nao ? 'nao' : '' },
    h('button', { className: 'marca-nome', 'aria-label': `${x.nome}: ${x.itens?.length ? 'ver itens' : 'opções'}`, 'aria-expanded': String(aberto === x.id), onclick: () => { aberto = aberto === x.id ? null : x.id; desenhar(); } }, icone(iconeDe(x)), h('span', {}, x.nome, det ? h('small', {}, det[0].toUpperCase() + det.slice(1)) : null)),
    auto ? h('button', { className: 'marca-bt' + (ok ? ' sim' : ''), 'aria-pressed': ok ? 'true' : null, 'aria-label': `${x.nome}: ${ok ? 'feito' : 'abrir'}`, onclick: () => ir(DESTINO[x.tipo]) }, icone(ok ? 'check' : 'arrow-up-right'))
      : [bt(0, 'x', 'não fiz', nao), bt(1, 'check', 'fiz', ok)],
    aberto === x.id ? h('div', { className: 'dentro', k: 'dentro' },
      x.itens?.length ? h('div', { className: 'plano' }, x.itens.map((i) => h('label', { k: i.id }, h('input', { type: 'checkbox', checked: !!e.feitos[dia]?.[`${x.id}:${i.id}`], onchange: () => anotarItem(x, i) }), h('span', {}, h('b', {}, i.nome))))) : null,
      h('div', { className: 'par-bt' }, h('button', { className: 'leve', onclick: () => editarHabito(x) }, 'Editar'), N.flexivel(x) || ok ? null : h('button', { className: 'leve', onclick: () => mudarDia(x) }, 'Fazer em outro dia'))) : null);
}
function historico(hj) {
  const ds = Array.from({ length: HIST }, (_, i) => N.soma(hj, i - HIST + 1));
  const l = e.habitos.filter((x) => !x.ate || x.ate > ds[0]).map((x) => ({ x, s: ds.map((d) => N.situacao(e, x, d, treino)) })).filter((r) => r.s.some((s, i) => s && (s !== 'vazio' || i < HIST - 1)));
  if (!l.length) return null;
  return h('section', { k: 'hist', className: 'hist' }, h('div', {}, h('h2', {}, `Últimos ${HIST} dias`), h('p', { className: 'legenda' }, h('span', {}, h('i', { className: 'feito' }), 'fiz'), h('span', {}, h('i', { className: 'nao' }), 'não fiz'), h('span', {}, h('i', { className: 'vazio' }), 'sem marcar'))),
    h('ul', {}, l.map(({ x, s }) => {
      const f = s.filter((v) => v === 'feito').length, t = s.filter((v, i) => v && (v !== 'vazio' || i < HIST - 1)).length;
      return h('li', { k: x.id, 'aria-label': `${x.nome}: ${f} de ${t} dias` }, h('span', {}, h('b', {}, x.nome), h('small', {}, N.flexivel(x) ? plural(f, 'vez', 'vezes') : `${f} de ${t}`)), h('span', { className: 'casas', 'aria-hidden': 'true' }, s.map((v, i) => h('i', { className: v ?? '', title: curta(ds[i]) }))));
    })));
}
function copiaRotina() {
  const l = T.estado(), r = l?.rotina;
  if (!l) return 'Guardado só neste aparelho. Ligue a cópia no GitHub em Ajustes.';
  if (r?.erro) return r.codigo === 'offline' ? 'Guardado neste aparelho. Vai para o GitHub quando a internet voltar.' : `Guardado só neste aparelho: ${r.erro}.`;
  return rotinaEspera || rotinaVez ? 'Salvando no GitHub…' : r?.em ? `Salvo no GitHub ${horaDe(r.em)}.` : 'Guardado neste aparelho.';
}
function pedirArquivo() {
  const i = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { const f = i.files[0]; i.remove(); if (f) importarArquivo(f); } });
  document.body.append(i); i.click();
}
// guarda o identificador de quem continua com o mesmo nome, para o histórico do item não se perder
function lerItens(t, antes = []) {
  const l = [...new Set(t.split('\n').map((x) => x.trim().slice(0, 80)).filter(Boolean))];
  return l.length ? l.map((nome) => ({ id: antes?.find((i) => i.nome === nome)?.id ?? N.novoId().slice(0, 8), nome })) : null;
}
function editarHabito(x) {
  const nome = texto(x?.nome, { required: true, placeholder: 'Ex.: Lavar a louça' });
  const caixas = [1, 2, 3, 4, 5, 6, 0].map((d) => h('label', {}, h('input', { type: 'checkbox', value: d, checked: x?.vezes ? !!x.prefere?.includes(d) : x ? x.dias.includes(d) : true }), h('span', { title: DIA[d] }, DIA1[d])));
  const atual = x && ESCOLHAS.includes(x.icone) ? x.icone : null;
  const desenhos = h('fieldset', { className: 'desenhos' }, h('legend', {}, 'Ícone'), h('div', {}, ESCOLHAS.map((n) => h('label', {}, h('input', { type: 'radio', name: 'ic', value: n, checked: n === atual, 'aria-label': n }), h('span', {}, icone(n))))));
  const min = numero(x?.porMateria ? null : x?.min ?? 30), cMin = campo('Minutos no dia', min, 'Em branco, vale o que está previsto nas matérias para cada dia.');
  const itens = area_(x?.itens?.map((i) => i.nome).join('\n'), { rows: 4, placeholder: 'Um item por linha (opcional)' }), cItens = campo('Checklist', itens);
  const tipo = escolha(Object.entries(N.TIPOS), x?.tipo ?? 'manual', () => ver());
  const cDias = h('fieldset', { className: 'dias' }, h('legend', {}, 'Dias'), caixas), vezes = numero(x?.vezes ?? 3), cVezes = campo('Vezes por semana', vezes, 'Conta em qualquer dia, de segunda a domingo. Os dias marcados acima são só os preferidos.');
  const mesVezes = numero(x?.mesVezes ?? 2), cMesVezes = campo('Vezes por mês', mesVezes, 'Conta em qualquer dia do mês.'), diaMes = numero(x?.diaMes ?? 1), cDiaMes = campo('Dia do mês', diaMes, 'Use 31 para o último dia. Mês mais curto usa o último dia que tiver.');
  const lemb = h('input', { type: 'time', value: x?.lembrete?.hora ?? '' }), cLemb = campo('Lembrete', lemb, 'Opcional. O aviso toca pela agenda do celular: veja Lembretes, em Ajustes.');
  const mes = escolha([...[1, 2, 3, 4].map((n) => [n, `${n}ª vez no mês`]), [5, 'última vez no mês']], x?.mes ?? 1), cMes = campo('Qual delas', mes, 'Ex.: sábado, 1ª vez no mês = primeiro sábado.');
  const quandoFaz = escolha([['dias', 'Em dias certos da semana'], ['vezes', 'Algumas vezes por semana, em qualquer dia'], ['mes', 'Uma vez por mês, num dia da semana'], ['diaMes', 'Uma vez por mês, num dia certo'], ['mesVezes', 'Algumas vezes por mês, em qualquer dia']], x?.vezes ? 'vezes' : x?.mesVezes ? 'mesVezes' : x?.diaMes ? 'diaMes' : x?.mes ? 'mes' : 'dias', () => { ver(); if (quandoFaz.value === 'mes') caixas.forEach((c) => { c.firstChild.checked = c.firstChild.value === '6'; }); });
  const ver = () => { cMin.hidden = tipo.value !== 'estudo'; cItens.hidden = tipo.value !== 'manual'; cDias.firstChild.textContent = quandoFaz.value === 'vezes' ? 'Dias preferidos' : 'Dias'; cVezes.hidden = quandoFaz.value !== 'vezes'; cMes.hidden = quandoFaz.value !== 'mes'; cMesVezes.hidden = quandoFaz.value !== 'mesVezes'; cDiaMes.hidden = quandoFaz.value !== 'diaMes'; cDias.hidden = ['mesVezes', 'diaMes'].includes(quandoFaz.value); };
  ver();
  const comeca = x?.desde > N.hoje() ? h('input', { type: 'date', value: x.desde, min: N.hoje(), required: true }) : null;
  janela(x ? 'Editar hábito' : 'Novo hábito', [campo('Nome', nome), campo('Quando', quandoFaz), cDias, cVezes, cMes, cDiaMes, cMesVezes, comeca && campo('Começa em', comeca), desenhos, campo('Como marca', tipo), cMin, cItens, cLemb], {
    salvar: () => {
      const flex = quandoFaz.value === 'vezes', marcados = caixas.map((c) => c.firstChild).filter((c) => c.checked).map((c) => Number(c.value)), dias = flex || cDias.hidden ? TODOS : marcados, m = lerNum(min.value), vz = lerNum(vezes.value), mv = cMesVezes.hidden ? null : lerNum(mesVezes.value), dm = cDiaMes.hidden ? null : lerNum(diaMes.value);
      if (!nome.value.trim()) return 'Escreva o nome do hábito.';
      if (!dias.length) return 'Escolha pelo menos um dia.';
      if (flex && !(Number.isInteger(vz) && vz >= 1 && vz <= 7)) return 'Informe quantas vezes por semana, de 1 a 7.';
      if (!cMesVezes.hidden && !(Number.isInteger(mv) && mv >= 1 && mv <= 28)) return 'Informe quantas vezes por mês, de 1 a 28.';
      if (!cDiaMes.hidden && !(Number.isInteger(dm) && dm >= 1 && dm <= 31)) return 'Informe o dia do mês, de 1 a 31.';
      if (lemb.value && flex && !(marcados.length)) return 'Para ter lembrete, marque os dias preferidos.';
      if (lemb.value && mv) return 'O lembrete precisa de um dia certo. Escolha outra frequência ou deixe o lembrete em branco.';
      if (tipo.value === 'estudo' && m != null && !(m >= 1 && m <= 1440)) return 'Informe os minutos, de 1 a 1440.';
      const v = { nome: nome.value.trim(), dias, vezes: flex ? vz : null, mes: quandoFaz.value === 'mes' ? Number(mes.value) : null, mesVezes: mv, diaMes: dm, lembrete: lemb.value ? { hora: lemb.value, ligado: x?.lembrete?.ligado ?? true } : null, tipo: tipo.value, prefere: flex && marcados.length && marcados.length < 7 ? marcados : null, porMateria: tipo.value === 'estudo' && m == null, itens: cItens.hidden ? x?.itens ?? null : lerItens(itens.value, x?.itens), min: tipo.value === 'estudo' && m != null ? Math.round(m) : x?.min ?? 30, icone: desenhos.querySelector(':checked')?.value ?? iconeDe({ nome: nome.value }) };
      if (comeca) { if (!C.isDate(comeca.value)) return 'Escolha quando o hábito começa.'; v.desde = comeca.value; }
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
    sub(T.estado()?.erro && T.estado().codigo !== 'offline' ? 'Sem cópia no GitHub. Veja em Ajustes.' : treino.aberto ? 'Em andamento' : `${ult.nome || 'Treino'}, ${quando(ult.dia)}`));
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
const daSemana = (mat) => N.minutosEntre(e, N.semana(N.hoje()), N.hoje(), mat);
const ativas = () => e.materias.filter((m) => !m.arquivada);
const alvoSemana = () => N.alvoSemana(e);
function cartaoEstudo() {
  const alvo = alvoSemana(), n = daSemana();
  return cartao('c-estudo', 'estudo', 'Estudo', ativas().length || n || alvo
    ? [h('span', { className: 'grande' }, rola(horas(n))), alvo ? barra(n / alvo) : null,
      sub(e.cronometro ? 'Cronômetro ligado' : N.minutosNoDia(e, N.hoje()) ? `${horas(N.minutosNoDia(e, N.hoje()))} hoje` : alvo ? `de ${horas(alvo)} na semana` : 'nesta semana')]
    : sub('Cadastre o que você quer estudar neste ano.'));
}
const ESTADO = { rascunho: 'Rascunho', concluida: 'Concluída', futura: 'Não iniciada', encerrada: 'Prazo encerrado', ritmo: 'No ritmo', margem: 'Dentro da margem', atras: 'Abaixo do plano', acompanha: 'Acompanhando', 'sem-dados': 'Sem dados ainda', aberta: 'Não iniciada', andando: 'Em andamento', venceu: 'Passou do prazo', adiada: 'Adiada', cancelada: 'Cancelada' };
function cartaoMetas() {
  const hj = N.hoje(), l = e.metas.map((m) => ({ m, a: N.andamento(m, ctx()) })).filter((x) => ['ritmo', 'margem', 'atras', 'sem-dados', 'acompanha'].includes(x.a.estado)).sort((x, y) => (x.a.pct - (x.a.tempo ?? 0)) - (y.a.pct - (y.a.tempo ?? 0))).slice(0, 2);
  const acao = e.metas.filter((m) => m.fonte === 'acao' && !m.rascunho && ['aberta', 'andando', 'venceu', 'futura'].includes(N.andamento(m, ctx()).estado) && m.fim <= N.soma(hj, 14)).sort((a, b) => (a.fim < b.fim ? -1 : 1))[0];
  return cartao('c-metas', 'metas', 'Metas', l.length ? l.map(({ m, a }) => h('span', { k: m.id, className: 'mini' }, h('span', {}, h('span', {}, m.nome), h('b', {}, rola(Math.floor(a.pct * 100)), '%')), subida(m, a)))
    : acao ? null : sub(e.metas.length ? 'Nenhuma meta em andamento agora.' : 'Escreva sua primeira meta do ano.'), acao ? sub(`${acao.fim < hj ? 'Venceu' : 'Vence'} ${quando(acao.fim)}: ${acao.nome}`) : null);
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
    a.tempo == null || a.estado === 'futura' || a.estado === 'concluida' || a.estado === 'sem-dados' ? null : h('i', { className: 'bandeira', css: { '--p': a.tempo * CUME, '--y': p.alt(a.tempo) }, title: 'Onde você deveria estar hoje' }), h('i', { className: 'voce' }));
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
  const mats = ativas(), cr = e.cronometro, ini = N.semana(N.hoje()), alvo = alvoSemana(), n = daSemana();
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
    h('section', { k: 'sem' }, h('div', { className: 'topo' }, h('h2', {}, 'Semana'), h('button', { className: 'leve', onclick: editarAlvo }, alvo ? `Alvo: ${horas(alvo)}` : e.horasDesde > N.hoje() && (e.horasSemana || mats.some((m) => m.horas)) ? `Alvo a partir de ${curta(e.horasDesde)}` : N.pausa(e, N.hoje()) ? 'Em pausa' : 'Definir alvo')), h('div', { className: 'grafico' }, porDia.map((m, i) => h('div', { className: i === hj ? 'hoje' : '', 'aria-label': `${DIA[(i + 1) % 7]}: ${horas(m)}` }, h('small', {}, m ? horas(m) : ''), h('i', {}, h('u', { css: { '--p': m / topo } })), h('span', {}, DIA1[(i + 1) % 7]))))),
    mats.length ? h('section', { k: 'mats' }, h('div', { className: 'topo' }, h('h2', {}, 'Matérias'), h('button', { className: 'redondo', 'aria-label': 'Nova matéria', onclick: () => editarMateria() }, icone('plus'))),
      h('ul', { className: 'lista' }, areasDe(mats).map(({ m, temas }) => { const x = daSemana(m.id), al = N.alvoMateria(e, m); return h('li', { k: m.id }, h('button', { onclick: () => editarMateria(m) }, h('span', { className: 'par' }, h('span', {}, m.nome, m.agenda ? h('small', {}, diasAgenda(m.agenda)) : null), h('span', {}, al ? `${horas(x)} de ${horas(al)}` : horas(x))), al ? barra(x / al) : null),
        temas.length ? h('ul', { className: 'temas' }, temas.map((s) => { const v = N.minutosEntre(e, s.cargaDe ?? '0000', s.cargaAte ?? '9999', s.id); return h('li', { k: s.id }, h('button', { onclick: () => editarMateria(s) }, h('span', { className: 'par' }, h('span', {}, s.nome, s.cargaAte ? h('small', {}, `até ${curta(s.cargaAte)}`) : null), h('span', {}, s.carga ? `${horas(v)} de ${num(s.carga)}h` : horas(v))))); })) : null); })),
      mats.some((m) => m.horas) ? h('button', { className: 'leve', onclick: ajustarSemana }, e.semanas[ini] ? 'Divisão desta semana ajustada. Mudar' : 'Mudar a divisão só desta semana') : null) : null,
    historicoEstudo(),
    e.estudos.length ? h('section', { k: 'regs' }, h('h2', {}, 'Últimos registros'), h('ul', { className: 'lista' }, [...e.estudos].sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : b.criado - a.criado)).slice(0, 10).map((x) => h('li', { k: x.id }, h('button', { onclick: () => registrar(x, true) }, h('span', { className: 'par' }, h('span', {}, nomeMat(x.materia), x.nota || PRATICA[x.tipo] ? h('small', {}, [PRATICA[x.tipo], x.nota].filter(Boolean).join(': ')) : null), h('span', {}, horas(x.min), h('small', {}, quando(x.dia))))))))) : null,
  ];
}
const PRATICA = { exercicio: 'Exercícios', projeto: 'Projeto prático' };
const diasAgenda = (a) => [1, 2, 3, 4, 5, 6, 0].filter((d) => a[d]).map((d) => `${DIA[d].slice(0, 3)} ${horas(Math.round(a[d] * 60))}`).join(', ');
// áreas com os temas dentro; tema cuja área saiu da lista aparece sozinho
const areasDe = (mats) => mats.filter((m) => !m.pai || !mats.some((p) => p.id === m.pai)).map((m) => ({ m, temas: mats.filter((s) => s.pai === m.id) }));
let verEst = 'semanas';
function historicoEstudo() {
  if (!e.estudos.length) return null;
  const hj = N.hoje(), ano = hj.slice(0, 4), somaDias = (de, ate) => { let s = 0; for (let d = de; d <= ate; d = N.soma(d, 1)) s += N.previstoNoDia(e, d); return s; };
  const linhas = verEst === 'dias' ? Array.from({ length: 14 }, (_, i) => N.soma(hj, -i)).map((d) => [quando(d), N.minutosNoDia(e, d), N.previstoNoDia(e, d)])
    : verEst === 'semanas' ? Array.from({ length: 8 }, (_, i) => N.soma(N.semana(hj), -7 * i)).map((s, i) => [i ? `${curta(s)} a ${curta(N.soma(s, 6))}` : 'Esta semana', N.minutosEntre(e, s, N.soma(s, 6)), N.alvoSemana(e, s)])
    : verEst === 'meses' ? Array.from({ length: Number(hj.slice(5, 7)) }, (_, i) => Number(hj.slice(5, 7)) - i).map((m) => { const mk = `${ano}-${String(m).padStart(2, '0')}`, fim = `${mk}-${C.daysIn(mk)}`; return [MES[m - 1], N.minutosEntre(e, mk + '-01', fim), somaDias(mk + '-01', fim)]; })
    : areasDe(e.materias).flatMap(({ m, temas }) => [[m.nome, N.minutosEntre(e, ano + '-01-01', hj, m.id), 0], ...temas.map((s) => ['  ' + s.nome, N.minutosEntre(e, ano + '-01-01', hj, s.id), 0])]);
  return h('section', { k: 'histo' }, h('div', { className: 'topo' }, h('h2', {}, 'Histórico'), h('span', { className: 'sub' }, `${horas(N.minutosEntre(e, ano + '-01-01', hj))} em ${ano}`)),
    segmento([['dias', 'Dias'], ['semanas', 'Semanas'], ['meses', 'Meses'], ['materias', 'Matérias']], verEst, (v) => { verEst = v; desenhar(); }, 'Agrupar por'),
    h('ul', { className: 'lista' }, linhas.filter((l) => l[1] || l[2]).map(([n, v, p]) => h('li', { k: n }, h('div', { className: 'limite' }, h('span', { className: 'par' }, h('span', { className: n.startsWith('  ') ? 'suave' : '' }, n.trim()), h('span', {}, p ? `${horas(v)} de ${horas(p)}` : horas(v))), p ? barra(v / p) : null)))));
}
// semana de prova ou entrega: muda a divisão sem mexer no alvo de sempre
function ajustarSemana() {
  const ini = N.semana(N.hoje()), l = areasDe(ativas()).map(({ m }) => ({ m, c: numero(e.semanas[ini] ? e.semanas[ini][m.id] ?? 0 : m.horas || 0) }));
  janela('Só esta semana', [h('p', { className: 'suave' }, `De ${curta(ini)} a ${curta(N.soma(ini, 6))}. Na próxima, volta ao normal.`), l.map(({ m, c }) => campo(`${m.nome} (horas)`, c))], {
    salvar: () => { const v = l.map(({ m, c }) => [m.id, lerNum(c.value) ?? 0]); if (v.some(([, x]) => !(x >= 0 && x <= 100))) return 'Informe as horas, de 0 a 100.'; mudar(() => { e.semanas[ini] = Object.fromEntries(v); }, 'Vale só para esta semana'); },
    rotuloExcluir: 'Voltar ao normal', excluir: e.semanas[ini] && (() => mudar(() => { delete e.semanas[ini]; })),
  });
}
function editarAlvo() {
  const soma = C.sum(ativas(), (m) => m.horas), hs = numero(e.horasSemana || null, { placeholder: '7' });
  janela('Alvo da semana', campo('Horas de estudo por semana', hs, soma ? `As matérias já somam ${num(soma)}h. O maior dos dois valores é usado.` : 'O total, mesmo antes de dividir entre as matérias.'), {
    salvar: () => { const n = lerNum(hs.value) ?? 0; if (!(n >= 0 && n <= 100)) return 'Informe as horas por semana, de 0 a 100.'; mudar(() => { e.horasSemana = n; e.horasDesde = null; }); },
  });
}
function parar() {
  const cr = e.cronometro, min = Math.max(1, Math.round((Date.now() - cr.inicio) / 60000));
  registrar({ id: 'cr-' + cr.inicio, materia: cr.materia, min, dia: C.dateKey(new Date(cr.inicio)) }, false, min > 240 ? 'O cronômetro ficou ligado por mais de 4 horas. Confira o tempo antes de salvar.' : null);
}
function registrar(x, existente, dica) {
  const mats = e.materias.filter((m) => !m.arquivada || m.id === x.materia);
  const mat = escolha(mats.map((m) => [m.id, m.nome]), x.materia), min = numero(x.min, { required: true, placeholder: '45' });
  const d = h('input', { type: 'date', value: x.dia ?? N.hoje(), max: N.hoje(), required: true }), nota = texto(x.nota, { maxLength: 140, placeholder: 'O que você estudou (opcional)' });
  const tipo = escolha([['estudo', 'Estudo'], ...Object.entries(PRATICA)], x.tipo ?? 'estudo');
  let avisei = false;
  janela(existente ? 'Editar registro' : 'Registrar estudo', [campo('Matéria', mat), campo('Minutos', min, dica), campo('Dia', d), campo('O que foi', tipo), campo('Anotação', nota)], {
    salvar: () => {
      const m = lerNum(min.value);
      if (!(m >= 1 && m <= 1440)) return 'Informe os minutos, de 1 a 1440.';
      if (!C.isDate(d.value) || d.value > N.hoje()) return 'Escolha um dia até hoje.';
      const v = { materia: mat.value, min: Math.round(m), dia: d.value, tipo: tipo.value, nota: nota.value.trim() };
      // a mesma sessão não entra duas vezes: nem pelo cronômetro, nem digitada depois dele
      const igual = !existente && !avisei && e.estudos.find((y) => y.dia === v.dia && y.materia === v.materia && Math.abs(y.min - v.min) <= 5);
      if (igual) { avisei = true; return `Já há ${horas(igual.min)} desta matéria nesse dia. Se for outra sessão, toque em salvar de novo.`; }
      mudar(() => {
        if (existente) Object.assign(x, v);
        else { if (!e.estudos.some((y) => y.id === x.id)) e.estudos.push({ id: x.id ?? N.novoId(), criado: Date.now(), ...v }); if (x.min) e.cronometro = null; }
      }, existente ? 'Registro atualizado' : `${horas(v.min)} registrados`);
    },
    excluir: existente && (async () => (await confirmar('Excluir este registro?', 'O tempo sai das suas horas de estudo.', 'Excluir')) && mudar(() => { e.estudos = e.estudos.filter((y) => y !== x); }, 'Registro excluído')),
  });
}
function editarMateria(m) {
  const nome = texto(m?.nome, { required: true, placeholder: 'Ex.: Inglês' }), hs = numero(m?.horas || null, { placeholder: '3' });
  const areas = ativas().filter((x) => x !== m && !x.pai), pai = escolha([['', 'É uma área própria'], ...areas.map((x) => [x.id, `Tema de ${x.nome}`])], m?.pai ?? '', () => ver());
  const porDia = [1, 2, 3, 4, 5, 6, 0].map((d) => numero(m?.agenda?.[d] || null, { 'aria-label': `Horas ${DIA[d]}`, placeholder: '0' }));
  const cDias = h('details', { className: 'depois', open: !!m?.agenda }, h('summary', {}, 'Horas em cada dia'), h('p', { className: 'suave' }, 'Opcional. Se preencher, a soma vira o alvo da semana.'), h('div', { className: 'sete' }, porDia.map((c, i) => h('label', {}, h('span', {}, DIA1[(i + 1) % 7]), c))));
  const carga = numero(m?.carga, { placeholder: '20' }), ate = dataDe(m?.cargaAte), cCarga = h('div', { className: 'dois' }, campo('Carga total (h)', carga), campo('Até', ate)), cHs = campo('Horas por semana', hs, 'Deixe em branco se não quiser um alvo semanal.');
  const temTemas = m && e.materias.some((x) => x.pai === m.id), cPai = campo('Onde fica', pai);
  const ver = () => { cHs.hidden = cDias.hidden = !!pai.value; cCarga.hidden = !pai.value; cPai.hidden = !areas.length || temTemas; };
  ver();
  janela(m ? 'Editar matéria' : 'Nova matéria', [campo('Nome', nome), cPai, cHs, cDias, cCarga], {
    salvar: () => {
      const d7 = porDia.map((c) => lerNum(c.value) ?? 0), somaDias = C.sum(d7), agenda = !pai.value && somaDias ? [d7[6], ...d7.slice(0, 6)] : null, n = pai.value ? 0 : agenda ? somaDias : lerNum(hs.value) ?? 0, cg = pai.value ? lerNum(carga.value) : null;
      if (!nome.value.trim()) return 'Escreva o nome da matéria.';
      if (d7.some((x) => !(x >= 0 && x <= 24))) return 'As horas de cada dia vão de 0 a 24.';
      if (!(n >= 0 && n <= 100)) return 'Informe as horas por semana, de 0 a 100.';
      if (cg != null && !(cg > 0 && cg <= 2000)) return 'Confira a carga total, em horas.';
      const v = { nome: nome.value.trim(), horas: n, agenda, pai: pai.value || null, carga: cg, cargaAte: pai.value ? ate.value || null : null };
      mudar(() => { if (m) Object.assign(m, v); else e.materias.push({ id: N.novoId(), ...v }); });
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
const soNum = (m, v) => (v == null ? '—' : m.fonte === 'reserva' ? reais(Math.round(v * 100)) : m.fonte === 'tempo5k' ? minSeg(v) : num(v, ['peso', 'distancia'].includes(m.fonte) ? 2 : 1));
const valorTxt = (m, v) => { const u = m.fonte === 'manual' ? m.unidade : m.fonte === 'reserva' ? '' : N.FONTES[m.fonte].unidade; return soNum(m, v) + (u && v != null ? ' ' + u : ''); };
const alvoTxt = (m, v) => (m.estrita && v === m.alvo ? (N.desce(m) ? 'abaixo de ' : 'acima de ') : '') + valorTxt(m, v);
const textoFolga = (m, a) => (a.folga >= 0 ? `Ainda cabem ${valorTxt(m, Math.floor(a.folga))} de imprevisto até ${curta(m.fim)}.` : `No calendário atual faltariam ${valorTxt(m, Math.ceil(-a.folga))}. Vale rever o alvo ou os dias.`);
function telaMetas() {
  const l = e.metas.map((m) => ({ m, a: N.andamento(m, ctx()) })), ano = N.hoje().slice(0, 4), diaAno = N.dias(`${ano}-01-01`, N.hoje()) + 1, tot = N.dias(`${ano}-01-01`, `${ano}-12-31`) + 1;
  cena?.progresso(.99, 0, 0);
  const grupos = [['Em andamento', ['ritmo', 'margem', 'atras', 'acompanha', 'sem-dados']], ['Começam depois', ['futura']], ['A definir', ['rascunho']], ['Concluídas', ['concluida']], ['Prazo encerrado', ['encerrada']]], acoes = l.filter((x) => x.m.fonte === 'acao' && !x.m.rascunho), abertas = acoes.filter((x) => !['concluida', 'cancelada'].includes(x.a.estado)).sort((x, y) => (x.m.fim < y.m.fim ? -1 : 1)), fechadas = acoes.filter((x) => !abertas.includes(x));
  return [
    h('header', { className: 'cab cume', k: 'cab' }, h('div', {}, h('h1', {}, 'Metas'), h('p', {}, tot === diaAno ? `Último dia de ${ano}` : `Dia ${diaAno} de ${tot} em ${ano}`)), h('button', { className: 'redondo vidro', 'aria-label': 'Nova meta', onclick: () => editarMeta() }, icone('plus'))),
    h('div', { className: 'atalhos', k: 'atalhos' }, [['trimestre', 'Trimestres', 'flag'], ['trabalho', 'Trabalho', 'briefcase'], ['dinheiro', 'Dinheiro', 'wallet']].map(([a, t, ic]) => h('button', { k: a, className: 'vidro', onclick: () => ir(a) }, icone(ic), t))),
    visaoGeral(l),
    !l.length ? h('section', { className: 'vazio', k: 'vazio' }, h('p', {}, 'Uma meta pode subir sozinha com seus treinos, horas de estudo, hábitos, peso ou reserva. Ou você mesmo atualiza o número.'), h('button', { className: 'cheio', onclick: () => editarMeta() }, 'Nova meta'))
      : l.every((x) => x.a.estado === 'rascunho') ? null : h('p', { className: 'chave', k: 'chave' }, h('span', {}, h('i', { className: 'voce' }), 'onde você está'), h('span', {}, h('i', { className: 'bandeira' }), 'onde deveria estar hoje')),
    ...grupos.flatMap(([nome, est], i) => { const g = l.filter((x) => est.includes(x.a.estado) && !acoes.includes(x)); return [g.length ? h('section', { k: nome }, h('h2', {}, nome), g.map(cartaoMeta)) : null, i === 0 && abertas.length ? h('section', { k: 'acoes' }, h('h2', {}, 'Ações com prazo'), abertas.map((x) => cartaoAcao(x.m))) : null]; }),
    fechadas.length ? h('section', { k: 'fechadas' }, h('h2', {}, 'Ações encerradas'), fechadas.map((x) => cartaoAcao(x.m))) : null,
  ];
}
// ação: não tem percentual, só a situação que a pessoa informa
function cartaoAcao(m) {
  const a = N.andamento(m, ctx()), s = escolha(Object.entries(N.SITUACOES), m.situacao ?? 'nao_iniciada', () => { const v = s.value; mudar(() => { m.situacao = v; m.situacaoEm = N.hoje(); }, `${m.nome}: ${N.SITUACOES[v].toLowerCase()}`); });
  s.setAttribute('aria-label', `Situação de ${m.nome}`);
  return h('article', { className: 'meta acao', k: m.id }, h('button', { className: 'meta-topo', 'aria-label': `Editar ${m.nome}`, onclick: () => editarMeta(m) }, h('h3', {}, m.nome), h('span', { className: 'estado ' + (a.estado === 'venceu' ? 'atras' : a.estado === 'concluida' ? 'concluida' : '') }, a.estado === 'venceu' ? 'Venceu' : `até ${curta(m.fim)}`)),
    m.nota ? h('p', { className: 'sub nota' }, m.nota) : null, h('span', { className: 'seletor', k: 's' + (m.situacao ?? '') }, s, icone('caret-right')));
}
function cartaoMeta({ m, a }) {
  const ref = m.fonte === 'rotina' ? e.habitos.find((x) => x.id === m.ref)?.nome : m.fonte === 'estudo' && m.ref ? nomeMat(m.ref) : null;
  if (m.rascunho) {
    const falta = [m.alvo == null && 'o número', !(m.inicio && m.fim) && 'o prazo'].filter(Boolean).join(' e ');
    return h('article', { className: 'meta rascunho', k: m.id }, h('button', { className: 'meta-topo', onclick: () => editarMeta(m) }, h('h3', {}, m.nome), h('span', { className: 'estado' }, 'Definir')),
      h('p', { className: 'sub' }, [falta ? `Falta ${falta}` : 'Pronta para começar: desligue o rascunho', m.nota].filter(Boolean).join('. ')));
  }
  const desce = N.desce(m), td = N.tendencia(m, ctx()), correndo = ['ritmo', 'margem', 'atras'].includes(a.estado), onde = { corrida: 'corpo', distancia: 'corpo', tempo5k: 'corpo', peso: 'corpo', alimentacao: 'comida', musculacao: 'treino', treinos: 'treino', estudo: 'estudo', reserva: 'dinheiro' }[m.fonte];
  return h('article', { className: 'meta', k: m.id },
    h('button', { className: 'meta-topo', 'aria-label': `Editar ${m.nome}`, onclick: () => editarMeta(m) }, h('h3', {}, m.nome), h('span', { className: 'estado ' + a.estado }, ESTADO[a.estado])),
    subida(m, a, true),
    h('div', { className: 'meta-base' },
      h('p', { className: 'grande' }, rola(desce ? valorTxt(m, a.valor) : soNum(m, a.valor)), h('small', {}, desce || m.estrita ? ` alvo ${alvoTxt(m, m.alvo)}` : ` de ${valorTxt(m, m.alvo)}`)),
      onde ? h('button', { className: 'borda', onclick: () => ir(onde) }, 'Abrir') : null,
      m.fonte === 'manual' ? h('button', { className: 'borda', onclick: () => {
        const v = numero(a.valor, { required: true });
        janela(m.nome, campo(`Valor atual${m.unidade ? ` (${m.unidade})` : ''}`, v), { salvar: () => { const n = lerNum(v.value); if (n == null || Number.isNaN(n)) return 'Informe um número.'; mudar(() => { m.valor = n; }, 'Meta atualizada'); } });
      } }, 'Atualizar') : null),
    correndo && a.esperado != null ? h('p', { className: 'sub' }, `Plano: ${valorTxt(m, a.esperado)}. ${Math.abs(a.diferenca) < .05 ? 'Você está em dia.' : (desce ? a.diferenca < 0 : a.diferenca > 0) ? `Você está ${valorTxt(m, Math.abs(a.diferenca))} à frente.` : `Faltam ${valorTxt(m, Math.abs(a.diferenca))}.`}`) : null,
    h('p', { className: 'sub' }, a.estado === 'futura' ? `Começa ${quando(m.inicio)}` : a.proximo && a.estado !== 'concluida' && a.proximo.dia < m.fim ? `Próximo marco: ${valorTxt(m, a.proximo.valor)} até ${curta(a.proximo.dia)}` : `Até ${curta(m.fim)}/${m.fim.slice(0, 4)}`),
    h('details', { className: 'mais', k: 'mais' }, h('summary', {}, 'Detalhes'),
      correndo && a.folga != null ? h('p', { className: 'sub' }, textoFolga(m, a)) : null,
      td ? h('p', { className: 'sub' }, td.porSemana != null ? `Tendência: ${comSinal(td.porSemana, (v) => num(v, 2))} kg por semana.` : `No ritmo das últimas semanas, chega a ${valorTxt(m, Math.round(td.projecao))}.`) : null,
      h('p', { className: 'sub' }, [a.base != null && desce && `Partida: ${valorTxt(m, a.base)}`, `De ${curta(m.inicio)} a ${curta(m.fim)}/${m.fim.slice(0, 4)}`, ref].filter(Boolean).join(' · ')),
      (m.historico || []).map((x) => h('p', { className: 'sub' }, `Até ${curta(x.dia)}/${x.dia.slice(0, 4)} o plano era ${alvoTxt({ ...m, ...x }, x.alvo)}, de ${curta(x.inicio)} a ${curta(x.fim)}/${x.fim.slice(0, 4)}.`)),
      tarefasDaMeta(m),
      m.nota ? h('p', { className: 'sub nota' }, m.nota) : null));
}
function editarMeta(m) {
  const hj = N.hoje(), ano = Number(hj.slice(0, 4)), prox = hj.slice(5, 7) === '12' ? ano + 1 : ano; // em dezembro, planeja o ano que vem
  const nome = texto(m?.nome, { required: true, placeholder: 'Ex.: Treinar 180 vezes' });
  const alvo = numero(m?.alvo, { required: true }), base = numero(m?.base ?? null, { placeholder: '0' }), un = texto(m?.unidade, { maxLength: 15, placeholder: 'livros, km, páginas…' });
  const ini = h('input', { type: 'date', required: true, value: m ? m.inicio ?? '' : (prox > ano ? `${prox}-01-01` : hj) }), fim = h('input', { type: 'date', required: true, value: m ? m.fim ?? '' : `${prox}-12-31` });
  const ref = h('select', {}), cRef = campo('Qual', ref), cUn = campo('Unidade', un), cBase = campo('Ponto de partida', base, 'De onde você começa. Serve também para metas de diminuir, como o peso.');
  const fonte = escolha(Object.entries(N.FONTES).map(([k, f]) => [k, f.nome]), m?.fonte ?? 'manual', ajustar), MEDE = ['manual', 'peso', 'tempo5k'];
  const chave_ = (on, t, d) => { const c = h('input', { type: 'checkbox', role: 'switch', checked: !!on }); return [c, h('label', { className: 'chaveta' }, h('span', {}, h('b', {}, t), h('small', {}, d)), c)]; };
  const [estr, cEstr] = chave_(m?.estrita, 'Precisa passar do alvo', 'Ex.: abaixo de 80 kg, e não 80 exatos.'), [livre, cLivre] = chave_(m?.livre, 'Só acompanhar até o prazo', 'Não compara com um ritmo esperado.');
  const grupo = escolha([['', 'Vida pessoal'], ['trabalho', 'Trabalho']], m?.grupo ?? ''), cGrupo = campo('Aparece em', grupo), cAlvo = campo('Quero chegar em', alvo);
  function ajustar() {
    const f = fonte.value;
    cUn.hidden = f !== 'manual';
    cBase.hidden = !MEDE.includes(f); cGrupo.hidden = f !== 'acao'; cAlvo.hidden = cEstr.hidden = cLivre.hidden = cMarcos.hidden = f === 'acao'; alvo.required = f !== 'acao' && !rasc.checked;
    cRef.hidden = f !== 'rotina' && f !== 'estudo';
    ref.replaceChildren(...(f === 'rotina' ? e.habitos.filter((x) => !x.ate || x.id === m?.ref).map((x) => new Option(x.nome, x.id)) : [new Option('Todas as matérias', ''), ...e.materias.filter((x) => !x.arquivada || x.id === m?.ref).map((x) => new Option(x.nome, x.id))]));
    if (m?.fonte === f && m.ref) ref.value = m.ref;
    if (f === 'peso' && !base.value && treino.pesos.length) base.value = num(treino.pesos.at(-1).kg);
  }
  const nota = texto(m?.nota, { maxLength: 300, placeholder: 'Por que importa, o que falta decidir…' });
  // rascunho: guarda a ideia sem exigir número nem prazo
  const rasc = h('input', { type: 'checkbox', role: 'switch', checked: !!m?.rascunho, onchange: () => { for (const c of [ini, fim]) c.required = !rasc.checked; ajustar(); } });
  for (const c of [ini, fim]) c.required = !rasc.checked;
  const linhas = h('div', { className: 'marcos' });
  const linha = (x) => {
    const l = h('div', {}, h('input', { type: 'date', value: x?.dia ?? '', 'aria-label': 'Data do marco' }), numero(x?.valor, { placeholder: 'Valor', 'aria-label': 'Valor do marco' }), h('button', { type: 'button', className: 'redondo', 'aria-label': 'Tirar marco', onclick: () => l.remove() }, icone('x')));
    linhas.append(l);
  };
  m?.marcos?.forEach(linha);
  const cMarcos = h('details', { className: 'depois', open: !!m?.marcos?.length }, h('summary', {}, 'Marcos no caminho'), h('p', { className: 'suave' }, 'Para metas que não crescem igual todo dia. Sem marcos, o ritmo é dividido por igual até o prazo.'), linhas, h('button', { type: 'button', className: 'borda', onclick: () => linha() }, 'Adicionar marco'));
  ajustar();
  janela(m ? 'Editar meta' : 'Nova meta', [campo('Nome', nome), campo('Como acompanha', fonte), cRef, cGrupo, cAlvo, cEstr, cBase, cUn, h('div', { className: 'dois' }, campo('Começa', ini), campo('Termina', fim)), cLivre, cMarcos, campo('Anotação', nota), h('label', { className: 'chaveta' }, h('span', {}, h('b', {}, 'Ainda estou definindo'), h('small', {}, 'Fica como rascunho e não conta como atraso.')), rasc)], {
    salvar: () => {
      const f = fonte.value, a = f === 'acao' ? null : lerNum(alvo.value), b = cBase.hidden ? 0 : lerNum(base.value) ?? (f === 'tempo5k' ? null : 0);
      if (!nome.value.trim()) return 'Escreva o nome da meta.';
      if (Number.isNaN(a) || (a == null && f !== 'acao' && !rasc.checked)) return 'Informe o número que você quer alcançar.';
      if (Number.isNaN(b)) return 'O ponto de partida precisa ser um número.';
      const marcos = [...linhas.children].map((l) => ({ dia: l.children[0].value, valor: lerNum(l.children[1].value) })).filter((x) => x.dia || x.valor != null).sort((x, y) => (x.dia < y.dia ? -1 : 1));
      if (marcos.some((x) => !C.isDate(x.dia) || x.valor == null || Number.isNaN(x.valor))) return 'Cada marco precisa de uma data e um valor.';
      const comum = { nome: nome.value.trim(), fonte: f, ref: cRef.hidden ? null : ref.value || null, base: b, unidade: f === 'manual' ? un.value.trim() : '', nota: nota.value.trim(), marcos: marcos.length && f !== 'acao' ? marcos : null, estrita: estr.checked && f !== 'acao', livre: livre.checked && f !== 'acao', desce: f === 'tempo5k' || f === 'peso' ? f === 'tempo5k' || !b || b > a : null, baseAuto: ['peso', 'tempo5k'].includes(f), grupo: f === 'acao' ? grupo.value || null : m?.grupo ?? null, agenda: m?.fonte === f ? m.agenda ?? null : null };
      const guardar = (v) => mudar(() => { if (m && !m.rascunho && m.alvo != null && m.fonte === f && C.isDate(m.inicio) && C.isDate(m.fim) && [['alvo'], ['inicio'], ['fim']].some(([k]) => m[k] !== v[k])) v.historico = [...(m.historico || []), { dia: hj, alvo: m.alvo, inicio: m.inicio, fim: m.fim }]; if (m) Object.assign(m, v); else e.metas.push({ id: N.novoId(), valor: b ?? 0, ...v }); });
      if (rasc.checked) return void guardar({ ...comum, rascunho: true, alvo: a, inicio: ini.value || null, fim: fim.value || null });
      if (f === 'peso' && !b) return 'Informe seu peso atual como ponto de partida.';
      if (a === b && f !== 'acao') return 'O alvo precisa ser diferente do ponto de partida.';
      if (f === 'rotina' && !ref.value) return 'Cadastre um hábito na tela Hoje antes de usar esta opção.';
      if (!C.isDate(ini.value) || !C.isDate(fim.value) || fim.value <= ini.value) return 'A data final precisa ser depois da inicial.';
      if (marcos.some((x) => x.dia < ini.value || x.dia > fim.value)) return 'Os marcos precisam ficar entre o começo e o fim da meta.';
      guardar({ ...comum, rascunho: false, alvo: a, inicio: ini.value, fim: fim.value });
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
    h('header', { className: 'cab', k: 'cab' }, h('div', {}, h('h1', {}, 'Ajustes'), h('p', {}, T.estado()?.em ? 'Tudo fica neste aparelho. Treinos, rotina, estudos e metas também ficam no seu GitHub.' : 'Tudo fica guardado neste aparelho.')), h('button', { className: 'redondo vidro', 'aria-label': 'Voltar para Hoje', onclick: () => ir('hoje') }, icone('x'))),
    h('section', { className: 'bloco', k: 'trazer' }, h('h2', {}, 'Trazer dos seus apps'),
      h('p', {}, 'Copia para cá os dados do Treino & Evolução e do Contas do Mês que estão neste aparelho. Os dois apps são só lidos e continuam como estão.'),
      h('button', { className: 'cheio', onclick: trazer }, 'Procurar meus dados')),
    blocoPausas(),
    blocoLembretes(),
    blocoAcervo(),
    blocoNuvem(),
    blocoLigacao(),
    blocoPonto(),
    h('section', { className: 'bloco', k: 'bk' }, h('h2', {}, 'Backup'),
      h('p', {}, 'Um arquivo só, com rotina, tarefas, estudos, metas, treinos, finanças e histórico. Ele não tem senha: guarde em lugar seguro.'),
      h('div', { className: 'dois' }, h('button', { className: 'borda', onclick: exportar }, 'Baixar backup'),
        h('button', { className: 'borda', onclick: () => document.querySelector('#tela input[type=file]').click() }, 'Importar')), arq,
      h('small', {}, 'Também aceita um arquivo de plano e os backups do Treino & Evolução (sem senha) e do Contas do Mês.')),
    cena && h('section', { className: 'bloco', k: 'cena' }, h('label', { className: 'chaveta' }, h('span', {}, h('b', {}, 'Paisagem em movimento'), h('small', {}, 'Desligue para economizar bateria.')), h('input', { type: 'checkbox', role: 'switch', checked: !parada, onchange: (ev) => { localStorage.setItem(FIXA, ev.currentTarget.checked ? '0' : '1'); cena.parar(!ev.currentTarget.checked); } }))),
  ];
}
const horaDe = (em) => { const x = new Date(em), d = C.dateKey(x); return `${d === N.hoje() ? 'hoje' : 'em ' + curta(d)} às ${x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; };
const semAlcance = (l) => [401, 403, 404, 'publico'].includes(l?.codigo);
function blocoNuvem() {
  const c = T.estado(), l = c && (!c.erro && c.rotina?.erro ? { ...c.rotina, em: Math.min(c.em, c.rotina.em) || null } : c);
  const estado = !l ? null : l.erro ? `${l.codigo === 'offline' ? 'Sem internet. Envio assim que ela voltar' : 'Não consegui salvar: ' + l.erro}.${l.em ? ` Última cópia ${horaDe(l.em)}.` : ''}` : l.em ? `Salvos ${horaDe(l.em)}.` : 'Conectando…';
  return h('section', { className: 'bloco', k: 'nuvem' }, h('label', { className: 'chaveta' }, h('span', {}, h('b', {}, 'Salvar no GitHub'), h('small', {}, 'Treinos, rotina, tarefas, estudos, metas e histórico vão sozinhos para o seu repositório privado.')),
    h('input', { type: 'checkbox', role: 'switch', checked: !!l, onchange: (ev) => {
      if (!ev.currentTarget.checked) { T.anotar({ desligado: true }); desenhar(); avisar('Desligado. O que já foi salvo continua aqui e no GitHub.'); return; }
      if (!T.acesso()) { desenhar(); acessoTreino(); return; }
      T.anotar({ desligado: false }); desenhar(); salvarTreinos();
    } })),
    estado && h('small', { className: l.erro && l.codigo !== 'offline' ? 'erro' : '' }, estado),
    l ? h('div', { className: 'dois' }, h('button', { className: 'borda', onclick: salvarTreinos }, 'Salvar agora'),
      h('button', { className: 'borda', onclick: acessoTreino }, semAlcance(l) ? 'Como resolver' : 'Acesso')) : null);
}
async function salvarTreinos() {
  const [r, h2, h3] = await Promise.all([sincTreino(true), sincRotina(true), sincAcervo(true)]), ruim = r?.erro || h2?.erro || h3?.erro;
  if (r) avisar(ruim ? `Não consegui salvar: ${ruim}.` : r.espera ? 'Treinos salvos. O que veio de outro aparelho entra quando você sair do treino.' : 'Tudo salvo no GitHub.');
}
function acessoTreino() {
  const a = T.acesso(), propria = T.ler()?.acesso?.token, herda = !propria && !!N.acesso()?.token;
  const dono = texto(a?.owner ?? (location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : ''), { required: true, autocapitalize: 'off' }), rep = texto(a?.repo ?? T.REPO, { required: true, autocapitalize: 'off' });
  const chave = h('input', { type: 'password', autocomplete: 'off', maxLength: 300, required: !a, placeholder: propria ? 'salva; cole outra só para trocar' : herda ? 'usa a do Contas do Mês' : 'github_pat_…' });
  janela('Acesso ao GitHub', [
    herda ? h('div', { className: 'suave' }, h('p', {}, `O Norte usa a mesma chave do Contas do Mês. Falta só ela alcançar o repositório ${rep.value}:`),
      h('ol', { className: 'pontos' }, ['No GitHub, abra Settings e depois Developer settings.', 'Entre em Personal access tokens, Fine-grained tokens, e toque na chave do Contas.', `Em Repository access, acrescente ${rep.value}. Não gere outra chave.`, 'Salve lá e volte aqui para testar.'].map((t) => h('li', {}, t))),
      h('p', {}, 'A chave continua a mesma: não precisa colar nada.'))
      : h('p', { className: 'suave' }, 'Informe uma vez o seu repositório privado e uma chave do GitHub com permissão de leitura e escrita em Contents.'),
    campo('Usuário do GitHub', dono), campo('Repositório dos dados', rep), campo('Chave', chave, 'Fica só neste aparelho e não entra no backup.')], {
    rotulo: 'Salvar e testar',
    salvar: () => {
      const cfg = { owner: dono.value.trim(), repo: rep.value.trim(), token: chave.value.trim() || propria || undefined };
      if (!cfg.owner || !cfg.repo || (!cfg.token && !herda)) return 'Preencha os três campos.';
      T.anotar({ desligado: false, acesso: cfg, erro: null, codigo: null });
      desenhar(); salvarTreinos();
    },
  });
}
function blocoLigacao() {
  const l = N.ligacao(), hora = l?.em && new Date(l.em), nuvem = !!N.acesso();
  const estado = !l ? null : l.erro ? `Última tentativa: ${l.erro}.` : hora ? `Atualizado ${C.dateKey(hora) === N.hoje() ? 'hoje' : 'em ' + curta(C.dateKey(hora))} às ${hora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${nuvem ? ', com a nuvem' : ', só com este aparelho'}.` : 'Procurando…';
  return h('section', { className: 'bloco', k: 'liga' }, h('label', { className: 'chaveta' }, h('span', {}, h('b', {}, 'Finanças ligadas ao Contas do Mês'), h('small', {}, 'O que mudar lá aparece aqui sozinho. O que você mudar aqui não vai para lá.')),
    h('input', { type: 'checkbox', role: 'switch', checked: !!l, onchange: (ev) => (ev.currentTarget.checked ? ligarContas() : (N.ligar(null), quadroFin()?.showIdleStatus?.(), desenhar(), avisar('Ligação desfeita. O que já veio continua aqui.'))) })),
    estado && h('small', { className: l.erro ? 'erro' : '' }, estado),
    l ? h('div', { className: 'dois' }, h('button', { className: 'borda', onclick: async () => { const r = await receber(true); avisar(r?.erro ? `Não atualizei: ${r.erro}.` : r?.mudou ? 'Finanças atualizadas.' : 'Já estava tudo igual.'); } }, 'Atualizar agora'),
      h('button', { className: 'borda', onclick: informarAcesso }, 'Acesso à nuvem')) : null);
}
async function ligarContas() {
  if (!N.temOriginal() && !N.acesso()) { desenhar(); informarAcesso(); return; }
  N.ligar({ em: null, erro: null });
  desenhar();
  const r = await receber(true);
  avisar(r?.erro ? `Liguei, mas a última tentativa falhou: ${r.erro}.` : 'Finanças ligadas ao Contas do Mês.');
}
// Só é preciso quando o Contas do Mês não está neste navegador (no iPhone, cada app guarda os dados separados).
function informarAcesso() {
  if (N.acesso() && !N.ligacao()?.acesso) return void janela('Acesso à nuvem', h('p', { className: 'suave' }, 'O Norte já usa a conexão que o Contas do Mês tem neste aparelho. Não precisa informar nada.'));
  const a = N.ligacao()?.acesso, dono = texto(a?.owner ?? (location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : ''), { required: true, autocapitalize: 'off' }), rep = texto(a?.repo ?? 'contas-dados', { required: true, autocapitalize: 'off' });
  const chave = h('input', { type: 'password', autocomplete: 'off', maxLength: 300, required: !a, placeholder: a ? 'salva; cole outra só para trocar' : 'github_pat_…' });
  janela('Acesso à nuvem', [h('p', { className: 'suave' }, 'Para receber também o que for mudado em outro aparelho, informe os mesmos dados que você usa na sincronização do Contas do Mês. Basta uma vez, e uma chave só de leitura já serve.'), campo('Usuário do GitHub', dono), campo('Repositório dos dados', rep), campo('Chave', chave, 'Fica só neste aparelho e não entra no backup.')], {
    rotulo: 'Ligar',
    salvar: () => {
      const cfg = { owner: dono.value.trim(), repo: rep.value.trim(), token: chave.value.trim() || a?.token };
      if (!cfg.owner || !cfg.repo || !cfg.token) return 'Preencha os três campos.';
      N.ligar({ em: null, erro: null, acesso: cfg });
      desenhar();
      receber(true)?.then((r) => avisar(r?.erro ? `Não consegui ligar: ${r.erro}.` : 'Finanças ligadas ao Contas do Mês.'));
    },
  });
}
const resumoArq = (x) => [
  x.treino && `${plural(N.resumoTreino(x.treino).sessoes.length, 'treino', 'treinos')} e ${plural(N.linhas(x.treino, 'weigh_ins').length, 'pesagem', 'pesagens')}`,
  x.fin && `${plural(C.alive(x.fin.bills).length, 'conta', 'contas')} em ${plural(Object.keys(x.fin.months).length, 'mês', 'meses')}`,
  x.norte && `${plural(x.norte.habitos.length, 'hábito', 'hábitos')}, ${plural(x.norte.estudos.length, 'registro de estudo', 'registros de estudo')} e ${plural(x.norte.metas.length, 'meta', 'metas')}`,
  x.norte?.tarefas.length && plural(x.norte.tarefas.length, 'tarefa', 'tarefas'),
  x.acervos?.length && `${plural(x.acervos.reduce((n, a) => n + a.itens.length, 0), 'registro', 'registros')} de histórico`,
].filter(Boolean);
async function trazer() {
  const o = await N.originais();
  if (!o.fin && !o.treino) return void janela('Não encontrei dados', [h('p', {}, o.erros.length ? `Houve um problema ao ler: ${o.erros.join('; ')}.` : 'Não há dados dos dois apps neste navegador. No iPhone, cada app instalado guarda os dados separados.'), h('p', {}, 'Nesse caso, exporte o backup em cada app e toque em Importar, aqui embaixo.')]);
  aplicar('Trazer para o Norte', o, o.erros);
}
async function importarArquivo(f) {
  try { const x = N.lerArquivo(JSON.parse(await f.text())); if (x.plano) { acervos = await N.lerAcervos(); escolherPlano(x.plano); } else aplicar('Importar arquivo', x, []); } catch (err) { avisar(`Não importei: ${err instanceof SyntaxError ? 'o arquivo não é um backup' : err.message}. Nada foi alterado.`); }
}
// Plano: a pessoa escolhe o que entra. Cada item tem uma chave fixa, então importar de novo não duplica.
const plano0 = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function escolherPlano(p) {
  const vale = (y) => !y.ate && !y.arquivada, achar = (l, x) => l.find((y) => (x.chave && (y.chave === x.chave || y.id === 'plano-' + x.chave)) || (vale(y) && !x.antes && plano0(y.nome) === plano0(x.nome)));
  const antigos = (l, x) => (x.antes ? l.filter((y) => vale(y) && !y.chave && x.antes.some((a) => plano0(a) === plano0(y.nome))) : []);
  const item = (x, lista, detalhe, troca) => { const ja = lista && achar(lista, x), velhos = lista && !ja ? antigos(lista, x) : [], c = h('input', { type: 'checkbox', checked: !ja && !!x.marcado, disabled: !!ja }); return { x, c, velhos, el: h('label', {}, c, h('span', {}, h('b', {}, x.nome), h('small', {}, ja ? 'Já está no Norte' : [detalhe, velhos.length && troca(velhos)].filter(Boolean).join('. ')))) }; };
  const atualiza = (v) => `Atualiza “${v[0].nome}”, que você já tem`;
  const metas = p.metas.map((x) => item(x, e.metas, x.rascunho ? 'Entra como rascunho' : x.fonte === 'acao' ? `Ação até ${curta(x.fim)}/${x.fim.slice(0, 4)}` : `${alvoTxt(x, x.alvo)} até ${curta(x.fim)}/${x.fim.slice(0, 4)}${x.marcos?.length ? `, ${plural(x.marcos.length, 'marco', 'marcos')}` : ''}`, atualiza));
  const mats = p.materias.map((x) => item(x, e.materias, x.pai ? `Tema${x.carga ? `, ${num(x.carga)}h` : ''}` : x.horas ? `${num(x.horas)}h por semana${x.agenda ? `: ${diasAgenda(x.agenda)}` : ''}` : 'Horas a definir', atualiza));
  const habs = p.habitos.map((x) => item(x, e.habitos, frequencia(x) + (x.itens?.length ? `, ${x.itens.length} itens` : ''), (v) => `Toma o lugar de ${v.map((y) => y.nome).join(', ')} (o histórico fica)`));
  const pausas = (p.pausas || []).map((x) => item(x, e.pausas, `${curta(x.de)} a ${curta(x.ate)}`)), horarios = (p.horarios || []).map((x) => item(x, e.horarios, [x.hora || 'a definir', x.nota].filter(Boolean).join(', ')));
  const f = N.limitesFin(p), orc = f.itens.map((o) => { const i = item(o.x, null, o.detalhe); if (o.ja) { i.c.checked = false; i.c.disabled = true; i.el.querySelector('small').textContent = o.ja; } return i; }), lims = (p.limites || []).map((x) => item(x, e.limites, `${reais(x.cents)} a cada ${x.meses} meses`));
  const tars = (p.tarefas || []).map((x) => item(x, e.tarefas, [CATEGORIAS[x.categoria], x.prazo ? `até ${curta(x.prazo)}/${x.prazo.slice(0, 4)}` : x.dia && `${curta(x.dia)}/${x.dia.slice(0, 4)}${x.hora ? ` às ${x.hora}` : ''}`, x.itens?.length && `${x.itens.length} itens`, x.aviso].filter(Boolean).join(', ')));
  const jaAc = p.acervo && acervos?.some((a) => a.chave === p.acervo.chave), acv = p.acervo ? [item({ nome: `${plural(p.acervo.itens.length, 'registro', 'registros')} para consulta`, marcado: !jaAc }, null, jaAc ? 'Já está no Norte' : 'Só para consulta. Não conta em metas, hábitos nem sequências')] : [];
  if (jaAc) acv[0].c.disabled = true;
  const jaHoras = e.horasSemana === p.horasSemana && (e.horasDesde ?? null) === (p.inicio ?? null), hs = p.horasSemana ? [item({ nome: `${num(p.horasSemana)}h de estudo por semana`, marcado: !jaHoras }, null, jaHoras ? 'Já está no Norte' : p.inicio ? `Cobrado a partir de ${curta(p.inicio)}` : 'A partir de hoje')] : [];
  if (jaHoras && hs[0]) hs[0].c.disabled = true;
  const desde = h('input', { type: 'date', required: true, value: p.inicio > N.hoje() ? p.inicio : N.hoje(), min: N.hoje() });
  const grupo = (nome, l, dica) => (l.length ? h('fieldset', { className: 'plano' }, h('legend', {}, nome), dica && h('p', { className: 'suave' }, dica),
    l.length > 3 && h('button', { type: 'button', className: 'leve', onclick: () => { const livres = l.filter((i) => !i.c.disabled), sim = livres.some((i) => !i.c.checked); livres.forEach((i) => { i.c.checked = sim; }); } }, 'Marcar ou desmarcar todos'), l.map((i) => i.el)) : null);
  janela(typeof p.titulo === 'string' ? p.titulo : 'Importar plano', [h('p', { className: 'suave' }, 'Confira e escolha o que entra. Seus registros não são apagados, e dá para voltar atrás em Ajustes.'),
    p.avisos?.length ? h('details', { className: 'depois', open: true }, h('summary', {}, 'O que eu notei'), h('ul', { className: 'pontos' }, p.avisos.map((t) => h('li', {}, t)))) : null,
    p.mapa?.length ? h('details', { className: 'depois' }, h('summary', {}, `Para onde vai cada coisa (${p.mapa.length})`), h('ul', { className: 'lista' }, p.mapa.map((x) => h('li', {}, h('span', { className: 'par linha' }, h('span', {}, x.de, h('small', {}, x.para))))))) : null,
    grupo('Histórico', acv), grupo('Tarefas', tars, p.tarefas?.some((t) => t.local) ? 'Algumas vêm como “só neste aparelho” e não vão para o GitHub. Dá para mudar em cada uma.' : null),
    grupo('Metas', metas), grupo('Estudo', [...hs, ...mats]), grupo('Rotina', habs), habs.length ? campo('A rotina começa em', desde) : null, grupo('Férias e pausas', pausas), grupo('Horários', horarios), grupo('Dinheiro', [...orc, ...lims], 'Entram só nas Finanças do Norte. O Contas do Mês não muda. Com “Salvar no GitHub” ligado, estes limites também chegam aos seus outros aparelhos; suas contas, não.')], {
    rotulo: 'Adicionar ao Norte',
    salvar: () => {
      const sim = (l) => l.filter((i) => i.c.checked), m = sim(metas), t = sim(mats), r = sim(habs), h7 = sim(hs).length, o = sim(orc), tf = sim(tars), ac = sim(acv).length, resto = [[pausas, 'pausas'], [horarios, 'horarios'], [lims, 'limites']].flatMap(([l, k]) => sim(l).map((i) => [k, i.x]));
      const total = m.length + t.length + r.length + h7 + o.length + tf.length + ac + resto.length;
      if (!total) return 'Marque pelo menos um item.';
      if (r.length && !C.isDate(desde.value)) return 'Escolha quando a rotina começa.';
      try { N.criarPonto(`importar “${p.titulo ?? 'plano'}”`, e, ac ? p.acervo.chave : null); } catch { return 'Não há espaço para guardar o ponto de restauração. Nada foi alterado.'; }
      const id = (x) => (x.chave ? 'plano-' + x.chave : N.novoId()), limpo = ({ marcado, antes, aviso, ...x }) => structuredClone(x);
      if (o.length) { N.gravarLimites(o.map((i) => i.x)); $('modulos').querySelector('[data-area="financas"]')?.remove(); lerFinancas(); }
      mudar(() => {
        for (const { x, velhos: [v] } of t) { const n = limpo(x); if (v) Object.assign(v, n); else e.materias.push({ id: id(x), horas: 0, ...n }); }
        for (const x of e.materias) if (x.pai && !e.materias.some((y) => y.id === x.pai)) x.pai = e.materias.find((y) => y.chave === x.pai)?.id ?? null;
        for (const { x, velhos } of r) { e.habitos.push({ ...novoHabito({ ...limpo(x), icone: iconeDe(x), desde: desde.value }), id: id(x) }); for (const v of velhos) v.ate = v.desde > desde.value ? v.desde : desde.value; }
        for (const { x, velhos: [v] } of m) { const n = { ref: null, base: 0, unidade: '', inicio: null, fim: null, alvo: null, rascunho: false, marcos: null, nota: '', ...limpo(x) }; if (v) Object.assign(v, n); else e.metas.push({ id: id(x), valor: n.base ?? 0, ...n }); }
        for (const [k, x] of resto) e[k].push({ id: id(x), ...limpo(x) });
        for (const { x } of tf) { const n = limpo(x); e.tarefas.push({ id: id(x), ...n, meta: e.metas.find((y) => n.meta && y.chave === n.meta)?.id ?? null, itens: (n.itens || []).map((i) => ({ id: N.novoId().slice(0, 8), ok: false, ...i })) }); }
        if (o.length) { const l = o.map(({ x: { marcado, reserva, ...x } }) => [reserva, x]), nv = l.filter(([r]) => !r).map(([, x]) => x); e.planoFin = { orcamentos: [...(e.planoFin?.orcamentos || []).filter((y) => !nv.some((x) => x.chave === y.chave)), ...nv], reserva: l.find(([r]) => r)?.[1] ?? e.planoFin?.reserva ?? null }; }
        if (h7) { e.horasSemana = p.horasSemana; e.horasDesde = p.inicio ?? null; }
      }, `${plural(total, 'item adicionado', 'itens adicionados')} ao Norte`);
      if (ac) T.podeTrazer(p.acervo.chave);
      if (ac) N.gravarAcervo(p.acervo).then((n) => { sincAcervo(true); avisar(`${plural(n, 'registro guardado e conferido', 'registros guardados e conferidos')}.`); }).catch((err) => avisar(`Não consegui guardar o histórico: ${err.message}. Importe o arquivo de novo.`)).finally(relerAcervos);
    },
  });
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
          if (x.norte || x.fin) N.criarPonto(titulo.toLowerCase(), e);
          if (x.treino) await N.gravarTreino(x.treino);
          if (x.fin) N.gravarFin(x.fin);
          for (const a of x.acervos || []) { T.podeTrazer(a.chave); await N.gravarAcervo(a); }
          acervos = null; acervoEm = 0;
          if (x.norte) { T.esquecerRotina(); N.gravar(x.norte); e = N.carregar(); agendarRotina(); }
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
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (rotinaEspera) sincRotina(true); return; } aplicarHora(); if (area in MODULOS) { receber(); sincTreino(); sincRotina(); sincAcervo(); } else atualizar(); });
setInterval(() => { if (!document.hidden) { receber(); sincTreino(); sincRotina(); sincAcervo(); } }, 60000);
window.addEventListener('online', () => { receber(true); sincTreino(true); sincRotina(true); sincAcervo(true); });
window.addEventListener('storage', (ev) => { if (ev.key === N.CHAVE) { e = N.carregar(); desenhar(); } else if (ev.key === 'contas-v2') receber(); }); // outra aba do Norte
abrirArea();
relerAcervos();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const antes = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (antes) avisar('Há uma versão nova. Feche e abra o app para usar.'); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage('completar')).catch(() => {});
}
