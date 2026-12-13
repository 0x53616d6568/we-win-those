import type { ClientBase } from "pg";
import { contactKey, decryptContact, encryptContact, notificationContext, prefix, testimonyContext } from "../src/lib/contact-crypto";

export async function migrateContacts(client: ClientBase) {
  contactKey();
  await client.query("BEGIN");
  try {
    await client.query("LOCK TABLE testimonies, notifications IN SHARE ROW EXCLUSIVE MODE");
    let changed = 0;
    for (const [table, column, fields] of [
      ["testimonies", "contact", "tracking_code"],
      ["notifications", "recipient", "link, kind"],
    ] as const) {
      let last = 0;
      for (;;) {
        const { rows } = await client.query(
          `SELECT id, ${column} AS value, ${fields} FROM ${table}
           WHERE id > $1 AND ${column} <> '' ORDER BY id LIMIT 500`, [last]);
        if (!rows.length) break;
        for (const row of rows) {
          last = row.id;
          const context = table === "testimonies" ? testimonyContext(row.tracking_code)
            : notificationContext(row.link, row.kind);
          if (row.value.startsWith(prefix)) {
            decryptContact(row.value, context);
            continue;
          }
          const sealed = encryptContact(row.value, context);
          if (decryptContact(sealed, context) !== row.value) throw Error("Contact verification failed");
          await client.query(`UPDATE ${table} SET ${column} = $1 WHERE id = $2`, [sealed, row.id]);
          changed++;
        }
      }
      await client.query(`ALTER TABLE ${table} VALIDATE CONSTRAINT ${table}_encrypted`);
    }
    await client.query("COMMIT");
    return changed;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
