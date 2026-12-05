# Scoreboard Padel — Konsep & Rencana Sistem

> Dokumen konsep. Semua path relatif terhadap root proyek `padel-score/`.
> Status: direncanakan, belum diimplementasikan.

## 1. Nama & pola

- **Nama produk:** Padel Scorebug System
- **Elemen di layar:** *scorebug* (istilah industri siaran olahraga)
- **Arsitektur:** multi-tenant **operator console + headless renderer**
  (satu *control plane* mengawasi N *data plane*)
- **Pola sinkronisasi:** **server-authoritative state, replicated by polling**
  — server pemegang kebenaran; klien hanya membaca dan mengirim *action*

## 2. Tujuan & cakupan

Sistem overlay skor padel untuk siaran (vMix/OBS Browser Source), berjalan
lokal di LAN, multi-match (satu match per lapangan), dengan master console,
konsol per match, dan scorebug transparan 1920×1080.

**Termasuk:** multi-match, persistensi, mesin transisi skor, riwayat nama,
UI start/stop server, macOS + Windows.
**Tidak termasuk:** bracket turnamen, streaming ke internet, login/otorisasi,
integrasi langsung API vMix.

## 3. Pengguna & prinsip

- **Operator lapangan:** menilai poin sambil mengawasi lapangan; butuh tombol
  besar, undo instan, tanpa salah klik.
- **Operator master:** memantau semua lapangan, menilai bila perlu.

Prinsip:
1. Server satu-satunya yang mengubah skor (tak ada hitung di klien).
2. Satu klik = satu perubahan yang bisa dibatalkan (undo).
3. Skor tak boleh hilang saat server mati/restart.
4. Nol dependency Node; jalan offline; instalasi = copy folder.

## 4. Routing

| URL | Isi |
|---|---|
| `/` | Master (control plane) |
| `/<slug>` | Overlay scorebug match itu (vMix Browser Source) |
| `/<slug>/control` | Konsol operator match itu |
| `/api/matches` | Ringkasan semua match |
| `/api/m/<slug>/state` | GET/POST state satu match |
| `/api/match` · `DELETE /api/m/<slug>` | Buat / hapus match |
| `/api/server/shutdown` · `/api/server/restart` | Matikan / mulai ulang proses |

Slug: `^[a-z0-9][a-z0-9-]{0,23}$`; kata terlarang `api, assets, fonts,
controller, overlay, timer, data.js, favicon`. Slug tak dikenal → 404 dengan
tautan ke master.

## 5. State & persistensi

```json
{
  "schema": 1,
  "rev": 42,
  "matches": {
    "match1": {
      "rev": 17,
      "teams": [
        { "name": "IZRA A./YUMAIRA S.", "players": [], "games": 0, "points": "0", "tbPoints": 0 },
        { "name": "ARYO J./RIZKI M.",    "players": [], "games": 0, "points": "0", "tbPoints": 0 }
      ],
      "sets": [ { "a": 6, "b": 4 } ],
      "serving": 0,
      "tiebreak": false,
      "format": { "advantage": true, "gamesPerSet": 6, "superTiebreak": true, "tbTarget": 7 },
      "phase": "playing",
      "visible": true,
      "lastOverlaySeen": 0
    }
  },
  "history": { "pairings": [], "names": [] },
  "brand": { "logoFile": "brand.png", "logoHash": "a1b2c3", "handle": "@THEPADELGUY" }
}
```

Aturan bentuk data (mengikat implementasi):
- **Tanpa `setsWon`** — jumlah set dimenangkan selalu diturunkan dari
  `sets.length` per tim. Satu sumber kebenaran, tak ada yang bisa beda.
- **`points`** = label tampilan (`"0"`, `"15"`, `"30"`, `"40"`, `"AD"`);
  **`tbPoints`** = angka mode tie-break (0, 1, 2, …). Keduanya tak pernah
  dipakai bergantian.
- **`serving`** berpindah otomatis saat `Game` ditekan; tombol `Serve`
  hanya untuk koreksi manual.
