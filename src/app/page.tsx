import Image from "next/image";
import { Suspense } from "react";
import { StorefrontClient } from "@/components/StorefrontClient";
import { supabase } from "@/lib/supabase";
import type { InventoryItem, ProductColor, StoreConfig } from "@/types/store";

async function StorefrontLoader() {
  const [storeConfigRes, colorsRes, inventoryRes] = await Promise.all([
    supabase.from("store_config").select("*").limit(1).maybeSingle(),
    supabase
      .from("colors")
      .select("*")
      .order("sort_order", { ascending: true }),
    supabase.from("inventory").select("*"),
  ]);

  const error =
    storeConfigRes.error || colorsRes.error || inventoryRes.error || null;

  if (error || !storeConfigRes.data) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F0] flex flex-col">
        <header className="border-b border-[#262626] bg-[#0A0A0A]">
          <div className="mx-auto flex max-w-6xl items-center gap-3.5 px-5 py-4 sm:px-8">
            <div className="relative h-11 w-11 overflow-hidden rounded-full border border-[#D4AF37]/60 bg-[#121212]">
              <Image
                src="/logo.jpeg"
                alt="ROSSO STYLE"
                fill
                sizes="44px"
                className="object-cover"
                priority
              />
            </div>
            <span className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.2em] text-[#F5F5F0]">
              ROSSO STYLE
            </span>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-6 py-16">
          <div className="w-full rounded-2xl border border-[#262626] bg-[#121212] p-8 space-y-3">
            <p className="text-xs uppercase tracking-[0.22em] text-[#D4AF37]">
              Estado del catálogo
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#F5F5F0]">
              No se pudo cargar el catálogo
            </h1>
            <p className="text-sm text-[#F5F5F0]/70">
              {error?.message ??
                "No se encontró configuración de tienda en store_config."}
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <StorefrontClient
      storeConfig={storeConfigRes.data as StoreConfig}
      colors={(colorsRes.data ?? []) as ProductColor[]}
      inventory={(inventoryRes.data ?? []) as InventoryItem[]}
    />
  );
}

function StorefrontSkeleton() {
  return (
    <div className="min-h-screen bg-obsidian text-ivory">
      <header className="border-b border-borderDark bg-obsidian/85">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="relative w-10 h-10 rounded-xl border border-gold/40 overflow-hidden bg-obsidian">
              <Image
                src="/logo.jpeg"
                alt="ROSSO STYLE"
                fill
                sizes="40px"
                className="object-cover"
                priority
              />
            </div>
            <div>
              <span className="block font-serif text-xl sm:text-2xl tracking-[0.26em] text-gold font-semibold leading-none">
                ROSSO
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="h-[1px] w-3.5 bg-gold/70" />
                <p className="text-[9px] tracking-[0.34em] text-gold/90 uppercase font-medium">
                  STYLE
                </p>
                <span className="h-[1px] w-3.5 bg-gold/70" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-7 min-h-[380px] sm:min-h-[500px] rounded-2xl border border-borderDark bg-charcoal animate-pulse" />
          <div className="lg:col-span-5 space-y-5 py-2">
            <div className="h-4 w-48 rounded bg-charcoal animate-pulse" />
            <div className="h-12 w-3/4 rounded bg-charcoal animate-pulse" />
            <div className="h-24 w-full rounded bg-charcoal animate-pulse" />
            <div className="h-14 w-full rounded-xl bg-charcoal animate-pulse" />
            <div className="h-14 w-full rounded-xl bg-charcoal animate-pulse" />
          </div>
        </div>
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<StorefrontSkeleton />}>
      <StorefrontLoader />
    </Suspense>
  );
}
