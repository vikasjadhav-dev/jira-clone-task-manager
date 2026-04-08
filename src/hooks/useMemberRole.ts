/**
 * useMemberRole
 *
 * Lightweight hook that returns just the current user's role in a project.
 * Useful for conditional rendering ("show this button only to admins") without
 * subscribing to the full members list.
 *
 * Derives the role from the useProjectMembers hook so there's only one listener.
 */
import { useMemo } from 'react';
import { useProjectMembers } from './useProjectMembers';
import { MemberRole, canManageMembers, canChangeRoles } from '@/types';

interface UseMemberRoleReturn {
  role: MemberRole | null;
  isOwner: boolean;
  isAdmin: boolean;
  isManager: boolean;
  isMember: boolean;
  isViewer: boolean;
  /** True when the user can add/remove project members */
  canManage: boolean;
  /** True when the user can promote/demote other members */
  canChangeRoles: boolean;
  /** True when the user can create/edit tasks and columns */
  canWrite: boolean;
  loading: boolean;
}

export function useMemberRole(projectId: string | null): UseMemberRoleReturn {
  const { currentMember, loading } = useProjectMembers(projectId);

  return useMemo(() => {
    const role = currentMember?.role ?? null;
    return {
      role,
      isOwner: role === 'owner',
      isAdmin: role === 'admin',
      isManager: role === 'manager',
      isMember: role === 'member',
      isViewer: role === 'viewer',
      canManage: canManageMembers(role ?? undefined),
      canChangeRoles: canChangeRoles(role ?? undefined),
      canWrite: ['owner', 'admin', 'manager', 'member'].includes(role ?? ''),
      loading,
    };
  }, [currentMember, loading]);
}
