import { accessoryStories } from './accessory-stories.ts';
import { adjustedDayEventVersion, dayEventIrregularityChance, dayEventVersion, drawDayEvent, manifestLots, type DayEvent } from './day-events.ts';

export const documentNames = {
  passport: 'Passaporte',
  visa: 'Visto de entrada',
  transit: 'Bilhete de trânsito',
  health: 'Certificado sanitário',
  cargo: 'Manifesto de carga',
  renewal: 'Protocolo de renovação',
} as const;

export type DocumentKind = keyof typeof documentNames;
export type FieldKind = 'name' | 'portrait' | 'number' | 'expires' | 'destination' | 'health' | 'cargo' | 'signature' | 'lot';

export interface Field {
  kind: FieldKind;
  label: string;
  value: string;
}

export interface Paper {
  kind: DocumentKind;
  fields: Field[];
}

export const reasons = {
  missing: 'Documento obrigatório ausente',
  expired: 'Documento vencido',
  identity: 'Identidade divergente',
  route: 'Destino divergente',
  health: 'Certificado sanitário irregular',
  cargo: 'Manifesto irregular',
} as const;

export type Reason = keyof typeof reasons;
type Variant = 'regular' | Reason | 'late' | 'photo' | 'visa-expired' | 'cargo-unsigned' | keyof typeof additionalFaults;
type BaseAccessory = 'mala' | 'amostra' | 'bolsa' | 'mapa' | 'carga' | 'capacete';
type StoryAccessory = keyof typeof accessoryStories;
type Accessory = StoryAccessory | `${BaseAccessory}-alternativo`;

interface Character {
  name: string;
  portrait: string;
  accessory: Accessory;
  origin: string;
  destination: string;
  purpose: string;
}

export interface Case extends Character {
  id: string;
  papers: Paper[];
  extra?: Paper;
  declaredCargo?: string;
  transit: boolean;
  needsHealth: boolean;
  tripPurpose?: string;
}

export interface Rules {
  date: string;
  transit: boolean;
  health: boolean;
  cargo: boolean;
  event?: DayEvent;
}

interface Mission {
  title: string;
  artwork: string;
  description: string;
  briefing: string;
  seconds: number;
}

export const missions: Mission[] = [
  { title: 'Primeiro embarque', artwork: 'missao-facil', description: 'Passaportes e vistos', seconds: 360,
    briefing: 'Sua primeira fila já chegou. Confira o passaporte, o visto e o destino declarado. Se algum papel estiver faltando, pergunte antes de carimbar.' },
  { title: 'Corredor em alerta', artwork: 'missao-media', description: 'Trânsito e controle sanitário', seconds: 480,
    briefing: 'O posto abriu um corredor de trânsito. O bilhete substitui o visto nessas escalas. A diretoria também exige certificado sanitário de quem vem de Nébula-7.' },
  { title: 'Inspeção de carga', artwork: 'missao-avancada', description: 'Manifestos e auditorias', seconds: 600,
    briefing: 'Os cargueiros chegaram. Cruze a declaração do viajante com o manifesto assinado e mantenha as verificações dos turnos anteriores.' },
];

const characters: Character[] = [
  { name: 'Lia Azevedo', portrait: 'lia', accessory: 'amostra', origin: 'Terra', destination: 'Porto Íon', purpose: 'A equipe do observatório me chamou para calibrar os sensores sob o gelo.' },
  { name: 'Oryn Tal', portrait: 'oryn', accessory: 'carga', origin: 'Lua Talos', destination: 'Jardins de Vega', purpose: 'Vim montar uma estufa comunitária. Trouxe o que faltava para a instalação.' },
  { name: 'Suri Venn', portrait: 'suri', accessory: 'mapa', origin: 'Ceres', destination: 'Arquivo de Halley', purpose: 'Tenho hora marcada no arquivo de mapas de uma expedição que desapareceu.' },
  { name: 'Ivo Renn', portrait: 'ivo', accessory: 'mala', origin: 'Marte', destination: 'Relé Prisma', purpose: 'Sem mim a antena fica muda até amanhã. A equipe está me esperando.' },
  { name: 'Nami Sol', portrait: 'nami', accessory: 'bolsa', origin: 'Nébula-7', destination: 'Cúpula Boreal', purpose: 'Vou tocar no festival. Minha estreia está marcada para o último horário.' },
  { name: 'Tess Aru', portrait: 'tess', accessory: 'amostra', origin: 'Titan', destination: 'Forjas de Hélix', purpose: 'O laboratório reservou uma bancada para a minha pesquisa de ligas.' },
  { name: 'Borin Kael', portrait: 'borin', accessory: 'amostra', origin: 'Nébula-7', destination: 'Porto Íon', purpose: 'Minha equipe precisa dessas amostras antes de fechar o laboratório.' },
  { name: 'Cira Lys', portrait: 'cira', accessory: 'bolsa', origin: 'Europa', destination: 'Relé Prisma', purpose: 'Levo correspondência. Minha nave segue assim que terminarem de abastecer.' },
  { name: 'Daren Vox', portrait: 'daren', accessory: 'carga', origin: 'Lua Talos', destination: 'Forjas de Hélix', purpose: 'Disseram que me esperavam para uma manutenção nas docas.' },
  { name: 'Fenn Ori', portrait: 'fenn', accessory: 'capacete', origin: 'Ceres', destination: 'Arquivo de Halley', purpose: 'Faço escala aqui. A equipe de navegação me espera para testar a próxima rota.' },
];

