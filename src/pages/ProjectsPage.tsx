import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  FolderKanban,
  Loader2,
  Zap,
  LogOut,
  User,
  Trash,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/context/AuthContext";
import { useProjects } from "@/hooks/useProjects";
import { useToast } from "@/context/ToastContext";
import { createProject, deleteProject } from "@/services/projectService";
import { signOutUser } from "@/services/authService";
import { getInitials, formatRelativeTime } from "@/lib/utils";
import { Timestamp } from "firebase/firestore";
import { ProjectMember } from "@/types";

export default function ProjectsPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { projects, loading } = useProjects();
  const { addToast } = useToast();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setCreating(true);
    try {
      const owner: ProjectMember = {
        uid: currentUser.uid,
        email: currentUser.email ?? "",
        displayName: currentUser.displayName ?? "Anonymous",
        photoURL: currentUser.photoURL,
        role: "owner",
        joinedAt: Timestamp.now(),
      };
      const id = await createProject(name, description, owner);
      addToast("success", "Project created!", name);
      setShowCreate(false);
      setName("");
      setDescription("");
      navigate(`/project/${id}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to create project";
      addToast("error", "Creation failed", message);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (projectId: string) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this project? This action cannot be undone.",
      )
    ) {
      return;
    }
    try {
      await deleteProject(projectId);
      addToast("success", "Project deleted!", "Project deleted successfully.");
      navigate("/");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to delete project";
      addToast("error", "Deletion failed", message);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    navigate("/auth");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top nav */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-500 flex items-center justify-center shadow-sm shadow-indigo-500/30">
              <Zap className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">FlowBoard</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Avatar className="h-7 w-7">
                <AvatarImage src={currentUser?.photoURL ?? ""} />
                <AvatarFallback className="text-xs bg-indigo-500/20 text-indigo-400">
                  {getInitials(
                    currentUser?.displayName ?? currentUser?.email ?? "U",
                  )}
                </AvatarFallback>
              </Avatar>
              <span className="hidden sm:inline">
                {currentUser?.displayName ?? currentUser?.email}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline text-xs">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">Your Projects</h1>
            <p className="text-muted-foreground text-sm mt-1">
              {projects.length} project{projects.length !== 1 ? "s" : ""} ·
              real-time collaboration enabled
            </p>
          </div>
          <Button
            onClick={() => setShowCreate(true)}
            className="gap-2 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        </div>

        {/* Projects grid */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
              <FolderKanban className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-lg mb-2">No projects yet</h3>
            <p className="text-muted-foreground text-sm mb-6 max-w-xs">
              Create your first project and start organizing tasks with your
              team.
            </p>
            <Button onClick={() => setShowCreate(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Create your first project
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => navigate(`/project/${project.id}`)}
                className="group text-left p-5 rounded-xl border border-border bg-card hover:border-indigo-500/50 hover:bg-accent/30 transition-all duration-150 hover:shadow-md hover:shadow-indigo-500/5"
              >
                {/* Color bar */}
                <div className="w-8 h-1 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 mb-4" />

                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-base group-hover:text-indigo-400 transition-colors">
                      {project.name}
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      {project.key}
                    </p>
                  </div>
                  <div className="flex items-center ">
                    <FolderKanban className="h-4 w-4 text-muted-foreground/50 group-hover:text-indigo-400/70 transition-colors" />

                    {/* delete project button */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 hover:text-red-600 hover:bg-ghost" 
                      onClick={() => handleDelete(project.id)}
                    >
                      <Trash className="h-3.5 w-3.5" />
                      {/* <span className="hidden sm:inline text-xs">Delete</span> */}
                    </Button>
                  </div>
                </div>

                {project.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                    {project.description}
                  </p>
                )}

                <div className="flex items-center justify-between mt-auto pt-2 border-t border-border/50">
                  {/* Member avatars */}
                  <div className="flex -space-x-2">
                    {project.members.slice(0, 4).map((m) => (
                      <Avatar key={m.uid} className="h-6 w-6 ring-2 ring-card">
                        <AvatarImage src={m.photoURL ?? ""} />
                        <AvatarFallback className="text-[10px] bg-indigo-500/20 text-indigo-400">
                          {getInitials(m.displayName)}
                        </AvatarFallback>
                      </Avatar>
                    ))}
                    {project.members.length > 4 && (
                      <div className="h-6 w-6 rounded-full ring-2 ring-card bg-muted flex items-center justify-center text-[10px] font-medium text-muted-foreground">
                        +{project.members.length - 4}
                      </div>
                    )}
                  </div>

                  <span className="text-xs text-muted-foreground">
                    {project.updatedAt
                      ? formatRelativeTime(
                          (
                            project.updatedAt as unknown as { toDate(): Date }
                          ).toDate(),
                        )
                      : "—"}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      {/* Create project dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create new project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="proj-name">Project name</Label>
              <Input
                id="proj-name"
                placeholder="e.g. Mobile App Redesign"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-desc">
                Description{" "}
                <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="proj-desc"
                placeholder="What is this project about?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creating || !name.trim()}
                className="gap-2"
              >
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create project
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