- **`phase`**: `playing` | `setBreak` | `matchOver`. Diatur server saat
  `set` (cek best-of) — bukan oleh klien.
- **Undo stack hanya di memori** (30 snapshot per match: poin, game, set,
  serve, format). Restart = skor pulih, riwayat undo kosong.
- **`rev`** monotonik per match + satu `rev` global; naik di tiap mutasi
  (lihat §19).
- **`brand` bersifat global** (satu untuk semua match): `logoFile` nama file
  di `data/`, `logoHash` untuk cache-busting, `handle` teks watermark
  (string kosong = tidak tampil).

Persistensi (`data/matches.json`, minified):
- Tulis **atomik** (`matches.json.tmp` → `rename`), debounce 400ms, plus
  `flush()` saat SIGINT/SIGTERM/`beforeExit`.
- Gagal baca (JSON rusak) → pindahkan ke `matches.json.corrupt-<timestamp>`,
  mulai `match1` kosong, catat di log.
- Gagal tulis (disk penuh/read-only) → tetap jalan di memori + flag
  `persistError: true` di respons state.
- Boot pertama (file tak ada): buat direktori `data/` + `match1` kosong.
- Pindah mesin: copy folder `data/` ikut.

## 6. Mesin skor (`score.js`, dieksekusi di server)

| Action | Efek |
|---|---|
| `point` (team, value) | set label poin tim: `0 / 15 / 30 / 40 / AD` (boleh koreksi/lompat) |
| `tbPoint` (team) | `tbPoints++` tim itu (hanya saat `tiebreak: true`) |
| `game` (team) | `games++`; poin **kedua** tim → `0`; `serving` berpindah otomatis |
| `set` (team) | push `{a,b}` ke `sets`; games, poin, `tbPoints` kedua tim → `0`; `tiebreak=false`; cek best-of → `phase` |
| `tb` (on/off) | mode tie-break: poin numerik, target `tbTarget` (7 / super-TB 10) |
| `undo` | pop snapshot memori (poin, game, set, serve, format) |
| `serve` | pindah indikator serve (koreksi manual) |
| `format` | advantage vs golden point; gamesPerSet; superTiebreak |
| `names` | ubah nama tim/pemain; nama baru masuk `history` |
| `visible` | show/hide overlay |
| `reset` | mulai match bersih (pertahankan nama); `tiebreak=false` |
| `resetAll` | bersihkan nama juga |

Catatan:
- Format `advantage=false` (golden point) → tombol `AD` **disembunyikan**.
- Transisi game/set ditekan operator (aplikasi tak menebak), sehingga skor
  selalu bisa dikoreksi tanpa "mustahil".
- `undo` idempoten-sempit: satu pop per permintaan; dua klien menekan
  bersamaan = dua pop (diterima, dicatat di gotcha).
- Setiap action yang mengubah match menaikkan `rev` match itu + `rev` global.

## 7. Tiga permukaan

### 7.1 Master `/`
Baris per match: nama tim, skor (game · poin), status `LIVE/HIDDEN`,
penanda vMix, dan aksi: tombol poin mini `0 15 30 40 AD`, `Game`, `Set`,
`Undo`, `Show/Hide`, `Buka konsol`, `Hapus`.
Header: **+ Match baru**, indikator Server, IP LAN.
Polling `/api/matches` tiap 800ms.

### 7.2 Konsol `/<slug>/control`
- Dua kartu tim besar: nama, poin raksasa, `Game`, `Set`.
- Baris tombol poin per tim: `0 15 30 40 AD` (AD mengikuti format).
- Global: `Tie-break`, **`Undo` besar**, `Serve`, `Edit nama`, `Format`,
  `Show/Hide`, `Reset`.
- Toast konfirmasi tiap aksi; indikator sambungan.

### 7.3 Overlay `/<slug>`
Scorebug terang transparan 1920×1080, posisi `48,48`:

