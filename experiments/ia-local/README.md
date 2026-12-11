# Experimentos de IA local

Execute a partir da raiz do repositório com Python 3.12:

```sh
python experiments/ia-local/experiment.py
python -m unittest discover -s experiments/ia-local -v
```

O ensaio usa a biblioteca padrão e exemplos editoriais fictícios definidos no código. Executa sem rede e não lê o histórico, desenhos, preferências ou outros dados do aplicativo.

| Técnica | Implementação experimental |
| --- | --- |
| Embeddings | Vetores normalizados de 256 dimensões com n-gramas de caracteres e hashing determinístico. A busca por cosseno aplica filtros de tema, revisão e versão. A referência usa sobreposição lexical. |
| RAG editorial | Recupera referências fictícias vigentes e monta uma proposta de cartões por um modelo de frase controlado. A proposta contém a fonte e fica pendente de revisão. |
| Knowledge Tracing | BKT sem esquecimento, com estados independentes por habilidade. Usa primeiras respostas sintéticas e ignora respostas apoiadas, repetidas ou ausentes. |
| Rede neural leve | MLP de 25 parâmetros, treinada com quatro atributos sintéticos por candidato. Só ordena alternativas previamente elegíveis. |

O lote de desenvolvimento tem quatro buscas com alvo, uma busca fora do catálogo, oito observações sintéticas de BKT e um conjunto de ordenação à parte do treino. Embeddings e busca lexical empataram nesse lote. O Brier do BKT foi 0,2344 frente a 0,2500 da referência constante. A MLP reproduziu a ordem de referência. Esses resultados validam a execução e não sustentam promoção para o produto.

A avaliação de promoção requer o corpus editorial revisado do projeto, o conjunto independente de pelo menos 60 consultas previsto na especificação, sequências por habilidade separadas por cenário e avaliação do ranking por família de situação. O código web continua usando o motor de regras.

## Avaliação de busca v1

```sh
python experiments/ia-local/avaliar_busca.py
```

O conjunto versionado tem 40 consultas com alvo e 20 sobre itens ausentes, distribuídas em quatro temas. Ambas as buscas recebem o tema e usam os mesmos nomes, descrições alternativas e descrições editoriais. A referência lexical usa a configuração padrão do experimento anterior. A busca vetorial usa o limiar 0,22 do protótipo, sem ajuste neste conjunto. O JSON lista resultados e métricas por tema e por consulta.

| Método | Recall@3 | MRR@3 | Falsos positivos fora do catálogo |
| --- | ---: | ---: | ---: |
| Lexical | 40% (16/40) | 0,350 | 65% (13/20) |
| Vetorial | 12,5% (5/40) | 0,125 | 50% (10/20) |

O resultado vetorial ficou 27,5 pontos percentuais abaixo da referência em Recall@3 e acima do limite de 10% de falsos positivos. Na consulta “bicho da praia com garras”, ambos devolveram PRAIA e perderam o alvo CARANGUEJO. A hipótese seguinte é enriquecer as descrições editoriais com atributos e paráfrases; para avaliar a revisão, use novas consultas além deste conjunto. As consultas são sintéticas e os alvos refletem a intenção editorial do teste.

## Efeito da ampliação editorial

```sh
python experiments/ia-local/avaliar_busca.py --comparar-descricoes
```

A comparação mantém os algoritmos, o limiar e o catálogo publicado. Acrescenta descrições experimentais para as 24 palavras e compara os dois corpora no mesmo lote v2, com 40 consultas com alvo e 20 fora do catálogo. O lote é inédito em relação ao v1 e foi escrito nesta mesma etapa, sem revisão independente.

| Método | Recall@3 original | Recall@3 ampliado | Falsos positivos original | Falsos positivos ampliado |
| --- | ---: | ---: | ---: | ---: |
| Lexical | 35% (14/40) | 82,5% (33/40) | 70% (14/20) | 85% (17/20) |
| Vetorial | 7,5% (3/40) | 37,5% (15/40) | 60% (12/20) | 65% (13/20) |

