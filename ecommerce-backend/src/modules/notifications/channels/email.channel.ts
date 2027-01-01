import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import { VERIFICATION_ERROR_MESSAGES } from "../../../common/constants";
import { serviceUnavailable } from "../../../common/errors/http-errors";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailProvider {
  isConfigured(): boolean;
  send(message: EmailMessage): Promise<void>;
}

export class SmtpEmailProvider implements EmailProvider {
  private transporter: Transporter | null = null;

  isConfigured(): boolean {
    return Boolean(env.SMTP_HOST && env.SMTP_FROM);
  }

  private getTransporter(): Transporter {
    if (!this.isConfigured()) {
      throw serviceUnavailable(
        VERIFICATION_ERROR_MESSAGES.EMAIL_PROVIDER_NOT_CONFIGURED,
      );
    }

    if (!this.transporter) {
      const port = env.SMTP_PORT ?? 587;
      const secure = env.SMTP_SECURE ?? port === 465;

      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port,
        secure,
        ...(env.SMTP_USER && env.SMTP_PASS
          ? {
              auth: {
                user: env.SMTP_USER,
                pass: env.SMTP_PASS,
              },
            }
          : {}),
      });
    }

    return this.transporter;
  }

  async send(message: EmailMessage): Promise<void> {
    if (!this.isConfigured() || !env.SMTP_FROM) {
      logger.warn(
        { event: "notifications.email.unconfigured" },
        "Email delivery attempted without SMTP configuration",
      );
      throw serviceUnavailable(
        VERIFICATION_ERROR_MESSAGES.EMAIL_PROVIDER_NOT_CONFIGURED,
      );
    }

    try {
      const transporter = this.getTransporter();
      await transporter.sendMail({
        from: env.SMTP_FROM,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      logger.info(
        { event: "notifications.email.sent" },
        "Email sent successfully",
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message ===
          VERIFICATION_ERROR_MESSAGES.EMAIL_PROVIDER_NOT_CONFIGURED
      ) {
        throw error;
      }
      logger.error(
        { event: "notifications.email.failed", err: error },
        "Email delivery failed",
      );
      throw serviceUnavailable(
        VERIFICATION_ERROR_MESSAGES.EMAIL_DELIVERY_FAILED,
      );
    }
  }
}

export class EmailChannel {
  constructor(private readonly provider: EmailProvider = new SmtpEmailProvider()) {}

  isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  async sendEmail(message: EmailMessage): Promise<void> {
    await this.provider.send(message);
  }
}
