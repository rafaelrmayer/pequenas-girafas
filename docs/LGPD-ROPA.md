# Registro de operações de tratamento e avaliação simplificada de riscos — Pequenas Girafas

**Revisão:** 21/12/2026 — proposta para conferência técnica e jurídica antes da distribuição em lojas.

**Controlador/responsável:** Rafael Ricardo Mayer (desenvolvedor independente).
**Canal de privacidade:** rafael10mayer@gmail.com.
**Escopo:** versão web/PWA do ambiente principal; não engloba os experimentos da branch develop, nem outros aplicativos do ecossistema.

O produto é gratuito, educativo, sem conta, anúncios, rede social, compras, chat externo ou banco remoto de progresso. O melhor interesse da criança orienta as decisões. O Enunciado CD/ANPD nº 1/2023 esclarece que as bases dos arts. 7º e 11 da LGPD podem ser usadas para crianças/adolescentes quando prevalecer o melhor interesse. As bases abaixo são hipóteses a confirmar pelo controlador e assessoria, não autorizações genéricas para dados sensíveis. A eventual dispensa de encarregado e adoção do registro simplificado dependem do efetivo enquadramento na Resolução CD/ANPD nº 2/2022, inclusive avaliação de alto risco de acordo com seu art. 4º; manter canal ativo em qualquer caso.

## 1. Operações

| Operação | Dados e titulares | Finalidade e hipótese de base legal a validar | Destino, duração e controle |
|---|---|---|---|
| Aprendizagem local | Crianças e outros usuários do perfil: IDs de palavras, frases, sessão/rodada, dia local, atividade, apoio, conclusão, solicitação de áudio, apresentação | Viabilizar funções educativas solicitadas e acompanhamento local; art. 7º, V, quando houver vínculo válido; art. 14, melhor interesse. Se houver dado sensível identificável, avaliar hipótese do art. 11 separadamente. | IndexedDB; até 200 eventos de palavras e 200 de frases, sem expiração por dia; exclusão confirmada e substituição dos mais antigos. Sem transmissão ao desenvolvedor. |
| Personalização | Registros locais e preferências explícitas de responsáveis (tema, apoio, intervalo, objetivo); histórico de ilustração | Organizar sugestões pedagógicas opcionais e explicar motivos, sem nota/diagnóstico; art. 7º, V, quando aplicável, e melhor interesse; validar proporcionalidade e base pertinente para qualquer tratamento facultativo. | Dispositivo; regras locais; ativa por padrão por escolha do responsável pelo produto em 21/12/2026; desativável na área protegida. Não usar para decisões de acesso, pesquisa ou publicidade. |
| Histórias | Crianças e responsáveis: título opcional, frases de cartões ou importadas, desenhos, IDs de figuras, páginas e capa | Criar, salvar, ler e reabrir livros; art. 7º, V, quando aplicável; melhor interesse; evitar conteúdo sensível e avaliar art. 11 se presente. | Biblioteca no IndexedDB até apagar; edição/desfazer em memória; sem transmissão ao desenvolvedor. Outros usuários do mesmo perfil podem acessá-la. |
| Backup, relatórios e impressão | Crianças e responsáveis: registros locais/prefs/livros na cópia completa; livro isolado na cópia individual; relatório descritivo sem ID de sessão | Permitir consulta, acesso, portabilidade quando aplicável e transferência voluntária; arts. 7º, II/V, e 18, conforme natureza da operação. | Processamento local; saída JSON sem senha, PDF ou impressão no destino escolhido; destinatário escolhido pelo responsável pode processar o arquivo. Cópias externas não são apagadas pelo app. Importação lê apenas livros, mediante prévia e confirmação. |
| Hospedagem e entrega de mídia | Usuários do app: IP, caminho/horário da requisição e metadados técnicos de rede | Entregar o catálogo, atualizar app e proteger infraestrutura; avaliar necessidade e base dos arts. 7º, V/IX e art. 14; sem dados de aprendizagem nas requisições. | Render; Uvicorn em Docker com access log desativado; logs de infraestrutura, região e eventual transferência internacional sujeitos a verificação contratual. Cache somente de recursos genéricos. |
| Fala | Textos genéricos do catálogo ou frases montadas/importadas; não há gravação da criança | Disponibilizar leitura para acessibilidade, funcionalidade local solicitada; art. 7º, V quando aplicável. | MP3 previamente gerados; fallback de voz indicada como local pelo navegador/SO. Não há requisição direta a TTS externo no uso. Geração editorial de MP3 pode usar Microsoft Edge TTS apenas com textos genéricos do catálogo, fora do uso infantil. |
| Suporte e privacidade | Responsáveis/titulares: e-mail, teor da mensagem, metadados de envio | Atender solicitações e direitos, solucionar problemas e cumprir obrigações; arts. 7º, II/IX e 18, segundo o caso; solicitar minimização e não coletar cópias de dados de crianças sem necessidade. | Provedor de e-mail (Gmail), possível processamento internacional; manter pelo tempo necessário ao atendimento e à obrigação/defesa aplicável; eliminar quando cabível. |

