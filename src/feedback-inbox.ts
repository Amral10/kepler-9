import { feedbackCategories, type FeedbackEntry } from './feedback-fields.ts';
import { escape } from './view.ts';

interface FeedbackPage {
  entries: FeedbackEntry[];
  next: string | null;
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });

function entryCard(entry: FeedbackEntry) {
  return `<li><article class="feedback-entry">
    <div class="feedback-entry-meta">
      <span>${escape(feedbackCategories[entry.category] ?? 'Outro comentário')}</span>
      <time datetime="${escape(entry.createdAt)}">${dateFormat.format(new Date(entry.createdAt))}</time>
    </div>
    <h2>${escape(entry.subject)}</h2>
    <p class="feedback-entry-message">${escape(entry.message)}</p>
    ${entry.email ? `<p class="feedback-entry-email">E-mail para retorno <strong>${escape(entry.email)}</strong></p>` : ''}
  </article></li>`;
}

export function mountFeedbackInbox(root: HTMLElement) {
  document.title = 'Feedbacks recebidos | Alfândega Kepler-9';
  root.innerHTML = `<main id="conteudo" class="feedback-page scene-page" tabindex="-1">
    <section class="feedback-panel feedback-inbox" aria-labelledby="inbox-title">
      <div class="feedback-inbox-heading">
        <h1 id="inbox-title">Feedbacks recebidos</h1>
        <button type="button" class="text-button" id="inbox-lock" hidden>Sair</button>
      </div>
      <form id="inbox-login" method="post" class="feedback-fields">
        <label for="inbox-password">Senha de acesso
          <input id="inbox-password" type="password" autocomplete="current-password" required>
        </label>
        <button type="submit" class="primary">Entrar</button>
      </form>
      <p id="inbox-status" role="status"></p>
      <ul id="inbox-entries" class="feedback-inbox-entries" aria-label="Relatos dos jogadores"></ul>
      <button type="button" class="secondary" id="inbox-more" hidden>Carregar mais</button>
    </section>
  </main>`;

  const login = root.querySelector<HTMLFormElement>('#inbox-login')!;
  const password = root.querySelector<HTMLInputElement>('#inbox-password')!;
  const enter = login.querySelector('button')!;
  const status = root.querySelector<HTMLElement>('#inbox-status')!;
  const entries = root.querySelector<HTMLUListElement>('#inbox-entries')!;
  const more = root.querySelector<HTMLButtonElement>('#inbox-more')!;
  const lock = root.querySelector<HTMLButtonElement>('#inbox-lock')!;
  let token = '';
  let next: string | null = null;
  let pending: AbortController | undefined;

  function closeInbox(restoreFocus = true) {
    token = '';
    next = null;
    password.value = '';
    entries.replaceChildren();
    login.hidden = false;
    lock.hidden = more.hidden = true;
    status.textContent = '';
    enter.disabled = false;
    if (restoreFocus) password.focus();
  }

  async function load(credential: string, before: string | null = null) {
    const request = new AbortController();
    pending = request;
    enter.disabled = more.disabled = lock.disabled = true;
    status.className = '';
    status.textContent = 'Carregando feedbacks…';
    try {
      const query = before ? `?antes=${encodeURIComponent(before)}` : '';
      const response = await fetch(`/api/feedback-inbox${query}`, {
        headers: { Authorization: `Bearer ${encodeURIComponent(credential)}` },
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      });
      const result = await response.json().catch(() => null);
      if (request.signal.aborted) return;
      if (!response.ok || !Array.isArray(result?.entries)) {
        if (response.status === 401 && token) closeInbox();
        throw new Error(typeof result?.error === 'string' ? result.error : 'Não foi possível carregar os feedbacks.');
      }
      const page: FeedbackPage = result;
      entries.insertAdjacentHTML('beforeend', page.entries.map(entryCard).join(''));
      token = credential;
      next = page.next;
      login.reset();
      login.hidden = true;
      lock.hidden = false;
      more.hidden = !next;
      status.textContent = entries.children.length ? `${entries.children.length} feedbacks exibidos.` : 'Nenhum feedback recebido ainda.';
    } catch (error) {
      if (request.signal.aborted) return;
      status.className = 'error';
      status.textContent = error instanceof Error && error.name === 'Error'
        ? error.message : 'Não foi possível carregar os feedbacks. Tente novamente.';
    } finally {
      if (pending === request) {
        pending = undefined;
        enter.disabled = more.disabled = lock.disabled = false;
      }
    }
  }

  login.addEventListener('submit', event => {
    event.preventDefault();
    if (!enter.disabled) void load(password.value);
  });
  more.addEventListener('click', () => {
    if (next) void load(token, next);
  });
  lock.addEventListener('click', () => closeInbox());
  window.addEventListener('pagehide', () => {
    pending?.abort();
    closeInbox(false);
  });
}
