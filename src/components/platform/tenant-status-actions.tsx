"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { updateMasjidStatusAction } from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import type { MasjidStatus } from "@/types/database";

interface TenantStatusActionsProps {
  masjidId: string;
  currentStatus: MasjidStatus;
}

export function TenantStatusActions({
  masjidId,
  currentStatus,
}: TenantStatusActionsProps) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function changeStatus(next: MasjidStatus) {
    if (
      next === "suspended" &&
      !window.confirm(
        "Suspend this masjid? Its admin, committee and families lose access until you approve it again. No records are deleted."
      )
    ) {
      return;
    }
    if (
      next === "archived" &&
      !window.confirm("Decline this registration? You can still approve it later. They can also send a new one.")
    ) {
      return;
    }
    setLoading(true);
    const result = await updateMasjidStatusAction(masjidId, next);
    setLoading(false);
    setError(result.ok ? null : result.error ?? "Could not change the status.");
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      {error && (
        <span role="alert" className="text-xs text-red-700">
          {error}
        </span>
      )}
      {currentStatus !== "active" && (
        <Button
          size="sm"
          variant="default"
          disabled={loading}
          onClick={() => changeStatus("active")}
        >
          {currentStatus === "suspended" ? "Restore access" : "Approve"}
        </Button>
      )}
      {currentStatus === "pending" && (
        <Button size="sm" variant="outline" disabled={loading} onClick={() => changeStatus("archived")}>
          Decline
        </Button>
      )}
      {currentStatus === "active" && (
        <Button
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={() => changeStatus("suspended")}
        >
          Suspend
        </Button>
      )}
    </div>
  );
}
