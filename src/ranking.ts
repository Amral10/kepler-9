import { parseRankedDays } from './ranked-batch.ts';
import type { RankedDay, RankingCommand, RankingEntry, RankingMode, RankedSession } from './ranking-types.ts';

const endpoint = '/api/ranking';
export const rankingAvailable = !document.getElementById('offline-art')
  && (location.protocol === 'https:' || location.protocol === 'http:');
export const rankedTokenKey = (mode: RankingMode) => 'kepler-9-balcao-ranked-token' + (mode === 'speed' ? '-speed' : '');
export const rankedDraftKey = (mode: RankingMode) => 'kepler-9-balcao-ranked-draft' + (mode === 'speed' ? '-speed' : '');

export interface RankedDraft {
  token: string;
  deadline: number;
  days: RankedDay[];
  finalized: boolean;
}

export function readRankedDraft(storage: Storage | undefined, mode: RankingMode, token: string, deadline: number): RankedDraft | null {
  try {
    const draft = JSON.parse(storage?.getItem(rankedDraftKey(mode)) ?? 'null');
    if (!draft || draft.token !== token || draft.deadline !== deadline || typeof draft.finalized !== 'boolean') return null;
    const days = parseRankedDays(draft.days);
    return days && (!draft.finalized || days.at(-1)?.endedBy)
      ? { token, deadline, days, finalized: draft.finalized } : null;
  } catch {
    return null;
  }
}

export class RankingRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function rankingRequest<T>(mode: RankingMode, body?: RankingCommand, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(mode === 'speed' ? endpoint + '?mode=speed' : endpoint, {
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
  if (!response.ok || !result) {
    throw new RankingRequestError(result?.error ?? 'Ranking temporariamente indisponível.', response.status);
  }
  return result as T;
}

export type RankedSessionResponse = RankedSession & { token?: string };
export type Leaderboard = { entries: RankingEntry[] };
