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

## Consultas novas

```sh
python experiments/busca-vocabulario/avaliar.py
```

O script avalia 12 consultas com uma palavra esperada e quatro cujo assunto
principal está fora do catálogo, mesmo quando mencionam elementos presentes
nele. As consultas foram escritas após a versão das descrições complementares
e não foram usadas para ajustar o algoritmo nem o vocabulário. As respostas
esperadas representam a intenção editorial de cada pergunta.

As descrições complementares passaram de 6 para 9 acertos na primeira
posição e de 9 para 12 entre as três primeiras, entre as 12 consultas com
alvo. Nas consultas fora do catálogo, as duas versões retornaram pelo menos
uma sugestão em três dos quatro casos. Esses casos ajudam a testar quando a
busca deveria indicar que não encontrou uma palavra correspondente.

### Cobertura ponderada

A avaliação também compara a fração de termos encontrados com uma fração
ponderada pela raridade de cada termo no catálogo. Termos ausentes do
catálogo têm o mesmo peso de termos presentes em uma única entrada e
continuam no denominador. Essa escolha evita aumentar a cobertura apenas
por ignorar palavras desconhecidas.

Na amostra de consultas novas, as duas estratégias tiveram as mesmas métricas
nos limites de um terço, 50% e 75%. Em 50%, ambas preservaram 4 de 12 alvos
entre os três primeiros e evitaram sugestões nos quatro casos fora do
catálogo. A busca padrão continua sem corte de cobertura.

### Variações de digitação

```sh
python experiments/busca-vocabulario/avaliar_digitacao.py
```

O ensaio só propõe correção para termos desconhecidos de cinco ou mais letras
com uma única correspondência a uma edição no catálogo. Considera inserção,
remoção, substituição e troca de duas letras vizinhas. Consultas com mais de
uma correção possível conservam o termo original.

Nos seis exemplos construídos com erros, o alvo passou de dois para seis
acertos na primeira posição. Nas consultas anteriores fora do catálogo, a
correção aumentou as respostas indevidas de três para quatro em quatro
casos. O ensaio fica separado e a busca padrão não ativa a correção.
