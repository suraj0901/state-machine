import Peer, { type DataConnection, type MediaConnection } from "peerjs";
import { createService, type Service } from "@peerkit/statechart";
import { peerMachine, type PeerEvent, type PeerContext, type PeerState } from "../machines/peer-machine";
import { connectionMachine, type ConnEvent, type ConnContext, type ConnState } from "../machines/connection-machine";
import { mediaMachine, type MediaEvent, type MediaContext, type MediaState } from "../machines/media-machine";

export type ClientSnapshot = {
    peer: { state: PeerState; context: PeerContext };
    conn: { state: ConnState; context: ConnContext };
    media: { state: MediaState; context: MediaContext };
    localStream: MediaStream | null;
    remoteStream: MediaStream | null;
    screenStream: MediaStream | null;
};

export type Listener = (snapshot: ClientSnapshot) => void;

export class PeerClient {
    private peer: Peer | null = null;
    private conn: DataConnection | null = null;
    private mediaConn: MediaConnection | null = null;

    private localStream: MediaStream | null = null;
    private remoteStream: MediaStream | null = null;
    private screenStream: MediaStream | null = null;

    private peerService: Service<PeerState, PeerEvent, any, PeerContext>;
    private connService: Service<ConnState, ConnEvent, any, ConnContext>;
    private mediaService: Service<MediaState, MediaEvent, any, MediaContext>;

    private listeners: Set<Listener> = new Set();
    private currentSnapshot: ClientSnapshot;

    constructor() {
        this.peerService = createService(peerMachine, this.handlePeerEffect);
        this.connService = createService(connectionMachine, this.handleConnEffect);
        this.mediaService = createService(mediaMachine, this.handleMediaEffect);

        this.currentSnapshot = this.computeSnapshot();

        this.peerService.subscribe(() => this.notify());
        this.connService.subscribe(() => this.notify());
        this.mediaService.subscribe(() => this.notify());
    }

    public getSnapshot = (): ClientSnapshot => {
        return this.currentSnapshot;
    }


    public subscribe = (listener: Listener): () => void => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    private notify = () => {
        this.currentSnapshot = this.computeSnapshot();
        this.listeners.forEach((l) => l(this.currentSnapshot));
    }

    private computeSnapshot = (): ClientSnapshot => {
        return {
            peer: { state: this.peerService.getState() as PeerState, context: this.peerService.getContext() },
            conn: { state: this.connService.getState() as ConnState, context: this.connService.getContext() },
            media: { state: this.mediaService.getState() as MediaState, context: this.mediaService.getContext() },
            localStream: this.localStream,
            remoteStream: this.remoteStream,
            screenStream: this.screenStream,
        };
    }

    // ── Setup Connection Listeners ────────────────────────────────────────

    private setupConnectionListeners = (conn: DataConnection) => {
        this.conn = conn;

        conn.on("open", () => {
            this.connService.send({ type: "CONNECTION_OPEN" });
        });

        conn.on("data", (data) => {
            const msg = data as { text: string; sender: string };
            this.connService.send({ type: "RECEIVE_MESSAGE", text: msg.text, sender: "remote" });
        });

        conn.on("error", (err) => {
            this.connService.send({ type: "CONNECTION_ERROR", error: err.message || "Connection error" });
        });

        conn.on("close", () => {
            this.connService.send({ type: "CONNECTION_CLOSED" });
        });
    }

    // ── Setup Media Listeners ─────────────────────────────────────────────

    private setupMediaListeners = (call: MediaConnection) => {
        this.mediaConn = call;

        call.on("stream", (remoteStream) => {
            this.remoteStream = remoteStream;
            this.notify(); // Stream references changed
            this.mediaService.send({ type: "CALL_ANSWERED", remoteStream });
        });

        call.on("close", () => {
            this.mediaService.send({ type: "CALL_CLOSED" });
            this.remoteStream = null;
            this.notify();
        });

        call.on("error", (err) => {
            this.mediaService.send({ type: "CALL_ERROR", error: err.message || "Media call error" });
        });
    }

