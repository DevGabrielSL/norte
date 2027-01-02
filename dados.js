'use strict';
// Dados e contas do Norte, sem tela. Rotina, estudo e metas ficam em "norte-v1" (localStorage).
// Treino e finanças continuam nos formatos dos apps de origem, em bancos próprios do Norte.
(function (root) {
  const C = root.ContasCore, P = root.ContasProjection, S = root.ContasSchema, J = root.ContasMerge;
  const CHAVE = 'norte-v1', FIN = 'norte-financas', DB = 'norte-treino';
  const ORIGEM = { fin: 'contas-v2', db: 'treino-evolucao-local-android-v1' }; // só leitura, sempre
  const FORMATO_TREINO = 'treino-evolucao-android-v1';

  // ---------- datas (texto AAAA-MM-DD, hora local) ----------
  const chaveDia = C.dateKey;
  const hoje = () => chaveDia(new Date());
  const data = (d) => new Date(d + 'T12:00:00');
  const soma = (d, n) => { const x = data(d); x.setDate(x.getDate() + n); return chaveDia(x); };
  const semana = (d) => soma(d, -((data(d).getDay() + 6) % 7)); // segunda-feira
  const dias = (a, b) => Math.round((data(b) - data(a)) / 864e5);
  const novoId = () => crypto.randomUUID();

  // ---------- estado próprio ----------
  const LISTAS = ['habitos', 'materias', 'estudos', 'metas', 'corridas', 'medidas', 'pausas', 'movidos', 'trabalho', 'horarios', 'limites', 'tarefas', 'revisoes'];
  const MAPAS = ['feitos', 'refeicoes', 'semanas']; // dia (ou semana) -> chave -> valor
  // dados de versões anteriores ganham as partes que faltam, vazias; nada do que existe é mexido
  function completar(e) {
    for (const k of LISTAS) e[k] ??= [];
    for (const k of MAPAS) e[k] ??= {};
    return e;
  }
  const vazio = () => completar({ version: 1, cronometro: null });
  // rascunho: meta ainda sem número ou prazo; aparece no app, mas não conta como atraso
  const agendaOk = (a) => a == null || (Array.isArray(a) && a.length === 7 && a.every((x) => Number.isFinite(x) && x >= 0));
  const metaOk = (m) => typeof m.nome === 'string' && agendaOk(m.agenda) && (m.fonte === 'acao' && !m.rascunho ? C.isDate(m.inicio) && C.isDate(m.fim) : m.rascunho
    ? [m.inicio, m.fim].every((d) => d == null || C.isDate(d)) && (m.alvo == null || Number.isFinite(m.alvo))
    : C.isDate(m.inicio) && C.isDate(m.fim) && Number.isFinite(m.alvo)) && (m.marcos == null || (Array.isArray(m.marcos) && m.marcos.every((x) => C.isDate(x?.dia) && Number.isFinite(x.valor))));
  const horaOk = (x) => x == null || /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
  const tarefaOk = (t) => typeof t.nome === 'string' && !!t.nome.trim() && [t.dia, t.prazo, t.feitaEm].every((d) => d == null || C.isDate(d)) && horaOk(t.hora) && (t.prioridade == null || [0, 1, 2, 3].includes(t.prioridade))
    && (t.situacao == null || !!SITUACOES[t.situacao]) && (t.itens == null || (Array.isArray(t.itens) && t.itens.every((i) => typeof i?.nome === 'string')));
  const inteiro = (v, max) => v == null || (Number.isInteger(v) && v >= 1 && v <= max);
  // planoFin: só a definição dos limites e da meta de reserva que vieram do plano. Nunca contas, valores pagos ou lançamentos.
  const centsOk = (v) => Number.isSafeInteger(v) && v > 0;
  const planoFinOk = (p) => p == null || (Array.isArray(p.orcamentos) && p.orcamentos.every((x) => typeof x?.chave === 'string' && typeof x.nome === 'string' && centsOk(x.cents) && Array.isArray(x.catIds) && x.catIds.length > 0 && x.catIds.every((c) => typeof c === 'string') && C.isMonth(x.de))
    && (p.reserva == null || (centsOk(p.reserva.cents) && C.isMonth(p.reserva.de) && C.isMonth(p.reserva.ate))));
  function conferir(e) {
    if (!e || e.version !== 1 || !e.feitos || typeof e.feitos !== 'object') throw new Error('formato não reconhecido');
    completar(e);
    for (const l of MAPAS) if (typeof e[l] !== 'object' || Array.isArray(e[l])) throw new Error(`parte “${l}” inválida`);
    for (const l of LISTAS) {
      if (!Array.isArray(e[l]) || e[l].some((x) => !x || typeof x.id !== 'string')) throw new Error(`lista “${l}” inválida`);
    }
    if (e.habitos.some((h) => typeof h.nome !== 'string' || !Array.isArray(h.dias) || !C.isDate(h.desde) || (h.vezes != null && !(h.vezes >= 1 && h.vezes <= 7)) || !inteiro(h.mes, 5) || !inteiro(h.mesVezes, 28) || !inteiro(h.diaMes, 31) || !horaOk(h.lembrete?.hora))) throw new Error('hábito inválido');
    if (e.estudos.some((x) => !C.isDate(x.dia) || !(x.min > 0))) throw new Error('registro de estudo inválido');
    if (e.metas.some((m) => !metaOk(m))) throw new Error('meta inválida');
    if (e.tarefas.some((t) => !tarefaOk(t))) throw new Error('tarefa inválida');
    if (e.materias.some((m) => !agendaOk(m.agenda))) throw new Error('matéria inválida');
    if (e.corridas.some((c) => !C.isDate(c.dia) || !(c.km > 0) || !(c.min > 0))) throw new Error('corrida inválida');
    if (e.medidas.some((m) => !C.isDate(m.dia))) throw new Error('medida inválida');
    if (e.pausas.some((p) => !C.isDate(p.de) || !C.isDate(p.ate) || p.ate < p.de)) throw new Error('pausa inválida');
    if (e.movidos.some((m) => !C.isDate(m.de) || !C.isDate(m.para))) throw new Error('mudança de dia inválida');
    if (e.trabalho.some((x) => !C.isDate(x.dia) || typeof x.nome !== 'string')) throw new Error('registro de trabalho inválido');
    if (e.limites.some((l) => !(l.cents > 0) || !(l.meses >= 1))) throw new Error('limite inválido');
    if (!planoFinOk(e.planoFin)) throw new Error('limite do plano inválido');
    if ((e.horasSemana != null && !(e.horasSemana >= 0)) || (e.horasDesde != null && !C.isDate(e.horasDesde))) throw new Error('alvo de estudo inválido');
    return e;
  }
  let aviso = null;
  function carregar() {
    aviso = null;
    const t = localStorage.getItem(CHAVE);
    if (t == null) return vazio();
    try { return conferir(JSON.parse(t)); } catch (err) {
      localStorage.setItem(CHAVE + '-danificado', t);
      aviso = `Não consegui abrir a rotina, os estudos e as metas (${err instanceof SyntaxError ? 'arquivo danificado' : err.message}). Guardei uma cópia do que havia; restaure um backup em Ajustes.`;
      return vazio();
    }
  }
  const gravar = (e) => localStorage.setItem(CHAVE, JSON.stringify(e));

  // ---------- banco do treino ----------
  const pedido = (r) => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  // criar=false: se o banco não existe, desiste sem criar nada
  function abrir(nome, criar) {
    return new Promise((ok, erro) => {
      const r = indexedDB.open(nome, criar ? 1 : undefined);
      let novo = false;
      r.onupgradeneeded = () => {
        if (criar) r.result.createObjectStore('documents', { keyPath: 'id' });
        else { novo = true; r.transaction.abort(); }
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => (novo ? ok(null) : erro(r.error));
      r.onblocked = () => erro(new Error('feche as outras abas do app'));
    });
  }
  async function lerTreino(nome = DB) {
    const db = await abrir(nome, nome === DB);
    if (!db) return null;
    try {
      if (!db.objectStoreNames.contains('documents')) return null;
      return (await pedido(db.transaction('documents', 'readonly').objectStore('documents').get('primary')))?.value ?? null;
    } finally { db.close(); }
  }
  async function gravarTreino(doc) {
    const db = await abrir(DB, true);
    try {
      await new Promise((ok, erro) => {
        const tx = db.transaction('documents', 'readwrite'), os = tx.objectStore('documents');
        tx.oncomplete = ok; tx.onerror = tx.onabort = () => erro(tx.error);
        os.get('primary').onsuccess = (ev) => {
          const antes = ev.target.result;
          if (antes?.value) os.put({ id: 'recovery-before-import', value: antes.value, created_at: new Date().toISOString() });
          os.put({ id: 'primary', generation: (antes?.generation ?? 0) + 1, value: doc });
          os.delete(ANCESTRAL); // veio um conjunto inteiro de fora: a nuvem junta tudo de novo, sem apagar nada
        };
      });
    } finally { db.close(); }
  }
  // usados só pela sincronização (nuvem.js): a gravação só vale se ninguém mexeu nos treinos desde a leitura
  const ANCESTRAL = 'norte-ancestral';
  const treinoVazio = () => ({ format: FORMATO_TREINO, version: 1, base: null, overlay: { exercises: [], exercise_variants: [], sessions: [], sets: [], weigh_ins: [] }, settings: { weekly_goal: 4, templates: [] }, revision: 0, updated_at: null, last_backup_revision: 0, last_backup_at: null });
  async function lerTreinoReg() {
    const db = await abrir(DB, true);
    try {
      const os = db.transaction('documents', 'readonly').objectStore('documents');
      const [p, a] = await Promise.all([pedido(os.get('primary')), pedido(os.get(ANCESTRAL))]);
      return { doc: p?.value ?? null, geracao: p?.generation ?? 0, ancestral: a?.value ?? null };
    } finally { db.close(); }
  }
  async function trocarTreino(doc, geracao, ancestral, guardarAntes) {
    const db = await abrir(DB, true);
    try {
      return await new Promise((ok, erro) => {
        const tx = db.transaction('documents', 'readwrite'), os = tx.objectStore('documents');
        let feito = true;
        tx.oncomplete = () => ok(feito); tx.onerror = tx.onabort = () => erro(tx.error);
        os.get('primary').onsuccess = (ev) => {
          const antes = ev.target.result;
          if (doc) {
            if ((antes?.generation ?? 0) !== geracao) { feito = false; return; }
            if (guardarAntes && antes?.value) os.put({ id: 'recovery-before-import', value: antes.value, created_at: new Date().toISOString() });
            os.put({ id: 'primary', generation: geracao + 1, value: doc });
          }
          os.put({ id: ANCESTRAL, value: ancestral });
        };
      });
    } finally { db.close(); }
  }
  function conferirTreino(doc) {
    if (doc?.format !== FORMATO_TREINO || doc.version !== 1 || !doc.settings || !['sessions', 'sets', 'weigh_ins', 'exercises', 'exercise_variants'].every((k) => Array.isArray(doc.overlay?.[k]))) throw new Error('os dados de treino não estão no formato esperado');
    const d = structuredClone(doc);
    // a cópia nunca fala com a planilha do app original
    if (d.settings.sheet_sync) d.settings.sheet_sync = { ...d.settings.sheet_sync, auto: false, auto_pause_reason: null };
    return d;
  }
  const linhas = (doc, k) => [...(doc?.base?.entities?.[k] || []), ...(doc?.overlay?.[k] || [])];
  function resumoTreino(doc) {
    const s = linhas(doc, 'sessions');
    return {
      sessoes: s.filter((x) => x.status === 'completed').map((x) => ({ dia: x.date, nome: x.name, corrida: /corrida|esteira/i.test(x.name ?? ''), cardio: /condicionamento|cardio|esteira|escada|caminhada|corrida/i.test(x.name ?? '') })).sort((a, b) => (a.dia < b.dia ? -1 : 1)),
      aberto: s.find((x) => x.status === 'in_progress') ?? null,
      pesos: linhas(doc, 'weigh_ins').map((w) => ({ dia: w.date, kg: w.weight_kg })).sort((a, b) => (a.dia < b.dia ? -1 : 1)),
      metaSemana: doc?.settings?.weekly_goal || 4,
    };
  }

  // ---------- finanças ----------
  function lerFin(chave = FIN) {
    const t = localStorage.getItem(chave);
    if (t == null) return null;
    const d = JSON.parse(t), v = S.validate(d);
    if (v.errors.length) throw new Error('finanças: ' + v.errors[0]);
    return d;
  }
  function gravarFin(d) {
    const antes = localStorage.getItem(FIN);
    if (antes) localStorage.setItem(FIN + '-bak', antes);
    localStorage.setItem(FIN, JSON.stringify(d));
  }
  // ---------- ligação com o Contas do Mês ----------
  // Só recebe. Lê os dados do original neste aparelho e na nuvem dele e junta campo a campo:
  // vale a alteração mais recente. Nada é gravado no original, nem aqui nem no GitHub.
  const LIGA = 'norte-ligacao', NUVEM = { chave: 'contas-sync-v2', arquivo: 'contas-v2.json' };
  const lerJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const ligacao = () => lerJSON(LIGA);
  const ligar = (v) => (v ? localStorage.setItem(LIGA, JSON.stringify(v)) : localStorage.removeItem(LIGA));
  // usa o acesso que o original já tem neste aparelho; senão, o que foi informado no Norte
  const acesso = () => { const c = lerJSON(NUVEM.chave); return c?.token ? c : ligacao()?.acesso ?? null; };
  const temOriginal = () => localStorage.getItem(ORIGEM.fin) != null;
  function juntarFin(outro, aberta) {
    const tela = aberta?.(); // com a tela Finanças aberta, quem junta é ela, para não perder o que está sendo editado
    if (tela) return tela(outro);
    const meu = lerFin(), junto = meu ? J.mergeData(meu, outro) : outro;
    if (meu && J.canon(junto) === J.canon(meu)) return false;
    gravarFin(junto);
    return true;
  }
  async function daNuvem(cfg) {
    const r = await root.ContasSync.client(cfg, (...a) => fetch(...a)).pull(NUVEM.arquivo);
    if (!r) throw new Error('não achei os dados na nuvem');
    const v = S.validate(r.data);
    if (v.errors.length) throw new Error(v.future ? 'o Contas do Mês tem uma versão mais nova que esta cópia' : 'os dados da nuvem não passaram na conferência');
    return r.data;
  }
  async function receber(aberta, comNuvem) {
    let mudou = false, erro = null, em = ligacao()?.em ?? null;
    try { const d = lerFin(ORIGEM.fin); if (d) { mudou = juntarFin(d, aberta); em = Date.now(); } } catch (err) { erro = err.message; }
    const cfg = acesso();
    if (comNuvem && cfg) {
      try { const d = await daNuvem(cfg); if (!ligacao()) return { mudou }; mudou = juntarFin(d, aberta) || mudou; em = Date.now(); } catch (err) { erro = err.message; }
    } else if (!erro && !comNuvem) erro = ligacao()?.erro ?? null;
    if (!cfg && !temOriginal()) erro = 'não encontrei os dados neste aparelho';
    const l = ligacao();
    if (l) ligar({ ...l, em, erro });
    return { mudou, erro };
  }
  // Limites e meta de reserva do plano, só nas finanças do Norte. O que já existe não é trocado.
  function limitesFin(p) {
    let d = null;
    try { d = lerFin(); } catch { return { itens: [] }; }
    const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), itens = [];
    for (const x of p.orcamentos || []) {
      const meu = d?.budgets.find((b) => b.id === 'plano-' + x.chave), outro = !meu && d && C.alive(d.budgets).find((b) => !b.eventId && (!b.to || b.to >= x.de) && b.id !== 'plano-' + x.chave && P.overlaps(d, { catIds: x.catIds }, b));
      itens.push({ x, detalhe: `${brl(x.cents)} por mês a partir de ${x.de.slice(5)}/${x.de.slice(0, 4)}`, ja: meu ? 'Já está no Norte' : outro ? `Você já tem o limite “${outro.name}”. Ajuste em Finanças se quiser` : null });
    }
    if (p.reserva) { const g = d && C.alive(d.goals).find((y) => y.id === 'reserva'); itens.push({ x: { ...p.reserva, reserva: true, marcado: true }, detalhe: `${brl(p.reserva.cents)} até ${p.reserva.ate.slice(5)}/${p.reserva.ate.slice(0, 4)}`, ja: g ? `Você já tem uma meta de ${brl(g.targetCents)} em Finanças` : null }); }
    return { itens };
  }
  function gravarLimites(l) {
    const antes = lerFin() ?? S.empty(), d = structuredClone(antes);
    for (const x of l) {
      if (x.reserva) d.goals.push({ id: 'reserva', targetCents: x.cents, startCents: 0, startDate: `${x.de}-01`, from: x.de, deadline: x.ate, plannedCents: x.aporte ?? null, marginCents: 0, stretchCents: null });
      else d.budgets.push({ id: 'plano-' + x.chave, name: x.nome, catId: x.catIds[0], ...(x.catIds.length > 1 ? { catIds: x.catIds } : {}), from: x.de, limits: [{ from: x.de, cents: x.cents }], project: false, warnPct: 80 });
    }
    J.stampChanges(antes, d);
    const v = S.validate(d);
    if (v.errors.length) throw new Error(v.errors[0]);
    gravarFin(d);
  }
  function resumoFin(d, dia = hoje()) {
    if (!d || !C.alive(d.bills).length) return null;
    const mk = dia.slice(0, 7), st = C.monthStats(d, mk, data(dia));
    // mesmo número da tela Contas: inclui o que ainda falta gastar dos orçamentos
    const falta = st.left + P.projectMonth(d, mk, { hypotheses: false }).complement;
    const limite = soma(dia, 7), contas = [];
    for (const m of [mk, C.shiftMonth(mk, 1)]) {
      for (const b of C.activeBills(d, m)) {
        if (C.isIncome(b) || !b.due || C.occ(d, m, b.id).paid) continue;
        const vence = `${m}-${C.pad(Math.min(b.due, C.daysIn(m)))}`;
        if (vence <= limite) contas.push({ nome: b.name, vence, cents: C.plannedCents(d, b, m) });
      }
    }
    contas.sort((a, b) => (a.vence < b.vence ? -1 : 1));
    return { mk, falta, pagas: st.nPaid, total: st.nExp, contas, reserva: P.reserve(d, data(dia)).current, reservaEm: (x) => P.reserve(d, data(x)).current };
  }

  // ---------- pausas e mudanças de dia ----------
  // Numa pausa (férias, viagem, doença) nada é cobrado; o que for feito conta do mesmo jeito.
  const pausa = (e, dia) => (e.pausas || []).find((p) => p.de <= dia && dia <= p.ate) ?? null;

  // ---------- fim de semana: comida planejada ----------
  // Uma ficha por fim de semana, guardada no sábado dele. Conta uma vez, quando as quatro refeições estão resolvidas.
  const PASSOS = [['cardapio', 'Planejar o cardápio de sábado e domingo'], ['ingredientes', 'Ver o que já tem em casa'], ['compras', 'Comprar o que falta'], ['preparo', 'Preparar em porções individuais'], ['marmitas', 'Organizar as marmitas']];
  const REFEICOES = [['sab_almoco', 'Sábado, almoço'], ['sab_jantar', 'Sábado, jantar'], ['dom_almoco', 'Domingo, almoço'], ['dom_jantar', 'Domingo, jantar']]; // 1 = pronta, 2 = lazer planejado
  const sabadoDe = (dia) => soma(semana(dia), 5);
  const fdsOk = (e, sab) => REFEICOES.every(([k]) => e.refeicoes?.[sab]?.[k]);

  // ---------- estudo ----------
  const minutosNoDia = (e, dia) => C.sum(e.estudos.filter((x) => x.dia === dia), (x) => x.min);
  const familia = (e, id) => new Set([id, ...e.materias.filter((m) => m.pai === id).map((m) => m.id)]); // a área e os temas dentro dela
  const matAtivas = (e) => e.materias.filter((m) => !m.arquivada);
  const cobraEstudo = (e, dia) => !pausa(e, dia) && (!e.horasDesde || dia >= e.horasDesde);
  const previstoNoDia = (e, dia) => (cobraEstudo(e, dia) ? Math.round(60 * C.sum(matAtivas(e), (m) => m.agenda?.[data(dia).getDay()] ?? 0)) : 0);
  // alvo da semana que começa em "ini": ajuste só dela > alvo das matérias ou total, descontando pausas
  function alvoSemana(e, ini = semana(hoje())) {
    const so = e.semanas?.[ini];
    if (so) return Math.round(60 * C.sum(Object.values(so)));
    const cheio = Math.max(C.sum(matAtivas(e), (m) => m.horas), e.horasSemana ?? 0) * 60;
    const ds = [0, 1, 2, 3, 4, 5, 6].map((i) => soma(ini, i)), valem = ds.filter((d) => cobraEstudo(e, d));
    if (valem.length === 7) return Math.round(cheio);
    const comDia = matAtivas(e).some((m) => m.agenda);
    return Math.round(comDia ? C.sum(ds, (d) => previstoNoDia(e, d)) : cheio * valem.length / 7);
  }
  const alvoMateria = (e, m, ini = semana(hoje())) => { const so = e.semanas?.[ini]; return Math.round(60 * (so ? so[m.id] ?? 0 : m.horas || 0)); };
  function minutosEntre(e, de, ate, mat) { const f = mat && familia(e, mat); return C.sum(e.estudos.filter((x) => x.dia >= de && x.dia <= ate && (!f || f.has(x.materia))), (x) => x.min); }

  // ---------- rotina ----------
  // mes: 1 a 4 = primeira a quarta vez daquele dia da semana no mês; 5 = a última. diaMes: dia do mês (31 vira o último).
  function noMes(h, dia) {
    const n = Number(dia.slice(8)), fim = C.daysIn(dia.slice(0, 7));
    if (h.diaMes) return n === Math.min(h.diaMes, fim);
    return !h.mes || (h.mes === 5 ? n + 7 > fim : Math.ceil(n / 7) === h.mes);
  }
  const previsto = (h, dia) => h.desde <= dia && (!h.ate || dia < h.ate) && h.dias.includes(data(dia).getDay()) && noMes(h, dia);
  const flexivel = (h) => h.vezes ?? h.mesVezes ?? null; // tantas vezes por semana ou por mês, em qualquer dia
  // movidos: "só desta vez, faço em outro dia". O padrão do hábito não muda.
  function valeNoDia(e, h, dia) {
    const m = (e.movidos || []).filter((x) => x.h === h.id && x.de !== x.para);
    if (m.some((x) => x.para === dia)) return h.desde <= dia && (!h.ate || dia < h.ate);
    return !m.some((x) => x.de === dia) && previsto(h, dia);
  }
  const diasCorrida = (e, treino) => new Set([...(e.corridas || []).map((c) => c.dia), ...treino.sessoes.filter((s) => s.corrida).map((s) => s.dia)]);
  const diasForca = (treino) => new Set(treino.sessoes.filter((s) => !s.cardio).map((s) => s.dia));
  const minAlvo = (e, h, dia) => (h.porMateria && previstoNoDia(e, dia)) || h.min;
  function feito(e, h, dia, treino) {
    switch (h.tipo) {
      case 'treino': return treino.sessoes.some((s) => s.dia === dia);
      case 'musculacao': return treino.sessoes.some((s) => s.dia === dia && !s.cardio);
      case 'corrida': return diasCorrida(e, treino).has(dia);
      case 'estudo': return minutosNoDia(e, dia) >= minAlvo(e, h, dia);
      case 'refeicoes': return fdsOk(e, sabadoDe(dia));
      default: return !!e.feitos[dia]?.[h.id];
    }
  }
  // feitos[dia][id]: 1 = fiz, 0 = não fiz; sem registro = ainda não marquei. "id:item" guarda o checklist interno.
  const naoFez = (e, h, dia) => e.feitos[dia]?.[h.id] === 0;
  const itensFeitos = (e, h, dia) => (h.itens || []).filter((i) => e.feitos[dia]?.[`${h.id}:${i.id}`]).length;
  function situacao(e, h, dia, treino) {
    if (e.feitos[dia]?.[h.id] || (valeNoDia(e, h, dia) && feito(e, h, dia, treino))) return 'feito';
    return naoFez(e, h, dia) ? 'nao' : valeNoDia(e, h, dia) && !flexivel(h) && !pausa(e, dia) ? 'vazio' : null;
  }
  // O mesmo registro com nomes, para dar para ler o arquivo do GitHub sem o app.
  function registro(e, treino) {
    const primeiro = [...e.habitos.map((h) => h.desde), ...Object.keys(e.feitos)].sort()[0], l = [];
    for (let d = primeiro; d && d <= hoje(); d = soma(d, 1)) {
      const x = { dia: d, feito: [], nao_feito: [], sem_marcar: [] };
      for (const h of e.habitos) { const s = situacao(e, h, d, treino); if (s) x[s === 'feito' ? 'feito' : s === 'nao' ? 'nao_feito' : 'sem_marcar'].push(h.nome); }
      if (x.feito.length || x.nao_feito.length || x.sem_marcar.length) l.push(x);
    }
    return l;
  }
  // hábito de X vezes por semana: nos dias preferidos aparece como tarefa; nos outros, só vira
  // obrigação quando os dias que restam são a conta exata
  function noPeriodo(e, h, dia, treino) {
    const ini = h.vezes ? semana(dia) : dia.slice(0, 8) + '01', t = h.vezes ? 7 : C.daysIn(dia.slice(0, 7));
    let n = 0;
    for (let i = 0; i < t; i++) { const d = soma(ini, i); if (valeNoDia(e, h, d) && feito(e, h, d, treino)) n++; }
    return n;
  }
  const doDia = (e, dia, treino) => e.habitos.filter((h) => valeNoDia(e, h, dia)).map((h) => {
    const ok = feito(e, h, dia, treino), nao = !ok && naoFez(e, h, dia), parado = !ok && !nao && !!pausa(e, dia);
    const x = { h, ok, nao, ...(h.itens?.length ? { itens: itensFeitos(e, h, dia) } : {}), ...(parado ? { opcional: true, parado } : {}) };
    const q = flexivel(h);
    if (!q) return x;
    const n = noPeriodo(e, h, dia, treino), restam = h.vezes ? 6 - dias(semana(dia), dia) : C.daysIn(dia.slice(0, 7)) - Number(dia.slice(8));
    const folga = q - n <= restam, dele = h.prefere?.includes(data(dia).getDay()) && n < q;
    return { ...x, n, opcional: parado || (!ok && !nao && folga && !dele) };
  });
  function sequencia(e, h, treino, ref = hoje()) {
    let n = 0;
    for (let d = ref; d >= h.desde; d = soma(d, -1)) {
      if (!valeNoDia(e, h, d)) continue;
      if (feito(e, h, d, treino)) n++;
      else if (pausa(e, d)) continue; // pausa não quebra a sequência
      else if (d !== ref || naoFez(e, h, d)) break; // o dia de hoje ainda pode ser cumprido
    }
    return n;
  }

  // ---------- tarefas ----------
  // dia = quando pretendo fazer; prazo = até quando precisa estar pronto. Os dois são opcionais.
  const abertaT = (t) => !['concluida', 'cancelada'].includes(t.situacao);
  const dataT = (t) => (t.dia && t.prazo ? (t.dia < t.prazo ? t.dia : t.prazo) : t.dia ?? t.prazo ?? null);
  const passouT = (t, hj = hoje()) => abertaT(t) && t.situacao !== 'adiada' && !!(t.prazo ?? t.dia) && (t.prazo ?? t.dia) < hj;
  const ordemT = (a, b) => ((dataT(a) ?? '9') < (dataT(b) ?? '9') ? -1 : (dataT(a) ?? '9') > (dataT(b) ?? '9') ? 1 : (b.prioridade ?? 0) - (a.prioridade ?? 0) || (a.nome < b.nome ? -1 : 1));
  // hoje: o que é para hoje, o que passou da data e os prazos dos próximos 3 dias. Outro dia: só o que é dele.
  function tarefasDoDia(e, dia, hj = hoje()) {
    return e.tarefas.filter((t) => t.feitaEm === dia || (abertaT(t) && t.situacao !== 'adiada' && (dia === hj ? (dataT(t) ?? '9') <= hj || (t.prazo ?? '9') <= soma(hj, 3) : t.dia === dia || t.prazo === dia))).sort(ordemT);
  }

  // ---------- metas ----------
  const FONTES = {
    manual: { nome: 'Eu atualizo o número', unidade: '' },
    acao: { nome: 'Uma ação: começada, concluída, adiada…', unidade: '' },
    musculacao: { nome: 'Dias de musculação', unidade: 'sessões' },
    corrida: { nome: 'Dias de corrida', unidade: 'sessões' },
    treinos: { nome: 'Treinos concluídos, de qualquer tipo', unidade: 'treinos' },
    distancia: { nome: 'Maior corrida, em km', unidade: 'km' },
    tempo5k: { nome: 'Melhor tempo nos 5 km', unidade: 'min' },
    estudo: { nome: 'Horas de estudo', unidade: 'h' },
    alimentacao: { nome: 'Fins de semana com a comida organizada', unidade: 'fins de semana' },
    rotina: { nome: 'Vezes que cumpri um hábito', unidade: 'vezes' },
    peso: { nome: 'Peso do corpo', unidade: 'kg' },
    reserva: { nome: 'Dinheiro guardado na reserva', unidade: 'R$' },
  };
  const SITUACOES = { nao_iniciada: 'Não iniciada', em_andamento: 'Em andamento', concluida: 'Concluída', adiada: 'Adiada', cancelada: 'Cancelada' };
  const SOMAM = ['musculacao', 'corrida', 'treinos', 'estudo', 'alimentacao', 'rotina']; // crescem a cada dia feito
  // "ate": o valor como era no fim daquele dia
  function valorMeta(m, { e, treino, fin }, ate = m.fim) {
    if (ate > m.fim) ate = m.fim;
    const dentro = (d) => d >= m.inicio && d <= ate;
    switch (m.fonte) {
      case 'acao': return null;
      case 'treinos': return treino.sessoes.filter((s) => dentro(s.dia)).length;
      case 'musculacao': return [...diasForca(treino)].filter(dentro).length;
      case 'corrida': return [...diasCorrida(e, treino)].filter(dentro).length;
      case 'distancia': { // vale a corrida contínua; alternada com caminhada só vale se chegou ao alvo
        const l = e.corridas.filter((c) => dentro(c.dia) && (c.continua || c.km >= m.alvo)).map((c) => c.km);
        return l.length ? Math.max(...l) : null;
      }
      case 'tempo5k': { // só corridas de 5 km ou mais: uma corrida mais curta não comprova a meta
        const l = e.corridas.filter((c) => dentro(c.dia) && c.km >= 5).map((c) => c.min);
        return l.length ? Math.min(...l) : null;
      }
      case 'estudo': { const f = m.ref && familia(e, m.ref); return C.sum(e.estudos.filter((x) => dentro(x.dia) && (!f || f.has(x.materia))), (x) => x.min) / 60; }
      case 'alimentacao': return Object.keys(e.refeicoes).filter((s) => dentro(s) && fdsOk(e, s)).length;
      case 'rotina': {
        const h = e.habitos.find((x) => x.id === m.ref);
        if (!h) return 0;
        let n = 0;
        for (let d = m.inicio > h.desde ? m.inicio : h.desde; d <= ate && d <= hoje(); d = soma(d, 1)) if (valeNoDia(e, h, d) && feito(e, h, d, treino)) n++;
        return n;
      }
      case 'peso': return treino.pesos.filter((p) => p.dia <= ate).at(-1)?.kg ?? null;
      case 'reserva': return !fin ? null : (ate < hoje() && fin.reservaEm ? fin.reservaEm(ate) : fin.reserva) / 100;
      default: return m.valor ?? m.base ?? 0;
    }
  }
  // De onde a meta parte. Com "baseAuto", a primeira medição real do período toma o lugar da referência informada.
  function partida(m, { e, treino }) {
    if (m.baseAuto) {
      const dentro = (x) => x.dia >= m.inicio && x.dia <= m.fim, um = m.fonte === 'peso' ? treino.pesos.find(dentro)?.kg : m.fonte === 'tempo5k' ? e.corridas.filter((c) => dentro(c) && c.km >= 5).sort((a, b) => (a.dia < b.dia ? -1 : 1))[0]?.min : null;
      if (um != null) return um;
    }
    return m.base ?? (m.desce ? null : 0);
  }
  const desce = (m) => m.desce ?? (m.base ?? 0) > m.alvo;
  const cumpre = (m, v) => v != null && (desce(m) ? (m.estrita ? v < m.alvo : v <= m.alvo) : m.estrita ? v > m.alvo : v >= m.alvo);
  // quanto o calendário prevê entre dois dias: os dias programados (agenda, de domingo a sábado) fora das pausas
  function carga(m, e, de, ate) {
    let t = 0;
    for (let d = de; d <= ate; d = soma(d, 1)) if (!pausa(e, d)) t += m.agenda ? m.agenda[data(d).getDay()] : 1;
    return t;
  }
  // Onde a meta deveria estar no fim de ontem (hoje ainda dá tempo).
  function esperado(m, e, base, dia) {
    if (m.livre) return null;
    const ontem = soma(dia, -1), marcos = m.marcos || [];
    if (ontem < m.inicio) return base ?? 0;
    if (marcos.length && !m.agenda) return marcos.filter((x) => x.dia < dia).at(-1)?.valor ?? base ?? 0; // cobra só no fechamento de cada marco
    const pts = [...marcos.filter((x) => x.dia < m.fim), { dia: m.fim, valor: m.alvo }];
    let a = { dia: soma(m.inicio, -1), valor: base ?? 0 };
    for (const p of pts) {
      if (ontem < p.dia) { const tot = carga(m, e, soma(a.dia, 1), p.dia); return tot ? a.valor + (p.valor - a.valor) * carga(m, e, soma(a.dia, 1), ontem) / tot : a.valor; }
      a = p;
    }
    return m.alvo;
  }
  function andamento(m, ctx, dia = hoje()) {
    if (m.rascunho) return { valor: null, pct: 0, tempo: 0, estado: 'rascunho' };
    if (m.fonte === 'acao') {
      const s = m.situacao ?? 'nao_iniciada';
      const estado = ['concluida', 'adiada', 'cancelada'].includes(s) ? s : dia > m.fim ? 'venceu' : s === 'em_andamento' ? 'andando' : dia < m.inicio ? 'futura' : 'aberta';
      return { valor: null, pct: s === 'concluida' ? 1 : 0, tempo: null, estado };
    }
    const { e } = ctx, valor = valorMeta(m, ctx), base = partida(m, ctx), vao = m.alvo - (base ?? 0), proximo = m.marcos?.find((x) => x.dia >= dia), ok = cumpre(m, valor);
    const esp = esperado(m, e, base, dia), parte = (v) => (vao ? Math.max(0, Math.min(1, (v - (base ?? 0)) / vao)) : 0);
    const tempo = esp == null || base == null ? null : parte(esp), comum = { valor, base, proximo, esperado: esp, tempo };
    if (dia < m.inicio) return { ...comum, pct: 0, estado: 'futura' };
    if (valor == null) return { ...comum, pct: 0, estado: dia > m.fim ? 'encerrada' : 'sem-dados' };
    const certo = base != null && (desce(m) ? base > m.alvo : base < m.alvo), pct = ok ? 1 : certo ? Math.min(.99, parte(valor)) : 0;
    // com dias programados dá para saber quanto ainda cabe até o prazo: é a margem para imprevistos
    let folga = null;
    if (m.agenda && dia <= m.fim) {
      const antes = dia > m.inicio ? valorMeta(m, ctx, soma(dia, -1)) : 0;
      folga = antes + Math.max(valor - antes, carga(m, e, dia, dia)) + carga(m, e, soma(dia, 1), m.fim) - m.alvo;
    }
    const dentro = esp == null || (desce(m) ? valor <= esp : valor >= esp - 1e-6);
    const estado = ok ? 'concluida' : dia > m.fim ? 'encerrada' : m.livre ? 'acompanha' : dentro ? 'ritmo' : folga != null && folga >= 0 ? 'margem' : 'atras';
    return { ...comum, pct, estado, folga, diferenca: esp == null ? null : valor - esp };
  }
  // Para onde está indo, só quando já há dados: quatro semanas de ritmo, ou três pesagens em duas semanas ou mais.
  function tendencia(m, ctx, dia = hoje()) {
    if (m.rascunho || dia < m.inicio || dia > m.fim) return null;
    if (m.fonte === 'peso') {
      const l = ctx.treino.pesos.filter((p) => p.dia > soma(dia, -60) && p.dia <= dia);
      if (l.length < 3 || dias(l[0].dia, l.at(-1).dia) < 14) return null;
      const x = l.map((p) => dias(l[0].dia, p.dia)), mx = C.sum(x) / x.length, my = C.sum(l, (p) => p.kg) / l.length;
      const v = C.sum(x.map((a, i) => (a - mx) * (l[i].kg - my))) / C.sum(x.map((a) => (a - mx) ** 2));
      return { porSemana: v * 7 };
    }
    if (!SOMAM.includes(m.fonte) || dias(m.inicio, dia) < 21) return null;
    const ontem = soma(dia, -1), de = soma(ontem, -27) > m.inicio ? soma(ontem, -27) : m.inicio, cabia = carga(m, ctx.e, de, ontem);
    if (!cabia) return null;
    const antes = de > m.inicio ? valorMeta(m, ctx, soma(de, -1)) : 0, ate = valorMeta(m, ctx, ontem);
    return { projecao: ate + (ate - antes) / cabia * carga(m, ctx.e, dia, m.fim) };
  }
  const fimTri = (ano, t) => [`${ano}-03-31`, `${ano}-06-30`, `${ano}-09-30`, `${ano}-12-31`][t - 1];
  // Plano e resultado no fechamento de cada trimestre (ou até hoje, no trimestre atual).
  function noTrimestre(m, ctx, ano, t, dia = hoje()) {
    const fim = fimTri(ano, t), ini = t === 1 ? `${ano}-01-01` : soma(fimTri(ano, t - 1), 1);
    if (m.inicio > fim || (m.fim < ini && m.fonte !== 'distancia')) return null;
    const plano = m.fonte === 'acao' ? null : m.livre ? (m.fim <= fim ? m.alvo : null) : m.fim <= fim ? m.alvo : m.marcos?.filter((x) => x.dia <= fim).at(-1)?.valor ?? esperado(m, ctx.e, partida(m, ctx), soma(fim, 1));
    const real = dia < ini || m.inicio > dia ? null : valorMeta(m, ctx, fim < dia ? fim : dia);
    return { fim, plano, real, fechado: fim < dia, ok: plano != null && real != null && (m.livre ? cumpre(m, real) : desce(m) ? real <= plano : real >= plano - 1e-6) };
  }

  // ---------- trabalho ----------
  // Só conta no percentual a entrega que tem prazo e já foi feita ou já venceu.
  function trabalho(e, de = '0000', ate = hoje()) {
    const l = e.trabalho.filter((x) => x.dia >= de && x.dia <= ate), de1 = (t) => l.filter((x) => x.tipo === t);
    const medidas = e.trabalho.filter((x) => x.tipo === 'entrega' && x.prazo && x.prazo >= de && (x.feito ? x.feito <= ate : x.prazo < ate)), noPrazo = medidas.filter((x) => x.feito && x.feito <= x.prazo).length;
    return { medidas: medidas.length, noPrazo, pct: medidas.length ? noPrazo / medidas.length : null, delegadas: de1('delegacao').length, melhorias: de1('melhoria').length, automacoes: de1('automacao').length, feedbacks: de1('feedback').length, minutos: C.sum(l.filter((x) => x.min > 0), (x) => x.min) };
  }

  // ---------- dinheiro do plano ----------
  // Lê as finanças e compara com os limites. Não grava e não troca gasto real por limite.
  function dinheiro(d, e, mk, asOf = data(hoje())) {
    const st = C.monthStats(d, mk, asOf), linhas = C.monthLines(d, mk).filter((l) => !l.eventId), antes = C.shiftMonth(mk, -1), K = root.ContasCategories;
    const porCat = (l) => new Map(C.groupLines(l, (x) => K.rootOf(d, x.catId)).map((g) => [g.key, g]));
    const agora = porCat(linhas), velho = porCat(C.monthLines(d, antes).filter((l) => !l.eventId));
    const limites = P.activeBudgets(d, mk).map((b) => { const s = P.budgetStatus(d, b, mk); return { id: b.id, nome: b.name, limite: s.limit, usado: s.used, periodo: 'mes', itens: C.groupLines(s.lines, (l) => l.catId).filter((g) => g.cents).map((g) => ({ nome: K.label(d, g.key).split(' › ').at(-1), cents: g.cents })) }; });
    for (const l of e.limites || []) { // limites de mais de um mês: soma o período do calendário em que o mês está
      const i = Math.floor((Number(mk.slice(5)) - 1) / l.meses) * l.meses, ms = Array.from({ length: l.meses }, (_, j) => `${mk.slice(0, 4)}-${C.pad(i + j + 1)}`).filter((x) => x <= mk);
      const tem = K.plain(l.palavra || l.nome), usado = C.sum(ms.flatMap((x) => C.monthLines(d, x)).filter((x) => K.plain(`${x.name} ${x.parentName ?? ''}`).includes(tem)), (x) => x.cents);
      limites.push({ id: l.id, nome: l.nome, limite: l.cents, usado, periodo: `${l.meses} meses`, itens: [], meu: l });
    }
    const cats = [...new Set([...agora.keys(), ...velho.keys()])].map((k) => ({ id: k, nome: K.label(d, k), cents: agora.get(k)?.cents ?? 0, antes: velho.get(k)?.cents ?? 0, subs: C.groupLines(agora.get(k)?.lines ?? [], (l) => l.catId).filter((g) => g.cents && g.key !== k).map((g) => ({ nome: K.label(d, g.key).split(' › ').at(-1), cents: g.cents })) })).filter((c) => c.cents || c.antes).sort((a, b) => b.cents - a.cents);
    const temAntes = C.monthLines(d, antes).length > 0;
    const desvios = [...limites.filter((l) => l.usado > l.limite).map((l) => ({ nome: l.nome, cents: l.usado - l.limite, porque: 'acima do limite' })),
      ...(temAntes ? cats.filter((c) => c.cents - c.antes >= 5000 && c.cents > c.antes * 1.1).map((c) => ({ nome: c.nome, cents: c.cents - c.antes, porque: `a mais que em ${antes.slice(5)}/${antes.slice(0, 4)}` })) : [])].sort((a, b) => b.cents - a.cents);
    const ano = Number(mk.slice(0, 4)), py = P.projectYear(d, ano, { asOf }), nowK = C.monthKey(asOf), frente = py.months.filter((m) => m.mk >= nowK), reserva = P.reserve(d, asOf).current;
    const eventos = C.groupLines(C.monthLines(d, mk).filter((l) => l.eventId), (l) => l.eventId).map((g) => ({ nome: d.events.find((x) => x.id === g.key)?.name ?? 'Evento', cents: g.cents }));
    return { mk, receitaPrevista: C.sum(C.monthIncome(d, mk), (i) => i.planned ?? i.cents), receita: st.received, despesaPrevista: st.total, despesa: st.paid, saldo: st.received - st.paid, semValor: st.nMissing, limites, cats, desvios, eventos, reserva, sobra: C.sum(frente, (m) => m.balance), incompleto: frente.some((m) => m.partial) };
  }

  // ---------- trazer dos apps originais e backup ----------
  async function originais() {
    let fin = null, treino = null;
    const erros = [];
    try { fin = lerFin(ORIGEM.fin); } catch (err) { erros.push(err.message); }
    try { const d = await lerTreino(ORIGEM.db); treino = d && conferirTreino(d); } catch (err) { erros.push(err.message); }
    return { fin, treino, erros };
  }
  async function backup(e) {
    return { app: 'norte', version: 1, criado: new Date().toISOString(), norte: e, treino: await lerTreino(), financas: lerFin(), acervos: await lerAcervos() };
  }
  // ---------- acervo ----------
  // Histórico trazido de outro aplicativo, só para consulta. Fica em um banco à parte, não entra em
  // hábitos, metas ou sequências. Vai para um arquivo próprio no repositório privado (nuvem.js) e para o backup.
  const DB_ACERVO = 'norte-acervo', TIPOS_ACERVO = ['feita', 'aberta', 'nota', 'abandonada'];
  function conferirAcervo(a) {
    if (!a || typeof a.chave !== 'string' || typeof a.titulo !== 'string' || !Array.isArray(a.itens)) throw new Error('histórico inválido');
    if (a.itens.some((i) => typeof i?.id !== 'string' || typeof i.t !== 'string' || !TIPOS_ACERVO.includes(i.s) || (i.d != null && !C.isDate(i.d)))) throw new Error('o histórico tem um registro inválido');
    if (new Set(a.itens.map((i) => i.id)).size !== a.itens.length) throw new Error('o histórico tem registros repetidos');
    for (const s of TIPOS_ACERVO) if ((a.conta?.[s] ?? 0) !== a.itens.filter((i) => i.s === s).length) throw new Error('o histórico está incompleto');
    return a;
  }
  async function comAcervo(modo, fn) {
    const db = await abrir(DB_ACERVO, true);
    try {
      return await new Promise((ok, erro) => {
        const tx = db.transaction('documents', modo), r = fn(tx.objectStore('documents'));
        tx.oncomplete = () => ok(r?.result); tx.onerror = tx.onabort = () => erro(tx.error);
      });
    } finally { db.close(); }
  }
  const lerAcervos = async () => (await comAcervo('readonly', (os) => os.getAll())).map((x) => x.value);
  // grava e lê de volta: só está guardado o que foi conferido
  async function gravarAcervo(a) {
    conferirAcervo(a);
    await comAcervo('readwrite', (os) => os.put({ id: a.chave, value: a }));
    const l = (await lerAcervos()).find((x) => x.chave === a.chave);
    if (!l || J.canon(l) !== J.canon(a)) throw new Error('o histórico não ficou igual ao arquivo');
    return l.itens.length;
  }
  const tirarAcervo = (chave) => comAcervo('readwrite', (os) => os.delete(chave));
  // Ponto de restauração: como estava antes da última importação.
  const PONTO = 'norte-ponto';
  const ponto = () => lerJSON(PONTO);
  const criarPonto = (motivo, e, acervo = null) => localStorage.setItem(PONTO, JSON.stringify({ em: Date.now(), motivo, norte: e, financas: lerFin(), acervo }));
  const tirarPonto = () => localStorage.removeItem(PONTO);
  // sem finanças antes, volta a ficar sem; a cópia de segurança guarda o que havia
  async function voltarPonto() {
    const p = ponto(), agora = localStorage.getItem(FIN);
    conferir(completar(structuredClone(p.norte)));
    gravar(p.norte);
    if (p.financas) gravarFin(p.financas);
    else if (agora) { localStorage.setItem(FIN + '-bak', agora); localStorage.removeItem(FIN); }
    if (p.acervo) await tirarAcervo(p.acervo); // só o que esta importação trouxe
    tirarPonto();
  }
  const TIPOS = { manual: 'Eu marco', treino: 'Sozinho, com qualquer treino', musculacao: 'Sozinho, com musculação', corrida: 'Sozinho, ao registrar corrida', estudo: 'Sozinho, ao estudar o suficiente', refeicoes: 'Sozinho, com o fim de semana organizado' };
  // Plano: uma lista de metas, hábitos e matérias para escolher. Só acrescenta, nunca substitui.
  function conferirPlano(p) {
    const texto = (s) => typeof s === 'string' && s.trim() && s.length <= 80;
    for (const l of ['metas', 'habitos', 'materias']) if (!Array.isArray(p[l]) || p[l].some((x) => !x || !texto(x.nome))) throw new Error(`lista “${l}” do plano inválida`);
    if (p.metas.some((m) => !metaOk(m) || !FONTES[m.fonte])) throw new Error('o plano tem uma meta inválida');
    if (p.habitos.some((h) => !Array.isArray(h.dias) || !h.dias.length || h.dias.some((d) => !(d >= 0 && d <= 6)) || !TIPOS[h.tipo])) throw new Error('o plano tem um hábito inválido');
    if (p.horasSemana != null && !(p.horasSemana > 0 && p.horasSemana <= 100)) throw new Error('as horas de estudo do plano são inválidas');
    if (p.inicio != null && !C.isDate(p.inicio)) throw new Error('a data de início do plano é inválida');
    for (const l of ['pausas', 'horarios', 'limites', 'orcamentos']) if (p[l] != null && (!Array.isArray(p[l]) || p[l].some((x) => !x || !texto(x.nome) || !texto(x.chave)))) throw new Error(`lista “${l}” do plano inválida`);
    if (p.pausas?.some((x) => !C.isDate(x.de) || !C.isDate(x.ate) || x.ate < x.de)) throw new Error('o plano tem uma pausa inválida');
    if ([...(p.limites || []), ...(p.orcamentos || [])].some((x) => !Number.isSafeInteger(x.cents) || x.cents <= 0)) throw new Error('o plano tem um limite inválido');
    if ((p.orcamentos || []).some((x) => !Array.isArray(x.catIds) || !x.catIds.length || !C.isMonth(x.de)) || (p.reserva && !(p.reserva.cents > 0 && C.isMonth(p.reserva.de) && C.isMonth(p.reserva.ate)))) throw new Error('o plano tem um limite inválido');
    if (p.materias.some((m) => !agendaOk(m.agenda))) throw new Error('o plano tem uma matéria inválida');
    if (p.tarefas != null && (!Array.isArray(p.tarefas) || p.tarefas.some((t) => !t || !tarefaOk(t) || !texto(t.chave)) || new Set(p.tarefas.map((t) => t.chave)).size !== p.tarefas.length)) throw new Error('o arquivo tem uma tarefa inválida');
    for (const l of ['avisos', 'mapa']) if (p[l] != null && (!Array.isArray(p[l]) || p[l].some((x) => typeof (l === 'mapa' ? x?.de : x) !== 'string'))) throw new Error(`lista “${l}” inválida`);
    if (p.acervo) conferirAcervo(p.acervo);
    return p;
  }
  // Reconhece um backup do Norte ou de um dos apps originais. Confere tudo antes de devolver.
  function lerArquivo(j) {
    if (j?.app === 'norte-plano') {
      if (j.version !== 1) throw new Error('feito por uma versão mais nova do Norte');
      return { plano: conferirPlano(j) };
    }
    if (j?.app === 'norte') {
      if (j.version !== 1) throw new Error('feito por uma versão mais nova do Norte');
      return { norte: conferir(j.norte), treino: j.treino && conferirTreino(j.treino), fin: j.financas && S.read(j.financas).data, acervos: (j.acervos || []).map(conferirAcervo) };
    }
    if (j?.format === FORMATO_TREINO) return { treino: conferirTreino(j) };
    if (typeof j?.format === 'string' && j.format.includes('encrypted')) throw new Error('esse backup do treino tem senha. Abra Treino → Celular → Backup e restaure por lá');
    if (Array.isArray(j?.bills)) return { fin: S.read(j).data };
    throw new Error('não reconheci esse arquivo');
  }

  root.Norte = {
    CHAVE, FIN, FONTES, hoje, data, soma, semana, dias, novoId, vazio, carregar, gravar, aviso: () => aviso,
    lerTreino, gravarTreino, lerTreinoReg, trocarTreino, treinoVazio, resumoTreino, linhas, lerFin, gravarFin, resumoFin, ligacao, ligar, acesso, temOriginal, daNuvem, receber,
    LISTAS, MAPAS, TIPOS, SITUACOES, PASSOS, REFEICOES, sabadoDe, fdsOk, pausa, valeNoDia, itensFeitos, minAlvo, familia, previstoNoDia, alvoSemana, alvoMateria, minutosEntre, diasForca, diasCorrida,
    desce, cumpre, tendencia, noTrimestre, fimTri, trabalho, dinheiro, flexivel, noMes, abertaT, dataT, passouT, ordemT, tarefasDoDia, conferirAcervo, lerAcervos, gravarAcervo, tirarAcervo, ponto, criarPonto, voltarPonto,
    minutosNoDia, doDia, situacao, registro, conferir, sequencia, valorMeta, andamento, limitesFin, gravarLimites, originais, backup, lerArquivo,
  };
})(window);
