'use strict';
// Telas de apoio, abertas a partir das áreas do menu: corrida e corpo, comida do fim de semana,
// trimestres, trabalho e dinheiro do plano. Usa as peças e o estado de app.js, que carrega depois.
const DE_ONDE = { dados: 'hoje', tarefas: 'hoje', acervo: 'dados', lembretes: 'dados', corpo: 'hoje', comida: 'hoje', trimestre: 'metas', trabalho: 'metas', dinheiro: 'metas' };
const topoSub = (titulo, frase, ...mais) => h('header', { className: 'cab', k: 'cab' }, h('div', {}, h('h1', {}, titulo), frase && h('p', {}, frase)),
  h('div', { className: 'par-bt' }, mais, h('button', { className: 'redondo vidro', 'aria-label': 'Voltar', onclick: () => ir(DE_ONDE[area]) }, icone('x'))));
const area_ = (value, extra = {}) => h('textarea', { value: value ?? '', rows: 5, ...extra });
const dataDe = (value, extra = {}) => h('input', { type: 'date', value: value ?? '', ...extra });
const segmento = (ops, atual, muda, rotulo) => h('div', { className: 'segmento', role: 'group', 'aria-label': rotulo }, ops.map(([v, t]) => h('button', { type: 'button', k: String(v), 'aria-pressed': String(v === atual), onclick: () => muda(v) }, t)));
const dado = (rotulo, valor, dica) => h('div', { className: 'dado' }, h('span', {}, rotulo), h('b', {}, valor), dica && h('small', {}, dica));
const nomeMes = (mk) => `${MES[Number(mk.slice(5, 7)) - 1]} de ${mk.slice(0, 4)}`;
const comSinal = (v, txt) => (v > 0 ? '+' : v < 0 ? '−' : '') + txt(Math.abs(v));

