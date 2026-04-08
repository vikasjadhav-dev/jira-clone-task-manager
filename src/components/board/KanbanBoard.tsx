import { useState, useCallback } from 'react';
import { DragDropContext, DropResult } from '@hello-pangea/dnd';
import {
  Plus, PanelRightOpen, PanelRightClose,
  Users, ListTodo,
} from 'lucide-react';

import { Task, Column, Project, BoardState, ActivityLog } from '@/types';
import { KanbanColumn } from './KanbanColumn';
import { PresenceBar } from './PresenceBar';
import { ActivityFeed } from './ActivityFeed';
import { WhosOnline } from '@/components/members/WhosOnline';
import { AddMemberModal } from '@/components/members/AddMemberModal';
import { MyTasksPanel } from '@/components/members/MyTasksPanel';
import { CreateTaskDialog } from '@/components/task/CreateTaskDialog';
import { TaskDetailModal } from '@/components/task/TaskDetailModal';
import { Button } from '@/components/ui/button';
import {
  Tooltip, TooltipContent, TooltipTrigger, TooltipProvider,
} from '@/components/ui/tooltip';

import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useProjectMembers } from '@/hooks/useProjectMembers';
import { moveTask, logActivity } from '@/services/taskService';
import { updateColumn, deleteColumn, addColumn } from '@/services/projectService';
import { cn } from '@/lib/utils';

interface KanbanBoardProps {
  boardState: BoardState;
  activity: ActivityLog[];
  projectId: string;
  onOptimisticUpdate: (updater: (prev: BoardState) => BoardState) => void;
}

