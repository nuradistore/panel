import crypto from "crypto"
import clientPromise from "@/lib/mongodb"
import { appConfig } from "@/data/config"

export interface NoxaDuration {
  label: string
  days: number | null // null = permanen
  permanent: boolean
}

const PERMANENT_WORDS = ["permanen", "permanent", "lifetime", "selamanya"]

const UNIT_DAYS: Record<string, number> = {
  d: 1, day: 1, days: 1, hari: 1,
  w: 7, week: 7, weeks: 7, minggu: 7,
  m: 30, month: 30, months: 30, bulan: 30, bln: 30,
  y: 365, year: 365, years: 365, tahun: 365, thn: 365,
}

// Menerima: "7", "7hari", "8day", "8 days", "2 minggu", "3bulan", "1 tahun", "permanen".
export function parseDuration(input: string): NoxaDuration | null {
  const raw = String(input || "").trim().toLowerCase()
  if (!raw) return null

  if (PERMANENT_WORDS.includes(raw)) return { label: "Permanen", days: null, permanent: true }

  const match = raw.match(/^(\d{1,4})\s*([a-z]*)$/)
  if (!match) return null

  const amount = Number(match[1])
  const unit = match[2] || "d"
  const multiplier = UNIT_DAYS[unit]
  if (!multiplier || amount < 1) return null

  const days = amount * multiplier
  if (days > appConfig.noxaKey.maxDays) return null

  const label =
    days % 365 === 0 ? `${days / 365} Tahun` : `${days} Hari`
  return { label, days, permanent: false }
}

function generateKey() {
  const hex = crypto.randomBytes(8).toString("hex").toUpperCase()
  return `${appConfig.noxaKey.prefix}-${hex.match(/.{4}/g)!.join("-")}`
}

async function getCollection() {
  const client = await clientPromise
  const col = client.db(appConfig.noxaKey.dbName).collection(appConfig.noxaKey.collection)
  await col.createIndex({ key: 1 }, { unique: true })
  // TTL: MongoDB menghapus dokumen sendiri begitu waktu deleteAt lewat (jeda hingga ~1 menit).
  await col.createIndex({ deleteAt: 1 }, { expireAfterSeconds: 0 })
  return col
}

const DAY_MS = 86400000

function graceMs() {
  return appConfig.noxaKey.graceDays * DAY_MS
}

// Key sudah lewat masa tenggang (habis + 7 hari) => dianggap sudah tidak ada.
function isPastGrace(doc: any) {
  if (!doc || doc.permanent) return false
  const base = doc.deleteAt ? new Date(doc.deleteAt).getTime() : doc.expiresAt ? new Date(doc.expiresAt).getTime() + graceMs() : null
  return base !== null && base <= Date.now()
}

// Jaring pengaman: hapus key lama (termasuk yang belum punya deleteAt) tanpa menunggu TTL.
async function purgeExpired(col: any) {
  const now = Date.now()
  await col.deleteMany({
    $or: [
      { deleteAt: { $lte: new Date(now) } },
      { permanent: { $ne: true }, deleteAt: { $exists: false }, expiresAt: { $ne: null, $lte: new Date(now - graceMs()) } },
    ],
  })
}

export async function createNoxaKey(duration: NoxaDuration, creator: { id: string; username: string; email: string }) {
  const col = await getCollection()

  for (let attempt = 0; attempt < 5; attempt++) {
    const key = generateKey()
    try {
      await col.insertOne({
        key,
        deviceId: null,
        duration: duration.label,
        durationDays: duration.days,
        permanent: duration.permanent,
        status: "unused", // unused -> active (saat dipakai di device) / revoked
        createdAt: new Date(),
        createdBy: creator.username,
        createdByEmail: creator.email,
        createdById: creator.id,
        activatedAt: null,
        expiresAt: null,
        deleteAt: null,
      })
      return key
    } catch (error: any) {
      if (error?.code !== 11000) throw error
    }
  }

  throw new Error("Gagal membuat key unik. Coba lagi.")
}

// Key hasil pembelian di toko. Idempotent per orderId (transactionId): kalau sudah pernah dibuat, key yang sama dikembalikan.
export async function createNoxaKeyForOrder(
  duration: NoxaDuration,
  buyer: { email: string; userId?: string; username?: string },
  orderId: string,
) {
  const col = await getCollection()
  const existing: any = await col.findOne({ orderId })
  if (existing?.key) return String(existing.key)

  for (let attempt = 0; attempt < 5; attempt++) {
    const key = generateKey()
    try {
      await col.insertOne({
        key,
        deviceId: null,
        duration: duration.label,
        durationDays: duration.days,
        permanent: duration.permanent,
        status: "unused",
        createdAt: new Date(),
        createdBy: buyer.username || "pembeli-toko",
        createdByEmail: buyer.email,
        createdById: buyer.userId || null,
        source: "store",
        orderId,
        activatedAt: null,
        expiresAt: null,
        deleteAt: null,
      })
      return key
    } catch (error: any) {
      if (error?.code !== 11000) throw error
    }
  }
  throw new Error("Gagal membuat key unik. Coba lagi.")
}