type Arrival = [originalName: string, accessory: BaseAccessory, purpose: string, title?: string, homage?: string];

const arrivals: Arrival[] = [
  ['Ari Sato', 'capacete', 'Tenho uma escala técnica antes de voltar à rota.'],
  ['Zora Quill', 'carga', 'A equipe pediu minha ajuda na doca de manutenção.'],
  ['Venn Kori', 'mapa', 'Quero conferir os mapas das rotas antigas.'],
  ['Juno Pax', 'mala', 'Vou apresentar um trabalho no congresso da colônia.'],
  ['Koa Rinn', 'capacete', 'Preciso entregar a nave à equipe de pesquisa.'],
  ['Mira Solen', 'bolsa', 'A central orbital está esperando minha remessa.'],
  ['Eli Voss', 'amostra', 'Marquei uma visita ao laboratório.'],
  ['Sena Turi', 'bolsa', 'Minha irmã marcou de me encontrar na saída da estação.'],
  ['Nox Serein', 'carga', 'Tenho uma encomenda para o pessoal das docas.'],
  ['Aela Neri', 'mapa', 'Minha expedição parte assim que as cartas de navegação chegarem.'],
  ['Iri Fen', 'mala', 'Vim visitar minha família durante a folga.'],
  ['Taro Vel', 'amostra', 'Trouxe material para a equipe do observatório.'],
];

const newArrivals: typeof arrivals = [
  ['Luma Kest', 'bolsa', 'Vou deixar os figurinos no teatro da estação.'],
  ['Dora Vale', 'mapa', 'Vim comparar as cartas antigas com os registros da estação.'],
  ['Yori Fen', 'capacete', 'A equipe me espera para a próxima travessia.'],
  ['Noa Rami', 'mala', 'Tenho uma entrega na central de correspondência.'],
  ['Bex Nove', 'carga', 'Trouxe peças para a oficina das docas.'],
  ['Tal Kiri', 'amostra', 'O viveiro pediu uma amostra do substrato.'],
];

const speciesArrivals: Arrival[] = [
  ['Rhea Hale', 'bolsa', 'Reservei uma cabine acústica para restaurar as últimas gravações do rádio da colônia.', 'Arquivista de quatro olhos'],
  ['Lio Mora', 'mala', 'Me convidaram para servir doces de fornalha na festa. As formas antigas vão na mala.', 'Confeiteiro lagarto de gola'],
  ['Ona Xian', 'capacete', 'Vou assumir o farol orbital enquanto trocam as lentes do sinalizador.', 'Faroleira de crista aquática'],
  ['Kaia Yune', 'amostra', 'Vou trocar sementes de flores noturnas com o viveiro da estação.', 'Botânica de antenas'],
  ['Tavi Lorne', 'carga', 'O forno do ateliê trincou. Trago as ferramentas para trocar as placas refratárias.', 'Ceramista de basalto'],
  ['Cael Arden', 'bolsa', 'A orquestra pediu que eu regesse o concerto de abertura no mirante.', 'Regente plumado'],
  ['Sol Borel', 'bolsa', 'Tenho cartas atrasadas para entregar antes de a próxima nave partir.', 'Robô carteiro'],
  ['Dara Dax', 'amostra', 'Preciso levar um núcleo de gelo ao laboratório antes que a leitura térmica expire.', 'Sondadora peluda'],
  ['Nael Ilex', 'mala', 'Trago a colcha de retalhos que minha família costurou para a feira da estação.', 'Artesão anfíbio'],
  ['Yara Wren', 'mapa', 'Marquei na carta celeste o ponto de onde vamos observar o eclipse.', 'Mariposa observadora'],
  ['Zia Corin', 'carga', 'O arquivo público ganhou novas estantes. Trouxe as ferramentas para montá-las.', 'Robô bibliotecário'],
  ['Nilo Oris', 'mala', 'Vou restaurar o vitral da antiga sala de embarque. Guardei os moldes na mala.', 'Restaurador de chifres curvos'],
];

