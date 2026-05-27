import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Loader2, X, Search, User as UserIcon } from "lucide-react";

export interface SearchUser {
  id: number;
  displayName: string;
  fullName: string | null;
  profilePicture: string | null;
  username: string;
}

interface UserSearchInputProps {
  selectedUser: SearchUser | null;
  onSelect: (user: SearchUser) => void;
  onClear: () => void;
  placeholder?: string;
}

export function UserSearchInput({ selectedUser, onSelect, onClear, placeholder = "Search by name, username, or account number" }: UserSearchInputProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { data: results = [], isFetching } = useQuery<SearchUser[]>({
    queryKey: ["/api/users/search", debouncedQuery],
    queryFn: async () => {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(debouncedQuery)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: debouncedQuery.length >= 1,
    staleTime: 30_000,
  });

  const getInitials = (user: SearchUser) => {
    const name = user.fullName || user.displayName || user.username;
    return name
      .split(" ")
      .slice(0, 2)
      .map((n) => n[0])
      .join("")
      .toUpperCase();
  };

  if (selectedUser) {
    return (
      <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
        <Avatar className="h-10 w-10 flex-shrink-0">
          <AvatarImage src={selectedUser.profilePicture || undefined} />
          <AvatarFallback className="text-xs font-medium">{getInitials(selectedUser)}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{selectedUser.fullName || selectedUser.displayName}</p>
          <p className="text-xs text-muted-foreground">@{selectedUser.username} · #{selectedUser.id}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 flex-shrink-0 text-muted-foreground hover:text-foreground"
          onClick={onClear}
          title="Remove selected user"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          className="pl-9 pr-9"
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => {
            if (query.length >= 1) setShowDropdown(true);
          }}
          autoComplete="off"
        />
        {isFetching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
        )}
      </div>

      {showDropdown && debouncedQuery.length >= 1 && (
        <div className="absolute z-50 w-full mt-1 bg-background border rounded-lg shadow-lg overflow-hidden">
          {isFetching ? (
            <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Searching…
            </div>
          ) : results.length === 0 ? (
            <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
              <UserIcon className="h-3.5 w-3.5" />
              No users found
            </div>
          ) : (
            <ul className="max-h-56 overflow-y-auto py-1">
              {results.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    className="w-full flex items-center gap-3 px-3 py-2 hover:bg-muted/60 transition-colors text-left"
                    onClick={() => {
                      onSelect(user);
                      setQuery("");
                      setShowDropdown(false);
                    }}
                  >
                    <Avatar className="h-9 w-9 flex-shrink-0">
                      <AvatarImage src={user.profilePicture || undefined} />
                      <AvatarFallback className="text-xs">{getInitials(user)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{user.fullName || user.displayName}</p>
                      <p className="text-xs text-muted-foreground truncate">@{user.username} · #{user.id}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
