// ---------------------------------------------------------------------------
// Peer Machine — Manages PeerJS broker/signaling connection
// ---------------------------------------------------------------------------
//
// States: disconnected → connecting → open ⇄ error
//                                   → destroyed
//
// This machine ONLY manages the Peer object's lifecycle with the signaling
// server. The actual data connection (chat) is handled by a separate machine.
// ---------------------------------------------------------------------------

import type { MachineDefinition, MachineEvent } from "@peerkit/statechart";

// ── States ──────────────────────────────────────────────────────────────────

export type PeerState =
    | "disconnected"
    | "connecting"
    | "open"
    | "error"
    | "destroyed";

// ── Events ──────────────────────────────────────────────────────────────────

export type PeerEvent =
    | { type: "CONNECT" }
    | { type: "PEER_OPEN"; peerId: string }
    | { type: "PEER_ERROR"; error: string }
    | { type: "RETRY" }
    | { type: "DESTROY" };

// ── Context ─────────────────────────────────────────────────────────────────

export type PeerContext = {
    peerId: string | null;
    error: string | null;
};

// ── Effects ─────────────────────────────────────────────────────────────────

export type PeerEffect =
    | { type: "CREATE_PEER" }
    | { type: "DESTROY_PEER" };

// ── Machine Definition ──────────────────────────────────────────────────────

export const peerMachine: MachineDefinition<
    PeerState,
    PeerEvent,
    PeerEffect,
    PeerContext
> = {
    initial: "disconnected",
    context: { peerId: null, error: null },

    states: {
        disconnected: {
            on: {
                CONNECT: { target: "connecting", effects: [{ type: "CREATE_PEER" }] },
            },
        },

        connecting: {
            on: {
                PEER_OPEN: {
                    target: "open",
                    reduce: (ctx, e) => ({ ...ctx, peerId: (e as any).peerId, error: null }),
                },
                PEER_ERROR: {
                    target: "error",
                    reduce: (ctx, e) => ({ ...ctx, error: (e as any).error }),
                },
            },
        },

        open: {
            on: {
                PEER_ERROR: {
                    target: "error",
                    reduce: (ctx, e) => ({ ...ctx, error: (e as any).error }),
                },
                DESTROY: {
                    target: "destroyed",
                    effects: [{ type: "DESTROY_PEER" }],
                },
            },
        },

        error: {
            on: {
                RETRY: {
                    target: "connecting",
                    effects: [{ type: "DESTROY_PEER" }, { type: "CREATE_PEER" }],
                    reduce: (ctx) => ({ ...ctx, error: null }),
                },
                DESTROY: {
                    target: "destroyed",
                    effects: [{ type: "DESTROY_PEER" }],
                },
            },
        },

        destroyed: {
            on: {
                CONNECT: {
                    target: "connecting",
                    effects: [{ type: "CREATE_PEER" }],
                    reduce: () => ({ peerId: null, error: null }),
                },
            },
        },
    },
};
