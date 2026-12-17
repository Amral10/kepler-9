import { formatDate, shiftDate } from './cases.ts';
import { animateDeskArrival, animateDeskDeparture, canAnimateDesk } from './desk-motion.ts';
import { compareFields, createShift, initialCareer, queueForShift, recordDecision, rulesForShift } from './game.ts';
import { art, desk, type Evidence } from './view.ts';
import type { AudioController } from './audio.ts';

const newTrainingShift = () => createShift('campaign', 0, 0, 360, initialCareer(), 0);

function trainingTravelers() {
  const shift = newTrainingShift();
  const [lia, , suri] = queueForShift(shift);
  const expiry = shiftDate(rulesForShift(shift).date, -2);
  const visa = suri.extra!;
  return [lia, { ...suri, extra: { ...visa, fields: visa.fields.map(field =>
    field.kind === 'expires' ? { ...field, value: expiry } : field) } }];
}

interface TrainingStep {
  title: string;
  copy: string;
  target: string;
  action?: string;
  visa?: boolean;
  second?: boolean;
  asked?: boolean;
  reasons?: boolean;
  submit?: boolean;
  compare?: boolean;
}

const date = rulesForShift(newTrainingShift()).date;
const steps: TrainingStep[] = [
  { title: 'Abra os documentos', target: '.paper-tray', action: '[data-open="visa"]',
    copy: 'Bip! O passaporte já está aberto. Clique no visto na bandeja para pôr os papéis lado a lado.' },
  { title: 'Compare os dados', target: '.paper-slots', visa: true, compare: true,
    copy: 'Clique em dois campos para compará-los. Confira o nome, o retrato, o destino e as validades.' },
  { title: 'Carimbe a aprovação', target: '[data-stamp="allow"]', action: '[data-stamp="allow"]', visa: true,
    copy: 'Os papéis da Lia estão em ordem. Selecione o carimbo Aprovar.' },
  { title: 'Peça o papel que falta', target: '[data-action="question"]', action: '[data-action="question"]', second: true,
    copy: 'Suri entregou só o passaporte. Clique em Pedir outros papéis para ver se ela trouxe o visto.' },
  { title: 'Confira a validade', target: '[data-slot="1"]', second: true, asked: true, visa: true, compare: true,
    copy: `Selecione a validade do visto e compare com a data do posto, ${formatDate(date)}. O visto está vencido.` },
  { title: 'Escolha o motivo da recusa', target: '#reason-dialog', action: '[data-reason="expired"]',
    second: true, asked: true, visa: true, reasons: true,
    copy: 'Ao selecionar Recusar, esta janela abre. Escolha Documento vencido e aplique o carimbo no passaporte.' },
  { title: 'Devolva os papéis', target: '[data-action="submit-verdict"]', action: '[data-action="submit-verdict"]',
    second: true, asked: true, visa: true, submit: true,
    copy: 'O carimbo já foi aplicado. Devolva os papéis para registrar a decisão.' },
];

const submitTarget = '[data-action="submit-verdict"]';
const stampTarget = '[data-stamp-target]';
const comparisonTargets: Record<string, string> = {
  'passport-portrait': '[data-evidence="person-photo"]',
  'visa-destination': '[data-evidence="person-destination"]',
  'passport-expires': '[data-evidence="today"]',
  'visa-expires': '[data-evidence="today"]',
};

