import { feedbackCategories, feedbackLimits } from './feedback-fields.ts';

export function mountFeedback(root: HTMLElement) {
  const online = !document.getElementById('offline-art')
    && (location.protocol === 'https:' || location.protocol === 'http:');
  document.title = 'Feedback | Alfândega Kepler-9';
  root.innerHTML = `<main id="conteudo" class="feedback-page scene-page" tabindex="-1">
    <a class="text-button feedback-back" href="?">← Voltar ao início</a>
    <section class="feedback-panel" aria-labelledby="feedback-title">
      <h1 id="feedback-title">Feedback</h1>
      <p class="muted">Relate um problema, sugira um recurso ou conte como foi jogar.</p>
      ${online ? `<form id="feedback-form" action="/api/feedback" method="post">
        <fieldset class="feedback-fields">
          <label for="feedback-category">Categoria
            <select id="feedback-category" name="category" required>
              <option value="">Selecione uma categoria</option>
              ${Object.entries(feedbackCategories).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
            </select>
          </label>
          <label for="feedback-subject">Assunto
            <input id="feedback-subject" name="subject" maxlength="${feedbackLimits.subject}" required>
          </label>
          <label for="feedback-message">Mensagem
            <textarea id="feedback-message" name="message" rows="5" maxlength="${feedbackLimits.message}" required aria-describedby="feedback-hint"></textarea>
            <small id="feedback-hint">Ao relatar um problema, informe em qual modo aconteceu e como reproduzi-lo.</small>
          </label>
          <label for="feedback-email">E-mail para retorno <small>(opcional)</small>
            <input id="feedback-email" name="email" type="email" autocomplete="email" maxlength="${feedbackLimits.email}">
          </label>
          <button class="primary" type="submit">Enviar feedback</button>
        </fieldset>
      </form>
      <p id="feedback-status" role="status"></p>` : '<p class="feedback-offline">Abra a versão online do jogo para enviar seu feedback.</p>'}
    </section>
  </main>`;

  const form = root.querySelector<HTMLFormElement>('#feedback-form');
  if (!form) return;
  const fields = form.querySelector('fieldset')!;
  const status = root.querySelector<HTMLElement>('#feedback-status')!;
  let pending: { id: string; content: string } | undefined;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (fields.disabled) return;

    const data = new FormData(form);
    const payload = {
      category: String(data.get('category')).trim(),
      subject: String(data.get('subject')).trim(),
      message: String(data.get('message')).trim(),
      email: String(data.get('email')).trim(),
    };
    if (!payload.subject || !payload.message) {
      status.className = 'error';
      status.textContent = 'Preencha o assunto e a mensagem.';
      form.querySelector<HTMLElement>(payload.subject ? '#feedback-message' : '#feedback-subject')?.focus();
      return;
    }

    fields.disabled = true;
    status.className = '';
    status.textContent = 'Enviando feedback…';
    try {
      const content = JSON.stringify(payload);
      if (pending?.content !== content) pending = { id: crypto.randomUUID(), content };
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, id: pending.id }),
        signal: AbortSignal.timeout(12000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.received !== true) {
        throw new Error(typeof result?.error === 'string' ? result.error : 'O envio falhou. Tente novamente.');
      }
      form.reset();
      pending = undefined;
      status.className = 'success-text';
      status.textContent = 'Feedback recebido. Obrigado por escrever!';
    } catch (error) {
      status.className = 'error';
      status.textContent = error instanceof Error && error.name === 'Error'
        ? error.message : 'O envio falhou. Confira sua conexão e tente novamente.';
    } finally {
      fields.disabled = false;
    }
  });
}