As descrições trouxeram mais acertos e mais sugestões indevidas. A busca vetorial segue abaixo da lexical e acima do limite de 10% para consultas sem alvo. O caso de regressão mais frequente é um objeto ausente descrito junto de uma palavra conhecida, como “espremedor usado para tirar suco da laranja”. A próxima hipótese é verificar se a evidência cobre o objeto principal antes de sugerir algo, usando um conjunto de validação separado para escolher o limiar.

## Abstenção na busca lexical

```sh
python experiments/ia-local/avaliar_abstencao.py
```

A referência usa as descrições ampliadas. No lote v2, comparamos limiares de 5% a
100% em passos de 5 pontos, com cobertura simples ou ponderada pela raridade dos
termos. A seleção minimiza falsos positivos preservando pelo menos 80% dos
acertos da referência no v2. Em caso de empate, prioriza acertos, MRR, menor
limiar e cobertura simples. A cobertura ponderada de 15% foi aplicada ao v3 sem
recalibração.

A segunda regra é exploratória. Após remover palavras de pedido como “quero” e
“mostre”, exige que o primeiro termo restante apareça em algum documento do
tema. A regra foi avaliada após a comparação inicial de cobertura no v3. O
primeiro termo serve como aproximação do objeto procurado.

| Método | Acertos no top 3 (v2) | Falsos positivos (v2) | Acertos no top 3 (v3) | Falsos positivos (v3) |
| --- | ---: | ---: | ---: | ---: |
| Referência | 33/40 | 17/20 | 40/40 | 19/20 |
| Cobertura ponderada de 15% | 27/40 | 16/20 | 40/40 | 19/20 |
| Primeiro termo presente no tema | 23/40 | 1/20 | 37/40 | 0/20 |

A cobertura teve o mesmo resultado da referência no lote reservado. A regra
do primeiro termo filtrou exemplos como “garrafa de água potável”, mas também
perdeu descrições válidas, como “lugar cultivado com plantas ornamentais”
(jardim). No v2, reteve 23 dos 33 acertos de referência, abaixo da meta de 80%.

O v3 contém 60 consultas sintéticas escritas com acesso ao corpus. Os exemplos
negativos tendem a começar pelo objeto ausente, o que favorece a segunda regra,
e as descrições positivas frequentemente reutilizam termos do corpus. Uma nova
avaliação deve incluir objeto ausente em posições variadas, paráfrases com
vocabulário diferente e revisão independente. Os resultados ficam no experimento.

## Efeito da posição do objeto e das paráfrases

```sh
python experiments/ia-local/avaliar_posicao.py
```

O lote v4 mantém as três configurações do ensaio de abstenção, com o limiar
ponderado fixo em 15%. São 24 paráfrases, uma por palavra do catálogo, e 20
pares de consultas sobre objetos ausentes, cinco pares por tema. Cada par
menciona a mesma situação e o mesmo objeto, primeiro com o objeto no início
e depois com o contexto antes dele. Por exemplo, “garrafa para levar água à
praia” e “na praia quero uma garrafa para levar água”.

| Método | Acertos entre os três primeiros (paráfrases) | Sugestões indevidas (objeto no início) | Sugestões indevidas (contexto antes do objeto) |
| --- | ---: | ---: | ---: |
| Referência | 11/24 | 20/20 | 20/20 |
| Cobertura ponderada de 15% | 6/24 | 20/20 | 17/20 |
| Primeiro termo presente no tema | 4/24 | 0/20 | 17/20 |

A regra do primeiro termo depende da ordem da frase e retém apenas 4 dos
11 acertos da referência nas paráfrases. A cobertura reduz três sugestões
indevidas no lote com contexto primeiro e perde cinco acertos. Os resultados
desaconselham usar essas regras sozinhas no aplicativo.

As consultas são sintéticas e foram escritas nesta rodada, sem revisão
independente. As versões dos pares variam também na construção gramatical.
Os pares medem robustez à reformulação, sem isolar o efeito causal da posição
do objeto. A próxima avaliação pode comparar formas de extrair o objeto
solicitado ou, quando ele estiver implícito, recuperar a palavra pela descrição.

## Busca pela estrutura de pedidos explícitos

```sh
python experiments/ia-local/avaliar_pedidos.py
```

