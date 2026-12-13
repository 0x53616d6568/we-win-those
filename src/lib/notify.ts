import "server-only";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import type { Role } from "./perms";

/** In-app notification shown to every staff member holding `role` (admins see all of them). */
export async function notifyStaff(role: Role, kind: string, message: string, link = ""): Promise<void> {
  await db.insert(notifications).values({ role, kind, message, link });
}

/**
 * Message to a family (testimony received / published / rejected).
 * It is always written to the outbox table, which the back office displays, so no notification is lost.
 * Delivery by e-mail or SMS is a deployment choice: plug the provider retained by the foundation in here.
 */
export async function notifyFamily(recipient: string, kind: string, message: string, link = ""): Promise<void> {
  if (!recipient.trim()) return;
  await db.insert(notifications).values({ role: "", recipient: recipient.trim().slice(0, 200), kind, message, link });
  if (process.env.NODE_ENV !== "production") console.log(`[outbox] ${kind} → ${recipient}: ${message}`);
}
