import { Timestamp } from 'firebase/firestore';

// ─── User ─────────────────────────────────────────────────────────────────────

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  createdAt: Timestamp;
}

export interface OnlineUser {
  uid: string;
  displayName: string;
  photoURL: string | null;
  lastSeen: Timestamp;
  projectId: string;
  isOnline: boolean;
}

// ─── Project ──────────────────────────────────────────────────────────────────

export interface Project {
  id: string;
  name: string;
  key: string; // e.g. "FLOW-"
  description: string;
  ownerId: string;
  memberIds: string[];
  members: ProjectMember[];
  columnOrder: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * MemberRole hierarchy:
 *   owner  – full control, cannot be removed
 *   admin  – can add/remove members, manage roles (except owner)
 *   manager – can add members, assign tasks; cannot manage roles
 *   member  – can create/edit tasks; cannot manage membership
 *   viewer  – read-only access to the project
 */
export type MemberRole = 'owner' | 'admin' | 'manager' | 'member' | 'viewer';

export interface ProjectMember {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  role: MemberRole;
  joinedAt: Timestamp;
  /** Who added this member (uid) */
  addedBy?: string;
}

/** Pending invitation before the invitee accepts */
export interface MemberInvite {
  id: string;
  projectId: string;
  email: string;
  role: MemberRole;
  invitedBy: string;          // uid
  invitedByName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Timestamp;
  expiresAt: Timestamp;
}

/** Roles that are allowed to add / manage members */
export const MANAGE_MEMBER_ROLES: MemberRole[] = ['owner', 'admin', 'manager'];

/** Check whether a given role can add/remove members */
export function canManageMembers(role: MemberRole | undefined): boolean {
  if (!role) return false;
  return MANAGE_MEMBER_ROLES.includes(role);
}

/** Check whether a given role can change OTHER members' roles */
export function canChangeRoles(role: MemberRole | undefined): boolean {
  return role === 'owner' || role === 'admin';
}

// ─── Column ───────────────────────────────────────────────────────────────────

export interface Column {
  id: string;
  projectId: string;
  title: string;
  color: string;
  taskIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ─── Task ─────────────────────────────────────────────────────────────────────

export type Priority = 'critical' | 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'done';

export interface Task {
  id: string;
  projectId: string;
  columnId: string;
  title: string;
  description: string; // Markdown

  priority: Priority;
  status: TaskStatus;

  // ── Multi-assignee (full objects stored for display, IDs for queries) ──────
  assigneeIds: string[];
  assignees: ProjectMember[];

  // ── Convenience primary assignee fields (for "My Tasks" filter queries) ────
  /** UID of the primary assignee (first in assignees array, or null) */
  assigneeId: string | null;
  /** Email of the primary assignee — stored for quick display/filter */
  assigneeEmail: string | null;

  reporterId: string;
  reporter: ProjectMember | null;

  labels: string[];
  dueDate: Timestamp | null;
  storyPoints: number | null;
  order: number;
  taskNumber: number; // e.g. FLOW-42
  attachments: Attachment[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
  uploadedBy: string;
  uploadedAt: Timestamp;
}

// ─── Activity Log ─────────────────────────────────────────────────────────────

export type ActivityType =
  | 'task_created'
  | 'task_moved'
  | 'task_updated'
  | 'task_assigned'
  | 'task_deleted'
  | 'comment_added'
  | 'member_joined';

export interface ActivityLog {
  id: string;
  projectId: string;
  taskId?: string;
  taskTitle?: string;
  userId: string;
  userDisplayName: string;
  userPhotoURL: string | null;
  type: ActivityType;
  payload: Record<string, string>;
  createdAt: Timestamp;
}

// ─── Comment ──────────────────────────────────────────────────────────────────

export interface Comment {
  id: string;
  taskId: string;
  projectId: string;
  authorId: string;
  author: ProjectMember | null;
  content: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ─── Board State (client-side) ────────────────────────────────────────────────

export interface BoardState {
  project: Project | null;
  columns: Record<string, Column>;
  tasks: Record<string, Task>;
  columnOrder: string[];
}

// ─── Drag & Drop ─────────────────────────────────────────────────────────────

export interface DragResult {
  draggableId: string;
  source: {
    droppableId: string;
    index: number;
  };
  destination: {
    droppableId: string;
    index: number;
  } | null;
}