A regra descarta o contexto antes de “quero”, “mostre”, “preciso de” ou
“gostaria de ver”. Se o trecho pedido começa com o nome de um cartão do tema,
devolve esse cartão. Se começa com um termo genérico como “fruta” ou “ponto”,
usa a busca lexical somente no trecho pedido. Outros termos levam à abstenção.
Consultas sem essas expressões continuam na busca lexical de referência.

O lote v5 contém 32 consultas sintéticas, com alvos distribuídos entre quatro
temas. As 24 consultas explícitas usam expressões cobertas pela regra. As oito
descrições medem o comportamento quando ela não é acionada.

| Grupo | Método | Acertos entre os três primeiros | Sugestões indevidas |
| --- | --- | ---: | ---: |
| Pedidos explícitos | Busca lexical | 12/12 | 12/12 |
| Pedidos explícitos | Estrutura do pedido | 11/12 | 0/12 |
| Descrições | Busca lexical | 4/4 | 4/4 |
| Descrições | Estrutura do pedido | 4/4 | 4/4 |

Em “com o peixe e a concha, quero um aquário”, a regra evita sugerir cartões
do contexto. Em “quero um pequeno peixe”, o adjetivo antes do substantivo
leva a uma abstenção indevida. Os exemplos e a regra foram preparados na
mesma rodada e sem revisão independente. O lote usa marcadores conhecidos
e não cobre construções como negação, pedidos múltiplos ou nomes compostos
fora do catálogo que começam com um nome conhecido. Esses casos e pedidos
com verbos inéditos precisam de avaliação antes da integração ao aplicativo.

## Adjetivos antes do nome e expressões compostas

```sh
python experiments/ia-local/avaliar_pedidos.py --lote 5
python experiments/ia-local/avaliar_pedidos.py --lote 6
```

A variante ignora artigos e um conjunto curto de adjetivos antepostos
(pequeno, grande, enorme, belo, bonito e as flexões listadas no código).
Quando reconhece um cartão seguido imediatamente de hífen ou de “de”, “da”,
“do”, “das” ou “dos”, ela se abstém para evitar associações parciais como
“estrela-do-mar” → ESTRELA. As expressões que identificam pedidos continuam
as mesmas. O v6 traz 24 pedidos inéditos, três com alvo e três sem alvo por
tema.

| Lote de pedidos | Método | Acertos no top 3 | Sugestões indevidas |
| --- | --- | ---: | ---: |
| v5 | Busca lexical | 12/12 | 12/12 |
| v5 | Estrutura original | 11/12 | 0/12 |
| v5 | Estrutura com modificadores | 12/12 | 0/12 |
| v6 | Busca lexical | 12/12 | 12/12 |
| v6 | Estrutura original | 0/12 | 5/12 |
| v6 | Estrutura com modificadores | 10/12 | 0/12 |

A variante recuperou “quero um pequeno peixe” no v5. No v6, reconheceu a
maioria dos cartões precedidos por adjetivo e se absteve em “estrela-do-mar”
e “estrela do mar”. Perdeu “uma bela praia de areia branca”, porque a
preposição introduz uma descrição válida, e “um distante planeta”, porque
“distante” está fora do conjunto de adjetivos. As descrições do v5 sem pedido
explícito tiveram as mesmas métricas nos três métodos.

O v6 é sintético, foi escrito nesta rodada e concentra casos ligados à
heurística. O resultado não estima a frequência desses padrões no uso real.
A regra continua experimental. Um próximo ensaio pode distinguir complementos
descritivos de nomes de outros objetos e testar negações e verbos alternativos.

## Complementos descritivos e nomes compostos

```sh
python experiments/ia-local/avaliar_pedidos.py --lote 7
```

A variante libera um complemento introduzido por “de”, “da”, “do”, “das” ou
“dos” se a palavra imediatamente após a preposição aparece na descrição
editorial, no texto alternativo ou em alguma apresentação do cartão. A
abstenção diante de hífen continua igual. No lote v6, a variante recupera
“praia de areia branca” pela palavra “areia” e ainda se abstém diante de
“estrela do mar” e “estrela-do-mar”.

| Lote | Método | Acertos no top 3 | Sugestões indevidas |
| --- | --- | ---: | ---: |
| v6 | Bloqueio de complementos | 10/12 | 0/12 |
| v6 | Evidência na descrição | 11/12 | 0/12 |
| v7 | Busca lexical | 8/8 | 8/8 |
| v7 | Bloqueio de complementos | 0/8 | 0/8 |
| v7 | Evidência na descrição | 8/8 | 4/8 |

