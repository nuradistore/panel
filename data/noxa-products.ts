import { appConfig } from "@/data/config"

// Produk Noxa Floting AI. Harga bisa diubah di sini.
// "Bebas hari" dihitung pricePerDay x jumlah hari (data/config.ts -> noxaStore).

export interface NoxaProduct {
  productId: string
  name: string
  label: string
  days: number | null // null = jumlah hari dipilih pembeli
  price: number
  badge: string
  description: string
  custom?: boolean
}

export const NOXA_CUSTOM_ID = "noxa-custom"

export const noxaProducts: NoxaProduct[] = [
  { productId: "noxa-1d", name: "Key Noxa 1 Hari", label: "1 Hari", days: 1, price: 3000, badge: "COBA DULU", description: "Pas buat nyobain semua fitur Noxa Floting AI." },
  { productId: "noxa-7d", name: "Key Noxa 7 Hari", label: "7 Hari", days: 7, price: 15000, badge: "POPULER", description: "Seminggu penuh akses, hemat dibanding beli harian." },
  { productId: "noxa-1y", name: "Key Noxa 1 Tahun", label: "1 Tahun", days: 365, price: 25000, badge: "PALING HEMAT", description: "Akses setahun penuh, sekali bayar tanpa ribet." },
  { productId: NOXA_CUSTOM_ID, name: "Key Noxa Bebas Hari", label: "Bebas", days: null, price: appConfig.noxaStore.pricePerDay, badge: "BEBAS HARI", description: "Tentukan sendiri jumlah harinya. Rp3.000 per hari.", custom: true },
]

export function noxaDurationLabel(days: number) {
  return days % 365 === 0 ? `${days / 365} Tahun` : `${days} Hari`
}

export type NoxaOrder =
  | { ok: true; productId: string; name: string; price: number; days: number; durationLabel: string }
  | { ok: false; error: string }

// Dipakai di server (validasi harga) dan di client (tampilan). Harga tidak pernah diambil dari input user.
export function buildNoxaOrder(productId: string, customDays?: number, kind: "buy" | "extend" = "buy"): NoxaOrder {
  const product = noxaProducts.find((p) => p.productId === productId)
  if (!product) return { ok: false, error: "Produk Noxa Floting AI tidak ditemukan" }

  let days = product.days
  let price = product.price

  if (product.custom) {
    const n = Number(customDays)
    const { customMinDays, customMaxDays, pricePerDay } = appConfig.noxaStore
    if (!Number.isInteger(n) || n < customMinDays || n > customMaxDays) {
      return { ok: false, error: `Jumlah hari harus angka bulat ${customMinDays}-${customMaxDays}` }
    }
    days = n
    price = n * pricePerDay
  }

  const durationLabel = noxaDurationLabel(days as number)
  const prefix = kind === "extend" ? "Perpanjang Key Noxa Floting AI" : "Key Noxa Floting AI"
  return { ok: true, productId: product.productId, name: `${prefix} ${durationLabel}`, price, days: days as number, durationLabel }
}

export function maskNoxaKey(key: string) {
  const parts = String(key || "").split("-")
  if (parts.length < 3) return key
  return parts.map((p, i) => (i === 0 || i === parts.length - 1 ? p : "••••")).join("-")
}
