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
  orderBy,
  serverTimestamp,
  runTransaction,
  writeBatch,
  increment,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Task, Priority, TaskStatus, ProjectMember, ActivityLog, ActivityType } from '@/types';

// ─── Task CRUD ────────────────────────────────────────────────────────────────

export async function createTask(
  projectId: string,
  columnId: string,
  title: string,
  description: string,
  priority: Priority,
  reporter: ProjectMember,
  assignees: ProjectMember[] = []
): Promise<string> {
  // Use transaction to atomically increment task counter and create task
  return await runTransaction(db, async (transaction) => {
    const projectRef = doc(db, 'projects', projectId);
    const projectSnap = await transaction.get(projectRef);

    if (!projectSnap.exists()) throw new Error('Project not found');

    const projectData = projectSnap.data();
    const taskNumber = (projectData.taskCounter ?? 0) + 1;

    const taskRef = doc(collection(db, 'projects', projectId, 'tasks'));

    transaction.set(taskRef, {
      id: taskRef.id,
      projectId,
      columnId,
      title,
      description,
      priority,
      status: 'todo' as TaskStatus,
      assigneeIds: assignees.map((a) => a.uid),
      assignees,
      reporterId: reporter.uid,
      reporter,
      labels: [],
      dueDate: null,
      storyPoints: null,
      order: Date.now(),
      taskNumber,
      attachments: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Update column's taskIds
    const colRef = doc(db, 'projects', projectId, 'columns', columnId);
    transaction.update(colRef, {
      taskIds: arrayUnion(taskRef.id),
      updatedAt: serverTimestamp(),
    });

    // Increment project task counter
    transaction.update(projectRef, {
      taskCounter: increment(1),
      updatedAt: serverTimestamp(),
    });

    return taskRef.id;
  });
}

export async function updateTask(
  projectId: string,
  taskId: string,
  updates: Partial<Task>
): Promise<void> {
  // Use transaction to prevent concurrent overwrites
  await runTransaction(db, async (transaction) => {
    const taskRef = doc(db, 'projects', projectId, 'tasks', taskId);
    const taskSnap = await transaction.get(taskRef);

    if (!taskSnap.exists()) throw new Error('Task not found');

    transaction.update(taskRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function deleteTask(
  projectId: string,
  taskId: string,
  columnId: string
): Promise<void> {
  const batch = writeBatch(db);

  batch.delete(doc(db, 'projects', projectId, 'tasks', taskId));

  batch.update(doc(db, 'projects', projectId, 'columns', columnId), {
    taskIds: arrayRemove(taskId),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

// ─── Drag and Drop Move ───────────────────────────────────────────────────────

export interface MoveTaskParams {
  projectId: string;
  taskId: string;
  sourceColumnId: string;
  destColumnId: string;
  sourceTaskIds: string[];
  destTaskIds: string[];
}

export async function moveTask(params: MoveTaskParams): Promise<void> {
  const {
    projectId,
    taskId,
    sourceColumnId,
    destColumnId,
    sourceTaskIds,
    destTaskIds,
  } = params;

  await runTransaction(db, async (transaction) => {
    const taskRef = doc(db, 'projects', projectId, 'tasks', taskId);
    const srcColRef = doc(db, 'projects', projectId, 'columns', sourceColumnId);
    const dstColRef = doc(db, 'projects', projectId, 'columns', destColumnId);

    // Verify task still exists
    const taskSnap = await transaction.get(taskRef);
    if (!taskSnap.exists()) throw new Error('Task not found');

    // Update task's columnId and order
    transaction.update(taskRef, {
      columnId: destColumnId,
      order: Date.now(),
      updatedAt: serverTimestamp(),
    });

    // Update source column
    transaction.update(srcColRef, {
      taskIds: sourceTaskIds,
      updatedAt: serverTimestamp(),
    });

    // Update destination column (if different)
    if (sourceColumnId !== destColumnId) {
      transaction.update(dstColRef, {
        taskIds: destTaskIds,
        updatedAt: serverTimestamp(),
      });
    }
  });
}

// ─── Assignees ────────────────────────────────────────────────────────────────

export async function assignTask(
  projectId: string,
  taskId: string,
  member: ProjectMember
): Promise<void> {
  await updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
    assigneeIds: arrayUnion(member.uid),
    assignees: arrayUnion(member),
    updatedAt: serverTimestamp(),
  });
}

export async function unassignTask(
  projectId: string,
  taskId: string,
  member: ProjectMember
): Promise<void> {
  await updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
    assigneeIds: arrayRemove(member.uid),
    assignees: arrayRemove(member),
    updatedAt: serverTimestamp(),
  });
}

// ─── Activity Log ─────────────────────────────────────────────────────────────

export async function logActivity(
  projectId: string,
  userId: string,
  userDisplayName: string,
  userPhotoURL: string | null,
  type: ActivityType,
  payload: Record<string, string>,
  taskId?: string,
  taskTitle?: string
): Promise<void> {
  await addDoc(collection(db, 'projects', projectId, 'activity'), {
    projectId,
    taskId,
    taskTitle,
    userId,
    userDisplayName,
    userPhotoURL,
    type,
    payload,
    createdAt: serverTimestamp(),
  });
}

export async function getActivity(projectId: string): Promise<ActivityLog[]> {
  const q = query(
    collection(db, 'projects', projectId, 'activity'),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityLog));
}

// ─── Comments ─────────────────────────────────────────────────────────────────

export async function addComment(
  projectId: string,
  taskId: string,
  content: string,
  author: ProjectMember
): Promise<string> {
  const ref = await addDoc(
    collection(db, 'projects', projectId, 'tasks', taskId, 'comments'),
    {
      taskId,
      projectId,
      authorId: author.uid,
      author,
      content,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
  );
  return ref.id;
}

export async function getTaskById(projectId: string, taskId: string): Promise<Task | null> {
  const snap = await getDoc(doc(db, 'projects', projectId, 'tasks', taskId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Task) : null;
}
