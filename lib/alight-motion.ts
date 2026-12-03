import clientPromise from "@/lib/mongodb"
import { appConfig } from "@/data/config"
import { getClaimedStock, saveClaimedStock } from "@/lib/payments"
import { defaultAlightMotionProducts } from "@/data/alight-motion-products"

const DB = appConfig.mongodb.dbName

export interface AlightMotionStockItem {
  productId: string
  // Sharing: email + password akun. Private (manual): tidak dipakai, cukup kontak admin di bawah.
  email?: string
  password?: string
  // Private (manual): kontak admin. Kosong = pakai default dari appConfig.contact.
  whatsapp?: string
  telegram?: string
  note?: string
  status: "available" | "sold"
  transactionId?: string
  buyerEmail?: string
  soldAt?: Date
}

async function getDb() {
  return (await clientPromise).db(DB)
}

export async function getAlightMotionProduct(productId: string) {
  const db = await getDb()
  const custom: any = await db.collection("am_products").findOne({ productId })
  const base = defaultAlightMotionProducts.find((p) => p.productId === productId)
  if (!base) return null
  return { ...base, ...(custom || {}), _id: undefined }
}

// Sharing DAN Private sama-sama ambil stok dari collection am_stock (1 dokumen = 1 akun).
export async function countAlightMotionStock(productId: string) {
  const p = await getAlightMotionProduct(productId)
  if (!p || !p.active) return 0
  const db = await getDb()
  return db.collection("am_stock").countDocuments({ productId, status: "available" })
}

export async function listAlightMotionProducts() {
  return Promise.all(
    defaultAlightMotionProducts.map(async (b) => ({
      ...b,
      ...((await getAlightMotionProduct(b.productId)) || {}),
      stock: await countAlightMotionStock(b.productId),
    })),
  )
}

export async function getAssignedAlightMotionAccount(transactionId: string): Promise<AlightMotionStockItem | null> {
  // Stok yang terjual sudah dihapus dari MongoDB; salinannya ada di dokumen transaksi.
  const stored = await getClaimedStock(transactionId)
  return stored ? (stored as AlightMotionStockItem) : null
}

// Ambil kontak admin dari dokumen stok. Kunci lama "nomer wa" (dengan spasi) tetap dibaca.
export function getStockContact(item: any) {
  const wa = String(item?.whatsapp ?? item?.["nomer wa"] ?? item?.["nomer wa "] ?? item?.nomer_wa ?? appConfig.contact.whatsappNumber).trim()
  const tg = String(item?.telegram ?? appConfig.contact.telegramUsername).trim()
  return { whatsapp: wa, telegram: tg }
}

// Idempotent: kalau transaksi ini sudah punya akun, akun yang sama dikembalikan (tidak ambil stok baru).
export async function claimAlightMotionAccount(
  productId: string,
  transactionId: string,
  buyerEmail: string,
): Promise<AlightMotionStockItem | null> {
  const existing = await getAssignedAlightMotionAccount(transactionId)
  if (existing) return existing

  const db = await getDb()
  // Ambil 1 stok sekaligus HAPUS dari MongoDB (atomic), bukan ditandai "sold".
  const result: any = await db.collection<any>("am_stock").findOneAndDelete(
    { productId, status: "available" },
    { sort: { _id: 1 }, includeResultMetadata: false } as any,
  )
  // Support driver lama (result.value) maupun baru (dokumen langsung)
  const doc = result && typeof result === "object" && "ok" in result && "value" in result ? result.value : result
  if (!doc) return null

  const { _id, ...rest } = doc
  const item: AlightMotionStockItem = { ...rest, status: "sold", transactionId, buyerEmail, soldAt: new Date() }

  // Simpan salinan ke transaksi. Jika gagal, kembalikan stok supaya tidak hilang.
  const saved = await saveClaimedStock(transactionId, item)
  if (!saved) {
    await db.collection("am_stock").insertOne(doc)
    return null
  }

  // Sharing wajib punya email+password. Private (manual) cukup dokumen stoknya.
  return item
}
