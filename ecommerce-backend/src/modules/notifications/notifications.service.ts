import { env } from "../../config/env";
import { EmailChannel } from "./channels/email.channel";
import { SmsChannel } from "./channels/sms.channel";

export interface VerificationOtpNotification {
  destination: string;
  otp: string;
  expiresInMinutes: number;
  recipientName?: string | null;
}

export class NotificationsService {
  constructor(
    private readonly emailChannel: EmailChannel = new EmailChannel(),
    private readonly smsChannel: SmsChannel = new SmsChannel(),
  ) {}

  isEmailConfigured(): boolean {
    return this.emailChannel.isConfigured();
  }

  isSmsConfigured(): boolean {
    return this.smsChannel.isConfigured();
  }

  async sendEmailVerificationOtp(
    input: VerificationOtpNotification,
  ): Promise<void> {
    const appName = env.APP_NAME;
    const greeting = input.recipientName
      ? `Hi ${input.recipientName},`
      : "Hello,";

    await this.emailChannel.sendEmail({
      to: input.destination,
      subject: `Your ${appName} email verification code`,
      text: [
        greeting,
        "",
        `Your verification code is: ${input.otp}`,
        "",
        `This code expires in ${input.expiresInMinutes} minute(s).`,
        "If you did not request this code, you can safely ignore this email.",
      ].join("\n"),
      html: [
        `<div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.6; max-width: 520px; margin: 0 auto;">`,
        `<h2 style="margin-bottom: 12px;">Verify your email address</h2>`,
        `<p>${escapeHtml(greeting)}</p>`,
        `<p>Use the verification code below to confirm your email address for <strong>${escapeHtml(appName)}</strong>:</p>`,
        `<div style="margin: 20px 0; padding: 14px 20px; background: #f1f5f9; border-radius: 10px; font-size: 28px; font-weight: 700; letter-spacing: 6px; text-align: center;">${escapeHtml(input.otp)}</div>`,
        `<p style="color: #475569; font-size: 14px;">This code expires in ${input.expiresInMinutes} minute(s). Do not share it with anyone.</p>`,
        `<p style="color: #64748b; font-size: 13px;">If you did not request this code, you can safely ignore this email.</p>`,
        `</div>`,
      ].join(""),
    });
  }

  async sendPhoneVerificationOtp(
    input: VerificationOtpNotification,
  ): Promise<void> {
    const appName = env.APP_NAME;
    await this.smsChannel.sendSms({
      to: input.destination,
      body: `Your ${appName} verification code is ${input.otp}. It expires in ${input.expiresInMinutes} minute(s). Do not share this code.`,
    });
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
