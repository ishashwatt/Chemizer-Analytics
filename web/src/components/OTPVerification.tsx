import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, FlaskConical } from "lucide-react";

interface OTPVerificationProps {
  email: string;
  onVerify: (otp: string) => Promise<void>;
  onResend: () => Promise<void>;
  onBack?: () => void;
}

export const OTPVerification = ({
  email,
  onVerify,
  onResend,
  onBack,
}: OTPVerificationProps) => {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    }
    setCanResend(true);
  }, [timer]);

  const handleVerify = async () => {
    if (otp.length !== 6) return;
    setLoading(true);
    await onVerify(otp);
    setLoading(false);
  };

  const handleResend = async () => {
    setResendLoading(true);
    await onResend();
    setResendLoading(false);
    setTimer(60);
    setCanResend(false);
  };

  const handleOtpChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "").slice(0, 6);
    setOtp(value);
  };

  return (
    <div className="min-h-screen bg-background bg-lab-grid flex items-center justify-center px-6">
      <div className="w-full max-w-md rounded-md border border-border bg-card shadow-lg overflow-hidden">
        <div className="bg-secondary text-secondary-foreground px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-primary" />
            <span className="font-mono text-xs uppercase tracking-wider font-semibold">
              Email Verification
            </span>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="font-mono text-xs text-neutral-300 hover:text-white flex items-center gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}
        </div>

        <div className="p-7 space-y-6">
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold text-foreground">Enter Verification Code</h2>
            <p className="text-sm text-muted-foreground mt-1">
              We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span>
            </p>
          </div>

          <div className="space-y-2">
            <label className="font-mono text-xs uppercase tracking-wider text-muted-foreground block">
              6-Digit Code
            </label>
            <Input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={otp}
              onChange={handleOtpChange}
              placeholder="000000"
              className="text-center font-mono text-2xl tracking-[0.4em] h-12 bg-background border-border"
            />
          </div>

          <Button
            onClick={handleVerify}
            disabled={otp.length !== 6 || loading}
            className="w-full h-11 font-medium"
          >
            {loading ? "Verifying..." : "Verify & Continue"}
          </Button>

          <div className="text-center">
            {canResend ? (
              <button
                type="button"
                onClick={handleResend}
                disabled={resendLoading}
                className="text-sm text-primary hover:underline font-medium"
              >
                {resendLoading ? "Sending..." : "Resend Code"}
              </button>
            ) : (
              <p className="font-mono text-xs text-muted-foreground">
                Resend code in {timer}s
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
