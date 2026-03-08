import type React from "react";
import type { MediaState } from "../machines/media-machine";
import type { ConnState, ChatMessage } from "../machines/connection-machine";
import { ChatArea } from "./ChatArea";

export interface MeetingViewProps {
    // Media state & context
    mediaState: MediaState;
    mediaRemotePeerId: string | null;
    mediaAudioMuted: boolean;
    mediaVideoEnabled: boolean;
    mediaScreenSharing: boolean;

    // Video node refs
    setRemoteVideoNode: (node: HTMLVideoElement | null) => void;
    setLocalVideoNode: (node: HTMLVideoElement | null) => void;

    // Media actions
    acceptCall: () => void;
    declineCall: () => void;
    hangUp: () => void;
    toggleAudio: () => void;
    toggleVideo: () => void;
    toggleScreenShare: () => void;

    // Chat
    chatPanelOpen: boolean;
    toggleChatPanel: () => void;
    connState: ConnState;
    messages: ChatMessage[];
    messagesEndRef: React.RefObject<HTMLDivElement | null>;
    messageInput: string;
    setMessageInput: (val: string) => void;
    handleKeyDown: (e: React.KeyboardEvent, action: () => void) => void;
    handleSend: () => void;
}

export function MeetingView({
    mediaState,
    mediaRemotePeerId,
    mediaAudioMuted,
    mediaVideoEnabled,
    mediaScreenSharing,
    setRemoteVideoNode,
    setLocalVideoNode,
    acceptCall,
    declineCall,
    hangUp,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    chatPanelOpen,
    toggleChatPanel,
    connState,
    messages,
    messagesEndRef,
    messageInput,
    setMessageInput,
    handleKeyDown,
    handleSend,
}: MeetingViewProps) {
    const isActive = mediaState === "active";
    const isPreCall = mediaState === "ringing" || mediaState === "calling" || mediaState === "requesting_media";

    return (
        <div className="meeting-layout">
            {/* ── Main Video Area ──────────────────────────────── */}
            <div className="meeting-content">
                <div className="meeting-video-area">
                    {isActive ? (
                        <video
                            ref={setRemoteVideoNode}
                            autoPlay
                            playsInline
                            className={`meeting-remote-video ${!mediaScreenSharing ? 'mirror-video' : ''}`}
                        />
                    ) : (
                        <div className="meeting-video-placeholder">
                            {mediaState === "ringing" ? (
                                <div className="meeting-incoming-call">
                                    <div className="meeting-avatar-ring">
                                        <div className="meeting-avatar">
                                            {mediaRemotePeerId?.charAt(0)?.toUpperCase() || "?"}
                                        </div>
                                    </div>
                                    <h2>Incoming Video Call</h2>
                                    <p className="meeting-caller-id">{mediaRemotePeerId}</p>
                                    <div className="meeting-incoming-actions">
                                        <button className="meeting-control-btn meeting-btn-accept" onClick={acceptCall} title="Accept">
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                                        </button>
                                        <button className="meeting-control-btn meeting-btn-hangup" onClick={declineCall} title="Decline">
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                                        </button>
                                    </div>
                                </div>
                            ) : mediaState === "requesting_media" ? (
                                <div className="meeting-status-msg">
                                    <div className="spinner" />
                                    <p>Requesting camera access…</p>
                                </div>
                            ) : mediaState === "calling" ? (
                                <div className="meeting-status-msg">
                                    <div className="meeting-avatar-ring calling">
                                        <div className="meeting-avatar">
                                            {mediaRemotePeerId?.charAt(0)?.toUpperCase() || "?"}
                                        </div>
                                    </div>
                                    <p>Calling {mediaRemotePeerId}…</p>
                                </div>
                            ) : null}
                        </div>
                    )}

                    {/* Local PiP video */}
                    <video
                        ref={setLocalVideoNode}
                        autoPlay
                        playsInline
                        muted
                        className={`meeting-pip ${isPreCall && !isActive ? 'meeting-pip-large' : ''}`}
                    />
                </div>

                {/* ── Chat Side Panel ─────────────────────────────── */}
                {chatPanelOpen && (
                    <aside className="meeting-chat-panel">
                        <div className="meeting-chat-header">
                            <h3>Chat</h3>
                            <button className="btn btn-icon" onClick={toggleChatPanel} title="Close chat">✕</button>
                        </div>
                        <div className="meeting-chat-body">
                            <ChatArea
                                connState={connState}
                                messages={messages}
                                messagesEndRef={messagesEndRef}
                                messageInput={messageInput}
                                setMessageInput={setMessageInput}
                                handleKeyDown={handleKeyDown}
                                handleSend={handleSend}
                            />
                        </div>
                    </aside>
                )}
            </div>

            {/* ── Bottom Control Bar ──────────────────────────── */}
            <div className="meeting-controls">
                <div className="meeting-controls-center">
                    {/* Mic */}
                    <button
                        className={`meeting-control-btn ${mediaAudioMuted ? 'meeting-btn-muted' : ''}`}
                        onClick={toggleAudio}
                        title={mediaAudioMuted ? "Unmute" : "Mute"}
                        disabled={!isActive}
                    >
                        {mediaAudioMuted ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2c0 .76-.12 1.49-.34 2.18"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
                        ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
                        )}
                    </button>

                    {/* Video */}
                    <button
                        className={`meeting-control-btn ${!mediaVideoEnabled ? 'meeting-btn-muted' : ''}`}
                        onClick={toggleVideo}
                        title={mediaVideoEnabled ? "Stop Video" : "Start Video"}
                        disabled={!isActive}
                    >
                        {!mediaVideoEnabled ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                        ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                        )}
                    </button>

                    {/* Screen Share */}
                    <button
                        className={`meeting-control-btn ${mediaScreenSharing ? 'meeting-btn-active' : ''}`}
                        onClick={toggleScreenShare}
                        title={mediaScreenSharing ? "Stop Sharing" : "Share Screen"}
                        disabled={!isActive}
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                    </button>

                    {/* Chat Toggle */}
                    <button
                        className={`meeting-control-btn ${chatPanelOpen ? 'meeting-btn-active' : ''}`}
                        onClick={toggleChatPanel}
                        title={chatPanelOpen ? "Hide Chat" : "Show Chat"}
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    </button>
                </div>

                {/* Hang Up */}
                <button
                    className="meeting-control-btn meeting-btn-hangup"
                    onClick={hangUp}
                    title="Hang Up"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                </button>
            </div>
        </div>
    );
}
