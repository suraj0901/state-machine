// ---------------------------------------------------------------------------
// Media Machine — Manages a PeerJS MediaConnection (audio/video call)
// ---------------------------------------------------------------------------
//
// States: idle → requesting_media → calling → active → ended
//                                 → ringing → active → ended
//                                           → ended (declined)
//
// Independent of both the Peer machine and the Connection machine.
// A media call can exist alongside, or entirely without, a data connection.
// ---------------------------------------------------------------------------

import type { MachineDefinition } from "@peerkit/statechart";

// ── States ──────────────────────────────────────────────────────────────────

export type MediaState =
    | "idle"
    | "requesting_media"   // getUserMedia in progress
    | "calling"            // outgoing call, waiting for answer
    | "ringing"            // incoming call, waiting for user to accept/decline
    | "active"             // call in progress
    | "error"
    | "ended";

// ── Events ──────────────────────────────────────────────────────────────────

export type MediaEvent =
    | { type: "START_CALL"; remotePeerId: string; video: boolean }
    | { type: "MEDIA_ACQUIRED"; stream: MediaStream }
    | { type: "MEDIA_ERROR"; error: string }
    | { type: "INCOMING_CALL"; remotePeerId: string }
    | { type: "ACCEPT_CALL" }
    | { type: "DECLINE_CALL" }
    | { type: "CALL_ANSWERED"; remoteStream: MediaStream }
    | { type: "CALL_ERROR"; error: string }
    | { type: "CALL_CLOSED" }
    | { type: "HANG_UP" }
    | { type: "TOGGLE_AUDIO" }
    | { type: "TOGGLE_VIDEO" }
    | { type: "TOGGLE_SCREEN_SHARE" };

// ── Context ─────────────────────────────────────────────────────────────────

export type MediaContext = {
    remotePeerId: string | null;
    videoEnabled: boolean;
    audioMuted: boolean;
    screenSharing: boolean;
    error: string | null;
};

// ── Effects ─────────────────────────────────────────────────────────────────

export type MediaEffect =
    | { type: "ACQUIRE_MEDIA" }
    | { type: "PLACE_CALL" }
    | { type: "ANSWER_CALL" }
    | { type: "STOP_MEDIA" }
    | { type: "CLOSE_CALL" }
    | { type: "TOGGLE_AUDIO_TRACK" }
    | { type: "TOGGLE_VIDEO_TRACK" }
    | { type: "TOGGLE_SCREEN_SHARE_TRACK" };

// ── Machine Definition ──────────────────────────────────────────────────────

export const mediaMachine: MachineDefinition<
    MediaState,
    MediaEvent,
    MediaEffect,
    MediaContext
> = {
    initial: "idle",
    context: {
        remotePeerId: null,
        videoEnabled: true,
        audioMuted: false,
        screenSharing: false,
        error: null,
    },

    states: {
        idle: {
            on: {
                START_CALL: {
                    target: "requesting_media",
                    effects: [{ type: "ACQUIRE_MEDIA" }],
                    reduce: (ctx, e) => ({
                        ...ctx,
                        remotePeerId: (e as any).remotePeerId,
                        videoEnabled: (e as any).video,
                        error: null,
                    }),
                },
                INCOMING_CALL: {
                    target: "ringing",
                    reduce: (ctx, e) => ({
                        ...ctx,
                        remotePeerId: (e as any).remotePeerId,
                        error: null,
                    }),
                },
            },
        },

        requesting_media: {
            on: {
                MEDIA_ACQUIRED: {
                    target: "calling",
                    effects: [{ type: "PLACE_CALL" }],
                },
                MEDIA_ERROR: {
                    target: "error",
                    reduce: (ctx, e) => ({ ...ctx, error: (e as any).error }),
                },
            },
        },

        calling: {
            on: {
                CALL_ANSWERED: {
                    target: "active",
                },
                CALL_ERROR: {
                    target: "error",
                    effects: [{ type: "STOP_MEDIA" }],
                    reduce: (ctx, e) => ({ ...ctx, error: (e as any).error }),
                },
                HANG_UP: {
                    target: "ended",
                    effects: [{ type: "CLOSE_CALL" }, { type: "STOP_MEDIA" }],
                },
                CALL_CLOSED: {
                    target: "ended",
                    effects: [{ type: "STOP_MEDIA" }],
                },
            },
        },

        ringing: {
            on: {
                ACCEPT_CALL: {
                    target: "requesting_media",
                    effects: [{ type: "ACQUIRE_MEDIA" }],
                },
                DECLINE_CALL: {
                    target: "ended",
                    effects: [{ type: "CLOSE_CALL" }],
                },
                CALL_CLOSED: {
                    target: "ended",
                },
            },
            // Override: when coming from ringing → requesting_media → got media,
            // we answer instead of placing a new call. This is handled in the
            // effect handler by checking if there's already an incoming call ref.
        },

        active: {
            on: {
                HANG_UP: {
                    target: "ended",
                    effects: [{ type: "CLOSE_CALL" }, { type: "STOP_MEDIA" }],
                },
                CALL_CLOSED: {
                    target: "ended",
                    effects: [{ type: "STOP_MEDIA" }],
                },
                CALL_ERROR: {
                    target: "error",
                    effects: [{ type: "STOP_MEDIA" }],
                    reduce: (ctx, e) => ({ ...ctx, error: (e as any).error }),
                },
                TOGGLE_AUDIO: {
                    target: "active",
                    effects: [{ type: "TOGGLE_AUDIO_TRACK" }],
                    reduce: (ctx) => ({ ...ctx, audioMuted: !ctx.audioMuted }),
                },
                TOGGLE_VIDEO: {
                    target: "active",
                    effects: [{ type: "TOGGLE_VIDEO_TRACK" }],
                    reduce: (ctx) => ({ ...ctx, videoEnabled: !ctx.videoEnabled }),
                },
                TOGGLE_SCREEN_SHARE: {
                    target: "active",
                    effects: [{ type: "TOGGLE_SCREEN_SHARE_TRACK" }],
                    reduce: (ctx) => ({ ...ctx, screenSharing: !ctx.screenSharing }),
                },
            },
        },

        error: {
            on: {
                START_CALL: {
                    target: "requesting_media",
                    effects: [{ type: "ACQUIRE_MEDIA" }],
                    reduce: (ctx, e) => ({
                        ...ctx,
                        remotePeerId: (e as any).remotePeerId,
                        videoEnabled: (e as any).video,
                        error: null,
                    }),
                },
                HANG_UP: {
                    target: "ended",
                    effects: [{ type: "CLOSE_CALL" }, { type: "STOP_MEDIA" }],
                },
            },
        },

        ended: {
            on: {
                START_CALL: {
                    target: "requesting_media",
                    effects: [{ type: "ACQUIRE_MEDIA" }],
                    reduce: (_ctx, e) => ({
                        remotePeerId: (e as any).remotePeerId,
                        videoEnabled: (e as any).video,
                        audioMuted: false,
                        screenSharing: false,
                        error: null,
                    }),
                },
                INCOMING_CALL: {
                    target: "ringing",
                    reduce: (_ctx, e) => ({
                        remotePeerId: (e as any).remotePeerId,
                        videoEnabled: true,
                        audioMuted: false,
                        screenSharing: false,
                        error: null,
                    }),
                },
            },
        },
    },
};
