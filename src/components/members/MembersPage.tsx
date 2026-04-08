/**
 * MembersPage (embedded panel, not a route)
 *
 * Full member directory for a project:
 *  - Lists all members with role badges, avatars, join date
 *  - Inline role selector for admins/owners
 *  - Remove button with confirmation
 *  - "Add Member" button that opens the AddMemberModal (admin/manager only)
 *  - Online indicator dot next to members who are currently active
 */
import { useState } from 'react';
import {
  UserPlus, Search, X, Loader2, Users2,
  ShieldAlert,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MemberRoleBadge } from './MemberRoleBadge';
import { AddMemberModal } from './AddMemberModal';
import { useProjectMembers } from '@/hooks/useProjectMembers';
import { usePresence } from '@/hooks/usePresence';
import { removeMember, updateMemberRole } from '@/services/memberService';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { ProjectMember, MemberRole } from '@/types';
import { getInitials, generateColor, formatRelativeTime, cn } from '@/lib/utils';
import { Timestamp } from 'firebase/firestore';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

const ASSIGNABLE_ROLES: MemberRole[] = ['admin', 'manager', 'member', 'viewer'];

interface MembersPageProps {
  projectId: string;
  projectName: string;
}

export function MembersPage({ projectId, projectName }: MembersPageProps) {
  const { currentUser } = useAuth();
  const { addToast } = useToast();
  const {
    members, currentMember, canManage, canChangeRoles, loading,
  } = useProjectMembers(projectId);
  const { onlineUsers } = usePresence(projectId);

  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [removingUid, setRemovingUid] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const onlineUids = new Set(onlineUsers.map((u) => u.uid));

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    return (
      m.displayName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q)
    );
  });

  // Sort: owner → admin → manager → member → viewer; then alphabetical
  const sorted = [...filtered].sort((a, b) => {
    const order: Record<MemberRole, number> = {
      owner: 0, admin: 1, manager: 2, member: 3, viewer: 4,
    };
    const diff = order[a.role] - order[b.role];
    return diff !== 0 ? diff : a.displayName.localeCompare(b.displayName);
  });

  const handleRemove = async (target: ProjectMember) => {
    if (!currentMember) return;
    if (!window.confirm(`Remove ${target.displayName} from "${projectName}"?`)) return;
    setRemovingUid(target.uid);
    try {
      await removeMember(projectId, target, currentMember);
      addToast('info', `${target.displayName} removed`);
    } catch (err: unknown) {
      addToast('error', 'Remove failed', err instanceof Error ? err.message : '');
    } finally {
      setRemovingUid(null);
    }
  };

  const handleRoleChange = async (target: ProjectMember, newRole: MemberRole) => {
    if (!currentMember) return;
    setUpdatingUid(target.uid);
    try {
      await updateMemberRole(projectId, target, newRole, currentMember);
      addToast('success', `Role updated to ${newRole}`);
    } catch (err: unknown) {
      addToast('error', 'Role update failed', err instanceof Error ? err.message : '');
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/15 flex items-center justify-center">
            <Users2 className="h-4 w-4 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Project Members</h2>
            <p className="text-xs text-muted-foreground">
              {members.length} member{members.length !== 1 ? 's' : ''} ·{' '}
              {onlineUsers.length} online now
            </p>
          </div>
        </div>
        {canManage && (
          <Button
            size="sm"
            onClick={() => setShowAdd(true)}
            className="gap-1.5 h-8 text-xs"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add member
          </Button>
        )}
      </div>

      {/* Permission notice for non-managers */}
      {!canManage && currentMember && (
        <div className="mx-6 mt-4 flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-yellow-500/5 border border-yellow-500/20">
          <ShieldAlert className="h-4 w-4 text-yellow-400 shrink-0 mt-0.5" />
          <p className="text-xs text-yellow-400/90">
            You have <strong>{currentMember.role}</strong> access. Only admins and managers
            can add or remove members.
          </p>
        </div>
      )}

      {/* Search */}
      <div className="px-6 py-3 shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search by name, email, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-8 h-8 text-sm"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Member list */}
      <ScrollArea className="flex-1 min-h-0">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-6">
            <Users2 className="h-8 w-8 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">
              {search ? `No members match "${search}"` : 'No members yet'}
            </p>
          </div>
        ) : (
          <div className="px-6 pb-6 space-y-1">
            {sorted.map((member) => {
              const isMe = member.uid === currentUser?.uid;
              const isOwner = member.role === 'owner';
              const isOnline = onlineUids.has(member.uid);
              const bgColor = generateColor(member.uid);
              const joinedAt = member.joinedAt
                ? (member.joinedAt as unknown as Timestamp).toDate()
                : null;

              const canEditRole =
                canChangeRoles && !isOwner && !isMe;
              const canRemoveThis =
                canManage &&
                !isOwner &&
                !isMe &&
                !(member.role === 'admin' && currentMember?.role !== 'owner');

              return (
                <div
                  key={member.uid}
                  className="flex items-center gap-3 px-3 py-3 rounded-xl group hover:bg-accent/30 transition-colors"
                >
                  {/* Avatar + online dot */}
                  <div className="relative shrink-0">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback
                        className="text-xs font-bold text-white"
                        style={{ backgroundColor: bgColor }}
                      >
                        {getInitials(member.displayName)}
                      </AvatarFallback>
                    </Avatar>
                    <span className={cn(
                      'absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-card',
                      isOnline ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                    )} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium truncate">
                        {member.displayName}
                        {isMe && (
                          <span className="text-xs text-muted-foreground ml-1 font-normal">
                            (you)
                          </span>
                        )}
                      </span>
                      {isOnline && (
                        <span className="text-[10px] text-emerald-400 font-medium">
                          online
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{member.email}</p>
                    {joinedAt && (
                      <p className="text-[11px] text-muted-foreground/50 mt-0.5">
                        Joined {formatRelativeTime(joinedAt)}
                      </p>
                    )}
                  </div>

                  {/* Role */}
                  <div className="shrink-0">
                    {canEditRole ? (
                      updatingUid === member.uid ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                      ) : (
                        <Select
                          value={member.role}
                          onValueChange={(v) => handleRoleChange(member, v as MemberRole)}
                        >
                          <SelectTrigger className="h-7 text-[11px] w-28 border-transparent hover:border-border bg-transparent">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ASSIGNABLE_ROLES.map((r) => (
                              <SelectItem
                                key={r}
                                value={r}
                                disabled={r === 'admin' && currentMember?.role === 'manager'}
                              >
                                <span className="capitalize text-xs">{r}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )
                    ) : (
                      <MemberRoleBadge role={member.role} />
                    )}
                  </div>

                  {/* Remove */}
                  {canRemoveThis && (
                    <button
                      onClick={() => handleRemove(member)}
                      disabled={removingUid === member.uid}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-md hover:bg-red-500/10 text-muted-foreground hover:text-red-400"
                      title={`Remove ${member.displayName}`}
                    >
                      {removingUid === member.uid ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <X className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Add member modal */}
      {showAdd && (
        <AddMemberModal
          open={showAdd}
          onOpenChange={setShowAdd}
          projectId={projectId}
          projectName={projectName}
        />
      )}
    </div>
  );
}