// ---------- Corrida e corpo ----------
// "33:20", "1:02:10" ou "33,5" viram minutos
function lerTempo(t) {
  const p = String(t).trim().split(':');
  if (p.length === 1) return lerNum(t);
  if (p.length > 3 || p.some((x, i) => !/^\d{1,3}$/.test(x) || (i && Number(x) > 59))) return NaN;
  const n = p.map(Number);
  return p.length === 2 ? n[0] + n[1] / 60 : n[0] * 60 + n[1] + n[2] / 60;
}
function minSeg(v) {
  const s = Math.round(v * 60), hh = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, seg = String(s % 60).padStart(2, '0');
  return hh ? `${hh}:${String(m).padStart(2, '0')}:${seg}` : `${m}:${seg}`;
}
const pace = (c) => `${minSeg(c.min / c.km)} por km`;
let todasCorridas = false;
function telaCorpo() {
  const hj = N.hoje(), ini = N.semana(hj), l = [...e.corridas].sort((a, b) => (a.dia < b.dia ? 1 : -1)), ps = [...treino.pesos].reverse(), md = [...e.medidas].sort((a, b) => (a.dia < b.dia ? 1 : -1));
  const maior = l.filter((c) => c.continua).reduce((a, c) => (c.km > (a?.km ?? 0) ? c : a), null), cinco = l.filter((c) => c.km >= 5).reduce((a, c) => (c.min < (a?.min ?? 1e9) ? c : a), null);
  const metaPeso = e.metas.find((m) => m.fonte === 'peso' && !m.rascunho), td = metaPeso && N.tendencia(metaPeso, ctx());
  cena?.progresso(.6, 0, 0);
  return [
    topoSub('Corrida e corpo', `${plural(l.filter((c) => c.dia >= ini).length, 'corrida', 'corridas')} nesta semana`),
    h('section', { k: 'corridas' }, h('div', { className: 'topo' }, h('h2', {}, 'Corridas'), h('button', { className: 'redondo', 'aria-label': 'Registrar corrida', onclick: () => editarCorrida() }, icone('plus'))),
      l.length ? h('div', { className: 'dados' }, dado('Maior sem parar', maior ? `${num(maior.km, 2)} km` : '—', maior && quando(maior.dia)), dado('Melhor nos 5 km', cinco ? minSeg(cinco.min) : '—', cinco ? quando(cinco.dia) : 'Conta a partir de 5 km')) : null,
      l.length ? h('ul', { className: 'lista' }, (todasCorridas ? l : l.slice(0, 5)).map((c) => h('li', { k: c.id }, h('button', { onclick: () => editarCorrida(c) }, h('span', { className: 'par' }, h('span', {}, `${num(c.km, 2)} km em ${minSeg(c.min)}`, h('small', {}, [pace(c), c.continua ? 'sem parar' : 'com caminhada', c.nota].filter(Boolean).join(', '))), h('span', {}, quando(c.dia)))))))
        : [h('p', { className: 'suave' }, 'Registre distância e tempo. O ritmo por quilômetro é calculado sozinho.'), h('button', { className: 'cheio', onclick: () => editarCorrida() }, 'Registrar corrida')],
      l.length > 5 ? h('button', { className: 'leve', onclick: () => { todasCorridas = !todasCorridas; desenhar(); } }, todasCorridas ? 'Mostrar só as últimas' : `Ver todas as ${l.length}`) : null),
    h('section', { k: 'peso' }, h('h2', {}, 'Peso'),
      ps.length ? [h('p', {}, h('span', { className: 'grande' }, `${num(ps[0].kg, 2)} kg`), h('small', {}, ` ${quando(ps[0].dia)}`)),
        h('p', { className: 'sub' }, td ? `Tendência das últimas semanas: ${comSinal(td.porSemana, (v) => num(v, 2))} kg por semana.` : 'A tendência aparece com três pesagens em pelo menos duas semanas.'),
        h('ul', { className: 'lista' }, ps.slice(0, 8).map((p, i) => h('li', { k: p.dia + i }, h('span', { className: 'par linha' }, h('span', {}, `${num(p.kg, 2)} kg`, ps[i + 1] && h('small', {}, `${comSinal(p.kg - ps[i + 1].kg, (v) => num(v, 2))} kg desde a anterior`)), h('span', {}, quando(p.dia))))))]
        : h('p', { className: 'suave' }, 'Nenhuma pesagem ainda.'),
      h('p', { className: 'sub' }, 'O peso é registrado em Treino, dentro de Celular, na opção Corpo.'),
      h('button', { className: 'borda', onclick: () => ir('treino') }, 'Abrir Treino')),
    h('section', { k: 'medidas' }, h('div', { className: 'topo' }, h('h2', {}, 'Medidas'), h('button', { className: 'redondo', 'aria-label': 'Registrar medidas', onclick: () => editarMedida() }, icone('plus'))),
      md.length ? h('ul', { className: 'lista' }, md.slice(0, 8).map((m) => h('li', { k: m.id }, h('button', { onclick: () => editarMedida(m) }, h('span', { className: 'par' }, h('span', {}, [m.cintura && `Cintura ${num(m.cintura)} cm`, m.gordura && `Gordura ${num(m.gordura)}%`].filter(Boolean).join(', '), m.nota && h('small', {}, m.nota)), h('span', {}, quando(m.dia)))))))
        : h('p', { className: 'suave' }, 'Cintura e percentual de gordura, só quando você medir. Nada é estimado.')),
  ];
}
function editarCorrida(c) {
  const d = dataDe(c?.dia ?? N.hoje(), { max: N.hoje(), required: true }), km = numero(c?.km, { required: true, placeholder: '2,5' }), t = texto(c ? minSeg(c.min) : '', { required: true, inputMode: 'text', placeholder: '20:00' }), nota = texto(c?.nota, { maxLength: 140, placeholder: 'Opcional' });
  const seguida = h('input', { type: 'checkbox', role: 'switch', checked: c ? c.continua : true });
  janela(c ? 'Editar corrida' : 'Registrar corrida', [campo('Dia', d), h('div', { className: 'dois' }, campo('Distância (km)', km), campo('Tempo', t, 'Minutos e segundos')), h('label', { className: 'chaveta' }, h('span', {}, h('b', {}, 'Corri sem parar'), h('small', {}, 'Desligue se alternou com caminhada.')), seguida), campo('Anotação', nota)], {
    salvar: () => {
      const k = lerNum(km.value), m = lerTempo(t.value);
      if (!C.isDate(d.value) || d.value > N.hoje()) return 'Escolha um dia até hoje.';
      if (!(k > 0 && k <= 200)) return 'Informe a distância em quilômetros.';
      if (!(m > 0 && m <= 2880)) return 'Informe o tempo, como 20:00.';
      if (m / k < 2) return 'Esse tempo é curto demais para a distância. Confira os dois.';
      const v = { dia: d.value, km: k, min: Math.round(m * 60) / 60, continua: seguida.checked, nota: nota.value.trim() };
      mudar(() => { if (c) Object.assign(c, v); else e.corridas.push({ id: N.novoId(), criado: Date.now(), ...v }); }, `${num(k, 2)} km, ${pace(v)}`);
    },
    excluir: c && (async () => (await confirmar('Excluir esta corrida?', 'Ela sai das suas metas.', 'Excluir')) && mudar(() => { e.corridas = e.corridas.filter((x) => x !== c); }, 'Corrida excluída')),
  });
}
function editarMedida(m) {
  const d = dataDe(m?.dia ?? N.hoje(), { max: N.hoje(), required: true }), ci = numero(m?.cintura), go = numero(m?.gordura), nota = texto(m?.nota, { maxLength: 140, placeholder: 'Opcional' });
  janela('Medidas', [campo('Dia', d), h('div', { className: 'dois' }, campo('Cintura (cm)', ci), campo('Gordura (%)', go)), campo('Anotação', nota)], {
    salvar: () => {
      const a = lerNum(ci.value), b = lerNum(go.value);
      if (!C.isDate(d.value) || d.value > N.hoje()) return 'Escolha um dia até hoje.';
      if (a == null && b == null) return 'Preencha pelo menos uma medida.';
      if (a != null && !(a >= 30 && a <= 250)) return 'Confira a cintura, em centímetros.';
      if (b != null && !(b >= 2 && b <= 75)) return 'Confira o percentual de gordura.';
      const v = { dia: d.value, cintura: a, gordura: b, nota: nota.value.trim() };
      mudar(() => { if (m) Object.assign(m, v); else e.medidas.push({ id: N.novoId(), ...v }); });
    },
    excluir: m && (async () => (await confirmar('Excluir esta medida?', '', 'Excluir')) && mudar(() => { e.medidas = e.medidas.filter((x) => x !== m); })),
  });
}
const temPlanoCorpo = () => e.corridas.length || e.medidas.length || e.metas.some((m) => ['corrida', 'distancia', 'tempo5k', 'peso'].includes(m.fonte)) || e.habitos.some((x) => x.tipo === 'corrida');
const temPlanoComida = () => Object.keys(e.refeicoes).length || e.metas.some((m) => m.fonte === 'alimentacao') || e.habitos.some((x) => x.tipo === 'refeicoes');
function cartaoCorpo() {
  const ini = N.semana(N.hoje()), n = [...N.diasCorrida(e, treino)].filter((d) => d >= ini && d <= N.hoje()).length, alvo = e.habitos.find((x) => x.tipo === 'corrida' && !x.ate && x.vezes)?.vezes, ult = [...e.corridas].sort((a, b) => (a.dia < b.dia ? 1 : -1))[0];
  return cartao('c-treino c-corpo', 'corpo', 'Corrida e corpo', h('span', { className: 'grande' }, rola(n), h('small', {}, alvo ? ` de ${alvo}` : ' na semana')), sub(ult ? `${num(ult.km, 2)} km, ${quando(ult.dia)}` : 'Registre a primeira corrida.'));
}
function cartaoComida() {
  const s = N.sabadoDe(N.hoje()), f = e.refeicoes[s] ?? {}, n = N.REFEICOES.filter(([k]) => f[k]).length;
  return cartao('c-treino c-comida', 'comida', 'Fim de semana', h('span', { className: 'grande' }, rola(n), h('small', {}, ' de 4')), sub(N.pausa(e, s) ? 'Em pausa' : n === 4 ? 'Comida organizada' : `Refeições de ${curta(s)} e ${curta(N.soma(s, 1))}`));
}

