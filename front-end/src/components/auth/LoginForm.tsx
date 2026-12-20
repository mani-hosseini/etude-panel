"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2, Lock, Music2, UserRound } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { z } from "zod";

import { StaffBackdrop } from "@/components/auth/StaffBackdrop";
import { EtudeLogo } from "@/components/brand/EtudeLogo";
import { GetAppButton } from "@/components/pwa/GetAppButton";
import { LoginInstallAlert } from "@/components/pwa/LoginInstallAlert";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/I18nProvider";
import type { Messages } from "@/i18n/messages";
import {
  getServerSession,
  getSession,
  loginWithApi,
  normalizeNationalId,
  sessionHome,
  subscribeSession,
} from "@/lib/auth";
import { cn } from "@/lib/utils";

function nationalSchema(login: Messages["login"]) {
  return z.object({
    username: z
      .string()
      .trim()
      .min(8, login.usernameIsNational)
      .refine(
        (value) => /^\d{8,16}$/.test(normalizeNationalId(value)),
        login.usernameEnterNational,
      ),
    password: z
      .string()
      .min(8, login.passwordIsNational)
      .refine(
        (value) => /^\d{8,16}$/.test(normalizeNationalId(value)),
        login.passwordEnterNational,
      ),
  });
}

type NationalValues = z.infer<ReturnType<typeof nationalSchema>>;

function loginFailure(
  message: string | undefined,
  fallback: string,
  locale: "fa" | "en",
) {
  if (!message) return fallback;
  if (locale === "en" && /[\u0600-\u06FF]/.test(message)) return fallback;
  return message;
}

export function LoginForm() {
  const router = useRouter();
  const { m, locale } = useI18n();
  const reduceMotion = useReducedMotion();
  const existingSession = useSyncExternalStore(
    subscribeSession,
    getSession,
    getServerSession,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const nationalForm = useForm<NationalValues>({
    resolver: zodResolver(nationalSchema(m.login)),
    mode: "onChange",
    reValidateMode: "onChange",
    defaultValues: { username: "", password: "" },
  });

  useEffect(() => {
    if (existingSession) {
      router.replace(sessionHome(existingSession));
    }
  }, [existingSession, router]);

  const onNationalSubmit = async (values: NationalValues) => {
    setAuthError(null);
    const result = await loginWithApi({
      username: values.username,
      password: values.password,
    });
    if (!result.ok) {
      setAuthError(loginFailure(result.message, m.login.error, locale));
      return;
    }
    const session = getSession();
    router.push(session ? sessionHome(session) : "/dashboard");
  };

  const isSubmitting = nationalForm.formState.isSubmitting;

  if (existingSession) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center overflow-hidden">
        <StaffBackdrop />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <EtudeLogo size={88} priority glow />
          <div className="h-1 w-28 overflow-hidden rounded-full bg-brand-100">
            <motion.div
              className="h-full w-1/2 rounded-full bg-brand"
              animate={reduceMotion ? undefined : { x: ["-100%", "200%"] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <StaffBackdrop />
      <LoginInstallAlert />
      <div className="absolute end-4 top-4 z-20 sm:end-6 sm:top-6">
        <LanguageSwitcher />
      </div>
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-6xl flex-col items-center justify-center px-4 py-10 lg:flex-row lg:gap-16 lg:px-8">
        <motion.aside
          className="mb-6 flex w-full max-w-md flex-col items-center text-center lg:mb-0"
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <EtudeLogo size={168} priority glow className="mb-4 lg:mb-6" />
          <p className="font-display text-3xl font-bold tracking-[0.06em] text-brand lg:text-6xl">
            {m.brandFull}
          </p>
          <p className="mt-2 font-display text-xs font-medium tracking-[0.22em] text-brand-600 uppercase lg:text-base">
            {m.brandSlogan}
          </p>
          <p className="mt-3 text-base font-medium text-brand-700 lg:mt-4 lg:text-lg">
            {m.tagline}
          </p>
          <p className="mt-4 hidden max-w-sm text-sm leading-7 text-muted-foreground lg:block">
            {m.brandBlurb}
          </p>
          <div className="mt-8 hidden items-center justify-center gap-3 text-sm text-brand-600 lg:flex">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-white">
              <Music2 className="size-4" strokeWidth={1.75} />
            </span>
            <span>{m.coursesLine}</span>
          </div>
        </motion.aside>

        <motion.div
          className="w-full max-w-[440px]"
          initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="overflow-hidden rounded-[2rem] bg-white shadow-[0_40px_90px_-48px_rgba(7,20,51,0.65)] ring-1 ring-white">
            <div className="relative overflow-hidden bg-[#071433] px-7 pt-7 pb-5 text-white sm:px-8">
              <div
                aria-hidden
                className="pointer-events-none absolute -top-16 end-6 size-40 rounded-full bg-brand/40 blur-3xl"
              />
              <div className="relative flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-white shadow-[0_10px_24px_-16px_rgba(0,0,0,0.6)]">
                  <EtudeLogo size={40} priority />
                </span>
                <div>
                  <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-white/55">
                    ETUDE
                  </p>
                  <p className="text-sm font-medium text-white/90">{m.login.method}</p>
                </div>
              </div>
              <h1 className="relative mt-5 text-[1.65rem] leading-tight font-bold">
                {m.login.title}
              </h1>
              <p className="relative mt-2 max-w-xs text-sm leading-6 text-white/70">
                {m.login.subtitleNational}
              </p>
              <div className="relative mt-5 h-9 overflow-hidden">
                <StaffLines />
              </div>
            </div>

            <motion.form
              onSubmit={nationalForm.handleSubmit(onNationalSubmit)}
              className="space-y-4 bg-white px-7 py-6 sm:px-8"
              noValidate
              variants={{
                hidden: {},
                show: {
                  transition: { staggerChildren: 0.08, delayChildren: 0.12 },
                },
              }}
              initial={reduceMotion ? false : "hidden"}
              animate="show"
            >
              <motion.div variants={fieldRise} className="space-y-2">
                <Label htmlFor="username" className="text-slate-500">
                  {m.login.username}
                </Label>
                <div className="group relative">
                  <span className="pointer-events-none absolute start-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/80 transition duration-200 group-focus-within:bg-brand group-focus-within:text-white group-focus-within:ring-brand">
                    <UserRound className="size-4" strokeWidth={1.75} />
                  </span>
                  <Input
                    id="username"
                    autoComplete="username"
                    inputMode="numeric"
                    dir="ltr"
                    placeholder={m.login.nationalIdPlaceholder}
                    className={cn(
                      fieldClass,
                      nationalForm.formState.errors.username && fieldErrorClass,
                    )}
                    aria-invalid={Boolean(nationalForm.formState.errors.username)}
                    {...nationalForm.register("username")}
                  />
                </div>
                <FieldMessage message={nationalForm.formState.errors.username?.message} />
              </motion.div>

              <motion.div variants={fieldRise}>
                <PasswordField
                  showPassword={showPassword}
                  onToggle={() => setShowPassword((value) => !value)}
                  error={nationalForm.formState.errors.password?.message}
                  register={nationalForm.register("password")}
                />
              </motion.div>

              <AnimatePresence initial={false}>
                {authError ? <AuthError message={authError} /> : null}
              </AnimatePresence>

              <motion.div variants={fieldRise} className="pt-1">
                <Button
                  type="submit"
                  size="lg"
                  className="h-[3.25rem] w-full rounded-2xl bg-gradient-to-l from-brand-700 to-brand text-base shadow-[0_16px_32px_-18px_rgba(0,71,255,0.9)]"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
                  {isSubmitting ? m.login.submitting : m.login.submit}
                </Button>
              </motion.div>
            </motion.form>
          </div>
          <GetAppButton />
        </motion.div>
      </div>
    </div>
  );
}

const fieldRise = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
  },
};

