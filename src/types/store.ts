export type StandardSize = "S" | "M" | "L" | "XL" | "XXL";
export type SpecialSize = "3XL" | "4XL" | "5XL";
export type ShirtSize = StandardSize | SpecialSize;

export const STANDARD_SIZES: StandardSize[] = ["S", "M", "L", "XL", "XXL"];
export const SPECIAL_SIZES: SpecialSize[] = ["3XL", "4XL", "5XL"];

export interface StorePricing {
  standard: {
    p1: number;
    p2?: number;
    p3?: number;
    p4?: number;
    p5?: number;
    p6?: number;
    p12?: number;
    bulkUnit?: number;
    [key: string]: number | undefined;
  };
  special: {
    p1: number;
    p3?: number;
    [key: string]: number | undefined;
  };
}

export interface StoreConfig {
  id: number;
  product_title: string;
  product_subtitle: string;
  product_description: string;
  pricing: StorePricing;
  wa1_name?: string;
  wa1_phone?: string;
  wa2_name?: string;
  wa2_phone?: string;
}

export interface ProductColor {
  id: string;
  name: string;
  hex_code: string;
  photo_url: string;
  sort_order: number;
}

export interface InventoryItem {
  id: string;
  color_id: string;
  size: ShirtSize | string;
  stock: number;
  status: "available" | "production" | string;
}

export interface OrderItem {
  key: string;
  colorId: string;
  colorName: string;
  hexCode: string;
  size: ShirtSize;
  isSpecialSize: boolean;
  quantity: number;
  status: "available" | "production" | string;
}
