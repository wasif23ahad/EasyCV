import { afterEach, describe, expect, it, vi } from "vitest";
import * as serverEnv from "@/lib/env";
import {
  sendPasswordResetEmailMessage,
  sendTransactionalEmail,
  sendVerificationEmailMessage,
} from "./mailer";

describe("transactional email helper", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("never claims delivery when production mail is unavailable", async () => {
    const local = serverEnv.getServerEnv();
    vi.spyOn(serverEnv, "getServerEnv").mockReturnValue({ ...local, EMAIL_WEBHOOK_URL: undefined });
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EASYCV_DEPLOYMENT_MODE", "production");
    await expect(sendTransactionalEmail({ to: "audit@example.invalid", subject: "test", text: "test", html: "test" })).rejects.toThrow("Email transport is unavailable");
  });
  it("posts JSON payload when EMAIL_WEBHOOK_URL is provided", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const result = await sendTransactionalEmail(
      {
        to: "user@example.com",
        subject: "Verify email",
        text: "Click https://easycv.example.com/verify",
        html: "<p>Click</p>",
      },
      {
        webhookUrl: "https://mailer.example.com/send",
        from: "EasyCV <no-reply@easycv.example.com>",
        fetchImpl: fetchMock,
      },
    );

    expect(result).toEqual({ delivered: true, transport: "webhook" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      to: string;
      from: string;
      subject: string;
    };
    expect(body.to).toBe("user@example.com");
    expect(body.from).toContain("easycv.example.com");
  });

  it("falls back to console transport when no webhook is configured", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => undefined);

    const verifyRes = await sendVerificationEmailMessage({
      to: "ada@example.com",
      url: "http://localhost:3000/verify-email?token=abc",
      userName: "Ada",
    });
    expect(verifyRes.transport).toBe("console");

    const resetRes = await sendPasswordResetEmailMessage({
      to: "ada@example.com",
      url: "http://localhost:3000/reset-password?token=xyz",
      userName: "Ada",
    });
    expect(resetRes.transport).toBe("console");
    expect(infoSpy).toHaveBeenCalledTimes(2);
  });
});
