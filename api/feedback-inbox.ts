import { createHash, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import type { FeedbackEntry } from '../src/feedback-fields.js';

const headers = { 'Cache-Control': 'no-store' };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers });
const digest = (value: string) => createHash('sha256').update(value).digest();
const pageSize = 25;

export async function handleFeedbackInbox(request: Request, connection: string | undefined, token: string | undefined) {
  if (request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET' } });
  }
  const unavailable = () => json({ error: 'A consulta de feedbacks está temporariamente indisponível.' }, 503);
  if (!token) return unavailable();
  const authorization = request.headers.get('Authorization') ?? '';
  if (!timingSafeEqual(digest(authorization), digest(`Bearer ${encodeURIComponent(token)}`))) {
    return json({ error: 'Senha de acesso incorreta.' }, 401);
  }

  const before = new URL(request.url).searchParams.get('antes');
  if (before !== null && !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(before)) {
    return json({ error: 'Não foi possível localizar essa página de feedbacks.' }, 400);
  }
  if (!connection) return unavailable();
  try {
    const sql = neon(connection, { fetchOptions: { signal: AbortSignal.timeout(8000) } });
    const rows = await sql`
      SELECT id, category, subject, message, email, created_at AS "createdAt"
      FROM player_feedback
      WHERE ${before}::uuid IS NULL OR (created_at, id) < (
        SELECT created_at, id FROM player_feedback WHERE id = ${before}::uuid
      )
      ORDER BY created_at DESC, id DESC
      LIMIT ${pageSize + 1}
    ` as FeedbackEntry[];
    const entries = rows.slice(0, pageSize);
    return json({ entries, next: rows.length > pageSize ? entries.at(-1)?.id : null });
  } catch {
    console.error('Falha ao consultar feedbacks. Confira DATABASE_URL e a tabela player_feedback.');
    return unavailable();
  }
}

export default {
  fetch(request: Request) {
    return handleFeedbackInbox(request, process.env.DATABASE_URL, process.env.FEEDBACK_ADMIN_TOKEN);
  },
};
