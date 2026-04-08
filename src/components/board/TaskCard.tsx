import { Draggable } from '@hello-pangea/dnd';
import { MessageSquare, Paperclip, Calendar, MoreHorizontal } from 'lucide-react';
import { Task } from '@/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn, PRIORITY_CONFIG, getInitials, generateColor } from '@/lib/utils';
import { format } from 'date-fns';
import { Timestamp } from 'firebase/firestore';

interface TaskCardProps {
  task: Task;
  index: number;
  projectKey: string;
  onClick: (task: Task) => void;
}

export function TaskCard({ task, index, projectKey, onClick }: TaskCardProps) {
  const priority = PRIORITY_CONFIG[task.priority];

  const dueDateObj = task.dueDate
    ? (task.dueDate as unknown as Timestamp).toDate()
    : null;
  const isOverdue = dueDateObj && dueDateObj < new Date();

  return (
    <Draggable draggableId={task.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onClick(task)}
          className={cn(
            'group bg-card border border-border rounded-xl p-3.5 cursor-pointer',
            'hover:border-indigo-500/40 hover:shadow-md hover:shadow-indigo-500/5',
            'transition-all duration-150 select-none',
            snapshot.isDragging && 'shadow-2xl shadow-black/30 border-indigo-500/60 rotate-1 scale-[1.02]',
          )}
          style={provided.draggableProps.style}
        >
          {/* Header row */}
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              {/* Task key */}
              <span className="text-[11px] font-mono text-muted-foreground/70 font-medium">
                {projectKey}{task.taskNumber}
              </span>

              {/* Priority badge */}
              <span className={cn(
                'inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md border',
                priority.bg, priority.color
              )}>
                {priority.icon} {priority.label}
              </span>
            </div>

            <button
              onClick={(e) => e.stopPropagation()}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-muted"
            >
              <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </div>

          {/* Title */}
          <p className="text-sm font-medium leading-snug text-foreground mb-3 line-clamp-2">
            {task.title}
          </p>

          {/* Labels */}
          {task.labels.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2.5">
              {task.labels.slice(0, 3).map((label) => (
                <span
                  key={label}
                  className="text-[10px] px-1.5 py-0.5 rounded-md bg-secondary text-secondary-foreground"
                >
                  {label}
                </span>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between mt-1">
            {/* Meta icons */}
            <div className="flex items-center gap-3 text-muted-foreground">
              {task.attachments.length > 0 && (
                <span className="flex items-center gap-1 text-[11px]">
                  <Paperclip className="h-3 w-3" />
                  {task.attachments.length}
                </span>
              )}
              {dueDateObj && (
                <span className={cn(
                  'flex items-center gap-1 text-[11px]',
                  isOverdue && 'text-red-400'
                )}>
                  <Calendar className="h-3 w-3" />
                  {format(dueDateObj, 'MMM d')}
                </span>
              )}
              {task.storyPoints !== null && (
                <span className="flex items-center justify-center text-[10px] font-mono w-4 h-4 rounded bg-muted text-muted-foreground">
                  {task.storyPoints}
                </span>
              )}
            </div>

            {/* Assignee avatars */}
            <div className="flex -space-x-1.5">
              {task.assignees.slice(0, 3).map((assignee) => {
                const bgColor = generateColor(assignee.uid);
                return (
                  <Avatar key={assignee.uid} className="h-5 w-5 ring-1 ring-card">
                    <AvatarImage src={assignee.photoURL ?? ''} />
                    <AvatarFallback
                      className="text-[8px] font-bold text-white"
                      style={{ backgroundColor: bgColor }}
                    >
                      {getInitials(assignee.displayName)}
                    </AvatarFallback>
                  </Avatar>
                );
              })}
              {task.assignees.length > 3 && (
                <div className="h-5 w-5 rounded-full ring-1 ring-card bg-muted flex items-center justify-center text-[9px] text-muted-foreground font-medium">
                  +{task.assignees.length - 3}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Draggable>
  );
}
