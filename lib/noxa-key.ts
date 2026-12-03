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
  return col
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
      })
      return key
    } catch (error: any) {
      if (error?.code !== 11000) throw error
    }
  }

  throw new Error("Gagal membuat key unik. Coba lagi.")
}

export async function listNoxaKeys(limit = 10) {
  const col = await getCollection()
  const rows = await col.find({}).sort({ createdAt: -1 }).limit(limit).toArray()

  return rows.map((r: any) => ({
    key: String(r.key),
    deviceId: r.deviceId ? String(r.deviceId) : null,
    duration: String(r.duration || "-"),
    status: String(r.status || "unused"),
    createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : "",
    expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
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
  if (doc.status === "revoked") return { ok: false, reason: "revoked" }

  if (!doc.deviceId) {
    const now = new Date()
    const expiresAt = doc.permanent || !doc.durationDays ? null : new Date(now.getTime() + doc.durationDays * 86400000)
    const claimed: any = await col.findOneAndUpdate(
      { key, deviceId: null, status: { $in: ["unused", "active"] } },
      { $set: { deviceId, status: "active", activatedAt: now, expiresAt } },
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
