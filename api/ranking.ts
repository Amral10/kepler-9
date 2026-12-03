import { createHash, randomBytes } from 'node:crypto';
import { neon, NeonDbError, type NeonQueryFunction } from '@neondatabase/serverless';
import { advanceRankedRun, canContinue, parseRankingCommand, rankingSeason, speedRankingSeason } from '../server/ranking-game.js';
import type { RankedRun, RankedSession, RankingMode } from '../src/ranking-types.ts';

const headers = { 'Cache-Control': 'no-store' };
const json = (value: unknown, status = 200) => Response.json(value, { status, headers });
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const bearerToken = (request: Request) =>
  /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('Authorization') ?? '')?.[1];
const maxBody = 2 * 1024 * 1024;

function rankingUnavailable(detail: string, development: boolean) {
  console.error(detail);
  return json({ error: development ? detail : 'Ranking temporariamente indisponível.' }, 503);
}

function session(run: RankedRun, revision: number, token?: string) {
  const result: RankedSession = { run, revision, canContinue: canContinue(run), serverNow: Date.now() };
  return json({ ...result, ...(token ? { token } : {}) });
}

async function leaderboard(request: Request, sql: NeonQueryFunction<false, false>, mode: RankingMode) {
  const token = bearerToken(request);
  const tokenHash = token ? hash(token) : null;
  const entries = mode === 'speed' ? await sql`
    SELECT nickname, days, correct, attended, avatar, COALESCE(token_hash = ${tokenHash}::text, false) AS "current"
    FROM (
      SELECT DISTINCT ON (lower(nickname)) nickname, days, correct, scored_at, token_hash,
        (state->>'attended')::integer AS attended, state->'avatar' AS avatar
      FROM ranking_runs
      WHERE season = ${speedRankingSeason} AND (state->>'attended')::integer > 0
      ORDER BY lower(nickname), attended DESC, correct DESC, scored_at, token_hash
    ) AS best
    ORDER BY attended DESC, correct DESC, scored_at, token_hash
    LIMIT 20
  ` : await sql`
    SELECT nickname, days, correct, avatar, COALESCE(token_hash = ${tokenHash}::text, false) AS "current"
    FROM (
      SELECT DISTINCT ON (lower(nickname)) nickname, days, correct, scored_at, token_hash, state->'avatar' AS avatar
      FROM ranking_runs
      WHERE season = ${rankingSeason} AND correct > 0
      ORDER BY lower(nickname), correct DESC, scored_at, token_hash
    ) AS best
    ORDER BY correct DESC, scored_at, token_hash
    LIMIT 20
  `;
  return json({ entries });
}

async function play(request: Request, sql: NeonQueryFunction<false, false>, mode: RankingMode) {
  const season = mode === 'speed' ? speedRankingSeason : rankingSeason;
  if (Number(request.headers.get('Content-Length')) > maxBody) return json({ error: 'Pedido muito grande.' }, 413);
  const raw = await request.text();
  if (raw.length > maxBody) return json({ error: 'Pedido muito grande.' }, 413);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ error: 'Pedido inválido.' }, 400);
  }
  const move = parseRankingCommand(input);
  if (!move) return json({ error: 'Confira o perfil do personagem ou a ação e tente novamente.' }, 400);

  if (move.action === 'create') {
    const token = randomBytes(32).toString('base64url');
    const run: RankedRun = {
      nickname: move.nickname, seed: randomBytes(4).readUInt32BE(), days: 0, correct: 0, shift: null,
      ...(move.avatar ? { avatar: move.avatar } : {}),
      ...(mode === 'speed' ? { mode, attended: 0 } : {}),
    };
    await sql`
      INSERT INTO ranking_runs (token_hash, season, nickname, state)
      VALUES (${hash(token)}, ${season}, ${run.nickname}, ${JSON.stringify(run)}::jsonb)
    `;
    return session(run, 0, token);
  }

  const token = bearerToken(request);
  if (!token) return json({ error: 'Sessão ranqueada indisponível.' }, 401);
  const tokenHash = hash(token);
  const [row] = await sql`
    SELECT state, revision FROM ranking_runs WHERE token_hash = ${tokenHash} AND season = ${season}
  `;
  if (!row) return json({ error: 'Sessão ranqueada indisponível.' }, 404);
  const { state, revision } = row as { state: RankedRun; revision: number };
  const conflict = () => json({ error: 'O turno já mudou. Sincronize para continuar.' }, 409);
  if (move.action === 'finish-batch' && state.buffered && state.shift?.end) return session(state, revision);
  if (move.action !== 'sync' && revision !== move.revision) return conflict();
  const updated = advanceRankedRun(state, move, Date.now());
  if (!updated) return conflict();
  if (updated === state) return session(state, revision);

  const [saved] = await sql`
    UPDATE ranking_runs SET state = ${JSON.stringify(updated)}::jsonb, nickname = ${updated.nickname},
      scored_at = CASE WHEN days <> ${updated.days} OR correct <> ${updated.correct}
        OR COALESCE((state->>'attended')::integer, 0) <> ${updated.attended ?? 0} THEN now() ELSE scored_at END,
      days = ${updated.days}, correct = ${updated.correct}, revision = revision + 1
    WHERE token_hash = ${tokenHash} AND season = ${season} AND revision = ${revision}
    RETURNING revision
  `;
  return saved ? session(updated, revision + 1) : conflict();
}

export async function handleRanking(request: Request, connection: string | undefined, development: boolean) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, POST' } });
  }
  const unavailable = (detail: string) => rankingUnavailable(detail, development);
  if (!connection) return unavailable('A API do ranking não recebeu DATABASE_URL. Confira o .env da raiz e reinicie o servidor.');
  try {
    const mode = new URL(request.url).searchParams.get('mode') === 'speed' ? 'speed' : 'infinite';
    const sql = neon(connection, { fetchOptions: { signal: AbortSignal.timeout(8000) } });
    return await (request.method === 'GET' ? leaderboard(request, sql, mode) : play(request, sql, mode));
  } catch (error) {
    if (error instanceof NeonDbError) {
      if (error.code === '42P01') {
        return unavailable('A tabela do ranking não existe neste banco. Execute server/ranking.sql no banco indicado em DATABASE_URL.');
      }
      if (error.code === '28P01' || error.code === '28000') {
        return unavailable('O Neon recusou as credenciais do ranking. Confira a URL em DATABASE_URL.');
      }
      if (error.sourceError) {
        return unavailable('O servidor não conseguiu alcançar o Neon. Confira a conexão de rede com o banco.');
      }
    }
    return unavailable('Falha ao consultar o banco do ranking.');
  }
}

export default {
  fetch(request: Request) {
    const development = (process.env.VERCEL_ENV ?? process.env.NODE_ENV) === 'development';
    return handleRanking(request, process.env.DATABASE_URL, development);
  },
};
