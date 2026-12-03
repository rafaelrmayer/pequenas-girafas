# Busca experimental por descrição

O experimento usa os quatro temas do catálogo local. Compara buscar apenas
pelo nome da palavra com buscar também nas descrições e nos textos
alternativos das ilustrações. Usa correspondência de termos, com maior peso
para os mais raros no catálogo. A consulta é normalizada sem acentos.

Execute na raiz do repositório com Python 3:

```sh
python experiments/busca-vocabulario/busca.py
python experiments/busca-vocabulario/busca.py "anéis claros no espaço"
```

A primeira chamada avalia nove consultas editoriais. A segunda sugere até
três palavras. Os exemplos foram escolhidos manualmente, alguns a partir das
descrições, e servem para localizar acertos e lacunas no catálogo. O ensaio
roda offline, fora da interface e sem consultar registros de usuários.

A correspondência depende de palavras presentes no catálogo. O ensaio
identificou duas lacunas: “animal com tentáculos” ficou sem resultado e
“astro que ilumina o dia” recuperou céu em vez de sol. Esses casos ajudam
a decidir o que testar com descrições editoriais, sinônimos ou embeddings.
