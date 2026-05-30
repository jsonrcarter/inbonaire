import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

interface ChangelogData {
  version: string;
  date: string;
  entries: string[];
}

const STORAGE_KEY = "inbonaire_last_changelog_version";

export function AppUpdateModal() {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);

  const { data: changelog } = useQuery<ChangelogData | null>({
    queryKey: ["/api/app/changelog"],
    queryFn: async () => {
      const res = await fetch("/api/app/changelog", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 1000 * 60 * 60,
    retry: false,
    enabled: !!user,
  });

  useEffect(() => {
    if (!changelog) return;
    const seen = localStorage.getItem(STORAGE_KEY);
    if (seen !== changelog.version) {
      setVisible(true);
    }
  }, [changelog]);

  if (!user) return null;

  function handleOk() {
    if (changelog) {
      localStorage.setItem(STORAGE_KEY, changelog.version);
    }
    setVisible(false);
  }

  if (!visible || !changelog || changelog.entries.length === 0) return null;

  const formattedDate = new Date(changelog.date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <Dialog open={true} onOpenChange={() => {}}>
      <DialogContent
        className="max-w-sm mx-4 rounded-2xl"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="text-center items-center pb-1">
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-orange-100 mb-2">
            <Sparkles className="h-6 w-6 text-orange-500" />
          </div>
          <DialogTitle className="text-lg font-semibold text-center">
            What's New in inBonaire
          </DialogTitle>
          <DialogDescription className="text-center text-xs text-muted-foreground">
            Updated {formattedDate}
          </DialogDescription>
        </DialogHeader>

        <ul className="space-y-2.5 py-2">
          {changelog.entries.map((entry, i) => (
            <li key={i} className="flex gap-2.5 text-sm text-foreground">
              <span className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-orange-500 text-white text-xs flex items-center justify-center font-medium">
                {i + 1}
              </span>
              <span className="leading-relaxed">{entry}</span>
            </li>
          ))}
        </ul>

        <Button
          onClick={handleOk}
          className="w-full mt-1 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl"
        >
          Got it!
        </Button>
      </DialogContent>
    </Dialog>
  );
}