    // ── Effect Handlers ───────────────────────────────────────────────────

    private handlePeerEffect = (effect: any) => {
        switch (effect.type) {
            case "CREATE_PEER": {
                const peer = new Peer();
                this.peer = peer;

                peer.on("open", (id) => {
                    this.peerService.send({ type: "PEER_OPEN", peerId: id });
                });

                peer.on("error", (err) => {
                    this.peerService.send({ type: "PEER_ERROR", error: err.message || "Peer error" });
                });

                peer.on("connection", (incomingConn) => {
                    this.connService.send({ type: "INCOMING_CONNECTION", remotePeerId: incomingConn.peer });
                    this.setupConnectionListeners(incomingConn);
                });

                peer.on("call", (incomingCall) => {
                    this.mediaService.send({ type: "INCOMING_CALL", remotePeerId: incomingCall.peer });
                    this.setupMediaListeners(incomingCall);
                });
                break;
            }
            case "DESTROY_PEER": {
                if (this.peer) {
                    this.peer.destroy();
                    this.peer = null;
                }
                break;
            }
        }
    }

    private handleConnEffect = (effect: any) => {
        switch (effect.type) {
            case "CONNECT_TO_PEER": {
                const peer = this.peer;
                if (!peer) return;

                const remotePeerId = this.connService.getContext().remotePeerId;
                if (!remotePeerId) return;

                const conn = peer.connect(remotePeerId);
                this.setupConnectionListeners(conn);
                break;
            }
            case "SEND_DATA": {
                const conn = this.conn;
                if (!conn) return;

                const messages = this.connService.getContext().messages;
                const lastMsg = messages[messages.length - 1];
                if (lastMsg) {
                    conn.send({ text: lastMsg.text, sender: lastMsg.sender });
                }
                break;
            }
            case "CLOSE_CONNECTION": {
                if (this.conn) {
                    this.conn.close();
                    this.conn = null;
                }
                break;
            }
        }
    }

