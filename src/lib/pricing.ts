import type { OrderItem, StorePricing } from "@/types/store";

export interface CategoryBreakdown {
  units: number;
  total: number;
  regularTotal: number;
  savings: number;
  rateLabel: string;
}

export interface OrderPricingSummary {
  standard: CategoryBreakdown;
  special: CategoryBreakdown;
  totalUnits: number;
  totalAmount: number;
  regularTotal: number;
  totalSavings: number;
}

export function calculateStandardBreakdown(
  standard: StorePricing["standard"],
  qty: number
): CategoryBreakdown {
  if (qty <= 0) {
    return {
      units: 0,
      total: 0,
      regularTotal: 0,
      savings: 0,
      rateLabel: "",
    };
  }

  const p1 = Number(standard.p1 ?? 70);
  const bulkUnit = Number(
    standard.bulkUnit ?? (standard.p12 ? Math.round(standard.p12 / 12) : 60)
  );
  const regularTotal = qty * p1;

  let total: number;
  let rateLabel: string;

  if (qty >= 7) {
    total = qty * bulkUnit;
    rateLabel = `${qty} uds × ${bulkUnit} Bs c/u (${total} Bs)`;
  } else {
    const tierPrice = standard[`p${qty}`];
    if (typeof tierPrice === "number") {
      total = tierPrice;
      if (qty === 1) {
        rateLabel = `1x Unidad (${p1} Bs)`;
      } else if (qty === 2) {
        rateLabel = `2x Unidad (${tierPrice} Bs)`;
      } else {
        rateLabel = `1x Pack ${qty} (${tierPrice} Bs)`;
      }
    } else {
      total = qty * p1;
      rateLabel = `${qty}x Unidad (${total} Bs)`;
    }
  }

  return {
    units: qty,
    total,
    regularTotal,
    savings: Math.max(0, regularTotal - total),
    rateLabel,
  };
}

export function calculateSpecialBreakdown(
  special: StorePricing["special"],
  qty: number
): CategoryBreakdown {
  if (qty <= 0) {
    return {
      units: 0,
      total: 0,
      regularTotal: 0,
      savings: 0,
      rateLabel: "",
    };
  }

  const p1 = Number(special.p1 ?? 85);
  const p3 = typeof special.p3 === "number" ? special.p3 : p1 * 3;
  const regularTotal = qty * p1;

  const packs = Math.floor(qty / 3);
  const remainder = qty % 3;
  const total = packs * p3 + remainder * p1;

  const parts: string[] = [];
  if (packs > 0) {
    parts.push(`${packs}x Pack 3 Esp. (${packs * p3} Bs)`);
  }
  if (remainder > 0) {
    parts.push(`${remainder}x Unidad Esp. (${remainder * p1} Bs)`);
  }

  return {
    units: qty,
    total,
    regularTotal,
    savings: Math.max(0, regularTotal - total),
    rateLabel: parts.join(" + "),
  };
}

export function calculateSelectionTotal(
  pricing: StorePricing,
  isSpecialSize: boolean,
  qty: number
): number {
  return isSpecialSize
    ? calculateSpecialBreakdown(pricing.special, qty).total
    : calculateStandardBreakdown(pricing.standard, qty).total;
}

export function calculateOrderSummary(
  pricing: StorePricing,
  items: OrderItem[]
): OrderPricingSummary {
  const standardUnits = items
    .filter((i) => !i.isSpecialSize)
    .reduce((sum, i) => sum + i.quantity, 0);
  const specialUnits = items
    .filter((i) => i.isSpecialSize)
    .reduce((sum, i) => sum + i.quantity, 0);

  const standard = calculateStandardBreakdown(pricing.standard, standardUnits);
  const special = calculateSpecialBreakdown(pricing.special, specialUnits);

  const totalAmount = standard.total + special.total;
  const regularTotal = standard.regularTotal + special.regularTotal;

  return {
    standard,
    special,
    totalUnits: standardUnits + specialUnits,
    totalAmount,
    regularTotal,
    totalSavings: Math.max(0, regularTotal - totalAmount),
  };
}
