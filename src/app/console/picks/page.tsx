"use client";

import { useAuthStore, selectUser } from "@/stores/auth-store";
import { useRouter } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import { useEffect } from "react";
import { DailyPicksManager } from "@/components/console/picks/daily-picks-manager";

export default function PicksPage() {
  const user = useAuthStore(selectUser);
  const router = useRouter();

  useEffect(() => {
    if (user && !hasPermission(user.role, "edit_settings")) {
      router.push("/console");
    }
  }, [user, router]);

  if (!user || !hasPermission(user.role, "edit_settings")) {
    return null;
  }

  return (
    <div className="container mx-auto md:p-2 p-4">
      <DailyPicksManager />
    </div>
  );
}
