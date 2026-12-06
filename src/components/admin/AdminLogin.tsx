"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

export function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setErrorMsg(error.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-obsidian px-4 py-12 text-ivory selection:bg-gold selection:text-obsidian">
      <div className="w-full max-w-md rounded-2xl border border-borderDark bg-charcoal p-7 sm:p-8 shadow-2xl animate-fade-up">
        <div className="flex flex-col items-center text-center">
          <div className="relative w-16 h-16 rounded-2xl border border-gold/50 overflow-hidden bg-obsidian">
            <Image
              src="/logo.jpeg"
              alt="ROSSO STYLE"
              fill
              sizes="64px"
              className="object-cover"
              priority
            />
          </div>

          <div className="mt-4">
            <span className="block font-serif text-2xl tracking-[0.26em] text-gold font-semibold leading-none">
              ROSSO
            </span>
            <div className="flex items-center justify-center gap-1.5 mt-1.5">
              <span className="h-[1px] w-4 bg-gold/70" />
              <p className="text-[9px] tracking-[0.34em] text-gold/90 uppercase font-medium">
                STYLE
              </p>
              <span className="h-[1px] w-4 bg-gold/70" />
            </div>
          </div>

          <p className="mt-4 text-[11px] uppercase tracking-[0.22em] text-warmGray">
            Panel de Administración
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-[11px] text-warmGray mb-1.5"
            >
              Correo electrónico
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@rossostyle.com"
              className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3.5 py-2.5 text-sm text-ivory placeholder:text-warmGray/40 outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-[11px] text-warmGray mb-1.5"
            >
              Contraseña
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3.5 py-2.5 text-sm text-ivory placeholder:text-warmGray/40 outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-gold py-3 px-5 rounded-xl font-semibold text-xs uppercase tracking-[0.16em] cursor-pointer disabled:opacity-50"
          >
            {loading ? "Verificando..." : "Ingresar al Panel"}
          </button>
        </form>

        <div className="mt-6 border-t border-borderDark pt-4 text-center">
          <Link
            href="/"
            className="text-xs text-warmGray hover:text-gold transition-colors"
          >
            ← Volver a la tienda
          </Link>
        </div>
      </div>
    </div>
  );
}
