# Matriz de homologação do Pequenas Girafas

**Registro:** 10 de dezembro de 2026  
**Versão candidata:** 0.1.16 · `develop` · [`98d7756`](https://github.com/rafaelrmayer/pequenas-girafas/commit/98d775663a39903213e4c4cdfeb68cce48efb3dd)  
**Ambiente:** [site de testes](https://pequenas-girafas.onrender.com/) · candidato ativo no Render  
**CI do candidato:** [execução 48610408075](https://github.com/rafaelrmayer/pequenas-girafas/actions/runs/48610408075) concluída com sucesso.

Critérios AC-01 a AC-12 da especificação técnica de IA, versão 1.0. **Verificado** indica evidência suficiente para o comportamento descrito. **Parcial** indica evidência disponível e uma verificação ou alteração em aberto. O resultado manual do Android foi informado pelo mantenedor e corresponde ao fluxo do PR #93. A CI do candidato atual cobre regressão em Chromium e Firefox.

| Critério | Resultado | Evidência | Falta para o aceite |
| --- | --- | --- | --- |
| AC-01 · Uso offline | Parcial | CI cobre cache aquecido, palavras, frases, histórias e recarga. Fluxo PEIXE → frase → história salva passou em Android físico em modo avião. [PR #93](https://github.com/rafaelrmayer/pequenas-girafas/pull/93) | Em navegador, simular uma primeira instalação com cache essencial incompleto e conferir o aviso e a recuperação. |
| AC-02 · Controle da personalização | Verificado | A CI cobre desligar sugestões e manter temas, atividades, figuras e apoios disponíveis manualmente. | — |
| AC-03 · Gradação do apoio | Verificado | Sessões distintas, dias locais e reinício do critério após uso de apoio. Ignorar mantém a rodada. Aceitar mantém palavra e imagem e muda o modo de apoio. [PR #89](https://github.com/rafaelrmayer/pequenas-girafas/pull/89) · [PR #91](https://github.com/rafaelrmayer/pequenas-girafas/pull/91) | — |
| AC-04 · Evidência por atividade | Verificado | Associação, lacuna e montagem têm registros distintos. Revisita usa a data válida da atividade correspondente. | — |
| AC-05 · Contexto visual | Verificado | A CI cobre trocas antes, durante e depois da rodada e registra contexto misto. PEIXE inicia o contraste editorial, e CARANGUEJO tem histórico próprio. [PR #92](https://github.com/rafaelrmayer/pequenas-girafas/pull/92) | — |
| AC-06 · Frases e autoria | Parcial | O histórico distingue conclusão guiada de composição livre. O percurso até a história exige confirmação de página e salvamento. Há teste unitário de sugestões de cena. [PR #48](https://github.com/rafaelrmayer/pequenas-girafas/issues/48) · [PR #93](https://github.com/rafaelrmayer/pequenas-girafas/pull/93) | Reexecutar no candidato o cenário de aceitar uma ideia de próxima cena com desenho já presente. Conferir que a ideia preserva a arte e não cria página. |
| AC-07 · Gravação e exclusão entre abas | Parcial | Testes cobrem duplicação, recarga, rejeição de gravação de geração antiga e invalidação imediata da prévia em outra aba offline. [PR #90](https://github.com/rafaelrmayer/pequenas-girafas/pull/90) · [PR #95](https://github.com/rafaelrmayer/pequenas-girafas/pull/95) | Verificar se histórico, preferências e biblioteca da outra aba refletem a exclusão sem recarregar. O teste do PR #95 cobre a prévia do relatório. |
| AC-08 · Legado e importação | Verificado | Testes de migração e importação cobrem registros sem data, rascunho legado, prévia inválida e preservação da biblioteca e dos registros da origem de destino. | — |
| AC-09 · Privacidade e rede | Parcial | Cenário de título fictício cobre rede e Cache Storage. O site restringe conexões à própria origem. O workspace Render é Hobby, com retenção documentada de 7 dias e sem destino externo configurado. [PR #100](https://github.com/rafaelrmayer/pequenas-girafas/pull/100) · [Retenção](https://render.com/docs/logging) · [Encaminhamento](https://render.com/docs/log-streams) | Ampliar a observação de rede a composição livre, desenho, preferências e caminhos de erro. O teste do PR #100 verifica um título sintético no percurso de história. |
| AC-10 · Acessibilidade | Parcial | CI cobre teclado, toque emulado, telas estreitas e foco/descrição na passagem da frase para a história. [PR #98](https://github.com/rafaelrmayer/pequenas-girafas/pull/98) · [PR #99](https://github.com/rafaelrmayer/pequenas-girafas/pull/99) O mantenedor confirmou que o percurso com TalkBack no Android funcionou. | Verificar o percurso com texto a 200%, foco visível e alvos de toque no fluxo principal. |
| AC-11 · Falhas e recuperação | Parcial | Testes cobrem IndexedDB indisponível, transação abortada, áudio indisponível e rejeição simulada de catálogo incompatível. [PR #90](https://github.com/rafaelrmayer/pequenas-girafas/pull/90) · [PR #97](https://github.com/rafaelrmayer/pequenas-girafas/pull/97) | Reproduzir quota esgotada e atualização incompatível em navegador, verificando que a última versão offline válida ainda abre. |
| AC-12 · Relatório, exclusão e cópias | Verificado | A prévia é retirada e a impressão bloqueada após exclusão. Backup v7 omite metadados internos de gravação. A importação apresenta prévia e inclui apenas livros selecionados. [PR #94](https://github.com/rafaelrmayer/pequenas-girafas/pull/94) · [PR #95](https://github.com/rafaelrmayer/pequenas-girafas/pull/95) | — |

## Desempenho

No benchmark do [PR #96](https://github.com/rafaelrmayer/pequenas-girafas/pull/96), três execuções em Node.js com 200 registros fictícios de palavras e 200 de frases ficaram abaixo do p95 de 0,65 ms e 0,36 ms, respectivamente. As medições isolam o cálculo. 

Em 11 de dezembro, o mantenedor informou **p95 de 97 ms** para a medição de latência no Chrome do Android, dentro da meta de até 100 ms. Modelo do aparelho, versão do Chrome e detalhes do cenário ainda não foram informados.

## Decisão de publicação

**Homologação em andamento.** A publicação estável em `main` depende do fechamento dos critérios parciais. O plano Hobby e a ausência de um destino padrão de logs foram confirmados em capturas do painel enviadas pelo mantenedor em 10 de dezembro de 2026.
