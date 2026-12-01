export const documentNames = {
  passport: 'Passaporte',
  visa: 'Visto de entrada',
  transit: 'Bilhete de trânsito',
  health: 'Certificado sanitário',
  cargo: 'Manifesto de carga',
} as const;

export type DocumentKind = keyof typeof documentNames;
export type FieldKind = 'name' | 'portrait' | 'number' | 'expires' | 'destination' | 'health' | 'cargo' | 'signature';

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
type Variant = 'regular' | Reason | 'late' | 'photo' | 'visa-expired' | 'cargo-unsigned';
type Accessory = 'mala' | 'amostra' | 'bolsa' | 'mapa' | 'carga' | 'capacete';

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
}

export interface Rules {
  date: string;
  transit: boolean;
  health: boolean;
  cargo: boolean;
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

const arrivals: [string, Accessory, string][] = [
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

export function shiftRules(mode: 'campaign' | 'infinite', index: number): Rules {
  const date = new Date(Date.UTC(2186, 6, 14 + index)).toISOString().slice(0, 10);
  return { date, transit: mode === 'infinite' || index >= 1, health: mode === 'infinite' || index >= 1,
    cargo: mode === 'infinite' || index >= 2 };
}

export const formatDate = (value: string) => value.split('-').reverse().join('/');
const field = (kind: FieldKind, label: string, value: string): Field => ({ kind, label, value });
const shiftDate = (value: string, days: number) =>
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
  const needsHealth = rules.health && character.origin === 'Nébula-7';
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

export function makeQueue(mode: 'campaign' | 'infinite', index: number, seed: number): Case[] {
  const rules = shiftRules(mode, index);
  if (mode === 'campaign') {
    return campaignQueues[index].map(([profile, variant, transit, cargo], position) =>
      makeCase(characters[profile], variant, rules, `${index + 1}0${position + 1}`, transit, cargo));
  }
  let state = (seed + Math.imul(index + 1, 2_654_435_761)) >>> 0;
  const random = () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
  const faults = shuffled<Variant>(['missing', 'expired', 'visa-expired', 'identity', 'route', 'health', 'cargo', 'cargo-unsigned'], random);
  const variants = shuffled<Variant>(['regular', 'regular', 'regular', 'late', ...faults.slice(0, 3)], random);
  const profiles = shuffled(arrivals.map((_, i) => i), random);
  return variants.map((variant, i) => {
    const profile = profiles[i];
    const [name, accessory, purpose] = arrivals[profile];
    const { origin, destination } = characters[Math.floor(random() * characters.length)];
    const character = { name, accessory, purpose, portrait: `infinito-${profile + 1}`,
      origin: variant === 'health' ? 'Nébula-7' : origin, destination };
    const cargo = variant === 'cargo' || variant === 'cargo-unsigned' || accessory === 'carga' ? 'Ferramentas' : '';
    return makeCase(character, variant, rules, `${index + 1}0${i + 1}`, random() < .32, cargo);
  });
}

export const paperValue = (paper: Paper | undefined, kind: FieldKind) => paper?.fields.find(item => item.kind === kind)?.value;

export function violations(candidate: Case, rules: Rules): Reason[] {
  const passport = candidate.papers.find(paper => paper.kind === 'passport');
  const permit = candidate.papers.find(paper => paper.kind === (candidate.transit ? 'transit' : 'visa')) ?? candidate.extra;
  const health = candidate.papers.find(paper => paper.kind === 'health');
  const cargo = candidate.papers.find(paper => paper.kind === 'cargo');
  const active = [...candidate.papers, ...(candidate.extra ? [candidate.extra] : [])];
  const issues: Reason[] = [];
  if (!passport || !permit || (candidate.needsHealth && !health) || (candidate.declaredCargo && !cargo)) issues.push('missing');
  if (active.some(paper => (paperValue(paper, 'expires') ?? rules.date) < rules.date)) issues.push('expired');
  if ((passport && paperValue(passport, 'portrait') !== candidate.portrait) ||
      active.some(paper => paperValue(paper, 'name') !== candidate.name)) issues.push('identity');
  if (permit && paperValue(permit, 'destination') !== candidate.destination) issues.push('route');
  if (candidate.needsHealth && health && paperValue(health, 'health') !== 'Liberado') issues.push('health');
  if (candidate.declaredCargo && cargo &&
      (paperValue(cargo, 'cargo') !== candidate.declaredCargo || paperValue(cargo, 'signature') !== 'Homologado')) issues.push('cargo');
  return issues;
}
