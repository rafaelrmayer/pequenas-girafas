# Roadmap

## V0.1 — Fundação experimental (esta entrega)

Implementado: repositório independente; interface responsiva própria; A–Z; construção por letras; tema Fundo do mar com 7 palavras; grafo local; regras explicáveis configuráveis; IndexedDB; exclusão e cópia local; cache offline; adaptador GIRAF mock; ilustrações e 33 áudios pt-BR empacotados, com voz local como alternativa opcional; FastAPI, Docker, testes e documentação.

Limites da V0.1: não há geração real nem chamada a microserviço GIRAF; o mock retorna ilustração empacotada e `no_audio`, com contratos serializados. Voz pt-BR depende de instalação local e deve ser testada no dispositivo. Sem validação pedagógica/conformidade AA declarada. Licença própria a definir antes de distribuição pública. Não foi implantado em produção.

## V0.2 — Aprendizagem adaptativa

Ampliar evidências por habilidade/contexto, temas e revisão pedagógica; relatórios locais, importação validada das histórias disponíveis em cópias locais e avaliação futura da restauração de outros dados; revisar limites e generalização. Não usar tempo ou abandono como capacidade.

## V0.3 — Frases e expressão

Primeira etapa disponível em V0.1.11: oito frases fixas em quatro temas, cartões de palavras e narração local. Sem persistência ou avaliação de expressão livre. Continuações locais por ações/relações e complementos disponíveis em V0.1.12, com 24 combinações preparadas. Registros específicos de conclusões de frases e resumo local disponíveis em V0.1.13, separados das palavras. Relatório de frases disponível em V0.1.14 e sugestões locais explicáveis em V0.1.15. Minha frase permite combinar cartões livremente por toque ou teclado. Ver ideias oferece até três figuras do grafo local relacionadas à última figura escolhida, com inclusão opcional e sem registros de uso. Próximas etapas: executar a [revisão pedagógica de Minha frase e Ver ideias](docs/VALIDACAO-MINHA-FRASE.md), repetir os cenários que precisarem de ajustes e ampliar expressão e criatividade.

## V0.4 — Histórias e criatividade

Primeira etapa disponível em V0.1.16: histórias de até seis páginas com imagens/frases existentes, edição, ordem, desfazer, áudio por página e um rascunho local. Histórias ganhou desenho, colocação de figuras, páginas sem frase e biblioteca local de múltiplas histórias. A impressão em formato de livro permite salvar um PDF pelo navegador. **Usar na história** leva a frase montada em **Minha frase** ao editor como rascunho. A frase integra a página ao adicioná-la e fica no dispositivo após salvar a história.

Verificação de **Usar na história** em 07/12/2026. No Chromium a 320 px, o editor abriu no campo de cenário com o texto preservado, e a página foi adicionada, salva e reaberta. No Android, o mantenedor confirmou que a passagem ao editor ficou clara e que o TalkBack leu os textos de cima para baixo, na ordem da tela.

No teste de um livro com duas páginas, uma com frase livre e outra com frase de exemplo, o Chromium a 320 px permitiu trabalhar offline por teclado, reordenar as páginas, salvar e reabrir a história. A prévia de impressão manteve a capa e as frases na ordem escolhida.

**Ouvir a história inteira** narra as páginas na ordem atual, com pausas e passagem silenciosa pelas páginas ilustradas. Em 07/12/2026, o mantenedor confirmou a reprodução contínua com voz real no Android. Os testes no Chromium cobriram reordenação, páginas ilustradas, modo offline e cancelamento.

## V0.5 — Avaliações de modelos

Knowledge Tracing, embeddings, RAG pedagógico, Random Forest, redes neurais leves e escrita manual somente se justificados, com dados sintéticos/fontes licenciadas. Sem treinamento com crianças/familiares.

## V1.0 — Estável

Validações pedagógica/acessibilidade, segurança, privacidade, direitos de conteúdo e licenças; documentação e publicação gratuita autorizada. Nenhuma etapa posterior é tratada como concluída nesta fundação.

### Avanço experimental 0.1.5

Planejador local por regras, preferências explícitas, revisão por intervalo escolhido e resumo de evidências separados por atividade estão implementados. Isso inicia parte da adaptação prevista para V0.2, sem tratá-la como concluída: validação pedagógica, novos temas, contextos visuais distintos e métodos de estimativa de aprendizagem continuam pendentes. Knowledge Tracing, Random Forest, redes neurais, embeddings e RAG não foram implementados.

### Apresentações 0.1.6

Variações visuais de três palavras e registros por imagem estão disponíveis para exploração. Isso não conclui a validação de reconhecimento em diferentes contextos; são ilustrações estáticas que ainda precisam de revisão pedagógica.
