"""Abre o gerador da montanha: python ferramentas/paisagem.py  →  http://localhost:8790/ferramentas/paisagem.html

O gerador esculpe o relevo na placa de vídeo e grava as texturas em cena/ e os ícones em icones/.
Só é preciso rodar de novo para mudar o desenho da montanha.
"""
import http.server, re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a):
        super().__init__(*a, directory=str(RAIZ))

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        m = re.fullmatch(r'/(cena|icones)/([a-z0-9-]+\.(webp|png))', self.path)
        if not m or self.headers.get('Origin') != 'http://localhost:8790':
            return self.send_error(403)
        p = RAIZ / m[1] / m[2]
        p.parent.mkdir(exist_ok=True)
        p.write_bytes(self.rfile.read(int(self.headers['Content-Length'])))
        self.send_response(204)
        self.end_headers()


http.server.ThreadingHTTPServer(('127.0.0.1', 8790), H).serve_forever()