// Cek key sebelum pembeli membayar perpanjangan (supaya tidak bayar untuk key yang tidak bisa diperpanjang).
export type NoxaKeyInfo =
  | { ok: true; duration: string; status: string; expiresAt: string | null; activated: boolean }
  | { ok: false; message: string }

export async function getNoxaKeyInfo(rawKey: string): Promise<NoxaKeyInfo> {
  const key = String(rawKey || "").trim().toUpperCase()
  if (!/^[A-Z0-9-]{8,64}$/.test(key)) return { ok: false, message: "Format key tidak valid." }

  const col = await getCollection()
  await purgeExpired(col)
  const doc: any = await col.findOne({ key })

  if (!doc) {
    return { ok: false, message: `Key tidak ditemukan. Key yang sudah lewat ${appConfig.noxaKey.graceDays} hari setelah habis sudah dihapus dan tidak bisa diperpanjang.` }
  }
  if (doc.status === "revoked") return { ok: false, message: "Key ini sudah dinonaktifkan, tidak bisa diperpanjang." }
  if (doc.permanent) return { ok: false, message: "Key ini sudah permanen, tidak perlu diperpanjang." }

  const expired = !!doc.expiresAt && new Date(doc.expiresAt).getTime() <= Date.now()
  return {
    ok: true,
    duration: String(doc.duration || "-"),
    status: expired ? "expired" : doc.activatedAt ? "active" : "unused",
    expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
    activated: !!doc.activatedAt,
  }
}

export async function listNoxaKeys(limit = 10) {
  const col = await getCollection()
  await purgeExpired(col)
  const rows = await col.find({}).sort({ createdAt: -1 }).limit(limit).toArray()

  return rows.map((r: any) => ({
    key: String(r.key),
    deviceId: r.deviceId ? String(r.deviceId) : null,
    duration: String(r.duration || "-"),
    // Tampilkan "expired" di panel begitu lewat expiresAt, walau belum ada aplikasi yang mengecek key-nya.
    status:
      !r.permanent && r.expiresAt && new Date(r.expiresAt).getTime() <= Date.now() && r.status !== "revoked"
        ? "expired"
        : String(r.status || "unused"),
    createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : "",
    expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
    deleteAt: r.deleteAt ? new Date(r.deleteAt).toISOString() : r.expiresAt && !r.permanent ? new Date(new Date(r.expiresAt).getTime() + graceMs()).toISOString() : null,
  }))
}

// ---------- Validasi dari aplikasi Noxa (1 key = 1 HP) ----------

export type VerifyResult =
  | { ok: true; status: "active"; duration: string; permanent: boolean; expiresAt: string | null; firstActivation: boolean }
  | { ok: false; reason: "invalid_key" | "device_mismatch" | "expired" | "revoked" }

export async function verifyNoxaKey(rawKey: string, rawDeviceId: string): Promise<VerifyResult> {
  const key = String(rawKey || "").trim().toUpperCase()
  const deviceId = String(rawDeviceId || "").trim()
  const col = await getCollection()

  // Pemakaian pertama: kunci ke device ini secara atomic (aman kalau 2 HP kirim bersamaan).
  const doc: any = await col.findOne({ key })
  if (!doc) return { ok: false, reason: "invalid_key" }
  if (isPastGrace(doc)) {
    await col.deleteOne({ key })
    return { ok: false, reason: "invalid_key" }
  }
  if (doc.status === "revoked") return { ok: false, reason: "revoked" }

  if (!doc.deviceId) {
    const now = new Date()
    const expiresAt = doc.permanent || !doc.durationDays ? null : new Date(now.getTime() + doc.durationDays * 86400000)
    const claimed: any = await col.findOneAndUpdate(
      { key, deviceId: null, status: { $in: ["unused", "active"] } },
      { $set: { deviceId, status: "active", activatedAt: now, expiresAt, deleteAt: expiresAt ? new Date(expiresAt.getTime() + graceMs()) : null } },
      { returnDocument: "after" },
    )
    const result = claimed?.value ?? claimed
    if (result && result.deviceId === deviceId) {
      return {
        ok: true,
        status: "active",
        duration: String(result.duration),
        permanent: !!result.permanent,
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        firstActivation: true,
      }
    }
    return { ok: false, reason: "device_mismatch" }
  }

  if (doc.deviceId !== deviceId) return { ok: false, reason: "device_mismatch" }

  if (!doc.permanent && doc.expiresAt && new Date(doc.expiresAt).getTime() <= Date.now()) {
    await col.updateOne({ key }, { $set: { status: "expired" } })
    return { ok: false, reason: "expired" }
  }

  return {
    ok: true,
    status: "active",
    duration: String(doc.duration),
    permanent: !!doc.permanent,
    expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
    firstActivation: false,
  }
}

