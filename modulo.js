'use strict';
// Dentro do Norte, Treino e Finanças usam as cores da hora do dia que a casca calculou.
(function () {
  let pai;
  try { pai = parent !== window && parent.document.documentElement; } catch { return; }
  if (!pai) return;
  const copiar = () => { for (const v of ['--chao', '--painel', '--luz', '--ceu1', '--ceu2']) { const x = pai.style.getPropertyValue(v); if (x) document.documentElement.style.setProperty(v, x); } };
  copiar();
  const obs = new MutationObserver(copiar);
  obs.observe(pai, { attributes: true, attributeFilter: ['style'] });
  addEventListener('pagehide', () => obs.disconnect());
  // avisa a casca quando um treino é gravado, para ela mandar à nuvem, e se já houve algum toque nesta tela
  addEventListener('pointerdown', () => { window.norteMexeu = true; }, { capture: true, once: true });
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (v, ...chave) {
    const r = put.call(this, v, ...chave);
    if (v?.id === 'primary') this.transaction.addEventListener('complete', () => { try { parent.treinoGravado?.(); } catch { /* a casca fechou */ } });
    return r;
  };
})();
