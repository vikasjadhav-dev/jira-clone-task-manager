/**
 * useProjectMembers
 *
 * Subscribes to /projects/{projectId}/members via onSnapshot.
 * Exposes:
 *   - members         : live ProjectMember[]
 *   - currentMember   : the logged-in user's ProjectMember record (with role)
 *   - canManage       : boolean — whether current user may add/remove members
 *   - canChangeRoles  : boolean — whether current user may update roles
 *   - loading / error
 */
import { useState, useEffect } from 'react';
import { subscribeToMembers } from '@/services/memberService';
import {
  ProjectMember,
  canManageMembers,
  canChangeRoles as checkCanChangeRoles,
} from '@/types';
import { useAuth } from '@/context/AuthContext';

interface UseProjectMembersReturn {
  members: ProjectMember[];
  currentMember: ProjectMember | null;
  canManage: boolean;
  canChangeRoles: boolean;
  loading: boolean;
  error: string | null;
}

export function useProjectMembers(projectId: string | null): UseProjectMembersReturn {
  const { currentUser } = useAuth();
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToMembers(
      projectId,
      (m) => {
        setMembers(m);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return unsub;
  }, [projectId]);

  const currentMember = members.find((m) => m.uid === currentUser?.uid) ?? null;

  return {
    members,
    currentMember,
    canManage: canManageMembers(currentMember?.role),
    canChangeRoles: checkCanChangeRoles(currentMember?.role),
    loading,
    error,
  };
}
