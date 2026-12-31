'use strict';
// Tarefas, visão geral das metas, revisão do trimestre, histórico trazido de outro app e lembretes.
// Usa as peças e o estado de app.js, que carrega depois.

// ---------- tarefas ----------
const CATEGORIAS = { pessoal: 'Pessoal', casa: 'Casa', estudo: 'Estudo e faculdade', trabalho: 'Trabalho', dinheiro: 'Dinheiro', saude: 'Saúde', viagem: 'Viagem', lazer: 'Lazer' };
const PRIORIDADES = { 0: 'Sem prioridade', 1: 'Baixa', 2: 'Média', 3: 'Alta' };
const ICONE_CAT = { pessoal: 'check-square', casa: 'house-line', estudo: 'book-open', trabalho: 'briefcase', dinheiro: 'wallet', saude: 'heart', viagem: 'sun', lazer: 'star' };
let filtroTar = 'abertas', catTar = '', tarAberta = null, tarTodas = false;
const itensOk = (t) => (t.itens || []).filter((i) => i.ok).length;
function concluirTarefa(t) {
  const feita = t.situacao === 'concluida';
  if (!feita) navigator.vibrate?.(9);
  mudar(() => { t.situacao = feita ? (itensOk(t) ? 'em_andamento' : 'nao_iniciada') : 'concluida'; t.feitaEm = feita ? null : N.hoje(); }, feita ? `${t.nome}: aberta de novo` : null);
}
function quandoTarefa(t) {
  if (t.situacao === 'concluida') return t.feitaEm ? `feita ${quando(t.feitaEm)}` : 'feita';
  if (['cancelada', 'adiada'].includes(t.situacao)) return N.SITUACOES[t.situacao].toLowerCase();
  if (N.passouT(t)) return `era para ${curta(t.prazo ?? t.dia)}`;
  return [t.dia && `${quando(t.dia)}${t.hora ? ` às ${t.hora}` : ''}`, t.prazo && t.prazo !== t.dia && `prazo ${quando(t.prazo)}`].filter(Boolean).join(', ') || null;
}
function linhaTarefa(t) {
  const feita = t.situacao === 'concluida', det = [quandoTarefa(t), t.prioridade === 3 && !feita && 'prioridade alta', t.situacao === 'em_andamento' && 'em andamento', t.itens?.length && `${itensOk(t)} de ${t.itens.length} itens`, t.projeto || CATEGORIAS[t.categoria]].filter(Boolean).join(', ');
  const meta = t.meta && e.metas.find((m) => m.id === t.meta), abre = tarAberta === t.id;
  return h('li', { k: t.id, className: feita ? 'feita' : t.situacao === 'cancelada' ? 'nao' : '' },
    h('button', { className: 'marca-nome', 'aria-expanded': String(abre), 'aria-label': `${t.nome}: detalhes`, onclick: () => { tarAberta = abre ? null : t.id; desenhar(); } }, icone(ICONE_CAT[t.categoria] ?? 'check-square'), h('span', {}, t.nome, h('small', {}, det[0].toUpperCase() + det.slice(1)))),
    h('button', { className: 'marca-bt sim', 'aria-pressed': String(feita), 'aria-label': `${t.nome}: ${feita ? 'feita, reabrir' : 'concluir'}`, onclick: () => concluirTarefa(t) }, icone('check')),
    abre ? h('div', { className: 'dentro', k: 'dentro' },
      t.itens?.length ? h('div', { className: 'plano' }, t.itens.map((i) => h('label', { k: i.id }, h('input', { type: 'checkbox', checked: !!i.ok, onchange: () => mudar(() => { i.ok = !i.ok; if (i.ok && (t.situacao ?? 'nao_iniciada') === 'nao_iniciada') t.situacao = 'em_andamento'; }) }), h('span', {}, h('b', {}, i.nome))))) : null,
      meta ? h('p', { className: 'sub' }, `Meta: ${meta.nome}`) : null, t.nota ? h('p', { className: 'sub nota' }, t.nota) : null, t.local ? h('p', { className: 'sub' }, 'Só neste aparelho.') : null,
      h('div', { className: 'par-bt' }, h('button', { className: 'leve', onclick: () => editarTarefa(t) }, 'Editar'))) : null);
}
function telaTarefas() {
  const hj = N.hoje(), da = (t) => !catTar || t.categoria === catTar, abertas = e.tarefas.filter((t) => N.abertaT(t) && da(t)).sort(N.ordemT), fechadas = e.tarefas.filter((t) => !N.abertaT(t) && da(t)).sort((a, b) => ((a.feitaEm ?? '') < (b.feitaEm ?? '') ? 1 : -1));
  const cats = Object.keys(CATEGORIAS).filter((c) => e.tarefas.some((t) => t.categoria === c)), sem = N.soma(hj, 7), d = (t) => N.dataT(t);
  const grupos = filtroTar === 'abertas' ? [['Já passou da data', (t) => N.passouT(t, hj)], ['Hoje', (t) => d(t) && d(t) <= hj], ['Próximos 7 dias', (t) => d(t) && d(t) <= sem], ['Mais para frente', (t) => d(t)], ['Sem data', () => true]] : [['', () => true]];
  let resta = filtroTar === 'abertas' ? abertas.filter((t) => t.situacao !== 'adiada') : fechadas.slice(0, tarTodas ? 1e4 : 40);
  const adiadas = filtroTar === 'abertas' ? abertas.filter((t) => t.situacao === 'adiada') : [], secoes = [];
  for (const [nome, teste] of grupos) { const g = resta.filter(teste); resta = resta.filter((t) => !g.includes(t)); if (g.length) secoes.push([nome, g]); }
  if (adiadas.length) secoes.push(['Adiadas', adiadas]);
  cena?.progresso(.6, 0, 0);
  return [
    topoSub('Tarefas', abertas.length ? `${plural(abertas.length, 'em aberto', 'em aberto')}` : 'Nada em aberto', h('button', { className: 'redondo vidro', 'aria-label': 'Nova tarefa', onclick: () => editarTarefa() }, icone('plus'))),
    !e.tarefas.length ? h('section', { className: 'vazio', k: 'vazio' }, h('p', {}, 'Para o que acontece uma vez só: uma prova, uma compra, um documento. O que se repete fica na Rotina.'), h('button', { className: 'cheio', onclick: () => editarTarefa() }, 'Nova tarefa')) : [
      h('div', { k: 'seg' }, segmento([['abertas', 'Em aberto'], ['fechadas', 'Encerradas']], filtroTar, (v) => { filtroTar = v; desenhar(); }, 'Quais')),
      cats.length > 1 ? h('div', { k: 'cats', className: 'fichas' }, [['', 'Todas'], ...cats.map((c) => [c, CATEGORIAS[c]])].map(([c, t]) => h('button', { k: c || 'todas', className: 'opcao', 'aria-pressed': String(catTar === c), onclick: () => { catTar = c; desenhar(); } }, t))) : null,
      secoes.length ? secoes.map(([nome, g]) => h('section', { k: 's' + nome }, nome ? h('h2', {}, nome) : null, h('ul', { className: 'marcas' }, g.map(linhaTarefa)))) : h('p', { k: 'nada', className: 'suave' }, filtroTar === 'abertas' ? 'Nenhuma tarefa em aberto aqui.' : 'Nenhuma tarefa encerrada ainda.'),
      filtroTar === 'fechadas' && fechadas.length > 40 && !tarTodas ? h('button', { k: 'mais', className: 'leve', onclick: () => { tarTodas = true; desenhar(); } }, `Ver todas as ${fechadas.length}`) : null],
  ];
}
function editarTarefa(t, pronto) {
  const v0 = t ?? pronto ?? {}, nome = texto(v0.nome, { required: true, maxLength: 120, placeholder: 'Ex.: Entregar o trabalho de redes' }), cat = escolha(Object.entries(CATEGORIAS), v0.categoria ?? (catTar || 'pessoal'));
  const dia_ = dataDe(v0.dia), hora = h('input', { type: 'time', value: v0.hora ?? '' }), prazo = dataDe(v0.prazo), prio = escolha(Object.entries(PRIORIDADES), String(v0.prioridade ?? 0)), sit = escolha(Object.entries(N.SITUACOES), v0.situacao ?? 'nao_iniciada');
  const meta = escolha([['', 'Nenhuma'], ...e.metas.filter((m) => !m.rascunho || m.id === v0.meta).map((m) => [m.id, m.nome])], e.metas.some((m) => m.id === v0.meta) ? v0.meta : ''), projeto = texto(v0.projeto, { placeholder: 'Opcional', maxLength: 60 });
  const itens = area_(v0.itens?.map((i) => i.nome).join('\n'), { rows: 4, placeholder: 'Uma por linha (opcional)' }), nota = area_(v0.nota, { rows: 3, maxLength: 2000, placeholder: 'Opcional' });
  const avisa = escolha([['', 'Não avisar'], ['0', 'Na hora'], ['10', '10 minutos antes'], ['30', '30 minutos antes'], ['60', '1 hora antes'], ['1440', '1 dia antes']], v0.lembrete ? String(v0.lembrete.antes) : '');
  const local = h('input', { type: 'checkbox', role: 'switch', checked: !!v0.local });
  janela(t ? 'Editar tarefa' : 'Nova tarefa', [campo('O que é', nome), h('div', { className: 'dois' }, campo('Fazer no dia', dia_), campo('Hora', hora)), h('div', { className: 'dois' }, campo('Prazo final', prazo), campo('Prioridade', prio)), campo('Categoria', cat), campo('Projeto', projeto), campo('Subtarefas', itens), campo('Ajuda em qual meta', meta), t ? campo('Situação', sit) : null, campo('Anotação', nota), campo('Lembrete', avisa, 'O aviso toca pela agenda do celular: veja Lembretes, em Ajustes.'),
    h('label', { className: 'chaveta' }, h('span', {}, h('b', {}, 'Só neste aparelho'), h('small', {}, 'Não vai para o seu repositório no GitHub.')), local)], {
    salvar: () => {
      if (!nome.value.trim()) return 'Escreva o que é a tarefa.';
      if ([dia_, prazo].some((d) => d.value && !C.isDate(d.value))) return 'Confira as datas.';
      if (dia_.value && prazo.value && prazo.value < dia_.value) return 'O prazo final precisa ser no dia de fazer ou depois.';
      if (hora.value && !dia_.value) return 'Para usar a hora, escolha também o dia.';
      if (avisa.value && !(dia_.value && hora.value)) return 'Para ter lembrete, escolha o dia e a hora.';
      const antes = v0.itens || [], l = lerItens(itens.value, antes) || [], s = t ? sit.value : 'nao_iniciada';
      const v = { nome: nome.value.trim(), categoria: cat.value, dia: dia_.value || null, hora: hora.value || null, prazo: prazo.value || null, prioridade: Number(prio.value), projeto: projeto.value.trim(), itens: l.map((i) => ({ ...i, ok: !!antes.find((y) => y.id === i.id)?.ok })), meta: meta.value || null, situacao: s, feitaEm: s === 'concluida' ? t?.feitaEm ?? N.hoje() : null, nota: nota.value.trim(), lembrete: avisa.value ? { antes: Number(avisa.value), ligado: v0.lembrete?.ligado ?? true } : null, local: local.checked };
      mudar(() => { if (t) Object.assign(t, v); else e.tarefas.push({ id: N.novoId(), criadaEm: N.hoje(), ...v }); }, t ? null : 'Tarefa criada');
    },
    excluir: t && (async () => (await confirmar(`Excluir “${t.nome}”?`, 'Se só não vai mais fazer, dá para marcar como cancelada e manter o registro.', 'Excluir')) && mudar(() => { e.tarefas = e.tarefas.filter((x) => x !== t); }, 'Tarefa excluída')),
  });
}
// Na tela Hoje entram só as do dia, no máximo quatro.
function secaoTarefas(hj) {
  const l = N.tarefasDoDia(e, dia), abertas = e.tarefas.filter(N.abertaT).length;
  if (!l.length && dia !== hj) return null;
  return h('section', { k: 'tarefas' }, h('div', { className: 'topo' }, h('h2', {}, 'Tarefas'), h('div', { className: 'par-bt' }, e.tarefas.length ? h('button', { k: 'todas', className: 'leve', onclick: () => ir('tarefas') }, abertas ? `Todas (${abertas})` : 'Ver todas') : null, h('button', { k: 'nova', className: 'redondo', 'aria-label': 'Nova tarefa', onclick: () => editarTarefa(null, dia === hj ? null : { dia }) }, icone('plus')))),
    l.length ? h('ul', { className: 'marcas' }, l.slice(0, 4).map(linhaTarefa)) : h('p', { className: 'suave' }, abertas ? 'Nada com data para hoje.' : 'O que acontece uma vez só entra aqui.'),
    l.length > 4 ? h('button', { className: 'leve', onclick: () => ir('tarefas') }, `Mais ${l.length - 4}`) : null);
}
function tarefasDaMeta(m) {
  const l = e.tarefas.filter((t) => t.meta === m.id && t.situacao !== 'cancelada');
  return l.length ? h('p', { className: 'sub' }, `Tarefas desta meta: ${l.filter((t) => t.situacao === 'concluida').length} de ${l.length} feitas. ${l.filter(N.abertaT).slice(0, 3).map((t) => t.nome).join(', ')}`) : null;
}

