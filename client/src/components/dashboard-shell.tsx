"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  LogOut,
  MessagesSquare,
  NotebookPen,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { GujaratiAssistant } from "@/components/gujarati-assistant";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, getInitials } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  match: (pathname: string) => boolean;
};

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, match: (p) => p === "/dashboard" },
  { href: "/dashboard/scan", label: "Face scan", icon: ScanFace, match: (p) => p.startsWith("/dashboard/scan") },
  { href: "/dashboard/routine", label: "Routine checker", icon: ShieldAlert, match: (p) => p.startsWith("/dashboard/routine") },
  { href: "/dashboard/products", label: "Products", icon: IndianRupee, match: (p) => p.startsWith("/dashboard/products") },
  { href: "/dashboard/diary", label: "Acne diary", icon: NotebookPen, match: (p) => p.startsWith("/dashboard/diary") },
  { href: "/dashboard/community", label: "Community Q&A", icon: MessagesSquare, match: (p) => p.startsWith("/dashboard/community") },
  { href: "/dashboard/moles", label: "Mole tracker", icon: Stethoscope, match: (p) => p.startsWith("/dashboard/moles") },
  { href: "/dashboard/admin", label: "Admin analytics", icon: ShieldCheck, adminOnly: true, match: (p) => p.startsWith("/dashboard/admin") },
];

function pageTitle(pathname: string) {
  if (/^\/dashboard\/scan\/[^/]+$/.test(pathname)) return "Scan report";
  if (/^\/dashboard\/community\/[^/]+$/.test(pathname)) return "Question";
  const item = NAV.find((n) => n.match(pathname));
  return item?.label ?? "Dashboard";
}

function UserAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-pine-soft text-[12px] font-bold uppercase tracking-wide text-primary",
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { user } = useAuth();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.filter((item) => !item.adminOnly || user?.role === "admin").map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[13.5px] font-semibold transition-all",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-ink/65 hover:bg-white hover:text-ink"
            )}
          >
            <item.icon className={cn("size-[18px] shrink-0", active ? "text-honey" : "text-ink/45 group-hover:text-primary")} />
            {item.label}
            {item.adminOnly && (
              <span
                className={cn(
                  "ml-auto rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider",
                  active ? "bg-white/15 text-white" : "bg-honey-soft text-[#8a6216]"
                )}
              >
                Admin
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarInner({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="flex h-full flex-col bg-[#fbf8f3]">
      <div className="px-5 pb-5 pt-6">
        <Logo />
      </div>
      <div className="scroll-slim flex-1 overflow-y-auto px-4 pb-4">
        <p className="mb-2 px-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/80">Workspace</p>
        <NavLinks pathname={pathname} onNavigate={onNavigate} />

        <div className="mt-6 rounded-3xl border border-border/80 bg-white p-4">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="size-3.5 text-accent" /> Skin tip
          </div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-ink/70">
            Re-scan every 2–3 weeks in the same light. Skin needs 28 days to turn over, so give a routine that long before judging it.
          </p>
        </div>
      </div>

      <div className="border-t border-border/70 p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-xs">
          <UserAvatar name={user.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-ink">{user.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-[#fbe5e2] hover:text-destructive"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (loading || !user) {
    return (
      <div className="bg-hero-glow grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-white/80 px-8 py-7 shadow-soft backdrop-blur">
          <Loader2 className="size-6 animate-spin text-primary" />
          <p className="text-sm font-medium text-ink/70">Loading your skin workspace…</p>
        </div>
      </div>
    );
  }

  const title = pageTitle(pathname);
  const isAdmin = user.role === "admin";

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-border/80 lg:block">
        <SidebarInner pathname={pathname} />
      </aside>

      {/* Mobile drawer */}
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent
          showCloseButton={false}
          className="left-0 top-0 bottom-0 h-full w-[286px] max-w-[86vw] translate-x-0 translate-y-0 gap-0 rounded-none rounded-r-3xl border-r border-l-0 p-0"
        >
          <DialogTitle className="sr-only">Navigation menu</DialogTitle>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="absolute right-3 top-5 z-10 grid size-9 cursor-pointer place-items-center rounded-full bg-white text-ink shadow-xs"
          >
            <X className="size-4" />
          </button>
          <SidebarInner pathname={pathname} onNavigate={() => setMobileOpen(false)} />
        </DialogContent>
      </Dialog>

      <div className="lg:pl-[264px]">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/70 bg-cream/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-white/80 text-ink lg:hidden"
          >
            <span className="flex flex-col gap-[5px]">
              <span className="block h-[1.8px] w-4 rounded-full bg-current" />
              <span className="block h-[1.8px] w-4 rounded-full bg-current" />
              <span className="block h-[1.8px] w-3 rounded-full bg-current" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="hidden text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground/80 sm:block">
              DermaSense workspace
            </p>
            <h1 className="truncate font-display text-[19px] font-semibold leading-tight text-ink sm:text-[21px]">{title}</h1>
          </div>

          {pathname !== "/dashboard/scan" && (
            <Button asChild size="sm" className="hidden h-10 px-5 sm:inline-flex">
              <Link href="/dashboard/scan">
                <ScanFace className="size-4" /> New scan
              </Link>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex cursor-pointer items-center gap-2 rounded-full border border-border bg-white/80 py-1 pl-1 pr-2.5 outline-none transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-primary/25"
                aria-label="Account menu"
              >
                <UserAvatar name={user.name} className="size-8" />
                <span className="hidden max-w-[110px] truncate text-[13px] font-semibold text-ink md:block">
                  {user.name.split(" ")[0]}
                </span>
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel>
                <span className="block truncate text-[13px] font-semibold text-ink">{user.name}</span>
                <span className="block truncate text-[11px] font-normal text-muted-foreground">{user.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="px-3 py-2 text-[11.5px] text-muted-foreground">
                <span className="capitalize text-ink/80">{user.skinType ?? "Skin type not set"}</span> skin
                {user.city ? ` · ${user.city}` : ""}
              </div>
              <DropdownMenuSeparator />
              {isAdmin && (
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/admin">
                    <ShieldCheck className="size-4" /> Admin analytics
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <Link href="/dashboard/diary">
                  <NotebookPen className="size-4" /> Today&apos;s diary
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => logout()}>
                <LogOut className="size-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="mx-auto w-full max-w-[1320px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pt-8">{children}</main>
      </div>

      <GujaratiAssistant />
    </div>
  );
}
