type Trip = readonly [title: string, destination: string, dialogue: string, transit?: true | false, cargo?: 'Ferramentas' | 'Instrumentos' | 'Amostras minerais' | 'Sementes' | 'Peças de reposição'];

export const accessoryStories = {
  mala: ['Mala', [
    ['Mudança para o alojamento', 'Porto Íon', 'Ganhei uma vaga no alojamento de Porto Íon. Todas as minhas roupas couberam nesta mala.'],
    ['Férias nas estufas', 'Jardins de Vega', 'Reservei três noites nos Jardins de Vega. Levo uma muda de roupa para cada dia.'],
    ['Conexão cancelada', 'Relé Prisma', 'Perdi a conexão no Relé Prisma. Vou reembarcar esta noite com a mesma mala de mão.', true],
  ]],
  amostra: ['Maleta de amostras', [
    ['Calibração do espectrômetro', 'Forjas de Hélix', 'A maleta tem amostras minerais de referência para calibrar o espectrômetro das Forjas de Hélix.', false, 'Amostras minerais'],
    ['Banco de sementes', 'Jardins de Vega', 'Vou entregar os frascos de sementes do banco da colônia nos Jardins de Vega.', false, 'Sementes'],
    ['Escala das geodas', 'Porto Íon', 'Faço escala em Porto Íon. As geodas declaradas seguem nesta maleta para o laboratório.', true, 'Amostras minerais'],
  ]],
  bolsa: ['Bolsa de ombro', [
    ['Oficina de cartas', 'Arquivo de Halley', 'Vou aprender a restaurar envelopes no Arquivo de Halley. Na bolsa só estão meus cadernos.'],
    ['Piquenique de aniversário', 'Jardins de Vega', 'Vou ao aniversário da minha afilhada nos Jardins de Vega. A bolsa tem meu lanche e o cartão dela.'],
    ['Leitura na conexão', 'Cúpula Boreal', 'Faço escala na Cúpula Boreal. Guardei o romance e meus papéis na bolsa para ler enquanto espero.', true],
  ]],
  mapa: ['Mapa dobrável', [
    ['Trilha dos espelhos', 'Jardins de Vega', 'Dobrei o mapa na página das estufas espelhadas. Quero percorrer a trilha inteira nos Jardins de Vega.'],
    ['Comparação de mapas', 'Arquivo de Halley', 'Vou comparar meu mapa de bolso com o original guardado no Arquivo de Halley.'],
    ['Plataforma de conexão', 'Porto Íon', 'A planta de Porto Íon indica uma passarela para minha próxima plataforma. Vim só fazer a conexão.', true],
  ]],
  carga: ['Caixa de carga', [
    ['Reforma do palco', 'Cúpula Boreal', 'Vou trocar os suportes do palco na Cúpula Boreal. A caixa leva as peças de reposição declaradas.', false, 'Peças de reposição'],
    ['Caixa de sementes em trânsito', 'Relé Prisma', 'Faço escala no Relé Prisma. A caixa de sementes fica comigo até o próximo embarque.', true, 'Sementes'],
    ['Retorno da oficina móvel', 'Porto Íon', 'A oficina móvel voltou para Porto Íon. Estou trazendo de volta a caixa de ferramentas da equipe.', false, 'Ferramentas'],
  ]],
  capacete: ['Capacete espacial', [
    ['Treino de vedação', 'Forjas de Hélix', 'Vim ao simulador das Forjas de Hélix praticar a vedação com meu próprio capacete.'],
    ['Passeio no visor panorâmico', 'Cúpula Boreal', 'Reservei um passeio no mirante externo da Cúpula Boreal. Disseram para trazer meu capacete.'],
    ['Troca de nave de resgate', 'Porto Íon', 'Faço escala em Porto Íon para pegar outra nave. Meu capacete de bordo vai comigo.', true],
  ]],
  camera: ['Câmera', [
    ['Retratos do mercado', 'Jardins de Vega', 'Vim fotografar as bancas dos Jardins de Vega com minha câmera de bolso.'],
    ['Ensaio de sombras', 'Relé Prisma', 'Quero fotografar a sombra da antena do Relé Prisma antes que ela seja recolhida.'],
    ['Foto pela vigia', 'Porto Íon', 'Só faço escala em Porto Íon. Quero usar minha câmera para pegar o nascer do planeta pela vigia.', true],
  ]],
  radio: ['Rádio portátil', [
    ['Encontro de radioamadores', 'Relé Prisma', 'Vim ao encontro de radioamadores do Relé Prisma. Este é meu rádio de uso pessoal.'],
    ['Guia da procissão', 'Cúpula Boreal', 'Vou acompanhar a procissão da Cúpula Boreal ouvindo as indicações no meu rádio.'],
    ['Avisos do portão', 'Porto Íon', 'Só troco de nave em Porto Íon. Meu rádio está sintonizado nos avisos do portão.', true],
  ]],
  scanner: ['Scanner de navegação', [
    ['Leitura das cúpulas', 'Jardins de Vega', 'Vim usar meu scanner pessoal para medir como as cúpulas dos Jardins de Vega refratam a luz.'],
    ['Mapa de desníveis', 'Forjas de Hélix', 'Vou levantar os desníveis da passarela pública das Forjas de Hélix com meu scanner de mão.'],
    ['Trajeto entre portões', 'Relé Prisma', 'Tenho uma conexão no Relé Prisma. Meu scanner me guia até o outro portão.', true],
  ]],
  binoculo: ['Binóculos', [
    ['Corrida de velas solares', 'Porto Íon', 'Trouxe binóculos para acompanhar a corrida de velas solares da arquibancada de Porto Íon.'],
    ['Pássaros de vidro', 'Cúpula Boreal', 'Dizem que os pássaros de vidro pousam alto nas torres da Cúpula Boreal. Trouxe binóculos para ver.'],
    ['Observação durante a escala', 'Relé Prisma', 'Faço escala no Relé Prisma. Vou esperar com meus binóculos no salão de observação.', true],
  ]],
  sintetizador: ['Sintetizador sanfonado', [
    ['Abertura com sanfona eletrônica', 'Cúpula Boreal', 'Vou tocar na abertura da Cúpula Boreal. Este sintetizador é o instrumento que declarei.', false, 'Instrumentos'],
    ['Aula de ritmos orbitais', 'Jardins de Vega', 'A escola dos Jardins de Vega me chamou para uma aula. Declarei meu sintetizador como instrumento.', false, 'Instrumentos'],
    ['Teclado em conexão', 'Porto Íon', 'Faço escala em Porto Íon. O sintetizador sanfonado segue comigo como instrumento declarado.', true, 'Instrumentos'],
  ]],
  astrolabio: ['Astrolábio estelar', [
    ['Relógio das estrelas', 'Arquivo de Halley', 'Reservei uma sessão no Arquivo de Halley para comparar meu astrolábio com um calendário antigo.'],
    ['Noite de alinhamento', 'Relé Prisma', 'O alinhamento vai ser visível do Relé Prisma. Quero conferir as posições pelo meu astrolábio.'],
    ['Espera de constelações', 'Porto Íon', 'Só faço conexão em Porto Íon. Vou usar meu astrolábio de bolso para passar o tempo na vigia.', true],
  ]],
  'guarda-chuva': ['Guarda-chuva luminoso', [
    ['Chuva das estufas', 'Jardins de Vega', 'Vou pegar a rega noturna nos Jardins de Vega. Meu guarda-chuva acende para eu achar o caminho.'],
    ['Desfile de luz', 'Cúpula Boreal', 'No desfile da Cúpula Boreal cada pessoa leva uma luz. A minha fica no aro do guarda-chuva.'],
    ['Passarela sob goteiras', 'Porto Íon', 'Faço conexão em Porto Íon. Recomendaram um guarda-chuva para cruzar a passarela sob as goteiras.', true],
  ]],
  'garrafa-termica': ['Garrafa térmica', [
    ['Chá no mirante', 'Cúpula Boreal', 'Vou ver o amanhecer da Cúpula Boreal. O chá da garrafa é para mim.'],
    ['Café na troca de turno', 'Forjas de Hélix', 'Vou encontrar minha irmã na saída das Forjas de Hélix. Trouxe café quente para nós dois.'],
    ['Sopa na conexão', 'Relé Prisma', 'Só faço escala no Relé Prisma. A garrafa tem a sopa que vou tomar enquanto espero.', true],
  ]],
  terrario: ['Terrário de bolso', [
    ['Enxerto de raízes', 'Jardins de Vega', 'Vou ensinar enxertia nos Jardins de Vega. No terrário estão as sementes declaradas para a aula.', false, 'Sementes'],
    ['Horta em trânsito', 'Porto Íon', 'Faço escala em Porto Íon. O terrário mantém úmidas as sementes declaradas para a próxima colônia.', true, 'Sementes'],
    ['Teste de germinação', 'Forjas de Hélix', 'O laboratório das Forjas de Hélix quer medir a germinação sob luz artificial. As sementes seguem no terrário.', false, 'Sementes'],
  ]],
  projetor: ['Projetor de bolso', [
    ['Cinema no arquivo', 'Arquivo de Halley', 'Vou exibir um filme de família no Arquivo de Halley usando meu projetor pessoal.'],
    ['Sessão sob a cúpula', 'Cúpula Boreal', 'O clube me emprestou uma parede na Cúpula Boreal. Trouxe meu projetor para uma sessão de fotografias.'],
    ['Diapositivos durante a escala', 'Porto Íon', 'Faço escala em Porto Íon. Quero aproveitar a espera para organizar os slides no meu projetor.', true],
  ]],
  lanterna: ['Lanterna cogumelo', [
    ['Visita às plantas noturnas', 'Jardins de Vega', 'Reservei a trilha noturna dos Jardins de Vega. Minha lanterna pequena ilumina sem espantar os bichos.'],
    ['Leitura sem luz de teto', 'Arquivo de Halley', 'Avisaram que a sala de consulta do Arquivo de Halley estará escura. Trouxe minha lanterna de leitura.'],
    ['Corredor de luz reduzida', 'Relé Prisma', 'Só faço escala no Relé Prisma. Vou usar minha lanterna pessoal no corredor com iluminação reduzida.', true],
  ]],
  pipa: ['Pipa retrátil', [
    ['Festival de pipas', 'Jardins de Vega', 'Vou à oficina de pipas nos Jardins de Vega. A minha dobra para caber na mão.'],
    ['Corrente de ar da cúpula', 'Cúpula Boreal', 'Quero testar minha pipa na praça ventilada da Cúpula Boreal. O carretel já está preso nela.'],
    ['Pipa a bordo', 'Porto Íon', 'Faço conexão em Porto Íon. A pipa dobrada fica comigo até o destino final.', true],
  ]],
  carretel: ['Carretel de medição', [
    ['Fitas do palco', 'Cúpula Boreal', 'Vou medir a boca do palco da Cúpula Boreal com meu carretel graduado de uso pessoal.'],
    ['Distância entre estufas', 'Jardins de Vega', 'Pediram a distância entre dois canteiros dos Jardins de Vega. Trouxe meu carretel para medir.'],
    ['Medição no próximo porto', 'Relé Prisma', 'Só troco de nave no Relé Prisma. O carretel de medição é meu, e vou usá-lo no próximo porto.', true],
  ]],
  'maquina-costura': ['Máquina de costura portátil', [
    ['Barras dos figurinos', 'Cúpula Boreal', 'Vou ajustar as barras dos figurinos na Cúpula Boreal com minha máquina de costura pessoal.'],
    ['Bolsos para os jardineiros', 'Jardins de Vega', 'Prometi ensinar os jardineiros de Vega a remendar bolsos. Trouxe minha máquina portátil para a aula.'],
    ['Costura depois da conexão', 'Porto Íon', 'Faço escala em Porto Íon. Minha máquina de costura segue comigo para a oficina do destino final.', true],
  ]],
  'estojo-musical': ['Estojo musical acolchoado', [
    ['Flauta para o ensaio', 'Cúpula Boreal', 'O ensaio começa cedo na Cúpula Boreal. A flauta declarada está neste estojo acolchoado.', false, 'Instrumentos'],
    ['Doação ao arquivo sonoro', 'Arquivo de Halley', 'Vou doar um instrumento antigo ao Arquivo de Halley. Está declarado e protegido neste estojo.', false, 'Instrumentos'],
    ['Quarteto em trânsito', 'Relé Prisma', 'Faço escala no Relé Prisma com meu estojo. O instrumento que declarei segue para o concerto.', true, 'Instrumentos'],
  ]],
  cantil: ['Cantil de campo', [
    ['Turno no jardim seco', 'Jardins de Vega', 'Vim ao jardim seco dos Jardins de Vega. O cantil leva minha água para a caminhada.'],
    ['Fila das bancas', 'Porto Íon', 'Vou visitar o mercado de Porto Íon. Enchi meu cantil antes de desembarcar.'],
    ['Água durante a conexão', 'Cúpula Boreal', 'Faço escala na Cúpula Boreal. Só trouxe este cantil de uso pessoal para a espera.', true],
  ]],
  telescopio: ['Telescópio dobrável', [
    ['Passagem do cometa', 'Relé Prisma', 'Quero ver o cometa do terraço do Relé Prisma com meu telescópio dobrável.'],
    ['Vigília de estrelas', 'Cúpula Boreal', 'Minha turma marcou uma vigília na Cúpula Boreal. Trouxe o telescópio que uso em casa.'],
    ['Janela de conexão', 'Porto Íon', 'Vou trocar de nave em Porto Íon. Mantive meu telescópio dobrado para caber na bagagem de mão.', true],
  ]],
  'kit-carimbos': ['Kit de carimbos', [
    ['Oficina de ex-líbris', 'Arquivo de Halley', 'Vou à oficina de marcas de livros no Arquivo de Halley. Meu kit carimba só papel de artesanato.'],
    ['Passaporte da feira', 'Jardins de Vega', 'A feira dos Jardins de Vega distribui cartões para completar com desenhos. Trouxe meus carimbos da oficina.'],
    ['Selos no destino final', 'Porto Íon', 'Faço escala em Porto Íon. O kit de carimbos é meu material de artesanato e segue comigo.', true],
  ]],
  marmita: ['Marmita térmica', [
    ['Almoço no forno comunitário', 'Forjas de Hélix', 'As Forjas de Hélix liberaram a praça para almoço. Trouxe minha marmita pronta.'],
    ['Receita para a família', 'Jardins de Vega', 'Vou almoçar com minha família nos Jardins de Vega. Na marmita está a porção que fiz para mim.'],
    ['Jantar entre voos', 'Relé Prisma', 'Faço escala no Relé Prisma. Meu jantar vai na marmita para eu comer entre um voo e outro.', true],
  ]],
  'drone-mensageiro': ['Drone mensageiro', [
    ['Entrega de cartas no museu', 'Arquivo de Halley', 'O Arquivo de Halley vai exibir jeitos antigos de entregar cartas. Trouxe meu drone demonstrador de uso pessoal.'],
    ['Circuito de entregas', 'Cúpula Boreal', 'Inscrevi meu drone mensageiro no circuito recreativo da Cúpula Boreal. Vou ligá-lo só na pista.'],
    ['Drone desligado na escala', 'Porto Íon', 'Faço escala em Porto Íon. Meu drone mensageiro viaja desligado até o destino final.', true],
  ]],
} as const satisfies Record<string, readonly [label: string, trips: readonly [Trip, Trip, Trip]]>;
