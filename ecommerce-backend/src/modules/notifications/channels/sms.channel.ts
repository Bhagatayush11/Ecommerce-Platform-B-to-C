import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import { VERIFICATION_ERROR_MESSAGES } from "../../../common/constants";
import { serviceUnavailable } from "../../../common/errors/http-errors";

export interface SmsMessage {
  to: string;
  body: string;
}

export interface SmsProvider {
  readonly name: string;
  isConfigured(): boolean;
  send(message: SmsMessage): Promise<void>;
}

export class TwilioSmsProvider implements SmsProvider {
  readonly name = "twilio";

  isConfigured(): boolean {
    return Boolean(
      env.TWILIO_ACCOUNT_SID &&
        env.TWILIO_AUTH_TOKEN &&
        env.TWILIO_FROM_NUMBER,
    );
  }

  async send(message: SmsMessage): Promise<void> {
    if (
      !this.isConfigured() ||
      !env.TWILIO_ACCOUNT_SID ||
      !env.TWILIO_AUTH_TOKEN ||
      !env.TWILIO_FROM_NUMBER
    ) {
      logger.warn(
        { event: "notifications.sms.unconfigured", provider: this.name },
        "SMS delivery attempted without provider configuration",
      );
      throw serviceUnavailable(
        VERIFICATION_ERROR_MESSAGES.SMS_PROVIDER_NOT_CONFIGURED,
      );
    }

    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
      env.TWILIO_ACCOUNT_SID,
    )}/Messages.json`;

    const authHeader = Buffer.from(
      `${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`,
    ).toString("base64");

    const formBody = new URLSearchParams({
      To: message.to,
      From: env.TWILIO_FROM_NUMBER,
      Body: message.body,
    });

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formBody.toString(),
      });

      if (!response.ok) {
        logger.error(
          {
            event: "notifications.sms.failed",
            provider: this.name,
            statusCode: response.status,
          },
          "SMS provider rejected delivery request",
        );
        throw serviceUnavailable(
          VERIFICATION_ERROR_MESSAGES.SMS_DELIVERY_FAILED,
        );
      }

      logger.info(
        { event: "notifications.sms.sent", provider: this.name },
        "SMS sent successfully",
      );
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message === VERIFICATION_ERROR_MESSAGES.SMS_DELIVERY_FAILED ||
          error.message ===
            VERIFICATION_ERROR_MESSAGES.SMS_PROVIDER_NOT_CONFIGURED)
      ) {
        throw error;
      }
      logger.error(
        {
          event: "notifications.sms.failed",
          provider: this.name,
          err: error,
        },
        "SMS delivery failed",
      );
      throw serviceUnavailable(
        VERIFICATION_ERROR_MESSAGES.SMS_DELIVERY_FAILED,
      );
    }
  }
}

export function createSmsProvider(): SmsProvider {
  return new TwilioSmsProvider();
}

export class SmsChannel {
  constructor(private readonly provider: SmsProvider = createSmsProvider()) {}

  isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  async sendSms(message: SmsMessage): Promise<void> {
    await this.provider.send(message);
  }
}
