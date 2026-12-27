# MLBB Rank Tracker (Unofficial)

> **UNOFFICIAL / FAN-MADE PROJECT** — Bukan produk resmi, tidak berafiliasi,
> tidak disponsori, dan tidak diendorse oleh Moonton. "Mobile Legends: Bang
> Bang" dan seluruh aset/logo/ikon terkait adalah milik Moonton.

Aplikasi lokal untuk tracking rank Mobile Legends: Bang Bang, lengkap dengan
dashboard React 19, overlay OBS dengan beberapa tema, target rank, dan login
opsional langsung ke API Moonton (tanpa proxy auth pihak ketiga).

## Fitur

- Dashboard React 19 + Astryx dengan statistik rank, win/loss, streak, goal.
- Overlay OBS lokal dengan 5 tema (esports, pixel, minimal, cyber, royal).
- Sinkronisasi profil & rank langsung dari Moonton API (opsional).
- Login Moonton lewat jendela Chrome biasa (Puppeteer), token disimpan lokal.
- Snapshot lokal: 134 hero, 180 equipment, 12 battle spell.
- Update rank manual atau otomatis, riwayat rank, dan target tier.
- Build produksi terproteksi hash + segel HMAC + obfuscation.

## Persyaratan

- Node.js 22 atau lebih baru
- npm
- Google Chrome / Brave / Chromium (hanya untuk fitur login Moonton)

## Instalasi

```bash
git clone <url-repo> mlbb
cd mlbb
npm install
```

## Mode Development (terkunci hash + source lock)

```bash
npm run dev
```

- Menjalankan server lokal (`http://127.0.0.1:3456`) dan Vite dev server
  (`http://127.0.0.1:5173`).
- **Wajib `.build-key` / `MLBB_BUILD_KEY` yang valid** (sama seperti build).
- `dev.js`, `vite.config.mjs`, `server.js`, `login.js`, `scripts/verify-build.js`,
  dan `scripts/build-secure.js` ikut disegel di `dist/build-meta.json`.
  Jika salah satu diubah, `npm run dev` ditolak sampai kamu menjalankan ulang
  `npm run build` (butuh hash) untuk menandatangani ulang segel.
- Karena `dist/` tidak di-commit, clone baru perlu menjalankan `npm run build`
  sekali sebelum `npm run dev`.

## Mode Build Produksi (wajib hash milikmu)

Build hanya bisa dijalankan oleh pemegang kode hash rahasia yang cocok.
Simpan kode unikmu di file `.build-key` (gitignored, permission `0600`) atau
set environment variable `MLBB_BUILD_KEY`:

```bash
# Opsi 1: file lokal (jangan di-commit / jangan dibagikan)
printf '%s' 'KODE-RAHASIA-KAMU' > .build-key
chmod 600 .build-key

# Opsi 2: environment variable
export MLBB_BUILD_KEY='KODE-RAHASIA-KAMU'

npm run build
```

`npm run build` akan:

1. Memverifikasi kode build terhadap salted scrypt hash yang tertanam di
   `scripts/verify-build.js`. Kode lain akan ditolak.
2. Membangun frontend React ke `dist/`.
3. Membundel + mengobfuskasi `server.js` dan `login.js` ke `dist-server/`
   (`server.cjs`, `login.cjs`).
4. Menyegel semua file build (`dist/` + `dist-server/`) dengan HMAC-SHA256
   turunan kode build ke `dist/build-meta.json`.

Jalankan versi produksi:

```bash
npm start
# sama dengan: node dist-server/server.cjs
```

Saat `npm start`, server akan memeriksa ulang kode build, segel HMAC, dan
SHA-256 setiap file build. Jika ada file yang diubah, dihapus, atau segel
dipalsukan, server menolak berjalan.

## Keamanan: apa yang dilindungi & batasannya

Dilindungi:

- `npm run dev`, `npm run build`, `npm start`, dan `vite` tanpa kode hash yang
  benar → ditolak.
