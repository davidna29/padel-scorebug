# Padel Scorebug System

Scorebug siaran padel + konsol operator dalam satu proses Node tanpa dependency. Server-authoritative, berjalan penuh offline di LAN, dan menampilkan overlay transparan 1920×1080 untuk vMix/OBS.

<p align="center">
  <img src="docs/screenshots/scorebug-closeup.png" alt="Scorebug padel 96px: logo, dua nama tim, kolom game dan poin yang rapat mengikuti nama, titik serve pink, handle brand" width="100%">
</p>

<p align="center"><em>Scorebug di atas latar uji (latar teal adalah <code>?bg=1</code> khusus QA, bukan bagian produk).</em></p>

---

## Daftar isi

- [Ringkasan](#ringkasan)
- [Fitur](#fitur)
- [Screenshot](#screenshot)
- [Mulai cepat](#mulai-cepat)
- [Alur kerja operator](#alur-kerja-operator)
- [Aturan skor](#aturan-skor)
- [Arsitektur](#arsitektur)
- [Referensi API](#referensi-api)
- [State & persistensi](#state--persistensi)
- [Brand & logo](#brand--logo)
- [Overlay untuk vMix/OBS](#overlay-untuk-vmixobs)
- [Konfigurasi](#konfigurasi)
- [Desain](#desain)
- [Keamanan & model kepercayaan](#keamanan--model-kepercayaan)
- [Verifikasi & uji kegagalan](#verifikasi--uji-kegagalan)
- [Struktur proyek](#struktur-proyek)
- [Troubleshooting](#troubleshooting)
- [Catatan platform](#catatan-platform)
- [Kredit & lisensi font](#kredit--lisensi-font)

---

## Ringkasan

Padel Scorebug System adalah *control plane* untuk banyak lapangan plus *data plane* berupa scorebug transparan. Satu match per lapangan, maksimal **8 lapangan**. Server adalah satu-satunya penulis skor; klien hanya membaca state dan mengirim aksi.

| Permukaan | URL | Fungsi |
|---|---|---|
| Master | `/` | Pantau semua lapangan, buat/hapus match, scoring mini, brand, server |
| Konsol | `/<slug>/control` | Operator lapangan: poin raksasa, keypad, Game/Set, Undo, lower third |
| Overlay | `/<slug>` | Scorebug + lower third (bila aktif) transparan 1920×1080 untuk vMix/OBS |
| Lower third | `/<slug>/lowerthird` | Lower third saja, untuk source terpisah |
| Scorebug saja | `/<slug>?lt=0` | Scorebug tanpa lower third |
| Scorebug 2 set | `/<slug>?layout=sets2` | Kolom Set 1/2 + poin (override URL) |
| Scorebug 3 set | `/<slug>?layout=sets3` | Kolom Set 1/2/3 + poin (override URL) |

Pola sinkronisasi: **server-authoritative state, replicated by polling**. Overlay 300ms, konsol 500ms, master 800ms. Perubahan dideteksi lewat `rev`, sehingga payload yang tidak berubah hanya puluhan byte.

---

## Fitur

- **Multi-lapangan** — hingga 8 court, slug otomatis `matchN` atau bisa diedit.
- **Mesin skor eksplisit** — `0 / 15 / 30 / 40 / AD`, `Game`, `Set`, tie-break, super tie-break, advantage/golden point.
- **Undo + Redo instan** — 30 snapshot per match di masing-masing arah; aksi skor baru memutus jalur redo. Hanya di memori.
- **Serve otomatis** — indikator serve berpindah saat `Game`, bisa dikoreksi manual.
- **Persistensi aman** — tulis atomik `matches.json.tmp → rename`, debounce 400ms, flush saat shutdown. JSON rusak dikarantina.
- **Brand global** — satu logo untuk scorebug dan lower third, plus handle scorebug; upload PNG/JPEG/SVG dengan sanitasi dan cache-busting.
- **Scorebug terang** — bar putih, sel angka hitam, hairline, titik serve pink, nama penuh yang mengecil otomatis (tanpa ellipsis), fallback logo blok aksen.
- **Tiga layout scorebug** — standar (game + poin), **2 kolom set** (Set 1/2 + poin), atau **3 kolom set** (Set 1/2/3 + poin) untuk laga final; pilih dari konsol operator atau override dengan `?layout=sets2` / `?layout=sets3`.
- **Lower third metalik** — frame full-width di tengah bawah, nama Tim A/Tim B auto dari match dan **rata tengah** (auto-fit 48px), logo brand global di plate tengah, kicker tab hitam; override kiri/kanan dari konsol, preset Match/Kosongkan; source terpisah atau gabungan.
- **Opsi QA/operasional** — `?bg=1` (latar uji), `?sets=1` (titik set), `?shadow=0` (tanpa bayangan), `?lt=0` (scorebug saja).
- **Nol dependency** — hanya modul bawaan Node; instalasi = copy folder; offline penuh.
- **macOS + Windows** — launcher `start-mac.command` / `start-windows.bat`.
- **Font self-host** — Barlow + Spline Sans Mono, tanpa CDN.
- **Aksesibilitas** — focus ring, `aria-live` untuk status, kontrol keyboard, kontras teks yang terbaca.

---

## Screenshot

### Master — control plane

<p align="center">
  <img src="docs/screenshots/master.png" alt="Master console: status LIVE/HIDDEN, skor game dan poin, keypad mini, set, vMix, indikator LT, dan tools" width="100%">
</p>

Master menampilkan setiap lapangan sebagai satu *lane*: nama tim, sel game/poin (paper-on-ink), keypad mini `0 15 30 40 AD`, `Game`, `Set`, `Undo`, `LT`, `Hide/Show`, tautan konsol/overlay, dan `Hapus`. Header memuat status server, IP LAN, dialog server, dan `+ Match baru`.

### Konsol operator

<p align="center">
  <img src="docs/screenshots/controller.png" alt="Konsol operator: dua kartu tim dengan poin raksasa, keypad, Game/Set, Undo besar, dan kontrol global" width="100%">
</p>

Konsol lapangan punya dua kartu tim besar: nama, blok poin raksasa, sub-sel game/set, keypad besar, `Game`/`Set`, serve pill, tombol `Undo` dan `Redo`, serta kontrol tie-break, serve, edit nama, format, **layout scorebug (Standar / 2 Set / 3 Set)**, **lower third**, show/hide scorebug, dan reset.

### Overlay — full frame 1920×1080

<p align="center">
  <img src="docs/screenshots/overlay.png" alt="Overlay 1920x1080: scorebug 96px di 48,48 dan lower third metal di tengah bawah, di atas latar uji" width="100%">
</p>

Scorebug 96px diletakkan di `48,48`; lebarnya mengikuti nama terpanjang (320–980px) sehingga celah nama–skor tidak melebar. Lower third metal `1500×300px` ada di tengah bawah (`bottom: 64px`) saat `visible`: panel Tim A kiri, panel Tim B kanan, logo brand di plate tengah. Latar teal di screenshot adalah `?bg=1` untuk QA; di vMix/OBS latarnya transparan.

### Tie-break

<p align="center">
  <img src="docs/screenshots/overlay-tiebreak.png" alt="Scorebug mode tie-break: game 6-6, poin tie-break 8-6" width="100%">
</p>

Saat tie-break aktif, kolom poin menampilkan angka `tbPoints` (mis. 8–6), bukan label `15/30/40`.

### Lower third

<p align="center">
  <img src="docs/screenshots/lowerthird.png" alt="Lower third metal 1920x1080: frame metalik, nama Tim A dan Tim B rata tengah, logo brand di plate tengah, kicker tab hitam" width="100%">
</p>

Lower third tampil sebagai frame metal `1500×300px` di tengah bawah: shell hitam, bevel silver, dua panel putih glossy; **nama Tim A (kiri) dan Tim B (kanan) rata tengah**, auto-fit sampai 48px; **logo brand global** di plate tengah (fallback `PS`); **kicker tab hitam** Barlow 800 di atas bar. Nama diambil otomatis dari match; dialog konsol bisa mengisi override kiri/kanan. Masuk dengan reveal center-out + kilau metal + nama meluncur/blur-to-focus; keluar menutup ke tengah. Frame + plate logo adalah aset transparan `assets/lowerthird.svg` (disajikan sebagai `/assets/lowerthird.svg?v=<hash>`), teks/logo dinamis di atasnya. Bisa diambil sebagai source terpisah (`/<slug>/lowerthird`) atau ikut di halaman scorebug (`/<slug>`); gunakan `?lt=0` untuk scorebug saja.

<p align="center">
  <img src="docs/screenshots/controller-lt.png" alt="Dialog lower third di konsol: preset Match/Kosongkan, field label atas/Tim A kiri/Tim B kanan, status, dan tombol tampilkan/sembunyikan" width="100%">
</p>

Dialog **Lower third** di konsol: **Match** mengisi Tim A/Tim B dari nama tim, **Kosongkan** kembali otomatis; operator bisa mengedit label atas, Tim A (kiri), Tim B (kanan), lalu **Simpan**, **Tampilkan**, atau **Sembunyikan**. Master punya badge `LT` + toggle cepat.

### Tampilan mobile

<p align="center">
  <img src="docs/screenshots/master-mobile.png" alt="Master di lebar 390px dengan badge dan toggle LT" width="48%">
  <img src="docs/screenshots/controller-mobile.png" alt="Konsol di lebar 390px dengan tombol Lower third" width="48%">
</p>

Master dan konsol tetap bisa dipakai di ponsel. Target sentuh utama (konsol) berukuran 58–62px; keypad mini master 36px karena scoring utama ada di konsol.

---

## Mulai cepat

**Prasyarat:** Node.js 18+ (diuji di Node 22). Tidak ada `npm install`.

```bash
node server.js
# Master:        http://localhost:3000/
# Overlay:       http://localhost:3000/match1        (scorebug + lower third)
# Scorebug only: http://localhost:3000/match1?lt=0
# Lower third:   http://localhost:3000/match1/lowerthird
# Konsol:        http://localhost:3000/match1/control
```

Port lain:

```bash
PORT=3456 node server.js
```

Atau klik dua kali:

- macOS: `start-mac.command`
- Windows: `start-windows.bat`

Keduanya membuka browser ke master console. Saat start, server mencetak versi, URL kontrol/output, dan semua IP LAN.

Boot pertama (belum ada `data/matches.json`) membuat `data/` dan satu `match1` kosong dengan nama `TIM A` / `TIM B`.

---

## Alur kerja operator

### Master

1. Klik **+ Match baru**.
2. Pilih *chip* pasangan terakhir (mengisi dua nama sekaligus) atau ketik dua nama.
3. Slug otomatis `matchN`; boleh diedit (huruf kecil, angka, tanda hubung).
4. Klik **Buat match**.
5. Nilai langsung dari keypad mini lane, atau buka **Konsol**.
6. **Hide/Show** menyembunyikan/menampilkan scorebug di vMix.
7. **LT** menampilkan/menyembunyikan lower third; badge `LT` menandai yang sedang tampil.
8. **Overlay** membuka source transparan di tab baru.
9. **Server** membuka info proses, brand global, Stop, dan Restart.

### Konsol lapangan

- **Point** — tekan `0 / 15 / 30 / 40 / AD` per tim. Bisa lompat/koreksi.
- **Game** — menambah game, mereset poin kedua tim, memindah serve.
- **Set** — mencatat set, mereset game/poin/tie-break, cek best-of.
- **Serve** — pill serve per tim; tekan untuk menetapkan serve ke tim itu. Tombol global `Serve` memindah.
- **Tie-break** — mengaktifkan mode angka; keypad berubah menjadi `+1 Poin tie-break`.
- **Undo** — membatalkan satu langkah skor (poin/game/set/serve/format/nama/reset). Perubahan lower third dan visibility scorebug tidak masuk undo skor.
- **Edit nama** — dua nama, `maxlength` 40, kontrol karakter dibersihkan.
- **Format** — advantage vs golden point, games per set (4–9), super tie-break, target tie-break (5–15).
- **Lower third** — buka dialog, pilih **Match** (isi Tim A/Tim B) atau **Kosongkan** (otomatis dari nama tim), edit label atas/Tim A/Tim B, lalu `Simpan`, `Tampilkan`, atau `Sembunyikan`.
- **Reset** — pilih *Reset skor* (nama tetap) atau *Reset total* (nama dikosongkan).

### Master vs konsol

Master cocok untuk memantau dan koreksi cepat; toggle `LT` di master hanya menampilkan/menyembunyikan, sedangkan isi lower third diedit di konsol. Konsol adalah permukaan utama operator lapangan: tombol besar, satu layar, dan Undo yang sulit terlewat.

---

## Aturan skor

State match menyimpan `points` (label tampilan) dan `tbPoints` (angka tie-break) secara terpisah — keduanya tidak pernah dipertukarkan.

| Aksi | Efek |
|---|---|
| `point(team, value)` | Set label poin tim: `0 / 15 / 30 / 40 / AD`. `AD` ditolak saat golden point. |
| `tbPoint(team)` | `tbPoints++` (hanya saat `tiebreak: true`). |
| `game(team)` | `games++`; poin kedua tim `0`; `tbPoints` `0`; tie-break off; `serving` berpindah. |
| `set(team)` | Mencatat set. Saat tie-break, skor set memakai `tbPoints`; selain itu memakai `games`. Jika seri, tim yang ditekan diberi +1 agar set selalu decisive. Game/poin/tb direset; cek best-of (2 set) → `phase`. |
| `tb(on/off)` | Mengaktifkan/mematikan tie-break; reset `tbPoints` saat aktif. |
| `serve(team?)` | Dengan `team`: set serve ke tim itu. Tanpa `team`: toggle. |
| `format(...)` | `advantage`, `gamesPerSet` (4–9), `superTiebreak`, `tbTarget` (5–15). Hanya `advantage` yang mengubah tombol/validasi; `gamesPerSet`, `tbTarget`, dan `superTiebreak` adalah referensi operator — transisi Game/Set tetap manual. |
| `names(...)` | Ubah nama tim; nama masuk riwayat (maks 40 entri). |
| `visible(...)` | Toggle tampil/sembunyi scorebug. |
| `lowerThird(...)` | Atur `kicker` (28), `title` (60, override Tim A/kiri), `subtitle` (80, override Tim B/kanan), dan `visible`. Kosong = pakai nama tim. `visible` tanpa nilai = toggle; menampilkan butuh nama tim atau override. |
| `reset` | Reset skor, nama tetap. |
| `resetAll` | Reset skor dan kosongkan nama. |
| `undo` | Pop satu snapshot skor (30 per match, memori). |

**Tanpa `setsWon` tersimpan.** Set yang dimenangkan selalu diturunkan dari `sets` (`a > b` / `b > a`). **Best-of-3:** tim pertama yang mencapai 2 set → `phase: matchOver`; setelah set tanpa kemenangan → `setBreak`; aksi penilaian berikutnya → `playing`.

**Undo khusus skor.** `visible` (scorebug) dan `lowerThird` mengubah state tanpa mengonsumsi slot undo, jadi Undo selalu membatalkan aksi skor terakhir.

---

## Arsitektur

```text
┌──────────────────────────────── Browser (LAN) ───────────────────────────────┐
│  master.html      controller.html      overlay.html        lowerthird.html    │
│  poll 800ms       poll 500ms           300ms (scorebug)     300ms (LT only)   │
└───────────────┬──────────────────┬───────────────────┬───────────────────────┘
                │ GET/POST /api    │                   │
                ▼                  ▼                   ▼
        ┌─────────────────────────────────────────────────────┐
        │ server.js — state, rev, undo, persistence, brand     │
        │  ├── score.js — transisi skor murni                  │
        │  └── data/matches.json — atomik + debounce 400ms     │
        └─────────────────────────────────────────────────────┘
```

- Tidak ada WebSocket, tidak ada framework. Semua state lewat HTTP.
- Setiap mutasi menaikkan `match.rev` dan `state.rev` global.
- Klien mengirim `?rev=` terakhir; jika sama, server membalas `{ unchanged: true }`.
- `serverNow` **tidak pernah** ikut perbandingan perubahan.
- Overlay dan lower third hanya tahu match-nya sendiri; master yang tahu semua.
- `?view=overlay` menandai scorebug hidup. Halaman lower third memakai `?view=lowerthird` dan **tidak** mengubah status vMix scorebug.

---

## Referensi API

Semua respons memakai `Cache-Control: no-store` dan `Access-Control-Allow-Origin: *` untuk GET (LAN tepercaya). `POST`/`DELETE` dengan header `Origin` lintas situs ditolak `403 forbidden`, jadi halaman web lain tidak bisa mereset/menghapus match; klien non-browser tanpa `Origin` (mis. curl) tetap jalan. Error memakai amplop seragam:

```json
{ "ok": false, "error": "bad_action", "message": "Aksi tidak dikenal." }
```

### Endpoint

| Method | Path | Keterangan |
|---|---|---|
| `GET` | `/api/matches[?rev=N]` | Ringkasan semua match + history + brand |
| `GET` | `/api/m/<slug>/state[?rev=N&view=overlay\|lowerthird]` | State satu match; `view=overlay` menandai scorebug hidup, `view=lowerthird` untuk halaman LT |
| `POST` | `/api/m/<slug>/state` | Kirim satu aksi skor / lower third |
| `POST` | `/api/match` | Buat match baru (`201`) |
| `DELETE` | `/api/m/<slug>` | Hapus match |
| `GET` | `/api/server` | Info proses, versi, port, IP, uptime |
| `POST` | `/api/server/shutdown` | Flush lalu matikan proses |
| `POST` | `/api/server/restart` | Flush lalu spawn ulang detached |
| `POST` | `/api/brand` | Set `logoDataUrl` dan/atau `handle` |
| `DELETE` | `/api/brand/logo` | Hapus logo global |
| `GET` | `/brand/logo?v=<hash>` | File logo; `v` harus cocok dengan hash |

### Contoh

```bash
# Ringkasan semua match
curl -s localhost:3000/api/matches

# State satu match
curl -s localhost:3000/api/m/match1/state

# Set poin tim A ke 30
curl -s -X POST localhost:3000/api/m/match1/state \
  -H 'Content-Type: application/json' \
  -d '{"action":"point","team":0,"value":"30"}'

# Game untuk tim B
curl -s -X POST localhost:3000/api/m/match1/state \
  -H 'Content-Type: application/json' \
  -d '{"action":"game","team":1}'

# Undo
curl -s -X POST localhost:3000/api/m/match1/state \
  -H 'Content-Type: application/json' \
  -d '{"action":"undo"}'

# Lower third: tampilkan dengan nama tim (override kosong)
curl -s -X POST localhost:3000/api/m/match1/state \
  -H 'Content-Type: application/json' \
  -d '{"action":"lowerThird","visible":true,"kicker":"PEREMPAT FINAL","title":"","subtitle":""}'

# Buat match
curl -s -X POST localhost:3000/api/match \
  -H 'Content-Type: application/json' \
  -d '{"nameA":"IZRA A./YUMAIRA S.","nameB":"ARYO J./RIZKI M."}'

# Hapus match
curl -s -X DELETE localhost:3000/api/m/match1
```

### Kode error

| Kode | HTTP | Arti |
|---|---|---|
| `bad_json` | 400 | Body bukan JSON valid |
| `bad_action` | 400 | Aksi/field tidak valid, atau nama kosong |
| `slug_invalid` | 400 | Slug tidak cocok pola / kata terlarang |
| `unknown_match` | 404 | Match/endpoint/logo tidak ditemukan |
| `match_limit` | 409 | Sudah 8 lapangan |
| `last_match` | 409 | Match terakhir tidak boleh dihapus |
| `body_too_large` | 413 | Body melebihi batas |
| `bad_image` | 400 | Logo bukan PNG/JPEG/SVG yang valid atau berisi skrip |
| `forbidden` | 403 | Mutasi lintas situs (header `Origin` tidak cocok) |
| `internal` | 500 | Kesalahan server |

Batas body: **64KB** untuk endpoint umum, **512KB** untuk `/api/brand` (logo ≤200KB + overhead base64). Slug: `^[a-z0-9][a-z0-9-]{0,23}$`; kata terlarang `api, assets, fonts, controller, overlay, timer, data.js, favicon`.

### `rev`

- `match.rev` naik di setiap mutasi match; `state.rev` global naik di setiap mutasi (termasuk buat/hapus match dan brand).
- Klien mengirim `?rev=` global terakhir. Sama → `{ unchanged:true, rev, serverNow, appVer }`.
- Beda/absen → state penuh. Last-write-wins, tanpa optimistic locking.

---

## State & persistensi

Contoh state:

```json
{
  "schema": 1,
  "rev": 42,
  "matches": {
    "match1": {
      "rev": 17,
      "teams": [
        { "name": "IZRA A./YUMAIRA S.", "players": [], "games": 0, "points": "0", "tbPoints": 0 },
        { "name": "ARYO J./RIZKI M.", "players": [], "games": 0, "points": "0", "tbPoints": 0 }
      ],
      "sets": [{ "a": 6, "b": 4 }],
      "serving": 0,
      "tiebreak": false,
      "format": { "advantage": true, "gamesPerSet": 6, "superTiebreak": true, "tbTarget": 7 },
      "phase": "playing",
      "visible": true,
      "lowerThird": { "visible": false, "kicker": "", "title": "", "subtitle": "" },
      "lastOverlaySeen": 0
    }
  },
  "history": { "pairings": [], "names": [] },
  "brand": { "logoFile": null, "logoHash": null, "handle": "@THEPADELGUY" }
}
```

- **Tulis atomik:** `JSON.stringify` → `matches.json.tmp` → `rename` ke `matches.json`; debounce 400ms; `flush()` saat SIGINT/SIGTERM/`beforeExit`.
- **Gagal baca (JSON rusak):** file dipindah ke `matches.json.corrupt-<epochMs>`, lalu `match1` baru dibuat dan dicatat di log.
- **Gagal tulis (read-only/disk penuh):** server tetap jalan di memori dan menandai `persistError: true` di respons; UI menampilkan peringatan.
- **Undo:** hanya di memori, 30 snapshot skor per match. Restart memulihkan skor dari disk tetapi mengosongkan undo. `visible` dan `lowerThird` tidak mengonsumsi slot undo.
- **Lower third** per match: `{ visible, kicker, title, subtitle }`, tersimpan di disk. `title`/`subtitle` adalah override kiri/kanan; kosong = pakai nama Tim A/B. Default tersembunyi; menampilkan butuh nama tim atau override.
- **Brand** global: `logoFile` + `logoHash` + `handle` disimpan di `data/matches.json`.
- Pindah mesin: cukup copy folder `data/`.

---

## Brand & logo

- Logo global untuk scorebug dan plate tengah lower third di semua lapangan, diunggah dari dialog **Server** di master.
- Format: PNG, JPEG, atau SVG (disanitasi: `<script>`, `foreignObject`/`iframe`/`embed`/`object`, event handler `on*=`, dan skema `javascript:`/`vbscript:`/`data:text/html` ditolak). Respons SVG diberi `Content-Security-Policy: … sandbox` + `X-Content-Type-Options: nosniff` agar skrip tidak bisa jalan meski URL logo dibuka langsung.
- Batas ukuran: **200KB**. Magic bytes PNG/JPEG diverifikasi; file palsu ditolak dan logo lama tetap dipakai.
- Ditulis atomik ke `data/brand.<png|jpg|svg>`; hash = 8 hex pertama SHA-256.
- Overlay hanya menerima `{ logoUrl, handle }`; byte gambar tidak pernah masuk payload polling.
- URL `/brand/logo?v=<hash>` memakai `Cache-Control: public, max-age=31536000, immutable`; `v` yang tidak cocok → `404`.
- Tanpa logo, blok kiri memakai fallback blok hitam dengan inisial `PS`, jadi scorebug tidak pernah rusak. Jika file logo hilang/gagal dimuat (`img.onerror`), overlay juga kembali ke `PS`. Lower third memakai logo brand yang sama di plate tengah; bila kosong, fallback `PS`.
- Handle: trim, maksimal 40 karakter, karakter kontrol dibuang; kosong = watermark disembunyikan.

Upload via API:

```bash
curl -s -X POST localhost:3000/api/brand \
  -H 'Content-Type: application/json' \
  -d '{"logoDataUrl":"data:image/png;base64,....","handle":"@THEPADELGUY"}'
```

Hapus logo:

```bash
curl -s -X DELETE localhost:3000/api/brand/logo
```

---

## Overlay untuk vMix/OBS

1. Jalankan server.
2. Pilih mode source:
   - **Combined (default):** `http://<IP-LAN>:3000/<slug>` — scorebug + lower third saat `visible`.
   - **Terpisah:** scorebug di `http://<IP-LAN>:3000/<slug>?lt=0`, lower third di `http://<IP-LAN>:3000/<slug>/lowerthird`.
3. Tambahkan **Browser Source** (OBS) atau **Web Browser** input (vMix) untuk tiap source.
4. Resolusi: **1920×1080**.
5. Aktifkan latar transparan (OBS: Browser Source transparan secara default; vMix: web browser input dengan alpha).
6. Jangan tutup source saat tidak terlihat: overlay butuh polling tetap jalan.
7. Jangan memakai dua mode sekaligus untuk lapangan yang sama, karena lower third akan tampil dua kali.

Lower third memakai aset SVG transparan `assets/lowerthird.svg` (frame + plate logo), jadi tidak ada kotak hitam di vMix/OBS.

Query flag opsional:

| Flag | Fungsi |
|---|---|
| `?shadow=0` | Matikan bayangan scorebug/lower third (untuk video yang sangat terang) |
| `?sets=1` | Tampilkan titik kecil set yang dimenangkan (default mati) |
| `?layout=sets2` | Layout 2 kolom set (Set 1/2) + poin |
| `?layout=sets3` | Layout 3 kolom set (Set 1/2/3) + poin; `?layout=standard` memaksa layout standar |
| `?lt=0` | Scorebug saja tanpa lower third |
| `?bg=1` | Latar teal uji, hanya untuk QA — jangan dipakai saat siaran |

Catatan: tab browser yang tidak terlihat dapat di-throttle dan membuat polling berhenti. vMix/CEF menjaga source tetap aktif; jika memakai tab biasa, pastikan tab overlay terlihat.

---

## Konfigurasi

| Variabel | Default | Keterangan |
|---|---|---|
| `PORT` | `3000` | Port HTTP |

Tidak ada `.env`, database, atau dependency. State ada di `data/matches.json`, logo di `data/brand.<ext>`.

---

## Desain

Sistem visual terdokumentasi lengkap di [`DESIGN.md`](DESIGN.md) dan sidecar mesin [`.impeccable/design.json`](.impeccable/design.json).

- **Konsol** — matte gelap (`#0E0C0A`), tinta bone (`#EFE9DA`), hairline, radius 2px, angka tabular.
- **Scorebug** — bar putih `#FFFFFF` 96px, teks `#0B0B0B`, sel angka hitam `#0B0B0B` dengan angka putih, hairline `#E8E8E8`, bayangan `0 4px 14px rgba(0,0,0,.20)`.
- **Lower third** — frame metal `1500×300px` di tengah bawah: shell hitam, bevel silver, panel putih glossy, logo brand di plate tengah; nama Tim A/Tim B rata tengah; ini satu-satunya objek metalik (console/scorebug tetap flat).
- **Logo brand** — logo global yang sama dengan scorebug, tampil di plate tengah lower third; fallback `PS`. Kicker memakai tab hitam + Barlow 800.
- **Serve** — satu-satunya pemakaian pink `#FF2E93`; status LIVE/HIDDEN memakai ink/paper, bukan warna.
- **Tipografi** — Barlow (nama/UI) + Spline Sans Mono (semua angka dan label). Self-host, offline.
- **Gerak** — scorebug fade 180/160ms; lower third center-out clip reveal + shine sweep + nama meluncur/blur + logo pop; keluar menutup ke tengah; press 1px.

---

## Keamanan & model kepercayaan

Sistem ini **mempercaya penuh LAN, tanpa autentikasi**. Konsekuensi yang diterima:

- Perangkat apa pun di LAN bisa menilai, menghapus match, mengubah brand, dan mematikan server.
- **Jangan port-forward atau expose ke internet.**
- Nama tim/pemain adalah input tak tepercaya: dirender lewat `textContent`/escaping, `maxlength` 40; overlay mengecilkan font, tidak memotong dengan ellipsis.
- Slug dan path file divalidasi regex + whitelist statis; body dibatasi; hanya 4 HTML (`master`, `controller`, `overlay`, `lowerthird`) + `fonts/*` + `assets/lowerthird.svg` yang disajikan.
- SVG logo disanitasi; PNG/JPEG diverifikasi magic bytes.

Untuk venue: gunakan LAN privat, firewall Node Private (Windows) atau terima prompt (macOS), dan backup dengan menyalin folder `data/`.

---

## Verifikasi & uji kegagalan

```bash
node --check score.js
node --check server.js
```

Detector desain (Impeccable) tidak disertakan di repo ini; jika tersedia di mesin Anda, jalankan dengan target `master.html controller.html overlay.html lowerthird.html`. Hasil terakhir: **0 temuan failure**; ada advisory ukuran font karena `DESIGN.md` mendokumentasikan ramp inti, bukan setiap ukuran praktis.

Matriks perilaku yang dipertahankan:

| Uji | Perilaku yang diharapkan |
|---|---|
| Server mati saat polling | Klien menampilkan “Terputus”, frame terakhir bertahan |
| `matches.json` rusak | Pindah ke `.corrupt-<ts>`, mulai `match1`, log jelas |
| Folder `data/` read-only | Jalan di memori + `persistError: true` |
| Match ke-9 | `409 match_limit` + toast |
| Dua klien Undo bersamaan | Dua pop berurutan, tidak crash |
| Hapus match saat overlay terbuka | Overlay menyembunyikan bug + kartu 404 dengan tautan master |
| Logo 5MB / file `.exe` diganti nama | `413` / `400`, logo lama tetap |
| Handle 100 karakter / newline | Dipotong 40 + karakter kontrol dibuang |
| Nama tim 38 karakter | Tampil penuh mengecil, tidak terpotong |
| Slug `API`, `../x`, emoji | `400 slug_invalid` |
| Payload >64KB | `413`, koneksi tetap hidup |
| Restart di tengah rally | Skor + riwayat pulih, undo kosong |
| Show/hide lower third dari konsol/master | Overlay LT ikut ≤1 polling |
| Tampilkan LT tanpa nama tim/override | `400 bad_action` + toast jelas |
| Aset `/assets/lowerthird.svg` | `200 image/svg+xml`, transparan, tidak ada kotak hitam |
| Restart server | Konten + visibility lower third pulih |
| Hapus match saat LT terbuka | Halaman LT menampilkan kartu 404 |
| Undo setelah show/hide LT | Membatalkan aksi skor terakhir, bukan LT |

Screenshot bukti ada di [`.impeccable/review/`](.impeccable/review).

---

## Struktur proyek

```text
.
├── server.js                 # HTTP, state per match, persistensi, brand, shutdown/restart
├── score.js                  # Mesin transisi skor murni
├── master.html               # Control plane (inline CSS/JS)
├── controller.html           # Konsol operator (inline CSS/JS)
├── overlay.html              # Scorebug + lower third transparan (inline CSS/JS)
├── lowerthird.html           # Lower third saja (inline CSS/JS)
├── assets/lowerthird.svg     # Frame metal + plate logo (transparan)
├── data/matches.json         # State runtime (dibuat saat boot; di-.gitignore)
├── data/brand.<ext>          # Logo global (runtime)
├── fonts/                    # Barlow + Spline Sans Mono (self-host, OFL)
│   ├── barlow-400..800.woff2
│   ├── spline-sans-mono.woff2
│   ├── OFL-Barlow.txt
│   ├── OFL-SplineSansMono.txt
│   └── README.md
├── start-mac.command         # Launcher macOS
├── start-windows.bat         # Launcher Windows (ASCII + CRLF)
├── PRODUCT.md                # Kebenaran produk
├── DESIGN.md                 # Sistem visual
├── AGENTS.md                 # Panduan agen/kontributor
├── ai-handoff.md             # Status & catatan implementasi
├── .impeccable/              # Sidecar desain + screenshot review
├── docs/screenshots/         # Screenshot untuk README
└── scoreboardpadel.md        # Dokumen konsep asli
```

`data/` sengaja di-`.gitignore`: state runtime dibuat otomatis saat server boot. Untuk pindah mesin, copy folder `data/`.

---

## Troubleshooting

**Port sudah dipakai (`EADDRINUSE`)**
Server keluar dengan pesan ramah. Matikan proses lama atau jalankan `PORT=3456 node server.js`.

**Overlay berhenti update**
Tab browser yang tidak terlihat di-throttle. Pastikan source vMix/OBS aktif, atau buka tab overlay di depan. cek juga status server di master.

**Windows tidak berhenti dengan Ctrl+C**
Windows mengabaikan SIGTERM untuk proses console. Gunakan tombol **Stop** di dialog Server (`POST /api/server/shutdown`).

**Data hilang / rusak**
Cek `data/matches.json.corrupt-<epochMs>`. Server membuat `match1` baru. Backup = copy folder `data/`.

**Peringatan “Penyimpanan gagal”**
Folder `data/` read-only atau disk penuh. Server tetap jalan di memori, tetapi perubahan tidak tersimpan sampai masalah diperbaiki.

**Font tidak tampil**
Pastikan file `fonts/*.woff2` ada dan server yang menyajikan halaman (bukan `file://`). Semua font dilayani dari `/fonts/`.

**Overlay putih terlihat di video terang**
Coba `?shadow=0` untuk mematikan bayangan, atau tempatkan scorebug pada area video yang lebih gelap.

---

## Catatan platform

- **macOS:** `start-mac.command` (executable) membuka browser lalu menjalankan server. SIGINT/SIGTERM memicu `flush()`.
- **Windows:** `start-windows.bat` harus tetap **ASCII + CRLF**; cek `node` ada dan tampilkan pesan jelas. Hentikan lewat UI, bukan SIGTERM.
- **Node:** hanya modul bawaan `http`, `fs`, `path`, `os`, `crypto`, `child_process`. Tidak ada `npm install`.
- **Browser target:** Chromium/CEF (vMix/OBS). Tidak memakai `:has`, `@property`, atau top-level await di skrip klasik.

---

## Kredit & lisensi font

- **Barlow** — Copyright 2017 The Barlow Project Authors, SIL Open Font License 1.1. [Lisensi](fonts/OFL-Barlow.txt) · [Upstream](https://github.com/jpt/barlow)
- **Spline Sans Mono** — Copyright 2022 The Spline Sans Mono Project Authors, SIL Open Font License 1.1. [Lisensi](fonts/OFL-SplineSansMono.txt) · [Upstream](https://github.com/SorkinType/SplineSansMono)

Font di-*self-host* di `fonts/` sebagai subset Latin; tidak ada CDN saat runtime.

Kode aplikasi belum menyertakan berkas `LICENSE`. Jika ingin mengizinkan penggunaan ulang, tambahkan lisensi pilihan Anda (mis. MIT) sebelum mempublikasikan sebagai proyek open-source.
