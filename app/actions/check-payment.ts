"use server"

import {
  getPayment,
  updatePaymentStatus,
  claimPaymentForProcessing,
  releasePaymentProcessing,
  completePaymentProcessing,
  completeRedfingerPaymentProcessing,
  completeAlightMotionPaymentProcessing,
  completeNoxaPaymentProcessing,
  type NoxaDetails,
  recoverStaleProcessing,
  acquireEmailSlot,
  markEmailSent,
  releaseEmailSlot,
} from "@/lib/payments"
import { plans } from "@/data/plans"
import { createPanel } from "./create-panel"
import { appConfig } from "@/data/config"
import {
  claimRedfingerCode,
  countAvailableRedfingerStock,
  getAssignedRedfingerCode,
  getRedfingerProduct,
} from "@/lib/redfinger"
import { sendRedfingerDetailsEmail, sendAlightMotionAccountEmail } from "@/lib/email-service"
import { claimAlightMotionAccount, countAlightMotionStock, getAlightMotionProduct, getAssignedAlightMotionAccount, getStockContact } from "@/lib/alight-motion"
import { createNoxaKeyForOrder, extendNoxaKey } from "@/lib/noxa-key"
import { maskNoxaKey, noxaDurationLabel } from "@/data/noxa-products"
import { sendNoxaTelegramNotification } from "@/lib/telegram-service"
import { sendNoxaKeyEmail } from "@/lib/email-service"
import { sendRedfingerTelegramNotification, sendAlightMotionTelegramNotification, sendAlightMotionOutOfStockAlert } from "@/lib/telegram-service"

const API_ID = appConfig.pay.api_id
const API_KEY = appConfig.pay.api_key
const API_STATUS_URL = "https://sakurupiah.id/api/status-transaction.php"