## 2. Segurança e risco residual

- **Acesso indevido no perfil compartilhado:** histórico e biblioteca não têm criptografia/autenticação próprias. Trava parental aritmética reduz ações acidentais, não prova idade ou identidade. Recomendar perfil de navegador separado e bloqueio do dispositivo.
- **Cópias externas:** JSON legível, impressão/PDF e nomes de títulos podem identificar alguém. Incluir aviso, confirmação para importação/exclusão, trava para exportação/relatório e impressão de livro. Importar apenas livros, com limites de 10 MiB e 200 por arquivo. Não enviar backups ao suporte.
- **Sugestões pedagógicas:** manter opção explícita de desligar; não usar performance para pontuação/diagnóstico. Registros descritivos têm limite de quantidade, não prazo de dias. Revisar necessidade do padrão ativo com assessoria à luz de privacidade por padrão (ECA Digital).
- **Voz e metadados:** ausência de SDK remoto no fluxo de aprendizagem; a sinalização da voz local depende do navegador/SO. Conferir contrato, região, registros e transferências de Render e e-mail (art. 33 e Resolução CD/ANPD 19/2024), sem afirmar retenção zero do provedor.
- **Integridade e revisão:** HTTPS em produção, CSP de origem própria, negação de câmera/microfone/localização, cache de recursos genéricos; evitar scripts externos. Verificar CI, dependências, testes de offline, restauração/importação e exclusão. Não usar dados reais de crianças nos testes.
- **Direitos:** política acessível sem desbloqueio; canal de atendimento; confirmar solicitação com o mínimo necessário, responder com clareza, encaminhar instruções locais de acesso/correção/exclusão; não solicitar histórico integral por padrão.
- **Proteção infantil (ECA Digital):** sem conteúdo externo impróprio, interação com desconhecidos, anúncios, compras ou mecanismos de recompensa compulsiva. Hipótese inicial de baixo risco para aferição de idade, a confirmar com assessoria seguindo o Guia de Mecanismos de Aferição de Idade da ANPD publicado em 09/12/2026; o desafio parental não é aferição etária. O cronograma regulatório indica período de adaptação até 17/03/2027, não uma dispensa geral das demais obrigações. Não coletar idade, documentos ou biometria sem necessidade demonstrada. Avaliar e documentar riscos em cada versão.

## 3. Resposta a incidentes

1. Receber suspeitas pelo canal de privacidade; registrar data, natureza e sistemas afetados, sem divulgar dados em issues públicas.
2. Conter (proteger conta de e-mail, revogar credenciais, suspender publicação comprometida, preservar evidências necessárias). Considerar também vulnerabilidades no código, atualizações maliciosas, armazenamento local, exportações e terceiros, não só hospedagem.
3. Avaliar se houve dados pessoais afetados, categorias (inclusive crianças), titulares, volume, consequências e medidas possíveis.
4. Quando houver risco ou dano relevante, comunicar ANPD e titulares segundo a Resolução CD/ANPD nº 15/2024. Referência operacional conservadora: 3 dias úteis contados do conhecimento do incidente quando aplicável, observar regras próprias e eventual prazo diferenciado de pequeno porte. Complementar informação quando necessário.
5. Registrar incidentes (inclusive não comunicados) pelo prazo regulamentar aplicável, acompanhar correções e revisar medidas; manter contato para titulares.

## 4. Pendências para a publicação

- [ ] Testar versão instalada no Windows e Android, incluindo fluxo de responsáveis, impressão/exportação, exclusão, privacidade sem trava e offline.
- [ ] Verificar no Render e no provedor de e-mail os metadados, retenção, região e mecanismos contratuais de transferência; definir rotina de atendimento e eliminação de e-mails.
- [ ] Confirmar hipóteses legais e enquadramento de pequeno porte, possibilidade de dispensa de encarregado e necessidade de eventual relatório de impacto com assessoria; validar padrão ativo das sugestões e classificação de risco para aferição etária.
- [ ] Preencher declarações da Microsoft Store conforme a versão instalada, incluindo tratamento local e metadados de hospedagem; informar política pública (https://pequenas-girafas-principal.onrender.com/privacy.html). Não declarar ausência absoluta de tratamento de dados pessoais.

## Referências oficiais

- [LGPD — Lei 13.709/2018](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [Enunciado CD/ANPD nº 1/2023 — dados de crianças e adolescentes](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-divulga-enunciado-sobre-o-tratamento-de-dados-pessoais-de-criancas-e-adolescentes)
- [Resolução CD/ANPD nº 2/2022](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022)
- [ANPD — Comunicação de Incidente de Segurança](https://www.gov.br/anpd/pt-br/anpd/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis)
- [ECA Digital — Lei 15.211/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm)
- [Guia ANPD — Mecanismos de aferição de idade](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-mecanismos-de-afericao-de-idade.pdf)
- [Cronograma ANPD de adequação à aferição de idade](https://www.gov.br/anpd/pt-br/assuntos/eca-digital)
