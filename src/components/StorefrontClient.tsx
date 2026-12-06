"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  calculateOrderSummary,
  calculateSelectionTotal,
} from "@/lib/pricing";
import {
  SPECIAL_SIZES,
  STANDARD_SIZES,
  type InventoryItem,
  type OrderItem,
  type ProductColor,
  type ShirtSize,
  type StoreConfig,
} from "@/types/store";
import { SizeGuideModal } from "./SizeGuideModal";
import { TShirtMockup } from "./TShirtMockup";

interface StorefrontClientProps {
  storeConfig: StoreConfig;
  colors: ProductColor[];
  inventory: InventoryItem[];
}

interface ToastItem {
  id: number;
  message: string;
  type: "success" | "warning";
}

function isSpecial(size: ShirtSize): boolean {
  return (SPECIAL_SIZES as readonly string[]).includes(size);
}

function getInventoryState(item: InventoryItem | undefined) {
  if (!item) {
    return {
      status: "production" as const,
      stock: 0,
      isAvailable: false,
    };
  }
  if (item.status === "available" && item.stock > 0) {
    return {
      status: "available" as const,
      stock: item.stock,
      isAvailable: true,
    };
  }
  return {
    status: "production" as const,
    stock: 0,
    isAvailable: false,
  };
}

export function StorefrontClient({
  storeConfig,
  colors,
  inventory,
}: StorefrontClientProps) {
  const sortedColors = useMemo(
    () => [...colors].sort((a, b) => a.sort_order - b.sort_order),
    [colors]
  );

  const [selectedColorId, setSelectedColorId] = useState<string>(
    sortedColors[0]?.id ?? ""
  );
  const [selectedSize, setSelectedSize] = useState<ShirtSize>("M");
  const [showSpecialSizes, setShowSpecialSizes] = useState<boolean>(false);
  const [quantity, setQuantity] = useState<number>(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState<boolean>(false);
  const [brokenPhotoUrls, setBrokenPhotoUrls] = useState<
    Record<string, boolean>
  >({});
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [orderDrawerOpen, setOrderDrawerOpen] = useState<boolean>(false);
  const [waPreview, setWaPreview] = useState<{
    recipientName: string;
    messageText: string;
    waUrl: string;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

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

  const selectedColor = useMemo(
    () =>
      sortedColors.find((c) => c.id === selectedColorId) ?? sortedColors[0],
    [sortedColors, selectedColorId]
  );

  const inventoryMap = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of inventory) {
      map.set(`${item.color_id}:${item.size}`, item);
    }
    return map;
  }, [inventory]);

  const selectedInventory = selectedColor
    ? inventoryMap.get(`${selectedColor.id}:${selectedSize}`)
    : undefined;
  const selectedAvailability = getInventoryState(selectedInventory);

  const effectiveQuantity = selectedAvailability.isAvailable
    ? Math.min(quantity, Math.max(1, selectedAvailability.stock))
    : quantity;

  const selectedIsSpecial = isSpecial(selectedSize);
  const unitPrice = selectedIsSpecial
    ? storeConfig.pricing.special.p1
    : storeConfig.pricing.standard.p1;
  const selectionTotal = calculateSelectionTotal(
    storeConfig.pricing,
    selectedIsSpecial,
    effectiveQuantity
  );

  const hasValidPhoto =
    Boolean(selectedColor?.photo_url?.trim()) &&
    !brokenPhotoUrls[selectedColor?.photo_url ?? ""];

  const orderSummary = useMemo(
    () => calculateOrderSummary(storeConfig.pricing, orderItems),
    [storeConfig.pricing, orderItems]
  );

  const handleSelectColor = (colorId: string) => {
    setSelectedColorId(colorId);
    setQuantity(1);
  };

  const handleSelectSize = (size: ShirtSize) => {
    setSelectedSize(size);
    setQuantity(1);
  };

  const handleChangeQty = (delta: number) => {
    const maxStock = selectedAvailability.isAvailable
      ? selectedAvailability.stock
      : 24;
    const nextQty = effectiveQuantity + delta;
    if (nextQty >= 1 && nextQty <= maxStock) {
      setQuantity(nextQty);
    } else if (nextQty > maxStock && selectedAvailability.isAvailable) {
      showToast(
        `Solo hay ${maxStock} unidades disponibles en esta talla.`,
        "warning"
      );
    }
  };

  const handleAddToCart = () => {
    if (!selectedColor) return;
    const isProduction = !selectedAvailability.isAvailable;
    const key = `${selectedColor.id}:${selectedSize}`;

    setOrderItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        const maxAllowed = isProduction ? 30 : selectedAvailability.stock;
        const nextQty = Math.min(
          existing.quantity + effectiveQuantity,
          maxAllowed
        );
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: nextQty } : item
        );
      }
      return [
        ...prev,
        {
          key,
          colorId: selectedColor.id,
          colorName: selectedColor.name,
          hexCode: selectedColor.hex_code,
          size: selectedSize,
          isSpecialSize: selectedIsSpecial,
          quantity: effectiveQuantity,
          status: isProduction ? "production" : "available",
        },
      ];
    });

    showToast(
      `Agregado: ${effectiveQuantity}x Polera ${selectedColor.name} (Talla ${selectedSize})`,
      "success"
    );
  };

  const handleOrderItemQty = (key: string, delta: number) => {
    const target = orderItems.find((i) => i.key === key);
    if (!target) return;

    const inv = inventoryMap.get(key);
    const state = getInventoryState(inv);
    const maxStock = target.status === "production" ? 30 : Math.max(1, state.stock);
    const next = target.quantity + delta;

    if (next <= 0) {
      setOrderItems((prev) => prev.filter((item) => item.key !== key));
      return;
    }

    if (next > maxStock) {
      showToast(`Máximo ${maxStock} unidades disponibles.`, "warning");
      return;
    }

    setOrderItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: next } : item))
    );
  };

  const handleRemoveOrderItem = (key: string) => {
    setOrderItems((prev) => prev.filter((item) => item.key !== key));
  };

  const initiateWhatsAppOrder = (contactIndex: 1 | 2) => {
    if (orderItems.length === 0) return;

    const recipientName =
      contactIndex === 1
        ? storeConfig.wa1_name || "Asesor 1"
        : storeConfig.wa2_name || "Asesor 2";
    const phone =
      contactIndex === 1
        ? storeConfig.wa1_phone || "59170000001"
        : storeConfig.wa2_phone || "59170000002";

    const lines: string[] = [
      `Hola *${recipientName}* 👋, quiero realizar el siguiente pedido en *ROSSO STYLE*:`,
      ``,
      `*Modelo:* ${storeConfig.product_title} (${storeConfig.product_subtitle})`,
      ``,
      `*Detalle de prendas:*`,
    ];

    orderItems.forEach((item, idx) => {
      const statusTag =
        item.status === "production" ? " _(En Producción / A pedido)_" : "";
      lines.push(
        `${idx + 1}. *${item.quantity}x* ${item.colorName} — Talla *${item.size}*${statusTag}`
      );
    });

    lines.push(``);
    lines.push(`*Resumen de Tarifas Aplicadas:*`);
    if (orderSummary.standard.units > 0) {
      lines.push(
        `• Tallas S–XXL (${orderSummary.standard.units} uds): ${orderSummary.standard.rateLabel}`
      );
    }
    if (orderSummary.special.units > 0) {
      lines.push(
        `• Tallas Especiales 3XL–5XL (${orderSummary.special.units} uds): ${orderSummary.special.rateLabel}`
      );
    }
    if (orderSummary.totalSavings > 0) {
      lines.push(`• Ahorro por Pack: *Bs. ${orderSummary.totalSavings}*`);
    }

    lines.push(``);
    lines.push(`*Total prendas:* ${orderSummary.totalUnits}`);
    lines.push(`*TOTAL A PAGAR:* *Bs. ${orderSummary.totalAmount}*`);
    lines.push(``);
    lines.push(`Quedo atento para coordinar el pago y entrega. ¡Gracias!`);

    const messageText = lines.join("\n");
    const cleanPhone = phone.replace(/\D/g, "");
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
      messageText
    )}`;

    setOrderDrawerOpen(false);
    setWaPreview({ recipientName, messageText, waUrl });
  };

  const handleCopyWaMessage = async () => {
    if (!waPreview) return;
    try {
      await navigator.clipboard.writeText(waPreview.messageText);
      showToast("Detalle del pedido copiado al portapapeles", "success");
    } catch {
      showToast("No se pudo copiar automáticamente", "warning");
    }
  };

  const std = storeConfig.pricing.standard;
  const spc = storeConfig.pricing.special;
  const p12Display =
    typeof std.p12 === "number"
      ? std.p12
      : 12 * (std.bulkUnit ?? 60);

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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          {/* Logo Marca usando /logo.jpeg */}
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

          {/* Controles Derecha: Switcher + Bolsa */}
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="flex items-center bg-charcoal border border-borderDark rounded-full p-1">
              <span className="px-3 sm:px-4 py-1.5 rounded-full text-xs font-medium tracking-wide bg-gold text-obsidian">
                Catálogo
              </span>
              <Link
                href="/admin"
                className="px-3 sm:px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition-all duration-300 text-warmGray hover:text-ivory flex items-center gap-1.5"
              >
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
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setOrderDrawerOpen(true)}
              aria-label="Abrir bolsa de pedido"
              className="relative p-2.5 rounded-full bg-charcoal border border-borderDark hover:border-gold/60 text-ivory transition-all duration-300 group cursor-pointer"
            >
              <svg
                className="w-5 h-5 text-ivory group-hover:text-gold transition-colors"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.6"
                  d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                />
              </svg>
              <span
                className={`absolute -top-1 -right-1 w-5 h-5 rounded-full bg-gold text-obsidian text-[11px] font-bold flex items-center justify-center transition-transform duration-300 ${
                  orderSummary.totalUnits > 0 ? "scale-100" : "scale-0"
                }`}
              >
                {orderSummary.totalUnits}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* VISTA TIENDA CLIENTE */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* COLUMNA IZQUIERDA: Visualizador de Polera (7 cols) */}
          <div className="lg:col-span-7 animate-fade-up">
            <div className="relative bg-charcoal border border-borderDark rounded-2xl p-6 sm:p-10 flex flex-col items-center justify-center overflow-hidden min-h-[380px] sm:min-h-[500px]">
              {/* Halo sutil dorado detrás de la prenda */}
              <div className="absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-gold/5 blur-3xl pointer-events-none" />

              {/* Etiqueta Superior Flotante */}
              <div className="w-full flex items-center justify-between z-10 mb-2">
                <span className="text-[11px] uppercase tracking-[0.22em] text-gold border border-gold/30 bg-gold/5 px-3 py-1 rounded-full">
                  Algodón Peruano · 210G 20/1
                </span>
                <span className="text-xs text-warmGray tracking-wider uppercase font-medium">
                  {selectedColor?.name ?? "Negro"}
                </span>
              </div>

              {/* Contenedor Visual: Foto Real (si existe) o Mockup SVG Dinámico */}
              <div className="relative w-full max-w-[340px] sm:max-w-[390px] my-4 z-10 flex items-center justify-center min-h-[320px] sm:min-h-[370px]">
                {hasValidPhoto && selectedColor ? (
                  <Image
                    src={selectedColor.photo_url}
                    alt={`${storeConfig.product_title} - ${selectedColor.name}`}
                    width={390}
                    height={390}
                    unoptimized
                    className="w-full h-[340px] sm:h-[390px] object-cover rounded-xl border border-gold/30 shadow-[0_22px_35px_rgba(0,0,0,0.85)] transition-all duration-500"
                    onError={() =>
                      setBrokenPhotoUrls((prev) => ({
                        ...prev,
                        [selectedColor.photo_url]: true,
                      }))
                    }
                  />
                ) : (
                  <TShirtMockup
                    hexCode={selectedColor?.hex_code ?? "#111111"}
                    colorName={selectedColor?.name ?? "Negro"}
                  />
                )}
              </div>

              {/* Pie del visualizador: Detalles de confección */}
              <div className="w-full pt-4 border-t border-borderDark/80 flex flex-wrap items-center justify-between gap-2 text-xs text-warmGray z-10">
                <span>{storeConfig.product_subtitle}</span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="text-gold hover:text-gold-light underline underline-offset-4 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.6"
                      d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3"
                    />
                  </svg>
                  Ver Medidas Regular Fit
                </button>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: Configurador de Compra (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-5 animate-fade-up-delay">
            {/* Encabezado Producto y Tabla de Precios por Pack */}
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-gold mb-1.5">
                {storeConfig.product_subtitle}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl text-ivory font-semibold tracking-tight leading-tight">
                {storeConfig.product_title}
              </h1>

              {/* Precio unitario activo */}
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-2xl sm:text-3xl font-light text-gold tracking-wide">
                  Bs. {unitPrice}
                </span>
                <span className="text-xs text-warmGray">
                  {selectedIsSpecial
                    ? "Tarifa Talla Especial (3XL – 5XL)"
                    : "Precio unitario (Tallas S – XXL)"}
                </span>
              </div>

              <p className="mt-2.5 text-sm text-warmGray leading-relaxed">
                {storeConfig.product_description}
              </p>

              {/* Badges de Precios por Volumen / Pack */}
              <div className="mt-4 bg-charcoal border border-borderDark rounded-xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-gold font-semibold">
                    Tarifas por Cantidad (Combina colores y tallas)
                  </span>
                </div>

                {!selectedIsSpecial ? (
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="bg-obsidian border border-borderDark rounded-lg py-1.5 px-1">
                      <span className="block text-[10px] text-warmGray">
                        1 unid.
                      </span>
                      <strong className="text-xs text-ivory font-semibold">
                        {std.p1} Bs
                      </strong>
                    </div>
                    <div className="bg-obsidian border border-gold/30 rounded-lg py-1.5 px-1">
                      <span className="block text-[10px] text-gold">
                        3 unid.
                      </span>
                      <strong className="text-xs text-ivory font-semibold">
                        {std.p3 ?? std.p1 * 3} Bs
                      </strong>
                    </div>
                    <div className="bg-obsidian border border-gold/30 rounded-lg py-1.5 px-1">
                      <span className="block text-[10px] text-gold">
                        6 unid.
                      </span>
                      <strong className="text-xs text-ivory font-semibold">
                        {std.p6 ?? std.p1 * 6} Bs
                      </strong>
                    </div>
                    <div className="bg-obsidian border border-gold/40 rounded-lg py-1.5 px-1">
                      <span className="block text-[10px] text-gold">
                        12 unid.
                      </span>
                      <strong className="text-xs text-ivory font-semibold">
                        {p12Display} Bs
                      </strong>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="bg-obsidian border border-amber-500/30 rounded-lg py-1.5 px-2">
                      <span className="block text-[10px] text-amber-400">
                        1 unid. (3XL–5XL)
                      </span>
                      <strong className="text-xs text-ivory font-semibold">
                        {spc.p1} Bs
                      </strong>
                    </div>
                    <div className="bg-obsidian border border-amber-500/40 rounded-lg py-1.5 px-2">
                      <span className="block text-[10px] text-amber-400">
                        Pack 3 (3XL–5XL)
                      </span>
                      <strong className="text-xs text-ivory font-semibold">
                        {spc.p3 ?? spc.p1 * 3} Bs
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <hr className="border-borderDark" />

            {/* 1. SELECTOR DE COLOR */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs uppercase tracking-[0.18em] text-warmGray font-medium">
                  1. Color:{" "}
                  <strong className="text-ivory font-semibold ml-1">
                    {selectedColor?.name}
                  </strong>
                </span>
                <span className="text-[11px] text-warmGray">
                  {sortedColors.length} tonos disponibles
                </span>
              </div>

              <div className="flex flex-wrap gap-3">
                {sortedColors.map((color) => {
                  const isSelected = color.id === selectedColor?.id;
                  const hasAnyAvailable = STANDARD_SIZES.some((sz) => {
                    const inv = inventoryMap.get(`${color.id}:${sz}`);
                    return inv?.status === "available" && inv.stock > 0;
                  });

                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => handleSelectColor(color.id)}
                      aria-label={`Color ${color.name}`}
                      aria-pressed={isSelected}
                      title={`${color.name}${hasAnyAvailable ? "" : " (En Producción)"}`}
                      className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer ${
                        isSelected
                          ? "ring-2 ring-gold ring-offset-2 ring-offset-obsidian scale-110"
                          : "ring-1 ring-white/25 hover:scale-105"
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-full block border border-black/30"
                        style={{ backgroundColor: color.hex_code }}
                      />
                      {!hasAnyAvailable && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-500 border-2 border-obsidian"
                          title="En Producción"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. SELECTOR DE TALLA (Estándar S-XXL + Especiales 3XL-5XL) */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs uppercase tracking-[0.18em] text-warmGray font-medium">
                  2. Talla:{" "}
                  <strong className="text-ivory font-semibold ml-1">
                    {selectedSize}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="text-xs text-gold hover:underline cursor-pointer"
                >
                  Tabla de Medidas →
                </button>
              </div>

              {/* Tallas Regulares S a XXL */}
              <div className="grid grid-cols-5 gap-2">
                {STANDARD_SIZES.map((sz) => {
                  const inv = selectedColor
                    ? inventoryMap.get(`${selectedColor.id}:${sz}`)
                    : undefined;
                  const state = getInventoryState(inv);
                  const isSelected = selectedSize === sz;

                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleSelectSize(sz)}
                      aria-pressed={isSelected}
                      className={`py-2.5 px-1.5 rounded-xl border text-center transition-all duration-200 flex flex-col items-center justify-center cursor-pointer ${
                        isSelected
                          ? "border-gold bg-gold/10 text-ivory shadow-[0_0_15px_rgba(212,175,55,0.15)]"
                          : "border-borderDark bg-charcoal text-warmGray hover:border-white/30 hover:text-ivory"
                      }`}
                    >
                      <span
                        className={`text-xs sm:text-sm font-semibold ${
                          isSelected ? "text-gold" : ""
                        }`}
                      >
                        {sz}
                      </span>
                      <span
                        className={`text-[10px] mt-0.5 ${
                          state.isAvailable
                            ? "text-emerald-400"
                            : "text-amber-400/90"
                        }`}
                      >
                        {state.isAvailable ? `${state.stock} disp.` : "En prod."}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Toggle / Sección Tallas Especiales (3XL, 4XL, 5XL) */}
              <div className="mt-3 pt-2.5 border-t border-borderDark/70">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] text-warmGray flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-gold" />
                    Tallas Especiales (3XL – 5XL · Tarifa diferenciada)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSpecialSizes((prev) => !prev)}
                    aria-expanded={showSpecialSizes}
                    className="text-[11px] text-gold hover:text-gold-light underline cursor-pointer"
                  >
                    {showSpecialSizes ? "Ocultar" : "Mostrar"}
                  </button>
                </div>

                {showSpecialSizes && (
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {SPECIAL_SIZES.map((sz) => {
                      const inv = selectedColor
                        ? inventoryMap.get(`${selectedColor.id}:${sz}`)
                        : undefined;
                      const state = getInventoryState(inv);
                      const isSelected = selectedSize === sz;

                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => handleSelectSize(sz)}
                          aria-pressed={isSelected}
                          className={`py-2 px-2 rounded-xl border text-center transition-all duration-200 flex flex-col items-center justify-center cursor-pointer ${
                            isSelected
                              ? "border-amber-400 bg-amber-500/10 text-ivory"
                              : "border-borderDark bg-charcoal text-warmGray hover:border-white/30 hover:text-ivory"
                          }`}
                        >
                          <span
                            className={`text-xs font-semibold ${
                              isSelected ? "text-amber-400" : ""
                            }`}
                          >
                            {sz}
                          </span>
                          <span
                            className={`text-[10px] mt-0.5 ${
                              state.isAvailable
                                ? "text-emerald-400"
                                : "text-amber-400/90"
                            }`}
                          >
                            {state.isAvailable
                              ? `${state.stock} disp.`
                              : "En prod."}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* BANNER DE ESTADO DE DISPONIBILIDAD EN TIEMPO REAL */}
            {selectedAvailability.isAvailable ? (
              <div className="rounded-xl p-3.5 border border-emerald-500/25 bg-emerald-500/5 flex items-center justify-between transition-all duration-300">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <div>
                    <p className="text-xs font-semibold text-emerald-300">
                      Disponible para entrega inmediata
                    </p>
                    <p className="text-[11px] text-warmGray">
                      Stock en talla {selectedSize}:{" "}
                      <strong className="text-ivory">
                        {selectedAvailability.stock} unidades
                      </strong>
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl p-3.5 border border-amber-500/30 bg-amber-500/10 flex items-center justify-between transition-all duration-300">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                  <div>
                    <p className="text-xs font-semibold text-amber-300">
                      {selectedIsSpecial
                        ? "Confección Especial a Pedido"
                        : "En Producción (Sin stock inmediato)"}
                    </p>
                    <p className="text-[11px] text-warmGray">
                      Añádela a tu lista para coordinar confección y fecha por
                      WhatsApp.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 3. CANTIDAD Y BOTÓN AGREGAR AL PEDIDO */}
            <div className="pt-1 flex flex-col sm:flex-row gap-3">
              <div className="flex items-center justify-between bg-charcoal border border-borderDark rounded-xl px-3 py-2.5 sm:w-36">
                <button
                  type="button"
                  onClick={() => handleChangeQty(-1)}
                  aria-label="Disminuir cantidad"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-warmGray hover:text-ivory hover:bg-graphite transition-colors text-lg cursor-pointer"
                >
                  −
                </button>
                <span className="font-medium text-ivory text-base select-none tabular-nums">
                  {effectiveQuantity}
                </span>
                <button
                  type="button"
                  onClick={() => handleChangeQty(1)}
                  aria-label="Aumentar cantidad"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-warmGray hover:text-ivory hover:bg-graphite transition-colors text-lg cursor-pointer"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                className={
                  selectedAvailability.isAvailable
                    ? "flex-1 btn-gold font-semibold text-xs sm:text-sm uppercase tracking-[0.14em] py-3.5 px-5 rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                    : "flex-1 bg-charcoal hover:bg-graphite border border-amber-500/50 text-amber-300 font-semibold text-xs sm:text-sm uppercase tracking-[0.12em] py-3.5 px-5 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                }
              >
                <span>
                  {selectedAvailability.isAvailable
                    ? "Agregar al Pedido"
                    : "Reservar en Producción"}
                </span>
                <span className="text-xs font-normal opacity-85">
                  (Bs. {selectionTotal})
                </span>
              </button>
            </div>

            {/* Resumen rápido de carrito si ya tiene ítems */}
            {orderSummary.totalUnits > 0 && (
              <div className="bg-charcoal/90 border border-gold/30 rounded-xl p-3.5 flex items-center justify-between">
                <div className="text-xs">
                  <span className="text-warmGray">Bolsa:</span>
                  <strong className="text-gold mx-1">
                    {orderSummary.totalUnits}{" "}
                    {orderSummary.totalUnits === 1 ? "polera" : "poleras"}
                  </strong>
                  <span className="text-ivory font-medium">
                    (Bs. {orderSummary.totalAmount})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOrderDrawerOpen(true)}
                  className="text-xs font-semibold text-gold hover:text-gold-light uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                >
                  Ver Pedido →
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* FOOTER MINIMALISTA */}
      <footer className="border-t border-borderDark py-6 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-warmGray">
          <p className="tracking-[0.24em] uppercase text-gold/80 text-center">
            ROSSO STYLE · Poleras Básicas de Algodón Peruano
          </p>
          <Link
            href="/admin"
            className="text-[11px] tracking-wider text-warmGray/70 hover:text-gold transition-colors"
          >
            Administración
          </Link>
        </div>
      </footer>

      {/* MODAL GUÍA DE MEDIDAS */}
      <SizeGuideModal
        isOpen={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
      />

      {/* DRAWER LATERAL: RESUMEN DE PEDIDO Y DESCUENTOS PACK */}
      <div
        onClick={() => setOrderDrawerOpen(false)}
        className={`fixed inset-0 bg-black/75 backdrop-blur-xs z-40 transition-opacity duration-300 ${
          orderDrawerOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Tu Pedido"
        className={`fixed top-0 right-0 h-full w-full max-w-md bg-charcoal border-l border-borderDark z-50 transform transition-transform duration-300 ease-out flex flex-col ${
          orderDrawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="p-5 border-b border-borderDark flex items-center justify-between">
          <div>
            <h3 className="font-serif text-2xl text-ivory font-semibold">
              Tu Pedido
            </h3>
            <p className="text-xs text-warmGray">
              Los descuentos por pack se aplican automáticamente
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOrderDrawerOpen(false)}
            aria-label="Cerrar pedido"
            className="p-2 rounded-full hover:bg-graphite text-warmGray hover:text-ivory transition-colors cursor-pointer"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Lista de Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {orderItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full bg-obsidian border border-borderDark flex items-center justify-center text-warmGray mb-3">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.5"
                    d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                  />
                </svg>
              </div>
              <p className="text-sm text-ivory font-medium">
                Tu bolsa está vacía
              </p>
              <p className="text-xs text-warmGray mt-1 max-w-[230px]">
                Combina colores y tallas para aprovechar los precios por pack
                (3x, 6x, 12x).
              </p>
            </div>
          ) : (
            orderItems.map((item) => {
              const special = isSpecial(item.size);
              const isProd = item.status === "production";
              return (
                <div
                  key={item.key}
                  className="bg-obsidian border border-borderDark rounded-xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-8 h-8 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: item.hexCode }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ivory truncate">
                        Polera · {item.colorName}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`text-[11px] bg-charcoal border border-borderDark px-2 py-0.5 rounded font-medium ${
                            special ? "text-amber-400" : "text-gold"
                          }`}
                        >
                          Talla {item.size}
                        </span>
                        {isProd ? (
                          <span className="text-[10px] text-amber-400">
                            En Producción
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-400">
                            Stock listo
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center bg-charcoal border border-borderDark rounded-lg">
                      <button
                        type="button"
                        onClick={() => handleOrderItemQty(item.key, -1)}
                        className="px-2 py-1 text-xs text-warmGray hover:text-ivory cursor-pointer"
                      >
                        −
                      </button>
                      <span className="px-1.5 text-xs font-semibold text-ivory tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOrderItemQty(item.key, 1)}
                        className="px-2 py-1 text-xs text-warmGray hover:text-ivory cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveOrderItem(item.key)}
                      title="Eliminar"
                      className="text-warmGray hover:text-red-400 p-1 cursor-pointer"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.6"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Drawer */}
        {orderItems.length > 0 && (
          <div className="p-5 border-t border-borderDark bg-obsidian space-y-3.5">
            <div className="bg-charcoal border border-borderDark rounded-xl p-3 text-xs space-y-1.5">
              {orderSummary.standard.units > 0 && (
                <div className="flex justify-between gap-2 text-warmGray">
                  <span>
                    Tallas S–XXL ({orderSummary.standard.units} uds):
                  </span>
                  <span className="text-ivory text-right">
                    {orderSummary.standard.rateLabel}
                  </span>
                </div>
              )}
              {orderSummary.special.units > 0 && (
                <div className="flex justify-between gap-2 text-amber-400/90">
                  <span>
                    Tallas 3XL–5XL ({orderSummary.special.units} uds):
                  </span>
                  <span className="text-right">
                    {orderSummary.special.rateLabel}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-sm text-warmGray">Total a Pagar</span>
              <div className="text-right">
                <span className="font-serif text-2xl text-gold font-semibold">
                  Bs. {orderSummary.totalAmount}
                </span>
                {orderSummary.totalSavings > 0 && (
                  <p className="text-[11px] text-emerald-400">
                    ¡Ahorraste Bs. {orderSummary.totalSavings} con tarifa pack!
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-[11px] uppercase tracking-[0.18em] text-warmGray text-center">
                Enviar pedido directo por WhatsApp a:
              </p>

              {/* Botón WhatsApp 1 */}
              <button
                type="button"
                onClick={() => initiateWhatsAppOrder(1)}
                className="w-full btn-gold py-3 px-4 rounded-xl font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824z" />
                </svg>
                <span>
                  Ordenar con {storeConfig.wa1_name ?? "Carlos"}
                </span>
              </button>

              {/* Botón WhatsApp 2 */}
              <button
                type="button"
                onClick={() => initiateWhatsAppOrder(2)}
                className="w-full bg-charcoal hover:bg-graphite border border-gold/50 text-ivory py-3 px-4 rounded-xl font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all cursor-pointer"
              >
                <svg
                  className="w-4 h-4 text-gold fill-current"
                  viewBox="0 0 24 24"
                >
                  <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824z" />
                </svg>
                <span>
                  Ordenar con {storeConfig.wa2_name ?? "Mateo"}
                </span>
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* MODAL: VISTA PREVIA MENSAJE WHATSAPP */}
      {waPreview && (
        <div
          onClick={() => setWaPreview(null)}
          className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa mensaje WhatsApp"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-charcoal border border-gold/40 rounded-2xl max-w-md w-full p-6 relative animate-fade-up"
          >
            <button
              type="button"
              onClick={() => setWaPreview(null)}
              aria-label="Cerrar vista previa WhatsApp"
              className="absolute top-4 right-4 text-warmGray hover:text-ivory cursor-pointer"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.8"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>

            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs uppercase tracking-widest text-gold font-semibold">
                Listo para enviar a WhatsApp
              </span>
            </div>

            <h3 className="font-serif text-2xl text-ivory font-semibold">
              Pedido para{" "}
              <span className="text-gold">{waPreview.recipientName}</span>
            </h3>
            <p className="text-xs text-warmGray mt-1">
              Se abrirá el chat directo con el detalle completo de tu selección:
            </p>

            <div className="my-4 bg-[#0B141A] border border-emerald-900/50 rounded-xl p-4 text-xs text-ivory/90 font-mono whitespace-pre-line leading-relaxed max-h-60 overflow-y-auto">
              {waPreview.messageText}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 mt-4">
              <a
                href={waPreview.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs uppercase tracking-wider py-3 px-4 rounded-xl text-center transition-colors"
              >
                Abrir WhatsApp Ahora ↗
              </a>
              <button
                type="button"
                onClick={() => void handleCopyWaMessage()}
                className="px-4 py-3 rounded-xl border border-borderDark hover:border-gold text-xs text-ivory transition-colors cursor-pointer"
              >
                Copiar Texto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
