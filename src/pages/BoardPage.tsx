import { useState, useCallback, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Loader2, Zap, LayoutDashboard, LogOut,
  AlertTriangle, Users2, Kanban,
} from 'lucide-react';

import { KanbanBoard } from '@/components/board/KanbanBoard';
import { MembersPage } from '@/components/members/MembersPage';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Tooltip, TooltipContent, TooltipTrigger, TooltipProvider,
} from '@/components/ui/tooltip';

import { useAuth } from '@/context/AuthContext';
import { useProjectSync } from '@/hooks/useProjectSync';
import { useProjects } from '@/hooks/useProjects';
import { useProjectMembers } from '@/hooks/useProjectMembers';
import { signOutUser } from '@/services/authService';
import { syncMembersSubcollection } from '@/services/memberService';
import { BoardState } from '@/types';
import { getInitials, generateColor } from '@/lib/utils';

type BoardView = 'board' | 'members';

export default function BoardPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { projects } = useProjects();
  const { boardState, activity, loading, error } = useProjectSync(projectId ?? null);
  const { canManage } = useProjectMembers(projectId ?? null);

  const [optimisticState, setOptimisticState] = useState<BoardState | null>(null);
  const [view, setView] = useState<BoardView>('board');

  const activeState: BoardState = optimisticState ?? boardState;

  // ── Sync members sub-collection on first load (migration safety) ──────────
  useEffect(() => {
    if (projectId && !loading) {
      syncMembersSubcollection(projectId).catch(console.error);
    }
  }, [projectId, loading]);

  const handleOptimisticUpdate = useCallback(
    (updater: (prev: BoardState) => BoardState) => {
      const base = optimisticState ?? boardState;
      setOptimisticState(updater(base));
      setTimeout(() => setOptimisticState(null), 3000);
    },
    [optimisticState, boardState]
  );

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/auth');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/30 animate-pulse">
            <Zap className="h-5 w-5 text-white" />
          </div>
          <p className="text-sm text-muted-foreground">Loading board...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="flex flex-col items-center gap-3 text-center max-w-sm">
          <AlertTriangle className="h-10 w-10 text-red-400" />
          <h2 className="font-semibold">Failed to load board</h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button onClick={() => navigate('/')} variant="outline" className="mt-2">
            Back to projects
          </Button>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-screen overflow-hidden bg-background">

        {/* ── Slim icon sidebar ─────────────────────────────────────────────── */}
        <div className="w-14 flex flex-col items-center py-3 border-r border-border/40 bg-card/50 shrink-0 gap-1">

          {/* Logo */}
          <Link
            to="/"
            className="w-9 h-9 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm shadow-indigo-500/30 mb-3 hover:bg-indigo-400 transition-colors"
          >
            <Zap className="h-[18px] w-[18px] text-white" />
          </Link>

          {/* Project switcher */}
          <ScrollArea className="flex-1 w-full">
            <div className="flex flex-col items-center gap-2 px-2">
              {projects.map((p) => {
                const isActive = p.id === projectId;
                const bgColor = generateColor(p.id);
                return (
                  <Tooltip key={p.id}>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => { navigate(`/project/${p.id}`); setView('board'); }}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white transition-all duration-150 ${
                          isActive
                            ? 'ring-2 ring-indigo-500 scale-105 shadow-md'
                            : 'hover:scale-105 opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: bgColor }}
                      >
                        {p.name.slice(0, 2).toUpperCase()}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="text-xs">{p.name}</TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </ScrollArea>

          {/* Bottom controls */}
          <div className="flex flex-col items-center gap-1 mt-auto">

            {/* Board view */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setView('board')}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                    view === 'board'
                      ? 'bg-indigo-500/20 text-indigo-400'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  <Kanban className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">Board</TooltipContent>
            </Tooltip>

            {/* Members view */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setView('members')}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                    view === 'members'
                      ? 'bg-indigo-500/20 text-indigo-400'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  <Users2 className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">Members</TooltipContent>
            </Tooltip>

            {/* All projects */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => navigate('/')}
                  className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                >
                  <LayoutDashboard className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">All projects</TooltipContent>
            </Tooltip>

            {/* Sign out */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={handleSignOut}
                  className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">Sign out</TooltipContent>
            </Tooltip>

            {/* Current user avatar */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button className="mt-1">
                  <Avatar className="h-8 w-8 ring-2 ring-border">
                    <AvatarFallback
                      className="text-[10px] font-bold text-white"
                      style={{ backgroundColor: generateColor(currentUser?.uid ?? '') }}
                    >
                      {getInitials(currentUser?.displayName ?? currentUser?.email ?? 'U')}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                <div>
                  <p className="font-medium">{currentUser?.displayName}</p>
                  <p className="text-muted-foreground">{currentUser?.email}</p>
                </div>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* ── Main content area ─────────────────────────────────────────────── */}
        <div className="flex-1 overflow-hidden">
          {projectId && (
            <>
              {view === 'board' && (
                <KanbanBoard
                  boardState={activeState}
                  activity={activity}
                  projectId={projectId}
                  onOptimisticUpdate={handleOptimisticUpdate}
                />
              )}
              {view === 'members' && activeState.project && (
                <MembersPage
                  projectId={projectId}
                  projectName={activeState.project.name}
                />
              )}
            </>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
