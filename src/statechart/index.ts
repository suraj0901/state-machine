// ---------------------------------------------------------------------------
// Public API — Re-exports
// ---------------------------------------------------------------------------

// Core types
export type {
    MachineEvent,
    Guard,
    Reduce,
    Transition,
    TransitionConfig,
    StateNode,
    MachineDefinition,
    HistoryMap,
    TransitionResult,
} from "./types.js";

// Executor
export { execute, getInitialState } from "./executor.js";

// Parallel
export { executeParallel } from "./parallel.js";
export type { ParallelResult, ParallelRegion } from "./parallel.js";

// History
export { resolveHistoryTarget, updateHistory } from "./history.js";

// Utils
export {
    getAncestors,
    getLCA,
    resolveToLeaf,
    getExitPath,
    getEntryPath,
    isCompoundState,
    isAtomicState,
} from "./utils.js";

// Service
export { createService } from "./service.js";
export type { Service, ServiceListener, EffectHandler } from "./service.js";

// Serialization
export {
    toSnapshot,
    fromSnapshot,
    snapshotToJSON,
    snapshotFromJSON,
} from "./serialization.js";
export type { Snapshot } from "./serialization.js";
