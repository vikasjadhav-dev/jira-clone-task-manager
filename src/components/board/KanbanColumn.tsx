import { useState } from 'react';
import { Droppable } from '@hello-pangea/dnd';
import { Plus, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Column, Task } from '@/types';
import { TaskCard } from './TaskCard';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

interface KanbanColumnProps {
  column: Column;
  tasks: Task[];
  projectKey: string;
  onAddTask: (columnId: string) => void;
  onTaskClick: (task: Task) => void;
  onDeleteColumn: (columnId: string) => void;
  onRenameColumn: (columnId: string, newTitle: string) => void;
}

export function KanbanColumn({
  column,
  tasks,
  projectKey,
  onAddTask,
  onTaskClick,
  onDeleteColumn,
  onRenameColumn,
}: KanbanColumnProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(column.title);

  const handleRename = () => {
    if (editTitle.trim() && editTitle !== column.title) {
      onRenameColumn(column.id, editTitle.trim());
    }
    setEditing(false);
  };

  return (
    <div className="flex flex-col w-72 shrink-0 rounded-xl bg-card/50 border border-border/60 overflow-hidden">
      {/* Column header */}
      <div className="px-3 py-2.5 flex items-center justify-between border-b border-border/40">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          {/* Color dot */}
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-card"
            style={{ backgroundColor: column.color }}
          />

          {editing ? (
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRename();
                if (e.key === 'Escape') setEditing(false);
              }}
              autoFocus
              className="flex-1 text-sm font-semibold bg-transparent border-b border-indigo-500 outline-none text-foreground"
            />
          ) : (
            <h3 className="text-sm font-semibold text-foreground truncate">{column.title}</h3>
          )}

          {/* Task count badge */}
          <span className="shrink-0 text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground min-w-[22px] text-center">
            {tasks.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => onAddTask(column.id)}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>

          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </Button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-8 z-20 w-40 rounded-lg border border-border bg-popover shadow-xl py-1">
                  <button
                    onClick={() => {
                      setEditing(true);
                      setMenuOpen(false);
                    }}
                    className="flex items-center gap-2 w-full px-3 py-1.5 text-sm hover:bg-accent transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                    Rename
                  </button>
                  <button
                    onClick={() => {
                      onDeleteColumn(column.id);
                      setMenuOpen(false);
                    }}
                    className="flex items-center gap-2 w-full px-3 py-1.5 text-sm hover:bg-accent text-red-400 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete column
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Drop area */}
      <Droppable droppableId={column.id}>
        {(provided, snapshot) => (
          <ScrollArea className="flex-1 max-h-[calc(100vh-220px)]">
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className={cn(
                'flex flex-col gap-2 p-2 min-h-[120px] transition-colors duration-150',
                snapshot.isDraggingOver && 'bg-indigo-500/5'
              )}
            >
              {tasks.map((task, index) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  index={index}
                  projectKey={projectKey}
                  onClick={onTaskClick}
                />
              ))}
              {provided.placeholder}

              {/* Add task button inline */}
              <button
                onClick={() => onAddTask(column.id)}
                className={cn(
                  'flex items-center gap-2 w-full py-2 px-2.5 rounded-lg text-sm text-muted-foreground',
                  'hover:bg-accent/50 hover:text-foreground transition-colors duration-150 group'
                )}
              >
                <Plus className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
                Add task
              </button>
            </div>
          </ScrollArea>
        )}
      </Droppable>
    </div>
  );
}
