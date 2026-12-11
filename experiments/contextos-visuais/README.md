# Associação com outra ilustração

O Pequenas Girafas pode sugerir imagens diferentes para uma mesma palavra. Este ensaio da V0.5 pergunta em quais situações a sugestão abre uma oportunidade de associar a palavra a uma ilustração sem conclusão individual registrada.

## Como executar

```sh
node experiments/contextos-visuais/avaliar.mjs
```

O ensaio executa o planejador do aplicativo com 13 históricos fictícios. A regra de referência oferece uma ilustração diferente quando há uma conclusão de associação independente registrada com uma imagem conhecida e quando outra imagem ainda está sem conclusão individual. Ela respeita a personalização desligada e a preferência por explorar palavras novas ou fazer outra atividade. Rodadas com várias imagens, registros sem imagem e montagens de letras ficam disponíveis no histórico, com papéis próprios.

As opções esperadas estão declaradas em cada cenário. Por exemplo, em uma rodada com conclusão independente associada à primeira de três imagens, a segunda e a terceira são elegíveis. Para comparar com o planejador, o ensaio só considera sugestões de outra imagem que abrem a atividade de associação. Outros tipos de sugestão podem continuar adequados para os objetivos do aplicativo.

## Resultado

A regra atual coincidiu com o critério em 9 dos 13 cenários. Nos quatro restantes, ela sugeriu outra ilustração depois de uma associação só com apoio, uma rodada com imagens misturadas, uma rodada sem imagem identificada e um histórico com todas as imagens já associadas. Essas sugestões permitem exploração livre. Elas ficam fora do critério mais estreito adotado para este ensaio.

A regra de referência coincidiu nos 13 cenários escolhidos para descrever seu comportamento. Isso verifica sua implementação nos exemplos. Os cenários não medem se a sugestão melhora o reconhecimento de palavras. Para avaliar essa questão, o próximo marco é revisar o critério com um profissional de alfabetização inclusiva e testar novos cenários com imagens fictícias ou licenciadas e contrastes relevantes, como um peixe ilustrado dentro do mar e outro fora desse cenário. Qualquer conclusão sobre aprendizagem exige evidência própria.

O ensaio roda fora do aplicativo e usa somente registros fictícios. Dados de crianças e familiares ficam fora do treinamento.

## Segunda rodada

Seis novos históricos exercitam registros antigos, imagens fora do catálogo, imagens misturadas e competição por espaço entre sugestões. A regra atual coincidiu com o critério em dois. Em outros dois, sugeriu uma imagem quando o histórico só identificava uma ilustração fora do catálogo ou quando a única imagem sem conclusão já estava aberta. Nos últimos dois, revisão por intervalo ou mudança de atividade ocuparam o espaço disponível para sugestões. O critério de referência coincidiu com os seis cenários definidos para esta rodada.

O botão **Outra imagem** responde a uma escolha direta. O teste de navegador confirma que ele continua disponível offline com a personalização desligada e o histórico vazio. A troca mantém a palavra atual e não registra uma conclusão.

A revisão pedagógica deve decidir quando vale dar espaço a uma nova ilustração entre as sugestões e quando manter a prioridade atual de revisão ou variação. Os resultados com históricos fictícios medem o comportamento das regras. O reconhecimento de palavras em outros contextos continua em aberto.

## Terceira rodada: imagem elegível na segunda vaga

A proposta mantém a primeira sugestão e uma eventual revisão na segunda. Se houver uma imagem elegível sem sugestão correspondente, ela pode ocupar a segunda vaga. Com uma vaga configurada ou preferência por revisão, o resultado do planejador é preservado. O critério de elegibilidade continua respeitando a personalização desligada, a preferência por palavras novas e a preferência por outra atividade.

| Casos fictícios | Coincidências atuais | Coincidências com a proposta | Oportunidades omitidas, atual → proposta |
|---|---:|---:|---:|
| 13 originais | 9 | 9 | 0 → 0 |
| 6 adicionais | 2 | 4 | 2 → 0 |
| 6 de prioridade | 3 | 4 | 3 → 2 |
| **25 no total** | **14** | **17** | **5 → 2** |

A proposta fez três trocas. Duas deram a vaga à imagem no lugar de experimentar outra atividade. Uma substituiu a variação sugerida após repetições na mesma sessão. Em todos os casos, a revisão programada permaneceu. As duas oportunidades ainda omitidas correspondem a uma única vaga configurada e à preferência por revisão. As seis sugestões que já ficavam fora do critério continuaram disponíveis.

O resultado descreve quais escolhas recebem destaque. A questão para revisão pedagógica é quando uma nova ilustração merece essa vaga em lugar de variar a atividade. O ensaio usa somente históricos fictícios e roda separado do app.

A [prévia das três trocas](PREVIA.md) mostra os rótulos das sugestões e aponta para as ilustrações reais. Para regenerá-la, execute `node experiments/contextos-visuais/avaliar.mjs --previa`.

## Roteiro para revisão pedagógica

Peça a um profissional de alfabetização inclusiva que escolha o que apareceria na segunda vaga em cada situação fictícia. Em todas, a primeira vaga já oferece a revisão de **polvo** pelo intervalo configurado. Alterne a posição das duas opções ao apresentar os casos e anote o motivo da escolha antes de comparar com o ensaio.

| Situação fictícia | Uma opção | Outra opção |
|---|---|---|
| Houve uma associação de peixe sem apoio na primeira imagem. Há duas figuras diferentes sem conclusão individual. | Explorar a associação de peixe com outra figura. | Experimentar completar uma letra da mesma palavra. |
| Houve três associações de peixe sem apoio na mesma sessão e com a mesma imagem. | Variar a atividade após as repetições. | Continuar associando a mesma palavra com outra figura. |
| A primeira figura de peixe foi associada sem apoio, a segunda com apoio e a terceira ainda não tem conclusão individual. | Explorar a associação de peixe com a terceira figura. | Experimentar completar uma letra da mesma palavra. |

Em cada situação, também se pode responder **depende** ou **nenhuma das duas**. Pergunte qual informação mudaria a decisão e se **Outra imagem** já oferece uma forma fácil de escolher a figura diretamente.

Inclua dois casos de controle. Com apenas uma vaga disponível, confira se manter a revisão é adequado. Com preferência explícita por revisão, peça ao profissional que indique se uma nova imagem deveria entrar na segunda vaga mesmo assim. Registre apenas o cenário fictício, a escolha, a justificativa e um possível ajuste na regra. Use o roteiro para revisar a prioridade das sugestões no app. O efeito sobre o reconhecimento de palavras exige uma avaliação própria.
