"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type LoginClientProps = {
  nextPath?: string;
  errorParam?: string;
};

function sanitizeNextPath(nextPath: string | undefined) {
  if (!nextPath || !nextPath.startsWith("/")) {
    return "/admin/ordenes";
  }

  return nextPath;
}

export default function LoginClient({ nextPath, errorParam }: LoginClientProps) {
  const router = useRouter();
  const safeNextPath = useMemo(() => sanitizeNextPath(nextPath), [nextPath]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(errorParam === "forbidden" ? "No tenés permisos para entrar a admin." : "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      setMessage("Email o contraseña inválidos.");
      setLoading(false);
      return;
    }

    const role = data.user.app_metadata?.role;
    if (role !== "admin") {
      await supabase.auth.signOut();
      setMessage("Tu usuario no tiene permisos de administrador.");
      setLoading(false);
      return;
    }

    router.replace(safeNextPath);
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-rm-black relative overflow-hidden px-4 sm:px-6 py-8 sm:py-10 flex items-center justify-center">
      <div className="glow-bg-blue w-[700px] h-[700px] top-[-180px] left-1/2 -translate-x-1/2 opacity-50" />
      <div className="glow-bg-blue w-[420px] h-[420px] bottom-[-120px] right-[-100px] opacity-30" />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="hidden lg:flex liquid-glass glass-shine rounded-3xl p-8 flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 mb-6">
              <Image src="/images/logo-rm.png" alt="RM Logo" width={180} height={60} className="object-contain h-12 w-auto shrink-0" />
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-rm-text-muted font-bold mb-1">Acceso privado</p>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tighter">Ingreso al panel</h1>
              </div>
            </div>

            <p className="text-rm-text-muted text-base leading-relaxed max-w-xl mb-6">
              Ingresá con tu cuenta de administrador para gestionar órdenes de reparación, seguimiento de clientes y operaciones de RM Servicio Técnico.
            </p>

            <div className="space-y-3">
              <div className="liquid-glass-subtle rounded-2xl p-3.5 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-rm-blue shrink-0" />
                <span className="text-sm text-rm-text-muted">Acceso restringido a personal autorizado del taller.</span>
              </div>
              <div className="liquid-glass-subtle rounded-2xl p-3.5 flex items-center gap-3">
                <LockKeyhole className="w-5 h-5 text-rm-blue shrink-0" />
                <span className="text-sm text-rm-text-muted">Sesión protegida en servidor mediante cookies seguras.</span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-4 text-sm text-rm-text-muted">
            <Link href="/" className="hover:text-white transition-colors">Volver al sitio</Link>
            <span className="hidden sm:inline">RM Servicio Técnico</span>
          </div>
        </section>

        <section className="liquid-glass glass-shine rounded-3xl p-6 sm:p-8 flex flex-col justify-center">
          <div className="lg:hidden flex items-center gap-3.5 mb-6 pb-5 border-b border-white/10">
            <Image src="/images/logo-rm.png" alt="RM Logo" width={140} height={44} className="object-contain h-10 w-auto shrink-0" />
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-rm-text-muted font-bold">Acceso privado</p>
              <h1 className="text-xl font-black text-white tracking-tight">Ingreso al panel</h1>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-white mb-2">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-rm-text-muted absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="admin-input pl-11"
                  placeholder="admin@tuservicio.com"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-white mb-2">Contraseña</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="admin-input"
                placeholder="••••••••"
                required
              />
            </div>

            {message ? (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-2xl border border-amber-300 bg-amber-100 px-4 py-3 text-sm font-medium text-amber-950 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200"
              >
                {message}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 btn-pill-blue px-6 py-3.5 text-base disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? "Validando acceso..." : "Entrar al panel"}
              {!loading ? <ArrowRight className="w-5 h-5" /> : null}
            </button>

            <div className="lg:hidden text-center pt-2">
              <Link href="/" className="text-sm text-rm-text-muted hover:text-white transition-colors">
                Volver al sitio
              </Link>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}