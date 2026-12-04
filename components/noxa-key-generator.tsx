"use client"

import { useActionState, useState } from "react"
import { KeyRound, Loader2, RefreshCw, Sparkles } from "lucide-react"
import { createNoxaKeyAction, extendNoxaKeyAction, resetNoxaDeviceAction, revokeNoxaKeyAction, type ExtendState, type NoxaKeyState } from "@/app/actions/noxa-key"
import { CopyButton } from "@/components/copy-button"
import { cn } from "@/lib/utils"

const PRESETS = [
  { value: "7hari", label: "7 Hari Token" },
  { value: "30hari", label: "30 Hari Token" },
  { value: "1tahun", label: "1 Tahun Token" },
  { value: "permanen", label: "Permanen Token" },
]

export interface RecentKey {
  key: string
  deviceId: string | null
  duration: string
  status: string
  createdAt: string
  expiresAt: string | null
  deleteAt: string | null
}

const initial: NoxaKeyState = { ok: false }

export function NoxaKeyGenerator({ recent }: { recent: RecentKey[] }) {
  const [state, action, pending] = useActionState(createNoxaKeyAction, initial)
  const [preset, setPreset] = useState("7hari")
  const [manual, setManual] = useState("")
  const [extState, extAction, extPending] = useActionState(extendNoxaKeyAction, { ok: false } as ExtendState)
  const [extKey, setExtKey] = useState("")

  return (
    <div className="border-t border-white/10 p-5 md:p-7">
      <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[.18em] text-slate-500">
        <KeyRound className="h-4 w-4 text-violet-300" />
        Crate Key Noxa AI
      </div>

      <form action={action} className="rounded-2xl border border-violet-300/15 bg-violet-300/[.035] p-4">
        <input type="hidden" name="preset" value={manual.trim() ? "" : preset} />

        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {PRESETS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => {
                setPreset(p.value)
                setManual("")
              }}
              className={cn(
                "click-motion rounded-xl border px-3 py-2.5 text-xs font-black",
                !manual.trim() && preset === p.value
                  ? "border-cyan-300 bg-cyan-300 text-slate-950"
                  : "border-white/10 bg-white/[.03] text-slate-300 hover:border-cyan-300/30",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className="mt-4 block text-[11px] font-bold uppercase tracking-[.15em] text-slate-500">
          Atau ketik manual
        </label>
        <input
          name="manual"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="contoh: 8day / 8hari / 2 minggu / 3 bulan"
          className="mt-2 w-full rounded-xl border border-white/10 bg-[#070B15] px-4 py-3 text-sm font-bold text-white placeholder:font-normal placeholder:text-slate-600 focus:border-cyan-300/40 focus:outline-none"
        />

        <button
          type="submit"
          disabled={pending}
          className="click-motion mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-300 px-4 py-3 text-sm font-black text-slate-950 hover:bg-violet-200 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {pending ? "Membuat key..." : "Crate Key"}
        </button>

        {state.message && !state.ok && (
          <p className="mt-3 rounded-xl border border-red-400/20 bg-red-400/[.06] p-3 text-xs font-bold text-red-300">
            {state.message}
          </p>
        )}

        {state.ok && state.key && (
          <div className="mt-3 rounded-xl border border-emerald-300/20 bg-emerald-300/[.06] p-3">
            <div className="text-[11px] font-bold uppercase tracking-[.15em] text-emerald-300">
              Key berhasil dibuat ({state.duration})
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="break-all text-sm font-black text-white">{state.key}</code>
              <CopyButton text={state.key} />
            </div>
          </div>
        )}
      </form>

      <form id="perpanjang-key" action={extAction} className="mt-4 rounded-2xl border border-cyan-300/15 bg-cyan-300/[.035] p-4">
        <div className="text-[11px] font-bold uppercase tracking-[.15em] text-slate-500">Perpanjang key</div>
        <input
          name="key"
          value={extKey}
          onChange={(e) => setExtKey(e.target.value)}
          placeholder="NOXA-XXXX-XXXX-XXXX-XXXX"
          className="mt-2 w-full rounded-xl border border-white/10 bg-[#070B15] px-4 py-3 text-sm font-bold text-white placeholder:font-normal placeholder:text-slate-600 focus:border-cyan-300/40 focus:outline-none"
        />
        <input
          name="manual"
          list="noxa-durasi"
          placeholder="tambah durasi: 7hari / 30hari / 1tahun / 8day / permanen"
          className="mt-2 w-full rounded-xl border border-white/10 bg-[#070B15] px-4 py-3 text-sm font-bold text-white placeholder:font-normal placeholder:text-slate-600 focus:border-cyan-300/40 focus:outline-none"
        />
        <datalist id="noxa-durasi">
          <option value="7hari" />
          <option value="30hari" />
          <option value="1tahun" />
          <option value="permanen" />
        </datalist>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Key yang sudah habis masih bisa diperpanjang sampai 7 hari. Lewat dari itu key dihapus otomatis dari database.
        </p>
        <button
          type="submit"
          disabled={extPending}
          className="click-motion mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-3 text-sm font-black text-slate-950 hover:bg-cyan-200 disabled:opacity-60"
        >
          {extPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {extPending ? "Memperpanjang..." : "Perpanjang Key"}
        </button>
        {extState.message && (
          <p className={cn("mt-3 rounded-xl border p-3 text-xs font-bold", extState.ok ? "border-emerald-300/20 bg-emerald-300/[.06] text-emerald-300" : "border-red-400/20 bg-red-400/[.06] text-red-300")}>
            {extState.message}
          </p>
        )}
      </form>

      {recent.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-[.15em] text-slate-500">Key terbaru</div>
          <div className="space-y-2">
            {recent.map((k) => (
              <div key={k.key} className="rounded-xl border border-white/10 bg-white/[.025] p-3">
                <div className="flex items-center justify-between gap-2">
                  <code className="break-all text-xs font-black text-white">{k.key}</code>
                  <CopyButton text={k.key} />
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
                  <span>{k.duration}</span>
                  <span className="uppercase">{k.status}</span>
                  <span>Device: {k.deviceId || "belum terpasang"}</span>
                  {k.expiresAt && <span>Habis: {new Date(k.expiresAt).toLocaleDateString("id-ID")}</span>}
                  {k.status === "expired" && k.deleteAt && <span className="text-amber-300">Dihapus: {new Date(k.deleteAt).toLocaleDateString("id-ID")}</span>}
                </div>
                {k.status !== "revoked" && (
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setExtKey(k.key)
                        document.getElementById("perpanjang-key")?.scrollIntoView({ behavior: "smooth", block: "center" })
                      }}
                      className="click-motion rounded-lg border border-cyan-300/30 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-300/10"
                    >
                      Perpanjang
                    </button>
                    {k.deviceId && (
                      <form action={resetNoxaDeviceAction}>
                        <input type="hidden" name="key" value={k.key} />
                        <button type="submit" className="click-motion rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:border-cyan-300/30">
                          Reset device
                        </button>
                      </form>
                    )}
                    <form action={revokeNoxaKeyAction}>
                      <input type="hidden" name="key" value={k.key} />
                      <button type="submit" className="click-motion rounded-lg border border-red-400/20 px-2.5 py-1 text-[11px] font-bold text-red-300 hover:bg-red-400/10">
                        Revoke
                      </button>
                    </form>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
