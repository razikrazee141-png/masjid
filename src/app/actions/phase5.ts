"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { authorize } from "@/lib/auth/guard";
import { insertRow, updateRow } from "@/lib/data/db";
import { listMaintenance } from "@/lib/data/services";
import { getPhase5State, type ApprovalStatus } from "@/lib/demo/phase5-store";
import { isSupabaseConfigured, normalizePhoneE164 } from "@/lib/utils";
import {
  approvalStatusSchema,
  jobSeekerSchema,
  maintenanceSchema,
  marriageSchema,
  propertySchema,
  scholarshipSchema,
  welfareSchema,
} from "@/lib/validation/phase5";
import type { ActionResult } from "./onboarding";

type State = ReturnType<typeof getPhase5State>;

/** Each service: its table, sample list, page and the permission that opens it. */
const SERVICES = {
  scholarships: {
    table: "scholarship_applications",
    path: "/dashboard/education",
    permission: "education.manage",
  },
  welfare: {
    table: "welfare_applications",
    path: "/dashboard/welfare",
    permission: "welfare.view_sensitive",
  },
  marriages: {
    table: "marriage_applications",
    path: "/dashboard/marriage",
    permission: "committee.manage",
  },
  jobSeekers: {
    table: "employment_records",
    path: "/dashboard/youth",
    permission: "households.manage",
  },
  properties: {
    table: "properties",
    path: "/dashboard/properties",
    permission: "committee.manage",
  },
  maintenance: {
    table: "maintenance_requests",
    path: "/dashboard/properties",
    permission: "committee.manage",
  },
} as const satisfies Record<keyof State, { table: string; path: string; permission: string }>;

async function add(
  service: keyof State,
  schema: z.ZodType<Record<string, unknown>>,
  input: unknown,
  extra: Record<string, unknown>
): Promise<ActionResult> {
  const { table, path, permission } = SERVICES[service];
  const auth = await authorize(permission);
  if (!auth.ok) return auth;

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the details." };
  }

  const row: Record<string, unknown> = { masjid_id: auth.ctx.masjidId, ...parsed.data, ...extra };
  for (const key of ["phone", "contact_phone"]) {
    if (typeof row[key] === "string") row[key] = normalizePhoneE164(row[key]);
  }

  if (isSupabaseConfigured()) {
    const saved = await insertRow(table, row);
    if (!saved.ok) return saved;
  } else {
    (getPhase5State()[service] as unknown[]).unshift({ id: `${service}-${Date.now()}`, ...row });
  }
  revalidatePath(path);
  return { ok: true };
}

async function setStatus(
  service: "scholarships" | "welfare" | "marriages",
  id: string,
  status: ApprovalStatus
): Promise<ActionResult> {
  const { table, path, permission } = SERVICES[service];
  const auth = await authorize(permission);
  if (!auth.ok) return auth;

  const parsed = approvalStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Unknown status." };

  if (isSupabaseConfigured()) {
    const saved = await updateRow(table, auth.ctx.masjidId, id, { status: parsed.data });
    if (!saved.ok) return saved;
  } else {
    const item = getPhase5State()[service].find(
      (row) => row.id === id && row.masjid_id === auth.ctx.masjidId
    );
    if (!item) return { ok: false, error: "Record not found." };
    item.status = parsed.data;
  }
  revalidatePath(path);
  return { ok: true };
}

export async function addScholarshipAction(
  input: z.infer<typeof scholarshipSchema>
): Promise<ActionResult> {
  return add("scholarships", scholarshipSchema, input, { status: "pending" });
}

export async function addWelfareAction(
  input: z.infer<typeof welfareSchema>
): Promise<ActionResult> {
  return add("welfare", welfareSchema, input, { status: "pending" });
}

export async function addMarriageAction(
  input: z.infer<typeof marriageSchema>
): Promise<ActionResult> {
  return add("marriages", marriageSchema, input, { status: "pending" });
}

export async function addJobSeekerAction(
  input: z.infer<typeof jobSeekerSchema>
): Promise<ActionResult> {
  return add("jobSeekers", jobSeekerSchema, input, { employment_status: "seeking" });
}

export async function addPropertyAction(
  input: z.infer<typeof propertySchema>
): Promise<ActionResult> {
  return add("properties", propertySchema, input, {});
}

export async function addMaintenanceAction(
  input: z.infer<typeof maintenanceSchema>
): Promise<ActionResult> {
  return add("maintenance", maintenanceSchema, input, { status: "open" });
}

export async function setScholarshipStatusAction(
  id: string,
  status: ApprovalStatus
): Promise<ActionResult> {
  return setStatus("scholarships", id, status);
}

export async function setWelfareStatusAction(
  id: string,
  status: ApprovalStatus
): Promise<ActionResult> {
  return setStatus("welfare", id, status);
}

export async function setMarriageStatusAction(
  id: string,
  status: ApprovalStatus
): Promise<ActionResult> {
  return setStatus("marriages", id, status);
}

const NEXT_STATUS = { open: "in_progress", in_progress: "resolved", resolved: "open" } as const;

export async function cycleMaintenanceStatusAction(id: string): Promise<ActionResult> {
  const auth = await authorize("committee.manage");
  if (!auth.ok) return auth;
  const item = (await listMaintenance(auth.ctx.masjidId)).find((m) => m.id === id);
  if (!item) return { ok: false, error: "Record not found." };
  const status = NEXT_STATUS[item.status];

  if (isSupabaseConfigured()) {
    const saved = await updateRow("maintenance_requests", auth.ctx.masjidId, id, { status });
    if (!saved.ok) return saved;
  } else {
    item.status = status;
  }
  revalidatePath("/dashboard/properties");
  return { ok: true };
}
