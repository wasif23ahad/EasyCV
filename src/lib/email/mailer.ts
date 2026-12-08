/**
 * Pluggable transactional email helper for Better Auth verification & password
 * reset flows. Uses an optional self-hosted webhook (`EMAIL_WEBHOOK_URL`) in
 * production, or logs safely to stdout in local development.
 */

import { escapeHtml } from "@/lib/cv/render-text";
import { getServerEnv } from "@/lib/env";

export interface TransactionalEmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  transport: "webhook" | "console";
}

export async function sendTransactionalEmail(
  message: TransactionalEmailMessage,
  options?: {
    webhookUrl?: string;
    from?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<EmailDeliveryResult> {
  const env = getServerEnv();
  const webhookUrl = options?.webhookUrl ?? env.EMAIL_WEBHOOK_URL;
  const from = options?.from ?? env.EMAIL_FROM;
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;

  if (webhookUrl) {
    const response = await fetchImpl(webhookUrl, {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });
    if (!response.ok) {
      throw new Error(
        `Email webhook failed with HTTP ${response.status} for ${message.subject}`,
      );
    }
    return { delivered: true, transport: "webhook" };
  }

  // Local/dev fallback: print action link so developers can complete verification/reset locally
  if (process.env.NODE_ENV !== "production" || process.env.EASYCV_DEPLOYMENT_MODE === "development" || process.env.EASYCV_DEPLOYMENT_MODE === "test") {
    console.info(
      `[easycv-email] to=${message.to} subject="${message.subject}"\n${message.text}`,
    );
  } else {
    throw new Error("Email transport is unavailable. Please try again later.");
  }

  return { delivered: false, transport: "console" };
}

export async function sendVerificationEmailMessage(input: {
  to: string;
  url: string;
  userName?: string | null;
}): Promise<EmailDeliveryResult> {
  const greeting = input.userName ? `Hi ${input.userName},` : "Hi,";
  const text = [
    greeting,
    "",
    "Verify your EasyCV email address by opening this link:",
    input.url,
    "",
    "If you did not create an EasyCV account, you can ignore this message.",
  ].join("\n");

  const html = [
    `<p>${escapeHtml(greeting)}</p>`,
    `<p>Verify your EasyCV email address by clicking the link below:</p>`,
    `<p><a href="${escapeHtml(input.url)}">Verify email address</a></p>`,
    `<p>If you did not create an EasyCV account, you can ignore this message.</p>`,
  ].join("");

  return sendTransactionalEmail({
    to: input.to,
    subject: "Verify your EasyCV email address",
    text,
    html,
  });
}

export async function sendPasswordResetEmailMessage(input: {
  to: string;
  url: string;
  userName?: string | null;
}): Promise<EmailDeliveryResult> {
  const greeting = input.userName ? `Hi ${input.userName},` : "Hi,";
  const text = [
    greeting,
    "",
    "Reset your EasyCV password by opening this link:",
    input.url,
    "",
    "If you did not request a password reset, you can safely ignore this email.",
  ].join("\n");

  const html = [
    `<p>${escapeHtml(greeting)}</p>`,
    `<p>Reset your EasyCV password by clicking the link below:</p>`,
    `<p><a href="${escapeHtml(input.url)}">Reset password</a></p>`,
    `<p>If you did not request a password reset, you can safely ignore this email.</p>`,
  ].join("");

  return sendTransactionalEmail({
    to: input.to,
    subject: "Reset your EasyCV password",
    text,
    html,
  });
}
