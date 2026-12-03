# Alfândega Kepler-9 — Edição Balcão

Este repositório contém o jogo independente de fiscalização por documentos. O jogador compara papéis e declarações, carimba o passaporte e devolve os documentos para registrar o veredito. O jogo roda no navegador com TypeScript e Vite, sem servidor de aplicação ou banco de dados.

- `src/cases.ts` define viajantes, documentos, regras e filas da campanha e do modo infinito.
- `src/game.ts` concentra a avaliação dos vereditos, o caixa, a confiança e a persistência do turno.
- `src/main.ts`, `src/view.ts` e `src/style.css` cuidam da interação e da apresentação.
- `public/arte/` contém as artes que o jogo usa. Mantenha os caminhos compatíveis com o build web e o HTML offline.

Execute `npm ci` para instalar as dependências, `npm run dev` para abrir o jogo na porta 5174 e `npm test` para conferir as regras. Execute `npm run offline` para verificar a compilação e gerar `dist/jogar.html` com as artes incorporadas.