const galleryArrivals: Arrival[] = [
  ['Ari Lorne', 'mapa', 'A torre das marés atrasou. Trouxe o mapa das correntes para acertar o relógio.', 'Relojoeira medusa'],
  ['Cael Wren', 'bolsa', 'A mala postal ficou retida na última órbita. Vou entregar as cartas em mãos.', 'Texugo mensageiro'],
  ['Rhea Kiri', 'amostra', 'A feira me reservou uma bancada para mostrar flores que abrem no escuro.', 'Cacto florista'],
  ['Venn Borel', 'mala', 'Vim cantar na estreia da ópera. Os figurinos estão na mala.', 'Cantor de madeira'],
  ['Noa Talven', 'capacete', 'A companhia me escalou para pilotar a primeira travessia da manhã.', 'Arraia piloto'],
  ['Ona Hale', 'mala', 'Deram vinte minutos para montar meu número. A cartola já vai pronta.', 'Toupeira ilusionista'],
  ['Nox Oris', 'capacete', 'A equipe de balões pediu que eu conferisse as válvulas antes do voo.', 'Névoa balonista'],
  ['Tavi Corin', 'carga', 'A oficina me chamou para ajustar o torno. Trouxe minhas próprias ferramentas.', 'Caranguejo torneiro'],
  ['Yara Neri', 'amostra', 'O laboratório quer comparar o pólen da estação com o da minha estufa.', 'Girassol palinóloga'],
  ['Juno Vale', 'bolsa', 'Marquei uma entrevista para o boletim de bordo. Espero que a gravadora aguente o eco.', 'Repórter de rosto no bolso'],
  ['Dara Dax', 'mapa', 'Tenho de marcar as falhas do terreno antes que cubram tudo de pavimento.', 'Lagarto de crista mineral'],
  ['Iri Kest', 'bolsa', 'Vim catalogar cartas antigas. A seção do meu planeta ainda está sem índice.', 'Elefante arquivista'],
  ['Lio Ilex', 'mala', 'Vou dar uma aula de esgrima. Meu uniforme reserva está na mala.', 'Besouro instrutor'],
  ['Zia Sato', 'bolsa', 'Agendei três provas de roupa para a companhia de teatro da estação.', 'Leoparda figurinista'],
  ['Mira Fen', 'amostra', 'Trouxe uma cultura de fungos para a competição de fermentação.', 'Cogumelo fermentador'],
  ['Taro Pax', 'carga', 'A cooperativa emprestou um tear. Vim com as ferramentas para instalar.', 'Tecelão de crina índigo'],
  ['Ayla Quill', 'amostra', 'O laboratório pediu sedimento de um ponto onde a água nunca congela.', 'Polvo geólogo'],
  ['Bex Rinn', 'mala', 'Minha classificação para o torneio de fliperama saiu no último minuto.', 'Robô jogador de fliperama'],
  ['Sena Turi', 'bolsa', 'Vou cobrir o plantão da enfermaria até a nave de resgate voltar.', 'Axolote paramédica'],
  ['Sol Serein', 'bolsa', 'Vim buscar a primeira edição do jornal para distribuir nas docas.', 'Lebre jornaleira'],
  ['Tal Voss', 'carga', 'Vou ensinar a cortar placas de mosaico. O ateliê pediu minhas ferramentas.', 'Mosaísta de obsidiana'],
  ['Luma Vel', 'amostra', 'Convidei a equipe da cozinha para provar meu sorvete de amora polar.', 'Yeti sorveteira'],
  ['Eli Rami', 'mapa', 'O ramal de carga ganhou um desvio. Preciso atualizar a planta da linha.', 'Ave despachante ferroviária'],
  ['Paz Zenn', 'capacete', 'Preciso verificar o isolamento do forno antes que o turno da madrugada comece.', 'Chama inspetora de fornos'],
  ['Koa Zorin', 'mala', 'Vim anunciar os prêmios da feira. Disseram que é melhor levar um paletó reserva.', 'Crocodilo mestre de cerimônias'],
  ['Dora Nove', 'bolsa', 'Fiquei de conferir os ingressos da peça das oito. A fila já deve estar crescendo.', 'Gaivota mecânica do teatro'],
  ['Nilo Arden', 'mapa', 'A turma quer ver as cartas antigas da mineração. Preparei uma palestra inteira.', 'Caracol professor'],
  ['Yori Xian', 'mala', 'Vim pintar o mural da praça. Guardei os pincéis limpos na mala.', 'Sépia muralista'],
  ['Kaia Yune', 'bolsa', 'A estação quer digitalizar as certidões dobradas. Vim treinar o pessoal.', 'Arquivista de papel dobrado'],
  ['Nael Solen', 'capacete', 'Vou revisar o isolamento acústico do túnel depois que o último trem passar.', 'Morcego técnico de som'],
  ['Aela Neri', 'carga', 'A limpeza das canaletas começa cedo. Trouxe ferramentas para desobstruir as grades.', 'Habitante do brejo'],
  ['Zora Kori', 'mala', 'Escrevi uma peça para coro de cerâmica. Hoje vamos ensaiar com a sala cheia.', 'Golem de cerâmica cantora'],
  ['Rhea Wren', 'amostra', 'A oficina quer testar um pigmento que muda de cor com a luz das asas.', 'Borboleta tintureira'],
  ['Nox Talven', 'mapa', 'Vou medir onde os reflexos chegam no solstício. A cúpula mudou de ângulo.', 'Prisma cartógrafo de luz'],
  ['Sena Kiri', 'amostra', 'Trouxe mel de três colmeias para comparar o efeito das flores da estação.', 'Abelha pesquisadora'],
  ['Mira Kest', 'mala', 'Cheguei para o campeonato de café. Meus filtros reutilizáveis vieram comigo.', 'Serpente barista'],
  ['Tal Hale', 'carga', 'A máquina de atalhos mandou meu laboratório parar do outro lado da estação. Trouxe as ferramentas para recolher as peças.', 'Inventor de atalhos impossíveis', 'Rick Sanchez · Rick and Morty'],
  ['Juno Ilex', 'bolsa', 'Meu supervisor chamou isso de estágio. Eu só queria saber por que a porta da sala agora dá na Lua.', 'Estagiário de rotas impossíveis', 'Morty Smith · Rick and Morty'],
  ['Venn Mora', 'mala', 'Vim interpretar o vilão na ópera imperial. A respiração dramática é parte do aquecimento vocal.', 'Baixo da ópera imperial', 'Darth Vader · Star Wars'],
  ['Ona Neri', 'amostra', 'No meu bairro submarino o pão fica encharcado antes de sair do forno. Quero testar esta receita em terra firme.', 'Padeiro gelatinoso do recife', 'Bob Esponja'],
  ['Bex Corin', 'carga', 'Fui contratado para consertar uma máquina antiga. As ferramentas são minhas, e o resto do ferro-velho está em casa.', 'Robô do ferro-velho', 'Bender · Futurama'],
  ['Rhea Oris', 'mapa', 'As bússolas apontam para o armário de limpeza desde ontem. Já marquei no mapa onde o desvio começa.', 'Investigadora de fenômenos estranhos', 'Dana Scully · Arquivo X'],
];

