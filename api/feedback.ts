import { neon } from '@neondatabase/serverless';
import { feedbackCategories, feedbackLimits } from '../src/feedback-fields.js';

const headers = { 'Cache-Control': 'no-store' };
const maxBody = 24 * 1024;
const json = (value: unknown, status = 200) => Response.json(value, { status, headers });

function parseFeedback(input: unknown) {
  if (!input || typeof input !== 'object') return null;
  const { id, category, subject, message, email } = input as Record<string, unknown>;
  if (typeof id !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id)
    || typeof category !== 'string' || !Object.hasOwn(feedbackCategories, category)
    || typeof subject !== 'string' || !subject.trim() || subject.length > feedbackLimits.subject
    || typeof message !== 'string' || !message.trim() || message.length > feedbackLimits.message
    || typeof email !== 'string' || email.length > feedbackLimits.email
    || (email.trim() && !/^[^\s@]+@[^\s@]+$/.test(email.trim()))
    || [subject, message, email].some(value => value.includes('\0'))) return null;

  return { id, category, subject: subject.trim(), message: message.trim(), email: email.trim() || null };
}

async function readFeedback(request: Request) {
  if (!request.body) return json({ error: 'Envie os dados do formulário.' }, 400);
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let raw = '';
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength;
      if (size > maxBody) {
        void reader.cancel().catch(() => {});
        return json({ error: 'A mensagem é muito grande.' }, 413);
      }
      raw += decoder.decode(chunk.value, { stream: true });
    }
    return parseFeedback(JSON.parse(raw + decoder.decode()))
      ?? json({ error: 'Confira a categoria, o assunto, a mensagem e o e-mail.' }, 400);
  } catch {
    return json({ error: 'O formulário enviado é inválido.' }, 400);
  } finally {
    reader.releaseLock();
  }
}

export async function handleFeedback(request: Request, connection: string | undefined) {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } });
  }
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    return json({ error: 'Envie o feedback pela página do jogo.' }, 403);
  }
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'Envie os dados pelo formulário de feedback.' }, 415);
  }
  if (Number(request.headers.get('Content-Length')) > maxBody) {
    return json({ error: 'A mensagem é muito grande.' }, 413);
  }

  const feedback = await readFeedback(request);
  if (feedback instanceof Response) return feedback;
  const unavailable = () => json({ error: 'O envio está temporariamente indisponível. Tente novamente.' }, 503);
  if (!connection) return unavailable();
  try {
    const sql = neon(connection, { fetchOptions: { signal: AbortSignal.timeout(8000) } });
    await sql`
      INSERT INTO player_feedback (id, category, subject, message, email)
      VALUES (${feedback.id}, ${feedback.category}, ${feedback.subject}, ${feedback.message}, ${feedback.email})
      ON CONFLICT (id) DO NOTHING
    `;
    return json({ received: true }, 201);
  } catch {
    console.error('Falha ao gravar feedback. Confira DATABASE_URL e a tabela player_feedback.');
    return unavailable();
  }
}

export default {
  fetch(request: Request) {
    return handleFeedback(request, process.env.DATABASE_URL);
  },
};
