"""Monta o Norte.

  python ferramentas/montar.py            gera o sw.js (rode depois de qualquer mudança)
  python ferramentas/montar.py --copiar   refaz treino/ e financas/ a partir dos originais publicados

Os originais são só lidos. Cada cópia recebe chaves de armazenamento próprias, porque os três
apps ficam no mesmo endereço (usuario.github.io) e dividiriam o mesmo banco no celular.
Se um original mudar a ponto de um ajuste não se aplicar, o script para sem trocar nada.
"""
import hashlib, io, json, os, re, shutil, sys, tempfile, time, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
if os.name == 'nt' and not str(RAIZ).startswith('\\\\?\\'):
    RAIZ = Path('\\\\?\\' + str(RAIZ))  # aceita caminhos longos no Windows
TREINO = 'https://devgabrielsl.github.io/treino-evolucao/'
FINANCAS = 'https://codeload.github.com/DevGabrielSL/contas-do-mes/zip/refs/heads/main'


def baixar(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def trocar(texto, de, para, vezes=None):
    n = texto.count(de)
    if n == 0 or (vezes and n != vezes):
        sys.exit(f'PAREI: esperava {vezes or "1 ou mais"} de {de!r} e achei {n}. Nada foi trocado.')
    return texto.replace(de, para)


def copiar_treino(dest):
    sw = baixar(TREINO + 'sw.js').decode()
    arquivos = json.loads(re.search(r'const ASSETS = (\[.*?\]);', sw).group(1))
    with ThreadPoolExecutor(8) as ex:
        for a, conteudo in zip(arquivos, ex.map(lambda a: baixar(TREINO + a[2:]), arquivos)):
            p = dest / a[2:]
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(conteudo)
    js = {p: p.read_text('utf-8') for p in (dest / 'assets').glob('*.js')}

    def em_todos(de, para, vezes):
        total = sum(t.count(de) for t in js.values())
        if total != vezes:
            sys.exit(f'PAREI: treino mudou, {de!r} aparece {total}x (esperava {vezes}). Nada foi trocado.')
        for p in js:
            js[p] = js[p].replace(de, para)

    # banco e preferências próprios (o formato do backup continua igual ao do original)
    em_todos('`treino-evolucao-local-android-v1`', '`norte-treino`', 1)
    for k in ('google-token', 'rest', 'progressao', 'sfx', 'rest-notify', 'autorest', 'voz'):
        em_todos(f'`treino-evolucao-{k}-v1`', f'`norte-treino-{k}`', 1)
    em_todos('`treino-evolucao-sheets-upload-`', '`norte-treino-sheets-upload-`', 1)
    # o modo offline é do Norte
    em_todos('`serviceWorker`in navigator)||!location.protocol.startsWith(`http`))return', '`serviceWorker`in navigator)||!0)return', 1)
    # telas que não fazem sentido na cópia: planilha (é do original) e instalação
    for tela in ('sync', 'instalar'):
        achados = [(p, m.group(0)) for p, t in js.items() for m in re.finditer(r'\{id:`' + tela + r'`,label:`\w+`,icon:\w+,bg:`[^`]+`\},', t)]
        if len(achados) != 1:
            sys.exit(f'PAREI: não achei o atalho {tela!r} do treino. Nada foi trocado.')
        p, trecho = achados[0]
        js[p] = js[p].replace(trecho, '')
    for p, t in js.items():
        p.write_text(t, 'utf-8', newline='')

    idx = dest / 'index.html'
    html = idx.read_text('utf-8')
    # sem acesso à internet: a cópia não tem como gravar na planilha do original
    html = re.sub(r'content="default-src [^"]+"', "content=\"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'\"", html, count=1)
    if 'google' in html:
        sys.exit('PAREI: a política de segurança do treino mudou. Nada foi trocado.')
    html = trocar(html, '<link rel="manifest" href="./manifest.webmanifest">', '<link rel="stylesheet" href="../modulo-treino.css">', 1)
    idx.write_text(html, 'utf-8', newline='')
    (dest / 'manifest.webmanifest').unlink()

    # fontes com nome fixo para a casca do app
    fontes = RAIZ / 'fontes'
    fontes.mkdir(exist_ok=True)
    for f in ('anton-latin-400', 'barlow-latin-400', 'barlow-latin-600', 'barlow-condensed-latin-600', 'barlow-condensed-latin-700'):
        achada, = (dest / 'assets').glob(f + '-normal-*.woff2')
        shutil.copy(achada, fontes / (f + '.woff2'))


def copiar_financas(dest):
    z = zipfile.ZipFile(io.BytesIO(baixar(FINANCAS)))
    for nome in z.namelist():
        rel = nome.split('/docs/', 1)
        if len(rel) == 2 and rel[1] and not nome.endswith('/'):
            p = dest / rel[1]
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(z.read(nome))
    ler = lambda f: (dest / f).read_text('utf-8')
    gravar = lambda f, t: (dest / f).write_text(t, 'utf-8', newline='')

    a = ler('app.js')
    a = trocar(a, "WEB_KEY = 'contas-v2', WEB_BAK = 'contas-v2-bak'", "WEB_KEY = 'norte-financas', WEB_BAK = 'norte-financas-bak'", 1)
    a = trocar(a, "PREFS_KEY = 'contas-prefs'", "PREFS_KEY = 'norte-financas-prefs'", 1)
    a = trocar(a, "theme: 'auto', ...readJSON", "theme: 'dark', ...readJSON", 1)
    a = trocar(a, "SYNC_KEY = 'contas-sync-v2'", "SYNC_KEY = 'norte-financas-sync'", 1)
    a = trocar(a, "webRead('contas')", "webRead('norte-financas-v1')", 1)
    a = trocar(a, "readJSON('contas-sync')", "readJSON('norte-financas-sync-v1')", 1)
    a = trocar(a, "'contas-dados'", "'norte-dados'", 1)
    a = trocar(a, "if (!window.api && 'serviceWorker' in navigator", "if (false && 'serviceWorker' in navigator", 1)
    gravar('app.js', a)
    s = ler('sync.js')
    gravar('sync.js', trocar(s, "FILE = 'contas-v2.json', FILE_V1 = 'contas.json'", "FILE = 'norte-financas.json', FILE_V1 = 'norte-financas-v1.json'", 1))
    t = trocar(ler('theme.js'), "'contas-prefs'", "'norte-financas-prefs'", 1)
    gravar('theme.js', trocar(trocar(t, "let pref = 'auto'", "let pref = 'dark'", 1), "|| 'auto'", "|| 'dark'", 1))
    h = trocar(ler('index.html'), '<link rel="manifest" href="manifest.webmanifest">\n', '', 1)
    h = trocar(h, '<link rel="stylesheet" href="styles.css">', '<link rel="stylesheet" href="styles.css">\n  <link rel="stylesheet" href="../modulo-financas.css">', 1)
    gravar('index.html', trocar(h, '(ex.: contas-dados)', '(ex.: norte-dados)', 1))
    (dest / 'sw.js').unlink()
    (dest / 'manifest.webmanifest').unlink()


def gerar_sw():
    fora = {'sw.js', 'sw-modelo.js'}
    arqs = sorted(p.relative_to(RAIZ).as_posix() for p in RAIZ.rglob('*')
                  if p.is_file() and p.name not in fora and p.suffix not in ('.md', '.py', '.pyc') and not any(x.startswith('.') for x in p.relative_to(RAIZ).parts))
    h = hashlib.sha256()
    for a in arqs:
        h.update(a.encode()); h.update((RAIZ / a).read_bytes())
    modelo = (RAIZ / 'ferramentas' / 'sw-modelo.js').read_text('utf-8')
    h.update(modelo.encode())
    (RAIZ / 'sw.js').write_text(modelo.replace('__VERSAO__', h.hexdigest()[:12]).replace('__ARQUIVOS__', json.dumps(arqs)), 'utf-8', newline='')
    print(f'sw.js: {len(arqs)} arquivos, versão {h.hexdigest()[:12]}')


if '--copiar' in sys.argv:
    with tempfile.TemporaryDirectory() as tmp:
        for nome, fn in (('treino', copiar_treino), ('financas', copiar_financas)):
            (Path(tmp) / nome).mkdir()
            fn(Path(tmp) / nome)
        for nome in ('treino', 'financas'):  # só troca depois de as duas cópias darem certo
            if (RAIZ / nome).exists():
                shutil.rmtree(RAIZ / nome)
            for _ in range(20):  # o Windows pode demorar a soltar a pasta
                if not (RAIZ / nome).exists():
                    break
                time.sleep(.1)
            shutil.copytree(Path(tmp) / nome, RAIZ / nome)
            print('copiado:', nome)
gerar_sw()
