/**
 * MemberRoleBadge
 *
 * Tiny reusable pill showing a member's role with colour coding.
 * Used in member lists, task cards, and presence tooltips.
 */
import { Crown, ShieldAlert, ShieldCheck, Shield, Eye } from 'lucide-react';
import { MemberRole } from '@/types';
import { cn } from '@/lib/utils';

interface Config {
  label: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
}

export const ROLE_CONFIG: Record<MemberRole, Config> = {
  owner: {
    label: 'Owner',
    icon: <Crown className="h-2.5 w-2.5" />,
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10 border-yellow-500/20',
  },
  admin: {
    label: 'Admin',
    icon: <ShieldAlert className="h-2.5 w-2.5" />,
    color: 'text-red-400',
    bg: 'bg-red-500/10 border-red-500/20',
  },
  manager: {
    label: 'Manager',
    icon: <ShieldCheck className="h-2.5 w-2.5" />,
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10 border-indigo-500/20',
  },
  member: {
    label: 'Member',
    icon: <Shield className="h-2.5 w-2.5" />,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10 border-emerald-500/20',
  },
  viewer: {
    label: 'Viewer',
    icon: <Eye className="h-2.5 w-2.5" />,
    color: 'text-slate-400',
    bg: 'bg-slate-500/10 border-slate-500/20',
  },
};

interface MemberRoleBadgeProps {
  role: MemberRole;
  showIcon?: boolean;
  className?: string;
}

export function MemberRoleBadge({
  role,
  showIcon = true,
  className,
}: MemberRoleBadgeProps) {
  const cfg = ROLE_CONFIG[role];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md border',
        cfg.bg,
        cfg.color,
        className
      )}
    >
      {showIcon && cfg.icon}
      {cfg.label}
    </span>
  );
}
