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
