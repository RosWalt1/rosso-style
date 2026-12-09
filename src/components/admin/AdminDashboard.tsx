"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import type { ConsolidatedInventoryChange } from "@/lib/inventoryCommands";
import { supabase } from "@/lib/supabase";
import {
  SPECIAL_SIZES,
  STANDARD_SIZES,
  type InventoryItem,
  type ProductColor,
  type ShirtSize,
  type StoreConfig,
} from "@/types/store";
import { StockExpressConsole } from "./StockExpressConsole";

interface ToastItem {
  id: number;
  message: string;
  type: "success" | "warning";
}

function buildPhotoStoragePath(colorId: string, fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() || "jpg";
  return `${colorId}/${Date.now()}.${ext}`;
}

async function fetchAdminSnapshot() {
  const [configRes, colorsRes, invRes] = await Promise.all([
    supabase.from("store_config").select("*").limit(1).maybeSingle(),
    supabase
      .from("colors")
      .select("*")
      .order("sort_order", { ascending: true }),
    supabase.from("inventory").select("*"),
  ]);

  const errorMessage =
    configRes.error?.message ??
    colorsRes.error?.message ??
    invRes.error?.message ??
    null;

  return {
    config: (configRes.data as StoreConfig | null) ?? null,
    colors: (colorsRes.data ?? []) as ProductColor[],
    inventory: (invRes.data ?? []) as InventoryItem[],
    errorMessage,
  };
}

interface AdminDashboardProps {
  userEmail: string;
}

