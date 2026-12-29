# Norte

App pessoal para o celular: rotina, treino, finanças, estudo e metas num lugar só. Site estático, sem servidor.

- `index.html`, `app.js`, `style.css`: telas Hoje, Estudo, Metas e Ajustes.
- `cena.js` e `cena/`: a paisagem. A montanha é um relevo 3D esculpido uma vez e guardado em texturas; o app só calcula a luz da hora, a água e o céu. A cor de destaque de todas as telas vem dessa mesma hora.
- `ui.js`, `icones.js`: janelas, números que rolam, avisos e ícones.
- `dados.js`: armazenamento e contas (sequência, ritmo das metas, backup), sem tela.
- `treino/` e `financas/`: cópias do Treino & Evolução e do Contas do Mês. **Não edite à mão**: os ajustes ficam em `ferramentas/montar.py`.
- `modulo-treino.css`, `modulo-financas.css` e `modulo.js`: aparência das cópias dentro do Norte.
- `ferramentas/paisagem.py`: gerador da montanha e do ícone. Só é preciso para mudar o desenho.

Para ver outra hora do dia, abra com `?hora=19`.

Depois de qualquer mudança, rode `python ferramentas/montar.py`: ele gera o `sw.js`, e sem isso o celular continua na versão antiga. Para refazer as cópias a partir dos originais publicados, use `--copiar`.

## Separação dos originais

Os três apps ficam no mesmo endereço, então o celular os trata como um só site. Por isso as cópias usam chaves próprias (`norte-treino`, `norte-financas`…). O botão *Trazer dos seus apps* só lê os originais. A cópia do treino não tem acesso à internet, então não alcança a planilha do Google. Se a sincronização das finanças for ligada, ela grava em `norte-financas.json`, nunca em `contas-v2.json`.

Tudo aqui dentro é público quando publicado. Nunca coloque dados reais nesta pasta.

## Arquivo de plano

Em Ajustes, *Importar* também aceita `{"app": "norte-plano", "version": 1, "titulo", "inicio", "horasSemana", "metas": [], "materias": [], "habitos": []}`. A pessoa escolhe o que entra e nada é substituído. Itens com `"marcado": true` já vêm escolhidos.

## Créditos

- Letra: [Mona Sans](https://github.com/github/mona-sans), do GitHub, licença SIL OFL 1.1 (`fontes/mona-sans-OFL.txt`).
- Ícones: [Phosphor](https://github.com/phosphor-icons/core), licença MIT (`icones/phosphor-MIT.txt`).
- Referências de movimento, sem código copiado: [Vaul](https://github.com/emilkowalski/vaul), [Sonner](https://github.com/emilkowalski/sonner), [NumberFlow](https://github.com/barvian/number-flow), [interior](https://github.com/ddoemonn/interior) e [Open Props](https://github.com/argyleink/open-props).
