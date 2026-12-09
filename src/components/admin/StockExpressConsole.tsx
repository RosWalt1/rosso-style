"use client";

import { useMemo, useRef, useState } from "react";
import {
  parseInventoryCommands,
  type ConsolidatedInventoryChange,
} from "@/lib/inventoryCommands";
import type { InventoryItem, ProductColor } from "@/types/store";

interface StockExpressConsoleProps {
  colors: ProductColor[];
  inventoryMap: Map<string, InventoryItem>;
  onApplyBatch: (changes: ConsolidatedInventoryChange[]) => Promise<boolean>;
  onWarning: (message: string) => void;
}

export function StockExpressConsole({
  colors,
  inventoryMap,
  onApplyBatch,
  onWarning,
}: StockExpressConsoleProps) {
  const [commandInput, setCommandInput] = useState("");
  const [applying, setApplying] = useState(false);
  const [previewHighlighted, setPreviewHighlighted] = useState(false);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const parsed = useMemo(
    () => parseInventoryCommands(commandInput, colors, inventoryMap),
    [commandInput, colors, inventoryMap]
  );

  const hasContent = commandInput.trim().length > 0;
  const hasPreviewItems = parsed.results.length > 0;
  const canApply = parsed.consolidatedChanges.length > 0 && !applying;

  const handlePreviewOrAnalyze = () => {
    if (!hasContent) {
      onWarning("Escribe al menos un comando (ej. +6 M Azul Marino).");
      textareaRef.current?.focus();
      return;
    }

    setPreviewHighlighted(true);
    window.setTimeout(() => setPreviewHighlighted(false), 900);
    previewRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleConfirmApply = async () => {
    if (!canApply) return;
    setApplying(true);
    const ok = await onApplyBatch(parsed.consolidatedChanges);
    setApplying(false);
    if (ok) {
      setCommandInput("");
    }
  };

  return (
    <div className="mt-5 bg-charcoal border border-borderDark rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-gold" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gold">
              Actualización Rápida por Comandos (Stock Express)
            </h2>
          </div>
          <p className="text-xs text-warmGray mt-1">
            Usa <code className="text-ivory">+N</code> para sumar,{" "}
            <code className="text-ivory">-N</code> para restar o{" "}
            <code className="text-ivory">=N</code> para fijar stock exacto.
            Separa múltiples movimientos con comas, punto y coma o saltos de
            línea.
          </p>
        </div>

        {hasContent && (
          <button
            type="button"
            onClick={() => setCommandInput("")}
            className="self-start sm:self-auto text-[11px] text-warmGray hover:text-ivory border border-borderDark rounded-lg px-3 py-1.5 transition-colors cursor-pointer"
          >
            Limpiar
          </button>
        )}
      </div>

      {/* Campo de texto + Botón Previsualizar / Aplicar */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch">
        <textarea
          ref={textareaRef}
          rows={2}
          value={commandInput}
          onChange={(e) => setCommandInput(e.target.value)}
          placeholder="Ej: +6 M Azul Marino, -1 S Blanco, -2 L Negro, =0 XL Vino"
          aria-label="Comandos rápidos de inventario"
          className="flex-1 bg-obsidian border border-borderDark focus:border-gold rounded-xl px-4 py-3 text-sm text-ivory placeholder:text-warmGray/45 outline-none resize-y min-h-[68px] font-mono"
        />

        <button
          type="button"
          onClick={handlePreviewOrAnalyze}
          disabled={applying}
          className="btn-gold px-6 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider shrink-0 lg:self-start lg:h-[68px] cursor-pointer disabled:opacity-50"
        >
          Previsualizar / Aplicar
        </button>
      </div>

      {/* Vista Previa en Vivo */}
      {hasPreviewItems && (
        <div
          ref={previewRef}
          className={`bg-obsidian border rounded-xl p-4 space-y-3 transition-colors duration-300 ${
            previewHighlighted ? "border-gold" : "border-borderDark"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderDark pb-2.5">
            <span className="text-[11px] uppercase tracking-[0.18em] text-gold font-semibold">
              Vista previa de movimientos ({parsed.validCommands.length} válidos
              {parsed.errors.length > 0
                ? ` · ${parsed.errors.length} por revisar`
                : ""}
              )
            </span>
            <span className="text-[11px] text-warmGray">
              Stock &gt; 0 → Disponible · Stock 0 → En Producción
            </span>
          </div>

          <ul className="space-y-2">
            {parsed.results.map((item, idx) => {
              if (!item.ok) {
                return (
                  <li
                    key={`err-${idx}-${item.raw}`}
                    className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
                      <span className="font-mono text-red-200 truncate">
                        {item.raw}
                      </span>
                    </div>
                    <span className="text-red-300 font-medium">
                      Revisar: {item.reason}
                    </span>
                  </li>
                );
              }

              const deltaLabel =
                item.operator === "="
                  ? `=${item.nextStock}`
                  : item.delta >= 0
                    ? `+${item.delta}`
                    : `${item.delta}`;

              return (
                <li
                  key={`ok-${idx}-${item.color.id}-${item.size}`}
                  className="rounded-xl border border-borderDark bg-charcoal/80 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: item.color.hex_code }}
                    />
                    <span className="text-ivory font-medium">
                      {item.color.name} · Talla {item.size}:
                    </span>
                    <span className="font-mono text-warmGray">
                      {item.previousStock}{" "}
                      <span className="text-gold mx-0.5">→</span>{" "}
                      <strong className="text-ivory">{item.nextStock}</strong>{" "}
                      <span className="text-gold">({deltaLabel})</span>
                    </span>
                  </div>

                  <span
                    className={`text-[10px] font-medium px-2.5 py-0.5 rounded-full border ${
                      item.nextStatus === "available"
                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                        : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                    }`}
                  >
                    {item.nextStatus === "available"
                      ? "Disponible"
                      : "En Producción"}
                  </span>
                </li>
              );
            })}
          </ul>

          {/* Botón de confirmación final en Supabase */}
          {parsed.consolidatedChanges.length > 0 && (
            <div className="pt-2 border-t border-borderDark flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[11px] text-warmGray">
                {parsed.errors.length > 0
                  ? "Se aplicarán únicamente los comandos válidos; los marcados en rojo serán omitidos."
                  : `Listo para actualizar ${parsed.consolidatedChanges.length} ${
                      parsed.consolidatedChanges.length === 1
                        ? "variante"
                        : "variantes"
                    } en Supabase.`}
              </p>

              <button
                type="button"
                onClick={() => void handleConfirmApply()}
                disabled={!canApply}
                className="btn-gold px-5 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {applying
                  ? "Aplicando en Supabase..."
                  : "Aplicar Cambios en Inventario"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