// ---------- Comida do fim de semana ----------
let fds = null;
function marcarFds(k, v) {
  mudar(() => { const f = (e.refeicoes[fds] ??= {}); if (v == null || f[k] === v) delete f[k]; else f[k] = v; if (!Object.keys(f).length) delete e.refeicoes[fds]; });
}
function telaComida() {
  const agora = N.sabadoDe(N.hoje());
  fds ??= agora;
  const f = e.refeicoes[fds] ?? {}, ok = N.fdsOk(e, fds), n = N.REFEICOES.filter(([k]) => f[k]).length, pessoas = e.pessoas ?? 1, prontas = N.REFEICOES.filter(([k]) => f[k] !== 2).length, p = N.pausa(e, fds);
  const meta = e.metas.find((m) => m.fonte === 'alimentacao' && !m.rascunho), a = meta && N.andamento(meta, ctx()), ant = Object.keys(e.refeicoes).filter((s) => s < agora).sort().reverse().slice(0, 8);
  cena?.progresso(n / 4 * .99, n, 4);
  return [
    topoSub('Fim de semana', ok ? 'Comida organizada' : p ? `${p.nome}: nada é cobrado` : n ? `${n} de 4 refeições resolvidas` : 'Quatro refeições para resolver'),
    h('div', { className: 'navega', k: 'nav' }, h('button', { className: 'redondo vidro', 'aria-label': 'Fim de semana anterior', onclick: () => { fds = N.soma(fds, -7); desenhar(); } }, icone('caret-left')), h('b', {}, `${curta(fds)} e ${curta(N.soma(fds, 1))}`, h('small', {}, fds === agora ? 'este fim de semana' : fds > agora ? 'próximo' : 'já passou')),
      h('button', { className: 'redondo vidro', 'aria-label': 'Próximo fim de semana', disabled: fds > agora, onclick: () => { fds = N.soma(fds, 7); desenhar(); } }, icone('caret-right'))),
    h('section', { k: 'ref' }, h('h2', {}, 'Refeições'), h('p', { className: 'suave' }, 'O fim de semana conta quando as quatro estiverem resolvidas. Comer fora, planejado, também vale.'),
      h('ul', { className: 'marcas' }, N.REFEICOES.map(([k, nome]) => h('li', { k, className: f[k] ? 'feita' : '' }, h('span', { className: 'marca-nome' }, icone('fork-knife'), h('span', {}, nome)),
        h('span', { className: 'par-bt' }, [[1, 'Pronta'], [2, 'Lazer']].map(([v, t]) => h('button', { className: 'opcao', 'aria-pressed': String(f[k] === v), 'aria-label': `${nome}: ${t}`, onclick: () => marcarFds(k, v) }, t))))))),
    h('div', { className: 'topo' }, h('p', { className: 'sub' }, prontas ? `${plural(prontas * pessoas, 'porção', 'porções')} para ${plural(pessoas, 'pessoa', 'pessoas')}` : 'Nenhuma porção para preparar'),
      h('button', { className: 'leve', onclick: () => { const q = numero(pessoas); janela('Quantas pessoas', campo('Pessoas nas refeições', q), { salvar: () => { const v = lerNum(q.value); if (!(Number.isInteger(v) && v >= 1 && v <= 20)) return 'Informe de 1 a 20.'; mudar(() => { e.pessoas = v; }); } }); } }, 'Mudar')),
    h('section', { k: 'passos' }, h('h2', {}, 'Preparo na sexta'), h('div', { className: 'plano' }, N.PASSOS.map(([k, nome]) => h('label', { k }, h('input', { type: 'checkbox', checked: !!f[k], onchange: () => marcarFds(k, 1) }), h('span', {}, h('b', {}, nome)))))),
    meta ? h('section', { k: 'meta' }, h('h2', {}, 'No ano'), h('p', {}, h('span', { className: 'grande' }, rola(a.valor ?? 0)), h('small', {}, ` de ${meta.alvo} fins de semana`)), barra((a.valor ?? 0) / meta.alvo), a.folga != null && a.estado !== 'futura' ? h('p', { className: 'sub' }, textoFolga(meta, a)) : h('p', { className: 'sub' }, `Começa a contar em ${curta(meta.inicio)}.`)) : null,
    ant.length ? h('section', { k: 'ant' }, h('h2', {}, 'Anteriores'), h('ul', { className: 'lista' }, ant.map((s) => h('li', { k: s }, h('button', { onclick: () => { fds = s; scrollTo(0, 0); desenhar(); } }, h('span', { className: 'par' }, h('span', {}, `${curta(s)} e ${curta(N.soma(s, 1))}`), h('span', {}, N.fdsOk(e, s) ? 'Organizado' : `${N.REFEICOES.filter(([k]) => e.refeicoes[s][k]).length} de 4`))))))) : null,
  ];
}