export const givenNames = [
  'Aela', 'Ari', 'Ayla', 'Bex', 'Cael', 'Dara', 'Dora', 'Eli',
  'Iri', 'Juno', 'Kaia', 'Koa', 'Lio', 'Luma', 'Mira', 'Nael',
  'Nilo', 'Noa', 'Nox', 'Ona', 'Paz', 'Rhea', 'Sena', 'Sol',
  'Tal', 'Taro', 'Tavi', 'Venn', 'Yara', 'Yori', 'Zia', 'Zora',
] as const;

export const surnames = [
  'Arden', 'Borel', 'Corin', 'Dax', 'Fen', 'Hale', 'Ilex', 'Kest',
  'Kiri', 'Kori', 'Lorne', 'Mora', 'Neri', 'Nove', 'Oris', 'Pax',
  'Quill', 'Rami', 'Rinn', 'Sato', 'Serein', 'Solen', 'Talven', 'Turi',
  'Vale', 'Vel', 'Voss', 'Wren', 'Xian', 'Yune', 'Zenn', 'Zorin',
] as const;

const accessoryOptions: Record<BaseAccessory, Accessory[]> = {
  mala: ['mala', 'mala-alternativo', 'camera'],
  amostra: ['amostra', 'amostra-alternativo'],
  bolsa: ['bolsa', 'bolsa-alternativo', 'radio'],
  mapa: ['mapa', 'mapa-alternativo', 'scanner', 'binoculo'],
  carga: ['carga', 'carga-alternativo'],
  capacete: ['capacete', 'capacete-alternativo'],
};

const expandedArrivals = [...arrivals, ...newArrivals];
const currentArrivals = [...expandedArrivals, ...speciesArrivals];
const fullArrivals = [...currentArrivals, ...galleryArrivals];

function continuousArrivals(rosterVersion: number) {
  return rosterVersion >= 3 ? fullArrivals : rosterVersion === 2 ? currentArrivals : expandedArrivals;
}

export const infiniteBatchSize = (rosterVersion: number) => continuousArrivals(rosterVersion).length;
export const currentRosterVersion = adjustedDayEventVersion;
const hasAlternateOutfit = (profile: number, rosterVersion: number) =>
  profile < 6 || (rosterVersion >= 4 && Boolean(fullArrivals[profile]?.[4]));
const infinitePortrait = (profile: number, alternate = false) =>
  `infinito-${profile + 1}${alternate ? '-alternativo' : ''}`;

const infiniteRoutes = characters.map(({ origin, destination }) => ({ origin, destination }));

export const infiniteGeneration = {
  seconds: 180,
  outfitChance: .5,
  transitChance: .32,
  regularCases: 3,
  lateCases: 1,
  irregularCases: 3,
  faults: ['missing', 'expired', 'visa-expired', 'identity', 'route', 'health', 'cargo', 'cargo-unsigned'],
  healthOrigin: 'Nébula-7',
  declaredCargo: 'Ferramentas',
} as const;

const additionalFaults = {
  photo: 'Foto de outro viajante no passaporte',
  'wrong-permit': 'Bilhete apresentado no lugar do visto ou visto no lugar do bilhete',
  'health-missing': 'Certificado sanitário ausente',
  'health-expired': 'Certificado sanitário vencido',
  'health-name': 'Titular divergente no certificado sanitário',
  'cargo-missing': 'Manifesto de carga ausente',
  'cargo-expired': 'Manifesto de carga vencido',
  'cargo-name': 'Titular divergente no manifesto',
  'expired-route': 'Passaporte vencido e destino divergente',
  'late-expired': 'Visto ou bilhete vencido entregue após ser solicitado',
  'health-cargo-missing': 'Certificado sanitário e manifesto ausentes no mesmo caso',
} as const;

export const infiniteFaults = {
  missing: 'Visto ou bilhete ausente',
  expired: 'Passaporte vencido',
  'visa-expired': 'Visto ou bilhete vencido',
  identity: 'Sobrenome divergente no visto ou bilhete',
  route: 'Destino divergente no visto ou bilhete',
  health: 'Certificado sanitário com situação “Retido”',
  cargo: 'Manifesto com carga divergente',
  'cargo-unsigned': 'Manifesto sem chancela',
  ...additionalFaults,
} as const;

const expandedFaults = Object.keys(infiniteFaults) as (keyof typeof infiniteFaults)[];
const originalCargoOptions = ['Ferramentas', 'Instrumentos', 'Amostras minerais', 'Sementes', 'Peças de reposição'] as const;
export const infiniteCargoOptions = [
  ...originalCargoOptions, 'Vitrais', 'Tecidos', 'Cerâmicas', 'Componentes ópticos', 'Tintas para mural',
] as const;
export const infiniteValidityDays = [0, 1, 3, 7, 14, 21] as const;

interface TravelStory {
  title: string;
  destination: string;
  dialogue: string;
  accessory: StoryAccessory;
  transit?: true;
  cargo?: (typeof infiniteCargoOptions)[number];
}

