/**
 * Agency sub-layout
 *
 * Wraps all /dashboard/agency/* pages.
 * • Shows an "Agency Mode" top-bar pill so users always know they're
 *   in the multi-tenant section.
 * • If the user has no agency yet, they land on the agency/page.tsx
 *   which handles the "create agency" flow gracefully.
 */

import Link   from "next/link";
import { Building2, Users, FileCheck, CreditCard, Globe, BarChart3, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const agencyNav = [
  { label: "Overview",    href: "/dashboard/agency",             icon: Building2 },
  { label: "Clients",     href: "/dashboard/agency/clients",     icon: Users     },
  { label: "Approvals",   href: "/dashboard/agency/approvals",   icon: FileCheck },
  { label: "Invoices",    href: "/dashboard/agency/invoices",    icon: CreditCard},
  { label: "White Label", href: "/dashboard/agency/white-label", icon: Globe     },
  { label: "Analytics",   href: "/dashboard/agency/analytics",   icon: BarChart3 },
];

export default function AgencyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col h-full">
      {/* Agency mode top bar */}
      <div className="flex items-center gap-3 px-6 py-2 border-b border-border bg-amber-500/5 shrink-0">
        <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-[10px]">
          <Building2 className="w-3 h-3 mr-1" />
          Agency Mode
        </Badge>
        <nav className="flex items-center gap-1 overflow-x-auto scrollbar-thin">
          {agencyNav.map((item, i) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors whitespace-nowrap shrink-0"
              >
                <Icon className="w-3 h-3" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Page content */}
      <div className="flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
