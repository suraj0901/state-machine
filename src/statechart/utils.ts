// ---------------------------------------------------------------------------
// Utils — Hierarchy helpers and type guards
// ---------------------------------------------------------------------------

import type { MachineDefinition, MachineEvent, StateNode } from "./types.js";

/**
 * Returns the ancestor chain from `state` up to (and including) the root.
 * The first element is `state` itself.
 *
 * Example: for state C with parent B, parent A (root):
 *   getAncestors(def, "C") → ["C", "B", "A"]
 */
export function getAncestors<S extends string, E extends MachineEvent, Fx, Ctx>(
    def: MachineDefinition<S, E, Fx, Ctx>,
    state: S,
): S[] {
    const ancestors: S[] = [];
    let current: S | undefined = state;
    while (current !== undefined) {
        ancestors.push(current);
        current = def.states[current]?.parent;
    }
    return ancestors;
}

/**
 * Finds the Lowest Common Ancestor (LCA) of two states.
 * Returns the LCA state name, or undefined if they share no ancestor
 * (which shouldn't happen in a well-formed machine).
 */
export function getLCA<S extends string, E extends MachineEvent, Fx, Ctx>(
    def: MachineDefinition<S, E, Fx, Ctx>,
    source: S,
    target: S,
): S | undefined {
    const sourceAncestors = new Set(getAncestors(def, source));
    const targetChain = getAncestors(def, target);
    for (const ancestor of targetChain) {
        if (sourceAncestors.has(ancestor)) {
            return ancestor;
        }
    }
    return undefined;
}

/**
 * Resolves a state to its deepest initial child.
 * If a state has an `initial` property, recursively follow it.
 * Returns the leaf state.
 *
 * Supports optional history resolution: if a historyMap entry exists for a
 * compound state, it takes precedence over the `initial` property.
 */
export function resolveToLeaf<S extends string, E extends MachineEvent, Fx, Ctx>(
    def: MachineDefinition<S, E, Fx, Ctx>,
    state: S,
    historyMap?: Partial<Record<S, S>>,
): S {
    let current = state;
    while (def.states[current]?.initial !== undefined) {
        const historicChild = historyMap?.[current];
        if (historicChild !== undefined) {
            current = historicChild;
        } else {
            current = def.states[current].initial!;
        }
    }
    return current;
}

/**
 * Returns true if the state node is a compound state (has an `initial` child).
 */
export function isCompoundState<S extends string, E extends MachineEvent, Fx, Ctx>(
    node: StateNode<S, E, Fx, Ctx>,
): boolean {
    return node.initial !== undefined;
}

/**
 * Returns true if the state node is atomic (has no children).
 */
export function isAtomicState<S extends string, E extends MachineEvent, Fx, Ctx>(
    node: StateNode<S, E, Fx, Ctx>,
): boolean {
    return node.initial === undefined;
}

/**
 * Collects states to exit when transitioning from source to a given LCA.
 * Returns states from source UP TO (but not including) the LCA.
 */
export function getExitPath<S extends string, E extends MachineEvent, Fx, Ctx>(
    def: MachineDefinition<S, E, Fx, Ctx>,
    source: S,
    lca: S,
): S[] {
    const path: S[] = [];
    let current: S | undefined = source;
    while (current !== undefined && current !== lca) {
        path.push(current);
        current = def.states[current]?.parent;
    }
    return path;
}

/**
 * Collects states to enter when transitioning from a given LCA to target.
 * Returns states from just below the LCA DOWN TO the target (inclusive).
 * The result is ordered from outermost to innermost.
 */
export function getEntryPath<S extends string, E extends MachineEvent, Fx, Ctx>(
    def: MachineDefinition<S, E, Fx, Ctx>,
    target: S,
    lca: S,
): S[] {
    const path: S[] = [];
    let current: S | undefined = target;
    while (current !== undefined && current !== lca) {
        path.push(current);
        current = def.states[current]?.parent;
    }
    // Reverse so we enter outermost first
    return path.reverse();
}
