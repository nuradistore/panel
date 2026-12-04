"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import { getUserBySession, SESSION_COOKIE } from "@/lib/auth"
import { createNoxaKey, extendNoxaKey, parseDuration, resetNoxaDevice, revokeNoxaKey } from "@/lib/noxa-key"

export type NoxaKeyState = {
  ok: boolean
  message?: string
  key?: string
  duration?: string
}

export async function createNoxaKeyAction(_prev: NoxaKeyState, formData: FormData): Promise<NoxaKeyState> {
  const jar = await cookies()
  const user = await getUserBySession(jar.get(SESSION_COOKIE)?.value)

  // Cek role di server, bukan hanya disembunyikan di tampilan.
  if (!user) return { ok: false, message: "Sesi berakhir. Silakan login lagi." }
  if (!user.isDeveloper) return { ok: false, message: "Fitur ini khusus akun Developer." }

  const manual = String(formData.get("manual") || "").trim()
  const preset = String(formData.get("preset") || "").trim()
  const input = manual || preset

  const duration = parseDuration(input)
  if (!duration) {
    return { ok: false, message: "Durasi tidak valid. Contoh: 8hari, 8day, 2 minggu, 3 bulan, 1 tahun, atau permanen." }
  }

  try {
    const key = await createNoxaKey(duration, { id: user.id, username: user.username, email: user.email })
    revalidatePath("/account")
    return { ok: true, key, duration: duration.label }
  } catch (error: any) {
    console.error("CREATE NOXA KEY ERROR:", error)
    return { ok: false, message: "Gagal menyimpan key ke MongoDB. Cek MONGODB_URL dan hak akses database user." }
  }
}

async function requireDeveloper() {
  const jar = await cookies()
  const user = await getUserBySession(jar.get(SESSION_COOKIE)?.value)
  return user?.isDeveloper ? user : null
}

export async function revokeNoxaKeyAction(formData: FormData): Promise<void> {
  if (!(await requireDeveloper())) return
  const key = String(formData.get("key") || "").trim()
  if (key) await revokeNoxaKey(key)
  revalidatePath("/account")
}

export async function resetNoxaDeviceAction(formData: FormData): Promise<void> {
  if (!(await requireDeveloper())) return
  const key = String(formData.get("key") || "").trim()
  if (key) await resetNoxaDevice(key)
  revalidatePath("/account")
}

export type ExtendState = { ok: boolean; message?: string }

export async function extendNoxaKeyAction(_prev: ExtendState, formData: FormData): Promise<ExtendState> {
  if (!(await requireDeveloper())) return { ok: false, message: "Fitur ini khusus akun Developer." }

  const key = String(formData.get("key") || "").trim()
  const duration = parseDuration(String(formData.get("manual") || "").trim() || String(formData.get("preset") || "").trim())

  if (!key) return { ok: false, message: "Isi key yang mau diperpanjang." }
  if (!duration) return { ok: false, message: "Durasi tidak valid. Contoh: 7hari, 8day, 2 minggu, 1 tahun, atau permanen." }

  try {
    const result = await extendNoxaKey(key, duration)
    revalidatePath("/account")
    return result
  } catch (error) {
    console.error("EXTEND NOXA KEY ERROR:", error)
    return { ok: false, message: "Gagal memperpanjang key. Cek koneksi MongoDB." }
  }
}