// ---------- Trimestres ----------
let tri = null;
function telaTrimestre() {
  const hj = N.hoje(), anos = [...new Set(e.metas.filter((m) => m.fim).map((m) => Number(m.fim.slice(0, 4))))].sort(), ano = Number(hj.slice(0, 4));
  if (!tri) { const alvo = anoDoPlano(); tri = { ano: alvo, t: alvo > ano ? 1 : Math.ceil(Number(hj.slice(5, 7)) / 3) }; }
  const { ano: a, t } = tri, rev = e.revisoes.find((r) => r.id === `rev-${a}-${t}`), fim = N.fimTri(a, t), ini = t === 1 ? `${a}-01-01` : N.soma(N.fimTri(a, t - 1), 1);
  const l = e.metas.filter((m) => !m.rascunho && m.fonte !== 'acao').map((m) => ({ m, q: N.noTrimestre(m, ctx(), a, t) })).filter((x) => x.q), acoes = e.metas.filter((m) => m.fonte === 'acao' && !m.rascunho && m.fim >= ini && m.fim <= fim).sort((x, y) => (x.fim < y.fim ? -1 : 1));
  cena?.progresso(.99, 0, 0);
  return [
    topoSub('Trimestres', ini > hj ? `Começa em ${curta(ini)}` : fim < hj ? `Fechou em ${curta(fim)}` : `Até ${curta(fim)}, ${plural(N.dias(hj, fim), 'dia', 'dias')}`),
    anos.length > 1 ? h('div', { k: 'anos' }, segmento(anos.map((x) => [x, String(x)]), a, (v) => { tri = { ano: v, t }; desenhar(); }, 'Ano')) : null,
    h('div', { k: 'tris' }, segmento([1, 2, 3, 4].map((x) => [x, `${x}º tri`]), t, (v) => { tri = { ano: a, t: v }; desenhar(); }, 'Trimestre')),
    l.length ? h('section', { k: 'l' }, h('div', { className: 'topo' }, h('h2', {}, `Acumulado até ${curta(fim)}`)), h('ul', { className: 'lista' }, l.map(({ m, q }) => h('li', { k: m.id }, h('button', { 'aria-label': `${m.nome}: editar meta e marcos`, onclick: () => editarMeta(m) },
      h('span', { className: 'par' }, h('span', {}, m.nome, h('small', {}, q.plano == null ? 'Só acompanhar' : `Plano: ${alvoTxt(m, q.plano)}`)), h('span', { className: 'real' }, q.real == null ? (ini > hj ? 'Ainda não começou' : 'Sem registro') : valorTxt(m, q.real), q.plano != null && q.real != null ? h('small', { className: q.ok ? 'ritmo' : q.fechado ? 'atras' : '' }, q.ok ? 'alcançado' : q.fechado ? 'não alcançado' : `falta ${valorTxt(m, Math.abs(q.plano - q.real))}`) : null)),
      q.plano != null && !N.desce(m) ? barra(Math.max(0, q.real ?? 0) / q.plano) : null))))) : h('p', { className: 'suave', k: 'nada' }, 'Nenhuma meta neste trimestre.'),
    acoes.length ? h('section', { k: 'ac' }, h('h2', {}, 'Ações com prazo'), acoes.map(cartaoAcao)) : null,
    h('p', { className: 'sub', k: 'dica' }, 'Toque em uma meta para mudar o alvo, o prazo ou os marcos. O plano anterior fica anotado nela.'),
    h('section', { k: 'rev', className: 'bloco' }, h('h2', {}, 'Revisão do trimestre'), rev ? [rev.bom && h('p', { className: 'nota' }, h('b', {}, 'O que funcionou: '), rev.bom), rev.muda && h('p', { className: 'nota' }, h('b', {}, 'O que vou mudar: '), rev.muda), h('small', {}, `Escrita em ${curta(rev.dia)}/${rev.dia.slice(0, 4)}`)] : h('p', {}, 'Um espaço para anotar o que funcionou e o que mudar. Escreva quando quiser.'),
      h('button', { className: 'borda', onclick: () => editarRevisao(a, t, rev) }, rev ? 'Editar revisão' : 'Escrever revisão')),
  ];
}

