/**
 * WhosOnline
 *
 * "Who's Online" bar that:
 *  1. Registers the current user's presence in Firebase RTDB on mount
 *  2. Streams the online users list for this project
 *  3. Cross-references with project members so we show member info (role, etc.)
 *  4. Displays a pulsing green dot + stacked avatars with tooltip
 *  5. Cleans up on disconnect via onDisconnect().remove()
 */
import { usePresence } from '@/hooks/usePresence';
import { useProjectMembers } from '@/hooks/useProjectMembers';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Tooltip, TooltipContent, TooltipTrigger, TooltipProvider,
} from '@/components/ui/tooltip';
import { getInitials, generateColor, cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';

interface WhosOnlineProps {
  projectId: string;
  /** compact = smaller avatars for embedding in header bars */
  compact?: boolean;
}

export function WhosOnline({ projectId, compact = false }: WhosOnlineProps) {
  const { onlineUsers } = usePresence(projectId);
  const { members } = useProjectMembers(projectId);
  const { currentUser } = useAuth();

  if (onlineUsers.length === 0) return null;

  // Enrich presence users with member role info
  const enriched = onlineUsers.map((pu) => {
    const member = members.find((m) => m.uid === pu.uid);
    return { ...pu, role: member?.role ?? 'member' };
  });

  const avatarSize = compact ? 'h-6 w-6' : 'h-8 w-8';
  const textSize = compact ? 'text-[9px]' : 'text-[11px]';
  const stackOffset = compact ? '-space-x-1.5' : '-space-x-2';

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex items-center gap-2">
        {/* Animated "live" indicator */}
        <div className="flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          {!compact && (
            <span className="text-xs text-muted-foreground hidden sm:inline font-medium">
              {onlineUsers.length} online
            </span>
          )}
        </div>

        {/* Avatar stack */}
        <div className={cn('flex', stackOffset)}>
          {enriched.slice(0, compact ? 4 : 6).map((user) => {
            const isMe = user.uid === currentUser?.uid;
            const bgColor = generateColor(user.uid);

            return (
              <Tooltip key={user.uid}>
                <TooltipTrigger asChild>
                  <div className={cn(
                    'relative cursor-default transition-transform hover:scale-110 hover:z-10',
                    isMe && 'ring-2 ring-indigo-500 rounded-full'
                  )}>
                    <Avatar className={cn(avatarSize, 'ring-2 ring-card')}>
                      <AvatarImage src={user.photoURL ?? ''} />
                      <AvatarFallback
                        className={cn(textSize, 'font-bold text-white')}
                        style={{ backgroundColor: bgColor }}
                      >
                        {getInitials(user.displayName)}
                      </AvatarFallback>
                    </Avatar>
                    {/* Online dot */}
                    <span className={cn(
                      'absolute bottom-0 right-0 rounded-full bg-emerald-500 ring-1 ring-card',
                      compact ? 'h-1.5 w-1.5' : 'h-2 w-2'
                    )} />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  <div className="text-center">
                    <p className="font-semibold">{user.displayName}{isMe ? ' (you)' : ''}</p>
                    <p className="text-muted-foreground capitalize">{user.role}</p>
                  </div>
                </TooltipContent>
              </Tooltip>
            );
          })}

          {onlineUsers.length > (compact ? 4 : 6) && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className={cn(
                  avatarSize,
                  'rounded-full ring-2 ring-card bg-muted flex items-center justify-center cursor-default hover:scale-110 transition-transform'
                )}>
                  <span className={cn(textSize, 'font-medium text-muted-foreground')}>
                    +{onlineUsers.length - (compact ? 4 : 6)}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {onlineUsers.length - (compact ? 4 : 6)} more online
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
