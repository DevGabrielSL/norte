# Norte

App pessoal para o celular: rotina, treino, finanças, estudo e metas num lugar só. Site estático, sem servidor.

- `index.html`, `app.js`, `style.css`: telas Hoje, Estudo, Metas e Dados.
- `dados.js`: armazenamento e contas (sequência, ritmo das metas, backup), sem tela.
- `treino/` e `financas/`: cópias do Treino & Evolução e do Contas do Mês. **Não edite à mão**: os ajustes ficam em `ferramentas/montar.py`.
- `modulo-treino.css` e `modulo-financas.css`: aparência das cópias dentro do Norte.

Depois de qualquer mudança, rode `python ferramentas/montar.py`: ele gera o `sw.js`, e sem isso o celular continua na versão antiga. Para refazer as cópias a partir dos originais publicados, use `--copiar`.

## Separação dos originais

Os três apps ficam no mesmo endereço, então o celular os trata como um só site. Por isso as cópias usam chaves próprias (`norte-treino`, `norte-financas`…). O botão *Trazer dos seus apps* só lê os originais. A cópia do treino não tem acesso à internet, então não alcança a planilha do Google. Se a sincronização das finanças for ligada, ela grava em `norte-financas.json`, nunca em `contas-v2.json`.

Tudo aqui dentro é público quando publicado. Nunca coloque dados reais nesta pasta.
