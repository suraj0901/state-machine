import { useState, useRef, useEffect } from "react";
import { usePeerClient } from "./hooks/usePeerClient";

// Import components
import { StateBadge } from "./components/StateBadge";
import { ConnectPanel, ConnectingPanel, ErrorPanel } from "./components/ConnectionPanels";
import { Sidebar } from "./components/Sidebar";
import { MeetingView } from "./components/MeetingView";
import { ChatArea } from "./components/ChatArea";

export function App() {
    const { client, snapshot } = usePeerClient();
    const { peer, conn, media, localStream, remoteStream } = snapshot;

    // Sync streams to video nodes
    const [localVideoNode, setLocalVideoNode] = useState<HTMLVideoElement | null>(null);
    const [remoteVideoNode, setRemoteVideoNode] = useState<HTMLVideoElement | null>(null);

    useEffect(() => {
        if (localVideoNode) {
            localVideoNode.srcObject = localStream;
        }
    }, [localVideoNode, localStream]);

    useEffect(() => {
        if (remoteVideoNode) {
            remoteVideoNode.srcObject = remoteStream;
        }
    }, [remoteVideoNode, remoteStream]);

    const [remoteIdInput, setRemoteIdInput] = useState("");
    const [messageInput, setMessageInput] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [copied, setCopied] = useState(false);
    const [chatPanelOpen, setChatPanelOpen] = useState(false);

    // Determine if we're in a "meeting" (any media state except idle/ended/error)
    const inMeeting = media.state !== "idle" && media.state !== "ended" && media.state !== "error";

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [conn.context.messages]);

    const handleCopyId = () => {
        if (peer.context.peerId) {
            navigator.clipboard.writeText(peer.context.peerId);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleConnectPeer = () => {
        if (remoteIdInput.trim()) {
            client.connectPeer(remoteIdInput.trim());
            setRemoteIdInput("");
        }
    };

    const handleSend = () => {
        if (messageInput.trim()) {
            client.sendMessage(messageInput.trim());
            setMessageInput("");
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent, action: () => void) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            action();
        }
    };

    return (
        <div className={`app ${inMeeting ? 'app-meeting' : ''}`}>
            {/* Header */}
            <header className="header">
                <div className="header-left">
                    <h1 className="logo">
                        <span className="logo-icon">◈</span> PeerChat
                    </h1>
                    <span className="subtitle">statechart-powered p2p chat</span>
                </div>
                <div className="state-badges">
                    <StateBadge label="Peer" state={peer.state} />
                    <StateBadge label="Conn" state={conn.state} />
                    <StateBadge label="Media" state={media.state} />
                </div>
            </header>

            {/* Main Content */}
            <main className="main">
                {/* ── Disconnected: show connect button ──────────────── */}
                {peer.state === "disconnected" && <ConnectPanel connect={client.connect} />}

                {/* ── Connecting: show spinner ───────────────────────── */}
                {peer.state === "connecting" && <ConnectingPanel />}

                {/* ── Peer Error ─────────────────────────────────────── */}
                {peer.state === "error" && (
                    <ErrorPanel error={peer.context.error || "Unknown error"} retry={client.retryPeer} />
                )}

                {/* ── Peer Open ──────────────────────────────────────── */}
                {peer.state === "open" && (
                    inMeeting ? (
                        /* ── Meeting Mode: Zoom/GMeet layout ──────────── */
                        <MeetingView
                            mediaState={media.state}
                            mediaRemotePeerId={media.context.remotePeerId}
                            mediaAudioMuted={media.context.audioMuted}
                            mediaVideoEnabled={media.context.videoEnabled}
                            mediaScreenSharing={media.context.screenSharing}
                            setRemoteVideoNode={setRemoteVideoNode}
                            setLocalVideoNode={setLocalVideoNode}
                            acceptCall={client.acceptCall}
                            declineCall={client.declineCall}
                            hangUp={client.hangUp}
                            toggleAudio={client.toggleAudio}
                            toggleVideo={client.toggleVideo}
                            toggleScreenShare={client.toggleScreenShare}
                            chatPanelOpen={chatPanelOpen}
                            toggleChatPanel={() => setChatPanelOpen(v => !v)}
                            connState={conn.state}
                            messages={conn.context.messages}
                            messagesEndRef={messagesEndRef}
                            messageInput={messageInput}
                            setMessageInput={setMessageInput}
                            handleKeyDown={handleKeyDown}
                            handleSend={handleSend}
                        />
                    ) : (
                        /* ── Normal Mode: sidebar + chat ──────────────── */
                        <div className="chat-layout">
                            <Sidebar
                                peerId={peer.context.peerId}
                                connState={conn.state}
                                mediaState={media.state}
                                remoteIdInput={remoteIdInput}
                                setRemoteIdInput={setRemoteIdInput}
                                handleConnectPeer={handleConnectPeer}
                                handleKeyDown={handleKeyDown}
                                startCall={client.startCall}
                                remotePeerId={conn.context.remotePeerId}
                                disconnect={client.disconnect}
                                connError={conn.context.error}
                                peerState={peer.state}
                                mediaError={media.context.error}
                                copied={copied}
                                handleCopyId={handleCopyId}
                            />

                            {/* Chat area */}
                            <section className="chat-area">
                                <ChatArea
                                    connState={conn.state}
                                    messages={conn.context.messages}
                                    messagesEndRef={messagesEndRef}
                                    messageInput={messageInput}
                                    setMessageInput={setMessageInput}
                                    handleKeyDown={handleKeyDown}
                                    handleSend={handleSend}
                                />
                            </section>
                        </div>
                    )
                )}
            </main>
        </div>
    );
}
