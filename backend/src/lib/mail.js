import nodemailer from 'nodemailer';
import { config } from '../config.js';

const transport = config.SMTP_HOST ? nodemailer.createTransport({
  host: config.SMTP_HOST,
  port: config.SMTP_PORT,
  secure: config.SMTP_PORT === 465,
  requireTLS: config.SMTP_PORT !== 465,
  auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } : undefined,
}) : null;
export const mailEnabled = Boolean(transport || config.RESEND_API_KEY);

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** heading/paragraphs/button are plain text and are escaped here, so names cannot inject markup. */
export function renderEmail({ heading, paragraphs, button }) {
  const body = paragraphs.map((p) => `<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 18px">${escapeHtml(p)}</p>`).join('');
  const cta = button ? `<p style="margin:30px 0"><a href="${escapeHtml(button.url)}" style="background:#7c3aed;color:#fff;padding:14px 36px;text-decoration:none;border-radius:8px;font-weight:600">${escapeHtml(button.label)}</a></p>
    <p style="color:#9ca3af;font-size:12px">Or open: ${escapeHtml(button.url)}</p>` : '';
  return `<!DOCTYPE html><html><body style="margin:0;padding:20px;background:#eef2ff;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden">
    <div style="background:linear-gradient(135deg,#7c3aed,#10b981);padding:32px 35px"><h1 style="color:#fff;margin:0;font-size:26px">MedVault</h1></div>
    <div style="padding:35px"><h2 style="color:#1e293b;margin:0 0 18px;font-size:21px">${escapeHtml(heading)}</h2>${body}${cta}</div>
    <div style="background:#1e1b4b;padding:20px 35px;color:#a5b4fc;font-size:12px">MedVault Healthcare Solutions</div>
  </div></body></html>`;
}

export async function sendMail(to, subject, content) {
  if (!mailEnabled) return;
  const message = { from: config.MAIL_FROM || config.SMTP_USER, to, subject, html: renderEmail(content) };
  if (!config.RESEND_API_KEY) return void await transport.sendMail(message);
  // Over HTTPS, because hosts such as Railway block SMTP on their smaller plans.
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${config.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw Object.assign(new Error('Resend rejected the message'), { code: `RESEND_${response.status}` });
}

/** For mail that accompanies an action which already succeeded. */
export function sendMailInBackground(to, subject, content) {
  sendMail(to, subject, content).catch((err) => console.error('Email failed:', err.code ?? err.name));
}
