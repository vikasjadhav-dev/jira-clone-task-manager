import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
  writeBatch,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Project, ProjectMember, Column } from '@/types';
import { v4 as uuidv4 } from 'uuid';

const DEFAULT_COLUMNS = [
  { id: uuidv4(), title: 'To Do', color: '#6366f1', taskIds: [] },
  { id: uuidv4(), title: 'In Progress', color: '#f59e0b', taskIds: [] },
  { id: uuidv4(), title: 'In Review', color: '#8b5cf6', taskIds: [] },
  { id: uuidv4(), title: 'Done', color: '#10b981', taskIds: [] },
];

export async function createProject(
  name: string,
  description: string,
  owner: ProjectMember
): Promise<string> {
  const batch = writeBatch(db);

  const projectRef = doc(collection(db, 'projects'));
  const projectKey = name.replace(/\s+/g, '').toUpperCase().slice(0, 5) + '-';

  const columnIds = DEFAULT_COLUMNS.map((c) => c.id);

  batch.set(projectRef, {
    name,
    key: projectKey,
    description,
    ownerId: owner.uid,
    memberIds: [owner.uid],
    members: [owner],
    columnOrder: columnIds,
    taskCounter: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const col of DEFAULT_COLUMNS) {
    const colRef = doc(db, 'projects', projectRef.id, 'columns', col.id);
    batch.set(colRef, {
      ...col,
      projectId: projectRef.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Write owner into members sub-collection (source of truth for role checks)
  const ownerMemberRef = doc(db, 'projects', projectRef.id, 'members', owner.uid);
  batch.set(ownerMemberRef, {
    ...owner,
    role: 'owner',
    joinedAt: serverTimestamp(),
    addedBy: owner.uid,
  });

  await batch.commit();
  return projectRef.id;
}

export async function getProject(projectId: string): Promise<Project | null> {
  const snap = await getDoc(doc(db, 'projects', projectId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Project) : null;
}

export async function getUserProjects(userId: string): Promise<Project[]> {
  const q = query(
    collection(db, 'projects'),
    where('memberIds', 'array-contains', userId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
}

export async function updateProject(
  projectId: string,
  updates: Partial<Project>
): Promise<void> {
  await updateDoc(doc(db, 'projects', projectId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteProject(projectId: string): Promise<void> {
  await deleteDoc(doc(db, 'projects', projectId));
}

export async function addProjectMember(
  projectId: string,
  member: ProjectMember
): Promise<void> {
  await updateDoc(doc(db, 'projects', projectId), {
    memberIds: arrayUnion(member.uid),
    members: arrayUnion(member),
    updatedAt: serverTimestamp(),
  });
}

export async function removeProjectMember(
  projectId: string,
  member: ProjectMember
): Promise<void> {
  await updateDoc(doc(db, 'projects', projectId), {
    memberIds: arrayRemove(member.uid),
    members: arrayRemove(member),
    updatedAt: serverTimestamp(),
  });
}

export async function getProjectColumns(projectId: string): Promise<Column[]> {
  const snap = await getDocs(collection(db, 'projects', projectId, 'columns'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Column));
}

export async function addColumn(
  projectId: string,
  title: string,
  color: string
): Promise<string> {
  const colId = uuidv4();
  const batch = writeBatch(db);

  const colRef = doc(db, 'projects', projectId, 'columns', colId);
  batch.set(colRef, {
    id: colId,
    projectId,
    title,
    color,
    taskIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'projects', projectId), {
    columnOrder: arrayUnion(colId),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  return colId;
}

export async function updateColumn(
  projectId: string,
  columnId: string,
  updates: Partial<Column>
): Promise<void> {
  await updateDoc(doc(db, 'projects', projectId, 'columns', columnId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteColumn(
  projectId: string,
  columnId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'projects', projectId, 'columns', columnId));
  batch.update(doc(db, 'projects', projectId), {
    columnOrder: arrayRemove(columnId),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}
