"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Bell, Check, Cloud, Eye, EyeOff, Loader2, Users, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { cleanEmail, normalizePhone } from "@/lib/phone";
import { signIn } from "@/lib/sync";
import { USERNAME_RE, type Availability } from "@/lib/sync-types";
import { toast } from "@/lib/toast";
import { openOverlay } from "@/lib/ui";
import { cx, spring, Toggle } from "./ui";

type Mode = "signup" | "login";

const field = "h-[52px] w-full rounded-2xl border border-line bg-surface px-4 text-[16px] transition-colors focus:border-accent";

function Label({ text, optional, children, hint, tone }: { text: string; optional?: boolean; children: ReactNode; hint?: ReactNode; tone?: "neg" | "pos" }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between px-1 text-[13px] font-medium">
        {text}
        {optional && <span className="font-normal text-faint">Optional</span>}
      </span>
      {children}
      {hint && <span className={cx("mt-1.5 block px-1 text-[12px]", tone === "neg" ? "text-neg" : tone === "pos" ? "text-pos" : "text-muted")}>{hint}</span>}
    </label>
  );
}

function useAvailability(kind: "username" | "phone", value: string | null): Availability | "checking" | null {
  const [result, setResult] = useState<{ value: string; state: Availability } | null>(null);
  useEffect(() => {
    if (!value) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await api<{ username?: Availability; phone?: Availability }>(`/api/users/check?${kind}=${encodeURIComponent(value)}`);
        const state = res[kind];
        if (!cancelled && state) setResult({ value, state });
      } catch {
        if (!cancelled) setResult(null);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [kind, value]);
  if (!value) return null;
  return result?.value === value ? result.state : "checking";
}

function strength(pw: string): number {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  return score;
}

export function AuthScreen({ z, onClose, mode: initialMode, firstRun }: { z: number; onClose: () => void; mode?: Mode; firstRun?: boolean }) {
  const { settings } = useData();
  const [mode, setMode] = useState<Mode>(initialMode ?? "signup");
  const [step, setStep] = useState(0);
  const [name, setName] = useState(settings.myName ?? "");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [findable, setFindable] = useState(true);
  const [login, setLogin] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [forgot, setForgot] = useState(false);

  const phoneE164 = normalizePhone(phone);
  const handle = username.trim().toLowerCase().replace(/^@/, "");
  const phoneState = useAvailability("phone", mode === "signup" && phoneE164 ? phoneE164 : null);
  const userState = useAvailability("username", mode === "signup" && USERNAME_RE.test(handle) ? handle : null);
  const ageNum = age ? Number(age) : undefined;
  const ageBad = age !== "" && (!Number.isInteger(ageNum) || (ageNum ?? 0) < 13 || (ageNum ?? 0) > 110);
  const emailBad = email.trim() !== "" && !cleanEmail(email);
  const phoneBad = phone.trim().length >= 10 && !phoneE164;
  const stepOneReady = Boolean(name.trim() && phoneE164 && phoneState !== "taken" && !ageBad && !emailBad);
  const stepTwoReady = USERNAME_RE.test(handle) && userState !== "taken" && password.length >= 8;
  const loginReady = login.trim().length >= 3 && password.length > 0;
  const score = strength(password);

  const switchMode = (m: Mode) => {
    setMode(m);
    setStep(0);
    setError("");
    setForgot(false);
  };

  const submit = async () => {
    if (busy) return;
    if (mode === "signup" && step === 0) {
      if (stepOneReady) {
        setStep(1);
        setError("");
      }
      return;
    }
    if (mode === "signup" ? !stepTwoReady : !loginReady) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") {
        await signIn("signup", { name: name.trim(), phone: phoneE164, email: email.trim() || undefined, age: ageNum, username: handle, password, findable });
        toast(`Welcome, ${name.trim().split(" ")[0]}`);
        onClose();
        openOverlay({ kind: "contacts" });
      } else {
        await signIn("login", { login: login.trim(), password });
        toast("Signed in. Your data is syncing.");
        onClose();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "login" ? "Welcome back" : step === 0 ? "Create your account" : "Pick your login";
  const sub = mode === "login" ? "Sign in with your mobile number or username." : step === 0 ? "Free, no OTP and no ads. Takes under a minute." : "Friends can find you by your username.";

  return (
    <motion.div
      className="fixed inset-x-0 flex justify-center bg-bg"
      style={{ top: "var(--vvt)", height: "var(--vvh)", zIndex: z }}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      transition={spring}
      role="dialog"
      aria-modal
      aria-label={title}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-accent opacity-[0.13] blur-3xl"
          animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -right-20 top-40 h-64 w-64 rounded-full bg-pos opacity-[0.10] blur-3xl"
          animate={{ x: [0, -30, 0], y: [0, 40, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      <div className="scroll-y relative flex w-full max-w-[430px] flex-col px-6" style={{ paddingTop: "max(env(safe-area-inset-top), 16px)", paddingBottom: "max(env(safe-area-inset-bottom), 20px)" }}>
        <div className="flex h-12 items-center justify-between">
          {mode === "signup" && step === 1 ? (
            <button type="button" onClick={() => setStep(0)} className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full" aria-label="Back">
              <ArrowLeft size={22} />
            </button>
          ) : (
            <span />
          )}
          {firstRun ? (
            <button type="button" onClick={onClose} className="h-11 rounded-full px-3 text-[15px] font-medium text-muted">
              Skip for now
            </button>
          ) : (
            <button type="button" onClick={onClose} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full" aria-label="Close">
              <X size={22} />
            </button>
          )}
        </div>

        <div className="mt-2 flex items-center gap-3">
          <img src="/icons/icon-192.png" alt="" width={44} height={44} className="h-11 w-11 rounded-[12px] shadow-soft" />
          <span className="text-[15px] font-semibold tracking-tight">Pocket Ledger</span>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${mode}-${step}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.22 }}>
            <h1 className="mt-7 text-[30px] font-semibold leading-tight tracking-tight">{title}</h1>
            <p className="mt-1.5 text-[15px] text-muted">{sub}</p>
            {mode === "signup" && (
              <div className="mt-4 flex gap-1.5">
                {[0, 1].map((i) => (
                  <span key={i} className={cx("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-accent" : "bg-line")} />
                ))}
              </div>
            )}

            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              {mode === "login" && (
                <>
                  <Label text="Mobile number or username">
                    <input value={login} onChange={(e) => setLogin(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="username" inputMode="text" placeholder="98765 43210 or yourname" className={field} />
                  </Label>
                  <Label text="Password">
                    <PasswordInput value={password} onChange={setPassword} show={show} onToggle={() => setShow((s) => !s)} autoComplete="current-password" />
                  </Label>
                  <button type="button" onClick={() => setForgot((f) => !f)} className="px-1 text-[13px] font-medium text-accent">
                    Forgot password?
                  </button>
                  {forgot && (
                    <p className="rounded-2xl bg-surface-2 p-3 text-[13px] text-muted">
                      There is no OTP, so passwords cannot be reset by text. If you are still signed in on another phone, change it from Settings, then Profile. Your data on this phone is safe either way.
                    </p>
                  )}
                </>
              )}

              {mode === "signup" && step === 0 && (
                <>
                  <Label text="Full name">
                    <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your full name" className={field} />
                  </Label>
                  <Label
                    text="Mobile number"
                    hint={
                      phoneBad
                        ? "Enter a 10 digit Indian number, or start with + and the country code"
                        : phoneState === "taken"
                          ? (
                              <>
                                This number already has an account.{" "}
                                <button type="button" className="font-medium underline" onClick={() => { setLogin(phone); switchMode("login"); }}>
                                  Sign in instead
                                </button>
                              </>
                            )
                          : phoneState === "ok"
                            ? "Friends who have your number can find you"
                            : "No OTP. Used so friends can find you from their contacts."
                    }
                    tone={phoneBad || phoneState === "taken" ? "neg" : phoneState === "ok" ? "pos" : undefined}
                  >
                    <div className="relative">
                      {!phone.trim().startsWith("+") && <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] text-muted">+91</span>}
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
                        inputMode="tel"
                        autoComplete="tel-national"
                        placeholder="98765 43210"
                        className={cx(field, !phone.trim().startsWith("+") && "pl-[52px]")}
                      />
                      <StateIcon state={phoneState} />
                    </div>
                  </Label>
                  <div className="grid grid-cols-[96px_1fr] gap-3">
                    <Label text="Age" optional hint={ageBad ? "13 to 110" : undefined} tone="neg">
                      <input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" placeholder="24" className={field} />
                    </Label>
                    <Label text="Email" optional hint={emailBad ? "That email does not look right" : undefined} tone="neg">
                      <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoCapitalize="none" autoComplete="email" placeholder="you@mail.com" className={field} />
                    </Label>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <Perk icon={<Cloud size={16} />} text="Synced and backed up" />
                    <Perk icon={<Users size={16} />} text="Split with friends" />
                    <Perk icon={<Bell size={16} />} text="Gentle reminders" />
                  </div>
                </>
              )}

              {mode === "signup" && step === 1 && (
                <>
                  <Label
                    text="Username"
                    hint={
                      handle && !USERNAME_RE.test(handle)
                        ? "3 to 20 letters, numbers, dots or underscores"
                        : userState === "taken"
                          ? "That username is taken"
                          : userState === "ok"
                            ? `@${handle} is yours`
                            : "Lowercase, no spaces"
                    }
                    tone={(handle && !USERNAME_RE.test(handle)) || userState === "taken" ? "neg" : userState === "ok" ? "pos" : undefined}
                  >
                    <div className="relative">
                      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">@</span>
                      <input
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/\s/g, "").toLowerCase())}
                        autoCapitalize="none"
                        autoCorrect="off"
                        autoComplete="username"
                        placeholder="yourname"
                        className={cx(field, "pl-8")}
                        autoFocus
                      />
                      <StateIcon state={userState} />
                    </div>
                  </Label>
                  <Label text="Password" hint={password && password.length < 8 ? "At least 8 characters" : "Keep it safe. There is no reset by text."} tone={password && password.length < 8 ? "neg" : undefined}>
                    <PasswordInput value={password} onChange={setPassword} show={show} onToggle={() => setShow((s) => !s)} autoComplete="new-password" />
                  </Label>
                  {password && (
                    <div className="flex gap-1.5 px-1">
                      {[0, 1, 2, 3].map((i) => (
                        <span key={i} className={cx("h-1 flex-1 rounded-full", i < score ? (score >= 3 ? "bg-pos" : score === 2 ? "bg-warn" : "bg-neg") : "bg-line")} />
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-4">
                    <div>
                      <div className="text-[14px] font-medium">Let friends find me by my number</div>
                      <div className="text-[12px] text-muted">Only people who already have your number</div>
                    </div>
                    <Toggle checked={findable} onChange={setFindable} label="Let friends find me by my number" />
                  </div>
                </>
              )}

              {error && <p className="rounded-2xl bg-neg-soft px-4 py-3 text-[14px] text-neg">{error}</p>}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                disabled={busy || (mode === "login" ? !loginReady : step === 0 ? !stepOneReady : !stepTwoReady)}
                className="flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-accent text-[16px] font-semibold text-accent-fg disabled:opacity-40"
              >
                {busy && <Loader2 size={18} className="animate-spin" />}
                {busy ? "One moment" : mode === "login" ? "Sign in" : step === 0 ? "Continue" : "Create account"}
              </motion.button>
            </form>
          </motion.div>
        </AnimatePresence>

        <div className="mt-auto pt-8 text-center text-[14px] text-muted">
          {mode === "signup" ? (
            <>
              Already have an account?{" "}
              <button type="button" onClick={() => switchMode("login")} className="font-semibold text-accent">
                Sign in
              </button>
            </>
          ) : (
            <>
              New to Pocket Ledger?{" "}
              <button type="button" onClick={() => switchMode("signup")} className="font-semibold text-accent">
                Create an account
              </button>
            </>
          )}
          <p className="mt-3 text-[12px] text-faint">Everything already on this phone is added to your account.</p>
        </div>
      </div>
    </motion.div>
  );
}

function Perk({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface-2 px-2 py-3 text-center text-[12px] leading-tight text-muted">
      <span className="text-accent">{icon}</span>
      {text}
    </div>
  );
}

function StateIcon({ state }: { state: Availability | "checking" | null }) {
  if (state === "checking") return <Loader2 size={18} className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-faint" />;
  if (state === "ok") return <Check size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-pos" />;
  if (state === "taken") return <X size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-neg" />;
  return null;
}

function PasswordInput({ value, onChange, show, onToggle, autoComplete }: { value: string; onChange: (v: string) => void; show: boolean; onToggle: () => void; autoComplete: string }) {
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} className={cx(field, "pr-12")} />
      <button type="button" onClick={onToggle} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