// ---------- visão geral das metas ----------
// ano em foco: o atual, se ainda há meta aberta nele; senão, o próximo que tiver metas
function anoDoPlano() {
  const hj = N.hoje(), ano = Number(hj.slice(0, 4)), anos = [...new Set(e.metas.filter((m) => m.fim).map((m) => Number(m.fim.slice(0, 4))))].sort();
  return e.metas.some((m) => m.fim?.startsWith(String(ano)) && m.fim >= hj && m.inicio <= hj) ? ano : anos.find((x) => x > ano) ?? ano;
}
function visaoGeral(l) {
  const ano = anoDoPlano(), hj = N.hoje(), meus = l.filter(({ m }) => !m.rascunho && m.fim.startsWith(String(ano)));
  if (!meus.length) return null;
  const viva = (x) => !['concluida', 'cancelada', 'encerrada'].includes(x.a.estado), numericas = meus.filter((x) => x.m.fonte !== 'acao'), tem = (...s) => numericas.filter((x) => s.includes(x.a.estado)).length, inis = [...new Set(numericas.map((x) => x.m.inicio))].sort(), ini = inis[0];
  const atencao = meus.flatMap(({ m, a }) => (a.estado === 'atras' ? [[m, `Plano ${valorTxt(m, a.esperado)}, hoje ${valorTxt(m, a.valor)}`]] : a.estado === 'venceu' ? [[m, `O prazo era ${curta(m.fim)}. Conclua, adie ou cancele`]] : a.estado === 'sem-dados' && N.dias(m.inicio, hj) >= 14 ? [[m, 'Ainda sem nenhum registro']] : []));
  const marcos = meus.filter((x) => viva(x) && x.a.estado !== 'venceu').map(({ m, a }) => (a.proximo ? { m, dia: a.proximo.dia, t: valorTxt(m, a.proximo.valor) } : { m, dia: m.fim, t: m.fonte === 'acao' ? 'Ação' : alvoTxt(m, m.alvo) })).filter((x) => x.dia >= hj).sort((a, b) => (a.dia < b.dia ? -1 : 1)).slice(0, 4);
  return h('section', { k: 'visao', className: 'bloco visao' }, h('div', { className: 'topo' }, h('h2', {}, `Visão geral de ${ano}`), h('button', { className: 'leve', 'aria-label': 'Rever o plano', onclick: () => ir('trimestre') }, 'Rever')),
    h('div', { className: 'dados' }, dado('Metas', String(numericas.length)), dado('Ações com prazo', String(meus.length - numericas.length)),
      [['Dentro do plano', tem('ritmo', 'margem', 'acompanha'), tem('margem') ? `${tem('margem')} usando a margem` : null], ['Sem registro ainda', tem('sem-dados')], ['Começam depois', tem('futura')], ['Concluídas', meus.filter((x) => x.a.estado === 'concluida').length, 'metas e ações'], ['Pedem atenção', atencao.length]].filter((x) => x[1]).map(([r, n, d]) => dado(r, String(n), d))),
    ini > hj ? h('p', { className: 'sub' }, `As metas começam em ${inis.map(curta).join(' e ')}. Antes disso nada é cobrado.`) : null,
    atencao.length ? [h('h3', {}, 'Para olhar com calma'), h('ul', { className: 'lista' }, atencao.slice(0, 5).map(([m, t]) => h('li', { k: m.id }, h('button', { onclick: () => editarMeta(m) }, h('span', { className: 'par' }, h('span', {}, m.nome, h('small', {}, t)), h('span', {}, 'Rever')))))), atencao.length > 5 ? h('p', { className: 'sub' }, `E mais ${atencao.length - 5}, nos cartões abaixo.`) : null] : null,
    marcos.length ? [h('h3', {}, 'Próximos marcos'), h('ul', { className: 'lista' }, marcos.map((x) => h('li', { k: x.m.id }, h('span', { className: 'par linha' }, h('span', {}, x.m.nome, h('small', {}, x.t)), h('span', {}, curta(x.dia))))))] : null,
    acervos?.length ? h('button', { className: 'leve', onclick: () => ir('acervo') }, 'Histórico anterior') : null);
}
function editarRevisao(ano, t, r) {
  const bom = area_(r?.bom, { rows: 4, maxLength: 2000 }), muda = area_(r?.muda, { rows: 4, maxLength: 2000 });
  janela(`${t}º trimestre de ${ano}`, [campo('O que funcionou', bom), campo('O que vou mudar', muda, 'Para mudar uma meta de verdade, toque nela em Trimestres.')], {
    salvar: () => {
      if (!bom.value.trim() && !muda.value.trim()) return 'Escreva pelo menos um dos dois.';
      const v = { dia: N.hoje(), bom: bom.value.trim(), muda: muda.value.trim() };
      mudar(() => { if (r) Object.assign(r, v); else e.revisoes.push({ id: `rev-${ano}-${t}`, ...v }); }, 'Revisão salva');
    },
    excluir: r && (async () => (await confirmar('Excluir esta revisão?', 'As metas não mudam.', 'Excluir')) && mudar(() => { e.revisoes = e.revisoes.filter((x) => x !== r); })),
  });
}

