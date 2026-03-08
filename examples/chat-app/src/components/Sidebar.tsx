import type React from "react";
import type { ConnState } from "../machines/connection-machine";
import type { MediaState } from "../machines/media-machine";
import type { PeerState } from "../machines/peer-machine";

export interface SidebarProps {
    peerId: string | null;
    connState: ConnState;
    mediaState: MediaState;
    remoteIdInput: string;
    setRemoteIdInput: (val: string) => void;
    handleConnectPeer: () => void;
    handleKeyDown: (e: React.KeyboardEvent, action: () => void) => void;
    startCall: (id: string, video: boolean) => void;
    remotePeerId: string | null;
    disconnect: () => void;
    connError: string | null;
    peerState: PeerState;
    mediaError: string | null;
    copied: boolean;
    handleCopyId: () => void;
}

export function Sidebar({
    peerId,
    connState,
    mediaState,
    remoteIdInput,
    setRemoteIdInput,
    handleConnectPeer,
    handleKeyDown,
    startCall,
    remotePeerId,
    disconnect,
    connError,
    peerState,
    mediaError,
    copied,
    handleCopyId
}: SidebarProps) {
    return (
        <aside className="sidebar">
            <div className="id-card">
                <label>Your Peer ID</label>
                <div className="id-display">
                    <code>{peerId}</code>
                    <button
                        className="btn btn-icon"
                        onClick={handleCopyId}
                        title="Copy ID"
                    >
                        {copied ? "✓" : "⧉"}
                    </button>
                </div>
            </div>

            {/* Connect to remote peer */}
            {(connState === "idle" || connState === "closed") && (
                <div className="connect-form">
                    <label>Connect to a Peer</label>
                    <input
                        type="text"
                        className="input"
                        placeholder="Enter remote Peer ID"
                        value={remoteIdInput}
                        onChange={(e) => setRemoteIdInput(e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, handleConnectPeer)}
                    />
                    <div className="btn-group">
                        {(connState === "idle" || connState === "closed") && (
                            <button
                                className="btn btn-primary"
                                onClick={handleConnectPeer}
                                disabled={!remoteIdInput.trim()}
                            >
                                Chat
                            </button>
                        )}
                        {(mediaState === "idle" || mediaState === "ended") && (
                            <button
                                className="btn btn-success"
                                onClick={() => {
                                    if (remoteIdInput.trim()) startCall(remoteIdInput.trim(), true);
                                }}
                                disabled={!remoteIdInput.trim()}
                            >
                                Video Call
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Connection info */}
            {connState === "connecting" && (
                <div className="connect-info">
                    <div className="spinner spinner-small" />
                    <span>Connecting…</span>
                </div>
            )}

            {connState === "chatting" && (
                <div className="connect-info connected-info">
                    <span className="online-dot" />
                    <span>Chatting with {remotePeerId?.slice(0, 8)}…</span>
                    <div className="btn-group">
                        <button
                            className="btn btn-danger btn-small"
                            onClick={disconnect}
                        >
                            Disconnect
                        </button>
                        {(mediaState === "idle" || mediaState === "ended") && (
                            <button
                                className="btn btn-success btn-small"
                                onClick={() => {
                                    if (remotePeerId) startCall(remotePeerId, true);
                                }}
                            >
                                Video Call
                            </button>
                        )}
                    </div>
                </div>
            )}

            {connState === "error" && (
                <div className="connect-info error-info">
                    <span>⚠️ {connError}</span>
                    <button
                        className="btn btn-danger btn-small"
                        onClick={disconnect}
                    >
                        Close
                    </button>
                </div>
            )}

            {/* State debug panel */}
            <div className="debug-panel">
                <label>State Machine</label>
                <div className="debug-row">
                    <span>Peer:</span>
                    <code>{peerState}</code>
                </div>
                <div className="debug-row">
                    <span>Connection:</span>
                    <code>{connState}</code>
                </div>
                <div className="debug-row">
                    <span>Media:</span>
                    <code>{mediaState}</code>
                </div>
            </div>
            {mediaError && (
                <div className="connect-info error-info">
                    <span>Video: ⚠️ {mediaError}</span>
                </div>
            )}
        </aside>
    );
}
