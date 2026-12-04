"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { AlertCircle, CheckCircle2, ChevronRight, KeyRound, Loader2, RefreshCw, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createPayment } from "@/app/actions/create-payment"
import { checkNoxaKeyForExtend } from "@/app/actions/noxa-extend"
import { buildNoxaOrder } from "@/data/noxa-products"
import { NoxaProductPicker, NoxaShowcase } from "@/components/noxa-products"
import { StatusModal } from "@/components/status-modal"
import { useToast } from "@/hooks/use-toast"
import { formatDate, formatRupiah } from "@/lib/utils"
import type { NoxaKeyInfo } from "@/lib/noxa-key"

const STATUS_LABEL: Record<string, string> = {
  active: "Aktif",
  unused: "Belum dipakai",
  expired: "Sudah habis (masih bisa diperpanjang)",
}

export function NoxaExtendForm({ variant = "page" }: { variant?: "page" | "profile" }) {
  const [key, setKey] = useState("")
  const [info, setInfo] = useState<NoxaKeyInfo | null>(null)
  const [checking, setChecking] = useState(false)
  const [selected, setSelected] = useState("")
  const [days, setDays] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const [modal, setModal] = useState<{ open: boolean; title: string; message: string }>({ open: false, title: "", message: "" })

  const router = useRouter()
  const { toast } = useToast()

  const cleanKey = key.trim().toUpperCase()
  const order = selected ? buildNoxaOrder(selected, Number(days), "extend") : null

  const checkKey = async () => {
    if (!cleanKey) {
      toast({ title: "Key belum diisi", description: "Masukkan key Noxa kamu terlebih dahulu.", variant: "destructive" })
      return
    }
    setChecking(true)
    try {
      setInfo(await checkNoxaKeyForExtend(cleanKey))
    } finally {
      setChecking(false)
    }
  }

  const submit = async () => {
    if (submitting) return

    if (!cleanKey) {
      toast({ title: "Key belum diisi", description: "Masukkan key Noxa yang mau diperpanjang.", variant: "destructive" })
      return
    }
    if (!order) {
      toast({ title: "Durasi belum dipilih", description: "Pilih durasi perpanjangan terlebih dahulu.", variant: "destructive" })
      return
    }
    if (!order.ok) {
      toast({ title: "Jumlah hari belum valid", description: order.error, variant: "destructive" })
      return
    }

    setSubmitting(true)
    try {
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Gateway pembayaran tidak merespons. Coba lagi beberapa saat.")), 15000),
      )

      const result = await Promise.race([
        createPayment(selected, "Noxa Floting AI", "", "noxa-ai", { mode: "extend", key: cleanKey, days: Number(days) }),
        timeout,
      ])

      if (!result.success || !result.transactionId) {
        throw new Error(result.error || "Pembayaran belum dapat dibuat.")
      }

      router.push(`/invoice/${result.transactionId}`)
    } catch (error) {
      setModal({
        open: true,
        title: "Perpanjang belum bisa dilanjutkan",
        message: error instanceof Error ? error.message : "Terjadi kesalahan saat membuat pembayaran.",
      })
      setSubmitting(false)
    }
  }

  const modalNode = (
    <StatusModal
      isOpen={modal.open}
      onClose={() => setModal((m) => ({ ...m, open: false }))}
      type="error"
      title={modal.title}
      message={modal.message}
    />
  )

  const keyField = (
    <div>
      <div className="flex gap-2">
        <Input
          value={key}
          onChange={(e) => {
            setKey(e.target.value)
            setInfo(null)
          }}
          placeholder="NOXA-XXXX-XXXX-XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="h-12 rounded-xl border-white/10 bg-[#070B15] font-mono text-white placeholder:text-slate-600 focus:border-cyan-300/50 focus:ring-cyan-300/20"
        />
        <Button
          type="button"
          onClick={checkKey}
          disabled={checking}
          className="h-12 shrink-0 rounded-xl border border-white/10 bg-white/[0.05] px-4 font-bold text-white hover:bg-white/[0.09]"
        >
          {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Search className="mr-1.5 h-4 w-4" />Cek</>}
        </Button>
      </div>

      {info && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-3 flex items-start gap-3 rounded-2xl border p-3.5 text-xs leading-5 ${
            info.ok ? "border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-100" : "border-rose-300/20 bg-rose-300/[0.05] text-rose-100"
          }`}
        >
          {info.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />}
          {info.ok ? (
            <div>
              <b className="block text-sm">Key ditemukan</b>
              Status: {STATUS_LABEL[info.status] || info.status} · Paket: {info.duration}
              {info.expiresAt ? <><br />Habis: {formatDate(info.expiresAt)}</> : <><br />Masa aktif mulai dihitung saat key pertama kali dipakai.</>}
            </div>
          ) : (
            <div>{info.message}</div>
          )}
        </motion.div>
      )}
    </div>
  )

  const submitButton = (
    <Button
      type="button"
      onClick={submit}
      disabled={submitting}
      className="h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-300 via-sky-300 to-violet-300 font-black text-[#041017] shadow-[0_14px_45px_rgba(34,211,238,.14)] hover:brightness-110 disabled:opacity-40"
    >
      {submitting ? (
        <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Membuat pembayaran...</>
      ) : (
        <><RefreshCw className="mr-2 h-5 w-5" />Perpanjang{order && order.ok ? ` · ${formatRupiah(order.price)}` : ""}<ChevronRight className="ml-2 h-5 w-5" /></>
      )}
    </Button>
  )

  // Varian profil member: satu blok di halaman Profil, gaya sama seperti "Crate Key Noxa AI".
  if (variant === "profile") {
    return (
      <>
        <div id="perpanjang-key" className="scroll-mt-24 border-t border-white/10 p-5 md:p-7">
          <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[.18em] text-slate-500">
            <KeyRound className="h-4 w-4 text-violet-300" />
            Perpanjang Key Noxa AI
          </div>

          <div className="space-y-5 rounded-2xl border border-violet-300/15 bg-violet-300/[.035] p-4">
            <p className="text-xs leading-5 text-slate-400">
              Masukkan key kamu, pilih durasi, lalu bayar QRIS. Bukti perpanjangan tampil di layar, tidak dikirim ke email.
            </p>

            {keyField}

            <div>
              <p className="mb-3 text-[10px] font-black uppercase tracking-[.18em] text-slate-500">Pilih durasi</p>
              <NoxaProductPicker selected={selected} onSelect={setSelected} days={days} onDaysChange={setDays} showShowcase={false} />
            </div>

            {submitButton}
          </div>
        </div>

        {modalNode}
      </>
    )
  }

  return (
    <>
      <div className="space-y-5">
        <NoxaShowcase compact />

        <div className="overflow-hidden rounded-[28px] border border-cyan-300/10 bg-[#0A1020]/95 shadow-[0_30px_90px_rgba(0,0,0,.35)]">
          <div className="border-b border-white/8 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,.12),transparent_45%),radial-gradient(circle_at_top_right,rgba(139,92,246,.10),transparent_42%)] p-5 md:p-7">
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-cyan-300">Perpanjang Key</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-white">Masukkan key kamu</h2>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              Tanpa perlu login dan tanpa email. Bukti perpanjangan langsung tampil di layar setelah pembayaran berhasil.
            </p>
          </div>

          <div className="space-y-6 p-4 md:p-7">
            <div>
              <label className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-400">
                <span className="text-cyan-300"><KeyRound className="h-4 w-4" /></span>
                Key Noxa
              </label>
              {keyField}
            </div>

            <div>
              <p className="mb-3 text-xs font-bold text-slate-400">Pilih durasi perpanjangan</p>
              <NoxaProductPicker selected={selected} onSelect={setSelected} days={days} onDaysChange={setDays} showShowcase={false} />
            </div>

            {submitButton}
          </div>
        </div>
      </div>

      {modalNode}
    </>
  )
}
