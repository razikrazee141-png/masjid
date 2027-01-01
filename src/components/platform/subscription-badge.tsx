import { Badge } from "@/components/ui/badge";
import { daysLeft, subscriptionState } from "@/lib/subscription";

export function SubscriptionBadge({
  subscription,
}: {
  subscription: { end: string; trial: boolean } | null;
}) {
  const state = subscriptionState(subscription);
  if (!subscription || state === "none") return <Badge>No plan</Badge>;
  if (state === "ended") return <Badge variant="danger">Ended</Badge>;
  if (state === "ending") {
    const left = daysLeft(subscription.end);
    return (
      <Badge variant="warning">
        {left === 0 ? "Ends today" : `${left} ${left === 1 ? "day" : "days"} left`}
      </Badge>
    );
  }
  return <Badge variant={state === "trial" ? "gold" : "success"}>{state === "trial" ? "Free trial" : "Paid"}</Badge>;
}

const STATUS = {
  active: { label: "Active", variant: "success" },
  pending: { label: "Waiting for approval", variant: "warning" },
  suspended: { label: "Suspended", variant: "danger" },
  archived: { label: "Declined", variant: "neutral" },
} as const;

export function MasjidStatusBadge({ status }: { status: keyof typeof STATUS }) {
  return <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>;
}
