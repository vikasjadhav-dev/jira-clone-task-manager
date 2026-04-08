import { useState, useEffect } from 'react';
import {
  X, Edit3, Eye, Save, Loader2, Trash2, UserPlus, UserMinus,
  Calendar, Hash, Flag, MessageSquare, Clock,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { format } from 'date-fns';
import { Timestamp } from 'firebase/firestore';

import { Task, Priority, ProjectMember, Project, Column } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useComments } from '@/hooks/useComments';
import {
  updateTask, deleteTask, assignTask, unassignTask,
  addComment, logActivity,
} from '@/services/taskService';
import {
  PRIORITY_CONFIG, getInitials, generateColor, cn, formatRelativeTime,
} from '@/lib/utils';

interface TaskDetailModalProps {
  task: Task | null;
  project: Project;
  columns: Record<string, Column>;
  onClose: () => void;
}

export function TaskDetailModal({
  task, project, columns, onClose,
}: TaskDetailModalProps) {
  const { currentUser } = useAuth();
  const { addToast } = useToast();
  const { comments } = useComments(project.id, task?.id ?? '');

  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState(task?.title ?? '');
  const [editingDesc, setEditingDesc] = useState(false);
  const [description, setDescription] = useState(task?.description ?? '');
  const [savingTitle, setSavingTitle] = useState(false);
  const [savingDesc, setSavingDesc] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
    }
  }, [task]);

  if (!task) return null;

  const currentMember: ProjectMember = {
    uid: currentUser?.uid ?? '',
    email: currentUser?.email ?? '',
    displayName: currentUser?.displayName ?? 'Anonymous',
    photoURL: currentUser?.photoURL ?? null,
    role: 'member',
    joinedAt: Timestamp.now(),
  };

  const isAssigned = task.assigneeIds.includes(currentUser?.uid ?? '');

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleSaveTitle = async () => {
    if (!title.trim() || title === task.title) { setEditingTitle(false); return; }
    setSavingTitle(true);
    try {
      await updateTask(project.id, task.id, { title: title.trim() });
      await logActivity(project.id, currentMember.uid, currentMember.displayName,
        currentMember.photoURL, 'task_updated', { field: 'title' }, task.id, title.trim());
      addToast('success', 'Title updated');
    } catch { addToast('error', 'Failed to update title'); }
    finally { setSavingTitle(false); setEditingTitle(false); }
  };

  const handleSaveDesc = async () => {
    setSavingDesc(true);
    try {
      await updateTask(project.id, task.id, { description });
      addToast('success', 'Description updated');
    } catch { addToast('error', 'Failed to update description'); }
    finally { setSavingDesc(false); setEditingDesc(false); }
  };

  const handlePriorityChange = async (p: string) => {
    try {
      await updateTask(project.id, task.id, { priority: p as Priority });
      await logActivity(project.id, currentMember.uid, currentMember.displayName,
        currentMember.photoURL, 'task_updated', { field: 'priority', value: p }, task.id, task.title);
      addToast('success', 'Priority updated');
    } catch { addToast('error', 'Failed to update priority'); }
  };

  const handleColumnChange = async (cid: string) => {
    try {
      await updateTask(project.id, task.id, { columnId: cid });
      await logActivity(project.id, currentMember.uid, currentMember.displayName,
        currentMember.photoURL, 'task_moved',
        { from: task.columnId, to: cid, toTitle: columns[cid]?.title ?? cid },
        task.id, task.title);
      addToast('success', 'Status updated');
    } catch { addToast('error', 'Failed to move task'); }
  };

  const handleToggleAssign = async () => {
    try {
      if (isAssigned) {
        await unassignTask(project.id, task.id, currentMember);
        addToast('info', 'Unassigned from task');
      } else {
        await assignTask(project.id, task.id, currentMember);
        await logActivity(project.id, currentMember.uid, currentMember.displayName,
          currentMember.photoURL, 'task_assigned', {}, task.id, task.title);
        addToast('success', 'Assigned to task');
      }
    } catch { addToast('error', 'Failed to update assignment'); }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this task? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await deleteTask(project.id, task.id, task.columnId);
      await logActivity(project.id, currentMember.uid, currentMember.displayName,
        currentMember.photoURL, 'task_deleted', {}, task.id, task.title);
      addToast('info', 'Task deleted');
      onClose();
    } catch { addToast('error', 'Failed to delete task'); }
    finally { setDeleting(false); }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      await addComment(project.id, task.id, commentText.trim(), currentMember);
      setCommentText('');
    } catch { addToast('error', 'Failed to add comment'); }
    finally { setSubmittingComment(false); }
  };

  const priorityCfg = PRIORITY_CONFIG[task.priority];
  const currentColumn = columns[task.columnId];
  const createdAt = task.createdAt
    ? (task.createdAt as unknown as Timestamp).toDate()
    : new Date();
  const updatedAt = task.updatedAt
    ? (task.updatedAt as unknown as Timestamp).toDate()
    : new Date();

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative ml-auto h-full w-full max-w-3xl bg-card border-l border-border shadow-2xl flex flex-col animate-slide-in overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono bg-muted px-2 py-1 rounded-md text-muted-foreground font-medium">
              {project.key}{task.taskNumber}
            </span>
            <span className={cn(
              'inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md border',
              priorityCfg.bg, priorityCfg.color
            )}>
              {priorityCfg.icon} {priorityCfg.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleToggleAssign}
              className="gap-1.5 text-xs h-7"
            >
              {isAssigned ? <UserMinus className="h-3 w-3" /> : <UserPlus className="h-3 w-3" />}
              {isAssigned ? 'Unassign me' : 'Assign me'}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-red-500/10"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1 min-h-0">
          <div className="flex flex-col lg:flex-row h-full">
            {/* Main content */}
            <div className="flex-1 px-6 py-5 space-y-6 min-w-0">
              {/* Title */}
              <div>
                {editingTitle ? (
                  <div className="flex items-start gap-2">
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveTitle();
                        if (e.key === 'Escape') setEditingTitle(false);
                      }}
                      autoFocus
                      className="text-lg font-semibold h-auto py-1.5"
                    />
                    <Button size="sm" onClick={handleSaveTitle} disabled={savingTitle} className="h-8 shrink-0">
                      {savingTitle ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                    </Button>
                  </div>
                ) : (
                  <div
                    className="group flex items-start gap-2 cursor-text"
                    onClick={() => setEditingTitle(true)}
                  >
                    <h2 className="text-xl font-semibold text-foreground leading-tight flex-1">
                      {task.title}
                    </h2>
                    <Edit3 className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity mt-0.5 shrink-0" />
                  </div>
                )}
              </div>

              {/* Description */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Description
                  </span>
                  <div className="flex items-center gap-1">
                    {editingDesc ? (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingDesc(false)}
                          className="h-6 text-xs gap-1"
                        >
                          <Eye className="h-3 w-3" /> Preview
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleSaveDesc}
                          disabled={savingDesc}
                          className="h-6 text-xs gap-1"
                        >
                          {savingDesc ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                          Save
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingDesc(true)}
                        className="h-6 text-xs gap-1"
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </Button>
                    )}
                  </div>
                </div>

                {editingDesc ? (
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={10}
                    autoFocus
                    placeholder="Add a description (Markdown supported)..."
                    className="font-mono text-xs resize-none"
                  />
                ) : description ? (
                  <div className="prose-board rounded-lg bg-muted/30 px-4 py-3 border border-border/40 min-h-[80px]">
                    <ReactMarkdown>{description}</ReactMarkdown>
                  </div>
                ) : (
                  <button
                    onClick={() => setEditingDesc(true)}
                    className="w-full text-left text-sm text-muted-foreground px-4 py-3 rounded-lg border border-dashed border-border hover:border-indigo-500/40 hover:text-foreground transition-colors min-h-[80px]"
                  >
                    Click to add a description (Markdown supported)...
                  </button>
                )}
              </div>

              <Separator />

              {/* Comments */}
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Comments ({comments.length})
                  </span>
                </div>

                {/* Comment list */}
                <div className="space-y-4 mb-4">
                  {comments.map((comment) => {
                    const bgColor = generateColor(comment.authorId);
                    const ts = comment.createdAt
                      ? (comment.createdAt as unknown as Timestamp).toDate()
                      : new Date();
                    return (
                      <div key={comment.id} className="flex gap-3">
                        <Avatar className="h-7 w-7 shrink-0 mt-0.5">
                          <AvatarImage src={comment.author?.photoURL ?? ''} />
                          <AvatarFallback
                            className="text-[10px] font-bold text-white"
                            style={{ backgroundColor: bgColor }}
                          >
                            {getInitials(comment.author?.displayName ?? 'U')}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className="text-xs font-semibold text-foreground">
                              {comment.author?.displayName ?? 'Unknown'}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {formatRelativeTime(ts)}
                            </span>
                          </div>
                          <div className="text-sm text-foreground/90 bg-muted/40 rounded-lg px-3 py-2 border border-border/30">
                            {comment.content}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add comment */}
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <Avatar className="h-7 w-7 shrink-0 mt-1">
                    <AvatarImage src={currentUser?.photoURL ?? ''} />
                    <AvatarFallback
                      className="text-[10px] font-bold text-white"
                      style={{ backgroundColor: generateColor(currentUser?.uid ?? '') }}
                    >
                      {getInitials(currentUser?.displayName ?? 'U')}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 flex gap-2">
                    <Input
                      placeholder="Add a comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      className="flex-1 h-8 text-sm"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={submittingComment || !commentText.trim()}
                      className="h-8 shrink-0"
                    >
                      {submittingComment
                        ? <Loader2 className="h-3 w-3 animate-spin" />
                        : 'Send'
                      }
                    </Button>
                  </div>
                </form>
              </div>
            </div>

            {/* Sidebar metadata */}
            <div className="lg:w-56 px-6 lg:px-4 pb-6 pt-0 lg:pt-5 space-y-5 lg:border-l lg:border-border/40 shrink-0">
              {/* Status/Column */}
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                  Status
                </p>
                <Select value={task.columnId} onValueChange={handleColumnChange}>
                  <SelectTrigger className="h-8 text-xs">
                    <div className="flex items-center gap-2">
                      {currentColumn && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: currentColumn.color }}
                        />
                      )}
                      <SelectValue />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(columns).map((col) => (
                      <SelectItem key={col.id} value={col.id}>
                        <span className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: col.color }}
                          />
                          {col.title}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Priority */}
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                  Priority
                </p>
                <Select value={task.priority} onValueChange={handlePriorityChange}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(PRIORITY_CONFIG) as [Priority, typeof PRIORITY_CONFIG[Priority]][]).map(
                      ([key, cfg]) => (
                        <SelectItem key={key} value={key}>
                          <span className="flex items-center gap-2">
                            {cfg.icon} {cfg.label}
                          </span>
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Assignees */}
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Assignees
                </p>
                {task.assignees.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Unassigned</p>
                ) : (
                  <div className="space-y-1.5">
                    {task.assignees.map((a) => (
                      <div key={a.uid} className="flex items-center gap-2">
                        <Avatar className="h-5 w-5">
                          <AvatarImage src={a.photoURL ?? ''} />
                          <AvatarFallback
                            className="text-[9px] font-bold text-white"
                            style={{ backgroundColor: generateColor(a.uid) }}
                          >
                            {getInitials(a.displayName)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs text-foreground/80 truncate">{a.displayName}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reporter */}
              {task.reporter && (
                <div>
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    Reporter
                  </p>
                  <div className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      <AvatarImage src={task.reporter.photoURL ?? ''} />
                      <AvatarFallback
                        className="text-[9px] font-bold text-white"
                        style={{ backgroundColor: generateColor(task.reporter.uid) }}
                      >
                        {getInitials(task.reporter.displayName)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs text-foreground/80 truncate">
                      {task.reporter.displayName}
                    </span>
                  </div>
                </div>
              )}

              {/* Dates */}
              <div className="space-y-2 pt-2 border-t border-border/40">
                <div className="flex items-start gap-2">
                  <Clock className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-muted-foreground">Created</p>
                    <p className="text-xs text-foreground/70">{format(createdAt, 'MMM d, yyyy')}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-muted-foreground">Updated</p>
                    <p className="text-xs text-foreground/70">{formatRelativeTime(updatedAt)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
