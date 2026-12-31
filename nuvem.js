'use strict';
// Treinos (norte-treino.json), rotina, estudos e metas (norte-rotina.json) e histórico (norte-acervo.json) num repositório privado do GitHub.
// Junta três versões: a deste aparelho, a da nuvem e a última em que as duas eram iguais ("ancestral").
// Assim dá para saber o que cada lado criou, mudou ou apagou, mesmo sem hora em cada registro.
(function (root) {
  const N = root.Norte, canon = root.ContasMerge.canon;
  const CONFIG = 'norte-treino-nuvem', ARQUIVO = 'norte-treino.json', REPO = 'norte-dados';
  const LISTAS = ['exercises', 'exercise_variants', 'sessions', 'sets', 'weigh_ins'];
  const TIPOS = ['effective', 'warmup', 'core', 'drop_set', 'back_off', 'extended', 'extra', 'ramp_up', 'other'];
  const erro = (msg, code) => Object.assign(new Error(msg), { code });
  const porId = (l) => new Map((l || []).map((x) => [x.id, x]));
  const igual = (a, b) => a === b || (a !== undefined && b !== undefined && canon(a) === canon(b));

  // ---------- forma ----------
  // Registros antigos guardados em "base" passam para a lista única, para poderem ser comparados.
  function achatar(doc) {
    const d = structuredClone(doc), en = d.base?.entities;
    if (en) for (const k of LISTAS) if (en[k]?.length) { d.overlay[k] = [...en[k], ...d.overlay[k]]; en[k] = []; }
    return d;
  }
  function conferir(doc) {
    const falha = (t) => { throw erro('os treinos não passaram na conferência: ' + t, 'invalido'); };
    if (doc?.format !== 'treino-evolucao-android-v1' || !doc.settings) falha('formato não reconhecido');
    if (doc.version !== 1) falha('foram gravados por uma versão mais nova');
    const o = doc.overlay || {}, m = {};
    for (const k of LISTAS) {
      if (!Array.isArray(o[k])) falha(`falta a lista ${k}`);
      if (o[k].some((x) => !x || typeof x.id !== 'string' || !x.id)) falha(`registro sem identificação em ${k}`);
      m[k] = porId(o[k]);
      if (m[k].size !== o[k].length) falha(`registro repetido em ${k}`);
    }
    const dia = (d) => /^\d{4}-\d\d-\d\d$/.test(d), num = (v, max) => v == null || (Number.isFinite(v) && v >= 0 && v <= max);
    if (o.exercise_variants.some((v) => !m.exercises.has(v.exercise_id))) falha('variação sem exercício');
    if (o.sessions.some((s) => !dia(s.date) || !['planned', 'in_progress', 'completed', 'cancelled'].includes(s.status) || !num(s.duration_minutes, 1e6))) falha('treino com data ou situação inválida');
    for (const s of o.sets) {
      if (m.sessions.get(s.session_id)?.date !== s.date || m.exercise_variants.get(s.variant_id)?.exercise_id !== s.exercise_id) falha('série solta, sem o treino ou o exercício dela');
      if (!TIPOS.includes(s.set_type) || !num(s.load_value, 1e5) || !num(s.rir, 30) || !num(s.rpe, 10) || !num(s.repetitions, 1e5)) falha('série com número inválido');
    }
    if (o.weigh_ins.some((w) => !dia(w.date) || !(w.weight_kg > 0 && w.weight_kg <= 500))) falha('pesagem inválida');
    return doc;
  }
  // o que vai para a nuvem: nada de configuração da planilha nem de contadores deste aparelho
  function limpar(doc) {
    const d = achatar(doc);
    delete d.settings.sheet_sync;
    return { ...d, revision: 0, last_backup_revision: 0, last_backup_at: null };
  }
  const conteudo = (d) => canon([d.overlay, d.settings, d.base ?? null]);

  // ---------- primeira vez: reconhecer o que é o mesmo registro com identificação diferente ----------
  const nome = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  function casar(local, rem) {
    const troca = new Map(), d = structuredClone(local);
    const de = (id) => troca.get(id) ?? id;
    function lista(k, chave, mesmo, antes) {
      const cont = () => { const n = new Map(); return (x) => { const c = chave(x), i = n.get(c) || 0; n.set(c, i + 1); return c + '#' + i; }; };
      const cr = cont(), alvo = new Map(rem.overlay[k].map((x) => [cr(x), x.id])), ids = porId(rem.overlay[k]), usados = new Set(), cl = cont();
      if (antes) d.overlay[k].forEach(antes);
      const chaves = d.overlay[k].map(cl);
      // quem já tem a mesma identificação e é o mesmo registro fica como está
      const certo = d.overlay[k].map((x) => { const r = ids.get(x.id), ok = r && mesmo(r, x); if (ok) usados.add(x.id); return ok; });
      d.overlay[k].forEach((x, i) => {
        if (certo[i]) return;
        let id = alvo.get(chaves[i]);
        if (id && !usados.has(id)) usados.add(id);
        else if (ids.has(x.id)) id = 'norte_' + crypto.randomUUID(); // mesma identificação, registro diferente
        else return;
        troca.set(x.id, id); x.id = id;
      });
    }
    lista('exercises', (x) => nome(x.name), (r, x) => nome(r.name) === nome(x.name));
    lista('exercise_variants', (x) => [x.exercise_id, nome(x.equipment_or_variation), nome(x.unit)].join('|'), (r, x) => r.exercise_id === x.exercise_id && nome(r.equipment_or_variation) === nome(x.equipment_or_variation) && nome(r.unit) === nome(x.unit), (x) => { x.exercise_id = de(x.exercise_id); });
    lista('sessions', (x) => x.date + '|' + nome(x.name), (r, x) => r.date === x.date);
    lista('sets', (x) => [x.session_id, x.variant_id, x.set_type, x.set_number].join('|'), (r, x) => r.session_id === x.session_id, (x) => { x.session_id = de(x.session_id); x.variant_id = de(x.variant_id); x.exercise_id = de(x.exercise_id); });
    lista('weigh_ins', (x) => x.date + '|' + x.weight_kg, (r, x) => r.date === x.date);
    const andar = (v) => (typeof v === 'string' ? de(v) : Array.isArray(v) ? v.map(andar) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([c, x]) => [de(c), andar(x)])) : v);
    if (troca.size) d.settings = andar(d.settings);
    return d;
  }

  // ---------- juntar ----------
  const objeto = (v) => v && typeof v === 'object' && !Array.isArray(v);
  function campos(a, l, r) { // mudou nos dois lados: decide campo a campo; no empate vale este aparelho
    const x = {};
    for (const f of new Set([...Object.keys(r), ...Object.keys(l)])) {
      const v = !a ? l[f] ?? r[f] : igual(l[f], a[f]) ? r[f] : l[f];
      if (v !== undefined) x[f] = v;
    }
    if (!a && 'status' in x && r.status === 'completed') x.status = 'completed';
    // a planilha mostrava RIR 1,5 / 2,5 / 3,5 como data; a base da nuvem já tem o valor certo
    if (!a && [7.1, 6.1, 5.1].includes(l.rpe)) { x.rir = r.rir; x.rpe = r.rpe; }
    return x;
  }
  function um(a, l, r) {
    if (igual(l, r) || igual(r, a)) return l;
    if (igual(l, a)) return r;
    if (l === undefined || r === undefined) return l ?? r; // um apagou e o outro mudou: nada se perde
    return objeto(l) && objeto(r) ? campos(objeto(a) ? a : null, l, r) : l;
  }
  function lista(a, l, r) {
    const A = porId(a), L = porId(l), R = porId(r), fora = [];
    for (const id of new Set([...R.keys(), ...L.keys()])) { const x = um(A.get(id), L.get(id), R.get(id)); if (x !== undefined) fora.push(x); }
    return fora;
  }
  function ajustes(a, l, r) {
    const x = {};
    for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) {
      const va = a?.[k], vl = l[k], vr = r[k];
      const comId = (v) => Array.isArray(v) && v.every((i) => objeto(i) && typeof i.id === 'string');
      let v;
      if (k === 'weekly_goal') v = a ? (igual(vl, va) ? vr : vl) : vl === 4 ? vr ?? vl : vl;
      else if (comId(vl) && comId(vr)) v = lista(comId(va) ? va : [], vl, vr);
      else if (k === 'deleted_set_ids') v = [...new Set([...(vr || []), ...(vl || [])])];
      else if (objeto(vl) && objeto(vr)) v = campos(objeto(va) ? va : null, vl, vr);
      else v = a ? um(va, vl, vr) : vl ?? vr;
      if (v !== undefined) x[k] = v;
    }
    if (x.recovery_entries) { const dias = new Map(); for (const i of x.recovery_entries) dias.set(i.date, i); x.recovery_entries = [...dias.values()]; }
    return x;
  }
  // Se um lado perdeu muita coisa de uma vez (aparelho limpo, backup antigo restaurado), isso não é apagar treinos.
  function perdeu(a, x) {
    return ['sessions', 'sets'].some((k) => { const X = porId(x.overlay[k]), n = a.overlay[k].filter((i) => !X.has(i.id)).length; return n >= (k === 'sessions' ? 3 : 40) && n > a.overlay[k].length / 4; });
  }
  function juntar(anc, local, rem) {
    const r = limpar(rem);
    let l = limpar(local), a = anc && limpar(anc);
    if (a && (perdeu(a, l) || perdeu(a, r))) a = null;
    if (!a) l = casar(l, r);
    const d = { ...r, base: l.base ?? r.base ?? null, overlay: { ...r.overlay, ...l.overlay }, settings: ajustes(a?.settings, l.settings, r.settings) };
    for (const k of LISTAS) d.overlay[k] = lista(a?.overlay[k], l.overlay[k], r.overlay[k]);
    // série de um treino ou exercício que o outro lado apagou: o treino volta, para não perder a série
    const volta = (k, id) => {
      if (d.overlay[k].some((x) => x.id === id)) return;
      const x = [l, r, a].map((z) => z?.overlay[k].find((y) => y.id === id)).find(Boolean);
      if (x) d.overlay[k].push(x);
    };
    const some = new Set(d.settings.deleted_set_ids || []);
    d.overlay.sets = d.overlay.sets.filter((s) => !some.has(s.id));
    for (const s of d.overlay.sets) { volta('sessions', s.session_id); volta('exercise_variants', s.variant_id); }
    for (const v of d.overlay.exercise_variants) volta('exercises', v.exercise_id);
    const S = porId(d.overlay.sessions), V = porId(d.overlay.exercise_variants);
    d.overlay.sets = d.overlay.sets.map((s) => {
      const date = S.get(s.session_id)?.date, ex = V.get(s.variant_id)?.exercise_id;
      return s.date === date && s.exercise_id === ex ? s : { ...s, date, exercise_id: ex };
    });
    if (Array.isArray(d.settings.templates)) d.settings.templates = d.settings.templates.map((t) => (Array.isArray(t.items) && t.items.some((i) => !V.has(i.variant_id)) ? { ...t, items: t.items.filter((i) => V.has(i.variant_id)) } : t));
    return conferir(d);
  }
  // Mandei para a nuvem, mas não pude trocar o que está neste aparelho: só avança o que já é igual nos dois.
  function avancar(anc, local, junto) {
    const l = limpar(local), d = structuredClone(junto), a = anc && limpar(anc);
    for (const k of LISTAS) {
      const L = porId(l.overlay[k]), J = porId(junto.overlay[k]), A = porId(a?.overlay[k]);
      d.overlay[k] = [...new Set([...J.keys(), ...L.keys(), ...A.keys()])].map((id) => (igual(L.get(id), J.get(id)) ? J.get(id) : A.get(id))).filter((x) => x !== undefined);
    }
    d.settings = {};
    for (const k of new Set([...Object.keys(junto.settings), ...Object.keys(a?.settings || {})])) { const v = igual(l.settings[k], junto.settings[k]) ? junto.settings[k] : a?.settings[k]; if (v !== undefined) d.settings[k] = v; }
    return d;
  }

  // ---------- GitHub ----------
  const b64 = (t) => { let s = ''; const b = new TextEncoder().encode(t); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  const deB64 = (t) => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  function github(cfg, arquivo) {
    async function chamar(caminho, corpo) {
      let r;
      try {
        r = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}${caminho}`, {
          method: corpo ? 'PUT' : 'GET', cache: 'no-store', body: corpo && JSON.stringify(corpo),
          headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
        });
      } catch { throw erro('sem internet', 'offline'); }
      return r;
    }
    const falha = (r) => erro({ 401: 'a chave do GitHub venceu ou foi trocada', 403: 'a chave não tem permissão para gravar nesse repositório', 404: `a chave ainda não alcança o repositório ${cfg.repo}` }[r.status] || `o GitHub respondeu com erro ${r.status}`, r.status);
    async function conferirRepo() {
      const r = await chamar('');
      if (!r.ok) throw falha(r);
      if ((await r.json()).private !== true) throw erro(`o repositório ${cfg.repo} é público. Deixe-o privado para eu gravar`, 'publico');
    }
    return {
      conferirRepo,
      // só a lista de arquivos: é pequena e já diz se algo mudou
      async versao() {
        const r = await chamar('/contents/');
        if (r.status === 404) { await conferirRepo(); return null; } // vazio, ou a chave perdeu o acesso
        if (!r.ok) throw falha(r);
        return (await r.json()).find((f) => f.name === arquivo)?.sha ?? null;
      },
      async baixar(sha) {
        const r = await chamar(`/git/blobs/${sha}`);
        if (!r.ok) throw falha(r);
        try { return JSON.parse(deB64((await r.json()).content)); } catch { throw erro('o arquivo na nuvem está danificado; nada foi alterado', 'invalido'); }
      },
      // devolve a nova versão, ou null se outro aparelho gravou antes
      async gravar(doc, sha, message) {
        const r = await chamar(`/contents/${arquivo}`, { message, content: b64(JSON.stringify(doc)), ...(sha ? { sha } : {}) });
        if (r.status === 409 || r.status === 422) return null;
        if (!r.ok) throw falha(r);
        return (await r.json()).content.sha;
      },
    };
  }

  // ---------- configuração ----------
  const ler = () => { try { return JSON.parse(localStorage.getItem(CONFIG)); } catch { return null; } };
  const gravarConfig = (v) => localStorage.setItem(CONFIG, JSON.stringify(v));
  function acesso() {
    const c = ler() || {}, contas = N.acesso();
    if (c.acesso?.token) return c.acesso;
    return contas?.token ? { owner: c.acesso?.owner || contas.owner, repo: c.acesso?.repo || REPO, token: contas.token } : null;
  }
  // já vem ligado quando existe um acesso; só desliga se a pessoa pedir
  const estado = () => { const c = ler(); return c?.desligado || !acesso() ? null : c || {}; };
  const anotar = (x) => gravarConfig({ ...ler(), ...x });

  // ---------- uma rodada ----------
  let conferido = null;
  const vazio = (d) => !d || (LISTAS.every((k) => !d.overlay[k].length) && !d.base && !d.settings.templates?.length);
  // pode(): diz se dá para trocar agora os treinos deste aparelho (falso durante um treino aberto na tela)
  async function rodada(pode) {
    const cfg = acesso(), onde = `${cfg.owner}/${cfg.repo}`, gh = github(cfg, ARQUIVO);
    if (conferido !== onde + cfg.token) { await gh.conferirRepo(); conferido = onde + cfg.token; }
    for (let i = 0; i < 5; i++) {
      if (i) await new Promise((ok) => setTimeout(ok, 300 * 2 ** i));
      const { doc, geracao, ancestral } = await N.lerTreinoReg(), meu = ancestral?.onde === onde ? ancestral : null;
      const sha = await gh.versao();
      if (!sha && meu) throw erro('o arquivo de treinos sumiu da nuvem. Nada foi recriado', 'sumiu');
      if (!sha && vazio(doc)) return { mudou: false };
      const local = doc || N.treinoVazio();
      const rem = !sha ? null : meu?.inteiro && meu.sha === sha ? meu.doc : conferir(await gh.baixar(sha));
      const junto = rem ? juntar(meu?.doc, local, rem) : conferir(limpar(local));
      const muda = conteudo(junto) !== conteudo(limpar(local)), envia = !rem || conteudo(junto) !== conteudo(limpar(rem));
      let nova = sha;
      if (envia) {
        const n = junto.overlay.sessions.filter((s) => s.status === 'completed').length;
        nova = await gh.gravar({ ...junto, updated_at: new Date().toISOString() }, sha, `Treinos: ${n} concluídos`);
        if (!nova) continue;
      }
      const troca = muda && pode(local);
      const novoAnc = { onde, sha: nova, inteiro: troca || !muda, doc: troca || !muda ? junto : avancar(meu?.doc, local, junto) };
      const d = troca ? { ...junto, settings: { ...junto.settings, ...(local.settings.sheet_sync ? { sheet_sync: local.settings.sheet_sync } : {}) }, revision: (local.revision || 0) + 1, last_backup_revision: local.last_backup_revision || 0, last_backup_at: local.last_backup_at ?? null, updated_at: new Date().toISOString() } : null;
      // se um treino foi gravado enquanto eu falava com o GitHub, nada é trocado e a rodada recomeça
      if (await N.trocarTreino(d, geracao, novoAnc, !meu)) return { mudou: troca, enviou: envia, espera: muda && !troca };
    }
    throw erro('os treinos estão mudando agora; tento de novo daqui a pouco', 'conflito');
  }
  // ---------- rotina, estudos e metas ----------
  const ARQ_ROTINA = 'norte-rotina.json', ANC_ROTINA = 'norte-nuvem-rotina', CERTEZA = 'norte-nuvem-certeza', GRUPOS = N.LISTAS, MAPAS = N.MAPAS;
  const soRotina = ({ cronometro, ...x }) => ({ ...x, tarefas: x.tarefas.filter((t) => !t.local) }); // o cronômetro ligado e as tarefas "só neste aparelho" não saem daqui
  const vaziaRotina = (x) => GRUPOS.every((k) => !x[k].length) && MAPAS.every((k) => !Object.keys(x[k]).length);
  // primeira vez em outro aparelho: o mesmo hábito, matéria ou meta, com o mesmo nome, é um só
  function casarRotina(l, r) {
    const troca = new Map();
    for (const k of ['habitos', 'materias', 'metas']) {
      const L = porId(l[k]), R = porId(r[k]), livres = r[k].filter((x) => !L.has(x.id) && !x.ate && !x.arquivada);
      for (const x of l[k]) {
        if (R.has(x.id) || x.ate || x.arquivada) continue;
        const i = livres.findIndex((y) => nome(y.nome) === nome(x.nome));
        if (i >= 0) troca.set(x.id, livres.splice(i, 1)[0].id);
      }
    }
    if (!troca.size) return l;
    const andar = (v) => (typeof v === 'string' ? troca.get(v) ?? v : Array.isArray(v) ? v.map(andar) : objeto(v) ? Object.fromEntries(Object.entries(v).map(([c, x]) => [troca.get(c) ?? (c.includes(':') && troca.has(c.split(':')[0]) ? troca.get(c.split(':')[0]) + c.slice(c.indexOf(':')) : c), andar(x)])) : v);
    return andar(l);
  }
  // certeza: a pessoa desfez uma importação; o que sumiu daqui é para sumir mesmo
  function juntarRotina(anc, local, rem, certeza) {
    const some = (x) => GRUPOS.some((k) => { const X = porId(x[k]), n = anc[k].filter((i) => !X.has(i.id)).length; return n >= 5 && n > anc[k].length / 2; });
    let a = anc, l = local;
    if (a && !certeza && !vaziaRotina(a) && (vaziaRotina(l) || vaziaRotina(rem) || some(l) || some(rem))) a = null; // perda de dados não é apagar
    if (!a) l = casarRotina(l, rem);
    const d = {};
    for (const k of new Set([...Object.keys(rem), ...Object.keys(l)])) {
      if (GRUPOS.includes(k)) d[k] = lista(a?.[k], l[k], rem[k]);
      else if (!MAPAS.includes(k)) { const v = a ? um(a[k], l[k], rem[k]) : l[k] ?? rem[k]; if (v !== undefined) d[k] = v; }
    }
    if (!a) for (const x of d.habitos) { const p = [porId(l.habitos).get(x.id)?.desde, porId(rem.habitos).get(x.id)?.desde].filter(Boolean).sort()[0]; if (p && p !== x.desde) d.habitos[d.habitos.indexOf(x)] = { ...x, desde: p }; }
    for (const mapa of MAPAS) {
      const va = a?.[mapa] || {}, vl = l[mapa], vr = rem[mapa];
      d[mapa] = {};
      for (const dia of [...new Set([...Object.keys(vr), ...Object.keys(vl)])].sort()) {
        const x = {}, A = va[dia] || {}, L = vl[dia] || {}, R = vr[dia] || {};
        for (const id of new Set([...Object.keys(R), ...Object.keys(L)])) { const v = um(A[id], L[id], R[id]); if (v !== undefined) x[id] = v; }
        if (Object.keys(x).length) d[mapa][dia] = x;
      }
    }
    return N.conferir(d);
  }
  function lerRotina(j) {
    if (j?.app !== 'norte-rotina') throw erro('o arquivo da rotina na nuvem não foi reconhecido; nada foi alterado', 'invalido');
    if (j.version !== 1) throw erro('a rotina na nuvem é de uma versão mais nova do Norte', 'futuro');
    try { return N.conferir(j.norte); } catch (err) { throw erro('a rotina na nuvem não passou na conferência: ' + err.message, 'invalido'); }
  }
  // tela: { ler(), aplicar(novo), livre(), registro() }. Ler, juntar e aplicar acontecem de uma vez, sem espera no meio.
  async function rodadaRotina(tela) {
    const cfg = acesso(), onde = `${cfg.owner}/${cfg.repo}`, gh = github(cfg, ARQ_ROTINA);
    if (conferido !== onde + cfg.token) { await gh.conferirRepo(); conferido = onde + cfg.token; }
    for (let i = 0; i < 5; i++) {
      if (i) await new Promise((ok) => setTimeout(ok, 300 * 2 ** i));
      const sha = await gh.versao();
      let g = null;
      try { g = JSON.parse(localStorage.getItem(ANC_ROTINA)); } catch { /* sem ancestral: junta tudo */ }
      const meu = g?.onde === onde ? g : null;
      if (!sha && meu) throw erro('o arquivo da rotina sumiu da nuvem. Nada foi recriado', 'sumiu');
      const rem = !sha ? null : meu?.sha === sha ? meu.doc : lerRotina(await gh.baixar(sha));
      const local = soRotina(tela.ler());
      if (!rem && vaziaRotina(local)) return { mudou: false };
      const junto = rem ? juntarRotina(meu && N.conferir(structuredClone(meu.doc)), local, rem, localStorage.getItem(CERTEZA) === '1') : local, muda = canon(junto) !== canon(local);
      if (muda) { if (!tela.livre()) return { mudou: false, espera: true }; tela.aplicar(junto); }
      let nova = sha;
      if (!rem || canon(junto) !== canon(rem) || (meu && meu.dia !== N.hoje())) {
        const reg = tela.registro(), hj = reg.at(-1)?.dia === N.hoje() ? reg.at(-1) : null;
        nova = await gh.gravar({ app: 'norte-rotina', version: 1, atualizado: new Date().toISOString(), norte: junto, registro: reg }, sha, hj ? `Rotina: ${hj.feito.length} feitos e ${hj.nao_feito.length} não feitos em ${N.hoje()}` : 'Rotina atualizada');
        if (!nova) continue;
      }
      localStorage.setItem(ANC_ROTINA, JSON.stringify({ onde, sha: nova, doc: junto, dia: N.hoje() }));
      localStorage.removeItem(CERTEZA);
      return { mudou: muda, enviou: nova !== sha };
    }
    throw erro('outro aparelho está gravando agora; tento de novo daqui a pouco', 'conflito');
  }
  // ---------- histórico para consulta ----------
  // Quase não muda: o conteúdo só é baixado quando aparece algo novo. Aqui só se acrescenta: desfazer uma importação
  // tira o histórico deste aparelho e anota para não trazer de volta, sem apagar da nuvem nem dos outros.
  const ARQ_ACERVO = 'norte-acervo.json', ANC_ACERVO = 'norte-nuvem-acervo';
  const lerAnc = () => { try { return JSON.parse(localStorage.getItem(ANC_ACERVO)) || {}; } catch { return {}; } };
  const anotarFora = (fn) => { const g = lerAnc(); localStorage.setItem(ANC_ACERVO, JSON.stringify({ ...g, fora: fn(g.fora || []) })); };
  const naoTrazer = (chave) => anotarFora((l) => [...new Set([...l, chave])]), podeTrazer = (chave) => anotarFora((l) => l.filter((k) => k !== chave));
  function lerAcervoNuvem(j) {
    if (j?.app !== 'norte-acervo' || !Array.isArray(j.acervos)) throw erro('o arquivo do histórico na nuvem não foi reconhecido; nada foi alterado', 'invalido');
    if (j.version !== 1) throw erro('o histórico na nuvem é de uma versão mais nova do Norte', 'futuro');
    try { return j.acervos.map((a) => N.conferirAcervo(a)); } catch (err) { throw erro('o histórico na nuvem não passou na conferência: ' + err.message, 'invalido'); }
  }
  async function rodadaAcervo() {
    const cfg = acesso(), onde = `${cfg.owner}/${cfg.repo}`, gh = github(cfg, ARQ_ACERVO);
    if (conferido !== onde + cfg.token) { await gh.conferirRepo(); conferido = onde + cfg.token; }
    for (let i = 0; i < 5; i++) {
      if (i) await new Promise((ok) => setTimeout(ok, 300 * 2 ** i));
      const sha = await gh.versao(), daqui = await N.lerAcervos(), tem = new Set(daqui.map((a) => a.chave)), g = lerAnc(), meu = g.onde === onde ? g : {}, fora = new Set(g.fora || []);
      if (!sha && meu.sha) throw erro('o arquivo do histórico sumiu da nuvem. Nada foi recriado', 'sumiu');
      if (!sha && !daqui.length) return { mudou: false };
      if (sha && meu.sha === sha && daqui.every((a) => meu.nuvem.includes(a.chave)) && meu.nuvem.every((k) => tem.has(k) || fora.has(k))) return { mudou: false };
      const rem = sha ? lerAcervoNuvem(await gh.baixar(sha)) : [], la = new Set(rem.map((a) => a.chave));
      const novos = rem.filter((a) => !tem.has(a.chave) && !fora.has(a.chave)), envia = daqui.filter((a) => !la.has(a.chave)), todos = [...rem, ...envia];
      for (const a of novos) await N.gravarAcervo(a);
      const nova = envia.length ? await gh.gravar({ app: 'norte-acervo', version: 1, atualizado: new Date().toISOString(), acervos: todos }, sha, `Histórico: ${todos.reduce((n, a) => n + a.itens.length, 0)} registros`) : sha;
      if (!nova) continue;
      localStorage.setItem(ANC_ACERVO, JSON.stringify({ onde, sha: nova, nuvem: todos.map((a) => a.chave), fora: lerAnc().fora || [] }));
      return { mudou: novos.length > 0, enviou: envia.length > 0 };
    }
    throw erro('outro aparelho está gravando agora; tento de novo daqui a pouco', 'conflito');
  }
  // um envio por vez: o GitHub recusa duas gravações simultâneas no mesmo repositório
  let fila = Promise.resolve();
  const naFila = (fn) => { const p = fila.then(fn); fila = p.catch(() => {}); return p; };
  const sincronizar = (pode) => naFila(() => sincTreinos(pode));
  const sincronizarRotina = (tela) => naFila(async () => {
    if (!estado()) return { mudou: false };
    let r, s;
    try { r = await rodadaRotina(tela); s = { em: r.espera ? ler()?.rotina?.em ?? null : Date.now(), erro: null, codigo: null }; } catch (err) {
      conferido = null;
      r = { mudou: false, erro: err.message, codigo: err.code }; s = { em: ler()?.rotina?.em ?? null, erro: err.message, codigo: err.code ?? null };
    }
    if (!ler()?.desligado) anotar({ rotina: s });
    return r;
  });
  const sincronizarAcervo = () => naFila(async () => {
    if (!estado()) return { mudou: false };
    try { return await rodadaAcervo(); } catch (err) { conferido = null; return { mudou: false, erro: err.message, codigo: err.code }; }
  });
  const desfizTudo = () => localStorage.setItem(CERTEZA, '1');
  const esquecerRotina = () => localStorage.removeItem(ANC_ROTINA); // depois de restaurar um backup, junta em vez de apagar

  async function sincTreinos(pode) {
    if (!estado()) return { mudou: false };
    try {
      const r = await rodada(pode);
      if (ler()?.desligado) return r;
      anotar({ em: Date.now(), erro: null, codigo: null });
      return r;
    } catch (err) {
      conferido = null;
      anotar({ erro: err.message, codigo: err.code ?? null });
      return { mudou: false, erro: err.message, codigo: err.code };
    }
  }

  root.NorteNuvem = { ARQUIVO, REPO, estado, acesso, anotar, ler, sincronizar, sincronizarRotina, sincronizarAcervo, naoTrazer, podeTrazer, esquecerRotina, desfizTudo, juntarRotina, juntar, conferir, limpar, conteudo, casar };
})(window);
