import type { Reason } from './cases.ts';
import type { Shift, Verdict } from './game.ts';
import type { RankingAvatar } from './ranking-avatar.ts';

export type RankingMode = 'infinite' | 'speed';

export interface RankingProfile {
  nickname: string;
  avatar?: RankingAvatar | null;
}

export interface RankingEntry extends RankingProfile {
  days: number;
  correct: number;
  attended?: number;
  current?: boolean;
}

export interface RankedRun extends RankingEntry {
  mode?: RankingMode;
  seed: number;
  shift: Shift | null;
  buffered?: true;
  pauses?: { startedAt: number; from: number; until?: number }[];
}

export interface RankedSession {
  revision: number;
  serverNow: number;
  canContinue: boolean;
  run: RankedRun;
}

export interface RankedVerdict {
  candidate: string;
  verdict: Verdict;
  reason: Reason | '';
  questioned: boolean;
}

export interface RankedDay {
  startedAt: number;
  decisions: (RankedVerdict & { at: number })[];
  endedBy: 'time' | 'closed' | 'suspended' | null;
  closedAt?: number;
}

export type RankingMove =
  | { action: 'sync' }
  | ({ action: 'profile'; avatar: RankingAvatar } & RankingProfile)
  | { action: 'begin' }
  | { action: 'start-batch' }
  | { action: 'pause'; startedAt: number }
  | { action: 'resume'; startedAt: number }
  | { action: 'finish-batch'; days: RankedDay[] }
  | { action: 'close' }
  | ({ action: 'decision' } & RankedVerdict);

export type RankingCommand =
  | ({ action: 'create' } & RankingProfile)
  | { action: 'sync' }
  | (Exclude<RankingMove, { action: 'sync' }> & { revision: number });
