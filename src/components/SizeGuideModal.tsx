"use client";

import { useEffect, useState } from "react";

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STANDARD_MEASUREMENTS = [
  { size: "S", length: 69, chest: 50, sleeve: 20 },
  { size: "M", length: 71, chest: 53, sleeve: 21 },
  { size: "L", length: 74, chest: 57, sleeve: 22 },
  { size: "XL", length: 77, chest: 61, sleeve: 23 },
  { size: "XXL", length: 80, chest: 65, sleeve: 24 },
] as const;

const SPECIAL_MEASUREMENTS = [
  { size: "3XL", length: 83, chest: 69, sleeve: 25 },
  { size: "4XL", length: 86, chest: 73, sleeve: 26 },
  { size: "5XL", length: 89, chest: 77, sleeve: 27 },
] as const;

export function SizeGuideModal({ isOpen, onClose }: SizeGuideModalProps) {
  const [showSpecial, setShowSpecial] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
      onClick={onClose}
    >
      <div
        className="bg-charcoal border border-borderDark rounded-2xl max-w-lg w-full p-6 sm:p-7 relative animate-fade-up max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar guía de medidas"
          className="absolute top-5 right-5 text-warmGray hover:text-ivory cursor-pointer"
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

        <span className="text-[11px] uppercase tracking-[0.22em] text-gold">
          Ficha Técnica · Regular Fit
        </span>
        <h3
          id="size-guide-title"
          className="font-serif text-2xl sm:text-3xl text-ivory font-semibold mt-1"
        >
          Medidas Principales
        </h3>
        <p className="text-xs text-warmGray mt-1">
          Medidas expresadas en centímetros (cm) tomadas sobre la prenda plana.
        </p>

        {/* Diagrama Técnico A / B / C */}
        <div className="my-4 bg-obsidian border border-borderDark rounded-xl p-4 flex items-center justify-around gap-4">
          <svg viewBox="0 0 180 180" className="w-32 h-32 shrink-0">
            {/* Silueta polera */}
            <path
              d="M 65 20 L 45 28 L 15 62 L 32 78 L 48 60 L 48 162 L 132 162 L 132 60 L 148 78 L 165 62 L 135 28 L 115 20 Q 90 36 65 20 Z"
              fill="#181818"
              stroke="#444"
              strokeWidth="1.5"
            />

            {/* A: Largo Total (Hombro a bastilla) */}
            <line
              x1="72"
              y1="22"
              x2="72"
              y2="162"
              stroke="#D4AF37"
              strokeWidth="1.8"
              strokeDasharray="3 2"
            />
            <circle
              cx="72"
              cy="52"
              r="8"
              fill="#0A0A0A"
              stroke="#D4AF37"
              strokeWidth="1"
            />
            <text
              x="72"
              y="55"
              fontSize="9"
              fill="#D4AF37"
              textAnchor="middle"
              fontWeight="bold"
            >
              A
            </text>

            {/* B: Ancho de Tórax (1/2) */}
            <line
              x1="48"
              y1="92"
              x2="132"
              y2="92"
              stroke="#D4AF37"
              strokeWidth="1.8"
              strokeDasharray="3 2"
            />
            <circle
              cx="102"
              cy="92"
              r="8"
              fill="#0A0A0A"
              stroke="#D4AF37"
              strokeWidth="1"
            />
            <text
              x="102"
              y="95"
              fontSize="9"
              fill="#D4AF37"
              textAnchor="middle"
              fontWeight="bold"
            >
              B
            </text>

            {/* C: Largo Manga */}
            <line
              x1="135"
              y1="28"
              x2="165"
              y2="62"
              stroke="#E5C76B"
              strokeWidth="1.8"
            />
            <circle
              cx="155"
              cy="40"
              r="8"
              fill="#0A0A0A"
              stroke="#D4AF37"
              strokeWidth="1"
            />
            <text
              x="155"
              y="43"
              fontSize="9"
              fill="#D4AF37"
              textAnchor="middle"
              fontWeight="bold"
            >
              C
            </text>
          </svg>

          <div className="text-xs space-y-2 text-warmGray">
            <p>
              <strong className="text-gold">A · Largo Total:</strong> Desde el
              punto más alto del hombro hasta la bastilla.
            </p>
            <p>
              <strong className="text-gold">B · Ancho de Tórax (1/2):</strong>{" "}
              Medida frontal de axila a axila.
            </p>
            <p>
              <strong className="text-gold">C · Largo de Manga:</strong> Desde
              la costura del hombro hasta el borde de la manga.
            </p>
          </div>
        </div>

        {/* Tabla de Medidas Oficiales Regular Fit (S - XXL) */}
        <div className="overflow-hidden rounded-xl border border-borderDark">
          <table className="w-full text-center text-xs">
            <thead className="bg-obsidian text-gold uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3 text-left">Talla</th>
                <th className="py-2.5 px-2">A · Largo Total</th>
                <th className="py-2.5 px-2">B · Ancho Tórax (1/2)</th>
                <th className="py-2.5 px-2">C · Largo Manga</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderDark text-ivory">
              {STANDARD_MEASUREMENTS.map((row, idx) => (
                <tr
                  key={row.size}
                  className={idx % 2 === 1 ? "bg-obsidian/30" : undefined}
                >
                  <td className="py-2.5 px-3 text-left font-semibold text-gold">
                    {row.size}
                  </td>
                  <td className="py-2.5 px-2">{row.length} cm</td>
                  <td className="py-2.5 px-2">{row.chest} cm</td>
                  <td className="py-2.5 px-2">{row.sleeve} cm</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Desplegable Opcional Tallas Especiales (3XL - 5XL) */}
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowSpecial((prev) => !prev)}
            className="text-[11px] text-warmGray hover:text-gold flex items-center gap-1 cursor-pointer"
          >
            <span>{showSpecial ? "▾" : "▸"}</span> Ver referencia tallas
            especiales (3XL, 4XL, 5XL — tarifa especial)
          </button>

          {showSpecial && (
            <div className="mt-2 overflow-hidden rounded-xl border border-borderDark/80">
              <table className="w-full text-center text-xs">
                <tbody className="divide-y divide-borderDark text-warmGray bg-obsidian/50">
                  {SPECIAL_MEASUREMENTS.map((row) => (
                    <tr key={row.size}>
                      <td className="py-2 px-3 text-left font-semibold text-amber-400">
                        {row.size}
                      </td>
                      <td className="py-2 px-2">{row.length} cm</td>
                      <td className="py-2 px-2">{row.chest} cm</td>
                      <td className="py-2 px-2">{row.sleeve} cm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
