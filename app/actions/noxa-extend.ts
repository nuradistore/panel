"use server"

import { getNoxaKeyInfo, type NoxaKeyInfo } from "@/lib/noxa-key"

// Cek key sebelum pembeli membayar perpanjangan (untuk tamu & member).
// Hanya mengembalikan status umum; deviceId dan data internal tidak pernah dikirim ke browser.
export async function checkNoxaKeyForExtend(rawKey: string): Promise<NoxaKeyInfo> {
  try {
    return await getNoxaKeyInfo(rawKey)
  } catch (error) {
    console.error("CHECK NOXA KEY ERROR:", error)
    return { ok: false, message: "Gagal memeriksa key. Coba lagi beberapa saat." }
  }
}