// ---------- histórico de outro app: só consulta ----------
let acervos = null, buscaAc = '', tipoAc = 'feita', itemAc = null, qtdAc = 40;
const relerAcervos = () => N.lerAcervos().then((l) => { acervos = l; desenhar(); }).catch(() => { acervos = []; });
function telaAcervo() {
  if (!acervos) relerAcervos();
  const todos = (acervos || []).flatMap((a) => a.itens), limpa = window.ContasCategories.plain, alvo = limpa(buscaAc.trim()), l = todos.filter((i) => (tipoAc === 'aberta' ? ['aberta', 'abandonada'].includes(i.s) : i.s === tipoAc) && (!alvo || limpa([i.t, i.x, i.g, ...(i.i || []).map((y) => y[0])].join(' ')).includes(alvo))).sort((a, b) => ((a.d ?? '') < (b.d ?? '') ? 1 : -1));
  cena?.progresso(.3, 0, 0);
  if (acervos && !todos.length) return [topoSub('Histórico'), h('p', { className: 'suave', k: 'nada' }, 'Nenhum histórico importado.')];
  return [topoSub('Histórico', `${plural(todos.length, 'registro', 'registros')}, só para consulta`),
    h('p', { className: 'bloco', k: 'dica' }, 'Nada daqui conta nas metas, nos hábitos ou nas sequências. Com “Salvar no GitHub” ligado, ele chega sozinho aos seus outros aparelhos, pelo repositório privado. Uma tarefa concluída lá não prova que a atividade aconteceu naquele dia.'),
    h('div', { k: 'busca', className: 'busca' }, icone('magnifying-glass'), h('input', { type: 'search', 'aria-label': 'Procurar no histórico', placeholder: 'Procurar', value: buscaAc, autocomplete: 'off', oninput: (ev) => { buscaAc = ev.currentTarget.value; qtdAc = 40; desenhar(); } })),
    h('div', { k: 'tipo' }, segmento([['feita', 'Concluídas'], ['aberta', 'Em aberto'], ['nota', 'Notas']], tipoAc, (v) => { tipoAc = v; qtdAc = 40; desenhar(); }, 'Tipo')),
    h('p', { className: 'sub', k: 'n' }, plural(l.length, 'registro', 'registros')),
    h('ul', { className: 'lista', k: 'l' }, l.slice(0, qtdAc).map((i) => h('li', { k: i.id }, h('button', { 'aria-expanded': String(itemAc === i.id), onclick: () => { itemAc = itemAc === i.id ? null : i.id; desenhar(); } }, h('span', { className: 'par' }, h('span', {}, i.t || 'Sem título', h('small', {}, [i.g, i.s === 'abandonada' && 'abandonada'].filter(Boolean).join(', '))), h('span', {}, i.d ? `${curta(i.d)}/${i.d.slice(2, 4)}` : ''))),
      itemAc === i.id ? h('div', { className: 'dentro', k: 'd' }, i.x ? h('p', { className: 'sub nota' }, i.x) : null, i.i?.length ? h('ul', { className: 'pontos' }, i.i.map(([n, ok]) => h('li', {}, `${n}${ok ? ' (feito)' : ''}`))) : null, !i.x && !i.i?.length ? h('p', { className: 'sub' }, 'Sem mais detalhes.') : null,
        i.s === 'aberta' ? h('button', { className: 'leve', onclick: () => editarTarefa(null, { nome: i.t.slice(0, 120), nota: (i.x ?? '').slice(0, 2000), itens: (i.i || []).map(([n]) => ({ nome: n })) }) }, 'Criar tarefa a partir desta') : null) : null))),
    l.length > qtdAc ? h('button', { k: 'mais', className: 'borda', onclick: () => { qtdAc += 80; desenhar(); } }, 'Mostrar mais') : null];
}
const blocoAcervo = () => (acervos?.length ? h('section', { className: 'bloco', k: 'acervo' }, h('h2', {}, 'Histórico'), acervos.map((a) => h('p', {}, `${a.titulo}: ${plural(a.itens.length, 'registro', 'registros')}.`)), h('button', { className: 'borda', onclick: () => ir('acervo') }, 'Consultar')) : null);