// ---------- Trabalho ----------
const TIPOS_TRAB = { entrega: 'Entrega', delegacao: 'Atividade delegada', melhoria: 'Melhoria de processo', automacao: 'Automação', feedback: 'Feedback recebido', revisao: 'Revisão de prioridades' };
let filtroTrab = 'abertas';
function telaTrabalho() {
  const ano = N.hoje().slice(0, 4), i = N.trabalho(e, `${ano}-01-01`), hj = N.hoje(), acoes = e.metas.filter((m) => m.fonte === 'acao' && m.grupo === 'trabalho').sort((a, b) => ((a.fim ?? '9') < (b.fim ?? '9') ? -1 : 1));
  const aberta = (x) => ['entrega', 'delegacao'].includes(x.tipo) && !x.feito, l = e.trabalho.filter((x) => (filtroTrab === 'abertas' ? aberta(x) : !aberta(x))).sort((a, b) => (filtroTrab === 'abertas' ? ((a.prazo || '9') < (b.prazo || '9') ? -1 : 1) : (a.feito || a.dia) < (b.feito || b.dia) ? 1 : -1));
  cena?.progresso(.7, 0, 0);
  return [
    topoSub('Trabalho', `Registros de ${ano}`, h('button', { className: 'redondo vidro', 'aria-label': 'Novo registro', onclick: () => editarTrab() }, icone('plus'))),
    h('section', { k: 'ind' }, h('h2', {}, 'Entregas no prazo'), i.medidas ? [h('p', {}, h('span', { className: 'grande' }, rola(Math.round(i.pct * 100)), '%'), h('small', {}, ` ${i.noPrazo} de ${plural(i.medidas, 'entrega', 'entregas')} com prazo`)), barra(i.pct)] : h('p', { className: 'suave' }, 'O percentual aparece quando houver uma entrega com prazo já feita ou vencida.'),
      h('div', { className: 'dados' }, dado('Delegadas', num(i.delegadas)), dado('Melhorias', num(i.melhorias)), dado('Automações', num(i.automacoes)), dado('Feedbacks', num(i.feedbacks)), i.minutos ? dado('Tempo economizado', horas(i.minutos), 'Só o que você mediu') : null)),
    acoes.length ? h('section', { k: 'ac' }, h('h2', {}, 'Passos do ano'), acoes.map(cartaoAcao)) : null,
    h('section', { k: 'reg' }, h('h2', {}, 'Registros'), segmento([['abertas', 'Em aberto'], ['feitas', 'Registrados']], filtroTrab, (v) => { filtroTrab = v; desenhar(); }, 'Quais'),
      l.length ? h('ul', { className: 'lista' }, l.slice(0, 60).map((x) => h('li', { k: x.id }, h('button', { onclick: () => editarTrab(x) }, h('span', { className: 'par' }, h('span', {}, x.nome, h('small', {}, [TIPOS_TRAB[x.tipo], x.com, x.min && `${horas(x.min)} economizados`].filter(Boolean).join(', '))), h('span', { className: !x.feito && x.prazo && x.prazo < hj ? 'atras' : '' }, x.feito ? `feito ${quando(x.feito)}` : x.prazo ? `até ${quando(x.prazo)}` : quando(x.dia), x.feito && x.prazo ? h('small', { className: x.feito <= x.prazo ? 'ritmo' : 'atras' }, x.feito <= x.prazo ? 'no prazo' : 'fora do prazo') : null))))))
        : h('p', { className: 'suave' }, filtroTrab === 'abertas' ? 'Nenhuma entrega ou delegação em aberto.' : 'Nada registrado ainda.'),
      h('button', { className: 'cheio', onclick: () => editarTrab() }, 'Novo registro')),
  ];
}
function editarTrab(x) {
  const tipo = escolha(Object.entries(TIPOS_TRAB), x?.tipo ?? 'entrega', () => ver()), nome = texto(x?.nome, { required: true, maxLength: 120, placeholder: 'O que é' }), prazo = dataDe(x?.prazo), feito = dataDe(x?.feito, { max: N.hoje() }), dia_ = dataDe(x?.dia ?? N.hoje(), { max: N.hoje(), required: true }), com = texto(x?.com, { placeholder: 'Nome ou área' }), min = numero(x?.min, { placeholder: 'Só se você mediu' }), nota = area_(x?.nota, { rows: 3, maxLength: 600, placeholder: 'Opcional' });
  const cPrazo = campo('Prazo', prazo), cFeito = campo('Feito em', feito, 'Deixe em branco enquanto estiver aberto.'), cCom = campo('Com quem', com), cMin = campo('Minutos economizados por mês', min);
  const ver = () => { const t = tipo.value; cPrazo.hidden = cFeito.hidden = !['entrega', 'delegacao'].includes(t); cCom.hidden = !['delegacao', 'feedback'].includes(t); cMin.hidden = !['melhoria', 'automacao'].includes(t); };
  ver();
  janela(x ? 'Editar registro' : 'Novo registro', [campo('Tipo', tipo), campo('Descrição', nome), cCom, cPrazo, cFeito, cMin, campo('Registrado em', dia_), campo('Anotação', nota)], {
    salvar: () => {
      const m = cMin.hidden ? null : lerNum(min.value);
      if (!nome.value.trim()) return 'Descreva o registro.';
      if (!C.isDate(dia_.value)) return 'Escolha o dia do registro.';
      if (m != null && !(m > 0 && m <= 20000)) return 'Confira os minutos economizados.';
      const v = { tipo: tipo.value, nome: nome.value.trim(), dia: dia_.value, prazo: cPrazo.hidden ? null : prazo.value || null, feito: cFeito.hidden ? null : feito.value || null, com: cCom.hidden ? '' : com.value.trim(), min: m, nota: nota.value.trim() };
      mudar(() => { if (x) Object.assign(x, v); else e.trabalho.push({ id: N.novoId(), ...v }); });
    },
    excluir: x && (async () => (await confirmar('Excluir este registro?', '', 'Excluir')) && mudar(() => { e.trabalho = e.trabalho.filter((y) => y !== x); })),
  });
}