export async function checkPaymentStatus(transactionId: string) {
  try {
    const payment = await getPayment(transactionId)
    if (!payment) return { success: false, error: "Pembayaran tidak ditemukan" }

    if (payment.status === "completed") {
      if (payment.productType === "alight-motion" && payment.emailPending) await deliverAlightMotionEmail(transactionId)
      if (payment.productType === "noxa" && payment.emailPending) await deliverNoxaEmail(transactionId)
      return {
        success: true,
        status: "completed" as const,
        panelDetails: payment.panelDetails,
        redfingerDetails: payment.redfingerDetails,
        alightMotionDetails: payment.alightMotionDetails,
        noxaDetails: payment.noxaDetails,
      }
    }
    if (payment.status === "processing") {
      // AM: kalau nyangkut > 2 menit, kembalikan ke "paid" lalu lanjut diproses ulang (klaim akun idempotent)
      const recovered = (payment.productType === "alight-motion" || payment.productType === "noxa") && (await recoverStaleProcessing(transactionId))
      if (!recovered) return { success: true, status: "processing" as const }
    }
    if (!API_ID || !API_KEY) return { success: false, error: "Konfigurasi pembayaran belum lengkap" }

    const form = new FormData()
    form.append("api_id", API_ID)
    form.append("method", "status")
    form.append("trx_id", payment.vpediaId)

    const response = await fetch(API_STATUS_URL, {
      method: "POST",
      body: form,
      headers: { Authorization: `Bearer ${API_KEY}` },
      cache: "no-store",
    })

    const raw = await response.text()
    let data: any
    try {
      data = JSON.parse(raw)
    } catch {
      console.error("Sakurupiah tidak mengembalikan JSON:", raw)
      return { success: false, error: "Response Sakurupiah tidak valid" }
    }

    if (String(data.status) !== "200") {
      return { success: false, error: data.message || "Gagal cek status pembayaran" }
    }

    const gatewayData = data.data?.[0] ?? {}
    const gatewayStatus = String(gatewayData.status ?? gatewayData.payment_status ?? "").toLowerCase()

    if (gatewayStatus === "pending") return { success: true, status: "pending" as const }

    if (["gagal", "failed", "expired"].includes(gatewayStatus)) {
      await updatePaymentStatus(transactionId, "failed")
      return { success: true, status: "failed" as const }
    }

    if (!["berhasil", "success", "paid"].includes(gatewayStatus)) {
      console.log("Unknown Sakurupiah status:", gatewayStatus)
      return { success: true, status: "pending" as const }
    }

    const claimed = await claimPaymentForProcessing(transactionId)
    if (!claimed) {
      const latest = await getPayment(transactionId)
      if (latest?.status === "completed") {
        return {
          success: true,
          status: "completed" as const,
          panelDetails: latest.panelDetails,
          redfingerDetails: latest.redfingerDetails,
          alightMotionDetails: latest.alightMotionDetails,
          noxaDetails: latest.noxaDetails,
        }
      }
      if (latest?.status === "processing") return { success: true, status: "processing" as const }
      return { success: false, error: "Transaksi belum dapat diproses. Silakan cek kembali." }
    }

    if (payment.productType === "alight-motion") return processAlightMotion(payment, transactionId)
    if (payment.productType === "noxa") return processNoxa(payment, transactionId)

    if (payment.productType === "redfinger") {
      let codeAssigned = false
      try {
        const product = await getRedfingerProduct(payment.planId)
        if (!product) throw new Error("Produk REDFINGER tidak ditemukan")

        let stockItem = await getAssignedRedfingerCode(transactionId)
        if (!stockItem) {
          stockItem = await claimRedfingerCode(
            payment.planId,
            transactionId,
            payment.email,
            payment.phone || "",
          )
        }

        if (!stockItem?.code) {
          await releasePaymentProcessing(transactionId)
          return {
            success: false,
            status: "paid" as const,
            error: "Pembayaran berhasil, tetapi stok REDFINGER sedang habis. Hubungi admin untuk penanganan pesanan.",
          }
        }
        codeAssigned = true

        const redfingerDetails = {
          type: "redfinger" as const,
          productName: product.name,
          duration: product.duration,
          redeemCode: stockItem.code,
        }

        const saved = await completeRedfingerPaymentProcessing(transactionId, redfingerDetails)
        if (!saved) {
          return {
            success: false,
            status: "processing" as const,
            error: "Redeem Code sudah dialokasikan tetapi transaksi belum dapat difinalisasi. Hubungi admin dan jangan ulangi pembayaran.",
          }
        }

        const emailResult = await sendRedfingerDetailsEmail(
          payment.email,
          product.name,
          product.duration,
          stockItem.code,
        )
        if (!emailResult.success) console.error("REDFINGER email failed:", emailResult.error)

        try {
          const remainingStock = await countAvailableRedfingerStock(payment.planId)
          const telegramResult = await sendRedfingerTelegramNotification(
            payment.createdAt,
            payment.amount,
            product.name,
            payment.email,
            remainingStock,
          )
          if (!telegramResult.success) console.error("REDFINGER Telegram failed:", telegramResult.error)
        } catch (error) {
          console.error("REDFINGER Telegram exception:", error)
        }

        return {
          success: true,
          status: "completed" as const,
          redfingerDetails,
          showWhatsappPopup: false,
        }
      } catch (error) {
        console.error("Gagal memproses REDFINGER:", error)
        if (!codeAssigned) await releasePaymentProcessing(transactionId)
        return {
          success: false,
          status: codeAssigned ? ("processing" as const) : ("paid" as const),
          error: error instanceof Error ? error.message : "Pembayaran berhasil tetapi REDFINGER gagal diproses",
        }
      }
    }

    const plan = plans.find((p) => p?.id === payment.planId)
    if (!plan) {
      await releasePaymentProcessing(transactionId)
      return { success: false, error: "Plan tidak ditemukan" }
    }

    let panelCreated = false
    try {
      const panelResult = await createPanel({
        username: payment.username,
        email: payment.email,
        memory: plan.memory,
        disk: plan.disk,
        cpu: plan.cpu,
        planId: payment.planId,
        createdAt: payment.createdAt,
      })
      panelCreated = true

      const panelDetails = {
        username: payment.username,
        password: panelResult.password,
        serverId: panelResult.serverId ?? null,
        type: (panelResult.type || plan.category) as "panel-bot" | "admin-panel",
        userId: panelResult.userId,
      }

      const saved = await completePaymentProcessing(transactionId, panelDetails)
      if (!saved) {
        return {
          success: false,
          status: "processing" as const,
          error: "Panel berhasil dibuat tetapi transaksi belum dapat difinalisasi. Hubungi admin dan jangan ulangi pembayaran.",
        }
      }

      return { success: true, status: "completed" as const, panelDetails, showWhatsappPopup: true }
    } catch (error) {
      console.error("Gagal membuat panel:", error)
      if (!panelCreated) await releasePaymentProcessing(transactionId)
      return {
        success: false,
        status: panelCreated ? ("processing" as const) : ("paid" as const),
        error: error instanceof Error ? error.message : "Pembayaran berhasil tetapi panel gagal dibuat",
      }
    }
  } catch (error) {
    console.error("Error checking payment status:", error)
    return { success: false, error: error instanceof Error ? error.message : "Kesalahan memeriksa status pembayaran" }
  }
}


