import { describe, expect, it } from "vitest";
import {
    execute,
    getInitialState,
    executeParallel,
    createService,
    toSnapshot,
    fromSnapshot,
    snapshotToJSON,
    snapshotFromJSON,
} from "../statechart/index.js";
import type { MachineDefinition, MachineEvent, TransitionResult, ParallelRegion } from "../statechart/index.js";

// ============================================================================
// Phase 1 — Flat states, guards, entry/exit effects
// ============================================================================

describe("Phase 1: Core executor", () => {
    // ---- Traffic Light ----
    type TrafficState = "Green" | "Yellow" | "Red";
    type TrafficEvent = { type: "TIMER" };
    type TrafficFx = { type: "log"; message: string };

    const trafficLight: MachineDefinition<TrafficState, TrafficEvent, TrafficFx> = {
        initial: "Green",
        context: undefined,
        states: {
            Green: {
                on: { TIMER: { target: "Yellow", effects: [{ type: "log", message: "green→yellow" }] } },
                entry: [{ type: "log", message: "enter:Green" }],
                exit: [{ type: "log", message: "exit:Green" }],
            },
            Yellow: {
                on: { TIMER: { target: "Red" } },
                entry: [{ type: "log", message: "enter:Yellow" }],
                exit: [{ type: "log", message: "exit:Yellow" }],
            },
            Red: {
                on: { TIMER: { target: "Green" } },
                entry: [{ type: "log", message: "enter:Red" }],
            },
        },
    };

    it("transitions Green → Yellow → Red → Green", () => {
        const r1 = execute(trafficLight, "Green", { type: "TIMER" }, undefined);
        expect(r1.next).toBe("Yellow");

        const r2 = execute(trafficLight, "Yellow", { type: "TIMER" }, undefined);
        expect(r2.next).toBe("Red");

        const r3 = execute(trafficLight, "Red", { type: "TIMER" }, undefined);
        expect(r3.next).toBe("Green");
    });

    it("collects effects in order: exit → transition → entry", () => {
        const result = execute(trafficLight, "Green", { type: "TIMER" }, undefined);
        expect(result.effects).toEqual([
            { type: "log", message: "exit:Green" },
            { type: "log", message: "green→yellow" },
            { type: "log", message: "enter:Yellow" },
        ]);
    });

    it("returns initial state via getInitialState", () => {
        expect(getInitialState(trafficLight)).toBe("Green");
    });

    // ---- Toggle ----
    type ToggleState = "On" | "Off";
    type ToggleEvent = { type: "TOGGLE" };

    const toggle: MachineDefinition<ToggleState, ToggleEvent, never> = {
        initial: "Off",
        context: undefined,
        states: {
            On: { on: { TOGGLE: { target: "Off" } } },
            Off: { on: { TOGGLE: { target: "On" } } },
        },
    };

    it("toggles On ↔ Off", () => {
        const r1 = execute(toggle, "Off", { type: "TOGGLE" }, undefined);
        expect(r1.next).toBe("On");

        const r2 = execute(toggle, "On", { type: "TOGGLE" }, undefined);
        expect(r2.next).toBe("Off");
    });

    it("ignores unknown events", () => {
        const result = execute(toggle, "On", { type: "UNKNOWN" } as any, undefined);
        expect(result.next).toBe("On");
        expect(result.effects).toEqual([]);
    });

    // ---- Guards ----
    type GuardState = "Locked" | "Unlocked";
    type GuardEvent = { type: "ENTER_PIN"; pin: string };
    type GuardCtx = { correctPin: string };

    const guardMachine: MachineDefinition<GuardState, GuardEvent, never, GuardCtx> = {
        initial: "Locked",
        context: { correctPin: "1234" },
        states: {
            Locked: {
                on: {
                    ENTER_PIN: [
                        { target: "Unlocked", guard: (e, ctx) => e.pin === ctx.correctPin },
                        { target: "Locked" }, // fallback — wrong pin stays locked
                    ],
                },
            },
            Unlocked: {
                on: { ENTER_PIN: { target: "Locked" } },
            },
        },
    };

    it("guard allows transition when condition met", () => {
        const result = execute(guardMachine, "Locked", { type: "ENTER_PIN", pin: "1234" }, { correctPin: "1234" });
        expect(result.next).toBe("Unlocked");
    });

    it("guard rejects transition when condition not met", () => {
        const result = execute(guardMachine, "Locked", { type: "ENTER_PIN", pin: "0000" }, { correctPin: "1234" });
        expect(result.next).toBe("Locked");
    });
});

