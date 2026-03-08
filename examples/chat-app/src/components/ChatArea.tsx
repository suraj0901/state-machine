import type React from "react";
import type { ChatMessage, ConnState } from "../machines/connection-machine";

export interface ChatAreaProps {
    connState: ConnState;
    messages: ChatMessage[];
    messagesEndRef: React.RefObject<HTMLDivElement | null>;
    messageInput: string;
    setMessageInput: (val: string) => void;
    handleKeyDown: (e: React.KeyboardEvent, action: () => void) => void;
    handleSend: () => void;
}

export function ChatArea({
    connState,
    messages,
    messagesEndRef,
    messageInput,
    setMessageInput,
    handleKeyDown,
    handleSend
}: ChatAreaProps) {
    if (connState === "chatting") {
        return (
            <>
                <div className="messages">
                    {messages.length === 0 && (
                        <div className="empty-chat">
                            <p>No messages yet. Say hello! 👋</p>
                        </div>
                    )}
                    {messages.map((msg) => (
                        <div
                            key={msg.id}
                            className={`message ${msg.sender === "me" ? "message-sent" : "message-received"}`}
                        >
                            <div className="message-bubble">
                                <p className="message-text">{msg.text}</p>
                                <span className="message-time">
                                    {new Date(msg.timestamp).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </span>
                            </div>
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>
                <div className="message-input-area">
                    <input
                        type="text"
                        className="input message-input"
                        placeholder="Type a message…"
                        value={messageInput}
                        onChange={(e) => setMessageInput(e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, handleSend)}
                        autoFocus
                    />
                    <button
                        className="btn btn-primary btn-send"
                        onClick={handleSend}
                        disabled={!messageInput.trim()}
                    >
                        Send
                    </button>
                </div>
            </>
        );
    }

    return (
        <div className="chat-placeholder">
            <div className="chat-placeholder-icon">💬</div>
            <p>
                {connState === "connecting"
                    ? "Establishing data connection…"
                    : "Enter a Peer ID to start chatting"}
            </p>
        </div>
    );
}