// ---------- Dinheiro do plano ----------
let mesDin = null;
function telaDinheiro() {
  const agora = C.monthKey(new Date()); mesDin ??= agora;
  const mk = mesDin, nav = h('div', { className: 'navega', k: 'nav' }, h('button', { className: 'redondo vidro', 'aria-label': 'Mês anterior', onclick: () => { mesDin = C.shiftMonth(mk, -1); desenhar(); } }, icone('caret-left')), h('b', {}, nomeMes(mk)), h('button', { className: 'redondo vidro', 'aria-label': 'Próximo mês', onclick: () => { mesDin = C.shiftMonth(mk, 1); desenhar(); } }, icone('caret-right')));
  let d = null, falha = null;
  try { d = N.lerFin(); } catch (err) { falha = err.message; }
  cena?.progresso(.5, 0, 0);
  if (!d) return [topoSub('Dinheiro do plano'), h('p', { className: 'suave', k: 'nada' }, falha ? `Não consegui ler as finanças: ${falha}.` : 'Cadastre suas contas em Finanças para comparar com o plano.'), h('button', { k: 'ir', className: 'cheio', onclick: () => ir('financas') }, 'Abrir Finanças')];
  const x = N.dinheiro(d, e, mk), meta = e.metas.find((m) => m.fonte === 'reserva' && !m.rascunho), ultimo = `${mk}-${C.pad(C.daysIn(mk))}`;
  const espera = meta && (ultimo < meta.inicio ? null : (ultimo >= meta.fim ? meta.alvo : meta.marcos?.filter((p) => p.dia <= ultimo).at(-1)?.valor ?? meta.base ?? 0) * 100), tem = mk === agora ? x.reserva : mk < agora ? window.ContasProjection.reserve(d, N.data(ultimo)).current : null;
  const dif = espera != null && tem != null ? tem - espera : null, cabe = meta ? x.reserva + x.sobra : null;
  return [
    topoSub('Dinheiro do plano', 'Compara o que está em Finanças com o seu plano'), nav,
    h('section', { k: 'res' }, h('h2', {}, 'Reserva guardada'), h('p', { className: 'grande' }, tem == null ? '—' : reais(tem)),
      h('p', { className: 'sub' }, espera == null ? 'Sem meta de reserva neste mês.' : `Esperado no fechamento do mês: ${reais(espera)}.${dif == null ? '' : dif >= 0 ? ` Você está ${dif ? reais(dif) + ' à frente' : 'no ponto'}.` : ` Faltam ${reais(-dif)}.`}`),
      h('p', { className: 'sub' }, 'Conta só o que foi marcado como guardado em Finanças. Saldo em conta e sobra prevista não são reserva.')),
    h('section', { k: 'mes' }, h('h2', {}, 'No mês'), h('div', { className: 'dados' }, dado('Receita recebida', reais(x.receita), `de ${reais(x.receitaPrevista)} previstos`), dado('Despesa paga', reais(x.despesa), `de ${reais(x.despesaPrevista)} previstos`), dado('Recebido menos pago', reais(x.saldo)), x.semValor ? dado('Sem valor ainda', plural(x.semValor, 'conta', 'contas'), 'Pendentes, fora da soma') : null)),
    x.desvios.length ? h('section', { k: 'desv' }, h('h2', {}, dif < 0 ? 'O que mais pesou' : 'Fora do esperado'), h('ul', { className: 'lista' }, x.desvios.slice(0, 5).map((v, i) => h('li', { k: v.nome + i }, h('span', { className: 'par linha' }, h('span', {}, v.nome, h('small', {}, v.porque)), h('span', { className: 'atras' }, '+' + reais(v.cents))))))) : null,
    h('section', { k: 'lim' }, h('div', { className: 'topo' }, h('h2', {}, 'Limites'), h('button', { className: 'leve', onclick: () => ir('financas') }, 'Editar em Finanças')),
      x.limites.length ? h('ul', { className: 'lista' }, x.limites.map((l) => h('li', { k: l.id }, h(l.meu ? 'button' : 'div', { className: 'limite', onclick: l.meu ? () => editarLimite(l.meu) : null }, h('span', { className: 'par' }, h('span', {}, l.nome, h('small', {}, [l.periodo !== 'mes' && `a cada ${l.periodo}`, ...l.itens.slice(0, 5).map((i) => `${i.nome} ${reais(i.cents)}`)].filter(Boolean).join(', '))), h('span', { className: l.usado > l.limite ? 'atras' : '' }, reais(l.usado), h('small', {}, `de ${reais(l.limite)}`))), barra(l.limite ? l.usado / l.limite : 0))))) : h('p', { className: 'suave' }, 'Nenhum limite cadastrado para este mês.')),
    x.cats.length ? h('section', { k: 'cat' }, h('h2', {}, 'Por categoria'), h('ul', { className: 'lista' }, x.cats.map((c) => h('li', { k: c.id }, h('span', { className: 'par linha' }, h('span', {}, c.nome, h('small', {}, c.subs.slice(0, 5).map((i) => `${i.nome} ${reais(i.cents)}`).join(', '))), h('span', {}, reais(c.cents), h('small', {}, c.antes ? `mês anterior ${reais(c.antes)}` : ''))))), x.eventos.map((v) => h('li', { k: 'ev' + v.nome }, h('span', { className: 'par linha' }, h('span', {}, v.nome, h('small', {}, 'Evento, separado dos gastos do mês')), h('span', {}, reais(v.cents))))))) : null,
    meta && cabe != null && meta.fim >= N.hoje() ? h('section', { k: 'dez' }, h('h2', {}, `Até ${curta(meta.fim)}`), h('p', { className: 'sub' }, `Reserva de hoje mais as sobras previstas até dezembro de ${agora.slice(0, 4)}: ${reais(cabe)}, para uma meta de ${reais(meta.alvo * 100)}. ${agora.slice(0, 4) !== meta.fim.slice(0, 4) ? 'A projeção de ' + meta.fim.slice(0, 4) + ' aparece quando o ano começar.' : cabe >= meta.alvo * 100 ? 'Cabe, se as sobras forem guardadas.' : 'Do jeito que está, ainda não cabe.'}${x.incompleto ? ' Há contas sem valor ou sem estimativa, então o número pode mudar.' : ''}`)) : null,
  ];
}
function editarLimite(l) {
  const nome = texto(l.nome, { required: true }), v = numero(l.cents / 100, { required: true }), m = escolha([[2, '2 meses'], [3, '3 meses'], [6, '6 meses'], [12, '12 meses']], l.meses), p = texto(l.palavra, { placeholder: l.nome });
  janela('Editar limite', [campo('Nome', nome), h('div', { className: 'dois' }, campo('Limite (R$)', v), campo('A cada', m)), campo('Palavra no nome da despesa', p, 'O gasto entra aqui quando o nome dele contém esta palavra.')], {
    salvar: () => { const n = lerNum(v.value); if (!nome.value.trim()) return 'Dê um nome ao limite.'; if (!(n > 0)) return 'Informe o limite em reais.'; mudar(() => Object.assign(l, { nome: nome.value.trim(), cents: Math.round(n * 100), meses: Number(m.value), palavra: p.value.trim() })); },
    excluir: async () => (await confirmar(`Excluir o limite “${l.nome}”?`, 'Os gastos não mudam.', 'Excluir')) && mudar(() => { e.limites = e.limites.filter((x) => x !== l); }),
  });
}

