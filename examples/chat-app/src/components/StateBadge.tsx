export function StateBadge({ label, state }: { label: string; state: string }) {
    const variant =
        state === "open" || state === "chatting" || state === "active"
            ? "success"
            : state === "error"
                ? "error"
                : state === "connecting"
                    ? "warning"
                    : "neutral";

    return (
        <div className={`state-badge state-badge-${variant}`}>
            <span className="state-badge-dot" />
            <span className="state-badge-label">{label}:</span>
            <span className="state-badge-value">{state}</span>
        </div>
    );
}
