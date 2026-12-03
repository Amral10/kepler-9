import type { RankingCommand, RankingEntry, RankedSession } from './ranking-types.ts';

const endpoint = '/api/ranking';
export const rankingAvailable = !document.getElementById('offline-art')
  && (location.protocol === 'https:' || location.protocol === 'http:');
export const rankedTokenKey = 'kepler-9-balcao-ranked-token';

export async function rankingRequest<T>(body?: RankingCommand, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new Error('Sem conexão com o ranking. Tente novamente.');
  }
  const result = await response.json().catch(() => null);
  if (!result && import.meta.env.DEV) {
    throw new Error('A API do ranking não respondeu neste endereço. Inicie o projeto com npm run dev e abra a URL indicada.');
  }
  if (!response.ok || !result) throw new Error(result?.error ?? 'Ranking temporariamente indisponível.');
  return result as T;
}

export type RankedSessionResponse = RankedSession & { token?: string };
export type Leaderboard = { entries: RankingEntry[] };