```
┌──────────┬────────────────────────────┬──────┬──────┐
│  LOGO    │  NAMA TIM A (penuh)        │  3   │  15  │
│ 120×120  ├────────────────────────────┼──────┼──────┤
│          │  NAMA TIM B (penuh)        │  6   │  40  │
└──────────┴────────────────────────────┴──────┴──────┘
      @THEPADELGUY   ← handle opsional, di bawah bar
```

- Bar putih `#FFFFFF`, teks `#0B0B0B`; sel angka hitam `#0B0B0B`, angka putih.
- Blok **logo** 120×120 di kiri: gambar logo global (`object-fit: contain`,
  padding 14px, latar transparan); bila belum ada logo, blok memakai warna
  aksen dengan inisial — bar tidak pernah kosong/rusak.
- **Nama penuh, tanpa singkatan**: satu baris per tim; bila panjang, font
  mengecil otomatis (maks 30 karakter) — tidak dipotong ellipsis.
- Kolom **game** (1–2 digit) dan kolom **poin** (`0/15/30/40/AD`, lebih lebar
  karena 2 karakter); saat tie-break menampilkan angka.
- Garis pemisah hairline `#E8E8E8`; bayangan luar sangat tipis
  (`0 6px 18px rgba(0,0,0,.22)`) hanya untuk memisahkan dari video terang
  (bisa dimatikan via `?shadow=0`).
- Tinggi 2×60px, lebar auto 780–1100px. Handle 18px putih + shadow tipis,
  disembunyikan bila kosong. Titik serve pink dipertahankan.
- Titik kecil set-dimenangkan: opsional, default mati.
Polling state match itu saja, 300ms. Tidak tahu match lain.

## 8. Buat match baru & riwayat nama

Sheet di master:
- **Chips pasangan terakhir** (dari `history.pairings`) — satu tap mengisi
  dua nama sekaligus.
- Dua input nama dengan `datalist` (`history.names`).
- Slug otomatis `matchN`, bisa diedit.
- Tombol **Buat** → match kosong siap dinilai.
Riwayat dibatasi 40 entri terbaru; gaya matte-gelap netral (tanpa aksen
magenta — magenta tak lagi dipakai di scorebug).

## 9. Hidup/matikan server

**Batasan jujur:** halaman web tak bisa menyalakan server yang sedang mati.

- **Menyalakan:** klik-dua-kali `start-mac.command` / `start-windows.bat`
  (sekaligus membuka browser ke master).
- **Dari UI (halaman Server):** status, versi, IP LAN, tautan match,
  tombol **Stop** (`POST /api/server/shutdown`) dan **Restart**
  (`spawn(process.execPath, …, {detached:true})` lalu exit).
- UI menampilkan instruksi launcher saat server mati.

## 10. Cross-platform (macOS + Windows)

- Node bawaan saja; tanpa dependency; tanpa `sips`/`osascript` di jalur wajib.
- `path.join` untuk semua path; `spawn` detached untuk restart.
- `start-windows.bat`: ASCII + CRLF, cek `node` ada, pesan jelas.
- `start-mac.command`: executable, buka browser otomatis.
- IP LAN dicetak saat start.

## 11. Struktur file

```
padel-score/
├── server.js            # route, state per match, persistensi, shutdown/restart
├── score.js             # mesin transisi skor (dipakai server)
├── master.html          # control plane
├── controller.html      # konsol per match
├── overlay.html         # scorebug
├── data/matches.json    # persistensi
├── data/brand.png       # logo global (ditimpa tiap upload)
├── fonts/               # bila memakai font self-host
├── start-mac.command · start-windows.bat
└── PRODUCT.md · DESIGN.md · AGENTS.md · ai-handoff.md
```

## 12. Bahasa visual

- Konsol/master: matte gelap (sleeve `#0E0C0A`, tinta `#EFE9DA`), aksen
  **netral putih/ink** (magenta dicabut — tak lagi ada di scorebug), hairline,
  angka tabular, radius 2px.
- Scorebug (**terang**): bar putih `#FFFFFF`, teks `#0B0B0B`, sel angka hitam
  `#0B0B0B` dengan angka putih, garis pemisah `#E8E8E8`, titik serve pink.
