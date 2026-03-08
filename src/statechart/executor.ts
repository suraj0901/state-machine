// ---------------------------------------------------------------------------
// Executor — Pure execute() function
// ---------------------------------------------------------------------------

import type {
    HistoryMap,
    MachineDefinition,
    MachineEvent,
    StateNode,
    Transition,
    TransitionConfig,
    TransitionResult,
} from "./types.js";
import { getAncestors, getEntryPath, getExitPath, getLCA, resolveToLeaf, normalizeMachine } from "./utils.js";
import { resolveHistoryTarget, updateHistory } from "./history.js";

/**
 * Finds a matching transition by walking the parent chain.
 * Returns the first matching transition and the state it was found on.
 */
function findTransition<S extends string, E extends MachineEvent, Fx, Ctx>(
    def: MachineDefinition<S, E, Fx, Ctx>,
    state: S,
    event: E,
    ctx: Ctx,
): { transition: Transition<S, E, Fx, Ctx>; foundOn: S } | null {
    let current: S | undefined = state;

    while (current !== undefined) {
        const stateNode: StateNode<S, E, Fx, Ctx> | undefined = def.states[current];
        const transitionConfig = stateNode?.on?.[event.type as E["type"]] as
            | TransitionConfig<S, E, Fx, Ctx>
            | undefined;

        if (transitionConfig !== undefined) {
            // Support both single transition and array of guarded transitions
            const candidates = Array.isArray(transitionConfig)
                ? transitionConfig
                : [transitionConfig];

            for (const candidate of candidates) {
                // Evaluate guard if present
                if (candidate.guard === undefined || candidate.guard(event, ctx)) {
                    return { transition: candidate, foundOn: current };
                }
            }
        }

        // Walk up the parent chain
        current = stateNode?.parent as S | undefined;
    }

    return null;
}

/**
 * Pure state machine executor.
 *
 * Given a machine definition, the current state, an event, and optionally
 * the current context and history map — returns the next state, collected
 * effects, updated context, and updated history.
 *
 * This function is referentially transparent: same inputs → same outputs.
 * It never performs side effects.
 */
export function execute<S extends string, E extends MachineEvent, Fx, Ctx>(
    rawDef: MachineDefinition<S, E, Fx, Ctx>,
    current: S,
    event: E,
    ctx: Ctx,
    history: HistoryMap<S> = {},
): TransitionResult<S, Fx, Ctx> {
    const def = normalizeMachine(rawDef);
    // 1. Find a matching transition (walking parent chain for hierarchy)
    const match = findTransition(def, current, event, ctx);

    // No matching transition — event is ignored
    if (match === null) {
        return { next: current, effects: [], context: ctx, history };
    }

    const { transition } = match;

    // 2. Resolve history pseudo-targets (e.g., "Moving.$history")
    const rawTarget = resolveHistoryTarget<S>(
        transition.target,
        history,
        (s) => def.states[s]?.initial as S | undefined,
    );

    // 3. Resolve compound states to their leaf initial child
    const resolvedTarget = resolveToLeaf(def, rawTarget, history);

    // 4. Compute LCA for correct exit/entry ordering
    //    When source and target share no common ancestor in the state map
    //    (both are root-level), use a sentinel that no state matches so that
    //    exit/entry paths include every state from source/target up to root.
    const ROOT_SENTINEL = "__ROOT__" as S;
    const lca = current === resolvedTarget
        ? current  // self-transition: LCA is the state itself
        : getLCA(def, current, resolvedTarget) ?? ROOT_SENTINEL;

    // 5. Collect exit effects (innermost → outermost, up to LCA)
    const exitPath = getExitPath(def, current, lca);
    const exitEffects: Fx[] = [];
    for (const state of exitPath) {
        const exitFx = def.states[state]?.exit;
        if (exitFx) {
            exitEffects.push(...exitFx);
        }
    }

    // 6. Update history for exited compound states
    const updatedHistory = updateHistory(history, exitPath, def);

    // 7. Collect transition effects
    const transitionEffects: Fx[] = transition.effects
        ? [...transition.effects]
        : [];

    // 8. Collect entry effects (outermost → innermost, from LCA to target)
    const entryPath = getEntryPath(def, resolvedTarget, lca);
    const entryEffects: Fx[] = [];
    for (const state of entryPath) {
        const entryFx = def.states[state]?.entry;
        if (entryFx) {
            entryEffects.push(...entryFx);
        }
    }

    // 9. Merge all effects in order: exit → transition → entry
    const effects: Fx[] = [...exitEffects, ...transitionEffects, ...entryEffects];

    // 10. Update context via reduce if present
    const nextCtx = transition.reduce ? transition.reduce(ctx, event) : ctx;

    return {
        next: resolvedTarget,
        effects,
        context: nextCtx,
        history: updatedHistory,
    };
}

/**
 * Resolves the initial state of a machine definition to its leaf state.
 * Useful for getting the starting state when first creating a machine.
 */
export function getInitialState<S extends string, E extends MachineEvent, Fx, Ctx>(
    rawDef: MachineDefinition<S, E, Fx, Ctx>,
): S {
    const def = normalizeMachine(rawDef);
    return resolveToLeaf(def, def.initial as S);
}
