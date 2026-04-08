import { ActivityLog, ActivityType } from '@/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getInitials, generateColor, formatRelativeTime } from '@/lib/utils';
import { Timestamp } from 'firebase/firestore';
import {
  Plus, ArrowRight, Pencil, UserPlus, Trash2,
  MessageSquare, Users, Activity,
} from 'lucide-react';

interface ActivityFeedProps {
  logs: ActivityLog[];
}

const TYPE_CONFIG: Record<ActivityType, { icon: React.ReactNode; color: string }> = {
  task_created: { icon: <Plus className="h-3 w-3" />, color: 'text-emerald-400 bg-emerald-500/10' },
  task_moved: { icon: <ArrowRight className="h-3 w-3" />, color: 'text-indigo-400 bg-indigo-500/10' },
  task_updated: { icon: <Pencil className="h-3 w-3" />, color: 'text-blue-400 bg-blue-500/10' },
  task_assigned: { icon: <UserPlus className="h-3 w-3" />, color: 'text-purple-400 bg-purple-500/10' },
  task_deleted: { icon: <Trash2 className="h-3 w-3" />, color: 'text-red-400 bg-red-500/10' },
  comment_added: { icon: <MessageSquare className="h-3 w-3" />, color: 'text-yellow-400 bg-yellow-500/10' },
  member_joined: { icon: <Users className="h-3 w-3" />, color: 'text-teal-400 bg-teal-500/10' },
};

function getActivityMessage(log: ActivityLog): string {
  switch (log.type) {
    case 'task_created':
      return `created task "${log.taskTitle ?? 'Untitled'}"`;
    case 'task_moved':
      return `moved "${log.taskTitle ?? 'task'}" to ${log.payload.toTitle ?? log.payload.to}`;
    case 'task_updated':
      return `updated ${log.payload.field ?? 'task'} on "${log.taskTitle ?? 'task'}"`;
    case 'task_assigned':
      return `assigned themselves to "${log.taskTitle ?? 'task'}"`;
    case 'task_deleted':
      return `deleted "${log.taskTitle ?? 'task'}"`;
    case 'comment_added':
      return `commented on "${log.taskTitle ?? 'task'}"`;
    case 'member_joined':
      return `joined the project`;
    default:
      return 'performed an action';
  }
}

export function ActivityFeed({ logs }: ActivityFeedProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border/40 shrink-0">
        <Activity className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Activity</h3>
        {logs.length > 0 && (
          <span className="ml-auto text-xs text-muted-foreground font-mono">{logs.length}</span>
        )}
      </div>

      <ScrollArea className="flex-1">
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center mb-3">
              <Activity className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">No activity yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Actions will appear here</p>
          </div>
        ) : (
          <div className="py-2">
            {logs.map((log, i) => {
              const cfg = TYPE_CONFIG[log.type];
              const ts = log.createdAt
                ? (log.createdAt as unknown as Timestamp).toDate()
                : new Date();
              const bgColor = generateColor(log.userId);
              const isLast = i === logs.length - 1;

              return (
                <div key={log.id} className="relative flex gap-3 px-4 py-2.5 group hover:bg-accent/30 transition-colors">
                  {/* Timeline line */}
                  {!isLast && (
                    <div className="absolute left-[28px] top-[42px] bottom-0 w-px bg-border/40" />
                  )}

                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <Avatar className="h-7 w-7">
                      <AvatarFallback
                        className="text-[10px] font-bold text-white"
                        style={{ backgroundColor: bgColor }}
                      >
                        {getInitials(log.userDisplayName)}
                      </AvatarFallback>
                    </Avatar>
                    {/* Activity type icon */}
                    <span className={`absolute -bottom-0.5 -right-0.5 flex items-center justify-center w-3.5 h-3.5 rounded-full ${cfg.color} ring-1 ring-card`}>
                      {cfg.icon}
                    </span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 pt-0.5">
                    <p className="text-xs text-foreground/90 leading-snug">
                      <span className="font-semibold">{log.userDisplayName}</span>{' '}
                      <span className="text-muted-foreground">{getActivityMessage(log)}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground/60 mt-0.5">
                      {formatRelativeTime(ts)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