const originalTravelStories: readonly TravelStory[] = [
  { title: 'Visita de família', destination: 'Jardins de Vega', accessory: 'mala',
    dialogue: 'Minha família me espera nos Jardins de Vega. Só trouxe uma muda de roupa para passar o fim de semana.' },
  { title: 'Festival de inverno', destination: 'Cúpula Boreal', accessory: 'bolsa',
    dialogue: 'Tenho ingresso para o festival na Cúpula Boreal. Na bolsa vão meus pertences de uso pessoal.' },
  { title: 'Pesquisa no arquivo', destination: 'Arquivo de Halley', accessory: 'mapa',
    dialogue: 'Reservei uma mesa no Arquivo de Halley para consultar mapas antigos. Só trouxe material para anotar a rota.' },
  { title: 'Embarque de tripulação', destination: 'Porto Íon', accessory: 'capacete',
    dialogue: 'Vou assumir o próximo plantão em Porto Íon. O capacete é meu equipamento pessoal de bordo.' },
  { title: 'Encontro no cais', destination: 'Porto Íon', accessory: 'bolsa',
    dialogue: 'Vim encontrar um amigo no cais de Porto Íon. Vou embora depois do jantar e só trouxe minha bolsa.' },
  { title: 'Inspeção de sinal', destination: 'Relé Prisma', accessory: 'mapa',
    dialogue: 'Vou marcar os pontos sem cobertura no Relé Prisma. Meu equipamento de navegação é de uso pessoal.' },
  { title: 'Montagem de oficina', destination: 'Forjas de Hélix', accessory: 'carga', cargo: 'Ferramentas',
    dialogue: 'Vou montar uma oficina de reparos nas Forjas de Hélix. A caixa leva as ferramentas que declarei.' },
  { title: 'Apresentação musical', destination: 'Cúpula Boreal', accessory: 'carga', cargo: 'Instrumentos',
    dialogue: 'A banda toca hoje na Cúpula Boreal. Estou levando a caixa de instrumentos do grupo.' },
  { title: 'Análise de amostras', destination: 'Forjas de Hélix', accessory: 'amostra', cargo: 'Amostras minerais',
    dialogue: 'Reservei uma bancada nas Forjas de Hélix. Os frascos contêm as amostras minerais da expedição.' },
  { title: 'Feira de sementes', destination: 'Jardins de Vega', accessory: 'carga', cargo: 'Sementes',
    dialogue: 'Tenho uma banca na feira dos Jardins de Vega. As sementes que vou vender estão na caixa.' },
  { title: 'Manutenção do relé', destination: 'Relé Prisma', accessory: 'carga', cargo: 'Peças de reposição',
    dialogue: 'O Relé Prisma vai trocar os conectores da antena. Vim entregar as peças de reposição.' },
  { title: 'Conexão de passageiros', destination: 'Porto Íon', accessory: 'mala', transit: true,
    dialogue: 'Só faço conexão em Porto Íon. A mala de roupa segue comigo para a próxima nave.' },
  { title: 'Troca de tripulação', destination: 'Relé Prisma', accessory: 'capacete', transit: true,
    dialogue: 'Faço escala no Relé Prisma para trocar de nave. Vou seguir viagem com meu capacete de bordo.' },
  { title: 'Escala com carga musical', destination: 'Cúpula Boreal', accessory: 'carga', transit: true, cargo: 'Instrumentos',
    dialogue: 'A Cúpula Boreal é só uma escala. Os instrumentos declarados seguem na caixa para a próxima nave.' },
  { title: 'Reabastecimento com carga', destination: 'Forjas de Hélix', accessory: 'carga', transit: true, cargo: 'Ferramentas',
    dialogue: 'A nave só para nas Forjas de Hélix para abastecer. As ferramentas da caixa seguem viagem.' },
  { title: 'Registro do festival', destination: 'Cúpula Boreal', accessory: 'camera',
    dialogue: 'Vim fotografar o festival da Cúpula Boreal. Trouxe minha câmera de uso pessoal.' },
  { title: 'Escala de rádio', destination: 'Relé Prisma', accessory: 'radio', transit: true,
    dialogue: 'Minha nave só faz escala no Relé Prisma. Uso este rádio pessoal para acompanhar as chamadas de embarque.' },
  { title: 'Leitura de órbita', destination: 'Porto Íon', accessory: 'scanner',
    dialogue: 'Agendei uma leitura das órbitas no observatório de Porto Íon. Este scanner é meu instrumento de uso pessoal.' },
  { title: 'Observação de aves', destination: 'Jardins de Vega', accessory: 'binoculo',
    dialogue: 'Vim observar as aves dos Jardins de Vega. Só trouxe meus binóculos de campo.' },
];

const storyAccessories = Object.keys(accessoryStories) as StoryAccessory[];
const accessoryTravelStories: readonly TravelStory[] = [
  ...originalTravelStories,
  ...storyAccessories.flatMap(accessory => accessoryStories[accessory][1].map((trip): TravelStory => {
    const [title, destination, dialogue, transit, cargo] = trip;
    return { accessory, title, destination, dialogue, transit: transit || undefined, cargo };
  })),
];

