# Catatan Riwayat & Keputusan Logic

Dokumen ini merangkum perubahan logic penting agar mudah dilanjutkan lagi oleh developer/AI berikutnya.

## Sync Rank & W/L (`server.js`)

- `applyAccountRankToOverlay(source, { baseline })`:
  - Memakai `syncedRoleId` untuk mendeteksi role/akun.
  - Ganti role: reset `wins`, `losses`, `streak`, `history`, `startRankLevel`, dan goal (`goalRankLevel=186`, `goalStars=50`, `goalLabel='Road to Glory'`).
  - Sync pertama/migrasi (`syncedRoleId == null`): samakan `rankLevel` tanpa menghapus progress lama; `startRankLevel` hanya di-reset jika state benar-benar fresh (`history` kosong, W/L 0, start 136).
  - Fallback tanpa `roleId`: sentinel `syncedRoleId = 'unknown'`.
  - `baseline: true` (dipakai saat `/api/auth/sync-toggle` mengaktifkan sync): samakan rank tanpa menambah W/L/history.
  - Auto-sync **tidak pernah** menghitung W/L atau streak dari selisih bintang, karena ada double star, star protection, MVP bonus, dan match tanpa perubahan rank.
- Polling auth default: `AUTH_POLL_MS = 15_000` (bisa dioverride env `POLL_MS`).

## Alur Input W/L

- Tombol utama `WIN (+1 W, +1★)` / `LOSE (+1 L, -1★)`, koreksi bintang (`star`), dan `set-rank` mengubah rank lokal dan **mematikan auto-sync** (`disableAutoSync()`).
- Saat auto-sync aktif, alur yang disarankan:
  - Rank mengikuti polling Moonton.
  - Catat W/L lewat tombol koreksi `win-only` / `lose-only` di UI (atomik di server, tidak mengubah rank/sync).
  - `win-only` / `lose-only` juga memperbarui `streak` (delta positif menambah/reset streak; delta negatif mengoreksi streak arah yang sama).
- Stream Deck:
  - `GET /api/sd/win` dan `/api/sd/lose`: saat `syncRankToOverlay=true` otomatis memanggil `win-only` / `lose-only`; saat sync off tetap perilaku lama (ubah rank + W/L).
  - Endpoint eksplisit: `GET /api/sd/win-only?delta=1`, `GET /api/sd/lose-only?delta=1`.
- `set-wl` masih ada di server tapi UI koreksi W/L sudah memakai `win-only`/`lose-only`.

## Auto-refresh JWT

- `server.js`:
  - `decodeJwtMeta()` mengembalikan `expMs`.
  - Saat `fetchAccountData()` melihat sisa JWT ≤ `JWT_REFRESH_BEFORE_MS` (default 5 menit) atau saat Moonton menolak token (`401/403`), memanggil `triggerJwtRefresh()`.
  - Di aplikasi Tauri: `POST ${TAURI_BRIDGE_URL}/refresh-jwt`.
  - Di mode dev/non-Tauri: spawn `login.js` dengan `LOGIN_HEADLESS=1`, `LOGIN_TIMEOUT_MS=25000` memakai profile `.chrome-profile`.
  - Cooldown refresh 30 detik; kalau refresh gagal setelah ±32 detik muncul pesan untuk login ulang.
  - Endpoint manual: `POST /api/auth/auto-refresh`.
- `src-tauri/src/lib.rs`:
  - `open_moonton_window(app, label, visible, auto_close_ms)`.
  - Login manual: label `moonton-login`, visible.
  - Refresh otomatis: label `moonton-refresh`, `visible(false)`, `skip_taskbar(true)`, auto-close 30 detik, memakai `LOGIN_CAPTURE_SCRIPT` yang sama untuk menangkap JWT dari header fetch/XHR, localStorage/sessionStorage, dan cookie lalu callback ke `/api/auth/set-token`.
- Catatan: auto-refresh hanya berhasil jika sesi login webview/profile browser masih aktif. Kalau sesi Moonton sudah habis, user tetap perlu login manual sekali.

## Cek Update

- `/api/app/check-update` di desktop Tauri memanggil bridge lokal → `updater.check()` → `update.download_and_install()`.
- Update diunduh otomatis di background (paket update Tauri/NSIS/app), tidak perlu download manual dari GitHub; user perlu restart aplikasi setelah selesai.
- Di mode web/dev hanya mengembalikan pesan bahwa auto-update aktif di aplikasi desktop.
- Belum ada mekanisme update tanpa download paket exe/dmg/app; itu butuh arsitektur remote-load UI/logic.

## Versi & Release

- `v1.1.0` — commit `06b07ce` (tag sudah di-push):
  - Auto-refresh JWT (hidden Tauri webview + fallback headless Chrome).
  - Perbaikan logic sync W/L, koreksi `win-only`/`lose-only`, Stream Deck, baseline sync, reset role/goal, polling 15 detik.
- Versi ada di `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`.
- Release workflow `.github/workflows/release.yml` dipicu push tag `v*`; build Windows (`MLBB Tracker.exe`), macOS universal (`MLBB Tracker.dmg`), dan artifact updater (`latest.json`).
- `.build-key` / `MLBB_BUILD_KEY` dan `TAURI_SIGNING_PRIVATE_KEY` diperlukan untuk build release.

## Testing yang Pernah Dilakukan

- `node --check server.js` dan `node --check login.js`.
- `npm run build` (Vite + verify-build) lolos.
- `cargo check` di `src-tauri` lolos.
- Smoke test server di `MLBB_DATA_DIR` temp:
  - `/api/sd/win` & `/api/sd/lose` saat sync aktif: W/L + streak berubah, rank tetap, sync tetap `true`.
  - Start server + `GET /api/state` HTTP 200.
