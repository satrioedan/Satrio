"use client";

import { useTheme }             from "next-themes";
import { Moon, Sun }            from "lucide-react";
import { Button }               from "@/components/ui/button";
import { NotificationCenter }   from "@/components/notifications/notification-center";

interface HeaderProps {
  title:        string;
  description?: string;
}

export function Header({ title, description }: HeaderProps) {
  const { theme, setTheme } = useTheme();

  return (
    <header className="h-14 border-b border-border px-6 flex items-center justify-between sticky top-0 z-10 bg-background/80 backdrop-blur-sm shrink-0">
      <div>
        <h1 className="text-base font-semibold leading-tight">{title}</h1>
        {description && (
          <p className="text-[11px] text-muted-foreground mt-0.5">{description}</p>
        )}
      </div>
      <div className="flex items-center gap-1">
        {/* Notification bell */}
        <NotificationCenter />

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-muted-foreground hover:text-foreground"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </Button>
      </div>
    </header>
  );
}
