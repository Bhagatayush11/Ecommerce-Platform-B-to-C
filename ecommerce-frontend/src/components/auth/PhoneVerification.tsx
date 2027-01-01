import { Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { TextInput } from "../common/TextInput";
import {
  useResendPhoneVerification,
  useSendPhoneVerification,
  useVerifyPhone,
} from "../../hooks/useVerification";
import {
  otpSchema,
  phoneVerificationSchema,
} from "../../schemas/auth.schema";
import { toApiError } from "../../utils/api-error";
import { OtpInput } from "./OtpInput";
import {
  VerificationStatusBadge,
  type VerificationUiStatus,
} from "./VerificationStatusBadge";

interface PhoneVerificationProps {
  phone: string | null;
  isVerified: boolean;
  verifiedAt?: string | null;
  onVerified?: (message: string) => void;
}

export function PhoneVerification({
  phone,
  isVerified,
  verifiedAt,
  onVerified,
}: PhoneVerificationProps) {
  const sendMutation = useSendPhoneVerification();
  const resendMutation = useResendPhoneVerification();
  const verifyMutation = useVerifyPhone();

  const [phoneInput, setPhoneInput] = useState(phone ?? "");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [maskedDestination, setMaskedDestination] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [codeSent, setCodeSent] = useState(false);

  useEffect(() => {
    setPhoneInput(phone ?? "");
  }, [phone]);

  useEffect(() => {
    if (cooldownSeconds <= 0 && expirySeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
      setExpirySeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds, expirySeconds]);

  const status: VerificationUiStatus = isVerified
    ? "verified"
    : codeSent && expirySeconds === 0 && maskedDestination
      ? "expired"
      : codeSent
        ? "pending"
        : "unverified";

  async function handleSend(isResend: boolean) {
    setApiError(null);
    setSuccessMessage(null);
    setOtpError(null);

    const parsedPhone = phoneVerificationSchema.safeParse({
      phone: phoneInput,
    });
    if (!parsedPhone.success) {
      setPhoneError(
        parsedPhone.error.issues[0]?.message ?? "Enter a valid phone number.",
      );
      return;
    }
    setPhoneError(null);

    try {
      const result = isResend
        ? await resendMutation.mutateAsync({ phone: parsedPhone.data.phone })
        : await sendMutation.mutateAsync({ phone: parsedPhone.data.phone });
      setCodeSent(true);
      setMaskedDestination(result.maskedDestination);
      setCooldownSeconds(result.resendCooldownSeconds);
      setExpirySeconds(result.expiresInSeconds);
      setOtp("");
      setSuccessMessage(result.message);
    } catch (error) {
      setApiError(toApiError(error).message);
    }
  }

  async function handleVerify() {
    setApiError(null);
    setSuccessMessage(null);
    const parsed = otpSchema.safeParse({ otp });
    if (!parsed.success) {
      setOtpError(
        parsed.error.issues[0]?.message ?? "Enter the numeric verification code.",
      );
      return;
    }
    setOtpError(null);
    try {
      const result = await verifyMutation.mutateAsync(parsed.data.otp);
      setOtp("");
      setCodeSent(false);
      setCooldownSeconds(0);
      setExpirySeconds(0);
      setSuccessMessage(result.message);
      onVerified?.(result.message);
    } catch (error) {
      setApiError(toApiError(error).message);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-900">
            <Smartphone aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h3 className="font-semibold text-slate-950">Phone verification</h3>
            <p className="mt-0.5 text-sm text-slate-600">
              {phone ?? "No phone number added yet"}
            </p>
            {isVerified && verifiedAt && (
              <p className="mt-1 text-xs text-slate-500">
                Verified on {new Date(verifiedAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
        <VerificationStatusBadge status={status} />
      </div>

      {!isVerified && (
        <div className="mt-5 grid gap-4">
          {apiError && <ErrorMessage message={apiError} />}
          {successMessage && (
            <p
              className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900"
              role="status"
            >
              {successMessage}
            </p>
          )}

          <TextInput
            autoComplete="tel"
            error={phoneError ?? undefined}
            hint="Include your country code (e.g. +919876543210)."
            label="Phone number"
            type="tel"
            value={phoneInput}
            onChange={(event) => {
              setPhoneInput(event.target.value);
              if (phoneError) setPhoneError(null);
            }}
          />

          {codeSent ? (
            <div className="grid gap-3">
              <OtpInput
                id="phone-otp"
                label="Phone verification code"
                value={otp}
                disabled={verifyMutation.isPending}
                error={otpError ?? undefined}
                onChange={(next) => {
                  setOtp(next);
                  if (otpError) setOtpError(null);
                }}
              />
              {expirySeconds > 0 && (
                <p className="text-xs text-slate-500">
                  Code expires in {Math.floor(expirySeconds / 60)}:
                  {String(expirySeconds % 60).padStart(2, "0")}
                  {maskedDestination ? ` • Sent to ${maskedDestination}` : ""}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Button
                  loading={verifyMutation.isPending}
                  onClick={() => void handleVerify()}
                  type="button"
                >
                  Verify phone
                </Button>
                <Button
                  disabled={cooldownSeconds > 0}
                  loading={resendMutation.isPending}
                  onClick={() => void handleSend(true)}
                  type="button"
                  variant="secondary"
                >
                  {cooldownSeconds > 0
                    ? `Resend code (${cooldownSeconds}s)`
                    : "Resend code"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Button
                loading={sendMutation.isPending}
                onClick={() => void handleSend(false)}
                type="button"
              >
                Send SMS code
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