O v7 reúne 16 pedidos sintéticos escritos nesta rodada. Dos oito pedidos de
objetos ausentes, quatro começam o complemento com uma palavra que descreve
o cartão, mas indicam uma imitação mais adiante. Os quatro passaram pelo
filtro. Por exemplo, “flor de pétalas de papel crepom” recupera FLOR pela
palavra “pétalas”, sem considerar o material. Esse resultado limita a regra
ao experimento. Um próximo teste deve considerar o complemento inteiro e
distinguir qualidades, materiais e imitações.

## Materiais no complemento

```sh
python experiments/ia-local/avaliar_pedidos.py --lote 8
```

A variante mantém a evidência editorial inicial e percorre o restante do
trecho descritivo. Uma preposição seguida de um material da lista, como
“de papel” ou “de tecido”, impede a sugestão. Preposições de lugar, expressões
de proximidade e sinais de pontuação delimitam o contexto. Assim, em
“polvo de braços compridos ao lado do barco de papel”, o material se refere
ao barco e o cartão POLVO continua elegível.

| Lote | Acertos no top 3, antes → depois | Sugestões indevidas, antes → depois |
| --- | ---: | ---: |
| v6 | 11/12 → 11/12 | 0/12 → 0/12 |
| v7 | 8/8 → 8/8 | 4/8 → 0/8 |
| v8 | 12/12 → 12/12 | 12/12 → 3/12 |

O v8 contém 24 pedidos sintéticos inéditos, com três alvos e três objetos
ausentes por tema. Inclui materiais conhecidos, termos fora da lista e
referências a materiais em objetos do contexto. Os três erros restantes
envolvem “giz”, “LED” e “espuma”, ausentes da lista. As fronteiras também
são heurísticas e podem encerrar a análise cedo em frases mais variadas.
O resultado descreve este lote dirigido e a regra segue no experimento.

## Expressões de fabricação com materiais inéditos

```sh
python experiments/ia-local/avaliar_pedidos.py --lote 9
```

A variante mantém a lista de materiais e procura expressões de fabricação no
mesmo trecho descritivo. Reconhece “feito”, “desenhado”, “esculpido” e “moldado”,
com flexões e ligação por preposição, além de “de brinquedo”. A busca encerra
essa verificação nos mesmos limites de contexto do ensaio anterior.

| Lote | Acertos no top 3, lista → construções | Sugestões indevidas, lista → construções |
| --- | ---: | ---: |
| v5, v6 e v7 somados | 31/32 → 31/32 | 0/32 → 0/32 |
| v8 | 12/12 → 12/12 | 3/12 → 2/12 |
| v9 | 8/8 → 7/8 | 7/8 → 1/8 |

No v9, a regra filtrou pedidos como “peixe de escamas feito de celofane” e
preservou “polvo de braços longos perto da âncora feita de gesso”. Perdeu
“praia de areia feita de conchas moídas”, em que a construção descreve a
composição natural. Também sugeriu MAÇÃ em “maçã de casca lisa de mármore”,
porque o material é desconhecido e não há verbo de fabricação.

O v9 reúne 16 pedidos sintéticos inéditos, com dois alvos e dois objetos
ausentes por tema. Foi escrito junto com a regra e inclui deliberadamente
expressões cobertas e casos de confusão. A regra segue no experimento.

## Composição natural em pedidos com “feito de”

```sh
python experiments/ia-local/avaliar_pedidos.py --lote 10
```

A variante aceita “feito de” e suas flexões quando a primeira palavra da
composição consta de uma lista por cartão. “Desenhado”, “esculpido” e
“moldado” continuam sendo indícios de fabricação, inclusive com materiais
presentes na lista natural do cartão. A análise ainda verifica os termos
posteriores e os limites de contexto.

| Lote | Acertos no top 3, construções → composição | Sugestões indevidas, construções → composição |
| --- | ---: | ---: |
| v5 a v8 | 43/44 → 43/44 | 2/44 → 2/44 |
| v9 | 7/8 → 8/8 | 1/8 → 1/8 |
| v10 | 0/8 → 8/8 | 0/8 → 1/8 |

