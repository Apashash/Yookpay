import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { NotificationIcon as Bell } from "@/components/product-icons";
import { useAuth } from "@/lib/auth";

interface NotificationsResponse {
  unreadCount: number;
}

export function NotificationBell({ href }: { href: string }) {
  const { user } = useAuth();
  const { data } = useQuery<NotificationsResponse>({
    queryKey: ["notifications", user?.id],
    queryFn: () => customFetch<NotificationsResponse>("/api/notifications"),
    enabled: !!user,
    refetchInterval: 30_000,
    staleTime: 20_000,
  });

  const unreadCount = data?.unreadCount ?? 0;

  return (
    <Link
      href={href}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} non lues` : "Notifications"}
      data-testid="link-notifications"
    >
      <Bell className={`h-[19px] w-[19px] ${unreadCount > 0 ? "text-primary-ink" : ""}`} />
      {unreadCount > 0 && (
        <span
          className="absolute right-1 top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white"
          aria-hidden="true"
          data-testid="badge-unread-notifications"
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </Link>
  );
}
