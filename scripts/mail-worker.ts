import nodemailer from "nodemailer";
import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";
import { setTimeout as sleep } from "node:timers/promises";
import { db, pool } from "../src/db";
import { notifications as outbox } from "../src/db/schema";
import { isEmail, mailContent, securitySubjects } from "../src/lib/mail";

import { contactKey, decryptContact, notificationContext } from "../src/lib/contact-crypto";

import { verifiedGmail } from "./gmail";

const gmail = process.argv.includes("--gmail");
const securityOnly = process.argv.includes("--security-only");
const queue = (securityOnly ? "security_" : "") + (gmail ? "gmail_queued" : "queued");
function localTransport() {
  return {
    admin: "admin@athar.test", from: { name: "Athar", address: "notifications@athar.test" },
    smtp: nodemailer.createTransport({
      host: "127.0.0.1", port: 1025, secure: false, ignoreTLS: true,
      connectionTimeout: 4000, greetingTimeout: 4000, socketTimeout: 10000,
      disableFileAccess: true, disableUrlAccess: true,
    }),
  };
}

async function deliver({ smtp, admin, from }: ReturnType<typeof localTransport>) {
  return db.transaction(async tx => {
    const [row] = await tx.select().from(outbox)
      .where(and(eq(outbox.mailStatus, queue), lte(outbox.mailDue, sql`now()`),
        securityOnly ? and(eq(outbox.role, "admin"), inArray(outbox.kind, Object.keys(securitySubjects))) : undefined))
      .orderBy(asc(outbox.mailDue), asc(outbox.id)).limit(1).for("update", { skipLocked: true });
    if (!row) return false;
    const attempts = row.mailAttempts + 1;
    let status: string = gmail ? "accepted" : "captured";
    try {
      const to = (row.kind === "testimony.new" || row.kind.startsWith("security.")) ? admin :
        decryptContact(row.recipient, notificationContext(row.link, row.kind));
      if (!isEmail(to)) throw Error("Invalid address");
      await smtp.sendMail({
        from, to,
        ...(gmail ? {} : { messageId: "<athar-" + row.id + "@athar.test>" }),
        ...mailContent(row, process.env.SITE_URL || "http://localhost:3000", gmail),
      });
    } catch {
      status = attempts >= 4 ? "failed" : queue;
      console.warn("Mail delivery", row.id, status, attempts);
    }
    await tx.update(outbox).set({
      mailStatus: status, mailAttempts: attempts,
      mailDue: new Date(Date.now() + 10000 * 3 ** (attempts - 1)),
    }).where(eq(outbox.id, row.id));
    return true;
  });
}

async function run() {
  const transport = gmail ? await verifiedGmail() : localTransport();
  if (process.argv.includes("--verify")) {
    transport.smtp.close();
    console.log("SMTP authentication verified. No message sent.");
    return;
  }
  if (!securityOnly) contactKey();
  else console.log("Admin security alerts only:", gmail ? "Gmail" : "Mailpit");
  if (process.argv.includes("--once")) {
    await deliver(transport);
    return;
  }
  for (;;) {
    try {
      if (await deliver(transport)) continue;
    } catch {
      console.warn("Mail queue unavailable");
    }
    await sleep(2000);
  }
}
void run().catch(error => {
  console.error("Mail worker stopped:", error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
