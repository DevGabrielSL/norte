# Norte

App pessoal para o celular: rotina, treino, finanças, estudo e metas num lugar só. Site estático, sem servidor, publicado pelo GitHub Pages.

- `index.html`, `app.js`, `style.css`: telas Hoje, Rotina, Estudo, Metas e Ajustes.
- `telas.js`: telas de apoio (Corrida e corpo, Fim de semana, Trimestres, Trabalho e Dinheiro do plano), pausas, horários e ponto de restauração. Carrega antes de `app.js`.
- `tarefas.js`: tarefas com data, visão geral das metas, revisão do trimestre, histórico de outro app e lembretes. Também carrega antes de `app.js`.
- `cena.js` e `cena/`: a paisagem. A montanha é um relevo 3D esculpido uma vez e guardado em texturas; o app só calcula a luz da hora, a água e o céu. A cor de destaque de todas as telas vem dessa mesma hora.
- `ui.js`, `icones.js`: janelas, números que rolam, avisos e ícones.
- `nuvem.js`: treinos, rotina, estudos e metas no repositório privado do GitHub.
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

### Rotina, estudos e metas no GitHub

Vão para `norte-rotina.json`, no mesmo repositório e com a mesma chave dos treinos, cerca de 3 segundos depois de cada mudança. Em `norte.feitos`, cada dia guarda `1` (fiz) ou `0` (não fiz) por hábito; sem número, o dia não foi marcado. O campo `registro` repete isso com os nomes (`feito`, `nao_feito`, `sem_marcar`), para dar para ler sem o app. A junção entre aparelhos segue as mesmas regras dos treinos. O cronômetro ligado e as tarefas marcadas como *Só neste aparelho* (`local`) não vão. `planoFin` leva só a definição dos limites e da meta de reserva do plano; cada aparelho aplica uma vez nas próprias Finanças, sem trocar o que já existe. Contas, valores pagos e lançamentos nunca entram nesse arquivo, e mudar um limite depois vale só naquele aparelho.

Tudo aqui dentro é público quando publicado. Nunca coloque dados reais nesta pasta.

## Como as metas são calculadas

- **Esperado:** com `agenda` (sete valores, de domingo a sábado), o esperado segue os dias marcados, desconta as pausas e passa pelos `marcos`. Sem agenda, vale o último marco vencido. A comparação usa o dia anterior, para o dia de hoje não contar como atraso.
- **Folga:** o que ainda cabe no calendário menos o que falta. Enquanto ela existe, a meta fica "Dentro da margem", e não "Abaixo do plano".
- **Que diminuem:** `desce` inverte a conta e `estrita` exige passar do alvo (80,0 não cumpre "abaixo de 80"). `baseAuto` troca a partida pela primeira medição do período. `livre` só acompanha, sem esperado.
- **Ações:** `fonte: "acao"` não tem percentual, só a situação que a pessoa informa.
- **Sem conta dupla:** uma sessão por modalidade por dia. O estudo num tema soma na área e na meta uma vez só. Cada fim de semana conta uma vez, pelo sábado.
- **5 km:** o tempo só vale com 5 km ou mais; a distância só vale sem caminhada.
- **Entregas no prazo:** entram as que têm prazo e já foram feitas ou venceram.

- **Histórico da meta:** mudar alvo, início ou prazo guarda o plano anterior em `historico`.
- **Sem nota geral:** o app não soma metas diferentes numa pontuação.

## Frequência dos hábitos

`dias` (dias da semana), `vezes` (por semana, em qualquer dia), `mesVezes` (por mês, em qualquer dia), `mes` (1 a 4, ou 5 para a última vez daquele dia da semana no mês) ou `diaMes` (31 vira o último dia). Os flexíveis só viram obrigação quando os dias que restam são a conta exata.

## Lembretes

Um site sem servidor não avisa com o app fechado: o Notification Triggers, que faria isso, nunca saiu da fase de teste do Chrome. Por isso `tarefas.js` gera um `.ics` com os lembretes ligados (repetição, férias como exceção e alarme) e quem avisa é a agenda do celular. Algumas agendas ignoram o alarme do arquivo; daí o botão de teste. O que já está na agenda só se muda ou apaga nela.

## Histórico de outro app

`acervo` guarda registros antigos só para consulta, no banco `norte-acervo` do aparelho. Não entra em hábitos, metas ou sequências. Com *Salvar no GitHub* ligado, vai para `norte-acervo.json` no mesmo repositório privado e chega aos outros aparelhos. Essa junção só acrescenta: desfazer a importação tira o histórico deste aparelho e não apaga da nuvem nem dos outros. A gravação é lida de volta e comparada antes de o app dizer que deu certo.

## Arquivo de plano

Em Ajustes, *Importar* também aceita `{"app": "norte-plano", "version": 1, "titulo", "inicio", "horasSemana", "metas": [], "materias": [], "habitos": []}` e, se houver, `pausas`, `horarios`, `limites`, `orcamentos`, `reserva`, `tarefas`, `acervo`, `avisos` e `mapa` (os dois últimos só aparecem na prévia). A pessoa escolhe o que entra. Itens com `"marcado": true` já vêm escolhidos.

- `chave` identifica o item para sempre: importar de novo não duplica.
- `antes` lista nomes antigos. Meta e matéria com esse nome são atualizadas no lugar; hábitos soltos param quando o novo começa e o histórico fica. A janela avisa antes.
- `orcamentos` e `reserva` entram só nas finanças do Norte. Onde já existe um limite para a mesma categoria, o existente fica.
- Antes de importar, o app guarda um ponto de restauração em `norte-ponto`. Em Ajustes, *Voltar a esse ponto* desfaz a importação, inclusive na nuvem. Só o último ponto é guardado.

Um plano com dados pessoais não deve ficar nesta pasta.

## Créditos

- Letra: [Mona Sans](https://github.com/github/mona-sans), do GitHub, licença SIL OFL 1.1 (`fontes/mona-sans-OFL.txt`).
- Ícones: [Phosphor](https://github.com/phosphor-icons/core), licença MIT (`icones/phosphor-MIT.txt`).
- Referências de movimento, sem código copiado: [Vaul](https://github.com/emilkowalski/vaul), [Sonner](https://github.com/emilkowalski/sonner), [NumberFlow](https://github.com/barvian/number-flow), [interior](https://github.com/ddoemonn/interior) e [Open Props](https://github.com/argyleink/open-props).