- Token baru: `bug-white #FFFFFF`, `bug-ink #0B0B0B`, `bug-line #E8E8E8`,
  `bug-shadow rgba(0,0,0,.22)` (fungsional: memisahkan dari video terang;
  bisa dimatikan via `?shadow=0`).
- Tanpa gradient, glass; gerak = fade singkat saja.

## 13. Protokol verifikasi

1. `node --check` semua JS.
2. Buat 3 match → isolasi skor (match1 ≠ match2 ≠ match3).
3. Siklus tombol: lompat poin, `Game`, `Set`, `Undo` berantai.
4. Golden point menyembunyikan `AD`; TB berjalan; Reset.
5. Master menilai → konsol & overlay ikut (≤1 polling).
6. Restart server → skor + riwayat nama pulih.
7. Hapus match → overlay 404 rapi.
8. Sinkron 2 tab; screenshot master/konsol/scorebug; detector 0.
9. Unggah logo PNG ber-alpha → tampil di semua overlay ≤1 polling; ganti
   logo → hash berubah → gambar ikut baru; hapus logo → blok aksen+inisial;
   nama 30 karakter tidak terpotong; sel `AD` muat; handle kosong
   disembunyikan; kontras terbaca di video terang.

## 14. Gotcha yang dibawa dari proyek CBCE

- **`serverNow` tidak boleh masuk perbandingan state** (poll dianggap
  berubah → render berulang). Controller CBCE sudah benar; tiru pola itu.
- **Tanpa rAF untuk timer/angka**; satu interval 250–300ms, tulis DOM hanya
  saat nilai berubah.
- **Versi aplikasi (`APP_VER`)** di server + semua halaman; banner
  "versi baru" saat beda (tab lama tak reload sendiri).
- **Tulis file debounce + atomik**, jangan tiap klik.
- **Kill semua PID port** sebelum start ulang (EADDRINUSE senyap).
- **Uji deterministik**: klien/tab lain bisa menulis state kapan saja —
  pakai penanda unik + baca state server, jangan berasumsi dari tampilan.
- `.bat` wajib ASCII + CRLF; jangan tulis path absolut mesin ke dokumen.

## 15. Keputusan yang sudah dikunci

| Hal | Pilihan |
|---|---|
| Multi-match | Ya, slug `matchN`, auto + bisa diedit |
| Persistensi | Disk (`data/matches.json`) |
| Master | Memantau **dan** bisa menilai (tombol poin mini) |
| Mesin skor | Tombol eksplisit 0/15/30/40/AD + Game + Set + TB + Undo |
| Kolom game | Game set berjalan (sel hitam, bukan magenta) |
| Advantage/golden | Keduanya, dapat diatur |
| Server on/off | Launcher + halaman Server (Stop/Restart) |
| Scorebug | Terang (putih), logo global, watermark opsional, nama penuh |
| Logo | Global semua match; upload via UI (bukan multipart), batas 200KB |
| Aksen konsol | Netral (magenta dicabut dari scorebug) |
| Platform | macOS + Windows |
| Undo | Memori saja (skor + riwayat tetap di disk) |
| Set dimenangkan | Diturunkan dari `sets.length`, tanpa counter |
| Poin | Label + `tbPoints` terpisah |
| Serve | Otomatis saat `Game`, bisa koreksi manual |

## 16. Terbuka (putuskan saat implementasi)

- Titik kecil "set dimenangkan" di scorebug (default mati).
- Batas jumlah match (saran: maks 8 lapangan).
- Nama turnamen/logo di scorebug (belum ada di referensi).

---

# Spesifikasi teknis server (mengikat implementasi)

## 17. Kontrak HTTP

- `http.createServer` Node bawaan, tanpa framework/dependency.
- Dispatch: method + path via `new URL(req.url, 'http://x')`.
- Body: baca penuh, batas **64KB** → `413 body_too_large`; JSON rusak → `400`.
- Action tak dikenal / field tak valid → `400`; slug tak cocok pola → `400`;
  match tak ada → `404`; match ke-8+ → `409 match_limit`.
