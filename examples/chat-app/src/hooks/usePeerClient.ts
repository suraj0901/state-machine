import { useRef, useSyncExternalStore, useEffect } from "react";
import { PeerClient, type ClientSnapshot } from "../core/PeerClient";

export function usePeerClient() {
    const clientRef = useRef<PeerClient | null>(null);
    if (clientRef.current === null) {
        clientRef.current = new PeerClient();
    }
    const client = clientRef.current;

    const snapshot = useSyncExternalStore<ClientSnapshot>(
        client.subscribe.bind(client),
        client.getSnapshot.bind(client)
    );

    // Provide a convenient cleanup on unmount for the parent component if desired,
    // though typically the client lives for the lifetime of the component.
    useEffect(() => {
        return () => {
            client.cleanup();
        };
    }, [client]);

    return { client, snapshot };
}
