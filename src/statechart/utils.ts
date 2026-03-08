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
        current = def.states[current]?.parent as S | undefined;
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
            current = def.states[current]!.initial! as S;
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
        current = def.states[current]?.parent as S | undefined;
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
        current = def.states[current]?.parent as S | undefined;
    }
    // Reverse so we enter outermost first
    return path.reverse();
}

/**
 * Symbol used to cache the normalized (flattened) version of a machine map.
 * This ensures the flattening overhead is only paid once per machine reference.
 */
const NORMALIZED = Symbol("NORMALIZED");

export function normalizeMachine<S extends string, E extends MachineEvent, Fx, Ctx>(
    def: MachineDefinition<S, E, Fx, Ctx>,
): MachineDefinition<S, E, Fx, Ctx> {
    // If already normalized, short-circuit
    if ((def as any)[NORMALIZED]) {
        return def;
    }

    const flatStates: Record<string, StateNode<S, E, Fx, Ctx>> = {};

    function flatten(
        nodeName: string,
        node: StateNode<S, E, Fx, Ctx>,
        explicitParent?: string
    ) {
        // Deep clone the node to avoid mutating the original definition
        const clone = { ...node };

        // 1. Resolve parent
        const parent = clone.parent ?? explicitParent;
        if (parent !== undefined) {
            (clone as any).parent = parent; // Cast to bypass readonly
        }

        // 2. Add to flat map
        flatStates[nodeName] = clone;

        // 3. Process nested states if they exist
        if (clone.states) {
            for (const [childLocalName, childNode] of Object.entries(clone.states)) {
                if (!childNode) continue;
                // Construct absolute name if not already prefixed
                const isPrefixed = childLocalName.startsWith(`${nodeName}.`);
                const childFullName = isPrefixed ? childLocalName : `${nodeName}.${childLocalName}`;
                
                // If the `initial` property uses the short relative name, rewrite it to absolute
                if (clone.initial === childLocalName) {
                    (clone as any).initial = childFullName;
                }

                flatten(childFullName, childNode, nodeName);
            }
            // Remove the nested `states` property from the flattened node
            delete (clone as any).states;
        }
    }

    // Flatten all root states
    for (const [stateName, stateNode] of Object.entries(def.states)) {
        flatten(stateName, stateNode as StateNode<S, E, Fx, Ctx>);
    }

    const normalizedDef: MachineDefinition<S, E, Fx, Ctx> = {
        ...def,
        states: flatStates as any,
    };

    // Cache it to avoid repeated work
    Object.defineProperty(normalizedDef, NORMALIZED, {
        value: true,
        enumerable: false, // Don't expose this in keys/logging
    });

    return normalizedDef;
}
