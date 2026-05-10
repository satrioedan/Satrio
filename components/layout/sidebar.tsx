"use client";

import Link            from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import {
  LayoutDashboard, Video, Image, Library, Settings, Sparkles,
  ChevronLeft, ChevronRight, Key, History, Zap, MessageSquare,
  ImageIcon, Search, LayoutTemplate, DollarSign, Youtube,
  Facebook, Calendar, Link2, Layers, CalendarDays, GitMerge,
  Building2, Users, FileCheck, Globe, TrendingUp, BarChart3,
  CreditCard,
} from "lucide-react";
import { cn }          from "@/lib/utils";
import { Button }      from "@/components/ui/button";
import { Badge }       from "@/components/ui/badge";
import { Separator }   from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useSidebarStore }      from "@/store/sidebar-store";
import { useNotificationStore } from "@/store/schedule-store";

// ─── Nav definition ───────────────────────────────────────────────────────────

const navSections = [
  {
    label: "Main",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "AI Tools",
    items: [
      { label: "Chat Hub",   href: "/dashboard/chat",       icon: MessageSquare, badge: "AI",    badgeColor: "bg-blue-500/20 text-blue-400 border-blue-500/30"     },
      { label: "Higgsfield", href: "/dashboard/higgsfield", icon: Zap,           badge: "VIDEO", badgeColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
        children: [
          { label: "Text to Video",  href: "/dashboard/higgsfield/text-to-video",  icon: Video   },
          { label: "Image to Video", href: "/dashboard/higgsfield/image-to-video", icon: Image   },
          { label: "History",        href: "/dashboard/higgsfield/history",         icon: History },
        ],
      },
      { label: "Thumbnails", href: "/dashboard/thumbnails", icon: ImageIcon, badge: "AI", badgeColor: "bg-violet-500/20 text-violet-400 border-violet-500/30" },
      { label: "SEO Suite",  href: "/dashboard/seo",        icon: Search,    badge: "AI", badgeColor: "bg-green-500/20 text-green-400 border-green-500/30"   },
    ],
  },
  {
    label: "Content",
    items: [
      { label: "Templates",     href: "/dashboard/templates", icon: LayoutTemplate },
      { label: "Media Library", href: "/dashboard/media",     icon: Library        },
    ],
  },
  {
    label: "Social",
    items: [
      { label: "Accounts",      href: "/dashboard/social/accounts",        icon: Link2,       badge: "NEW", badgeColor: "bg-violet-500/20 text-violet-400 border-violet-500/30" },
      { label: "YouTube",       href: "/dashboard/social/youtube",         icon: Youtube       },
      { label: "Facebook",      href: "/dashboard/social/facebook",        icon: Facebook      },
      { label: "Scheduler",     href: "/dashboard/social/scheduler",       icon: Calendar      },
    ],
  },
  {
    label: "Schedule",
    items: [
      { label: "Calendar",      href: "/dashboard/schedule/calendar",      icon: CalendarDays, badge: "NEW", badgeColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
      { label: "Bulk Schedule", href: "/dashboard/schedule/bulk",          icon: Layers,       badge: "NEW", badgeColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30"         },
      { label: "Cross Post",    href: "/dashboard/schedule/cross-post",    icon: GitMerge,     badge: "NEW", badgeColor: "bg-pink-500/20 text-pink-400 border-pink-500/30"         },
      { label: "Queue Monitor", href: "/dashboard/schedule/queue",         icon: History                                                                                            },
    ],
  },
  {
    label: "Agency",
    items: [
      { label: "Agency HQ",     href: "/dashboard/agency",                 icon: Building2,    badge: "NEW", badgeColor: "bg-amber-500/20 text-amber-400 border-amber-500/30"      },
      { label: "Clients",       href: "/dashboard/agency/clients",         icon: Users                                                                                             },
      { label: "Approvals",     href: "/dashboard/agency/approvals",       icon: FileCheck                                                                                         },
      { label: "Invoices",      href: "/dashboard/agency/invoices",        icon: CreditCard                                                                                        },
      { label: "White Label",   href: "/dashboard/agency/white-label",     icon: Globe                                                                                             },
      { label: "Analytics",     href: "/dashboard/agency/analytics",       icon: BarChart3                                                                                         },
    ],
  },
  {
    label: "Finance",
    items: [
      { label: "Monetization",  href: "/dashboard/monetization",           icon: TrendingUp,   badge: "NEW", badgeColor: "bg-green-500/20 text-green-400 border-green-500/30"     },
      { label: "Cost Tracker",  href: "/dashboard/costs",                  icon: DollarSign                                                                                        },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Settings",      href: "/dashboard/settings",               icon: Settings,
        children: [
          { label: "API Keys",  href: "/dashboard/settings/api-keys",      icon: Key           },
        ],
      },
    ],
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

export function Sidebar() {
  const pathname    = usePathname();
  const { user }    = useUser();
  const { isCollapsed, toggle } = useSidebarStore();
  const unreadCount = useNotificationStore((s) => s.unreadCount);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <TooltipProvider delayDuration={0}>
      <aside className={cn(
        "flex flex-col h-screen bg-card border-r border-border transition-all duration-300 sticky top-0",
        isCollapsed ? "w-16" : "w-64"
      )}>
        {/* ── Logo ──────────────────────────────────────────────── */}
        <div className={cn(
          "flex items-center h-14 px-4 border-b border-border shrink-0",
          isCollapsed ? "justify-center" : "justify-between"
        )}>
          {!isCollapsed && (
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-nexus flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-lg">NexusAI</span>
            </Link>
          )}
          {isCollapsed && (
            <Link href="/dashboard">
              <div className="w-8 h-8 rounded-lg bg-gradient-nexus flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
            </Link>
          )}
          {!isCollapsed && (
            <Button
              variant="ghost" size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={toggle}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
          )}
        </div>

        {/* ── Nav ───────────────────────────────────────────────── */}
        <nav className="flex-1 overflow-y-auto scrollbar-thin py-3 px-2">
          {navSections.map((section, sIdx) => (
            <div key={section.label} className={cn(sIdx > 0 && "mt-4")}>
              {!isCollapsed && (
                <p className="px-3 mb-1.5 text-[10px] uppercase tracking-wider font-semibold text-muted-foreground/50">
                  {section.label}
                </p>
              )}
              {isCollapsed && sIdx > 0 && <Separator className="my-2 mx-2" />}

              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  const Icon   = item.icon;

                  return (
                    <div key={item.href}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Link
                            href={item.href}
                            className={cn(
                              "sidebar-item",
                              active ? "sidebar-item-active" : "sidebar-item-inactive",
                              isCollapsed && "justify-center px-0"
                            )}
                          >
                            <Icon className={cn("shrink-0", isCollapsed ? "w-5 h-5" : "w-4 h-4")} />
                            {!isCollapsed && (
                              <>
                                <span className="flex-1 text-[13px]">{item.label}</span>
                                {item.badge && (
                                  <Badge className={cn("text-[9px] px-1.5 py-0 h-4", item.badgeColor)}>
                                    {item.badge}
                                  </Badge>
                                )}
                              </>
                            )}
                          </Link>
                        </TooltipTrigger>
                        {isCollapsed && (
                          <TooltipContent side="right">{item.label}</TooltipContent>
                        )}
                      </Tooltip>

                      {/* Sub-items */}
                      {!isCollapsed && item.children && active && (
                        <div className="ml-4 mt-0.5 space-y-0.5 border-l border-border pl-3">
                          {item.children.map((child) => {
                            const ChildIcon   = child.icon;
                            const childActive = pathname === child.href;
                            return (
                              <Link
                                key={child.href}
                                href={child.href}
                                className={cn(
                                  "sidebar-item text-xs py-2",
                                  childActive ? "sidebar-item-active" : "sidebar-item-inactive"
                                )}
                              >
                                <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>{child.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* ── Footer ────────────────────────────────────────────── */}
        <div className={cn(
          "border-t border-border p-3 shrink-0",
          isCollapsed ? "flex justify-center" : "flex items-center gap-3"
        )}>
          <UserButton
            afterSignOutUrl="/"
            appearance={{ elements: { avatarBox: "w-8 h-8" } }}
          />
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {user?.fullName ?? user?.username ?? "User"}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {user?.primaryEmailAddress?.emailAddress}
              </p>
            </div>
          )}
        </div>

        {/* Collapse toggle when collapsed */}
        {isCollapsed && (
          <div className="p-2 border-t border-border shrink-0">
            <Button
              variant="ghost" size="icon"
              className="w-full h-8 text-muted-foreground hover:text-foreground"
              onClick={toggle}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </aside>
    </TooltipProvider>
  );
}
