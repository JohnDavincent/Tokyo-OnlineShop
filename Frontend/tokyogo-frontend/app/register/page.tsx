"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { registerUser } from "../../services/authService";

function UserIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function PhoneIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LockIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function EyeIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7c.78 0 1.53-.09 2.24-.26" />
      <path d="M2 2l20 20" />
    </svg>
  );
}

function ArrowRightIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={className}>
      <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className={className}>
      <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const pinDigits = (value: string) => value.replace(/\D/g, "").slice(0, 6);

export default function RegisterPage() {
  const [showPin, setShowPin] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!agreed) {
      setError("Please agree to the Terms of Service and Privacy Policy.");
      return;
    }

    if (!name.trim() || !phone || !pin || !confirmPin) {
      setError("Please fill in all fields.");
      return;
    }

    const phoneNumber = phone.replace(/[\s-]/g, "");
    if (!/^08\d{8,11}$/.test(phoneNumber)) {
      setError("Phone number must start with 08 and have 10-13 digits.");
      return;
    }

    if (pin.length !== 6) {
      setError("PIN must be 6 digits.");
      return;
    }

    if (pin !== confirmPin) {
      setError("PIN and confirmation PIN do not match.");
      return;
    }

    setLoading(true);
    try {
      await registerUser(name.trim(), phoneNumber, pin, confirmPin);
      router.push("/login?registered=true");
    } catch (err: any) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8f5] flex flex-col">
      <div className="h-1 w-full bg-gradient-to-r from-primary via-[#4d816d] to-primary" />

      <main className="flex-grow flex items-center justify-center px-6 py-12 relative">
        <div className="absolute top-20 left-10 w-64 h-64 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-20 right-10 w-64 h-64 bg-[#7bfeb8]/20 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-[420px] relative z-10">
          {/* Logo */}
          <div className="text-center mb-8">
            <Link href="/" className="inline-block">
              <h1 className="font-headline text-[2.2rem] font-extrabold tracking-[-0.04em] text-primary">
                Tokyo GO
              </h1>
            </Link>
            <p className="mt-2 text-sm text-black/50">Create your account in seconds</p>
          </div>

          {/* Card */}
          <div className="bg-white rounded-[28px] p-8 shadow-[0_8px_40px_rgba(0,39,25,0.08)] border border-black/[0.04]">
            <h2 className="font-headline text-xl font-bold text-[#101210] mb-6">
              Create Account
            </h2>

            {error && (
              <div className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-600">
                {error}
              </div>
            )}

            <form className="space-y-5" onSubmit={handleRegister}>
              {/* Name */}
              <div>
                <label htmlFor="name" className="block text-[0.7rem] font-bold uppercase tracking-[0.14em] text-black/50 mb-2">
                  Your Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-black/30">
                    <UserIcon className="h-5 w-5" />
                  </div>
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full rounded-2xl bg-[#f6f8f5] border border-black/[0.06] py-4 pl-12 pr-4 text-base font-medium text-[#101210] placeholder:text-black/25 outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/8 transition-all"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="phone" className="block text-[0.7rem] font-bold uppercase tracking-[0.14em] text-black/50 mb-2">
                  Phone Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-black/30">
                    <PhoneIcon className="h-5 w-5" />
                  </div>
                  <input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812 3456 7890"
                    className="w-full rounded-2xl bg-[#f6f8f5] border border-black/[0.06] py-4 pl-12 pr-4 text-base font-medium text-[#101210] placeholder:text-black/25 outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/8 transition-all"
                  />
                </div>
              </div>

              {/* PIN */}
              <div>
                <label htmlFor="pin" className="block text-[0.7rem] font-bold uppercase tracking-[0.14em] text-black/50 mb-2">
                  Create PIN
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-black/30">
                    <LockIcon className="h-5 w-5" />
                  </div>
                  <input
                    id="pin"
                    type={showPin ? "text" : "password"}
                    value={pin}
                    onChange={(e) => setPin(pinDigits(e.target.value))}
                    placeholder="6 digits"
                    inputMode="numeric"
                    autoComplete="new-password"
                    maxLength={6}
                    className="w-full rounded-2xl bg-[#f6f8f5] border border-black/[0.06] py-4 pl-12 pr-12 text-base font-medium text-[#101210] placeholder:text-black/25 outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/8 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-black/30 hover:text-primary transition-colors"
                    aria-label={showPin ? "Hide PIN" : "Show PIN"}
                  >
                    {showPin ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              {/* Confirm PIN */}
              <div>
                <label htmlFor="confirmPin" className="block text-[0.7rem] font-bold uppercase tracking-[0.14em] text-black/50 mb-2">
                  Confirm PIN
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-black/30">
                    <LockIcon className="h-5 w-5" />
                  </div>
                  <input
                    id="confirmPin"
                    type={showPin ? "text" : "password"}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(pinDigits(e.target.value))}
                    placeholder="Repeat your PIN"
                    inputMode="numeric"
                    autoComplete="new-password"
                    maxLength={6}
                    className="w-full rounded-2xl bg-[#f6f8f5] border border-black/[0.06] py-4 pl-12 pr-12 text-base font-medium text-[#101210] placeholder:text-black/25 outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/8 transition-all"
                  />
                </div>
              </div>

              {/* Terms checkbox */}
              <button
                type="button"
                onClick={() => setAgreed(!agreed)}
                className="flex items-start gap-3 w-full text-left"
              >
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border-2 transition-all ${agreed ? "bg-primary border-primary" : "border-black/20"}`}>
                  {agreed && <CheckIcon className="h-3 w-3 text-white" />}
                </span>
                <span className="text-xs text-black/60 leading-relaxed">
                  I agree to the{" "}
                  <Link href="/" className="font-bold text-primary hover:underline">Terms of Service</Link>
                  {" "}and{" "}
                  <Link href="/" className="font-bold text-primary hover:underline">Privacy Policy</Link>
                </span>
              </button>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-primary py-4 text-base font-bold text-white shadow-[0_8px_24px_rgba(0,105,65,0.22)] hover:-translate-y-0.5 hover:bg-primary-dim active:translate-y-0 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:hover:translate-y-0"
              >
                {loading ? "Creating Account..." : "Create Account"}
                {!loading && <ArrowRightIcon className="h-4 w-4" />}
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-4 my-6">
              <div className="flex-1 h-px bg-black/[0.06]" />
              <span className="text-xs font-bold text-black/30 uppercase tracking-wider">or</span>
              <div className="flex-1 h-px bg-black/[0.06]" />
            </div>

            {/* Login link */}
            <p className="text-center text-sm text-black/60">
              Already have an account?{" "}
              <Link href="/login" className="font-bold text-primary hover:text-primary-dim transition-colors">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-black/5 bg-white/65">
        <div className="mx-auto max-w-[1180px] flex flex-col md:flex-row items-center justify-between px-6 py-6 gap-4">
          <p className="font-headline text-lg font-extrabold tracking-[-0.04em] text-primary">Tokyo GO</p>
          <p className="text-xs text-black/40">&copy; 2024 Tokyo GO. Precision Freshness.</p>
        </div>
      </footer>
    </div>
  );
}
