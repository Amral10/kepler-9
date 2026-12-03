import './style.css';
import './art-catalog.css';
import { currentRosterVersion, formatDate, infiniteGeneration, shiftDate, shiftRules } from './cases.ts';
import { dayEventIrregularity, dayEvents, dayEventWeights, manifestLots } from './day-events.ts';

const total = Object.values(dayEventWeights).reduce((sum, weight) => sum + weight, 0);
const probability = (kind: keyof typeof dayEventWeights) =>
  (dayEventWeights[kind] / total).toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const normalDay = 'As regras habituais de documentação e carga valem durante todo o turno.';

document.querySelector('#galeria')!.innerHTML = `
  <section class="art-catalog-section art-catalog-content day-catalog-rules">
    <h2>Sorteio do dia</h2>
    <ul class="art-catalog-rules">
      <li>Cada dia dura ${infiniteGeneration.seconds / 60} minutos e pode ter um boletim.</li>
      <li>O sorteio usa a semente da partida e o número do dia. Reabrir o jogo conserva o boletim.</li>
      <li>Em dias com boletim, os dois primeiros atendimentos têm resultados opostos pela regra temporária.</li>
      <li>O boletim aparece antes de assumir o posto e pode ser consultado no Regulamento durante o turno.</li>
    </ul>
  </section>
  <details class="art-catalog-section">
    <summary>Dia normal <small>${probability('normal')}</small></summary>
    <p class="art-catalog-content">${normalDay}</p>
  </details>
  ${Object.entries(dayEvents).map(([key, event]) => `
    <details class="art-catalog-section">
      <summary>${event.title} <small>${probability(key as keyof typeof dayEvents)}</small></summary>
      <div class="art-catalog-content">
        <p class="art-catalog-note">${event.rule}</p>
        ${key === 'cancelled-lot'
          ? `<p class="art-catalog-note">Após os dois primeiros atendimentos, cada manifesto apresentado tem ${Math.round(dayEventIrregularity['cancelled-lot'] * 100)}% de chance de pertencer ao lote cancelado. Lotes no sorteio: ${manifestLots.join(', ')}.</p>`
          : `<p class="art-catalog-note">Após os dois primeiros atendimentos, quem tem passaporte vencido ontem tem ${Math.round(dayEventIrregularity['registry-outage'] * 100)}% de chance de estar sem protocolo de renovação.</p>`}
        <ul class="art-catalog-rules">${event.examples.map(example => `<li>${example}</li>`).join('')}</ul>
      </div>
    </details>`).join('')}
`;

const day = document.querySelector<HTMLInputElement>('#numero-dia')!;
const preview = document.querySelector('#previa-boletim')!;

function drawPreview() {
  const rules = shiftRules('infinite', day.valueAsNumber - 1, Math.floor(Math.random() * 2 ** 32), currentRosterVersion);
  const event = rules.event;
  preview.innerHTML = `
    <p class="art-catalog-note">Dia ${day.valueAsNumber} · ${formatDate(rules.date)}</p>
    <h3>${event ? dayEvents[event.kind].title : 'Dia normal'}</h3>
    <p>${event ? dayEvents[event.kind].rule : normalDay}</p>
    ${event?.kind === 'cancelled-lot' ? `<p>Lote cancelado <strong>${event.lot}</strong></p>` : ''}
    ${event?.kind === 'registry-outage' ? `<p>Data de vencimento abrangida <strong>${formatDate(shiftDate(rules.date, -1))}</strong></p>` : ''}
  `;
}

document.querySelector('#simular-dia')!.addEventListener('submit', event => {
  event.preventDefault();
  drawPreview();
});
drawPreview();
