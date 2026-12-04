"use client"

import type React from "react"
import { motion } from "framer-motion"
import { Check, EyeOff, Minus, Plus, ScanLine, ShieldCheck, Sparkles, Youtube, Zap } from "lucide-react"
import { appConfig } from "@/data/config"
import { NOXA_CUSTOM_ID, noxaProducts } from "@/data/noxa-products"
import { formatRupiah } from "@/lib/utils"

export const noxaFeatures: { icon: React.ReactNode; label: string }[] = [
  { icon: <ScanLine className="h-3.5 w-3.5" />, label: "Scan" },
  { icon: <Youtube className="h-3.5 w-3.5" />, label: "YouTube" },
  { icon: <ShieldCheck className="h-3.5 w-3.5" />, label: "Anti SS" },
  { icon: <EyeOff className="h-3.5 w-3.5" />, label: "Mode Samar" },
  { icon: <Sparkles className="h-3.5 w-3.5" />, label: "Dan masih banyak lagi" },
]

// Gambar produk Noxa Floting AI (URL diatur di data/config.ts -> noxaStore.image).
export function NoxaImage({ className = "" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={appConfig.noxaStore.image}
      alt={appConfig.noxaStore.name}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={`object-cover ${className}`}
    />
  )
}

export function NoxaShowcase({ compact = false }: { compact?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-[22px] border border-cyan-300/15 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,.14),transparent_50%),radial-gradient(circle_at_bottom_right,rgba(139,92,246,.16),transparent_55%)] bg-[#0A1020]">
      <div className="flex items-center gap-4 p-4 sm:p-5">
        <div className="relative shrink-0">
          <div className="absolute -inset-1 rounded-[22px] bg-gradient-to-br from-cyan-300/40 to-violet-400/40 blur-md" />
          <NoxaImage className="relative h-20 w-20 rounded-[20px] border border-white/15 sm:h-24 sm:w-24" />
        </div>

        <div className="min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-cyan-200">
            <Zap className="h-3 w-3" />
            Key Aplikasi
          </span>
          <h3 className="mt-1.5 text-lg font-black leading-tight text-white sm:text-xl">{appConfig.noxaStore.name}</h3>
          <p className="mt-1 text-xs font-semibold text-cyan-200/90">Asisten AI yang melayang di atas layar kamu.</p>
        </div>
      </div>

      {!compact && (
        <p className="px-4 pb-3 text-[12px] leading-6 text-slate-400 sm:px-5">
          Key resmi aplikasi Noxa Floting AI: jendela AI mengambang yang siap dipanggil kapan saja, di atas aplikasi apa pun. Key langsung jadi otomatis setelah pembayaran berhasil, 1 key untuk 1 perangkat.
        </p>
      )}

      <div className="flex flex-wrap gap-1.5 px-4 pb-4 sm:px-5">
        {noxaFeatures.map((f) => (
          <span key={f.label} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-bold text-slate-200">
            <span className="text-cyan-300">{f.icon}</span>
            {f.label}
          </span>
        ))}
      </div>
    </div>
  )
}

export function NoxaProductPicker({
  selected,
  onSelect,
  days,
  onDaysChange,
  showShowcase = true,
}: {
  selected: string
  onSelect: (productId: string) => void
  days: string
  onDaysChange: (value: string) => void
  showShowcase?: boolean
}) {
  const { customMinDays, customMaxDays, pricePerDay } = appConfig.noxaStore
  const customSelected = selected === NOXA_CUSTOM_ID
  const parsedDays = Number(days)
  const validDays = Number.isInteger(parsedDays) && parsedDays >= customMinDays && parsedDays <= customMaxDays

  const step = (delta: number) => {
    const base = validDays ? parsedDays : customMinDays
    const next = Math.min(customMaxDays, Math.max(customMinDays, base + delta))
    onDaysChange(String(next))
  }

  return (
    <div className="space-y-3">
      {showShowcase && <NoxaShowcase />}

      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 gap-2.5 lg:gap-3">
        {noxaProducts.map((product) => {
          const active = selected === product.productId
          return (
            <button
              key={product.productId}
              type="button"
              onClick={() => onSelect(product.productId)}
              className={`group relative min-h-[170px] overflow-hidden rounded-[20px] border p-3 text-left transition-all duration-200 sm:p-4 ${
                active
                  ? "border-cyan-300/60 bg-cyan-300/[0.075] shadow-[0_0_0_1px_rgba(103,232,249,.12),0_18px_44px_rgba(0,0,0,.28)]"
                  : "border-white/8 bg-white/[0.025] hover:-translate-y-0.5 hover:border-cyan-300/25 hover:bg-white/[0.04]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <NoxaImage className="h-8 w-8 shrink-0 rounded-lg border border-white/10" />
                  <h3 className="line-clamp-2 text-[12px] font-black leading-4 text-white sm:text-sm">{product.name}</h3>
                </div>

                {active && (
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-300 text-[#041017]">
                    <Check className="h-4 w-4" />
                  </div>
                )}
              </div>

              <p className="mt-3 text-xl font-black text-cyan-200 sm:text-2xl">
                {formatRupiah(product.price)}
                {product.custom && <span className="ml-1 text-[11px] font-bold text-cyan-200/70">/ hari</span>}
              </p>

              <div className="mt-2 inline-flex rounded-full border border-violet-300/15 bg-violet-300/5 px-2 py-0.5 text-[9px] font-black text-violet-200">
                {product.badge}
              </div>

              <p className="mt-2 line-clamp-3 text-[10px] leading-4 text-slate-500 sm:text-[11px]">{product.description}</p>
            </button>
          )
        })}
      </motion.div>

      {customSelected && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-[20px] border border-cyan-300/20 bg-cyan-300/[0.04] p-4">
          <label className="text-xs font-bold text-slate-300">Mau berapa hari?</label>

          <div className="mt-2 flex items-center gap-2">
            <button type="button" onClick={() => step(-1)} aria-label="Kurangi hari" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-[#070B15] text-white hover:border-cyan-300/40">
              <Minus className="h-4 w-4" />
            </button>

            <input
              inputMode="numeric"
              value={days}
              onChange={(e) => onDaysChange(e.target.value.replace(/\D/g, "").slice(0, 3))}
              placeholder="contoh: 5"
              className="h-12 w-full min-w-0 rounded-xl border border-white/10 bg-[#070B15] px-3 text-center text-lg font-black text-white placeholder:text-slate-600 focus:border-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
            />

            <button type="button" onClick={() => step(1)} aria-label="Tambah hari" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-[#070B15] text-white hover:border-cyan-300/40">
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl border border-white/8 bg-[#070B15] px-3 py-2.5 text-sm">
            <span className="text-slate-400">
              {validDays ? `${parsedDays} hari × ${formatRupiah(pricePerDay)}` : `Isi ${customMinDays}-${customMaxDays} hari`}
            </span>
            <span className="font-black text-cyan-200">{validDays ? formatRupiah(parsedDays * pricePerDay) : "-"}</span>
          </div>
        </motion.div>
      )}
    </div>
  )
}