const fieldClass =
  "h-[3.25rem] rounded-2xl border-transparent bg-[#f3f6fb] ps-14 shadow-none transition-[border-color,box-shadow,background-color] duration-200 focus-visible:border-brand/30 focus-visible:bg-white focus-visible:shadow-[0_14px_30px_-20px_rgba(0,71,255,0.8)]";

const fieldErrorClass =
  "border-destructive focus-visible:ring-destructive/30";

function StaffLines() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
      viewBox="0 0 440 64"
      fill="none"
      preserveAspectRatio="none"
    >
      {[0, 1, 2, 3, 4].map((line) => (
        <line
          key={line}
          x1="0"
          x2="440"
          y1={8 + line * 12}
          y2={8 + line * 12}
          stroke="white"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}

function FieldMessage({ message }: { message?: string }) {
  return (
    <AnimatePresence initial={false}>
      {message ? (
        <motion.p
          key={message}
          initial={{ opacity: 0, height: 0, y: -4 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: -4 }}
          transition={{ duration: 0.22 }}
          className="overflow-hidden text-xs text-destructive"
        >
          {message}
        </motion.p>
      ) : null}
    </AnimatePresence>
  );
}

function AuthError({ message }: { message: string }) {
  return (
    <motion.p
      key={message}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0, x: [0, -5, 5, -2, 0] }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.35 }}
      className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-destructive"
    >
      {message}
    </motion.p>
  );
}

function PasswordField({
  showPassword,
  onToggle,
  error,
  register,
}: {
  showPassword: boolean;
  onToggle: () => void;
  error?: string;
  register: UseFormRegisterReturn;
}) {
  const { m } = useI18n();
  return (
    <div className="space-y-2">
      <Label htmlFor="password" className="text-slate-500">
        {m.login.password}
      </Label>
      <div className="group relative">
        <span className="pointer-events-none absolute start-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/80 transition duration-200 group-focus-within:bg-brand group-focus-within:text-white group-focus-within:ring-brand">
          <Lock className="size-4" strokeWidth={1.75} />
        </span>
        <Input
          id="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          inputMode="numeric"
          dir="ltr"
          className={cn(fieldClass, "pe-12 text-left", error && fieldErrorClass)}
          aria-invalid={Boolean(error)}
          {...register}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute end-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-slate-400 transition-colors hover:bg-white hover:text-brand"
          aria-label={showPassword ? m.login.hidePassword : m.login.showPassword}
        >
          {showPassword ? (
            <EyeOff className="size-4" strokeWidth={1.75} />
          ) : (
            <Eye className="size-4" strokeWidth={1.75} />
          )}
        </button>
      </div>
      <FieldMessage message={error} />
    </div>
  );
}
