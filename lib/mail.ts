import "server-only";
import nodemailer from "nodemailer";

export const isMailConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export async function sendMail({ to, subject, text, html }: { to: string; subject: string; text: string; html: string }) {
  const port = Number(process.env.SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text, html });
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function passwordResetEmail({ storeName, name, link }: { storeName: string; name: string; link: string }) {
  const text = `Hi ${name},\n\nWe received a request to reset your ${storeName} password. Open this link within 1 hour to choose a new one:\n${link}\n\nIf you didn't ask for this, you can ignore this email.\n\n${storeName}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#222">
<h2 style="color:#d6457a;margin:0 0 16px">${escapeHtml(storeName)}</h2>
<p>Hi ${escapeHtml(name)},</p>
<p>We received a request to reset your password. This link works for 1 hour.</p>
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#d6457a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Reset password</a></p>
<p style="font-size:13px;color:#666">If you didn't ask for this, ignore this email. Your password stays the same.</p>
</div>`;
  return { subject: `Reset your ${storeName} password`, text, html };
}

export function notificationEmail({ storeName, name, title, body, link }: { storeName: string; name: string; title: string; body: string; link: string }) {
  const text = `Hi ${name},\n\n${title}\n${body}\n\n${link}\n\n${storeName}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#222">
<h2 style="color:#d6457a;margin:0 0 16px">${escapeHtml(storeName)}</h2>
<p>Hi ${escapeHtml(name)},</p>
<p style="font-size:17px;font-weight:bold;margin:16px 0 4px">${escapeHtml(title)}</p>
<p>${escapeHtml(body)}</p>
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#d6457a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">View details</a></p>
</div>`;
  return { subject: `${title} · ${storeName}`, text, html };
}

/** Fire-and-forget email; never blocks or fails the action that triggered it. */
export async function trySendMail(message: { to: string; subject: string; text: string; html: string }) {
  if (!isMailConfigured() || !message.to) return;
  try {
    await sendMail(message);
  } catch (e) {
    console.error("Email failed", e);
  }
}