// ---------- Pausas, horários e dia trocado ----------
function editarPausa(p) {
  const nome = texto(p?.nome, { required: true, placeholder: 'Férias, viagem, semana de provas…' }), de = dataDe(p?.de ?? N.hoje(), { required: true }), ate = dataDe(p?.ate ?? N.soma(N.hoje(), 6), { required: true });
  janela(p ? 'Editar pausa' : 'Nova pausa', [h('p', { className: 'suave' }, 'Nesses dias nada é cobrado nem conta como atraso. O que você fizer continua valendo.'), campo('Motivo', nome), h('div', { className: 'dois' }, campo('Do dia', de), campo('Até o dia', ate))], {
    salvar: () => {
      if (!nome.value.trim()) return 'Dê um nome para a pausa.';
      if (!C.isDate(de.value) || !C.isDate(ate.value) || ate.value < de.value) return 'O último dia precisa ser igual ou depois do primeiro.';
      const v = { nome: nome.value.trim(), de: de.value, ate: ate.value };
      mudar(() => { if (p) Object.assign(p, v); else e.pausas.push({ id: N.novoId(), ...v }); }, 'Pausa salva');
    },
    excluir: p && (async () => (await confirmar(`Excluir “${p.nome}”?`, 'Esses dias voltam a ser cobrados.', 'Excluir')) && mudar(() => { e.pausas = e.pausas.filter((x) => x !== p); })),
  });
}
const blocoPausas = () => h('section', { className: 'bloco', k: 'pausas' }, h('h2', {}, 'Férias e pausas'), h('p', {}, 'Dias em que nada é cobrado. O plano se ajusta sozinho.'),
  e.pausas.length ? h('ul', { className: 'lista' }, [...e.pausas].sort((a, b) => (a.de < b.de ? 1 : -1)).map((p) => h('li', { k: p.id }, h('button', { onclick: () => editarPausa(p) }, h('span', { className: 'par' }, h('span', {}, p.nome), h('span', {}, `${curta(p.de)} a ${curta(p.ate)}`)))))) : null, h('button', { className: 'borda', onclick: () => editarPausa() }, 'Nova pausa'));
