import nodemailer from "nodemailer";
import { isEmail } from "../src/lib/mail";

export function gmailSettings(env: Record<string, string | undefined>) {
  const user = env.SMTP_USER?.trim() ?? "";
  const pass = env.SMTP_PASSWORD?.replace(/\s/g, "") ?? "";
  const admin = env.ADMIN_ALERT_EMAIL?.trim() ?? "";
  if (env.SMTP_HOST !== "smtp.gmail.com" || env.SMTP_PORT !== "587") throw Error("Invalid Gmail endpoint");
  if (!isEmail(user) || !user.toLowerCase().endsWith("@gmail.com")) throw Error("Check SMTP_USER");
  if (!/^[a-zA-Z0-9]{16}$/.test(pass)) throw Error("Check Google App Password format");
  if (!isEmail(admin)) throw Error("Check ADMIN_ALERT_EMAIL");
  return {
    admin,
    from: { name: env.SMTP_FROM_NAME || "Athar", address: user },
    options: {
      host: "smtp.gmail.com", port: 587, secure: false, requireTLS: true,
      tls: { minVersion: "TLSv1.2" as const, rejectUnauthorized: true },
      auth: { user, pass }, connectionTimeout: 12000, greetingTimeout: 12000, socketTimeout: 20000,
      disableFileAccess: true, disableUrlAccess: true,
    },
  };
}

export async function verifiedGmail() {
  const settings = gmailSettings(process.env);
  const smtp = nodemailer.createTransport(settings.options);
  try {
    await smtp.verify();
  } catch (error) {
    const code = (error as { code?: string }).code;
    throw Error(code === "EAUTH" ? "Gmail authentication rejected" : "Gmail connection or TLS verification failed");
  }
  return { smtp, admin: settings.admin, from: settings.from };
}
