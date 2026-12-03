# Experimento local de Random Forest

Compara a primeira ação sugerida pela Random Forest com a primeira ação
escolhida pelo planejador atual em cenários sintéticos. A comparação inclui uma
referência que sempre escolhe a ação mais frequente no treino.

Execute a partir da raiz do repositório com Python 3.11 ou superior e Node.js.

```sh
python -m pip install -r experiments/random-forest/requirements.txt
python experiments/random-forest/compare.py
```

As situações variam a atividade, as conclusões com ou sem apoio, o uso de pista,
a disponibilidade de outra imagem e a existência de uma revisita. Em cada rodada de avaliação, todos os cenários de um mesmo par de contagens
ficam reservados para teste e os demais entram no treino. A floresta usa a
semente 42.

O relatório compara a floresta pura com uma versão que usa uma regra de
continuidade. Se a atividade atual não tem conclusões e não há revisita
pendente, a regra mantém a atividade atual como sugestão. O resultado desses
casos também aparece separadamente. A regra foi escolhida após a observação
do primeiro ensaio. Sua concordância é descritiva nesta mesma grade sintética.

O resultado mede concordância com as regras em casos sintéticos. Para avaliar
utilidade pedagógica, seria necessária uma referência independente, com
cenários revisados por educadores. Preferências, ações além da primeira e
outros temas ficam fora deste ensaio. A execução usa dados criados no próprio
script, sem acesso a históricos do aplicativo, e não salva nem carrega modelos
no frontend ou na API.

O [roteiro de revisão pedagógica](revisao-pedagogica.md) usa situações
fictícias inspiradas nas divergências e inclui casos de comparação. As saídas
do modelo e das regras ficam no relatório técnico, para consulta depois da
revisão.

## Preferências explícitas

O relatório também compara as predições fora do treino com a primeira ação
que as regras escolheriam para o mesmo cenário após mudar uma preferência.
As variantes com preferências ficam fora do treino. A previsão da floresta é
a mesma em cada par, porque a versão atual não recebe preferências como
entrada. Além da concordância geral, o relatório mostra os casos em que a
preferência realmente mudou o tipo de ação nas regras. Este ensaio compara
tipos de ação, sem avaliar mudanças somente de palavra ou de atividade
dentro do mesmo tipo.

## Seleção híbrida

Nos casos sem preferências explícitas, a floresta pode mudar a primeira ação
somente se a ação prevista estiver entre as opções do planejador. Se a
previsão estiver fora da lista ou se não houver conclusão nem revisita
pendente, o ensaio conserva a primeira ação do planejador. Com preferência
explícita, conserva a primeira ação das regras para aquela preferência.

Essa seção conta previsões rejeitadas e reordenações. A preservação de
preferências decorre da própria regra de seleção. O resultado não mede
aprendizagem e não altera o planejador nem a interface do app.
