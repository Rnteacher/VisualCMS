/**
 * editor-history — pure undo/redo history for the visual editor (Phase E2).
 *
 * Snapshot model over the canonical `GridPageLayout` (generic `T` here so it is
 * trivially testable). The editor hook holds one `HistoryState<GridPageLayout>`;
 * `present` is the live layout. Every layout mutation commits a new snapshot;
 * undo/redo walk the stack.
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew. The hook wires this
 * to a `useReducer`; this module owns all the history rules so they are unit
 * tested in isolation.
 *
 * Design choices:
 *   - Snapshot (not command) — layouts are small serialisable JSON; snapshots
 *     are simpler and impossible to get subtly wrong vs. inverse commands.
 *   - Bounded depth (`HISTORY_LIMIT`) — old snapshots drop off the bottom.
 *   - Coalescing — rapid commits sharing a `coalesceKey` within
 *     `COALESCE_WINDOW_MS` collapse into ONE undo step (text typing, slider
 *     drags, a continuous canvas drag).
 */

export const HISTORY_LIMIT = 100;
export const COALESCE_WINDOW_MS = 600;

export type HistoryState<T> = {
  /** Older snapshots, oldest first. The top (last) is the immediate undo target. */
  past: T[];
  /** The live value. */
  present: T;
  /** Redo snapshots, nearest-first. */
  future: T[];
  /** Coalesce key of the last commit (null after undo/redo/reset). */
  lastCoalesceKey: string | null;
  /** Timestamp (ms) of the last commit. */
  lastCommitAt: number;
};

export type CommitOptions = {
  /** Commits sharing this key within the window collapse into one undo step. */
  coalesceKey?: string;
  /** Injectable clock for tests; defaults to Date.now(). */
  at?: number;
  /** Override the max depth (tests). */
  limit?: number;
};

export function initHistory<T>(present: T): HistoryState<T> {
  return {
    past: [],
    present,
    future: [],
    lastCoalesceKey: null,
    lastCommitAt: 0,
  };
}

/**
 * Records a new `present`, pushing the previous one onto `past` and clearing
 * `future`. If `next` is the SAME reference as the current present, it is a
 * no-op (no spurious history entry). Coalescing replaces the present in place
 * (no new past entry) when the key matches the previous commit within the
 * window and there is already at least one undoable entry.
 */
export function commitHistory<T>(
  state: HistoryState<T>,
  next: T,
  options: CommitOptions = {},
): HistoryState<T> {
  if (next === state.present) return state;

  const at = options.at ?? Date.now();
  const limit = options.limit ?? HISTORY_LIMIT;
  const key = options.coalesceKey ?? null;

  const canCoalesce =
    key !== null &&
    key === state.lastCoalesceKey &&
    state.past.length > 0 &&
    at - state.lastCommitAt <= COALESCE_WINDOW_MS;

  if (canCoalesce) {
    return {
      past: state.past,
      present: next,
      future: [],
      lastCoalesceKey: key,
      lastCommitAt: at,
    };
  }

  const past = [...state.past, state.present];
  // Drop the oldest entries beyond the limit.
  const trimmed =
    past.length > limit ? past.slice(past.length - limit) : past;

  return {
    past: trimmed,
    present: next,
    future: [],
    lastCoalesceKey: key,
    lastCommitAt: at,
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
    lastCoalesceKey: null,
    lastCommitAt: 0,
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const nextPresent = state.future[0];
  return {
    past: [...state.past, state.present],
    present: nextPresent,
    future: state.future.slice(1),
    lastCoalesceKey: null,
    lastCommitAt: 0,
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}