- Amplop error seragam: `{ ok:false, error, message }`.
  Kode: `bad_json, bad_action, slug_invalid, slug_taken, unknown_match,
  match_limit, body_too_large, internal`.
- Header semua respons: `Cache-Control: no-store`; `Content-Type` sesuai;
  `Access-Control-Allow-Origin: *` (LAN tepercaya, lihat §22).
- Static: hanya file whitelist (3 HTML + `fonts/*`); guard `..`;
  tanpa directory listing; MIME map eksplisit.

## 18. Kontrak API per endpoint

- `GET /api/matches[?rev=N]` → `{ matches:[{ slug, teamA, teamB, gamesA,
  gamesB, pointsA, pointsB, phase, visible, live }], rev, serverNow, appVer }`;
  bila `rev` sama → `{ unchanged:true, rev, serverNow }`.
- `GET /api/m/<slug>/state[?rev=N]` → `{ match, rev, serverNow, appVer }`
  atau `{ unchanged:true, rev, serverNow }`.
- `POST /api/m/<slug>/state` body `{ action, team?, value?, ... }`
  → respons state penuh (seperti GET). Contoh:
  `{"action":"point","team":0,"value":"30"}` →
  `{ match:{...}, rev:18, serverNow:…, appVer:… }`.
- `POST /api/match` body `{ slug?, nameA, nameB, format? }`
  → `201 { ok:true, slug }`; slug kosong/duplikat → auto `matchN`
  berikutnya; nama kosong → `400`.
- `DELETE /api/m/<slug>` → `200 { ok:true }`; match terakhir tak boleh
  dihapus bila hanya tersisa satu (atau auto-buat pengganti — pilih satu
  saat implementasi dan catat di sini).
- `POST /api/server/shutdown` → `200 { ok:true }` lalu `process.exit(0)`
  (setelah flush).
- `POST /api/server/restart` → `200 { ok:true }`, lalu
  `spawn(process.execPath, [__filename], { detached:true, stdio:'ignore',
  cwd:__dirname, windowsHide:true }).unref()` + `process.exit(0)`.
- `POST /api/brand` body `{ logoDataUrl?, handle? }` → decode base64 di
  server, tulis atomik ke `data/brand.<png|jpg>`, simpan
  `{ logoFile, logoHash, handle }` → `200 { ok:true, brand }`. Batas body
  khusus endpoint ini **512KB** (logo ≤200KB + overhead base64); validasi:
  prefix `data:image/(png|jpeg|svg+xml);base64,` (SVG diraster aman —
  tanpa `<script>`/event handler, tolak bila ada), handle trim ≤40 char
  tanpa karakter kontrol. Logo tak pernah masuk payload polling.
- `DELETE /api/brand/logo` → hapus file + kosongkan field → `200 { ok:true }`.
- `GET /brand/logo?v=<hash>` → file gambar, `Cache-Control: public,
  max-age=31536000, immutable`; `v` wajib cocok dengan `logoHash`
  (bila tidak → `404`, paksa klien memakai URL dari state).

## 19. Deteksi perubahan (`rev`)

- `rev` monotonik: naik +1 di tiap mutasi match; `rev` global naik di tiap
  mutasi apa pun (termasuk buat/hapus match).
- Klien mengirim `?rev=` terakhir; sama → `{ unchanged:true }` (payload
  puluhan byte). Beda/absen → state penuh.
- `serverNow` **tidak boleh** masuk perbandingan (selalu berubah).
- Last-write-wins; tanpa optimistic locking (tercatat, diterima).

## 20. Persistensi: algoritma & kegagalan

