/**
 * AddMemberModal
 *
 * Full project membership management modal:
 *  - Email search → add with role selection (admin/manager/member/viewer)
 *  - Lists all current members with their roles
 *  - Role change dropdown (owner/admin only)
 *  - Remove member button (with permission checks)
 *  - Guards all destructive actions behind canManage / canChangeRoles
 */
import { useState } from 'react';
import {
  UserPlus, Shield, Users, Crown, ChevronDown,
  Loader2, Trash2, ShieldAlert, ShieldCheck, Eye,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { MemberSearch, FoundUser } from './MemberSearch';
import { useProjectMembers } from '@/hooks/useProjectMembers';
import { useToast } from '@/context/ToastContext';
import {
  addMember, removeMember, updateMemberRole,
} from '@/services/memberService';
import { logActivity } from '@/services/taskService';
import {
  ProjectMember, MemberRole, canManageMembers,
} from '@/types';
import { getInitials, generateColor, cn } from '@/lib/utils';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';

// ─── Role config ──────────────────────────────────────────────────────────────

interface RoleCfg {
  label: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
}

const ROLE_CONFIG: Record<MemberRole, RoleCfg> = {
  owner: {
    label: 'Owner',
    description: 'Full control',
    icon: <Crown className="h-3 w-3" />,
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10 border-yellow-500/20',
  },
  admin: {
    label: 'Admin',
    description: 'Manage members & roles',
    icon: <ShieldAlert className="h-3 w-3" />,
    color: 'text-red-400',
    bg: 'bg-red-500/10 border-red-500/20',
  },
  manager: {
    label: 'Manager',
    description: 'Add members, assign tasks',
    icon: <ShieldCheck className="h-3 w-3" />,
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10 border-indigo-500/20',
  },
  member: {
    label: 'Member',
    description: 'Create & edit tasks',
    icon: <Shield className="h-3 w-3" />,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10 border-emerald-500/20',
  },
  viewer: {
    label: 'Viewer',
    description: 'Read-only access',
    icon: <Eye className="h-3 w-3" />,
    color: 'text-slate-400',
    bg: 'bg-slate-500/10 border-slate-500/20',
  },
};

function RoleBadge({ role }: { role: MemberRole }) {
  const cfg = ROLE_CONFIG[role];
  return (
    <span className={cn(
      'inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md border',
      cfg.bg, cfg.color
    )}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

// Roles that can be *assigned* when adding a new member (never owner)
const ASSIGNABLE_ROLES: MemberRole[] = ['admin', 'manager', 'member', 'viewer'];

// ─── Component ────────────────────────────────────────────────────────────────

interface AddMemberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
}

export function AddMemberModal({
  open, onOpenChange, projectId, projectName,
}: AddMemberModalProps) {
  const { currentUser } = useAuth();
  const { addToast } = useToast();
  const { members, currentMember, canManage, canChangeRoles, loading } =
    useProjectMembers(projectId);

  const [foundUser, setFoundUser] = useState<FoundUser | null>(null);
  const [selectedRole, setSelectedRole] = useState<MemberRole>('member');
  const [adding, setAdding] = useState(false);
  const [removingUid, setRemovingUid] = useState<string | null>(null);
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'add' | 'manage'>('add');

  // ── Add member ──────────────────────────────────────────────────────────────

  const handleAdd = async () => {
    if (!foundUser || !currentMember) return;
    setAdding(true);
    try {
      await addMember({
        projectId,
        newMember: foundUser,
        role: selectedRole,
        actor: currentMember,
      });

      await logActivity(
        projectId,
        currentUser?.uid ?? '',
        currentUser?.displayName ?? 'Someone',
        currentUser?.photoURL ?? null,
        'member_joined',
        { addedUser: foundUser.displayName, role: selectedRole }
      );

      addToast(
        'success',
        `${foundUser.displayName} added`,
        `Joined as ${ROLE_CONFIG[selectedRole].label}`
      );
      setFoundUser(null);
    } catch (err: unknown) {
      addToast('error', 'Failed to add member', err instanceof Error ? err.message : '');
    } finally {
      setAdding(false);
    }
  };

  // ── Remove member ───────────────────────────────────────────────────────────

  const handleRemove = async (target: ProjectMember) => {
    if (!currentMember) return;
    if (!window.confirm(`Remove ${target.displayName} from this project?`)) return;
    setRemovingUid(target.uid);
    try {
      await removeMember(projectId, target, currentMember);
      addToast('info', `${target.displayName} removed from project`);
    } catch (err: unknown) {
      addToast('error', 'Failed to remove member', err instanceof Error ? err.message : '');
    } finally {
      setRemovingUid(null);
    }
  };

  // ── Role change ─────────────────────────────────────────────────────────────

  const handleRoleChange = async (target: ProjectMember, newRole: MemberRole) => {
    if (!currentMember) return;
    setUpdatingRoleUid(target.uid);
    try {
      await updateMemberRole(projectId, target, newRole, currentMember);
      addToast('success', `${target.displayName}'s role updated to ${ROLE_CONFIG[newRole].label}`);
    } catch (err: unknown) {
      addToast('error', 'Failed to update role', err instanceof Error ? err.message : '');
    } finally {
      setUpdatingRoleUid(null);
    }
  };

  // ── Sorted members: owner first, then admins, then rest ────────────────────

  const sorted = [...members].sort((a, b) => {
    const order: Record<MemberRole, number> = {
      owner: 0, admin: 1, manager: 2, member: 3, viewer: 4,
    };
    return order[a.role] - order[b.role];
  });

  const existingUids = members.map((m) => m.uid);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-5 pb-0">
          <DialogTitle className="flex items-center gap-2.5 text-base">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/20 flex items-center justify-center">
              <Users className="h-3.5 w-3.5 text-indigo-400" />
            </div>
            Manage Members
            <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded-md ml-1">
              {projectName}
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Tab bar */}
        <div className="flex gap-1 px-6 mt-4 border-b border-border/50">
          {(['add', 'manage'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'px-3 py-2 text-sm font-medium border-b-2 transition-colors capitalize',
                activeTab === tab
                  ? 'border-indigo-500 text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {tab === 'add' ? 'Add Member' : `Members (${members.length})`}
            </button>
          ))}
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* ── Add tab ─────────────────────────────────────────────────────── */}
          {activeTab === 'add' && (
            <>
              {!canManage ? (
                <div className="flex items-start gap-3 p-3 rounded-lg bg-yellow-500/5 border border-yellow-500/20 text-xs text-yellow-400">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Only <strong>admins</strong> and <strong>project managers</strong> can
                    add new members. Your current role is{' '}
                    <strong>{currentMember?.role ?? '—'}</strong>.
                  </span>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Search by email
                    </p>
                    <MemberSearch
                      onFound={setFoundUser}
                      existingUids={existingUids}
                      disabled={adding}
                    />
                  </div>

                  {foundUser && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        Assign role
                      </p>
                      <Select
                        value={selectedRole}
                        onValueChange={(v) => setSelectedRole(v as MemberRole)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ASSIGNABLE_ROLES.map((role) => {
                            // Managers cannot assign admin role
                            const disabled =
                              role === 'admin' && currentMember?.role === 'manager';
                            return (
                              <SelectItem key={role} value={role} disabled={disabled}>
                                <span className="flex items-center gap-2">
                                  <span className={ROLE_CONFIG[role].color}>
                                    {ROLE_CONFIG[role].icon}
                                  </span>
                                  <span>{ROLE_CONFIG[role].label}</span>
                                  <span className="text-muted-foreground text-xs">
                                    — {ROLE_CONFIG[role].description}
                                  </span>
                                </span>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <Button
                    onClick={handleAdd}
                    disabled={!foundUser || adding}
                    className="w-full gap-2"
                  >
                    {adding ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    {adding ? 'Adding…' : 'Add to project'}
                  </Button>
                </>
              )}

              {/* Permission legend */}
              <div className="pt-2 space-y-2">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                  Role permissions
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {(Object.entries(ROLE_CONFIG) as [MemberRole, RoleCfg][])
                    .filter(([r]) => r !== 'owner')
                    .map(([role, cfg]) => (
                      <div key={role} className="flex items-center gap-2.5">
                        <span className={cn(
                          'inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md border w-20 justify-center',
                          cfg.bg, cfg.color
                        )}>
                          {cfg.icon} {cfg.label}
                        </span>
                        <span className="text-xs text-muted-foreground">{cfg.description}</span>
                      </div>
                    ))}
                </div>
              </div>
            </>
          )}

          {/* ── Manage tab ──────────────────────────────────────────────────── */}
          {activeTab === 'manage' && (
            <ScrollArea className="max-h-[420px]">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-1 pr-2">
                  {sorted.map((member, i) => {
                    const isMe = member.uid === currentUser?.uid;
                    const isOwner = member.role === 'owner';
                    const bgColor = generateColor(member.uid);
                    const canEdit = canChangeRoles && !isOwner && !isMe;
                    const canRemove =
                      canManage && !isOwner && !isMe &&
                      !(member.role === 'admin' && currentMember?.role !== 'owner');

                    return (
                      <div key={member.uid}>
                        {i > 0 && sorted[i - 1].role !== member.role && (
                          <Separator className="my-2" />
                        )}
                        <div className={cn(
                          'flex items-center gap-3 px-2 py-2.5 rounded-lg group transition-colors',
                          'hover:bg-accent/30'
                        )}>
                          {/* Avatar */}
                          <div className="relative shrink-0">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback
                                className="text-[11px] font-bold text-white"
                                style={{ backgroundColor: bgColor }}
                              >
                                {getInitials(member.displayName)}
                              </AvatarFallback>
                            </Avatar>
                            {isMe && (
                              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-1 ring-card" />
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium truncate">
                                {member.displayName}
                                {isMe && (
                                  <span className="text-xs text-muted-foreground ml-1">(you)</span>
                                )}
                              </p>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {member.email}
                            </p>
                          </div>

                          {/* Role selector or badge */}
                          {canEdit ? (
                            <div className="relative">
                              {updatingRoleUid === member.uid ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                              ) : (
                                <Select
                                  value={member.role}
                                  onValueChange={(v) =>
                                    handleRoleChange(member, v as MemberRole)
                                  }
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
                                        <span className="flex items-center gap-1.5 text-xs">
                                          <span className={ROLE_CONFIG[r].color}>
                                            {ROLE_CONFIG[r].icon}
                                          </span>
                                          {ROLE_CONFIG[r].label}
                                        </span>
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}
                            </div>
                          ) : (
                            <RoleBadge role={member.role} />
                          )}

                          {/* Remove button */}
                          {canRemove && (
                            <button
                              onClick={() => handleRemove(member)}
                              disabled={removingUid === member.uid}
                              className="opacity-0 group-hover:opacity-100 transition-opacity ml-1 p-1 rounded hover:bg-red-500/10 text-muted-foreground hover:text-red-400"
                              title={`Remove ${member.displayName}`}
                            >
                              {removingUid === member.uid ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
