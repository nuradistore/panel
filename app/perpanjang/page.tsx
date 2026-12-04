import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Navbar from "@/components/navbar"
import { LoadingScreen } from "@/components/loading-screen"
import { SocialMediaButton } from "@/components/social-media-button"
import { Footer } from "@/components/footer"
import { NoxaExtendForm } from "@/components/noxa-extend-form"
import { getUserBySession, SESSION_COOKIE } from "@/lib/auth"

export const metadata = {
  title: "Perpanjang Key Noxa Floting AI | BROCK STORE",
  description: "Perpanjang masa aktif key Noxa Floting AI kamu. Bisa untuk tamu maupun member.",
}

export default async function PerpanjangPage() {
  const cookieStore = await cookies()
  const user = await getUserBySession(cookieStore.get(SESSION_COOKIE)?.value)
  // Member yang sudah login memperpanjang key lewat halaman Profil.
  if (user) redirect("/account#perpanjang-key")

  const account = user ? { username: user.username, email: user.email } : null

  return (
    <>
      <LoadingScreen />
      <div className="min-h-screen bg-[#070A10] text-white">
        <Navbar user={account} />
        <SocialMediaButton />

        <main className="relative overflow-hidden pt-28 pb-20 md:pt-36">
          <div className="absolute inset-0 hero-grid opacity-30" />
          <div className="absolute -top-32 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-cyan-400/10 blur-[100px]" />

          <div className="relative mx-auto max-w-2xl px-4 md:px-6">
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                <span className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,.9)]" />
                Perpanjang Key
              </div>
              <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight md:text-5xl">
                Key habis?
                <span className="block bg-gradient-to-r from-cyan-300 via-sky-300 to-violet-300 bg-clip-text text-transparent">Lanjut lagi, tanpa ribet.</span>
              </h1>
              <p className="mt-4 text-sm leading-7 text-slate-400">
                Masukkan key Noxa Floting AI kamu, pilih durasi, lalu bayar QRIS. Key aktif lagi otomatis. Berlaku untuk tamu dan member.
              </p>
            </div>

            <NoxaExtendForm />
          </div>
        </main>

        <Footer />
      </div>
    </>
  )
}
