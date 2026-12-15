"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMartyr } from "@/lib/data";
import { familyFetch } from "@/lib/family-api";

const review = z.object({
  requestId: z.uuid(),
  status: z.enum(["approved", "needs_information", "rejected", "revoked"]),
  memorialPublicId: z.string().trim().regex(/^[A-Za-z0-9-]{0,32}$/),
  note: z.string().trim().max(500),
});

export async function reviewFamily(data: FormData) {
  const actor = await requireUser("users.manage");
  const input = review.safeParse({
    requestId: data.get("requestId"), status: data.get("status"), memorialPublicId: data.get("memorialPublicId"),
    note: data.get("note"),
  });
  if (!input.success) redirect("/admin/family?status=invalid");
  if (input.data.status === "approved" && (!input.data.memorialPublicId || !await getMartyr(input.data.memorialPublicId))) {
    redirect("/admin/family?status=memorial");
  }
  const res = await familyFetch("/internal/reviews", { staff: true, body: {
    ...input.data, memorialPublicId: input.data.memorialPublicId || undefined, actor: String(actor.id),
  } });
  redirect("/admin/family?status=" + (res.ok ? "saved" : "error"));
}

type RecoveryState = { code?: string; error?: boolean };
export async function issueFamilyRecovery(requestId: string, _previous: RecoveryState, data: FormData): Promise<RecoveryState> {
  const actor = await requireUser("users.manage");
  if (!z.uuid().safeParse(requestId).success || data.get("identityChecked") !== "yes") return { error: true };
  const res = await familyFetch("/internal/recovery", {
    staff: true, body: { requestId, actor: String(actor.id), identityChecked: true },
  });
  if (!res.ok) return { error: true };
  const result = await res.json();
  return typeof result.data?.code === "string" ? { code: result.data.code } : { error: true };
}
