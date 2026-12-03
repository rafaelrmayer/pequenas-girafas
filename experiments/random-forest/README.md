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
a disponibilidade de outra imagem e a existência de uma revisita. Históricos
com o mesmo par de contagens ficam juntos no treino ou no teste. A divisão e o
treinamento usam a semente 42.

O resultado mede concordância com as regras em casos sintéticos. Para avaliar
utilidade pedagógica, seria necessária uma referência independente, com
cenários revisados por educadores. Preferências, ações além da primeira e
outros temas ficam fora deste ensaio. A execução usa dados criados no próprio
script, sem acesso a históricos do aplicativo, e não salva nem carrega modelos
no frontend ou na API.
