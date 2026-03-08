# PeerChat — Statechart-Powered P2P Chat

A demo chat application built with **React**, **PeerJS**, and **@peerkit/statechart**.

It showcases how two independent statecharts can cooperate to manage a WebRTC
peer-to-peer chat:

| Machine | Manages | States |
|---|---|---|
| **Peer Machine** | PeerJS broker/signaling connection | `disconnected` → `connecting` → `open` ⇄ `error` → `destroyed` |
| **Connection Machine** | WebRTC DataConnection (chat) | `idle` → `connecting` → `chatting` ⇄ `error` → `closed` |

The two machines are **independent** — a broker disconnect doesn't kill an
active chat, because WebRTC data channels are direct peer-to-peer links.

## Running

```bash
# 1. Build the statechart library (from repo root)
npm run build

# 2. Install example dependencies
cd examples/chat-app
npm install

# 3. Start dev server
npm run dev
```

Open **two browser tabs** at `http://localhost:5173`:

1. In Tab 1 — click **Connect** → copy the Peer ID
2. In Tab 2 — click **Connect** → paste the ID → click **Connect**
3. Chat! 💬

> **Note:** Requires internet — PeerJS uses its public broker for signaling.

## Architecture

```
src/
├── machines/
│   ├── peer-machine.ts        # Peer signaling statechart definition
│   └── connection-machine.ts  # DataConnection chat statechart definition
├── hooks/
│   ├── useStatechart.ts       # Generic React hook wrapping createService()
│   └── usePeerChat.ts         # Wires both machines to PeerJS
├── App.tsx                    # UI — renders based on machine states
├── index.css                  # Dark theme styling
└── main.tsx                   # React entry point
```
