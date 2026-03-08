// ---------------------------------------------------------------------------
// Core Types — Lightweight Statecharts
// ---------------------------------------------------------------------------

/**
 * Base event type. Every event has a `type` discriminant.
 * Users extend this with their own event unions.
 */
export type MachineEvent<Type extends string = string> = {
    readonly type: Type;
};

/**
 * A guard predicate that decides whether a transition is allowed.
 * Receives the incoming event and the current context (read-only).
 */
export type Guard<E extends MachineEvent, Ctx> = (event: E, ctx: Ctx) => boolean;

/**
 * A context reducer that produces updated context from a transition.
 * Receives the current context and the incoming event.
 */
export type Reduce<E extends MachineEvent, Ctx> = (ctx: Ctx, event: E) => Ctx;

/**
 * A single transition descriptor.
 *
 * - `target`  — the destination state name
 * - `guard`   — optional predicate; transition only fires when this returns true
 * - `effects` — effect descriptors to schedule when this transition fires
 * - `reduce`  — optional context updater
 */
export type Transition<
    S extends string,
    E extends MachineEvent,
    Fx,
    Ctx,
> = {
    readonly target: S | (string & {});
    readonly guard?: Guard<E, Ctx>;
    readonly effects?: readonly Fx[];
    readonly reduce?: Reduce<E, Ctx>;
};

/**
 * Transitions for a given event type can be a single transition or an array
 * (multiple guarded transitions evaluated in order — first match wins).
 */
export type TransitionConfig<
    S extends string,
    E extends MachineEvent,
    Fx,
    Ctx,
> = Transition<S, E, Fx, Ctx> | readonly Transition<S, E, Fx, Ctx>[];

/**
 * A state node in the machine definition.
 *
 * - `on`      — map of event types → transitions
 * - `parent`  — name of the parent compound state (hierarchy)
 * - `initial` — initial child state (makes this a compound state)
 * - `entry`   — effects to schedule when entering this state
 * - `exit`    — effects to schedule when exiting this state
 */
export type StateNode<
    S extends string,
    E extends MachineEvent,
    Fx,
    Ctx,
> = {
    readonly on?: {
        readonly [K in E["type"]]?: TransitionConfig<S, Extract<E, { type: K }>, Fx, Ctx>;
    };
    readonly parent?: S | (string & {});
    readonly initial?: S | (string & {});
    readonly entry?: readonly Fx[];
    readonly exit?: readonly Fx[];
    readonly states?: {
        readonly [K in S]?: StateNode<S, E, Fx, Ctx>;
    } & {
        readonly [key: string]: StateNode<S, E, Fx, Ctx> | undefined;
    };
};

/**
 * The complete machine definition — pure data, no behavior.
 *
 * - `initial` — the top-level initial state
 * - `states`  — record of all state nodes keyed by state name
 * - `context` — initial extended state (context) value
 */
export type MachineDefinition<
    S extends string,
    E extends MachineEvent,
    Fx,
    Ctx = undefined,
> = {
    readonly initial: S | (string & {});
    readonly states: { readonly [K in S]?: StateNode<S, E, Fx, Ctx> } & {
        readonly [key: string]: StateNode<S, E, Fx, Ctx> | undefined;
    };
    readonly context: Ctx;
};

/**
 * History map: records the last active child for each compound state.
 */
export type HistoryMap<S extends string> = Partial<Record<S, S>>;

/**
 * The result of executing a single transition.
 *
 * - `next`    — the destination state (resolved to leaf for compound states)
 * - `effects` — ordered list of effect descriptors (exit → transition → entry)
 * - `context` — the (possibly updated) context value
 * - `history` — the (possibly updated) history map
 */
export type TransitionResult<
    S extends string,
    Fx,
    Ctx,
> = {
    readonly next: S;
    readonly effects: readonly Fx[];
    readonly context: Ctx;
    readonly history: HistoryMap<S>;
};