export const travelStories: readonly TravelStory[] = [
  ...accessoryTravelStories,
  { title: 'Vitrais para o mirante', destination: 'Cúpula Boreal', accessory: 'carga', cargo: 'Vitrais',
    dialogue: 'A Cúpula Boreal vai reabrir o mirante. Na caixa estão os vitrais para as janelas novas.' },
  { title: 'Tecidos para a feira', destination: 'Jardins de Vega', accessory: 'carga', cargo: 'Tecidos',
    dialogue: 'Vou vender tecidos na feira dos Jardins de Vega. Os rolos estão na caixa que declarei.' },
  { title: 'Cerâmicas para exposição', destination: 'Arquivo de Halley', accessory: 'carga', cargo: 'Cerâmicas',
    dialogue: 'O Arquivo de Halley montou uma vitrine de cerâmica. Embalei as peças uma a uma na caixa.' },
  { title: 'Escala das lentes do farol', destination: 'Porto Íon', accessory: 'carga', transit: true, cargo: 'Componentes ópticos',
    dialogue: 'Faço escala em Porto Íon. As lentes e os prismas da caixa seguem para a oficina do farol.' },
  { title: 'Pintura da sala de embarque', destination: 'Relé Prisma', accessory: 'carga', cargo: 'Tintas para mural',
    dialogue: 'Vou pintar o mural da sala de embarque do Relé Prisma. Trouxe as tintas na caixa.' },
];

export const travelStoryAccessories = (story: TravelStory): readonly Accessory[] =>
  accessoryOptions[story.accessory as BaseAccessory]?.slice(0, 2) ?? [story.accessory];

export const travelOrigins = [...new Set(infiniteRoutes.map(route => route.origin))];

const cargoFault = (variant: Variant) =>
  variant === 'cargo' || variant.startsWith('cargo-') || variant === 'health-cargo-missing';

export function characterArtCatalog() {
  return {
    campaign: characters.map(({ name, portrait }) => ({ name, portraits: [portrait] })),
    infinite: fullArrivals.map(([, accessory, purpose, title, homage], profile) => ({
      name: title ?? `Personagem ${profile + 1}`,
      purpose,
      homage,
      accessories: accessoryOptions[accessory],
      portraits: hasAlternateOutfit(profile, currentRosterVersion)
        ? [infinitePortrait(profile), infinitePortrait(profile, true)]
        : [infinitePortrait(profile)],
    })),
    accessories: [...new Set([...Object.values(accessoryOptions).flat(), ...storyAccessories])],
    routes: infiniteRoutes,
  };
}

export function shiftRules(mode: 'campaign' | 'infinite', index: number, seed = 0, rosterVersion = 0): Rules {
  const date = new Date(Date.UTC(2186, 6, 14 + index)).toISOString().slice(0, 10);
  return { date, transit: mode === 'infinite' || index >= 1, health: mode === 'infinite' || index >= 1,
    cargo: mode === 'infinite' || index >= 2,
    ...(mode === 'infinite' && rosterVersion >= dayEventVersion ? { event: drawDayEvent(seed, index) } : {}) };
}

export const formatDate = (value: string) => value.split('-').reverse().join('/');
const field = (kind: FieldKind, label: string, value: string): Field => ({ kind, label, value });
export const shiftDate = (value: string, days: number) =>
  new Date(Date.parse(value) + days * 86_400_000).toISOString().slice(0, 10);

function makeCase(character: Character, variant: Variant, rules: Rules, id: string, transit = false, cargo = ''): Case {
  const expires = shiftDate(rules.date, 14);
  const name = character.name;
  const passport: Paper = {
    kind: 'passport', fields: [
      field('portrait', 'Foto', variant === 'photo' ? 'fenn' : character.portrait),
      field('name', 'Titular', name),
      field('number', 'Matrícula', `KP-${id}`),
      field('expires', 'Validade', variant === 'expired' ? shiftDate(rules.date, -1) : expires),
    ],
  };
  const permit: Paper = {
    kind: transit ? 'transit' : 'visa', fields: [
      field('name', 'Titular', variant === 'identity' ? `${name.split(' ')[0]} Varel` : name),
      field('destination', 'Destino autorizado', variant === 'route' ? 'Enseada Miragem' : character.destination),
      field('expires', 'Validade', variant === 'visa-expired' ? shiftDate(rules.date, -2) : expires),
    ],
  };
  const needsHealth = rules.health && character.origin === infiniteGeneration.healthOrigin;
  const papers = [passport];
  if (variant !== 'missing' && variant !== 'late') papers.push(permit);
  if (needsHealth) papers.push({ kind: 'health', fields: [
    field('name', 'Titular', name), field('health', 'Situação', variant === 'health' ? 'Retido' : 'Liberado'),
  ] });
  if (cargo) papers.push({ kind: 'cargo', fields: [
    field('name', 'Titular', name), field('cargo', 'Carga', variant === 'cargo' ? 'Catalisadores' : cargo),
    field('signature', 'Chancela', variant === 'cargo-unsigned' ? 'Sem chancela' : 'Homologado'),
  ] });
  return { ...character, id, papers, transit, needsHealth, declaredCargo: cargo || undefined,
    extra: variant === 'late' ? permit : undefined };
}