// ============================================================================
// Phase 2 — Hierarchy
// ============================================================================

describe("Phase 2: Hierarchy", () => {
    type VehicleState = "Parked" | "Moving" | "Cruising" | "Braking" | "Broken";
    type VehicleEvent = { type: "START" } | { type: "ENGINE_FAIL" } | { type: "BRAKE" } | { type: "RELEASE" } | { type: "REPAIR" };
    type VehicleFx = { type: "log"; message: string };

    const vehicleMachine: MachineDefinition<VehicleState, VehicleEvent, VehicleFx> = {
        initial: "Parked",
        context: undefined,
        states: {
            Parked: {
                on: { START: { target: "Moving" } },
            },
            Moving: {
                initial: "Cruising",
                on: { ENGINE_FAIL: { target: "Broken" } },
                entry: [{ type: "log", message: "enter:Moving" }],
                exit: [{ type: "log", message: "exit:Moving" }],
            },
            Cruising: {
                parent: "Moving",
                on: { BRAKE: { target: "Braking" } },
                entry: [{ type: "log", message: "enter:Cruising" }],
                exit: [{ type: "log", message: "exit:Cruising" }],
            },
            Braking: {
                parent: "Moving",
                on: { RELEASE: { target: "Cruising" } },
                entry: [{ type: "log", message: "enter:Braking" }],
                exit: [{ type: "log", message: "exit:Braking" }],
            },
            Broken: {
                on: { REPAIR: { target: "Parked" } },
            },
        },
    };

    it("resolves compound state Moving to initial child Cruising", () => {
        const result = execute(vehicleMachine, "Parked", { type: "START" }, undefined);
        expect(result.next).toBe("Cruising");
    });

    it("child state inherits parent transitions (ENGINE_FAIL from Cruising)", () => {
        const result = execute(vehicleMachine, "Cruising", { type: "ENGINE_FAIL" }, undefined);
        expect(result.next).toBe("Broken");
    });

    it("child state inherits parent transitions (ENGINE_FAIL from Braking)", () => {
        const result = execute(vehicleMachine, "Braking", { type: "ENGINE_FAIL" }, undefined);
        expect(result.next).toBe("Broken");
    });

    it("transitions between sibling states", () => {
        const r1 = execute(vehicleMachine, "Cruising", { type: "BRAKE" }, undefined);
        expect(r1.next).toBe("Braking");

        const r2 = execute(vehicleMachine, "Braking", { type: "RELEASE" }, undefined);
        expect(r2.next).toBe("Cruising");
    });

    it("collects entry/exit effects in correct hierarchy order", () => {
        // Transitioning to compound state: should enter Moving then Cruising
        const r1 = execute(vehicleMachine, "Parked", { type: "START" }, undefined);
        expect(r1.effects).toEqual([
            { type: "log", message: "enter:Moving" },
            { type: "log", message: "enter:Cruising" },
        ]);

        // ENGINE_FAIL from Cruising: exit Cruising, exit Moving, then enter Broken
        const r2 = execute(vehicleMachine, "Cruising", { type: "ENGINE_FAIL" }, undefined);
        expect(r2.effects).toEqual([
            { type: "log", message: "exit:Cruising" },
            { type: "log", message: "exit:Moving" },
        ]);
    });

    it("getInitialState resolves through nested compound states", () => {
        expect(getInitialState(vehicleMachine)).toBe("Parked");
    });
});

// ============================================================================
// Phase 2b — Nested Hierarchy (Flattening syntax)
// ============================================================================

