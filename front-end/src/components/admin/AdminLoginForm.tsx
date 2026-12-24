"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";

import { EtudeLogo } from "@/components/brand/EtudeLogo";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { GetAppButton } from "@/components/pwa/GetAppButton";
import { LoginInstallAlert } from "@/components/pwa/LoginInstallAlert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import type { Messages } from "@/i18n/messages";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  adminLoginWithApi,
  getAdminSession,
} from "@/lib/auth/admin-auth";
import { adminRoutes } from "@/lib/routes";

function adminLoginSchema(copy: Messages["adminLogin"]) {
  return z.object({
    email: z.string().trim().email(copy.emailInvalid),
    password: z.string().min(8, copy.passwordMin),
  });
}

type FormValues = z.infer<ReturnType<typeof adminLoginSchema>>;

export function AdminLoginForm() {
  const router = useRouter();
  const { m } = useI18n();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(adminLoginSchema(m.adminLogin)),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    if (getAdminSession()) {
      router.replace(adminRoutes.root);
    }
  }, [router]);

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await adminLoginWithApi(values.email, values.password);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    router.push(adminRoutes.root);
  });

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[#eef1f8] px-4 py-14">
      <LoginInstallAlert />
      <div className="absolute end-4 top-4">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_-40px_rgba(15,23,42,0.35)]">
        <div className="h-1.5 bg-brand" />
        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <EtudeLogo size={56} />
            <p className="mt-4 font-display text-sm font-bold tracking-[0.22em] text-brand">
              ETUDE
            </p>
            <h1 className="mt-2 text-xl font-bold text-slate-900">
              {m.adminLogin.title}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {m.adminLogin.subtitle}
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-email">{m.adminLogin.email}</Label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="username"
                dir="ltr"
                className="rounded-xl text-left"
                placeholder="admin@etude.academy"
                {...form.register("email")}
              />
              {form.formState.errors.email ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="admin-password">{m.adminLogin.password}</Label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  dir="ltr"
                  className="rounded-xl pe-10 text-left"
                  {...form.register("password")}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 end-2 inline-flex items-center text-slate-400"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword ? m.adminLogin.hidePassword : m.adminLogin.showPassword
                  }
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
              {form.formState.errors.password ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.password.message}
                </p>
              ) : null}
            </div>

            {formError ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {formError}
              </p>
            ) : null}

            <Button
              type="submit"
              className="w-full rounded-xl"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {m.adminLogin.submitting}
                </>
              ) : (
                m.adminLogin.submit
              )}
            </Button>
          </form>
        </div>
      </div>
      <GetAppButton className="mt-5 max-w-md" />
    </div>
  );
}
