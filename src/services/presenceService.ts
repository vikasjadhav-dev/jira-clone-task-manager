import {
  ref,
  set,
  onDisconnect,
  serverTimestamp,
  onValue,
  remove,
} from 'firebase/database';
import {
  doc,
  setDoc,
  deleteDoc,
  collection,
  onSnapshot,
  serverTimestamp as firestoreTimestamp,
} from 'firebase/firestore';
import { rtdb, db } from '@/lib/firebase';

export interface PresenceUser {
  uid: string;
  displayName: string;
  photoURL: string | null;
  lastSeen: number;
  projectId: string;
}

/**
 * Registers the user as "online" in this project using RTDB for real-time presence.
 * Automatically cleans up on disconnect.
 */
export function registerPresence(
  uid: string,
  displayName: string,
  photoURL: string | null,
  projectId: string
): () => void {
  const presenceRef = ref(rtdb, `presence/${projectId}/${uid}`);

  const presenceData: Omit<PresenceUser, 'lastSeen'> & { lastSeen: object } = {
    uid,
    displayName,
    photoURL,
    projectId,
    lastSeen: serverTimestamp(),
  };

  // Set presence and configure disconnect handler
  set(presenceRef, presenceData);
  onDisconnect(presenceRef).remove();

  // Mirror to Firestore for persistence
  const firestorePresenceRef = doc(db, 'projects', projectId, 'presence', uid);
  setDoc(firestorePresenceRef, {
    uid,
    displayName,
    photoURL,
    projectId,
    isOnline: true,
    lastSeen: firestoreTimestamp(),
  });

  // Cleanup function
  return () => {
    remove(presenceRef);
    deleteDoc(firestorePresenceRef);
  };
}

/**
 * Subscribe to real-time presence for a project using RTDB.
 */
export function subscribeToPresence(
  projectId: string,
  callback: (users: PresenceUser[]) => void
): () => void {
  const presenceRef = ref(rtdb, `presence/${projectId}`);

  const unsubscribe = onValue(presenceRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      callback([]);
      return;
    }
    const users: PresenceUser[] = Object.values(data);
    callback(users);
  });

  return () => unsubscribe();
}

/**
 * Subscribe to presence via Firestore (fallback / additional data).
 */
export function subscribeToFirestorePresence(
  projectId: string,
  callback: (users: PresenceUser[]) => void
): () => void {
  const presenceCol = collection(db, 'projects', projectId, 'presence');

  return onSnapshot(presenceCol, (snap) => {
    const users = snap.docs.map((d) => d.data() as PresenceUser);
    callback(users);
  });
}