describe("Phase 2b: Nested Hierarchy", () => {
    type AuthState = "Guest" | "User" | "User.Profile" | "User.Settings";
    type AuthEvent = { type: "LOGIN" } | { type: "LOGOUT" } | { type: "EDIT_PROFILE" } | { type: "EDIT_SETTINGS" };

    const authMachine: MachineDefinition<AuthState, AuthEvent, string> = {
        initial: "Guest",
        context: undefined,
        states: {
            Guest: {
                on: { LOGIN: { target: "User", effects: ["login"] } },
            },
            User: {
                initial: "User.Profile",
                on: { LOGOUT: { target: "Guest", effects: ["logout"] } },
                entry: ["enter:User"],
                exit: ["exit:User"],
                states: {
                    Profile: {
                        on: { EDIT_SETTINGS: { target: "User.Settings" } },
                        entry: ["enter:Profile"],
                    },
                    Settings: {
                        on: { EDIT_PROFILE: { target: "User.Profile" } },
                        entry: ["enter:Settings"],
                    },
                },
            },
        },
    };

    it("resolves nested compound state to initial child with absolute naming", () => {
        const result = execute(authMachine, "Guest", { type: "LOGIN" }, undefined);
        expect(result.next).toBe("User.Profile");
        expect(result.effects).toEqual(["login", "enter:User", "enter:Profile"]);
    });

    it("handles sibling transitions within a nested state", () => {
        const result = execute(authMachine, "User.Profile", { type: "EDIT_SETTINGS" }, undefined);
        expect(result.next).toBe("User.Settings");
        // Should not exit and re-enter User
        expect(result.effects).toEqual(["enter:Settings"]);
    });

    it("nested states successfully inherit parent transitions", () => {
        const result = execute(authMachine, "User.Settings", { type: "LOGOUT" }, undefined);
        expect(result.next).toBe("Guest");
        // Should exit User
        expect(result.effects).toEqual(["exit:User", "logout"]);
    });
});

// ============================================================================
// Phase 3 — Context
// ============================================================================

describe("Phase 3: Context", () => {
    type ATMState = "Idle" | "Active" | "Locked";
    type ATMEvent = { type: "WRONG_PIN" } | { type: "CORRECT_PIN" } | { type: "RESET" };
    type ATMCtx = { attempts: number };

    const atmMachine: MachineDefinition<ATMState, ATMEvent, never, ATMCtx> = {
        initial: "Idle",
        context: { attempts: 0 },
        states: {
            Idle: {
                on: {
                    WRONG_PIN: [
                        {
                            target: "Locked",
                            guard: (_e, ctx) => ctx.attempts >= 2, // will be 3rd attempt
                            reduce: (ctx) => ({ attempts: ctx.attempts + 1 }),
                        },
                        {
                            target: "Active",
                            reduce: (ctx) => ({ attempts: ctx.attempts + 1 }),
                        },
                    ],
                    CORRECT_PIN: { target: "Active", reduce: () => ({ attempts: 0 }) },
                },
            },
            Active: {
                on: {
                    WRONG_PIN: [
                        {
                            target: "Locked",
                            guard: (_e, ctx) => ctx.attempts >= 2,
                            reduce: (ctx) => ({ attempts: ctx.attempts + 1 }),
                        },
                        {
                            target: "Active",
                            reduce: (ctx) => ({ attempts: ctx.attempts + 1 }),
                        },
                    ],
                },
            },
            Locked: {
                on: {
                    RESET: { target: "Idle", reduce: () => ({ attempts: 0 }) },
                },
            },
        },
    };

    it("increments attempt count on wrong pin", () => {
        const r1 = execute(atmMachine, "Idle", { type: "WRONG_PIN" }, { attempts: 0 });
        expect(r1.next).toBe("Active");
        expect(r1.context.attempts).toBe(1);
    });

    it("locks after 3 wrong attempts", () => {
        let state: ATMState = "Idle";
        let ctx: ATMCtx = { attempts: 0 };

        for (let i = 0; i < 3; i++) {
            const r: TransitionResult<ATMState, never, ATMCtx> = execute(atmMachine, state, { type: "WRONG_PIN" }, ctx);
            state = r.next;
            ctx = r.context;
        }

        expect(state).toBe("Locked");
        expect(ctx.attempts).toBe(3);
    });

    it("resets attempts on correct pin", () => {
        const result = execute(atmMachine, "Idle", { type: "CORRECT_PIN" }, { attempts: 2 });
        expect(result.next).toBe("Active");
        expect(result.context.attempts).toBe(0);
    });

    it("resets from locked state", () => {
        const result = execute(atmMachine, "Locked", { type: "RESET" }, { attempts: 3 });
        expect(result.next).toBe("Idle");
        expect(result.context.attempts).toBe(0);
    });
});

// ============================================================================
// Phase 4 — Parallel Regions
// ============================================================================

