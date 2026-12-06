"use client";

import { useId } from "react";

interface TShirtMockupProps {
  hexCode: string;
  colorName: string;
}

export function TShirtMockup({ hexCode, colorName }: TShirtMockupProps) {
  const uid = useId().replace(/:/g, "");

  return (
    <div className="w-full drop-shadow-[0_22px_35px_rgba(0,0,0,0.85)] transition-transform duration-500 hover:scale-[1.02]">
      <svg
        viewBox="0 0 400 440"
        className="w-full h-auto"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={`Mockup de polera cuello redondo color ${colorName}`}
      >
        <defs>
          <filter
            id={`fabricShadow-${uid}`}
            x="-10%"
            y="-10%"
            width="120%"
            height="120%"
          >
            <feDropShadow
              dx="0"
              dy="10"
              stdDeviation="8"
              floodColor="#000000"
              floodOpacity="0.45"
            />
          </filter>
          <linearGradient
            id={`foldShade-${uid}`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.09" />
            <stop offset="50%" stopColor="#000000" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
          </linearGradient>
        </defs>

        {/* Interior del cuello */}
        <path
          d="M 148 44 Q 200 62 252 44 L 244 68 Q 200 82 156 68 Z"
          className="shirt-fill"
          fill={hexCode}
          style={{ filter: "brightness(0.75)" }}
        />

        {/* Cuerpo Principal y Mangas (Regular Fit) */}
        <path
          d="M 148 44 L 106 58 L 34 134 L 74 172 L 114 132 L 114 396 Q 200 404 286 396 L 286 132 L 326 172 L 366 134 L 294 58 L 252 44 Q 200 84 148 44 Z"
          className="shirt-fill"
          fill={hexCode}
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1.2"
          filter={`url(#fabricShadow-${uid})`}
        />

        {/* Capa sutil de iluminación y pliegues */}
        <path
          d="M 148 44 L 106 58 L 34 134 L 74 172 L 114 132 L 114 396 Q 200 404 286 396 L 286 132 L 326 172 L 366 134 L 294 58 L 252 44 Q 200 84 148 44 Z"
          fill={`url(#foldShade-${uid})`}
          pointerEvents="none"
        />

        {/* Ribete / Cuello Redondo */}
        <path
          d="M 144 46 Q 200 92 256 46 L 249 42 Q 200 80 151 42 Z"
          className="shirt-fill"
          fill={hexCode}
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1"
        />

        {/* Costuras sutiles */}
        <path
          d="M 106 58 L 114 132"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="3 2"
          fill="none"
        />
        <path
          d="M 294 58 L 286 132"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="3 2"
          fill="none"
        />
        <path
          d="M 114 385 Q 200 393 286 385"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="3 2"
          fill="none"
        />
        <path
          d="M 41 128 L 80 165"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="3 2"
          fill="none"
        />
        <path
          d="M 359 128 L 320 165"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="3 2"
          fill="none"
        />

        {/* Etiqueta interior dorada */}
        <rect
          x="186"
          y="55"
          width="28"
          height="9"
          rx="1.5"
          fill="#0A0A0A"
          stroke="#D4AF37"
          strokeWidth="0.8"
        />
        <text
          x="200"
          y="61.5"
          fontFamily="serif"
          fontSize="5"
          fill="#D4AF37"
          textAnchor="middle"
          letterSpacing="1.1"
        >
          ROSSO
        </text>
      </svg>
    </div>
  );
}
