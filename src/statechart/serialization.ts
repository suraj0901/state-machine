// ---------------------------------------------------------------------------
// Serialization — Snapshot persistence
// ---------------------------------------------------------------------------

import type { HistoryMap } from "./types.js";

/**
 * A serializable snapshot of a machine's runtime state.
 */
export type Snapshot<S extends string, Ctx> = {
    readonly state: S;
    readonly context: Ctx;
    readonly history: HistoryMap<S>;
};

/**
 * Creates a serializable snapshot from the current machine state.
 */
export function toSnapshot<S extends string, Ctx>(
    state: S,
    context: Ctx,
    history: HistoryMap<S> = {},
): Snapshot<S, Ctx> {
    return { state, context, history };
}

/**
 * Restores machine state from a snapshot.
 * Returns the individual components for use with execute().
 */
export function fromSnapshot<S extends string, Ctx>(
    snapshot: Snapshot<S, Ctx>,
): { state: S; context: Ctx; history: HistoryMap<S> } {
    return {
        state: snapshot.state,
        context: snapshot.context,
        history: snapshot.history,
    };
}

/**
 * Serializes a snapshot to a JSON string.
 */
export function snapshotToJSON<S extends string, Ctx>(
    snapshot: Snapshot<S, Ctx>,
): string {
    return JSON.stringify(snapshot);
}

/**
 * Deserializes a snapshot from a JSON string.
 */
export function snapshotFromJSON<S extends string, Ctx>(
    json: string,
): Snapshot<S, Ctx> {
    return JSON.parse(json) as Snapshot<S, Ctx>;
}