describe("Phase 4: Parallel regions", () => {
    type ACState = "Off" | "Cooling" | "Heating";
    type MusicState = "Stopped" | "Playing";
    type CarEvent = { type: "AC_COOL" } | { type: "AC_HEAT" } | { type: "AC_OFF" } | { type: "PLAY" } | { type: "STOP" };

    const acMachine: MachineDefinition<ACState, CarEvent, string> = {
        initial: "Off",
        context: undefined,
        states: {
            Off: { on: { AC_COOL: { target: "Cooling" }, AC_HEAT: { target: "Heating" } } },
            Cooling: { on: { AC_OFF: { target: "Off" }, AC_HEAT: { target: "Heating" } } },
            Heating: { on: { AC_OFF: { target: "Off" }, AC_COOL: { target: "Cooling" } } },
        },
    };

    const musicMachine: MachineDefinition<MusicState, CarEvent, string> = {
        initial: "Stopped",
        context: undefined,
        states: {
            Stopped: { on: { PLAY: { target: "Playing", effects: ["music:play"] } } },
            Playing: { on: { STOP: { target: "Stopped", effects: ["music:stop"] } } },
        },
    };

    it("dispatches the same event to both regions independently", () => {
        const regions: ParallelRegion<CarEvent, string>[] = [
            { definition: acMachine, state: "Off", context: undefined },
            { definition: musicMachine, state: "Stopped", context: undefined },
        ];
        const result = executeParallel(regions, { type: "AC_COOL" });

        // AC responds
        expect(result.results[0].next).toBe("Cooling");
        // Music ignores AC_COOL
        expect(result.results[1].next).toBe("Stopped");
    });

    it("flattens effects from all regions", () => {
        const regions: ParallelRegion<CarEvent, string>[] = [
            { definition: acMachine, state: "Off", context: undefined },
            { definition: musicMachine, state: "Stopped", context: undefined },
        ];
        const result = executeParallel(regions, { type: "PLAY" });

        // AC ignores PLAY
        expect(result.results[0].next).toBe("Off");
        // Music plays
        expect(result.results[1].next).toBe("Playing");
        expect(result.effects).toEqual(["music:play"]);
    });
});

// ============================================================================
// Phase 5 — History
// ============================================================================

describe("Phase 5: History states", () => {
    type PlayerState = "Stopped" | "Playing" | "Playing.Song" | "Playing.Podcast" | "Paused";
    type PlayerEvent =
        | { type: "PLAY" }
        | { type: "PLAY_PODCAST" }
        | { type: "PAUSE" }
        | { type: "STOP" }
        | { type: "RESUME" };

    const playerMachine: MachineDefinition<PlayerState, PlayerEvent, never> = {
        initial: "Stopped",
        context: undefined,
        states: {
            Stopped: {
                on: { PLAY: { target: "Playing" } },
            },
            Playing: {
                initial: "Playing.Song",
                on: {
                    PAUSE: { target: "Paused" },
                    STOP: { target: "Stopped" },
                },
            },
            "Playing.Song": {
                parent: "Playing",
                on: { PLAY_PODCAST: { target: "Playing.Podcast" } },
            },
            "Playing.Podcast": {
                parent: "Playing",
                on: { PLAY: { target: "Playing.Song" } },
            },
            Paused: {
                on: {
                    RESUME: { target: "Playing.$history" as PlayerState },
                    STOP: { target: "Stopped" },
                },
            },
        },
    };

    it("resumes to last active sub-state via history", () => {
        // Start playing → switch to podcast → pause → resume
        const r1 = execute(playerMachine, "Stopped", { type: "PLAY" }, undefined);
        expect(r1.next).toBe("Playing.Song");

        const r2 = execute(playerMachine, "Playing.Song", { type: "PLAY_PODCAST" }, undefined, r1.history);
        expect(r2.next).toBe("Playing.Podcast");

        const r3 = execute(playerMachine, "Playing.Podcast", { type: "PAUSE" }, undefined, r2.history);
        expect(r3.next).toBe("Paused");
        // History should have recorded Playing → Playing.Podcast
        expect(r3.history["Playing"]).toBe("Playing.Podcast");

        // Resume should go back to Playing.Podcast via history
        const r4 = execute(playerMachine, "Paused", { type: "RESUME" }, undefined, r3.history);
        expect(r4.next).toBe("Playing.Podcast");
    });

    it("falls back to initial when no history exists", () => {
        // Directly resume without prior playing history
        const result = execute(playerMachine, "Paused", { type: "RESUME" }, undefined, {});
        expect(result.next).toBe("Playing.Song"); // falls back to initial
    });
});

// ============================================================================
// Phase 6 — Integration helpers
// ============================================================================

