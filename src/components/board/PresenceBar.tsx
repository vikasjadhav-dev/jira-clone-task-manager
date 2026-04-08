import { usePresence } from '@/hooks/usePresence';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { getInitials, generateColor } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

interface PresenceBarProps {
  projectId: string;
}

export function PresenceBar({ projectId }: PresenceBarProps) {
  const { onlineUsers } = usePresence(projectId);
  const { currentUser } = useAuth();

  if (onlineUsers.length === 0) return null;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex items-center gap-1.5">
        {/* Live indicator dot */}
        <div className="flex items-center gap-1.5 mr-1">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            {onlineUsers.length} online
          </span>
        </div>

        {/* Avatar stack */}
        <div className="flex -space-x-2">
          {onlineUsers.slice(0, 5).map((user) => {
            const isMe = user.uid === currentUser?.uid;
            const bgColor = generateColor(user.uid);
            return (
              <Tooltip key={user.uid}>
                <TooltipTrigger asChild>
                  <div className={cn(
                    'relative cursor-default',
                    isMe && 'ring-2 ring-indigo-500 rounded-full'
                  )}>
                    <Avatar className="h-7 w-7 ring-2 ring-card transition-transform hover:scale-110 hover:z-10">
                      <AvatarImage src={user.photoURL ?? ''} />
                      <AvatarFallback
                        className="text-[10px] font-semibold text-white"
                        style={{ backgroundColor: bgColor }}
                      >
                        {getInitials(user.displayName)}
                      </AvatarFallback>
                    </Avatar>
                    {/* Online dot */}
                    <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-1 ring-card" />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  {user.displayName}{isMe ? ' (you)' : ''}
                </TooltipContent>
              </Tooltip>
            );
          })}

          {onlineUsers.length > 5 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="h-7 w-7 rounded-full ring-2 ring-card bg-muted flex items-center justify-center text-[10px] font-medium text-muted-foreground cursor-default hover:scale-110 transition-transform">
                  +{onlineUsers.length - 5}
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {onlineUsers.length - 5} more online
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