    private handleMediaEffect = async (effect: any) => {
        switch (effect.type) {
            case "ACQUIRE_MEDIA": {
                try {
                    const videoEnabled = this.mediaService.getContext().videoEnabled;
                    const stream = await navigator.mediaDevices.getUserMedia({
                        video: {
                            backgroundBlur: true,
                            facingMode: "environment",
                        },
                        audio: true,
                    });
                    console.log({ stream, capabilities: navigator.mediaDevices.getSupportedConstraints() })
                    this.localStream = stream;
                    this.mediaService.send({ type: "MEDIA_ACQUIRED", stream });
                } catch (err: any) {
                    this.mediaService.send({ type: "MEDIA_ERROR", error: err.message || "Could not access camera/mic" });
                }
                break;
            }
            case "PLACE_CALL": {
                // If we already have an incoming mediaConn, answer it instead of placing a new call
                if (this.mediaConn) {
                    const stream = this.localStream;
                    if (stream) {
                        this.mediaConn.answer(stream);
                    }
                    break;
                }
                const peer = this.peer;
                const stream = this.localStream;
                if (!peer || !stream) return;

                const remotePeerId = this.mediaService.getContext().remotePeerId;
                if (!remotePeerId) return;

                const call = peer.call(remotePeerId, stream);
                this.setupMediaListeners(call);
                break;
            }
            case "ANSWER_CALL": {
                const call = this.mediaConn;
                const stream = this.localStream;
                if (!call || !stream) return;

                call.answer(stream);
                break;
            }
            case "STOP_MEDIA": {
                if (this.localStream) {
                    this.localStream.getTracks().forEach((track) => track.stop());
                    this.localStream = null;
                }
                this.remoteStream = null;
                break;
            }
            case "CLOSE_CALL": {
                if (this.mediaConn) {
                    this.mediaConn.close();
                    this.mediaConn = null;
                }
                break;
            }
            case "TOGGLE_AUDIO_TRACK": {
                if (this.localStream) {
                    const willMute = this.mediaService.getContext().audioMuted;
                    this.localStream.getAudioTracks().forEach((track) => {
                        track.enabled = !willMute;
                    });
                }
                break;
            }
            case "TOGGLE_VIDEO_TRACK": {
                if (this.localStream) {
                    const willEnable = this.mediaService.getContext().videoEnabled;
                    this.localStream.getVideoTracks().forEach((track) => {
                        track.enabled = willEnable;
                    });
                }
                break;
            }
            case "TOGGLE_SCREEN_SHARE_TRACK": {
                const isNowSharing = this.mediaService.getContext().screenSharing;
                if (isNowSharing) {
                    // Start screen sharing
                    try {
                        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
                        this.screenStream = screenStream;
                        this.notify();

                        // Replace the video track on the live PeerJS connection
                        const screenTrack = screenStream.getVideoTracks()[0];
                        if (this.mediaConn && screenTrack) {
                            const sender = (this.mediaConn as any).peerConnection
                                ?.getSenders()
                                ?.find((s: RTCRtpSender) => s.track?.kind === "video");
                            if (sender) {
                                sender.replaceTrack(screenTrack);
                            }
                        }

                        // Listen for browser's native "Stop sharing" button
                        screenTrack?.addEventListener("ended", () => {
                            // Only toggle back if we're still in screen-sharing state
                            if (this.mediaService.getContext().screenSharing) {
                                this.mediaService.send({ type: "TOGGLE_SCREEN_SHARE" });
                            }
                        });
                    } catch {
                        // User cancelled the screen picker — revert the state
                        this.mediaService.send({ type: "TOGGLE_SCREEN_SHARE" });
                    }
                } else {
                    // Stop screen sharing — swap camera track back
                    if (this.screenStream) {
                        this.screenStream.getTracks().forEach((t) => t.stop());
                        this.screenStream = null;
                        this.notify();
                    }
                    if (this.localStream && this.mediaConn) {
                        const cameraTrack = this.localStream.getVideoTracks()[0];
                        if (cameraTrack) {
                            const sender = (this.mediaConn as any).peerConnection
                                ?.getSenders()
                                ?.find((s: RTCRtpSender) => s.track?.kind === "video");
                            if (sender) {
                                sender.replaceTrack(cameraTrack);
                            }
                        }
                    }
                }
                break;
            }
        }
    }

    // ── Actions ───────────────────────────────────────────────────────────

    public connect = () => {
        this.peerService.send({ type: "CONNECT" });
    }

    public connectPeer = (remotePeerId: string) => {
        this.connService.send({ type: "CONNECT_PEER", remotePeerId });
    }

    public sendMessage = (text: string) => {
        this.connService.send({ type: "SEND_MESSAGE", text });
    }

    public disconnect = () => {
        this.connService.send({ type: "DISCONNECT" });
    }

    public startCall = (remotePeerId: string, video: boolean) => {
        this.mediaService.send({ type: "START_CALL", remotePeerId, video });
    }

    public acceptCall = () => {
        this.mediaService.send({ type: "ACCEPT_CALL" });
    }

    public declineCall = () => {
        this.mediaService.send({ type: "DECLINE_CALL" });
    }

    public hangUp = () => {
        this.mediaService.send({ type: "HANG_UP" });
    }

    public toggleAudio = () => {
        this.mediaService.send({ type: "TOGGLE_AUDIO" });
    }

    public toggleVideo = () => {
        this.mediaService.send({ type: "TOGGLE_VIDEO" });
    }

    public toggleScreenShare = () => {
        this.mediaService.send({ type: "TOGGLE_SCREEN_SHARE" });
    }

    public retryPeer = () => {
        this.peerService.send({ type: "RETRY" });
    }

    public destroyPeer = () => {
        this.peerService.send({ type: "DESTROY" });
    }

    public cleanup = () => {
        if (this.conn) this.conn.close();
        if (this.mediaConn) this.mediaConn.close();
        if (this.peer) this.peer.destroy();
        if (this.localStream) {
            this.localStream.getTracks().forEach((t) => t.stop());
        }
        if (this.screenStream) {
            this.screenStream.getTracks().forEach((t) => t.stop());
        }
    }
}