// ---------- AM Premium: Sharing otomatis (akun dikirim ke email), Private manual (email berisi kontak admin) ----------
async function deliverAlightMotionEmail(transactionId: string) {
  try {
    const payment = await getPayment(transactionId)
    const d = payment?.alightMotionDetails
    if (!payment || payment.status !== "completed" || !d) return
    const isPrivate = d.accountType === "private"
    // Sharing wajib punya akun; Private (manual) tidak butuh akun, cukup kontak admin.
    if (!isPrivate && (!d.accountEmail || !d.accountPassword)) return
    if (!(await acquireEmailSlot(transactionId))) return // sudah terkirim / sedang dikirim proses lain

    const assigned = await getAssignedAlightMotionAccount(transactionId)
    const contact = getStockContact(assigned)
    const result = await sendAlightMotionAccountEmail({
      to: payment.email,
      accountType: d.accountType,
      productName: d.productName,
      duration: d.duration,
      accountEmail: d.accountEmail,
      accountPassword: d.accountPassword,
      adminWhatsapp: d.adminWhatsapp || contact.whatsapp,
      adminTelegram: d.adminTelegram || contact.telegram,
      transactionId,
      note: assigned?.note,
    })
    if (result.success) await markEmailSent(transactionId)
    else {
      console.error("AM email failed, akan dicoba lagi:", result.error)
      await releaseEmailSlot(transactionId)
    }
  } catch (error) {
    console.error("AM email exception:", error)
    await releaseEmailSlot(transactionId)
  }
}

async function processAlightMotion(payment: NonNullable<Awaited<ReturnType<typeof getPayment>>>, transactionId: string) {
  let accountAssigned = false
  try {
    const product: any = await getAlightMotionProduct(payment.planId)
    if (!product) throw new Error("Produk AM Premium tidak ditemukan")

    const isPrivate = product.type === "private"
    const account = await claimAlightMotionAccount(payment.planId, transactionId, payment.email)
    // Sharing wajib email+password. Private (manual) cukup ada slot stok "available" yang terklaim.
    if (!account || (!isPrivate && (!account.email || !account.password))) {
      await releasePaymentProcessing(transactionId)
      sendAlightMotionOutOfStockAlert(transactionId, product.name, payment.email).catch(() => {})
      return {
        success: false,
        status: "paid" as const,
        error: "Pembayaran berhasil, tetapi stok akun sedang habis. Akun akan dikirim otomatis begitu stok terisi. Simpan ID transaksi kamu.",
      }
    }
    accountAssigned = true

    const details = {
      type: "alight-motion" as const,
      productName: product.name,
      duration: product.duration,
      accountType: product.type as "sharing" | "private",
      ...(isPrivate
        ? (() => { const c = getStockContact(account); return { adminWhatsapp: c.whatsapp, adminTelegram: c.telegram } })()
        : { accountEmail: account.email, accountPassword: account.password }),
    }

    const saved = await completeAlightMotionPaymentProcessing(transactionId, details)
    if (!saved) {
      return { success: false, status: "processing" as const, error: "Akun sudah dialokasikan tetapi transaksi belum dapat difinalisasi. Cek kembali beberapa saat lagi." }
    }

    await deliverAlightMotionEmail(transactionId)

    try {
      const remaining = await countAlightMotionStock(payment.planId)
      const tg = await sendAlightMotionTelegramNotification(payment.createdAt, payment.amount, product.name, payment.email, remaining, isPrivate)
      if (!tg.success) console.error("AM Telegram failed:", tg.error)
    } catch (error) {
      console.error("AM Telegram exception:", error)
    }

    return { success: true, status: "completed" as const, alightMotionDetails: details }
  } catch (error) {
    console.error("Gagal memproses AM:", error)
    // Akun idempotent per transaksi, jadi aman dikembalikan ke "paid" untuk dicoba lagi.
    await releasePaymentProcessing(transactionId)
    return {
      success: false,
      status: (accountAssigned ? "processing" : "paid") as "processing" | "paid",
      error: error instanceof Error ? error.message : "AM Premium gagal diproses",
    }
  }
}