No v9, a variante recuperou “praia de areia feita de conchas moídas”. No v10,
distinguiu “árvore de tronco feito de madeira” de “árvore esculpida em madeira”.
Sugeriu PRAIA para “praia de areia feita de fragmentos de espuma”, porque
“fragmentos” é genérico e a lista de materiais não inclui espuma.

Os 16 exemplos do v10 foram escritos nesta rodada e usam deliberadamente
os cartões cobertos pela lista. Os números medem os casos escolhidos, sem
estimar a cobertura em outros cartões ou frases reais. A experiência
sugere avaliar também o complemento que vem depois de termos genéricos,
como “fragmentos”.

## Qualificação de componentes naturais

```sh
python experiments/ia-local/avaliar_pedidos.py --lote 11
```

A variante exige o qualificador editorial nos componentes genéricos
cobertos pelo ensaio. PRAIA aceita “fragmentos de coral”, e CONCHA aceita
“carbonato de cálcio”. Uma segunda preposição de composição imediatamente
após o componente ou seu qualificador leva à abstenção. A verificação de
materiais e o limite de contexto continuam sendo aplicados.

| Lote | Acertos no top 3, composição → qualificada | Sugestões indevidas, composição → qualificada |
| --- | ---: | ---: |
| v5 a v9 | 51/52 → 51/52 | 3/52 → 3/52 |
| v10 | 8/8 → 8/8 | 1/8 → 0/8 |
| v11 | 8/8 → 7/8 | 6/8 → 0/8 |

No v10, “fragmentos de espuma” deixa de ser aceito. No v11, a regra também
bloqueia “fragmentos de coral de espuma”, mas perde uma praia descrita com
“fragmentos de quartzo”, que a lista editorial ainda não cobre. As 16
consultas sintéticas do v11 foram escritas nesta rodada para testar essas
construções. A regra continua experimental, com cobertura limitada aos
qualificadores cadastrados e a preposições consecutivas na expressão.

## Validação com um lote independente

Peça a uma pessoa adulta, que não tenha visto as regras nem os lotes
anteriores, para escrever frases fictícias em português. Compartilhe com
ela apenas os quatro temas e a lista de cartões de cada tema em
[`knowledge/vocabulary`](../../knowledge/vocabulary). Os campos `text` e
`id` ajudam a escolher e anotar o cartão esperado. A pessoa pode usar a
seguinte instrução:

> Escreva pedidos e descrições como você diria no dia a dia. Para cada frase,
> registre o tema e qual cartão deveria aparecer. Se o objeto pedido não
> tiver cartão naquele tema, registre um hífen. Varie as formas de pedir,
> a posição do objeto e a linguagem usada para descrevê-lo. Inclua casos
> em que a frase menciona também outro objeto. Use frases inventadas, sem
> nomes de pessoas nem dados pessoais.

Para uma primeira avaliação, sugere-se um lote de 60 frases, com 10 alvos
e 5 objetos ausentes por tema. Registre uma linha por consulta em um TSV
UTF-8, com cabeçalho `tema`, `alvo` e `consulta`, nessa ordem. Use os IDs do
catálogo e forneça um único alvo esperado por consulta. Revise ambiguidades
antes de rodar a busca. O avaliador aceita lotes menores para verificar o
formato, desde que incluam consultas com e sem alvo.

Mantenha o lote fora do repositório e avalie a partir do mesmo commit para
os três métodos. Anote o commit e o SHA-256 que sai no relatório. Rode o
comando antes de ajustar qualquer regra com base nas frases recebidas.

```sh
python experiments/ia-local/avaliar_lote_externo.py /caminho/lote.tsv
```

O relatório compara busca lexical, filtro de materiais e composição
qualificada. Mostra acertos entre os três primeiros resultados, MRR@3 e
quantas consultas fora do catálogo receberam alguma sugestão. A saída
contém métricas agregadas e o identificador do lote. Compare a composição
qualificada com os dois métodos e considere, em conjunto, a redução de
sugestões indevidas e os acertos perdidos. Se o lote for usado para ajustar
a regra, reserve outro lote para a próxima avaliação independente.