- Mengubah `dist/assets/*`, `dist/index.html`, `dist-server/server.cjs`,
  `dist-server/login.cjs`, atau `dist/build-meta.json` → ditolak saat runtime.
- Mengubah `scripts/dev.js`, `vite.config.mjs`, `server.js`, `login.js`,
  `scripts/verify-build.js`, atau `scripts/build-secure.js` tanpa build ulang
  dengan hash yang benar → ditolak oleh source lock.
- Source server & login diobfuskasi (control-flow flattening, string array
  encoding, self-defending) untuk menyulitkan pembacaan logika/patch.
- `.build-key`, `.session.json`, `.state.json`, `.chrome-profile/` tidak
  di-commit ke git.

Batasan penting (jujur):

- Aplikasi lokal berbasis Node.js/JavaScript **tidak bisa 100% anti-reverse
  engineering**. Siapa pun yang memegang source lengkap dan mengubah gate di
  file source-nya sendiri tetap bisa mencoba menjalankan salinan lokalnya.
- Proteksi di repo adalah lapisan pengeras (hash gate, segel integritas,
  source lock, obfuscation), bukan jaminan mutlak.
- Untuk distribusi nyata, bagikan **hanya hasil build** yang diperlukan
  (tanpa folder source, tanpa `.build-key`) dan tetap sadari obfuscation hanya
  menaikkan usaha untuk membongkar.
- Jangan pernah commit atau kirim JWT/session/`.build-key` ke siapa pun.

## Konfigurasi Environment

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Host server lokal |
| `PORT` | `3456` | Port server lokal |
| `MLBB_BUILD_KEY` | — | Kode hash build (wajib saat build/`npm start`) |
| `MLBB_DEV` | — | Di-set otomatis oleh `npm run dev` (mode source + dev lock) |
| `POLL_MS` | `60000` | Interval polling rank saat sync aktif |
| `CHROME_PATH` | auto-detect | Path Chrome untuk login |
| `LOGIN_TIMEOUT_MS` | `300000` | Timeout jendela login |
| `SERVER_HOST` / `SERVER_PORT` | `127.0.0.1` / `3456` | Target `login.js` |

## Struktur Proyek

```text
mlbb/
├── data/snapshot.json        # Snapshot hero/equipment/spell
├── public/                   # Ikon rank & background statis
├── src/                      # Source React (dashboard & overlay)
├── scripts/
│   ├── dev.js                # Jalankan server + vite (tanpa hash)
│   ├── verify-build.js       # Gate hash, segel HMAC, verifikasi runtime
│   └── build-secure.js       # Bundel + obfuscate server & login
├── server.js                 # Server lokal + API + SSE overlay
├── login.js                  # Auto-capture JWT lewat Chrome
├── dist/                     # Hasil build frontend (gitignored)
├── dist-server/              # Hasil build server terobfuskasi (gitignored)
├── LICENSE                   # Unofficial Non-Commercial License 1.0
└── README.md
```

## Endpoint Lokal Penting

- `GET /dashboard` — dashboard utama
- `GET /overlay` — overlay OBS (`?theme=esports|pixel|minimal|cyber|royal`)
- `GET /api/state` — state rank & statistik
- `GET /api/auth/status` — status login Moonton
- `POST /api/auth/login` — buka jendela login Moonton
- `POST /api/auth/set-token` — simpan JWT hasil login
- `POST /api/auth/logout` — hapus sesi lokal
- `GET /build-meta.json` — metadata build + segel

## Lisensi & Disclaimer

Kode proyek ini menggunakan **MLBB Rank Tracker — Unofficial Non-Commercial
License 1.0** (lihat [LICENSE](./LICENSE)). Penggunaan hanya untuk keperluan
pribadi dan non-komersial. Dilarang menjual, mendistribusikan ulang source/build,
atau mengklaim proyek ini resmi milik/afiliasi Moonton.

Seluruh aset game Mobile Legends: Bang Bang tetap milik Moonton. Proyek ini
dibuat oleh penggemar untuk penggunaan lokal pribadi, tanpa jaminan apa pun.
