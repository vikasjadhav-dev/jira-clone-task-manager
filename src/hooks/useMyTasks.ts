/**
 * useMyTasks
 *
 * Returns all tasks across all user-visible projects where
 * assigneeId === currentUser.uid  (or assigneeIds array contains uid).
 *
 * Uses a real-time onSnapshot per project — automatically cleaned up.
 */
import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Task } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useProjects } from '@/hooks/useProjects';

interface UseMyTasksReturn {
  tasks: Task[];
  loading: boolean;
}

export function useMyTasks(): UseMyTasksReturn {
  const { currentUser } = useAuth();
  const { projects } = useProjects();
  const [tasksByProject, setTasksByProject] = useState<Record<string, Task[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser || projects.length === 0) {
      setLoading(false);
      return;
    }

    const unsubscribers: (() => void)[] = [];

    setLoading(true);

    for (const project of projects) {
      const q = query(
        collection(db, 'projects', project.id, 'tasks'),
        where('assigneeIds', 'array-contains', currentUser.uid)
      );

      const unsub = onSnapshot(
        q,
        (snap) => {
          const tasks = snap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as Task[];

          setTasksByProject((prev) => ({
            ...prev,
            [project.id]: tasks,
          }));
          setLoading(false);
        },
        (err) => {
          console.error(`MyTasks listener error (${project.id}):`, err);
          setLoading(false);
        }
      );

      unsubscribers.push(unsub);
    }

    return () => {
      unsubscribers.forEach((u) => u());
    };
  }, [currentUser, projects]);

  const tasks = Object.values(tasksByProject).flat();

  return { tasks, loading };
}