// ---------- lembretes ----------
// Um app web sem servidor não consegue avisar com o app fechado. Quem avisa é a agenda do celular:
// o Norte monta um arquivo .ics com os lembretes ligados e a pessoa o adiciona à agenda.
const AGENDA = 'norte-agenda', DIA_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const diasAviso = (x) => (x.vezes ? x.prefere : x.mesVezes ? null : x.dias);
function regraIcs(x) {
  if (x.diaMes) return 'FREQ=MONTHLY;' + (x.diaMes === 31 ? 'BYMONTHDAY=-1' : x.diaMes > 28 ? `BYMONTHDAY=${Array.from({ length: x.diaMes - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1` : `BYMONTHDAY=${x.diaMes}`);
  const ds = diasAviso(x);
  if (!ds?.length) return null;
  return x.mes ? `FREQ=MONTHLY;BYDAY=${ds.map((d) => (x.mes === 5 ? -1 : x.mes) + DIA_ICS[d]).join(',')}` : `FREQ=WEEKLY;BYDAY=${ds.map((d) => DIA_ICS[d]).join(',')}`;
}
function eventoHabito(x) {
  const regra = regraIcs(x), hora = x.lembrete.hora.replace(':', '') + '00', junta = (d) => `${d.replace(/-/g, '')}T${hora}`;
  const cai = (d) => (!x.ate || d < x.ate) && diasAviso(x).includes(N.data(d).getDay()) && N.noMes(x, d), fora = (d) => N.pausa(e, d) || e.movidos.some((m) => m.h === x.id && m.de === d && m.para !== d);
  if (!regra) return null;
  let d = x.desde > N.hoje() ? x.desde : N.hoje(), i = 0;
  while (!(cai(d) && !fora(d))) { if (++i > 400) return null; d = N.soma(d, 1); }
  const sem = new Set(e.movidos.filter((m) => m.h === x.id && m.de > d && m.para !== m.de && cai(m.de)).map((m) => m.de));
  for (const p of e.pausas) for (let y = p.de > d ? p.de : d; y <= p.ate; y = N.soma(y, 1)) if (cai(y)) sem.add(y);
  return { uid: x.id, nome: x.nome, ini: junta(d), regra: regra + (x.ate ? `;UNTIL=${N.soma(x.ate, -1).replace(/-/g, '')}T235959` : ''), sem: [...sem].sort().map(junta), antes: 0 };
}
const eventoTarefa = (t) => ({ uid: t.id, nome: t.nome, ini: `${t.dia.replace(/-/g, '')}T${t.hora.replace(':', '')}00`, sem: [], antes: t.lembrete.antes });
function lembretes() {
  const hj = N.hoje();
  return [...e.habitos.filter((x) => x.lembrete?.hora && !(x.ate && x.ate <= hj)).map((x) => ({ x, tipo: 'h', quando: `${x.lembrete.hora}, ${frequencia(x)}` })),
    ...e.tarefas.filter((t) => t.lembrete && t.dia >= hj && t.hora && N.abertaT(t)).map((x) => ({ x, tipo: 't', quando: `${quando(x.dia)} às ${x.hora}${x.lembrete.antes ? `, ${x.lembrete.antes === 1440 ? '1 dia' : x.lembrete.antes === 60 ? '1 hora' : x.lembrete.antes + ' minutos'} antes` : ''}` }))];
}
function montarIcs(evs) {
  const limpo = (s) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1'), bytes = new TextEncoder();
  const dobra = (l) => { let s = '', n = 0; for (const c of l) { const b = bytes.encode(c).length; if (n + b > 73) { s += '\r\n '; n = 1; } s += c; n += b; } return s; }; // linhas de até 75 bytes, como o formato pede
  const agora = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Norte//Lembretes//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...evs.flatMap((v) => ['BEGIN:VEVENT', `UID:${v.uid}@norte`, `DTSTAMP:${agora}`, `DTSTART:${v.ini}`, 'DURATION:PT15M', ...(v.regra ? [`RRULE:${v.regra}`] : []), ...v.sem.map((s) => `EXDATE:${s}`), `SUMMARY:${limpo(v.nome)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${limpo(v.nome)}`, `TRIGGER:${v.antes ? '-' : ''}PT${v.antes}M`, 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR'].map(dobra).join('\r\n') + '\r\n';
}
async function entregarIcs(evs, nome) {
  const f = new File([montarIcs(evs)], nome, { type: 'text/calendar' });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [f] }); return true; } catch (err) { if (err.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(f);
  h('a', { href: url, download: nome }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
const eventosLigados = () => lembretes().filter((l) => l.x.lembrete.ligado).map((l) => (l.tipo === 'h' ? eventoHabito(l.x) : eventoTarefa(l.x))).filter(Boolean);
// só o que define o aviso: mudar o dia de hoje não conta como mudança
const marcaAgenda = () => JSON.stringify(lembretes().filter((l) => l.x.lembrete.ligado).map(({ x, tipo }) => [x.id, x.nome, x.lembrete, tipo === 'h' ? [regraIcs(x), x.ate] : [x.dia, x.hora]]).concat(e.pausas.map((p) => [p.de, p.ate])));
function telaLembretes() {
  const l = lembretes(), ligados = l.filter((x) => x.x.lembrete.ligado).length;
  let g = null; try { g = JSON.parse(localStorage.getItem(AGENDA)); } catch { /* sem registro da última vez */ }
  cena?.progresso(.4, 0, 0);
  return [topoSub('Lembretes', ligados ? `${plural(ligados, 'ligado', 'ligados')}` : 'Nenhum ligado'),
    h('section', { className: 'bloco', k: 'como' }, h('p', {}, 'O Norte não consegue avisar sozinho com o app fechado: isso exigiria um servidor. Por isso o aviso toca pela agenda do seu celular.'),
      h('ol', { className: 'pontos' }, ['Teste primeiro: o aviso deve tocar em cerca de 3 minutos, com o Norte fechado.', 'Se tocou, adicione os seus lembretes à agenda.', 'Se não tocou, a sua agenda ignora os avisos do arquivo. Nesse caso, ligue a notificação nela mesma.'].map((t) => h('li', {}, t))),
      h('button', { className: 'borda', onclick: async () => { const d = new Date(Date.now() + 180000), p = C.pad; if (await entregarIcs([{ uid: 'teste-' + d.getTime(), nome: 'Teste de lembrete do Norte', ini: `${C.dateKey(d).replace(/-/g, '')}T${p(d.getHours())}${p(d.getMinutes())}00`, sem: [], antes: 0 }], 'norte-teste.ics')) avisar('Abra o arquivo e adicione à agenda agora.'); } }, 'Testar neste celular')),
    l.length ? h('section', { k: 'l' }, h('h2', {}, 'Seus lembretes'), h('ul', { className: 'marcas' }, l.map(({ x, tipo, quando: q }) => h('li', { k: x.id }, h('button', { className: 'marca-nome', onclick: () => (tipo === 'h' ? editarHabito(x) : editarTarefa(x)) }, icone('bell'), h('span', {}, x.nome, h('small', {}, q))),
      h('label', { className: 'chaveta so' }, h('input', { type: 'checkbox', role: 'switch', checked: x.lembrete.ligado, 'aria-label': `Lembrete de ${x.nome}`, onchange: () => mudar(() => { x.lembrete = { ...x.lembrete, ligado: !x.lembrete.ligado }; }) }))))),
      h('button', { className: 'cheio', disabled: !ligados, onclick: async () => { const m = marcaAgenda(); if (await entregarIcs(eventosLigados(), 'norte-lembretes.ics')) { localStorage.setItem(AGENDA, JSON.stringify({ em: Date.now(), m })); desenhar(); } } }, `Levar ${plural(ligados, 'lembrete', 'lembretes')} para a agenda`),
      g ? h('p', { className: 'sub' }, `Arquivo gerado ${horaDe(g.em)}.${g.m !== marcaAgenda() ? ' Você mudou algo depois: apague da agenda os lembretes antigos do Norte e leve os novos.' : ''}`) : null,
      h('p', { className: 'sub' }, 'Desligar aqui vale para o próximo arquivo. Um aviso que já está na agenda precisa ser apagado lá.'))
      : h('p', { className: 'suave', k: 'nada' }, 'Para criar um, abra um hábito ou uma tarefa e preencha o campo Lembrete. Nada vem ligado sem você pedir.')];
}
const blocoLembretes = () => h('section', { className: 'bloco', k: 'lemb' }, h('h2', {}, 'Lembretes'), h('p', {}, 'Avisos com hora marcada, pela agenda do celular.'), h('button', { className: 'borda', onclick: () => ir('lembretes') }, 'Ver lembretes'));
