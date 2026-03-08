export function ConnectPanel({ connect }: { connect: () => void }) {
    return (
        <div className="panel center-panel">
            <div className="panel-icon">🔌</div>
            <h2>Connect to PeerJS Network</h2>
            <p className="panel-desc">
                Create a peer to get your unique ID and start chatting with others.
            </p>
            <button className="btn btn-primary" onClick={connect}>
                Connect
            </button>
        </div>
    );
}

export function ConnectingPanel() {
    return (
        <div className="panel center-panel">
            <div className="spinner" />
            <h2>Connecting to signaling server…</h2>
            <p className="panel-desc">
                Establishing connection with PeerJS broker.
            </p>
        </div>
    );
}

export function ErrorPanel({ error, retry }: { error: string; retry: () => void }) {
    return (
        <div className="panel center-panel error-panel">
            <div className="panel-icon">⚠️</div>
            <h2>Peer Error</h2>
            <p className="error-text">{error}</p>
            <button className="btn btn-primary" onClick={retry}>
                Retry
            </button>
        </div>
    );
}
