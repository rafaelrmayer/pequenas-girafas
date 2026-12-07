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
