import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Eye, EyeOff, ArrowLeft, ArrowRight, FlaskConical } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { OTPVerification } from "@/components/OTPVerification";
import { MolecularCanvas } from "@/components/MolecularCanvas";
import { GoogleLogin, CredentialResponse } from "@react-oauth/google";
import { apiClient } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const HAS_GOOGLE_CLIENT = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

const Signup = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showOTP, setShowOTP] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    email: "",
    dateOfBirth: "",
    gender: "",
    password: "",
    confirmPassword: "",
  });

  const passwordStrength = (() => {
    const p = formData.password;
    if (!p) return 0;
    let score = 0;
    if (p.length >= 8) score += 25;
    if (/[A-Z]/.test(p)) score += 25;
    if (/[0-9]/.test(p)) score += 25;
    if (/[^A-Za-z0-9]/.test(p)) score += 25;
    return score;
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (formData.password.length < 8) {
      toast.error("Password must be at least 8 characters long");
      return;
    }

    setLoading(true);

    try {
      const result = await apiClient.register({
        username: formData.username,
        email: formData.email,
        password: formData.password,
        full_name: formData.fullName,
        date_of_birth: formData.dateOfBirth,
        gender: formData.gender,
      });

      if (result.error) {
        toast.error(result.error);
        setLoading(false);
        return;
      }

      const data = result.data as { requires_otp?: boolean; email?: string; dev_otp?: string };
      if (data.requires_otp && data.email) {
        setUserEmail(data.email);
        setShowOTP(true);
        if (data.dev_otp) {
          toast.success(`Dev Mode OTP: ${data.dev_otp}`, { duration: 15000 });
        } else {
          toast.success("Registration successful! OTP sent to your email.");
        }
      }
    } catch (error) {
      toast.error("Network error. Please try again.");
      console.error("Signup error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (otp: string) => {
    try {
      const result = await apiClient.verifyOTP(userEmail, otp);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      const data = result.data as {
        token?: string;
        user_id: string | number;
        username: string;
        email: string;
        full_name?: string;
      };
      if (data.token) {
        login(data.token, {
          user_id: data.user_id,
          username: data.username,
          email: data.email,
          full_name: data.full_name,
        });
      }

      toast.success("Account verified successfully!");
      setTimeout(() => navigate("/main"), 600);
    } catch (error) {
      toast.error("Verification failed. Please try again.");
      console.error("OTP verification error:", error);
    }
  };

  const handleResendOTP = async () => {
    try {
      const result = await apiClient.resendOTP(userEmail);
      if (result.error) {
        toast.error(result.error);
      } else {
        const data = result.data as { dev_otp?: string } | undefined;
        if (data?.dev_otp) {
          toast.success(`Dev Mode OTP: ${data.dev_otp}`, { duration: 15000 });
        } else {
          toast.success("New OTP sent to your email!");
        }
      }
    } catch {
      toast.error("Failed to resend OTP.");
    }
  };

  const handleGoogleSignUp = async (credentialResponse: CredentialResponse) => {
    try {
      setLoading(true);
      const token = credentialResponse.credential;
      if (!token) {
        toast.error("Google sign-up failed: No token received");
        setLoading(false);
        return;
      }

      const result = await apiClient.googleLogin(token);
      if (result.error) {
        toast.error(result.error);
        setLoading(false);
        return;
      }

      const data = result.data as {
        token?: string;
        user_id: string | number;
        username: string;
        email: string;
        full_name?: string;
      };
      if (data.token) {
        login(data.token, {
          user_id: data.user_id,
          username: data.username,
          email: data.email,
          full_name: data.full_name,
        });
      }

      toast.success("Sign-up successful!");
      setTimeout(() => navigate("/main"), 600);
    } catch (error) {
      toast.error("Google sign-up failed. Please try again.");
      console.error("Google sign-up error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    const res = await apiClient.guestLogin();
    if (res.error) {
      toast.error(res.error);
      return;
    }
    const g = res.data as {
      token?: string;
      user_id: string | number;
      username: string;
      email: string;
      full_name?: string;
    };
    if (g.token) {
      login(g.token, {
        user_id: g.user_id,
        username: g.username,
        email: g.email,
        full_name: g.full_name || "Guest Engineer",
        is_guest: true,
      });
      toast.success("Welcome! You are browsing as a Guest.");
      navigate("/main");
    }
  };

  if (showOTP) {
    return (
      <OTPVerification
        email={userEmail}
        onVerify={handleVerifyOTP}
        onResend={handleResendOTP}
        onBack={() => setShowOTP(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background bg-lab-grid text-foreground relative overflow-hidden flex flex-col">
      {/* Interactive 60fps Molecular Bond Canvas */}
      <MolecularCanvas variant="light" />

      {/* Light Crisp Header */}
      <header className="relative z-10 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2.5 group"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-primary text-white shadow-sm">
              <FlaskConical className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-foreground">
              CHEMIZER<span className="text-primary">.</span>
            </span>
          </button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/")}
            className="font-mono text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
            Back to Home
          </Button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="relative z-10 flex-1 container mx-auto max-w-6xl px-6 py-10 grid lg:grid-cols-12 gap-10 items-center">
        {/* Left Column: Clear Headline + Redesigned Guest Banner */}
        <div className="lg:col-span-5 space-y-6 animate-rise">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/90 px-3.5 py-1.5 backdrop-blur-md shadow-sm">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              CREATE AN ACCOUNT
            </span>
          </div>

          <h1 className="font-display text-5xl font-bold leading-[1.03] tracking-tight text-foreground">
            Save every{" "}
            <span className="text-primary">equipment run.</span>
          </h1>

          <p className="text-base text-muted-foreground leading-relaxed max-w-md border-l-2 border-primary pl-4">
            Create your account to keep a 48-hour history of CSV &amp; Excel analyses, parameter trends, and PDF reports.
          </p>

          {/* Redesigned Clean Guest Card */}
          <div className="max-w-md rounded-md border border-border bg-card/95 backdrop-blur-md p-5 shadow-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                No Account Needed
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">Instant Access</span>
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-foreground">
                Explore as a Guest
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Upload a file, view interactive charts, and download a PDF report without signing up.
              </p>
            </div>
            <Button
              type="button"
              onClick={handleGuestLogin}
              className="w-full justify-between font-medium"
            >
              <span>Continue as Guest</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Right Column: Light Card with Midway Obsidian Header Band */}
        <div className="lg:col-span-7 flex justify-center lg:justify-end">
          <div className="w-full max-w-[520px] rounded-md border border-border bg-card/95 backdrop-blur-xl shadow-[0_24px_64px_-16px_rgba(17,19,21,0.16)] overflow-hidden">
            {/* Black (Obsidian) Midway Mode Switcher Band */}
            <div className="bg-secondary text-secondary-foreground grid grid-cols-2 p-1.5 gap-1.5">
              <button
                type="button"
                onClick={() => navigate("/auth/login")}
                className="py-2.5 rounded-sm font-mono text-xs uppercase tracking-wider text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                Sign In
              </button>
              <button
                type="button"
                className="py-2.5 rounded-sm font-mono text-xs uppercase tracking-wider font-semibold bg-card text-foreground shadow-sm"
              >
                Create Account
              </button>
            </div>

            <div className="p-6 sm:p-7 space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">Create your account</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Fill in your details below to get started.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName" className="text-xs font-medium text-foreground">
                      Full Name
                    </Label>
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Your full name"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="bg-background border-border text-foreground h-10"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="username" className="text-xs font-medium text-foreground">
                      Username
                    </Label>
                    <Input
                      id="username"
                      type="text"
                      placeholder="Choose a username"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      className="bg-background border-border text-foreground h-10"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-medium text-foreground">
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="bg-background border-border text-foreground h-10"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="dob" className="text-xs font-medium text-foreground">
                      Date of Birth
                    </Label>
                    <Input
                      id="dob"
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      className="bg-background border-border text-foreground text-xs h-10"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="gender" className="text-xs font-medium text-foreground">
                      Gender
                    </Label>
                    <Select onValueChange={(value) => setFormData({ ...formData, gender: value })}>
                      <SelectTrigger id="gender" className="bg-background border-border text-foreground h-10">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                        <SelectItem value="prefer-not">Prefer not to say</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-xs font-medium text-foreground">
                      Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Min 8 characters"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        className="bg-background border-border text-foreground h-10 pr-9"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="Toggle password"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword" className="text-xs font-medium text-foreground">
                      Confirm Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="Re-enter password"
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                        className="bg-background border-border text-foreground h-10 pr-9"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="Toggle confirm password"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {formData.password.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Password strength</span>
                      <span className={passwordStrength >= 75 ? "text-emerald-600 font-medium" : "text-primary font-medium"}>
                        {passwordStrength}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          passwordStrength >= 75 ? "bg-emerald-500" : "bg-primary"
                        }`}
                        style={{ width: `${passwordStrength}%` }}
                      />
                    </div>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full h-11 font-medium"
                  disabled={loading}
                >
                  {loading ? "Creating account..." : "Create Account & Verify Email"}
                </Button>

                {HAS_GOOGLE_CLIENT && (
                  <>
                    <div className="relative py-1">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-border" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-card px-2 text-muted-foreground">Or</span>
                      </div>
                    </div>
                    <div className="flex justify-center">
                      <GoogleLogin
                        onSuccess={handleGoogleSignUp}
                        onError={() => toast.error("Google sign-up failed")}
                        theme="outline"
                        text="signup_with"
                        width="360"
                      />
                    </div>
                  </>
                )}
              </form>

              <p className="text-center text-sm text-muted-foreground pt-1">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => navigate("/auth/login")}
                  className="text-primary hover:underline font-medium"
                >
                  Sign in
                </button>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Signup;
