import { useState, useEffect, useRef } from 'react';
import {
  registerPresence,
  subscribeToPresence,
  PresenceUser,
} from '@/services/presenceService';
import { useAuth } from '@/context/AuthContext';

/**
 * usePresence — registers the current user as "online" in the given project
 * and returns a live list of all online users.
 */
export function usePresence(projectId: string | null) {
  const { currentUser } = useAuth();
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Register this user's presence
  useEffect(() => {
    if (!projectId || !currentUser) return;

    const cleanup = registerPresence(
      currentUser.uid,
      currentUser.displayName ?? 'Anonymous',
      currentUser.photoURL,
      projectId
    );
    cleanupRef.current = cleanup;

    return () => {
      cleanup();
      cleanupRef.current = null;
    };
  }, [projectId, currentUser]);

  // Subscribe to all online users
  useEffect(() => {
    if (!projectId) return;

    const unsubscribe = subscribeToPresence(projectId, (users) => {
      setOnlineUsers(users);
    });

    return unsubscribe;
  }, [projectId]);

  return { onlineUsers };
}
