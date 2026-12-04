export const pterodactylConfig = {
  domain: (process.env.PANEL_DOMAIN || "https://panelprivatemngyaanzpanel7631.buyervps.my.id").replace(/\/$/, ""),
  apiKey: process.env.PANEL_APIKEY,
  nests: "5",
  nestsGame: "2",
  egg: "15",
  eggSamp: "16",
  location: "1",
}

export const appConfig = {
  whatsappChannelLink: "https://whatsapp.com/channel/0029Valq3pQHVvThh0GDrh1w",
  nameHost: "BROCK STORE",

  brand: {
    // Logo tampilan web (navbar, login, home). Ganti file ini kalau mau pakai logo baru.
    logo: "/brock-logo.png",
    // Ikon browser / riwayat / tab / layar utama HP. Ganti file-file ini bersamaan dengan logo.
    favicon: "/favicon.ico",
    icon32: "/favicon-32.png",
    icon192: "/icon-192.png",
    icon512: "/icon-512.png",
    appleIcon: "/apple-touch-icon.png",
  },

  // Kontak admin, dipakai di email, invoice, dan notifikasi.
  contact: {
    whatsappNumber: "083112108527",
    whatsappUrl: "https://wa.me/6283112108527",
    telegramUsername: "@brockstoreid",
    telegramUrl: "https://t.me/brockstoreid",
  },

  // Tombol yang muncul di SEMUA email pesanan (Panel, Admin Panel, Redfinger, AM Sharing & Private).
  emailChannels: {
    whatsappChannel: {
      label: "Ikuti Saluran Brock Store",
      url: "https://whatsapp.com/channel/0029Valq3pQHVvThh0GDrh1w",
    },
    allTransaksi: {
      label: "All Transaksi",
      url: "https://t.me/alltransakibrockstore",
    },
  },

  feeMin: 135,
  feeMax: 136,

  garansi: {
    warrantyDays: 30,
    replaceLimit: 5,
  },

  pay: {
    api_key: process.env.SAKURUPIAH_APIKEY,
    api_id: process.env.SAKURUPIAH_ID,
  },

  emailSender: {
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    auth: {
      user: "brockstore71@gmail.com",
      pass: process.env.GMAIL_PASSWORD,
    },
    from: "TIM BROCK STORE <brockstore71@gmail.com>",
  },

  auth: {
    verificationCodeMinutes: 5,
    resetPasswordMinutes: 5,
    resendVerificationCooldownSeconds: 60,
    // Heartbeat hanya berjalan saat BROCK STORE terlihat.
    heartbeatSeconds: 20,
    // Tanpa heartbeat selama 5 menit = sesi berakhir.
    awaySessionMinutes: 5,
  },

  emailTemplates: {
    panelBot: {
      subject: "DATA PANEL BOT ANDA",
      title: "PEMBAYARAN PANEL BOT BERHASIL",
    },
    adminPanel: {
      subject: "DATA AKUN ADMIN PANEL ANDA",
      title: "PEMBAYARAN ADMIN PANEL BERHASIL",
    },
    redfinger: {
      subject: "KODE REDFINGER ANDA",
      title: "PEMBAYARAN REDFINGER BERHASIL",
    },
    amSharing: {
      subject: "AKUN AM PREMIUM SHARING ANDA",
      title: "PEMBAYARAN AM PREMIUM SHARING BERHASIL",
    },
    amPrivate: {
      subject: "PESANAN AM PREMIUM PRIVATE ANDA",
      title: "PEMBAYARAN AM PREMIUM PRIVATE BERHASIL",
    },
    noxa: {
      subject: "KEY NOXA FLOTING AI ANDA",
      title: "PEMBAYARAN KEY NOXA FLOTING AI BERHASIL",
    },
    verification: {
      subject: "KODE VERIFIKASI PENDAFTARAN",
      title: "VERIFIKASI EMAIL BROCK STORE",
    },
    resetPassword: {
      subject: "RESET PASSWORD BROCK STORE",
      title: "PERMINTAAN RESET PASSWORD",
    },
  },

  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || "",
    ownerId: process.env.TELEGRAM_OWNER_ID || "",
  },

  mongodb: {
    uri: process.env.MONGODB_URL,
    dbName: "Cluster0",
  },

  // Role Developer: titel muncul di profil + akses fitur Crate Key Noxa AI.
  // Cara kasih role: set field role: "developer" di collection users (MongoDB),
  // ATAU isi env DEVELOPER_USERNAMES / DEVELOPER_EMAILS (pisah koma), contoh: nuradi
  developer: {
    label: "Developer",
    usernames: (process.env.DEVELOPER_USERNAMES || "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean),
    emails: (process.env.DEVELOPER_EMAILS || "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean),
  },

  // Penyimpanan key Noxa AI: database "key", collection "noxa_floting_ai".
  noxaKey: {
    dbName: "key",
    collection: "noxa_floting_ai",
    prefix: "NOXA",
    maxDays: 3650,
    graceDays: 7, // key yang sudah habis tapi belum diperpanjang dalam 7 hari akan dihapus dari MongoDB
  },

  // Produk Noxa Floting AI (jual key + perpanjang key).
  noxaStore: {
    name: "Noxa Floting AI",
    // Gambar produk Noxa Floting AI. Ganti URL ini (png/jpg) kalau mau pakai gambar lain.
    image: "https://cdn.imagetourls.com/uploads/tyImg/15jlvwNZ7.png",
    pricePerDay: 3000, // harga per hari untuk durasi bebas (2 hari = 6.000)
    customMinDays: 1,
    customMaxDays: 365,
  },

  alightMotion: {
    sharing: {
      name: "AM Premium Sharing 1 Tahun",
      price: 3000,
      delivery: "automatic",
    },
    private: {
      name: "AM Premium Private 1 Tahun",
      price: 7000,
      // Private diproses MANUAL oleh admin (pembeli hubungi WA/Telegram + kirim SS email & ID transaksi).
      delivery: "manual",
      adminWhatsapp: "https://wa.me/6283112108527",
    },
  },

  socialMedia: {
    whatsapp: "https://wa.me/6283112108527",
    whatsappChannel: "https://whatsapp.com/channel/0029Valq3pQHVvThh0GDrh1w",
    allTransaksi: "https://t.me/alltransakibrockstore",
    telegram: "https://t.me/brockstoreidd",
    tiktok: "https://www.tiktok.com/@brockstoree",
    instagram: "https://www.instagram.com/nuradistore",
  },
}