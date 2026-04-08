/**
 * CreateTaskDialog (v2)
 *
 * Upgraded from original:
 *  - Uses TaskAssigneeDropdown instead of manual member buttons
 *  - Populates assigneeId (primary) and assigneeEmail for "My Tasks" queries
 *  - Pulls project members from useProjectMembers (real-time)
 *  - Column select now shows column titles, not raw IDs
 */
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/separator';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { TaskAssigneeDropdown } from './TaskAssigneeDropdown';
import { Priority, ProjectMember, Project, Column } from '@/types';
import { PRIORITY_CONFIG } from '@/lib/utils';
import { createTask, logActivity, updateTask } from '@/services/taskService';
import { useProjectMembers } from '@/hooks/useProjectMembers';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Timestamp } from 'firebase/firestore';

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  columns: Record<string, Column>;
  defaultColumnId: string;
}

export function CreateTaskDialog({
  open,
  onOpenChange,
  project,
  columns,
  defaultColumnId,
}: CreateTaskDialogProps) {
  const { currentUser } = useAuth();
  const { addToast } = useToast();
  const { members } = useProjectMembers(project.id);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [columnId, setColumnId] = useState(defaultColumnId);
  const [assigneeUids, setAssigneeUids] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const reporter: ProjectMember = {
    uid: currentUser?.uid ?? '',
    email: currentUser?.email ?? '',
    displayName: currentUser?.displayName ?? 'Anonymous',
    photoURL: currentUser?.photoURL ?? null,
    role: 'member',
    joinedAt: Timestamp.now(),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setLoading(true);

    try {
      const selectedAssignees = members.filter((m) => assigneeUids.includes(m.uid));
      const primaryAssignee = selectedAssignees[0] ?? null;

      const taskId = await createTask(
        project.id,
        columnId,
        title.trim(),
        description.trim(),
        priority,
        reporter,
        selectedAssignees
      );

      // Patch assigneeId / assigneeEmail for "My Tasks" query
      if (primaryAssignee) {
        await updateTask(project.id, taskId, {
          assigneeId: primaryAssignee.uid,
          assigneeEmail: primaryAssignee.email,
        } as any);
      }

      await logActivity(
        project.id,
        reporter.uid,
        reporter.displayName,
        reporter.photoURL,
        'task_created',
        { columnId, assignees: assigneeUids.join(',') },
        taskId,
        title.trim()
      );

      addToast('success', 'Task created', title.trim());
      resetForm();
      onOpenChange(false);
    } catch (err: unknown) {
      addToast('error', 'Failed to create task', err instanceof Error ? err.message : '');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPriority('medium');
    setAssigneeUids([]);
  };

  const handleClose = () => {
    if (!loading) {
      resetForm();
      onOpenChange(false);
    }
  };

  const orderedColumns = (project.columnOrder ?? [])
    .map((id) => columns[id])
    .filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-1 rounded-md">
              {project.key}
            </span>
            Create new task
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-1">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title <span className="text-red-400">*</span></Label>
            <Input
              id="task-title"
              placeholder="What needs to be done?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              className="text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">
              Description{' '}
              <span className="text-muted-foreground text-xs">(Markdown supported)</span>
            </Label>
            <Textarea
              id="task-desc"
              placeholder="Add details, context, or acceptance criteria..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="font-mono text-xs resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger className="text-sm h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(PRIORITY_CONFIG) as [Priority, typeof PRIORITY_CONFIG[Priority]][]).map(
                    ([key, cfg]) => (
                      <SelectItem key={key} value={key}>
                        <span className="flex items-center gap-2">{cfg.icon} {cfg.label}</span>
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Column</Label>
              <Select value={columnId} onValueChange={setColumnId}>
                <SelectTrigger className="text-sm h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {orderedColumns.map((col) => (
                    <SelectItem key={col.id} value={col.id}>
                      <span className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col.color }} />
                        {col.title}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Assignees</Label>
            <TaskAssigneeDropdown
              members={members}
              selectedUids={assigneeUids}
              onChange={setAssigneeUids}
              placeholder="Assign to project members..."
              disabled={loading}
            />
            {members.length === 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                No members yet — add members to the project first.
              </p>
            )}
          </div>

          <DialogFooter className="pt-2 gap-2">
            <Button type="button" variant="ghost" onClick={handleClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !title.trim()} className="gap-2 min-w-[120px]">
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {loading ? 'Creating…' : 'Create task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