describe("Phase 6: Service wrapper", () => {
    type LightState = "Green" | "Yellow" | "Red";
    type LightEvent = { type: "TIMER" };

    const lightDef: MachineDefinition<LightState, LightEvent, string> = {
        initial: "Green",
        context: undefined,
        states: {
            Green: { on: { TIMER: { target: "Yellow", effects: ["go:yellow"] } } },
            Yellow: { on: { TIMER: { target: "Red", effects: ["go:red"] } } },
            Red: { on: { TIMER: { target: "Green", effects: ["go:green"] } } },
        },
    };

    it("maintains state internally", () => {
        const service = createService(lightDef);
        expect(service.getState()).toBe("Green");

        service.send({ type: "TIMER" });
        expect(service.getState()).toBe("Yellow");

        service.send({ type: "TIMER" });
        expect(service.getState()).toBe("Red");
    });

    it("calls effect handler", () => {
        const effects: string[] = [];
        const service = createService(lightDef, (fx) => { effects.push(fx); });

        service.send({ type: "TIMER" });
        expect(effects).toEqual(["go:yellow"]);
    });

    it("supports subscribe/unsubscribe", () => {
        const service = createService(lightDef);
        const states: LightState[] = [];

        const unsub = service.subscribe((r) => states.push(r.next));
        service.send({ type: "TIMER" });
        service.send({ type: "TIMER" });
        unsub();
        service.send({ type: "TIMER" }); // should not be recorded

        expect(states).toEqual(["Yellow", "Red"]);
    });
});

describe("Phase 6: Serialization", () => {
    it("roundtrips snapshot through JSON", () => {
        const snap = toSnapshot("Active", { count: 5 }, { Compound: "Child" } as any);
        const json = snapshotToJSON(snap);
        const restored = snapshotFromJSON(json);

        expect(restored.state).toBe("Active");
        expect(restored.context).toEqual({ count: 5 });
        expect(restored.history).toEqual({ Compound: "Child" });
    });

    it("fromSnapshot destructures correctly", () => {
        const snap = toSnapshot("Idle", { x: 1 });
        const { state, context, history } = fromSnapshot(snap);

        expect(state).toBe("Idle");
        expect(context).toEqual({ x: 1 });
        expect(history).toEqual({});
    });
});

// ============================================================================
// Demo — Parent and Child State Machines (Hierarchical States)
// ============================================================================

describe("Demo: Parent and Child State Machines", () => {
    type AppState = "LoggedOut" | "LoggedIn" | "LoggedIn.Dashboard" | "LoggedIn.Settings";
    type AppEvent = { type: "LOGIN" } | { type: "LOGOUT" } | { type: "GO_SETTINGS" } | { type: "GO_DASHBOARD" };

    const appMachine: MachineDefinition<AppState, AppEvent, string> = {
        initial: "LoggedOut",
        context: undefined,
        states: {
            LoggedOut: {
                on: { LOGIN: { target: "LoggedIn" } }
            },
            // Parent state:
            LoggedIn: {
                initial: "LoggedIn.Dashboard", // Automatically enters Dashboard
                entry: ["welcome:user"],
                exit: ["goodbye:user"],
                on: {
                    // Any child state receiving "LOGOUT" will trigger this transition
                    LOGOUT: { target: "LoggedOut" }
                },
                states: {
                    Dashboard: {
                        on: { GO_SETTINGS: { target: "LoggedIn.Settings" } }
                    },
                    Settings: {
                        on: { GO_DASHBOARD: { target: "LoggedIn.Dashboard" } }
                    }
                }
            }
        }
    };

    it("supports parent and child (hierarchical) state machines", () => {
        // Start in LoggedOut
        expect(getInitialState(appMachine)).toBe("LoggedOut");

        // Transition to Parent (LoggedIn), automatically resolves to Initial Child (Dashboard)
        const r1 = execute(appMachine, "LoggedOut", { type: "LOGIN" }, undefined);
        expect(r1.next).toBe("LoggedIn.Dashboard");
        expect(r1.effects).toContain("welcome:user");

        // Child handles specific events (Dashboard -> Settings)
        const r2 = execute(appMachine, "LoggedIn.Dashboard", { type: "GO_SETTINGS" }, undefined);
        expect(r2.next).toBe("LoggedIn.Settings");

        // Parent handles shared events (LOGOUT from within Settings)
        const r3 = execute(appMachine, "LoggedIn.Settings", { type: "LOGOUT" }, undefined);
        expect(r3.next).toBe("LoggedOut");
        expect(r3.effects).toContain("goodbye:user");
    });
});