export function mountTraining(app: HTMLElement, exit: (completed: boolean) => void, finishLabel: string, fromDesk: boolean,
  audio: AudioController) {
  app.innerHTML = `<div class="training-tour">
    <div class="training-bench"></div>
    <div class="training-backdrop" aria-hidden="true"></div>
    <section class="training-tooltip" aria-labelledby="training-title">
      <header class="training-heading">
        <img src="${art('robo')}" alt="Robô da alfândega" width="56" height="56">
        <div><p id="training-progress"></p><h2 id="training-title"></h2></div>
      </header>
      <p id="training-copy" aria-live="polite"></p>
      <div class="training-actions">
        <button type="button" class="text-button" data-tour="skip">Pular</button>
        <button type="button" class="secondary" data-tour="back">Anterior</button>
        <button type="button" class="primary" data-tour="next">Próximo</button>
      </div>
    </section>
  </div>`;
  const root = app.querySelector<HTMLElement>('.training-tour')!;
  const bench = root.querySelector<HTMLElement>('.training-bench')!;
  const tooltip = root.querySelector<HTMLElement>('.training-tooltip')!;
  const title = root.querySelector('#training-title')!;
  const progress = root.querySelector('#training-progress')!;
  const copy = root.querySelector('#training-copy')!;
  const skip = root.querySelector<HTMLButtonElement>('[data-tour="skip"]')!;
  const back = root.querySelector<HTMLButtonElement>('[data-tour="back"]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-tour="next"]')!;
  const travelers = trainingTravelers();

  let index = 0;
  let stampReady = false;
  let approved = false;
  let completed = false;
  let changingTraveler = false;
  let selected: Evidence | null = null;
  let comparison = '';
  let highlight: HTMLElement | null = null;
  let companion: HTMLElement | null = null;

  function positionTooltip() {
    const rect = (companion ?? highlight)?.getBoundingClientRect();
    if (!rect) return;
    const { offsetWidth: width, offsetHeight: height } = tooltip;
    const viewport = document.documentElement;
    const margin = 12;
    const gap = 16;
    const clamp = (position: number, extent: number) => Math.max(margin, Math.min(position, extent - margin));
    let left = clamp(rect.left + (rect.width - width) / 2, viewport.clientWidth - width);
    let top: number;
    if (rect.left >= width + gap + margin) {
      left = rect.left - width - gap;
      top = rect.top + (rect.height - height) / 2;
    } else if (viewport.clientWidth - rect.right >= width + gap + margin) {
      left = rect.right + gap;
      top = rect.top + (rect.height - height) / 2;
    } else if (rect.bottom + gap + height <= viewport.clientHeight - margin) {
      top = rect.bottom + gap;
    } else if (rect.top - gap - height >= margin) {
      top = rect.top - gap - height;
    } else {
      top = viewport.clientHeight - height - margin;
    }
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${clamp(top, viewport.clientHeight - height)}px`;
  }

  function allowedControl(control: HTMLButtonElement) {
    if (!(highlight?.contains(control) || companion?.contains(control))) return false;
    const step = steps[index];
    if (approved) return control.matches(submitTarget);
    if (stampReady) return control.matches(stampTarget);
    return !!((step.action && control.matches(step.action))
      || (step.compare && control.matches(step.second ? '[data-evidence="visa-expires"], [data-evidence="today"]' : '[data-evidence]'))
      || (step.reasons && control.closest('.reason-options, .reason-heading')));
  }

  function paintDesk() {
    const step = steps[index];
    const shift = newTrainingShift();
    const candidate = travelers[Number(!!step.second)];
    const last = step.second ? recordDecision(shift, travelers, 'allow', '', 0) ?? null : null;
    shift.questioned = !!step.asked;
    shift.slots = ['passport', step.visa ? 'visa' : null];
    bench.innerHTML = desk({
      shift, candidate, total: travelers.length, reference: 'rules', noteCases: [],
      noteCaseId: null, selected, comparison, last, training: true,
      armed: step.reasons || step.submit ? 'deny' : stampReady ? 'allow' : null,
      stamped: step.submit ? 'deny' : approved ? 'allow' : null,
      reason: step.submit || (step.reasons && stampReady) ? 'expired' : '',
    });
    const target = approved ? submitTarget : stampReady ? '[data-slot="0"]' : step.target;
    highlight = bench.querySelector<HTMLElement>(target)!;
    if (step.reasons && !stampReady) (highlight as HTMLDialogElement).show();
    highlight.classList.add('training-highlight');

    const companionTarget = selected && comparisonTargets[selected.id];
    companion = companionTarget ? bench.querySelector<HTMLElement>(companionTarget) : null;
    companion?.classList.add('training-highlight');
    for (const control of bench.querySelectorAll<HTMLButtonElement>('button')) {
      if (!allowedControl(control)) control.tabIndex = -1;
    }
  }

  function focusSpotlight() {
    const target = companion ?? highlight;
    if (target && !(target instanceof HTMLDialogElement)) target.scrollIntoView({ block: 'center', behavior: 'instant' });
    positionTooltip();
    next.focus({ preventScroll: true });
  }

  function showStep(newIndex: number) {
    index = newIndex;
    stampReady = false;
    approved = false;
    selected = null;
    comparison = '';
    title.textContent = steps[index].title;
    copy.textContent = steps[index].copy + (fromDesk && index === 0 ? ' O relógio do seu turno continua correndo.' : '');
    progress.textContent = `Passo ${index + 1} de ${steps.length}`;
    back.disabled = index === 0;
    next.textContent = steps[index].submit ? 'Concluir' : 'Próximo';
    paintDesk();
    focusSpotlight();
  }

  function finish() {
    completed = true;
    bench.inert = true;
    highlight?.classList.remove('training-highlight');
    highlight = null;
    companion = null;
    tooltip.classList.add('training-finished');
    tooltip.style.removeProperty('left');
    tooltip.style.removeProperty('top');
    progress.textContent = 'Turno de treinamento';
    title.textContent = 'Treinamento concluído';
    copy.textContent = 'Bip! Agora você sabe conferir os papéis, aprovar ou recusar e registrar a decisão.';
    back.hidden = true;
    skip.hidden = true;
    next.textContent = finishLabel;
    next.focus({ preventScroll: true });
  }

  async function move(direction: -1 | 1) {
    if (changingTraveler) return;
    const step = steps[index + direction];
    if (!step) {
      if (direction === 1) finish();
      return;
    }
    if (step.second === steps[index].second) {
      showStep(index + direction);
      return;
    }
    const switchedTraveler = step.second !== steps[index].second;
    const workspace = bench.querySelector<HTMLElement>('.inspection-workspace')!;
    if (!canAnimateDesk(workspace)) {
      showStep(index + direction);
      if (switchedTraveler) audio.play('traveler-arrival');
      return;
    }

    changingTraveler = true;
    bench.inert = true;
    const dark = root.querySelector<HTMLElement>('.training-backdrop')!;
    dark.classList.add('training-changing');
    await animateDeskDeparture(workspace);
    if (!root.isConnected) return;
    changingTraveler = false;
    bench.inert = false;
    dark.classList.remove('training-changing');
    showStep(index + direction);
    animateDeskArrival(bench);
    if (switchedTraveler) audio.play('traveler-arrival');
    dark.animate([{ opacity: .5 }, { opacity: 1 }], { duration: 230, easing: 'ease-out' });
  }

  root.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    if (event.isTrusted) {
      void audio.unlock();
      const effect = button.matches('[data-open], [data-return]') ? 'paper'
        : button.matches('[data-stamp-target]') ? 'stamp-allow'
        : button.matches('[data-action="question"]') ? 'paper-request'
        : button.matches('[data-action="submit-verdict"]') ? 'decision-correct' : 'ui-click';
      audio.play(effect);
    }
    switch (button.dataset.tour) {
      case 'skip': exit(false); return;
      case 'back': void move(-1); return;
      case 'next':
        if (completed) exit(true);
        else void move(1);
        return;
    }
    if (changingTraveler || !allowedControl(button)) return;

    const step = steps[index];
    if (approved || step.submit) {
      void move(1);
    } else if (stampReady) {
      if (step.reasons) {
        void move(1);
      } else {
        approved = true;
        title.textContent = 'Devolva os papéis da Lia';
        copy.textContent = 'Devolva os papéis para registrar a aprovação e chamar a próxima viajante.';
        paintDesk();
        focusSpotlight();
      }
    } else if (step.reasons && !button.dataset.reason) {
      void move(-1);
    } else if (step.reasons && button.dataset.reason !== 'expired') {
      copy.textContent = 'O problema está na data de validade do visto. Tente escolher o motivo que corresponde a essa divergência.';
    } else if (step.reasons || button.matches('[data-stamp="allow"]')) {
      stampReady = true;
      title.textContent = 'Aplique o carimbo';
      copy.textContent = 'Clique na área marcada do passaporte. Durante o turno, você também pode arrastar o carimbo até ela.';
      paintDesk();
      focusSpotlight();
    } else if (step.compare) {
      const { evidence, kind, value, label } = button.dataset;
      const field = { id: evidence!, kind: kind!, value: value!, label: label! };
      if (selected) {
        comparison = selected.id === field.id ? '' : compareFields(selected, field);
        selected = null;
        copy.textContent = comparison || step.copy;
      } else {
        selected = field;
        copy.textContent = comparisonTargets[field.id] ? 'Agora clique no campo destacado para comparar.'
          : 'Selecione outro campo para comparar.';
      }
      paintDesk();
      focusSpotlight();
    } else {
      void move(1);
    }
  });

  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      exit(completed);
    } else if (event.key === 'Tab') {
      const controls = Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
        .filter(button => !button.disabled && !button.hidden
          && (button.dataset.tour || (!changingTraveler && button.tabIndex >= 0 && allowedControl(button))));
      const current = controls.findIndex(button => button === document.activeElement);
      const direction = event.shiftKey ? -1 : 1;
      event.preventDefault();
      controls[(current + direction + controls.length) % controls.length]?.focus();
    }
  });
  for (const type of ['dragstart', 'pointerdown', 'pointerup']) {
    root.addEventListener(type, event => event.stopPropagation());
  }

  const observer = new ResizeObserver(positionTooltip);
  observer.observe(tooltip);
  observer.observe(bench);
  window.addEventListener('scroll', positionTooltip, { passive: true });
  window.addEventListener('resize', positionTooltip);
  showStep(0);
  return () => {
    observer.disconnect();
    window.removeEventListener('scroll', positionTooltip);
    window.removeEventListener('resize', positionTooltip);
  };
}
