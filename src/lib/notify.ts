import "server-only";
import { familyNotice, isEmail, mailQueue } from "./mail";
import { encryptContact, notificationContext } from "@/lib/contact-crypto";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import type { Role } from "./perms";

/** In-app notification shown to every staff member holding `role` (admins see all of them). */
export async function notifyStaff(role: Role, kind: string, message: string, link = ""): Promise<void> {
  const queue = kind === "testimony.new";
  await db.insert(notifications).values({ role, kind, message, link,
    mailStatus: mailQueue(queue) });
}

export async function notifyFamily(recipient: string, locale: string,
  stage: Parameters<typeof familyNotice>[1], code: string, note = "") {
  const address = recipient.trim();
  if (!address) return;
  const queue = isEmail(address);
  const notice = familyNotice(locale, stage, code, note);
  await db.insert(notifications).values({
    role: "", ...notice,
    recipient: encryptContact(address, notificationContext(notice.link, notice.kind)),
    mailStatus: mailQueue(queue),
  });
}
