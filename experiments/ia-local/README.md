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
