import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Project } from '@/types';
import { useAuth } from '@/context/AuthContext';

export function useProjects() {
  const { currentUser } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setProjects([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'projects'),
      where('memberIds', 'array-contains', currentUser.uid)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const projs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
        setProjects(projs);
        setLoading(false);
      },
      (err) => {
        console.error('Projects listener error:', err);
        setLoading(false);
      }
    );

    return unsub;
  }, [currentUser]);

  return { projects, loading };
}
