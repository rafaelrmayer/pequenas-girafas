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

A primeira chamada compara 13 consultas editoriais em três modos. A segunda
sugere até três palavras e inclui as descrições complementares. Os exemplos foram escolhidos manualmente, alguns a partir das
descrições, e servem para localizar acertos e lacunas no catálogo. O ensaio
roda offline, fora da interface e sem consultar registros de usuários.

As descrições complementares ficam em `descricoes.json` e cobrem seis
palavras nesta amostra. “Animal com tentáculos” passou a encontrar polvo.
“Astro que ilumina o dia” ainda retorna céu antes de sol. A consulta
“bicicleta elétrica” verifica a ausência de resultado para uma palavra
fora do catálogo.

Nas 13 consultas, os nomes sozinhos acertaram 3 resultados esperados, e
nomes com as descrições originais, 9. Com as descrições complementares,
foram 12 na primeira posição e 13 entre as três primeiras, contando o caso
sem resultado como acerto quando a lista fica vazia. Este ensaio inclui
casos usados para orientar as descrições e serve para verificar cobertura.
Uma comparação com embeddings exigiria consultas avaliadas separadamente.
