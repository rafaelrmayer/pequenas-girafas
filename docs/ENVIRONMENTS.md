# Principal e testes

O repositório é único. `main` recebe versões revisadas; `develop` recebe integração de novidades. Fluxo: branch de trabalho → PR para develop → CI e revisão no ambiente de testes → PR develop para main. A primeira fundação tem uma PR direta para main para inicializar o projeto; develop parte do mesmo conteúdo.

## Serviços existentes no Render

| Ambiente | Branch | Serviço | Endereço |
| --- | --- | --- | --- |
| Principal | `main` | `pequenas-girafas-principal` | https://pequenas-girafas-principal.onrender.com/ |
| Testes | `develop` | `pequenas-girafas` | https://pequenas-girafas.onrender.com/ |

O endereço principal é a referência para a distribuição e a [política pública](https://pequenas-girafas-principal.onrender.com/privacy.html). A publicação nas lojas depende da homologação final. O ambiente de testes não deve receber dados reais de crianças.

O arquivo `render.yaml` é uma proposta histórica de Blueprint com nomes diferentes dos serviços existentes; não deve ser aplicado sobre a infraestrutura atual sem revisão explícita. Esta atualização não renomeia nem recria serviços.

URLs/origens distintas isolam IndexedDB e Service Worker; nunca colocar os dois ambientes só em caminhos da mesma origem. Sem transferência, migração ou sincronização automática do progresso. Portas diferentes também são origens diferentes em desenvolvimento.

Não renomear URL/origem sem avisar: os registros continuam no navegador vinculados à origem anterior. Apagar registros ou baixar cópias é decisão local do responsável. Publicar nova versão não apaga os registros do outro ambiente.

O cache offline precisa de versão nova quando os arquivos mudarem. APP_ENV é validado (`local`, `principal`, `testes`) no início. É metadado público, não segredo; não há chaves de provedores.
