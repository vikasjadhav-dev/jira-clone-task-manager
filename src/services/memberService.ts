/**
 * memberService.ts
 *
 * Handles all project-membership operations:
 *  - Email-based user lookup
 *  - Adding / removing members with role enforcement
 *  - Role updates (owner/admin only)
 *  - Writing to BOTH the denormalised members[] array on the project doc
 *    AND to the /projects/{id}/members/{uid} sub-collection (for onSnapshot hooks)
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  writeBatch,
  arrayUnion,
  arrayRemove,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  ProjectMember,
  MemberRole,
  MemberInvite,
  canManageMembers,
  canChangeRoles,
} from '@/types';
import { Timestamp } from 'firebase/firestore';

// ─── User lookup ──────────────────────────────────────────────────────────────

/**
 * Look up a user document by email address.
 * Returns null when the email is not registered.
 */
export async function findUserByEmail(email: string): Promise<{
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
} | null> {
  const q = query(
    collection(db, 'users'),
    where('email', '==', email.toLowerCase().trim())
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return {
    uid: d.id,
    email: d.data().email,
    displayName: d.data().displayName ?? email.split('@')[0],
    photoURL: d.data().photoURL ?? null,
  };
}

// ─── Member sub-collection helpers ───────────────────────────────────────────

function memberDocRef(projectId: string, uid: string) {
  return doc(db, 'projects', projectId, 'members', uid);
}

function membersColRef(projectId: string) {
  return collection(db, 'projects', projectId, 'members');
}

// ─── Add member ───────────────────────────────────────────────────────────────

export interface AddMemberParams {
  projectId: string;
  /** The member being added */
  newMember: { uid: string; email: string; displayName: string; photoURL: string | null };
  role: MemberRole;
  /** The actor performing the add — must have canManageMembers role */
  actor: ProjectMember;
}

/**
 * Adds a user as a project member.
 * Throws if the actor does not have sufficient privileges.
 * Writes atomically to:
 *   - project.memberIds  (array)
 *   - project.members    (denormalised array)
 *   - /members/{uid}     (sub-collection — used by onSnapshot hook)
 */
export async function addMember({
  projectId,
  newMember,
  role,
  actor,
}: AddMemberParams): Promise<void> {
  if (!canManageMembers(actor.role)) {
    throw new Error(
      `You need to be an admin or project manager to add members. Your role: ${actor.role}`
    );
  }

  // Prevent escalating to owner
  if (role === 'owner') {
    throw new Error('Cannot assign the owner role when adding a member.');
  }

  const member: ProjectMember = {
    uid: newMember.uid,
    email: newMember.email,
    displayName: newMember.displayName,
    photoURL: newMember.photoURL,
    role,
    joinedAt: Timestamp.now(),
    addedBy: actor.uid,
  };

  const batch = writeBatch(db);

  // 1. Project doc — denormalised arrays
  const projectRef = doc(db, 'projects', projectId);
  batch.update(projectRef, {
    memberIds: arrayUnion(newMember.uid),
    members: arrayUnion(member),
    updatedAt: serverTimestamp(),
  });

  // 2. members sub-collection document
  batch.set(memberDocRef(projectId, newMember.uid), {
    ...member,
    joinedAt: serverTimestamp(),
  });

  await batch.commit();
}

// ─── Remove member ────────────────────────────────────────────────────────────

export async function removeMember(
  projectId: string,
  targetMember: ProjectMember,
  actor: ProjectMember
): Promise<void> {
  if (!canManageMembers(actor.role)) {
    throw new Error('Insufficient permissions to remove members.');
  }
  if (targetMember.role === 'owner') {
    throw new Error('The project owner cannot be removed.');
  }
  // Admins cannot remove other admins (only owner can)
  if (targetMember.role === 'admin' && actor.role !== 'owner') {
    throw new Error('Only the project owner can remove admins.');
  }

  const batch = writeBatch(db);

  const projectRef = doc(db, 'projects', projectId);
  batch.update(projectRef, {
    memberIds: arrayRemove(targetMember.uid),
    members: arrayRemove(targetMember),
    updatedAt: serverTimestamp(),
  });

  batch.delete(memberDocRef(projectId, targetMember.uid));

  await batch.commit();
}

// ─── Update role ──────────────────────────────────────────────────────────────

export async function updateMemberRole(
  projectId: string,
  target: ProjectMember,
  newRole: MemberRole,
  actor: ProjectMember
): Promise<void> {
  if (!canChangeRoles(actor.role)) {
    throw new Error('Only owners and admins can change member roles.');
  }
  if (target.role === 'owner') {
    throw new Error('Cannot change the role of the project owner.');
  }
  if (newRole === 'owner') {
    throw new Error('Cannot assign the owner role.');
  }

  const updatedMember: ProjectMember = { ...target, role: newRole };

  const batch = writeBatch(db);

  // Replace in denormalised array: remove old, add updated
  const projectRef = doc(db, 'projects', projectId);
  batch.update(projectRef, {
    members: arrayRemove(target),
    updatedAt: serverTimestamp(),
  });
  // Firestore doesn't support "update array element" — two operations needed
  await batch.commit();

  const batch2 = writeBatch(db);
  batch2.update(projectRef, {
    members: arrayUnion(updatedMember),
    updatedAt: serverTimestamp(),
  });
  batch2.update(memberDocRef(projectId, target.uid), {
    role: newRole,
  });
  await batch2.commit();
}

// ─── Get members (one-time) ───────────────────────────────────────────────────

export async function getProjectMembers(projectId: string): Promise<ProjectMember[]> {
  const snap = await getDocs(membersColRef(projectId));
  return snap.docs.map((d) => d.data() as ProjectMember);
}

// ─── Real-time subscription ───────────────────────────────────────────────────

/**
 * Subscribe to the members sub-collection with onSnapshot.
 * Used by the useProjectMembers hook.
 */
export function subscribeToMembers(
  projectId: string,
  callback: (members: ProjectMember[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    membersColRef(projectId),
    (snap) => {
      const members = snap.docs.map((d) => d.data() as ProjectMember);
      callback(members);
    },
    (err) => {
      console.error('Members snapshot error:', err);
      onError?.(err);
    }
  );
}

// ─── Sync existing members array → sub-collection (migration helper) ─────────

/**
 * One-time migration: copies members[] from the project doc into the
 * /members sub-collection so onSnapshot hooks work correctly.
 * Safe to call on existing projects.
 */
export async function syncMembersSubcollection(projectId: string): Promise<void> {
  const projectSnap = await getDoc(doc(db, 'projects', projectId));
  if (!projectSnap.exists()) return;

  const members: ProjectMember[] = projectSnap.data().members ?? [];
  const batch = writeBatch(db);

  for (const m of members) {
    batch.set(memberDocRef(projectId, m.uid), m, { merge: true });
  }

  await batch.commit();
}

// ─── Check membership ─────────────────────────────────────────────────────────

export async function getMemberRole(
  projectId: string,
  uid: string
): Promise<MemberRole | null> {
  const snap = await getDoc(memberDocRef(projectId, uid));
  if (!snap.exists()) return null;
  return (snap.data() as ProjectMember).role;
}
