# Norte

App pessoal para o celular: rotina, treino, finanças, estudo e metas num lugar só. Site estático, sem servidor.

- `index.html`, `app.js`, `style.css`: telas Hoje, Estudo, Metas e Ajustes.
- `cena.js` e `cena/`: a paisagem. A montanha é um relevo 3D esculpido uma vez e guardado em texturas; o app só calcula a luz da hora, a água e o céu. A cor de destaque de todas as telas vem dessa mesma hora.
- `ui.js`, `icones.js`: janelas, números que rolam, avisos e ícones.
- `nuvem.js`: treinos no repositório privado do GitHub.
- `dados.js`: armazenamento e contas (sequência, ritmo das metas, backup), sem tela.
- `treino/` e `financas/`: cópias do Treino & Evolução e do Contas do Mês. **Não edite à mão**: os ajustes ficam em `ferramentas/montar.py`.
- `modulo-treino.css`, `modulo-financas.css` e `modulo.js`: aparência das cópias dentro do Norte.
- `ferramentas/paisagem.py`: gerador da montanha e do ícone. Só é preciso para mudar o desenho.

Para ver outra hora do dia, abra com `?hora=19`.

Depois de qualquer mudança, rode `python ferramentas/montar.py`: ele gera o `sw.js`, e sem isso o celular continua na versão antiga. Para refazer as cópias a partir dos originais publicados, use `--copiar`.

## Separação dos originais

Os três apps ficam no mesmo endereço, então o celular os trata como um só site. Por isso as cópias usam chaves próprias (`norte-treino`, `norte-financas`…). O botão *Trazer dos seus apps* só lê os originais. A cópia do treino não tem acesso à internet, então não alcança a planilha do Google. Se a sincronização própria das finanças for ligada, ela grava em `norte-financas.json`, nunca em `contas-v2.json`.

### Ligação com o Contas do Mês

Em Ajustes, a chave *Finanças ligadas ao Contas do Mês* faz o Norte receber o que mudar lá: lê `contas-v2` neste aparelho e `contas-v2.json` na nuvem (com o acesso que o original já tem em `contas-sync-v2`) e junta campo a campo, valendo a alteração mais recente. É só leitura: nada volta para o original. Atualiza ao abrir, ao voltar para o app e a cada minuto com ele aberto.

### Treinos no GitHub

`nuvem.js` guarda os treinos em `norte-treino.json`, no repositório **privado** `norte-dados`. Usa a chave que o Contas do Mês já tem no aparelho (ou uma própria, informada em Ajustes) e vem ligado quando ela existe. A cada treino gravado, `modulo.js` avisa a casca, que envia sozinha: 4 segundos depois, ou a cada 3 minutos com um treino em andamento. Também confere ao abrir, ao voltar para o app e quando a internet volta.

A junção compara três versões (aparelho, nuvem e a última em que as duas eram iguais), registro a registro. Se um lado perder muitos treinos de uma vez, isso não conta como apagar. Um repositório público é recusado. A planilha do Google entrou uma vez só, na criação da base; o Norte não lê nem grava nela.

Tudo aqui dentro é público quando publicado. Nunca coloque dados reais nesta pasta.

## Arquivo de plano

Em Ajustes, *Importar* também aceita `{"app": "norte-plano", "version": 1, "titulo", "inicio", "horasSemana", "metas": [], "materias": [], "habitos": []}`. A pessoa escolhe o que entra e nada é substituído. Itens com `"marcado": true` já vêm escolhidos.

## Créditos

- Letra: [Mona Sans](https://github.com/github/mona-sans), do GitHub, licença SIL OFL 1.1 (`fontes/mona-sans-OFL.txt`).
- Ícones: [Phosphor](https://github.com/phosphor-icons/core), licença MIT (`icones/phosphor-MIT.txt`).
- Referências de movimento, sem código copiado: [Vaul](https://github.com/emilkowalski/vaul), [Sonner](https://github.com/emilkowalski/sonner), [NumberFlow](https://github.com/barvian/number-flow), [interior](https://github.com/ddoemonn/interior) e [Open Props](https://github.com/argyleink/open-props).
