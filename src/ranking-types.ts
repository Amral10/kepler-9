import type { Reason } from './cases.ts';
import type { Shift, Verdict } from './game.ts';

export interface RankingEntry {
  nickname: string;
  days: number;
  correct: number;
}

export interface RankedRun extends RankingEntry {
  seed: number;
  shift: Shift | null;
}

export interface RankedSession {
  revision: number;
  serverNow: number;
  canContinue: boolean;
  run: RankedRun;
}

export type RankingMove =
  | { action: 'sync' }
  | { action: 'begin' }
  | { action: 'close' }
  | { action: 'decision'; candidate: string; verdict: Verdict; reason: Reason | ''; questioned: boolean };

export type RankingCommand =
  | { action: 'create'; nickname: string }
  | { action: 'sync' }
  | (Exclude<RankingMove, { action: 'sync' }> & { revision: number });
