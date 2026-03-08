// ---------------------------------------------------------------------------
// Service — Stateful wrapper for Node.js / imperative usage
// ---------------------------------------------------------------------------

import type {
    HistoryMap,
    MachineDefinition,
    MachineEvent,
    TransitionResult,
} from "./types.js";
import { execute, getInitialState } from "./executor.js";
import { normalizeMachine } from "./utils.js";

/**
 * Listener callback for state changes.
 */
export type ServiceListener<S extends string, Fx, Ctx> = (
    result: TransitionResult<S, Fx, Ctx>,
) => void;

/**
 * Effect handler: receives an effect descriptor and executes the side effect.
 */
export type EffectHandler<Fx> = (effect: Fx) => void | Promise<void>;

/**
 * A stateful service wrapping a machine definition.
 * Manages current state, context, and history internally.
 * Provides `send()` to dispatch events and `subscribe()` to observe changes.
 */
export interface Service<S extends string, E extends MachineEvent, Fx, Ctx> {
    /** Dispatch an event to the machine. */
    send(event: E): TransitionResult<S, Fx, Ctx>;
    /** Get the current state. */
    getState(): S;
    /** Get the current context. */
    getContext(): Ctx;
    /** Get the current history map. */
    getHistory(): HistoryMap<S>;
    /** Subscribe to state transitions. Returns an unsubscribe function. */
    subscribe(listener: ServiceListener<S, Fx, Ctx>): () => void;
}

/**
 * Creates a stateful service from a machine definition.
 *
 * @param def           — the machine definition
 * @param effectHandler — optional callback to execute effect descriptors
 * @returns a Service instance
 */
export function createService<S extends string, E extends MachineEvent, Fx, Ctx>(
    rawDef: MachineDefinition<S, E, Fx, Ctx>,
    effectHandler?: EffectHandler<Fx>,
): Service<S, E, Fx, Ctx> {
    const def = normalizeMachine(rawDef);
    let currentState: S = getInitialState(def);
    let currentCtx: Ctx = def.context;
    let currentHistory: HistoryMap<S> = {};
    const listeners = new Set<ServiceListener<S, Fx, Ctx>>();

    return {
        send(event: E): TransitionResult<S, Fx, Ctx> {
            const result = execute(def, currentState, event, currentCtx, currentHistory);
            currentState = result.next;
            currentCtx = result.context;
            currentHistory = result.history;

            // Notify listeners
            for (const listener of listeners) {
                listener(result);
            }

            // Execute effects if handler provided
            if (effectHandler) {
                for (const effect of result.effects) {
                    effectHandler(effect);
                }
            }

            return result;
        },

        getState() {
            return currentState;
        },

        getContext() {
            return currentCtx;
        },

        getHistory() {
            return { ...currentHistory };
        },

        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}
