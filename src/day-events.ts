export const dayEvents = {
  'cancelled-lot': {
    title: 'Lote de chancelas cancelado',
    rule: 'Recuse a carga se o lote do manifesto constar como cancelado, ainda que a chancela esteja homologada.',
    examples: [
      'Um manifesto homologado e dentro da validade pertence ao lote cancelado. Recuse por manifesto irregular.',
      'Outro manifesto tem a mesma chancela, mas pertence a um lote ativo. Confira os demais campos antes de liberar.',
    ],
  },
  'registry-outage': {
    title: 'Pane no registro de validades',
    rule: 'Aceite passaporte vencido ontem se o viajante apresentar um protocolo vigente com o mesmo titular e a mesma matrícula. Os demais documentos seguem a validade normal.',
    examples: [
      'O passaporte venceu ontem e o protocolo está na bagagem. Peça outros papéis e confira o titular, a matrícula e a validade.',
      'O passaporte venceu ontem e o viajante não tem protocolo. Recuse por documento vencido.',
    ],
  },
} as const;

export const manifestLots = ['CH-17', 'CH-28', 'CH-42', 'CH-59'] as const;
export const dayEventWeights = { normal: 4, 'cancelled-lot': 1, 'registry-outage': 1 } as const;
export const dayEventVersion = 9;
export const adjustedDayEventVersion = 10;

export const dayEventIrregularity = {
  'cancelled-lot': .30,
  'registry-outage': .55,
} as const;

const originalDayEventIrregularity = {
  'cancelled-lot': .25,
  'registry-outage': .50,
} as const;

export function dayEventIrregularityChance(kind: DayEvent['kind'], rosterVersion: number) {
  const chances = rosterVersion >= adjustedDayEventVersion ? dayEventIrregularity : originalDayEventIrregularity;
  return chances[kind];
}

export type DayEvent = { kind: 'registry-outage' } |
  { kind: 'cancelled-lot'; lot: (typeof manifestLots)[number] };

export function drawDayEvent(seed: number, index: number): DayEvent | undefined {
  let roll = (seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
  roll = Math.imul(roll ^ (roll >>> 16), 0x21f0aaad);
  roll = Math.imul(roll ^ (roll >>> 15), 0x735a2d97);
  roll = (roll ^ (roll >>> 15)) >>> 0;
  const totalWeight = Object.values(dayEventWeights).reduce((sum, weight) => sum + weight, 0);
  const position = roll % totalWeight;
  if (position < dayEventWeights.normal) return undefined;
  if (position < dayEventWeights.normal + dayEventWeights['cancelled-lot']) {
    return { kind: 'cancelled-lot', lot: manifestLots[Math.floor(roll / totalWeight) % manifestLots.length] };
  }
  return { kind: 'registry-outage' };
}
