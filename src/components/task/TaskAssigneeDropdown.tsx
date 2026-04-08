/**
 * TaskAssigneeDropdown
 *
 * Multi-select member picker for use in Create/Edit Task forms.
 * Features:
 *  - Searchable member list filtered by name/email
 *  - Avatar + name + email per row
 *  - Toggle selection per member
 *  - Shows "Unassigned" chip when nobody selected
 *  - Accessible: keyboard navigable
 */
import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, X, UserCircle2, Check } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ProjectMember } from '@/types';
import { getInitials, generateColor, cn } from '@/lib/utils';

interface TaskAssigneeDropdownProps {
  members: ProjectMember[];
  selectedUids: string[];
  onChange: (uids: string[]) => void;
  /** Limit selections to 1 for single-assignee mode */
  singleSelect?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

export function TaskAssigneeDropdown({
  members,
  selectedUids,
  onChange,
  singleSelect = false,
  disabled = false,
  placeholder = 'Assign to...',
}: TaskAssigneeDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Focus search when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 50);
    } else {
      setSearch('');
    }
  }, [open]);

  const selectedMembers = members.filter((m) => selectedUids.includes(m.uid));

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    return (
      m.displayName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q)
    );
  });

  const toggle = (uid: string) => {
    if (singleSelect) {
      onChange(selectedUids[0] === uid ? [] : [uid]);
      setOpen(false);
      return;
    }
    if (selectedUids.includes(uid)) {
      onChange(selectedUids.filter((id) => id !== uid));
    } else {
      onChange([...selectedUids, uid]);
    }
  };

  const remove = (uid: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(selectedUids.filter((id) => id !== uid));
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center gap-2 w-full min-h-[36px] px-3 py-1.5 rounded-lg border border-input',
          'bg-transparent text-sm transition-colors text-left',
          'hover:border-border focus:outline-none focus:ring-1 focus:ring-ring',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          open && 'border-ring ring-1 ring-ring'
        )}
      >
        {selectedMembers.length === 0 ? (
          <span className="flex items-center gap-2 text-muted-foreground flex-1">
            <UserCircle2 className="h-4 w-4" />
            {placeholder}
          </span>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap flex-1">
            {selectedMembers.map((m) => (
              <span
                key={m.uid}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/20 text-xs font-medium text-indigo-300"
              >
                <Avatar className="h-4 w-4 shrink-0">
                  <AvatarImage src={m.photoURL ?? ''} />
                  <AvatarFallback
                    className="text-[8px] font-bold text-white"
                    style={{ backgroundColor: generateColor(m.uid) }}
                  >
                    {getInitials(m.displayName)}
                  </AvatarFallback>
                </Avatar>
                <span className="max-w-[100px] truncate">{m.displayName}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={(e) => remove(m.uid, e)}
                    className="hover:text-foreground transition-colors ml-0.5"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
        <ChevronDown className={cn(
          'h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform ml-auto',
          open && 'rotate-180'
        )} />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 rounded-lg border border-border bg-popover shadow-2xl shadow-black/30 overflow-hidden animate-in fade-in-0 zoom-in-95">
          {/* Search */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-border/50">
            <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members..."
              className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Member list */}
          <div className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-3 text-xs text-muted-foreground text-center">
                No members match "{search}"
              </p>
            ) : (
              filtered.map((member) => {
                const isSelected = selectedUids.includes(member.uid);
                const bgColor = generateColor(member.uid);

                return (
                  <button
                    key={member.uid}
                    type="button"
                    onClick={() => toggle(member.uid)}
                    className={cn(
                      'flex items-center gap-3 w-full px-3 py-2 text-left transition-colors',
                      'hover:bg-accent',
                      isSelected && 'bg-indigo-500/5'
                    )}
                  >
                    {/* Avatar */}
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarImage src={member.photoURL ?? ''} />
                      <AvatarFallback
                        className="text-[10px] font-bold text-white"
                        style={{ backgroundColor: bgColor }}
                      >
                        {getInitials(member.displayName)}
                      </AvatarFallback>
                    </Avatar>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{member.displayName}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{member.email}</p>
                    </div>

                    {/* Role badge */}
                    <span className="text-[10px] text-muted-foreground shrink-0 mr-2">
                      {member.role}
                    </span>

                    {/* Check */}
                    <div className={cn(
                      'w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-colors',
                      isSelected
                        ? 'bg-indigo-500 border-indigo-500'
                        : 'border-border'
                    )}>
                      {isSelected && <Check className="h-2.5 w-2.5 text-white" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer — clear all */}
          {selectedUids.length > 0 && !singleSelect && (
            <div className="px-3 py-2 border-t border-border/50">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Clear all ({selectedUids.length} selected)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