function makeVariedCase(character: Character, variant: Variant, rules: Rules, id: string,
  transit: boolean, baseAccessory: BaseAccessory, random: () => number, story?: TravelStory): Case {
  const sanitaryCase = variant === 'health' || variant.startsWith('health-');
  const cargoCase = cargoFault(variant);
  const needsCargo = !story && (cargoCase || baseAccessory === 'carga' || random() < .15);
  const cargo = story?.cargo ?? (needsCargo ? originalCargoOptions[Math.floor(random() * originalCargoOptions.length)] : '');
  const baseVariant = variant === 'late' ? 'regular' : variant === 'expired-route' ? 'route' : variant;
  const candidate = makeCase({ ...character, origin: sanitaryCase ? infiniteGeneration.healthOrigin : character.origin },
    baseVariant, rules, id, transit, cargo);
  const delayedKind = transit ? 'transit' : 'visa';
  const delayedPaper = variant === 'late'
    ? candidate.papers[1 + Math.floor(random() * (candidate.papers.length - 1))]
    : variant === 'late-expired' ? candidate.papers.find(paper => paper.kind === delayedKind) : undefined;
  const expired = shiftDate(rules.date, -1);
  const wrongName = `${candidate.name.split(' ')[0]} Varel`;

  for (const paper of candidate.papers) {
    const kind = paper.kind;
    const validity = paper.fields.find(item => item.kind === 'expires');
    const days = infiniteValidityDays[Math.floor(random() * infiniteValidityDays.length)];
    if (validity && validity.value >= rules.date) validity.value = shiftDate(rules.date, days);

    if (kind === 'passport' && variant === 'expired-route') validity!.value = expired;
    if (kind === 'passport' && variant === 'photo') {
      const otherProfile = Math.floor(random() * fullArrivals.length);
      const portrait = infinitePortrait(otherProfile);
      paper.fields.find(item => item.kind === 'portrait')!.value = portrait === character.portrait.replace(/-alternativo$/, '')
        ? infinitePortrait((otherProfile + 1) % fullArrivals.length) : portrait;
    }
    if (paper === delayedPaper && variant === 'late-expired') validity!.value = expired;
    if (kind === 'health' || kind === 'cargo') {
      const date = variant === `${kind}-expired` ? expired : shiftDate(rules.date, days);
      paper.fields.push(field('expires', 'Validade', date));
    }
    if ((kind === 'health' && variant === 'health-name') || (kind === 'cargo' && variant === 'cargo-name')) {
      paper.fields.find(item => item.kind === 'name')!.value = wrongName;
    }
    if (kind === delayedKind && variant === 'wrong-permit') paper.kind = transit ? 'visa' : 'transit';
  }

  candidate.papers = candidate.papers.filter(paper => paper !== delayedPaper &&
    !(paper.kind === 'health' && (variant === 'health-missing' || variant === 'health-cargo-missing')) &&
    !(paper.kind === 'cargo' && (variant === 'cargo-missing' || variant === 'health-cargo-missing')));
  candidate.extra = delayedPaper;
  if (story) candidate.tripPurpose = story.title;
  return candidate;
}

function applyDayEvent(candidate: Case, rules: Rules, random: () => number, rosterVersion: number, control?: boolean) {
  const event = rules.event;
  if (!event) return candidate;
  const chance = dayEventIrregularityChance(event.kind, rosterVersion);
  const papers = candidate.extra ? [...candidate.papers, candidate.extra] : candidate.papers;
  if (event.kind === 'cancelled-lot') {
    const manifest = papers.find(paper => paper.kind === 'cargo');
    const validLots = manifestLots.filter(lot => lot !== event.lot);
    const lot = (control ?? (random() < chance)) ? event.lot : validLots[Math.floor(random() * validLots.length)];
    manifest?.fields.push(field('lot', 'Lote da chancela', lot));
  }
  if (event.kind === 'registry-outage' && paperValue(papers[0], 'expires') === shiftDate(rules.date, -1)
      && !candidate.extra && !(control ?? (random() < chance))) {
    const protocol: Paper = { kind: 'renewal', fields: [
      field('name', 'Titular', candidate.name),
      field('number', 'Matrícula', paperValue(papers[0], 'number') ?? ''),
      field('expires', 'Validade', rules.date),
    ] };
    if (random() < .5) candidate.extra = protocol;
    else candidate.papers.push(protocol);
  }
  return candidate;
}

const campaignQueues: [number, Variant, boolean?, string?][][] = [
  [[0, 'regular'], [1, 'expired'], [2, 'late'], [3, 'identity']],
  [[4, 'regular'], [5, 'route'], [6, 'health'], [7, 'regular', true], [9, 'missing', true]],
  [[8, 'cargo', false, 'Ferramentas'], [9, 'regular', true], [4, 'regular', false, 'Instrumentos'],
    [6, 'cargo-unsigned', false, 'Amostras minerais'], [0, 'photo'], [1, 'late', false, 'Sementes']],
];

function shuffled<T>(values: T[], random: () => number): T[] {
  const output = [...values];
  for (let i = output.length - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1));
    [output[i], output[other]] = [output[other], output[i]];
  }
  return output;
}

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