export function KanbanBoard({
  boardState,
  activity,
  projectId,
  onOptimisticUpdate,
}: KanbanBoardProps) {
  const { currentUser } = useAuth();
  const { addToast } = useToast();
  const { canManage } = useProjectMembers(projectId);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [createColumnId, setCreateColumnId] = useState<string | null>(null);
  const [showActivity, setShowActivity] = useState(true);
  const [showMembers, setShowMembers] = useState(false);
  const [showMyTasks, setShowMyTasks] = useState(false);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState('');

  const { project, columns, tasks, columnOrder } = boardState;

  // ── Drag & Drop ──────────────────────────────────────────────────────────────

  const onDragEnd = useCallback(
    async (result: DropResult) => {
      const { destination, source, draggableId } = result;
      if (!destination) return;
      if (
        destination.droppableId === source.droppableId &&
        destination.index === source.index
      ) return;

      const srcCol = columns[source.droppableId];
      const dstCol = columns[destination.droppableId];
      if (!srcCol || !dstCol) return;

      const srcTaskIds = [...srcCol.taskIds];
      const isSameColumn = source.droppableId === destination.droppableId;
      const dstTaskIds = isSameColumn ? srcTaskIds : [...dstCol.taskIds];

      srcTaskIds.splice(source.index, 1);
      dstTaskIds.splice(destination.index, 0, draggableId);

      // Optimistic update
      onOptimisticUpdate((prev) => ({
        ...prev,
        columns: {
          ...prev.columns,
          [srcCol.id]: { ...srcCol, taskIds: srcTaskIds },
          ...(isSameColumn ? {} : { [dstCol.id]: { ...dstCol, taskIds: dstTaskIds } }),
        },
        tasks: {
          ...prev.tasks,
          [draggableId]: { ...prev.tasks[draggableId], columnId: destination.droppableId },
        },
      }));

      try {
        await moveTask({
          projectId,
          taskId: draggableId,
          sourceColumnId: source.droppableId,
          destColumnId: destination.droppableId,
          sourceTaskIds: srcTaskIds,
          destTaskIds: dstTaskIds,
        });

        if (currentUser && !isSameColumn) {
          await logActivity(
            projectId,
            currentUser.uid,
            currentUser.displayName ?? 'Anonymous',
            currentUser.photoURL,
            'task_moved',
            { from: srcCol.title, to: dstCol.title, toTitle: dstCol.title },
            draggableId,
            tasks[draggableId]?.title
          );
        }
      } catch (err) {
        onOptimisticUpdate((prev) => ({
          ...prev,
          columns: {
            ...prev.columns,
            [srcCol.id]: srcCol,
            [dstCol.id]: dstCol,
          },
          tasks: { ...prev.tasks, [draggableId]: tasks[draggableId] },
        }));
        addToast('error', 'Move failed', 'Could not move task. Reverting.');
        console.error(err);
      }
    },
    [columns, tasks, projectId, currentUser, onOptimisticUpdate, addToast]
  );

  // ── Column management ────────────────────────────────────────────────────────

  const handleDeleteColumn = async (colId: string) => {
    const col = columns[colId];
    if (col.taskIds.length > 0) {
      addToast('error', 'Cannot delete', 'Move all tasks out of this column first.');
      return;
    }
    if (!window.confirm(`Delete column "${col.title}"?`)) return;
    try {
      await deleteColumn(projectId, colId);
      addToast('info', 'Column deleted');
    } catch {
      addToast('error', 'Failed to delete column');
    }
  };

  const handleRenameColumn = async (colId: string, newTitle: string) => {
    try {
      await updateColumn(projectId, colId, { title: newTitle });
    } catch {
      addToast('error', 'Failed to rename column');
    }
  };

  const handleAddColumn = async () => {
    if (!newColumnTitle.trim()) return;
    setAddingColumn(false);
    try {
      await addColumn(projectId, newColumnTitle.trim(), '#6366f1');
      setNewColumnTitle('');
    } catch {
      addToast('error', 'Failed to add column');
    }
  };

  const getColumnTasks = (col: Column): Task[] =>
    (col.taskIds ?? []).map((id) => tasks[id]).filter(Boolean);

  if (!project) return null;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-full overflow-hidden">
        {/* Board area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Board header bar */}
          <div className="flex items-center justify-between px-5 py-2.5 border-b border-border/40 shrink-0 gap-3">
            {/* Left: project name */}
            <div className="flex items-center gap-3 min-w-0">
              <h1 className="text-sm font-semibold truncate">{project.name}</h1>
              <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">
                {project.key}
              </span>
            </div>

            {/* Right: controls */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Who's Online */}
              <WhosOnline projectId={projectId} compact />

              <div className="w-px h-4 bg-border/60" />

              {/* My Tasks */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setShowMyTasks(true)}
                  >
                    <ListTodo className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="text-xs">My Tasks</TooltipContent>
              </Tooltip>

              {/* Manage Members (admin/manager only) */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn('h-8 w-8', canManage && 'text-indigo-400 hover:text-indigo-300')}
                    onClick={() => setShowMembers(true)}
                  >
                    <Users className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="text-xs">
                  {canManage ? 'Manage members' : 'View members'}
                </TooltipContent>
              </Tooltip>

              {/* Activity toggle */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setShowActivity((v) => !v)}
                  >
                    {showActivity
                      ? <PanelRightClose className="h-4 w-4" />
                      : <PanelRightOpen className="h-4 w-4" />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="text-xs">
                  {showActivity ? 'Hide activity' : 'Show activity'}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          {/* Columns scroll */}
          <div className="flex-1 overflow-x-auto overflow-y-hidden">
            <DragDropContext onDragEnd={onDragEnd}>
              <div className="flex gap-4 p-5 h-full items-start">
                {columnOrder
                  .filter((cid) => columns[cid])
                  .map((cid) => (
                    <KanbanColumn
                      key={cid}
                      column={columns[cid]}
                      tasks={getColumnTasks(columns[cid])}
                      projectKey={project.key}
                      onAddTask={(colId) => setCreateColumnId(colId)}
                      onTaskClick={setSelectedTask}
                      onDeleteColumn={handleDeleteColumn}
                      onRenameColumn={handleRenameColumn}
                    />
                  ))}

                {/* Add column */}
                <div className="w-72 shrink-0">
                  {addingColumn ? (
                    <div className="rounded-xl border border-border/60 bg-card/50 p-3 space-y-2">
                      <input
                        autoFocus
                        value={newColumnTitle}
                        onChange={(e) => setNewColumnTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddColumn();
                          if (e.key === 'Escape') { setAddingColumn(false); setNewColumnTitle(''); }
                        }}
                        placeholder="Column name..."
                        className="w-full text-sm bg-transparent border-b border-indigo-500 outline-none py-1 text-foreground placeholder:text-muted-foreground"
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={handleAddColumn} disabled={!newColumnTitle.trim()} className="h-7 text-xs">
                          Add
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs"
                          onClick={() => { setAddingColumn(false); setNewColumnTitle(''); }}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setAddingColumn(true)}
                      className={cn(
                        'flex items-center gap-2 w-full py-3 px-4 rounded-xl border border-dashed border-border',
                        'text-sm text-muted-foreground hover:border-indigo-500/40 hover:text-foreground',
                        'hover:bg-card/50 transition-all duration-150'
                      )}
                    >
                      <Plus className="h-4 w-4" />
                      Add column
                    </button>
                  )}
                </div>
              </div>
            </DragDropContext>
          </div>
        </div>

        {/* Activity sidebar */}
        <div className={cn(
          'border-l border-border/40 bg-card/30 transition-all duration-200 overflow-hidden shrink-0',
          showActivity ? 'w-64' : 'w-0'
        )}>
          {showActivity && <ActivityFeed logs={activity} />}
        </div>

        {/* Create task dialog */}
        {createColumnId && project && (
          <CreateTaskDialog
            open={true}
            onOpenChange={(open) => { if (!open) setCreateColumnId(null); }}
            project={project}
            columns={columns}
            defaultColumnId={createColumnId}
          />
        )}

        {/* Task detail modal */}
        {selectedTask && (
          <TaskDetailModal
            task={selectedTask}
            project={project}
            columns={columns}
            onClose={() => setSelectedTask(null)}
          />
        )}

        {/* Add/Manage Members modal */}
        {showMembers && (
          <AddMemberModal
            open={showMembers}
            onOpenChange={setShowMembers}
            projectId={projectId}
            projectName={project.name}
          />
        )}

        {/* My Tasks panel */}
        {showMyTasks && (
          <MyTasksPanel
            onClose={() => setShowMyTasks(false)}
            onTaskClick={(task) => {
              setShowMyTasks(false);
              setSelectedTask(task);
            }}
          />
        )}
      </div>
    </TooltipProvider>
  );
}
