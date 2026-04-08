import { useState, useEffect, useRef, useCallback } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Project, Column, Task, ActivityLog, BoardState } from '@/types';

interface UseProjectSyncReturn {
  boardState: BoardState;
  activity: ActivityLog[];
  loading: boolean;
  error: string | null;
}

/**
 * useProjectSync — subscribes to Firestore onSnapshot listeners for:
 *   - Project metadata
 *   - All columns (subcollection)
 *   - All tasks (subcollection)
 *   - Activity log (subcollection)
 *
 * Changes by any user propagate instantly to all connected clients.
 * Unsubscribes cleanly on unmount or projectId change.
 */
export function useProjectSync(projectId: string | null): UseProjectSyncReturn {
  const [boardState, setBoardState] = useState<BoardState>({
    project: null,
    columns: {},
    tasks: {},
    columnOrder: [],
  });
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Track which sub-listeners are ready
  const readyRef = useRef({ project: false, columns: false, tasks: false });

  const checkAllReady = useCallback(() => {
    if (
      readyRef.current.project &&
      readyRef.current.columns &&
      readyRef.current.tasks
    ) {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!projectId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    readyRef.current = { project: false, columns: false, tasks: false };

    // ── 1. Project document listener ──────────────────────────────────────────
    const unsubProject = onSnapshot(
      doc(db, 'projects', projectId),
      (snap) => {
        if (!snap.exists()) {
          setError('Project not found');
          setLoading(false);
          return;
        }
        const project = { id: snap.id, ...snap.data() } as Project;
        setBoardState((prev) => ({
          ...prev,
          project,
          columnOrder: project.columnOrder ?? prev.columnOrder,
        }));
        readyRef.current.project = true;
        checkAllReady();
      },
      (err) => {
        console.error('Project listener error:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    // ── 2. Columns subcollection listener ─────────────────────────────────────
    const unsubColumns = onSnapshot(
      collection(db, 'projects', projectId, 'columns'),
      (snap) => {
        const columns: Record<string, Column> = {};
        snap.forEach((d) => {
          columns[d.id] = { id: d.id, ...d.data() } as Column;
        });
        setBoardState((prev) => ({ ...prev, columns }));
        readyRef.current.columns = true;
        checkAllReady();
      },
      (err) => {
        console.error('Columns listener error:', err);
        setError(err.message);
      }
    );

    // ── 3. Tasks subcollection listener ───────────────────────────────────────
    const tasksQuery = query(
      collection(db, 'projects', projectId, 'tasks'),
      orderBy('order', 'asc')
    );

    const unsubTasks = onSnapshot(
      tasksQuery,
      (snap) => {
        const tasks: Record<string, Task> = {};
        snap.forEach((d) => {
          tasks[d.id] = { id: d.id, ...d.data() } as Task;
        });
        setBoardState((prev) => ({ ...prev, tasks }));
        readyRef.current.tasks = true;
        checkAllReady();
      },
      (err) => {
        console.error('Tasks listener error:', err);
        setError(err.message);
      }
    );

    // ── 4. Activity log listener ───────────────────────────────────────────────
    const activityQuery = query(
      collection(db, 'projects', projectId, 'activity'),
      orderBy('createdAt', 'desc')
    );

    const unsubActivity = onSnapshot(
      activityQuery,
      (snap) => {
        const logs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityLog));
        setActivity(logs);
      },
      (err) => {
        console.error('Activity listener error:', err);
      }
    );

    return () => {
      unsubProject();
      unsubColumns();
      unsubTasks();
      unsubActivity();
    };
  }, [projectId, checkAllReady]);

  return { boardState, activity, loading, error };
}
