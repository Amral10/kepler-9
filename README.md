# Alfândega Kepler-9 — Edição Balcão

Você é o fiscal de uma estação espacial. Examine os documentos apresentados, converse com os viajantes e decida quem pode embarcar.

A Edição Balcão é um projeto independente de Alfândega Kepler-9. Ela roda no navegador com os arquivos deste repositório, sem SQL ou servidor de aplicação. Para trabalhar no jogo no Codex, abra a pasta `kepler-9-balcao` como a raiz do projeto.

## Jogar

Se você baixou o pacote do jogo, extraia-o e abra `jogar/jogar.html` no navegador. O arquivo já inclui o jogo, o estilo e as artes e pode ser movido sozinho.

Para desenvolver, use Node.js 20.19 ou posterior.

```sh
npm ci
npm run dev
```

O Vite abre o jogo em `http://127.0.0.1:5175`. Use `npm test` para verificar as regras e `npm run build` para gerar a versão web em `dist/`. `npm run offline` também gera `dist/jogar.html`, que abre diretamente no navegador sem servidor.

## Catálogo interno de artes

Com o servidor de desenvolvimento em execução, abra `http://127.0.0.1:5175/catalogo-artes.html`. A tela mostra as artes do jogo e usa o gerador do Modo Infinito para sortear viajantes sem abrir um turno. O catálogo fica fora dos menus e das versões web e offline distribuídas.

O link **Variáveis do dia** abre o catálogo dos boletins do Modo Infinito, com regras, chances de sorteio e uma prévia.

## Como funciona

- Abra papéis na bandeja, arraste-os entre os espaços ou recolha-os pela seta. No celular e no teclado, use os botões da bandeja e de recolhimento.
- Compare campos em dois documentos, o destino com a declaração do viajante, o retrato com seu rosto ou a validade com a data do regulamento.
- Peça outros papéis quando a documentação estiver incompleta. Se o viajante tiver o que falta, o documento aparece na bandeja.
- Selecione um carimbo, aplique no passaporte e devolva os papéis. Recusas exigem um motivo. O rádio e o relatório mostram as consequências do veredito para o viajante e para o posto.
- O caixa paga as taxas do posto, indenizações, multas e a fila pendente. A confiança da diretoria cai com decisões incorretas. Caixa negativo ou confiança zerada suspendem a licença.

A campanha tem três turnos de 6, 8 e 10 minutos. Para avançar, acerte pelo menos dois terços dos casos e mantenha a licença. No modo infinito, você pode atender quantos viajantes conseguir em três minutos por dia. Caixa e confiança passam ao próximo turno da mesma sequência, com recuperação de um ponto de confiança até o máximo de cinco.

O navegador guarda a campanha, as anotações e um turno ativo. Iniciar outro turno substitui o turno ativo após confirmação. O cronômetro segue ao voltar para o menu ou fechar a página. Em navegadores que bloqueiam armazenamento em arquivos locais, use a versão servida pelo Vite para gravar o progresso.

## Código

- `src/cases.ts` reúne personagens, papéis, regras e geração de filas.
- `src/game.ts` avalia decisões, aplica custos, acompanha a licença e salva o turno.
- `src/view.ts`, `src/main.ts` e `src/style.css` implementam a interface e as interações.