// ---------- Noxa Floting AI ----------
// Beli  : key dibuat otomatis, tampil di invoice + dikirim ke email.
// Perpanjang: key diperpanjang otomatis, hasil cukup tampil di invoice (TIDAK dikirim ke email).
// Keduanya idempotent per transaksi, jadi aman diulang kalau callback/polling jalan bersamaan.
async function deliverNoxaEmail(transactionId: string) {
  try {
    const payment = await getPayment(transactionId)
    const d = payment?.noxaDetails
    if (!payment || payment.status !== "completed" || !d || d.mode !== "buy" || !d.key || !payment.email) return
    if (!(await acquireEmailSlot(transactionId))) return

    const result = await sendNoxaKeyEmail({
      to: payment.email,
      productName: d.productName,
      duration: d.duration,
      key: d.key,
      transactionId,
    })
    if (result.success) await markEmailSent(transactionId)
    else {
      console.error("Noxa email failed, akan dicoba lagi:", result.error)
      await releaseEmailSlot(transactionId)
    }
  } catch (error) {
    console.error("Noxa email exception:", error)
    await releaseEmailSlot(transactionId)
  }
}

async function processNoxa(payment: NonNullable<Awaited<ReturnType<typeof getPayment>>>, transactionId: string) {
  try {
    const mode: "buy" | "extend" = payment.noxaMode === "extend" ? "extend" : "buy"
    const days = Number(payment.noxaDays)
    if (!Number.isInteger(days) || days < 1) throw new Error("Durasi key tidak valid")

    const duration = { label: noxaDurationLabel(days), days, permanent: false }
    const productName = payment.productName || "Noxa Floting AI"
    let details: NoxaDetails

    if (mode === "extend") {
      const key = String(payment.noxaKey || "")
      const result = await extendNoxaKey(key, duration, transactionId)
      if (!result.ok) {
        await releasePaymentProcessing(transactionId)
        return {
          success: false,
          status: "paid" as const,
          error: `Pembayaran berhasil, tetapi key belum bisa diperpanjang: ${result.message} Hubungi admin dan sertakan ID transaksi ${transactionId}.`,
        }
      }
      details = {
        type: "noxa",
        mode,
        productName,
        duration: duration.label,
        days,
        keyMasked: maskNoxaKey(key),
        expiresAt: result.expiresAt ?? null,
        message: result.message,
      }
    } else {
      const key = await createNoxaKeyForOrder(
        duration,
        { email: payment.email, userId: payment.userId, username: undefined },
        transactionId,
      )
      details = { type: "noxa", mode, productName, duration: duration.label, days, key, keyMasked: maskNoxaKey(key) }
    }

    const saved = await completeNoxaPaymentProcessing(transactionId, details, mode === "buy")
    if (!saved) {
      return {
        success: false,
        status: "processing" as const,
        error: "Key sudah diproses tetapi transaksi belum dapat difinalisasi. Cek kembali beberapa saat lagi dan jangan ulangi pembayaran.",
      }
    }

    if (mode === "buy") await deliverNoxaEmail(transactionId)

    try {
      const tg = await sendNoxaTelegramNotification(payment.createdAt, payment.amount, productName, payment.email, mode)
      if (!tg.success) console.error("Noxa Telegram failed:", tg.error)
    } catch (error) {
      console.error("Noxa Telegram exception:", error)
    }

    return { success: true, status: "completed" as const, noxaDetails: details }
  } catch (error) {
    console.error("Gagal memproses Noxa:", error)
    await releasePaymentProcessing(transactionId)
    return {
      success: false,
      status: "paid" as const,
      error: error instanceof Error ? error.message : "Pembayaran berhasil tetapi key gagal diproses. Hubungi admin dengan ID transaksi.",
    }
  }
}