export async function revokeNoxaKey(key: string) {
  const col = await getCollection()
  await col.updateOne({ key }, { $set: { status: "revoked" } })
}

// Kosongkan deviceId supaya key bisa dipasang di HP baru. Sisa masa aktif tetap jalan.
export async function resetNoxaDevice(key: string) {
  const col = await getCollection()
  const doc: any = await col.findOne({ key })
  if (!doc || doc.status === "revoked") return
  await col.updateOne({ key }, { $set: { deviceId: null, status: doc.activatedAt ? "active" : "unused" } })
}


// ---------- Perpanjang key ----------

export type ExtendResult =
  | { ok: true; message: string; expiresAt?: string | null }
  | { ok: false; message: string }

// orderId (opsional): dipakai perpanjangan dari toko. Satu transaksi hanya boleh memperpanjang satu kali.
export async function extendNoxaKey(rawKey: string, duration: NoxaDuration, orderId?: string): Promise<ExtendResult> {
  const key = String(rawKey || "").trim().toUpperCase()
  const col = await getCollection()
  await purgeExpired(col)

  const doc: any = await col.findOne({ key })
  if (!doc) {
    return { ok: false, message: `Key tidak ditemukan. Key yang sudah lewat ${appConfig.noxaKey.graceDays} hari setelah habis sudah dihapus dan tidak bisa diperpanjang.` }
  }
  if (orderId && Array.isArray(doc.extendOrders) && doc.extendOrders.includes(orderId)) {
    return { ok: true, message: "Key sudah diperpanjang untuk transaksi ini.", expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null }
  }
  if (doc.status === "revoked") return { ok: false, message: "Key ini sudah di-revoke, tidak bisa diperpanjang." }
  if (doc.permanent) return { ok: false, message: "Key ini sudah permanen, tidak perlu diperpanjang." }
  const orderMark = orderId ? { $addToSet: { extendOrders: orderId } } : {}

  const now = Date.now()
  const activeStatus = doc.deviceId || doc.activatedAt ? "active" : "unused"

  // Jadi permanen
  if (duration.permanent) {
    await col.updateOne(
      { key },
      { $set: { permanent: true, duration: "Permanen", durationDays: null, expiresAt: null, deleteAt: null, status: activeStatus, lastExtendedAt: new Date() }, ...orderMark },
    )
    return { ok: true, message: "Key diubah jadi permanen." }
  }

  const addDays = duration.days as number

  // Belum pernah dipakai: masa aktif belum mulai, cukup tambah durasinya.
  if (!doc.activatedAt || !doc.expiresAt) {
    const total = (doc.durationDays || 0) + addDays
    await col.updateOne({ key }, { $set: { durationDays: total, duration: `${total} Hari`, lastExtendedAt: new Date() }, ...orderMark })
    return { ok: true, message: `Durasi ditambah ${addDays} hari (total ${total} hari). Masa aktif mulai dihitung saat key dipakai.`, expiresAt: null }
  }

  // Sudah dipakai: kalau masih aktif tambah dari tanggal habis, kalau sudah habis (masih masa tenggang) hitung dari sekarang.
  const currentExp = new Date(doc.expiresAt).getTime()
  const base = Math.max(currentExp, now)
  const newExp = new Date(base + addDays * DAY_MS)

  await col.updateOne(
    { key },
    {
      $set: { expiresAt: newExp, deleteAt: new Date(newExp.getTime() + graceMs()), status: "active", lastExtendedAt: new Date() },
      $inc: { extendedDays: addDays },
      ...orderMark,
    },
  )
  const wasExpired = currentExp <= now
  return {
    ok: true,
    message: `Key ${wasExpired ? "aktif lagi" : "diperpanjang"} ${addDays} hari. Habis pada ${newExp.toLocaleDateString("id-ID")}.`,
    expiresAt: newExp.toISOString(),
  }
}
