import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { getUserBySession, SESSION_COOKIE } from "@/lib/auth"

export const dynamic = "force-dynamic"

// Dipakai navbar di halaman yang tidak mengirim data user (Riwayat, Garansi)
// supaya menu tamu/member tetap benar. Hanya mengembalikan status login, tanpa data pribadi.
export async function GET() {
  try {
    const jar = await cookies()
    const user = await getUserBySession(jar.get(SESSION_COOKIE)?.value)
    return NextResponse.json({ loggedIn: !!user }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ loggedIn: false }, { headers: { "Cache-Control": "no-store" } })
  }
}
