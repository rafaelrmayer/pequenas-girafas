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
