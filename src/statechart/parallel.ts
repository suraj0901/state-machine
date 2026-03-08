// ---------------------------------------------------------------------------
// Parallel — Composition of independent machines
// ---------------------------------------------------------------------------

import type {
    HistoryMap,
    MachineDefinition,
    MachineEvent,
    TransitionResult,
} from "./types.js";
import { execute } from "./executor.js";

/**
 * Result of executing an event against multiple parallel machines.
 */
export type ParallelResult<Fx> = {
    readonly results: readonly TransitionResult<string, Fx, unknown>[];
    readonly effects: readonly Fx[];
};

/**
 * A parallel region: bundles a machine definition with its current runtime state.
 */
export type ParallelRegion<E extends MachineEvent, Fx> = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    readonly definition: MachineDefinition<any, E, Fx, any>;
    readonly state: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    readonly context: any;
    readonly history?: HistoryMap<string>;
};

/**
 * Runs the same event against N independent machines (parallel regions).
 *
 * Each machine maintains its own state, context, and history.
 * Effects from all regions are flattened into a single ordered list.
 *
 * @param regions — array of parallel regions (machine + its current state)
 * @param event   — the event to dispatch to all machines
 * @returns combined results and flattened effects
 */
export function executeParallel<E extends MachineEvent, Fx>(
    regions: readonly ParallelRegion<E, Fx>[],
    event: E,
): ParallelResult<Fx> {
    const results: TransitionResult<string, Fx, unknown>[] = [];
    const allEffects: Fx[] = [];

    for (const region of regions) {
        const result = execute(
            region.definition,
            region.state,
            event,
            region.context,
            region.history ?? {},
        );
        results.push(result);
        allEffects.push(...result.effects);
    }

    return { results, effects: allEffects };
}
