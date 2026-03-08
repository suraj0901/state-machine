// ---------------------------------------------------------------------------
// Connection Machine — Manages a PeerJS DataConnection (chat session)
// ---------------------------------------------------------------------------
//
// States: idle → connecting → chatting ⇄ error
//                                      → closed
//
// This machine is independent of the Peer machine. Once a WebRTC data
// channel is established, it survives signaling server disconnections.
// ---------------------------------------------------------------------------

import type { MachineDefinition } from "@peerkit/statechart";

// ── States ──────────────────────────────────────────────────────────────────

export type ConnState =
    | "idle"
    | "connecting"
    | "chatting"
    | "error"
    | "closed";

// ── Events ──────────────────────────────────────────────────────────────────

export type ConnEvent =
    | { type: "CONNECT_PEER"; remotePeerId: string }
    | { type: "INCOMING_CONNECTION"; remotePeerId: string }
    | { type: "CONNECTION_OPEN" }
    | { type: "CONNECTION_ERROR"; error: string }
    | { type: "CONNECTION_CLOSED" }
    | { type: "SEND_MESSAGE"; text: string }
    | { type: "RECEIVE_MESSAGE"; text: string; sender: string }
    | { type: "DISCONNECT" };

// ── Context ─────────────────────────────────────────────────────────────────

export type ChatMessage = {
    id: string;
    text: string;
    sender: string;
    timestamp: number;
};

export type ConnContext = {
    remotePeerId: string | null;
    messages: ChatMessage[];
    error: string | null;
};

// ── Effects ─────────────────────────────────────────────────────────────────

export type ConnEffect =
    | { type: "CONNECT_TO_PEER" }
    | { type: "SEND_DATA" }
    | { type: "CLOSE_CONNECTION" };

// ── Helpers ─────────────────────────────────────────────────────────────────

let msgCounter = 0;
function makeId(): string {
    return `msg-${Date.now()}-${++msgCounter}`;
}

// ── Machine Definition ──────────────────────────────────────────────────────

export const connectionMachine: MachineDefinition<
    ConnState,
    ConnEvent,
    ConnEffect,
    ConnContext
> = {
    initial: "idle",
    context: { remotePeerId: null, messages: [], error: null },

    states: {
        idle: {
            on: {
                CONNECT_PEER: {
                    target: "connecting",
                    effects: [{ type: "CONNECT_TO_PEER" }],
                    reduce: (ctx, e) => ({ ...ctx, remotePeerId: (e as any).remotePeerId, error: null }),
                },
                INCOMING_CONNECTION: {
                    target: "connecting",
                    reduce: (ctx, e) => ({ ...ctx, remotePeerId: (e as any).remotePeerId, error: null }),
                },
            },
        },

        connecting: {
            on: {
                CONNECTION_OPEN: {
                    target: "chatting",
                },
                CONNECTION_ERROR: {
                    target: "error",
                    reduce: (ctx, e) => ({ ...ctx, error: (e as any).error }),
                },
                CONNECTION_CLOSED: {
                    target: "closed",
                },
                DISCONNECT: {
                    target: "closed",
                    effects: [{ type: "CLOSE_CONNECTION" }],
                },
            },
        },

        chatting: {
            on: {
                SEND_MESSAGE: {
                    target: "chatting",
                    effects: [{ type: "SEND_DATA" }],
                    reduce: (ctx, e) => ({
                        ...ctx,
                        messages: [
                            ...ctx.messages,
                            { id: makeId(), text: (e as any).text, sender: "me", timestamp: Date.now() },
                        ],
                    }),
                },
                RECEIVE_MESSAGE: {
                    target: "chatting",
                    reduce: (ctx, e) => ({
                        ...ctx,
                        messages: [
                            ...ctx.messages,
                            { id: makeId(), text: (e as any).text, sender: (e as any).sender, timestamp: Date.now() },
                        ],
                    }),
                },
                CONNECTION_ERROR: {
                    target: "error",
                    reduce: (ctx, e) => ({ ...ctx, error: (e as any).error }),
                },
                CONNECTION_CLOSED: {
                    target: "closed",
                },
                DISCONNECT: {
                    target: "closed",
                    effects: [{ type: "CLOSE_CONNECTION" }],
                },
            },
        },

        error: {
            on: {
                DISCONNECT: {
                    target: "closed",
                    effects: [{ type: "CLOSE_CONNECTION" }],
                    reduce: () => ({ remotePeerId: null, messages: [], error: null }),
                },
            },
        },

        closed: {
            on: {
                CONNECT_PEER: {
                    target: "connecting",
                    effects: [{ type: "CONNECT_TO_PEER" }],
                    reduce: (ctx, e) => ({
                        ...ctx,
                        remotePeerId: (e as any).remotePeerId,
                        messages: [],
                        error: null,
                    }),
                },
                INCOMING_CONNECTION: {
                    target: "connecting",
                    reduce: (ctx, e) => ({
                        ...ctx,
                        remotePeerId: (e as any).remotePeerId,
                        messages: [],
                        error: null,
                    }),
                },
            },
        },
    },
};
