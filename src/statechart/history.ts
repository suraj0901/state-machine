// ---------------------------------------------------------------------------
// History — History state resolution and tracking
// ---------------------------------------------------------------------------

import type { HistoryMap, MachineDefinition, MachineEvent } from "./types.js";

/**
 * Updates the history map when exiting states.
 * For each exited compound state, records the last active child.
 *
 * @param currentHistory — the existing history map
 * @param exitedStates   — states being exited (innermost first)
 * @param def            — the machine definition (to check for compound states)
 * @returns updated history map
 */
export function updateHistory<S extends string, E extends MachineEvent, Fx, Ctx>(
    currentHistory: HistoryMap<S>,
    exitedStates: readonly S[],
    def: MachineDefinition<S, E, Fx, Ctx>,
): HistoryMap<S> {
    const updated = { ...currentHistory };

    for (let i = 0; i < exitedStates.length; i++) {
        const state = exitedStates[i];
        const parent = def.states[state]?.parent;
        // If we're exiting a state that has a parent, and that parent is a
        // compound state, then record this state as the last active child of that parent.
        if (parent !== undefined && def.states[parent as S]?.initial !== undefined) {
            updated[parent as S] = state;
        }
    }

    return updated;
}

/**
 * Resolves a history pseudo-target.
 *
 * Convention: a target ending with `.$history` is a history pseudo-state.
 * E.g., `"Moving.$history"` resolves to the last active child of `Moving`,
 * or falls back to `Moving`'s `initial` child.
 *
 * Returns the original target if it's not a history reference.
 */
export function resolveHistoryTarget<S extends string>(
    target: string,
    historyMap: HistoryMap<S>,
    getInitial: (state: S) => S | undefined,
): S {
    const HISTORY_SUFFIX = ".$history";
    if (!target.endsWith(HISTORY_SUFFIX)) {
        return target as S;
    }

    const compoundState = target.slice(0, -HISTORY_SUFFIX.length) as S;
    const historicChild = historyMap[compoundState];
    if (historicChild !== undefined) {
        return historicChild;
    }

    // Fall back to the compound state's initial child
    const initial = getInitial(compoundState);
    return initial ?? compoundState;
}