export function AdminDashboard({ userEmail }: AdminDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [storeConfig, setStoreConfig] = useState<StoreConfig | null>(null);
  const [colors, setColors] = useState<ProductColor[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);

  const [savingConfig, setSavingConfig] = useState(false);

  // Form Agregar Nuevo Color
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#2D4A3E");
  const [newColorStock, setNewColorStock] = useState<number>(5);
  const [addingColor, setAddingColor] = useState(false);

  const [uploadingColorId, setUploadingColorId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedSpecialColorId, setExpandedSpecialColorId] = useState<
    string | null
  >(null);

  const showToast = useCallback(
    (message: string, type: "success" | "warning" = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2800);
    },
    []
  );

  const applySnapshot = useCallback(
    (snapshot: Awaited<ReturnType<typeof fetchAdminSnapshot>>) => {
      if (snapshot.errorMessage) {
        showToast(snapshot.errorMessage, "warning");
        setLoading(false);
        return;
      }

      setStoreConfig(snapshot.config);
      setColors(snapshot.colors);
      setInventory(snapshot.inventory);
      setLoading(false);
    },
    [showToast]
  );

  const reloadData = useCallback(async () => {
    const snapshot = await fetchAdminSnapshot();
    applySnapshot(snapshot);
  }, [applySnapshot]);

  useEffect(() => {
    let active = true;
    void fetchAdminSnapshot().then((snapshot) => {
      if (!active) return;
      applySnapshot(snapshot);
    });
    return () => {
      active = false;
    };
  }, [applySnapshot]);

  const inventoryByKey = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const row of inventory) {
      map.set(`${row.color_id}:${row.size}`, row);
    }
    return map;
  }, [inventory]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  // Guardar store_config completo
  const handleSaveConfig = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!storeConfig) return;
    setSavingConfig(true);

    const { error } = await supabase
      .from("store_config")
      .update({
        product_title: storeConfig.product_title,
        product_subtitle: storeConfig.product_subtitle,
        product_description: storeConfig.product_description,
        pricing: storeConfig.pricing,
        wa1_name: storeConfig.wa1_name ?? "",
        wa1_phone: storeConfig.wa1_phone ?? "",
        wa2_name: storeConfig.wa2_name ?? "",
        wa2_phone: storeConfig.wa2_phone ?? "",
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeConfig.id);

    setSavingConfig(false);
    if (error) {
      showToast(`Error al guardar: ${error.message}`, "warning");
    } else {
      showToast("Cambios guardados y aplicados al catálogo", "success");
    }
  };

  const updateStandardPrice = (key: string, value: string) => {
    if (!storeConfig) return;
    const num = Math.max(0, Number(value) || 0);
    const nextStandard = {
      ...storeConfig.pricing.standard,
      [key]: num,
    };
    if (key === "p12" && num > 0) {
      nextStandard.bulkUnit = Math.round(num / 12);
    }
    setStoreConfig({
      ...storeConfig,
      pricing: {
        ...storeConfig.pricing,
        standard: nextStandard,
      },
    });
  };

  const updateSpecialPrice = (key: string, value: string) => {
    if (!storeConfig) return;
    const num = Math.max(0, Number(value) || 0);
    setStoreConfig({
      ...storeConfig,
      pricing: {
        ...storeConfig.pricing,
        special: {
          ...storeConfig.pricing.special,
          [key]: num,
        },
      },
    });
  };

  // Agregar nuevo color + crear automáticamente sus filas S a 5XL en inventory
  const handleAddColor = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = newColorName.trim();
    if (!name) return;

    setAddingColor(true);
    const maxSort = colors.reduce(
      (max, c) => Math.max(max, c.sort_order ?? 0),
      0
    );

    const { data: insertedColor, error: colorError } = await supabase
      .from("colors")
      .insert({
        name,
        hex_code: newColorHex.trim(),
        photo_url: "",
        sort_order: maxSort + 1,
      })
      .select()
      .single();

    if (colorError || !insertedColor) {
      setAddingColor(false);
      showToast(
        `Error al crear color: ${colorError?.message ?? "desconocido"}`,
        "warning"
      );
      return;
    }

    const initialStock = Math.max(0, Math.floor(Number(newColorStock) || 0));
    const stdStatus = initialStock > 0 ? "available" : "production";

    const newInvRows = [
      ...STANDARD_SIZES.map((size) => ({
        color_id: insertedColor.id as string,
        size,
        stock: initialStock,
        status: stdStatus,
      })),
      ...SPECIAL_SIZES.map((size) => ({
        color_id: insertedColor.id as string,
        size,
        stock: 0,
        status: "production",
      })),
    ];

    const { error: invError } = await supabase
      .from("inventory")
      .insert(newInvRows);

    setAddingColor(false);
    if (invError) {
      showToast(
        `Color creado, pero error en inventario: ${invError.message}`,
        "warning"
      );
    } else {
      setNewColorName("");
      showToast(`Color "${name}" agregado al catálogo`, "success");
    }
    await reloadData();
  };

  const handleDeleteColor = async (color: ProductColor) => {
    if (colors.length <= 1) {
      showToast(
        "Debe quedar al menos un color activo en el catálogo.",
        "warning"
      );
      setConfirmDeleteId(null);
      return;
    }

    const { error: invErr } = await supabase
      .from("inventory")
      .delete()
      .eq("color_id", color.id);

    if (invErr) {
      showToast(`Error al limpiar inventario: ${invErr.message}`, "warning");
      return;
    }

    const { error: colErr } = await supabase
      .from("colors")
      .delete()
      .eq("id", color.id);

    if (colErr) {
      showToast(`Error al eliminar color: ${colErr.message}`, "warning");
      return;
    }

    setConfirmDeleteId(null);
    showToast("Color eliminado del catálogo", "success");
    await reloadData();
  };

  const handlePhotoUpload = async (color: ProductColor, file: File) => {
    setUploadingColorId(color.id);
    const filePath = buildPhotoStoragePath(color.id, file.name);

    const { error: uploadErr } = await supabase.storage
      .from("product-photos")
      .upload(filePath, file, { upsert: true });

    if (uploadErr) {
      setUploadingColorId(null);
      showToast(`Error al subir foto: ${uploadErr.message}`, "warning");
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("product-photos").getPublicUrl(filePath);

    const { error: updateErr } = await supabase
      .from("colors")
      .update({ photo_url: publicUrl })
      .eq("id", color.id);

    setUploadingColorId(null);
    if (updateErr) {
      showToast(
        `Foto subida, pero falló guardar URL: ${updateErr.message}`,
        "warning"
      );
      return;
    }

    showToast(`Foto real cargada para el color ${color.name}`, "success");
    await reloadData();
  };

  const handleRemovePhoto = async (color: ProductColor) => {
    setUploadingColorId(color.id);
    const { error } = await supabase
      .from("colors")
      .update({ photo_url: "" })
      .eq("id", color.id);

    setUploadingColorId(null);
    if (error) {
      showToast(`No se pudo quitar la foto: ${error.message}`, "warning");
      return;
    }

    showToast(`Se restauró el mockup para ${color.name}`, "success");
    await reloadData();
  };

  // Actualizar stock o estado en tiempo real en Supabase
  const upsertInventoryRow = async (
    colorId: string,
    size: ShirtSize,
    stock: number,
    status: "available" | "production"
  ) => {
    const existing = inventoryByKey.get(`${colorId}:${size}`);
    const cleanStock = Math.max(0, Math.floor(stock));

    if (existing) {
      const { error } = await supabase
        .from("inventory")
        .update({ stock: cleanStock, status })
        .eq("id", existing.id);
      if (error) {
        showToast(`Error al actualizar ${size}: ${error.message}`, "warning");
        return false;
      }
    } else {
      const { error } = await supabase
        .from("inventory")
        .insert({ color_id: colorId, size, stock: cleanStock, status });
      if (error) {
        showToast(`Error al crear ${size}: ${error.message}`, "warning");
        return false;
      }
    }

    await reloadData();
    return true;
  };

  const handleStockChange = async (
    color: ProductColor,
    size: ShirtSize,
    rawValue: string
  ) => {
    const qty = Math.max(0, parseInt(rawValue, 10) || 0);
    const nextStatus = qty > 0 ? "available" : "production";

    // Actualización optimista inmediata
    setInventory((prev) =>
      prev.map((row) =>
        row.color_id === color.id && row.size === size
          ? { ...row, stock: qty, status: nextStatus }
          : row
      )
    );

    const ok = await upsertInventoryRow(color.id, size, qty, nextStatus);
    if (ok) {
      showToast(
        `Stock actualizado: ${color.name} (${size}) → ${qty} uds.`,
        "success"
      );
    }
  };

  const handleToggleVariantStatus = async (
    color: ProductColor,
    size: ShirtSize
  ) => {
    const current = inventoryByKey.get(`${color.id}:${size}`);
    const isAvail = current?.status === "available";
    const nextStatus: "available" | "production" = isAvail
      ? "production"
      : "available";
    const nextStock =
      nextStatus === "available" && (!current || current.stock === 0)
        ? 5
        : current?.stock ?? 0;

    const ok = await upsertInventoryRow(
      color.id,
      size,
      nextStock,
      nextStatus
    );
    if (ok) {
      showToast(
        `Estado cambiado a: ${
          nextStatus === "available" ? "Disponible" : "En Producción"
        }`,
        "success"
      );
    }
  };

  const handleToggleSpecialGroup = async (color: ProductColor) => {
    const currentlyActive = SPECIAL_SIZES.some((sz) => {
      const row = inventoryByKey.get(`${color.id}:${sz}`);
      return row?.status === "available";
    });

    const nextStatus: "available" | "production" = currentlyActive
      ? "production"
      : "available";
    const nextStock = currentlyActive ? 0 : 3;

    const results = await Promise.all(
      SPECIAL_SIZES.map((sz) => {
        const existing = inventoryByKey.get(`${color.id}:${sz}`);
        if (existing) {
          return supabase
            .from("inventory")
            .update({ stock: nextStock, status: nextStatus })
            .eq("id", existing.id);
        }
        return supabase.from("inventory").insert({
          color_id: color.id,
          size: sz,
          stock: nextStock,
          status: nextStatus,
        });
      })
    );

    const failed = results.find((r) => r.error);
    if (failed?.error) {
      showToast(
        `Error en tallas especiales: ${failed.error.message}`,
        "warning"
      );
      return;
    }

    await reloadData();
    showToast(
      `Tallas 3XL–5XL en ${color.name}: ${
        !currentlyActive ? "Disponibles (3 uds)" : "En Producción"
      }`,
      "success"
    );
  };

  const handleBatchInventoryUpdate = async (
    changes: ConsolidatedInventoryChange[]
  ): Promise<boolean> => {
    if (changes.length === 0) return false;

    const results = await Promise.all(
      changes.map((change) => {
        const existing = inventoryByKey.get(`${change.colorId}:${change.size}`);
        if (existing) {
          return supabase
            .from("inventory")
            .update({ stock: change.stock, status: change.status })
            .eq("id", existing.id);
        }
        return supabase.from("inventory").insert({
          color_id: change.colorId,
          size: change.size,
          stock: change.stock,
          status: change.status,
        });
      })
    );

    const failed = results.find((r) => r.error);
    if (failed?.error) {
      showToast(
        `Error al actualizar inventario en lote: ${failed.error.message}`,
        "warning"
      );
      return false;
    }

    // Actualización optimista inmediata del estado local de la tabla
    const changeMap = new Map(
      changes.map((c) => [`${c.colorId}:${c.size}`, c])
    );
    setInventory((prev) =>
      prev.map((row) => {
        const match = changeMap.get(`${row.color_id}:${row.size}`);
        return match
          ? { ...row, stock: match.stock, status: match.status }
          : row;
      })
    );

    await reloadData();
    showToast(
      `Inventario actualizado (${changes.length} ${
        changes.length === 1 ? "variante" : "variantes"
      })`,
      "success"
    );
    return true;
  };

  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-ivory selection:bg-gold selection:text-obsidian">
      {/* TOAST NOTIFICATION */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto bg-charcoal/95 backdrop-blur-md border px-4 py-3 rounded-xl shadow-2xl text-xs flex items-center gap-2.5 animate-fade-up ${
              toast.type === "warning"
                ? "border-amber-500/50 text-amber-200"
                : "border-gold/50 text-ivory"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                toast.type === "warning" ? "bg-amber-400" : "bg-gold"
              }`}
            />
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* HEADER MINIMALISTA */}
      <header className="sticky top-0 z-30 bg-obsidian/85 backdrop-blur-md border-b border-borderDark">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3.5 group">
            <div className="relative w-10 h-10 rounded-xl border border-gold/40 overflow-hidden bg-obsidian group-hover:border-gold transition-colors">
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
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center bg-charcoal border border-borderDark rounded-full p-1">
              <Link
                href="/"
                className="px-3 sm:px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition-all duration-300 text-warmGray hover:text-ivory"
              >
                Catálogo
              </Link>
              <span className="px-3 sm:px-4 py-1.5 rounded-full text-xs font-medium tracking-wide bg-gold text-obsidian flex items-center gap-1.5">
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <span>Admin</span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              title={userEmail}
              className="px-3 py-2 rounded-full border border-borderDark bg-charcoal text-[11px] font-medium text-warmGray hover:border-red-400/50 hover:text-red-300 transition-colors cursor-pointer"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      {/* PANEL ADMIN */}
      <section className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 animate-fade-up">
        {/* Encabezado Admin */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-borderDark">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-gold">
              Panel de Administración · {userEmail}
            </span>
            <h1 className="font-serif text-3xl text-ivory font-semibold mt-1">
              Control de Catálogo, Fotos e Inventario
            </h1>
            <p className="text-sm text-warmGray mt-1">
              Sube tus fotos reales por color, ajusta precios por pack y
              actualiza disponibilidad al instante.
            </p>
          </div>

          <Link
            href="/"
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl border border-gold/50 text-gold hover:bg-gold hover:text-obsidian text-xs font-semibold uppercase tracking-wider transition-all"
          >
            ← Ver Tienda Cliente
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 bg-charcoal border border-borderDark rounded-2xl p-10 text-center text-sm text-warmGray">
            Cargando datos desde Supabase...
          </div>
        ) : (
          <>
            {storeConfig && (
              <form onSubmit={handleSaveConfig}>
                {/* BLOQUE 1: Textos de la Ficha y Contactos WhatsApp */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-6">
                  {/* Edición de Textos del Modelo */}
                  <div className="bg-charcoal border border-borderDark rounded-2xl p-5 space-y-3">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-gold">
                      Textos del Producto
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-warmGray mb-1">
                          Nombre del Modelo
                        </label>
                        <input
                          type="text"
                          required
                          value={storeConfig.product_title}
                          onChange={(e) =>
                            setStoreConfig({
                              ...storeConfig,
                              product_title: e.target.value,
                            })
                          }
                          className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-warmGray mb-1">
                          Subtítulo / Tela
                        </label>
                        <input
                          type="text"
                          required
                          value={storeConfig.product_subtitle}
                          onChange={(e) =>
                            setStoreConfig({
                              ...storeConfig,
                              product_subtitle: e.target.value,
                            })
                          }
                          className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        Descripción de la Prenda
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={storeConfig.product_description}
                        onChange={(e) =>
                          setStoreConfig({
                            ...storeConfig,
                            product_description: e.target.value,
                          })
                        }
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                  </div>

                  {/* Configuración de Números WhatsApp */}
                  <div className="bg-charcoal border border-borderDark rounded-2xl p-5 space-y-3">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-gold">
                      Números de WhatsApp (Pedidos Directos)
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-obsidian border border-borderDark rounded-xl p-3">
                        <label className="block text-[11px] text-gold mb-1.5">
                          WhatsApp 1
                        </label>
                        <input
                          type="text"
                          placeholder="Nombre"
                          value={storeConfig.wa1_name ?? ""}
                          onChange={(e) =>
                            setStoreConfig({
                              ...storeConfig,
                              wa1_name: e.target.value,
                            })
                          }
                          className="w-full bg-charcoal border border-borderDark focus:border-gold rounded-lg px-2.5 py-1.5 text-ivory outline-none text-xs mb-2"
                        />
                        <input
                          type="text"
                          placeholder="59170000001"
                          value={storeConfig.wa1_phone ?? ""}
                          onChange={(e) =>
                            setStoreConfig({
                              ...storeConfig,
                              wa1_phone: e.target.value,
                            })
                          }
                          className="w-full bg-charcoal border border-borderDark focus:border-gold rounded-lg px-2.5 py-1.5 text-ivory outline-none text-xs font-mono"
                        />
                      </div>

                      <div className="bg-obsidian border border-borderDark rounded-xl p-3">
                        <label className="block text-[11px] text-gold mb-1.5">
                          WhatsApp 2
                        </label>
                        <input
                          type="text"
                          placeholder="Nombre"
                          value={storeConfig.wa2_name ?? ""}
                          onChange={(e) =>
                            setStoreConfig({
                              ...storeConfig,
                              wa2_name: e.target.value,
                            })
                          }
                          className="w-full bg-charcoal border border-borderDark focus:border-gold rounded-lg px-2.5 py-1.5 text-ivory outline-none text-xs mb-2"
                        />
                        <input
                          type="text"
                          placeholder="59170000002"
                          value={storeConfig.wa2_phone ?? ""}
                          onChange={(e) =>
                            setStoreConfig({
                              ...storeConfig,
                              wa2_phone: e.target.value,
                            })
                          }
                          className="w-full bg-charcoal border border-borderDark focus:border-gold rounded-lg px-2.5 py-1.5 text-ivory outline-none text-xs font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* BLOQUE 2: Tarifas por Volumen (Packs Estándar y Especiales) */}
                <div className="mt-5 bg-charcoal border border-borderDark rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-gold">
                      Configuración de Precios y Packs (Bs.)
                    </h2>
                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="btn-gold px-5 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {savingConfig ? "Guardando..." : "Guardar Configuración"}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-3">
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        1x (S–XXL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.standard.p1}
                        onChange={(e) => updateStandardPrice("p1", e.target.value)}
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        2x (S–XXL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.standard.p2 ?? 140}
                        onChange={(e) => updateStandardPrice("p2", e.target.value)}
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        3x (S–XXL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.standard.p3 ?? 200}
                        onChange={(e) => updateStandardPrice("p3", e.target.value)}
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        4x (S–XXL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.standard.p4 ?? 260}
                        onChange={(e) => updateStandardPrice("p4", e.target.value)}
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        5x (S–XXL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.standard.p5 ?? 325}
                        onChange={(e) => updateStandardPrice("p5", e.target.value)}
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        6x (S–XXL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.standard.p6 ?? 370}
                        onChange={(e) => updateStandardPrice("p6", e.target.value)}
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        7+ c/u (bulk)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.standard.bulkUnit ?? 60}
                        onChange={(e) =>
                          updateStandardPrice("bulkUnit", e.target.value)
                        }
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-warmGray mb-1">
                        12x (S–XXL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.standard.p12 ?? 720}
                        onChange={(e) =>
                          updateStandardPrice("p12", e.target.value)
                        }
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-amber-400 mb-1">
                        1x (3XL–5XL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.special.p1}
                        onChange={(e) => updateSpecialPrice("p1", e.target.value)}
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-amber-400 mb-1">
                        3x (3XL–5XL)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={storeConfig.pricing.special.p3 ?? 240}
                        onChange={(e) => updateSpecialPrice("p3", e.target.value)}
                        className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3 py-2 text-ivory outline-none text-xs"
                      />
                    </div>
                  </div>
                </div>
              </form>
            )}

            {/* BLOQUE 3: Agregar Nuevo Color */}
            <div className="mt-5 bg-charcoal border border-borderDark rounded-2xl p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gold mb-3">
                + Agregar Nuevo Color
              </h2>
              <form
                onSubmit={handleAddColor}
                className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
              >
                <div className="flex-1">
                  <label className="block text-xs text-warmGray mb-1">
                    Nombre del Color
                  </label>
                  <input
                    type="text"
                    required
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    placeholder="Ej. Verde Botella, Camel..."
                    className="w-full bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3.5 py-2 text-sm text-ivory outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-warmGray mb-1">
                    Tono
                  </label>
                  <div className="flex items-center gap-2 bg-obsidian border border-borderDark rounded-xl px-3 py-1.5 h-[38px]">
                    <input
                      type="color"
                      value={
                        /^#[0-9A-Fa-f]{6}$/.test(newColorHex)
                          ? newColorHex
                          : "#2D4A3E"
                      }
                      onChange={(e) => setNewColorHex(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-xs text-warmGray font-mono uppercase">
                      {newColorHex}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-warmGray mb-1">
                    Stock inicial (S–XXL)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newColorStock}
                    onChange={(e) =>
                      setNewColorStock(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full sm:w-28 bg-obsidian border border-borderDark focus:border-gold rounded-xl px-3.5 py-2 text-sm text-ivory outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingColor}
                  className="btn-gold px-6 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider h-[38px] cursor-pointer disabled:opacity-50"
                >
                  {addingColor ? "Creando..." : "Agregar"}
                </button>
              </form>
            </div>

            {/* CONSOLA / CHAT RÁPIDO DE INVENTARIO (STOCK EXPRESS) */}
            <StockExpressConsole
              colors={colors}
              inventoryMap={inventoryByKey}
              onApplyBatch={handleBatchInventoryUpdate}
              onWarning={(msg) => showToast(msg, "warning")}
            />

            {/* BLOQUE 4: Matriz de Inventario y Fotos por Color */}
            <div className="mt-5 bg-charcoal border border-borderDark rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-borderDark flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-ivory">
                    Fotos Reales e Inventario por Color y Talla
                  </h2>
                  <p className="text-xs text-warmGray mt-0.5">
                    Sube una foto real para cada color o gestiona el stock y
                    estado (
                    <span className="text-emerald-400">Disponible</span> /{" "}
                    <span className="text-amber-400">En Producción</span>).
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-borderDark bg-obsidian/60 text-[11px] uppercase tracking-wider text-warmGray">
                      <th className="py-3.5 px-4">Color y Foto Real</th>
                      <th className="py-3.5 px-2 text-center">S</th>
                      <th className="py-3.5 px-2 text-center">M</th>
                      <th className="py-3.5 px-2 text-center">L</th>
                      <th className="py-3.5 px-2 text-center">XL</th>
                      <th className="py-3.5 px-2 text-center">XXL</th>
                      <th className="py-3.5 px-2 text-center text-amber-400/90">
                        3XL–5XL
                      </th>
                      <th className="py-3.5 px-4 text-right">Eliminar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borderDark text-sm">
                    {colors.map((color) => {
                      const hasPhoto = Boolean(color.photo_url?.trim());
                      const isUploading = uploadingColorId === color.id;
                      const hasSpecialStock = SPECIAL_SIZES.some((sz) => {
                        const row = inventoryByKey.get(`${color.id}:${sz}`);
                        return row?.status === "available";
                      });
                      const isSpecialExpanded =
                        expandedSpecialColorId === color.id;

                      return (
                        <Fragment key={color.id}>
                          <tr className="hover:bg-obsidian/40 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                {hasPhoto ? (
                                  <Image
                                    src={color.photo_url}
                                    alt={color.name}
                                    width={40}
                                    height={40}
                                    unoptimized
                                    className="w-10 h-10 rounded-lg object-cover border border-gold/50 shrink-0"
                                  />
                                ) : (
                                  <span
                                    className="w-10 h-10 rounded-lg border border-white/25 shrink-0 flex items-center justify-center text-[9px] text-warmGray"
                                    style={{ backgroundColor: color.hex_code }}
                                  >
                                    SVG
                                  </span>
                                )}
                                <div>
                                  <p className="font-medium text-ivory text-xs sm:text-sm">
                                    {color.name}
                                  </p>
                                  <div className="flex items-center gap-2 mt-1">
                                    <label className="text-[10px] text-gold hover:underline cursor-pointer">
                                      {isUploading
                                        ? "Subiendo..."
                                        : hasPhoto
                                          ? "Cambiar foto"
                                          : "+ Subir foto"}
                                      <input
                                        type="file"
                                        accept="image/*"
                                        disabled={isUploading}
                                        className="hidden"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) {
                                            void handlePhotoUpload(color, file);
                                          }
                                          e.target.value = "";
                                        }}
                                      />
                                    </label>
                                    {hasPhoto && (
                                      <button
                                        type="button"
                                        disabled={isUploading}
                                        onClick={() =>
                                          void handleRemovePhoto(color)
                                        }
                                        className="text-[10px] text-red-400 hover:underline cursor-pointer"
                                      >
                                        Quitar
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {STANDARD_SIZES.map((sz) => {
                              const item = inventoryByKey.get(
                                `${color.id}:${sz}`
                              );
                              const stockVal = item?.stock ?? 0;
                              const isAvail = item?.status === "available";

                              return (
                                <td
                                  key={sz}
                                  className="py-3 px-1.5 text-center"
                                >
                                  <div className="inline-flex flex-col items-center gap-1 bg-obsidian border border-borderDark rounded-xl p-1.5 min-w-[76px]">
                                    <input
                                      type="number"
                                      min={0}
                                      value={stockVal}
                                      onChange={(e) =>
                                        void handleStockChange(
                                          color,
                                          sz,
                                          e.target.value
                                        )
                                      }
                                      aria-label={`Stock ${color.name} talla ${sz}`}
                                      className="w-12 bg-charcoal border border-borderDark focus:border-gold rounded px-1 py-0.5 text-center text-xs text-ivory outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleToggleVariantStatus(
                                          color,
                                          sz
                                        )
                                      }
                                      className={`w-full text-[9px] font-medium px-1.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                                        isAvail
                                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                          : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                      }`}
                                    >
                                      {isAvail ? "Disp." : "Prod."}
                                    </button>
                                  </div>
                                </td>
                              );
                            })}

                            {/* Celda Tallas Especiales 3XL–5XL */}
                            <td className="py-3 px-2 text-center">
                              <div className="inline-flex flex-col items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleSpecialGroup(color)
                                  }
                                  className={`text-[10px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                                    hasSpecialStock
                                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                      : "bg-obsidian text-amber-400/90 border-borderDark hover:border-amber-400/50"
                                  }`}
                                >
                                  {hasSpecialStock
                                    ? "3XL-5XL Activas"
                                    : "A Pedido"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSpecialColorId((curr) =>
                                      curr === color.id ? null : color.id
                                    )
                                  }
                                  className="text-[10px] text-warmGray hover:text-gold cursor-pointer"
                                >
                                  {isSpecialExpanded
                                    ? "Ocultar ▴"
                                    : "Editar 3XL–5XL ▾"}
                                </button>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              {confirmDeleteId === color.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteColor(color)}
                                    className="text-[11px] bg-red-500/80 hover:bg-red-500 text-white px-2.5 py-1.5 rounded-lg cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="text-[11px] border border-borderDark text-warmGray px-2 py-1.5 rounded-lg cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(color.id)}
                                  className="text-[11px] text-red-400 hover:text-red-300 hover:bg-red-500/10 px-2.5 py-1.5 rounded-lg border border-red-500/20 transition-colors cursor-pointer"
                                >
                                  Eliminar
                                </button>
                              )}
                            </td>
                          </tr>

                          {/* Sub-fila expandible para edición individual de 3XL, 4XL, 5XL */}
                          {isSpecialExpanded && (
                            <tr className="bg-obsidian/70">
                              <td colSpan={8} className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-3">
                                  <span className="text-[11px] uppercase tracking-wider text-amber-400">
                                    Tallas Especiales ({color.name}):
                                  </span>
                                  {SPECIAL_SIZES.map((sz) => {
                                    const item = inventoryByKey.get(
                                      `${color.id}:${sz}`
                                    );
                                    const stockVal = item?.stock ?? 0;
                                    const isAvail =
                                      item?.status === "available";

                                    return (
                                      <div
                                        key={sz}
                                        className="inline-flex items-center gap-2 bg-charcoal border border-borderDark rounded-xl px-2.5 py-1.5"
                                      >
                                        <span className="text-xs font-semibold text-amber-400">
                                          {sz}
                                        </span>
                                        <input
                                          type="number"
                                          min={0}
                                          value={stockVal}
                                          onChange={(e) =>
                                            void handleStockChange(
                                              color,
                                              sz,
                                              e.target.value
                                            )
                                          }
                                          aria-label={`Stock ${color.name} talla ${sz}`}
                                          className="w-12 bg-obsidian border border-borderDark focus:border-gold rounded px-1 py-0.5 text-center text-xs text-ivory outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleToggleVariantStatus(
                                              color,
                                              sz
                                            )
                                          }
                                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full cursor-pointer ${
                                            isAvail
                                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                              : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                          }`}
                                        >
                                          {isAvail ? "Disp." : "Prod."}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