export function makeQueue(mode: 'campaign' | 'infinite', index: number, seed: number,
  expandedRoster = true, randomNames = expandedRoster, batch?: number, rosterVersion: number = currentRosterVersion): Case[] {
  const rules = shiftRules(mode, index, seed, batch === undefined ? 0 : rosterVersion);
  if (mode === 'campaign') {
    return campaignQueues[index].map(([profile, variant, transit, cargo], position) =>
      makeCase(characters[profile], variant, rules, `${index + 1}0${position + 1}`, transit, cargo));
  }
  const roster = !expandedRoster ? arrivals
    : batch === undefined ? expandedArrivals : continuousArrivals(rosterVersion);
  const daySeed = seed + Math.imul(index + 1, 2_654_435_761) + Math.imul(batch ?? 0, 0x9e3779b9);
  const random = seededRandom(daySeed);
  const nameRandom = seededRandom(daySeed ^ 0xa5f1523e);
  const { faults, regularCases, lateCases, irregularCases, outfitChance, transitChance, healthOrigin, declaredCargo } = infiniteGeneration;
  const regular = Array<Variant>(regularCases).fill('regular');
  const late = Array<Variant>(lateCases).fill('late');
  const varied = batch !== undefined && rosterVersion >= 5;
  const faultPool = varied ? expandedFaults : faults;
  const variants = batch === undefined
    ? shuffled([...regular, ...late, ...shuffled([...faults], random).slice(0, irregularCases)], random)
    : Array.from({ length: roster.length }, (): Variant => {
      const roll = random() * (regularCases + lateCases + irregularCases);
      if (roll < regularCases) return 'regular';
      if (roll < regularCases + lateCases) return 'late';
      return faultPool[Math.floor(random() * faultPool.length)];
    });
  const profiles = shuffled(roster.map((_, i) => i), random);
  const stories = rosterVersion >= 8 ? travelStories : rosterVersion === 7 ? accessoryTravelStories : originalTravelStories;
  const cargoStories = stories.filter(story => story.cargo);
  const eventRandom = seededRandom(daySeed ^ 0x30bd8a87);
  const firstIrregular = Boolean(rules.event && eventRandom() < .5);
  return variants.map((rolledVariant, i) => {
    // Os dois primeiros atendimentos demonstram lados opostos da exceção do dia.
    const control = rules.event && batch === 0 && i < 2 ? (i === 0) === firstIrregular : undefined;
    const variant = control === undefined ? rolledVariant : rules.event?.kind === 'registry-outage' ? 'expired' : 'regular';
    const profile = profiles[i];
    const [originalName, baseAccessory, purpose] = roster[profile];
    const name = randomNames
      ? `${givenNames[Math.floor(nameRandom() * givenNames.length)]} ${surnames[Math.floor(nameRandom() * surnames.length)]}`
      : originalName;
    const alternate = expandedRoster && hasAlternateOutfit(profile, rosterVersion) && random() < outfitChance;
    const position = (batch ?? 0) * roster.length + i + 1;
    const id = `${index + 1}0${position}`;
    if (varied && rosterVersion >= 6) {
      const candidates = cargoFault(variant) || (control !== undefined && rules.event?.kind === 'cancelled-lot') ? cargoStories : stories;
      const story = candidates[Math.floor(random() * candidates.length)];
      const options = travelStoryAccessories(story);
      const accessory = options[Math.floor(random() * options.length)];
      const origin = travelOrigins[Math.floor(random() * travelOrigins.length)];
      const character = { name, accessory, purpose: story.dialogue, portrait: infinitePortrait(profile, alternate),
        origin, destination: story.destination };
      const candidate = makeVariedCase(character, variant, rules, id, Boolean(story.transit), baseAccessory, random, story);
      return applyDayEvent(candidate, rules, eventRandom, rosterVersion, control);
gi    }
    const accessories = accessoryOptions[baseAccessory];
    const accessory = expandedRoster ? accessories[Math.floor(random() * accessories.length)] : baseAccessory;
    const { origin, destination } = infiniteRoutes[Math.floor(random() * infiniteRoutes.length)];
    const character = { name, accessory, purpose, portrait: infinitePortrait(profile, alternate),
      origin: variant === 'health' ? healthOrigin : origin, destination };
    const cargo = variant === 'cargo' || variant === 'cargo-unsigned' || baseAccessory === 'carga' ? declaredCargo : '';
    const transit = random() < transitChance;
    return varied
      ? makeVariedCase(character, variant, rules, id, transit, baseAccessory, random)
      : makeCase(character, variant, rules, id, transit, cargo);
  });
}

export const paperValue = (paper: Paper | undefined, kind: FieldKind) => paper?.fields.find(item => item.kind === kind)?.value;

export function violations(candidate: Case, rules: Rules): Reason[] {
  const active = [...candidate.papers, ...(candidate.extra ? [candidate.extra] : [])];
  const passport = active.find(paper => paper.kind === 'passport');
  const permit = active.find(paper => paper.kind === (candidate.transit ? 'transit' : 'visa'));
  const health = active.find(paper => paper.kind === 'health');
  const cargo = active.find(paper => paper.kind === 'cargo');
  const issues: Reason[] = [];
  if (!passport || !permit || (candidate.needsHealth && !health) || (candidate.declaredCargo && !cargo)) issues.push('missing');
  const protocol = active.find(paper => paper.kind === 'renewal');
  const renewed = rules.event?.kind === 'registry-outage' && passport && protocol &&
    paperValue(passport, 'expires') === shiftDate(rules.date, -1) &&
    paperValue(protocol, 'name') === paperValue(passport, 'name') &&
    paperValue(protocol, 'number') === paperValue(passport, 'number') &&
    (paperValue(protocol, 'expires') ?? '') >= rules.date;
  if (active.some(paper => !(paper === passport && renewed) &&
      (paperValue(paper, 'expires') ?? rules.date) < rules.date)) issues.push('expired');
  if ((passport && paperValue(passport, 'portrait') !== candidate.portrait) ||
      active.some(paper => paperValue(paper, 'name') !== candidate.name)) issues.push('identity');
  if (permit && paperValue(permit, 'destination') !== candidate.destination) issues.push('route');
  if (candidate.needsHealth && health && paperValue(health, 'health') !== 'Liberado') issues.push('health');
  if (candidate.declaredCargo && cargo &&
      (paperValue(cargo, 'cargo') !== candidate.declaredCargo || paperValue(cargo, 'signature') !== 'Homologado' ||
        (rules.event?.kind === 'cancelled-lot' && paperValue(cargo, 'lot') === rules.event.lot))) issues.push('cargo');
  return issues;
}
