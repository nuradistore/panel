import { NextResponse } from "next/server"
import { verifyNoxaKey } from "@/lib/noxa-key"

export const dynamic = "force-dynamic"

// POST /api/noxa/verify   body: { "key": "NOXA-XXXX-XXXX-XXXX-XXXX", "deviceId": "..." }
export async function POST(req: Request) {
  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 })
  }

  const key = String(body?.key || "").trim()
  const deviceId = String(body?.deviceId || "").trim()

  if (!key || key.length > 64 || deviceId.length < 4 || deviceId.length > 128) {
    return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 })
  }

  try {
    const result = await verifyNoxaKey(key, deviceId)
    if (result.ok) return NextResponse.json(result)

    const status = result.reason === "invalid_key" ? 404 : result.reason === "expired" ? 410 : 403
    return NextResponse.json(result, { status })
  } catch (error) {
    console.error("NOXA VERIFY ERROR:", error)
    return NextResponse.json({ ok: false, reason: "server_error" }, { status: 500 })
  }
}
