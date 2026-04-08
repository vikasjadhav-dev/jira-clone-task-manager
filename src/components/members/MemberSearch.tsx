/**
 * MemberSearch
 *
 * Self-contained email search widget used inside AddMemberModal.
 * Validates format → searches Firestore users collection → previews the found user.
 *
 * Props:
 *   onFound(user)  – called when a matching user record is found
 *   existingUids   – array of UIDs already in the project (to prevent duplicates)
 *   disabled       – disables the input while parent is loading
 */
import { useState, useCallback, useRef } from 'react';
import { Search, Loader2, CheckCircle2, AlertCircle, UserX } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { findUserByEmail } from '@/services/memberService';
import { getInitials, generateColor, cn } from '@/lib/utils';

export interface FoundUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}

type SearchState = 'idle' | 'searching' | 'found' | 'not_found' | 'duplicate' | 'error';

interface MemberSearchProps {
  onFound: (user: FoundUser) => void;
  existingUids: string[];
  disabled?: boolean;
}

// Basic RFC 5322-ish email check
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function MemberSearch({ onFound, existingUids, disabled }: MemberSearchProps) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<SearchState>('idle');
  const [foundUser, setFoundUser] = useState<FoundUser | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = useCallback(
    async (value: string) => {
      const trimmed = value.trim();

      if (!trimmed) {
        setState('idle');
        setFoundUser(null);
        return;
      }

      if (!isValidEmail(trimmed)) {
        setState('idle');
        setFoundUser(null);
        return;
      }

      setState('searching');
      setFoundUser(null);

      try {
        const user = await findUserByEmail(trimmed);

        if (!user) {
          setState('not_found');
          return;
        }

        if (existingUids.includes(user.uid)) {
          setState('duplicate');
          setFoundUser(user);
          return;
        }

        setState('found');
        setFoundUser(user);
        onFound(user);
      } catch (err) {
        setState('error');
        setErrorMsg(err instanceof Error ? err.message : 'Search failed');
      }
    },
    [existingUids, onFound]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEmail(val);
    setState('idle');
    setFoundUser(null);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(val), 600);
  };

  const bgColor = foundUser ? generateColor(foundUser.uid) : '#6366f1';

  return (
    <div className="space-y-3">
      {/* Input row */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          type="email"
          placeholder="Enter member's email address..."
          value={email}
          onChange={handleChange}
          disabled={disabled}
          className={cn(
            'pl-9 pr-9 text-sm transition-colors',
            state === 'found' && 'border-emerald-500/60 focus-visible:ring-emerald-500/40',
            state === 'not_found' && 'border-red-500/40',
            state === 'duplicate' && 'border-yellow-500/40'
          )}
        />
        {/* Right icon */}
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          {state === 'searching' && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          )}
          {state === 'found' && (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          )}
          {(state === 'not_found' || state === 'error') && (
            <AlertCircle className="h-3.5 w-3.5 text-red-400" />
          )}
          {state === 'duplicate' && (
            <AlertCircle className="h-3.5 w-3.5 text-yellow-400" />
          )}
        </div>
      </div>

      {/* Status messages */}
      {state === 'not_found' && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/5 border border-red-500/20 text-xs text-red-400">
          <UserX className="h-3.5 w-3.5 shrink-0" />
          No account found for <span className="font-mono font-medium">{email.trim()}</span>.
          They need to sign up first.
        </div>
      )}

      {state === 'duplicate' && foundUser && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-yellow-500/5 border border-yellow-500/20 text-xs text-yellow-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>
            <span className="font-semibold">{foundUser.displayName}</span> is already a member of this project.
          </span>
        </div>
      )}

      {state === 'error' && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/5 border border-red-500/20 text-xs text-red-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Found user preview */}
      {state === 'found' && foundUser && (
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 animate-slide-in">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarImage src={foundUser.photoURL ?? ''} />
            <AvatarFallback
              className="text-[11px] font-bold text-white"
              style={{ backgroundColor: bgColor }}
            >
              {getInitials(foundUser.displayName)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">
              {foundUser.displayName}
            </p>
            <p className="text-xs text-muted-foreground truncate">{foundUser.email}</p>
          </div>
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
        </div>
      )}
    </div>
  );
}