```
tulis: JSON.stringify(minified) → tulis matches.json.tmp → fs.renameSync
       → matches.json ; debounce 400ms ; flush() saat SIGINT/SIGTERM/beforeExit
baca :  parse → validasi schema===1 (migrasi bila <1) → pakai ;
        gagal → rename ke matches.json.corrupt-<epochMs>, mulai match1 kosong, log
```
- `fs.mkdirSync(dataDir, { recursive:true })` saat boot.
- Gagal tulis → lanjut di memori + `persistError: true` di semua respons state
  (UI menampilkan peringatan).
- Windows: `rename` menimpa target se-volume — aman untuk pola ini.
- File logo (`data/brand.<png|jpg>`) ditulis atomik dengan pola yang sama;
  hash = 8 hex pertama SHA-256 isi file. Logo lama dihapus setelah pengganti
  terverifikasi dapat dibaca (baca-balik + cek magic bytes PNG/JPEG).

## 21. Lifecycle proses

- Satu instans: `EADDRINUSE` → cetak ramah ("port dipakai, matikan proses
  lama dulu") + `process.exit(1)` — bukan stack trace.
- Graceful: `flush()` → `server.close()` → `process.exit(0)`.
- `PORT` via env (`process.env.PORT || 3000`).
- Catatan Windows: SIGTERM tak dikirim ke proses console — matikan selalu
  lewat endpoint `/api/server/shutdown`.
- Banner start: versi, mode, URL kontrol/output, semua IP LAN.

## 22. Keamanan & model kepercayaan

Pernyataan eksplisit: **sistem ini percaya penuh pada LAN, tanpa auth.**
Konsekuensi yang diterima dan didokumentasikan ke operator:
- Perangkat apa pun di LAN bisa menilai, menghapus match, dan mematikan
  server. **Jangan port-forward / expose ke internet.**
- Nama tim/pemain adalah input tak tepercaya: render **hanya** via
  `textContent` (tak pernah `innerHTML`), `maxlength` 40; di scorebug nama
  tampil penuh dengan font mengecil otomatis (maks 30 karakter terlihat).
- Slug & path file divalidasi regex + whitelist; body dibatasi 64KB.

## 23. Performa, kompatibilitas, operasional

- Target: `/api/matches` ≤2KB untuk 8 match; state satu match ≤1KB.
  Logo **tidak pernah** masuk payload polling — hanya string
  `{ logoUrl, handle }`; gambar diambil sekali via `/brand/logo?v=`.
- Interval: overlay 300ms, konsol 500ms, master 800ms; angka hanya via
  interval (tanpa rAF); tulis DOM hanya saat nilai berubah.
- Fan-out terburuk (8 overlay + 2 kontrol): ±30 req/detik payload kecil —
  jauh di bawah batas Node bawaan.
- Baseline browser: Chromium/CEF vMix — tanpa `:has`, `@property`,
  top-level await di skrip klasik; font self-host; tanpa CDN; offline penuh.
- Operasional: banner start (versi + URL + IP LAN); satu baris audit per
  action skor di stdout (`[point] match1 A=30`); backup = copy folder `data/`;
  firewall: izinkan Node Private (Windows) / terima prompt (macOS).

## 24. Matriks uji kegagalan

| Uji | Perilaku yang diharapkan |
|---|---|
| Server mati saat polling | klien tampil Terputus, frame terakhir bertahan |
| JSON `matches.json` rusak | pindah ke `.corrupt-<ts>`, mulai `match1`, log jelas |
| Folder `data/` read-only | jalan di memori + peringatan `persistError` |
| Match ke-9 | `409 match_limit` + toast |
| Dua klien `Undo` bersamaan | dua pop berurutan, tak ada crash |
| Hapus match saat overlay terbuka | overlay 404 rapi + tautan master |
| Upload logo 5MB / `.exe` ganti nama | `413` / `400` + toast, file lama tetap dipakai |
| Handle 100 karakter / berisi newline | dipotong 40 + karakter kontrol dibuang |
| Nama tim 30 karakter | tampil penuh mengecil, tak terpotong |
| Slug `API`, `../x`, emoji | `400 slug_invalid` |
| Payload >64KB | `413`, koneksi tetap hidup |
| Restart di tengah rally | skor + riwayat pulih utuh |
