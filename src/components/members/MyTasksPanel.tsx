/**
 * MyTasksPanel
 *
 * Slide-in panel showing all tasks where assigneeIds contains currentUser.uid.
 * Grouped by project → then by priority.
 * Clicking a task opens its detail modal.
 */
import { useState } from 'react';
import { X, CheckSquare, Loader2, AlertCircle, ListTodo } from 'lucide-react';
import { useMyTasks } from '@/hooks/useMyTasks';
import { useProjects } from '@/hooks/useProjects';
import { Task, Priority } from '@/types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { PRIORITY_CONFIG, cn, formatRelativeTime } from '@/lib/utils';
import { Timestamp } from 'firebase/firestore';
import { format } from 'date-fns';

interface MyTasksPanelProps {
  onClose: () => void;
  onTaskClick?: (task: Task, projectId: string) => void;
}

const PRIORITY_ORDER: Priority[] = ['critical', 'high', 'medium', 'low'];

export function MyTasksPanel({ onClose, onTaskClick }: MyTasksPanelProps) {
  const { tasks, loading } = useMyTasks();
  const { projects } = useProjects();
  const [filter, setFilter] = useState<'all' | Priority>('all');

  const projectMap = Object.fromEntries(projects.map((p) => [p.id, p]));

  const filtered =
    filter === 'all' ? tasks : tasks.filter((t) => t.priority === filter);

  // Group by project
  const grouped: Record<string, Task[]> = {};
  for (const task of filtered) {
    if (!grouped[task.projectId]) grouped[task.projectId] = [];
    grouped[task.projectId].push(task);
  }

  // Within each project, sort by priority then updatedAt
  for (const pid in grouped) {
    grouped[pid].sort((a, b) => {
      const pa = PRIORITY_ORDER.indexOf(a.priority);
      const pb = PRIORITY_ORDER.indexOf(b.priority);
      return pa !== pb ? pa - pb : 0;
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative ml-auto w-full max-w-sm h-full bg-card border-l border-border shadow-2xl flex flex-col animate-slide-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/20 flex items-center justify-center">
              <ListTodo className="h-3.5 w-3.5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">My Tasks</h2>
              <p className="text-xs text-muted-foreground">{tasks.length} assigned to you</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Priority filter chips */}
        <div className="flex items-center gap-2 px-5 py-3 border-b border-border/30 shrink-0 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setFilter('all')}
            className={cn(
              'text-xs px-2.5 py-1 rounded-full border transition-colors whitespace-nowrap',
              filter === 'all'
                ? 'bg-foreground text-background border-foreground'
                : 'border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground'
            )}
          >
            All ({tasks.length})
          </button>
          {PRIORITY_ORDER.map((p) => {
            const cfg = PRIORITY_CONFIG[p];
            const count = tasks.filter((t) => t.priority === p).length;
            if (count === 0) return null;
            return (
              <button
                key={p}
                onClick={() => setFilter(p)}
                className={cn(
                  'text-xs px-2.5 py-1 rounded-full border transition-colors whitespace-nowrap flex items-center gap-1',
                  filter === p ? `${cfg.bg} ${cfg.color}` : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {cfg.icon} {cfg.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Task list */}
        <ScrollArea className="flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <CheckSquare className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">
                {filter === 'all' ? 'No tasks assigned to you' : `No ${filter} priority tasks`}
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Tasks assigned to you will appear here
              </p>
            </div>
          ) : (
            <div className="py-2">
              {Object.entries(grouped).map(([projectId, projectTasks]) => {
                const project = projectMap[projectId];
                return (
                  <div key={projectId}>
                    {/* Project header */}
                    <div className="flex items-center gap-2 px-5 py-2 sticky top-0 bg-card/95 backdrop-blur-sm z-10">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: '#6366f1' }}
                      />
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        {project?.name ?? projectId}
                      </span>
                      <span className="text-xs text-muted-foreground/50">
                        {projectTasks.length}
                      </span>
                    </div>

                    {/* Tasks */}
                    {projectTasks.map((task) => {
                      const pCfg = PRIORITY_CONFIG[task.priority];
                      const updatedAt = task.updatedAt
                        ? (task.updatedAt as unknown as Timestamp).toDate()
                        : new Date();
                      const dueDate = task.dueDate
                        ? (task.dueDate as unknown as Timestamp).toDate()
                        : null;
                      const isOverdue = dueDate && dueDate < new Date();

                      return (
                        <button
                          key={task.id}
                          onClick={() => onTaskClick?.(task, projectId)}
                          className="flex items-start gap-3 w-full px-5 py-3 hover:bg-accent/30 transition-colors text-left group"
                        >
                          {/* Priority dot */}
                          <span className={cn(
                            'mt-1.5 w-2 h-2 rounded-full shrink-0',
                            task.priority === 'critical' && 'bg-red-400',
                            task.priority === 'high' && 'bg-orange-400',
                            task.priority === 'medium' && 'bg-yellow-400',
                            task.priority === 'low' && 'bg-emerald-400',
                          )} />

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-indigo-400 transition-colors">
                                {task.title}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              {/* Task key */}
                              <span className="text-[11px] font-mono text-muted-foreground/60">
                                {project?.key}{task.taskNumber}
                              </span>

                              {/* Priority */}
                              <span className={cn(
                                'text-[10px] font-medium',
                                pCfg.color
                              )}>
                                {pCfg.icon}
                              </span>

                              {/* Due date */}
                              {dueDate && (
                                <span className={cn(
                                  'text-[11px]',
                                  isOverdue ? 'text-red-400 font-medium' : 'text-muted-foreground'
                                )}>
                                  {isOverdue ? '⚠ ' : ''}{format(dueDate, 'MMM d')}
                                </span>
                              )}

                              {/* Updated */}
                              <span className="text-[11px] text-muted-foreground/50 ml-auto">
                                {formatRelativeTime(updatedAt)}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
