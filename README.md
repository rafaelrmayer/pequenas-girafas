# Pequenas Girafas

**Alfabetização acessível, no ritmo de cada criança.**

Pequenas Girafas é uma plataforma web gratuita e independente para explorar letras, palavras, frases e histórias em português do Brasil. A criança pode começar por uma imagem, montar uma palavra, experimentar uma frase e usar o que criou para contar uma história. Pode escolher o tema, pedir ajuda, repetir ou parar quando quiser.

**[Experimentar o Pequenas Girafas](https://pequenas-girafas-principal.onrender.com/)** · Versão principal, pública e gratuita (branch `main`). Para testes, use o [ambiente experimental](https://pequenas-girafas.onrender.com/) com dados fictícios.

**Para começar:** em Fundo do mar, escolha **PEIXE**, toque em **Ouvir a palavra** e monte a palavra com as letras da tela.

## O que dá para fazer

| Área | Atividades |
| --- | --- |
| **Letras e palavras** | Montar palavras com letras móveis, completar uma letra faltante e associar uma imagem à palavra. Explorar Fundo do mar, Astronomia, Natureza e Frutas. |
| **Frases** | Montar frases guiadas com cartões, consultar uma pista, experimentar continuações e compor uma frase própria. |
| **Histórias** | Escolher personagens e cenários, desenhar, montar páginas e guardar livros no dispositivo. Uma frase pode ir para a prévia da história e entrar na página quando a criança confirmar. |
| **Responsáveis** | Ajustar preferências, consultar registros de atividades, gerar um relatório local, baixar uma cópia ou apagar os dados do navegador. |

Para continuar, abra **Frases**, monte **“O PEIXE NADA”** e escolha **Usar frase na história**. No editor, escolha um cenário e toque em **Adicionar página**. Você pode salvar o livro e reabri-lo depois.

## Como a adaptação funciona

Um motor de regras no navegador usa as conclusões registradas neste dispositivo para sugerir apoios, revisitas e outras formas de explorar. Por exemplo, pode oferecer a opção de montar a mesma palavra sem modelo depois de conclusões sem apoio em dias diferentes, respeitando o mínimo de sessões configurado. Também pode sugerir outra ilustração de **PEIXE** durante a associação ou oferecer **CARANGUEJO** como palavra relacionada.

Cada sugestão explica seu motivo. A criança decide se quer aceitá-la, e o responsável pode desligar a personalização. Os registros descrevem atividades realizadas. A adaptação fica no navegador, sem chamadas a modelos remotos.

## Pesquisa experimental em IA

Na branch `develop`, o projeto também tem um [laboratório de IA local](https://github.com/rafaelrmayer/pequenas-girafas/tree/develop/experiments/ia-local) que avalia quatro técnicas:

- **Embeddings** para buscar vocabulário por similaridade.
- **RAG editorial** para recuperar referências e propor cartões com fonte para revisão.
- **Knowledge Tracing** para testar estimativas por habilidade a partir de respostas sintéticas.
- **Rede neural leve** para ordenar sugestões previamente elegíveis.

Os experimentos usam exemplos editoriais e dados sintéticos, sem ler o histórico de crianças. A demonstração pública continua usando regras locais para suas sugestões.

## Acessibilidade, privacidade e uso offline

- **Controles e apoios.** As atividades principais podem ser feitas por toque, clique ou teclado, sem arraste obrigatório ou exigência de fala. Há modelos opcionais, pistas, áudios do catálogo em português, controle de volume e preferências visuais.
- **Dados no dispositivo.** Histórico, preferências e histórias salvas ficam no perfil do navegador. O uso dispensa conta e cadastro. O app serve o catálogo público e mantém os registros de aprendizagem no dispositivo.
- **Uso sem conexão.** Abra a demonstração com internet e aguarde o aviso de disponibilidade offline. Depois, as atividades, o catálogo e os áudios empacotados podem ser usados sem conexão nesse navegador.

A avaliação de acessibilidade e os critérios pedagógicos fazem parte da homologação. [Acessibilidade](./ACCESSIBILITY.md) · [Política de Privacidade](https://pequenas-girafas-principal.onrender.com/privacy.html) · [Privacidade técnica](./PRIVACY.md) · [ROPA e riscos](./docs/LGPD-ROPA.md) · [Matriz de homologação](./docs/HOMOLOGACAO-MVP.md)

## Executar e testar

A versão principal acompanha a branch [`main`](https://github.com/rafaelrmayer/pequenas-girafas/tree/main). O ambiente de testes acompanha a branch [`develop`](https://github.com/rafaelrmayer/pequenas-girafas/tree/develop). Para executar localmente a versão principal, use Python 3.12 ou superior. Consulte [os ambientes](./docs/ENVIRONMENTS.md) para entender a separação dos dados.

```bash
git clone --branch main https://github.com/rafaelrmayer/pequenas-girafas.git
cd pequenas-girafas
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

No PowerShell, ative o ambiente com `.venv\Scripts\Activate.ps1`. Abra [localhost:8000](http://127.0.0.1:8000). Com Docker, use `docker compose up --build`.

A aplicação web usa JavaScript, IndexedDB e Service Worker. O FastAPI serve a interface, a mídia, o catálogo e as regras públicas. Para testes, instale `requirements-dev.txt` e rode `python -m pytest -q`. Com Node.js 24, rode `npm ci` e `npm test`. A [CI](https://github.com/rafaelrmayer/pequenas-girafas/actions) também executa os percursos no Chromium e no Firefox.

[Arquitetura](./ARCHITECTURE.md) · [Motor adaptativo](./AI_DESIGN.md) · [Licença PolyForm Noncommercial 1.0.0](./LICENSE)

Desenvolvido por **Rafael Ricardo Mayer**.