function editarHorario(x) {
  const nome = texto(x?.nome, { required: true, placeholder: 'Ex.: Acordar' }), hora = h('input', { type: 'time', value: x?.hora ?? '' }), nota = texto(x?.nota, { maxLength: 80, placeholder: 'Ex.: dias de academia' });
  janela(x ? 'Editar horário' : 'Novo horário', [campo('O quê', nome), campo('Horário', hora, 'Deixe em branco enquanto não estiver definido.'), campo('Quando vale', nota)], {
    salvar: () => { if (!nome.value.trim()) return 'Escreva o nome.'; const v = { nome: nome.value.trim(), hora: hora.value || null, nota: nota.value.trim() }; mudar(() => { if (x) Object.assign(x, v); else e.horarios.push({ id: N.novoId(), ...v }); }); },
    excluir: x && (async () => (await confirmar(`Excluir “${x.nome}”?`, '', 'Excluir')) && mudar(() => { e.horarios = e.horarios.filter((y) => y !== x); })),
  });
}
const secaoHorarios = () => (e.horarios.length ? h('section', { k: 'horas' }, h('div', { className: 'topo' }, h('h2', {}, 'Horários de referência'), h('button', { className: 'redondo', 'aria-label': 'Novo horário', onclick: () => editarHorario() }, icone('plus'))),
  h('ul', { className: 'lista' }, [...e.horarios].sort((a, b) => ((a.hora || '99') < (b.hora || '99') ? -1 : 1)).map((x) => h('li', { k: x.id }, h('button', { onclick: () => editarHorario(x) }, h('span', { className: 'par' }, h('span', {}, x.nome, x.nota ? h('small', {}, x.nota) : null), h('span', {}, x.hora || 'a definir'))))))) : null);
function mudarDia(x) {
  const jaVeio = e.movidos.find((m) => m.h === x.id && m.para === dia && m.de !== dia), para = dataDe(N.soma(dia, 1), { required: true });
  janela(`${x.nome} em outro dia`, [h('p', { className: 'suave' }, `Só desta vez. O padrão do hábito continua o mesmo.${jaVeio ? ` Era para ${quando(jaVeio.de)}.` : ''}`), campo('Fazer em', para)], {
    rotulo: 'Mudar o dia',
    salvar: () => {
      if (!C.isDate(para.value) || para.value === dia) return 'Escolha outro dia.';
      if (para.value < x.desde) return 'Esse hábito ainda não tinha começado nesse dia.';
      const v = para.value;
      mudar(() => {
        if (jaVeio) { if (v === jaVeio.de) e.movidos = e.movidos.filter((m) => m !== jaVeio); else jaVeio.para = v; } else { e.movidos = e.movidos.filter((m) => !(m.h === x.id && m.de === dia)); e.movidos.push({ id: `${x.id}|${dia}`, h: x.id, de: dia, para: v }); }
        const f = e.feitos[dia]; if (f?.[x.id] === 0) { delete f[x.id]; if (!Object.keys(f).length) delete e.feitos[dia]; }
      }, `${x.nome} passou para ${quando(v)}`);
    },
  });
}

// ---------- ponto de restauração ----------
function blocoPonto() {
  const p = N.ponto();
  return p && h('section', { className: 'bloco', k: 'ponto' }, h('h2', {}, 'Ponto de restauração'), h('p', {}, `Como estava antes de: ${p.motivo}, ${horaDe(p.em)}.`),
    h('button', { className: 'borda', onclick: async () => {
      if (!await confirmar('Voltar a esse ponto?', 'Rotina, estudos, metas e finanças voltam a como estavam. O que você registrou depois sai. Os treinos não mudam.', 'Voltar')) return;
      try { T.desfizTudo(); if (p.acervo) T.naoTrazer(p.acervo); await N.voltarPonto(); acervos = null; e = N.carregar(); agendarRotina(300); $('modulos').replaceChildren(); await atualizar(); avisar('Pronto, voltou a como estava.'); } catch (err) { avisar('Não consegui voltar: ' + err.message); }
    } }, 'Voltar a esse ponto'));
}
