# DraftLab MLBB — Draft 5v5 Tanpa Timer, Counter Hero & Analisis Tim

Aplikasi web fan-made untuk draft Mobile Legends: Bang Bang dengan tema gaming **Obsidian & Emerald** (latar gelap hijau-obsidian, emerald sebagai aksen utama, emas hangat untuk highlight khusus). Tidak ada timer dan tidak ada urutan pick wajib: isi saja slot tim aliansi (emerald) dan musuh (merah hangat) sesuai keinginan. Referensi tampilan & ide fitur: [molebuild.com](https://molebuild.com/).

Analisis pick memadukan **vote counter komunitas** (MoleBuild), **tier list + statistik matchup + sinergi + patch notes MLBBHub**, dan metadata kit hero. Semua berjalan **lokal di browser** (vanilla JS, tanpa build step, tanpa server API) dan tetap berfungsi offline.

## Cara menjalankan

**Cara termudah (offline):** buka langsung `index.html` di Chrome / Edge / Firefox (klik dua kali).

**Atau lewat server lokal** (direkomendasikan jika browser membatasi sesuatu pada `file://`):

```bash
node tools/serve.mjs        # default http://127.0.0.1:5173/
node tools/serve.mjs 8080   # pilih port lain
```

Tidak ada `npm install` yang dibutuhkan — cukup Node.js (opsional, untuk server lokal & rebuild data).

### Buka dari device lain di Wi-Fi yang sama (HP / tablet / laptop lain)

Server default-nya listen ke semua interface LAN (`0.0.0.0`). Saat dijalankan, terminal akan mencetak dua URL:

```
DraftLab MLBB running:
  Local:   http://127.0.0.1:5173/
  Network: http://10.99.0.240:5173/   (buka di HP/device lain di Wi-Fi yang sama)
```

1. Pastikan HP/tablet terhubung ke Wi-Fi yang sama dengan PC.
2. Buka URL **Network** di browser HP (IP PC bisa berubah jika jaringan berganti — cek output terminal).
3. Jika tidak bisa dibuka, izinkan Node.js/port 5173 di Windows Firewall (profil Private) — lihat bagian di bawah.

Ingin mengunci lagi agar hanya bisa diakses dari PC ini? Jalankan `HOST=127.0.0.1 node tools/serve.mjs` (PowerShell: `$env:HOST='127.0.0.1'; node tools/serve.mjs`).

**Di PC ini:** jalan script `tools\serve-lan.cmd` (atau klik dua kali) untuk menyalakan server yang bisa diakses dari HP. Script ini memakai `D:\download\nodejs\node.exe` — path yang sudah punya aturan izin Windows Firewall (Public) — sehingga tidak perlu mengubah firewall lagi.

**Firewall Windows (hanya jika `serve-lan.cmd` tidak dipakai / path node berubah; jalankan PowerShell sebagai Administrator, sekali saja):**

```powershell
Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private
New-NetFirewallRule -DisplayName "DraftLab MLBB 5173" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Private
```

Catatan: draft tiap device tersimpan di `localStorage` masing-masing — aplikasi ini berbagi tampilan, bukan draft yang sama secara real-time. Semua aset (JS, CSS, 133 gambar hero, data meta) disajikan dari PC, jadi device lain tidak perlu internet.

## Fitur

### 1. Draft Room (`#/draft`)
- **Tata letak desktop (≥1200px):** aplikasi mengisi penuh layar tanpa scroll halaman. Tiga kolom dengan proporsi sekitar **20% / 60% / 20%**: kiri **Tim Aliansi** (5 slot lane + komposisi role + damage bar + flag frontline/CC/anti-heal/engage), tengah **Hero Selection → AI Counter Recommendation → Analisis** dalam satu area gulir ke bawah, kanan **Tim Musuh** (5 slot lane + komposisi role). Header panel berisi tombol ikon: kunci hero aliansi, salin ringkasan, reset draft (Aliansi) dan acak musuh (Musuh). Tidak ada judul/paragraf keterangan di halaman — hanya kontrol dan data inti. Palet memakai **Obsidian & Emerald**: latar `#101713`, panel `#1A2720`, kartu `#202F26`, emerald `#42C98A`, emas hangat `#D8A65B`, musuh memakai merah hangat (bukan ungu neon).
- **Tablet/mobile (≤1199px):** **Tim Aliansi** menjadi strip kompak di atas, **Tim Musuh** di bawah, dan bagian tengah berisi 3 slide yang digeser kiri-kanan (swipe) atau lewat tab: **Hero | Counter | Analisis**. Slide Hero memuat pencarian, filter, dan grid hero 3–4 kolom di HP (sekitar 89–112px per kartu) dengan portrait besar, badge role di pojok atas, serta nama di atas gradasi gelap.
- **Tanpa timer**, urutan bebas. 10 slot: 5 aliansi + 5 musuh, masing-masing mewakili lane **EXP, Jungle, Mid, Gold, Roam**.
- Klik slot untuk mengaktifkan, lalu klik kartu hero di Hero Selection untuk memilih. Saat slot aliansi aktif, grid diurutkan berdasarkan skor kecocokan; strip detail di atas grid menampilkan hero slot aktif (tier, WR/pick/ban, role, lane, damage). Kartu hero yang sudah dipakai ditandai badge **ALIANSI / MUSUH**; kartu off-lane diberi tanda **OFF**.
- **Filter Hero Selection:** pencarian nama, role (Tank/Fighter/Assassin/Mage/Marksman/Support), lane, dan atribut kit (Early Game, Late Game, Hard CC, Tanky, Mobile, Burst, Poke, Anti-heal, Sustain, Engage, Pick-off). Toolbar menampilkan jumlah hasil, indikator filter aktif, dan tombol **Reset** saat filter dipakai.
- **Badge di kartu hero:** huruf **S / A / B / C / D** = tier MLBBHub (Mythic, 7 hari); ikon kecil di bawahnya = perubahan patch terbaru (▲ buff / ▼ nerf / ⇄ penyesuaian / ★ hero feature). Hover kartu menampilkan role/lane/alasan singkat; ikon ⓘ membuka analisis lengkap hero.
- **AI Counter Recommendation (slide/tab Counter):** selalu aktif. Pilih lane lewat chip EXP/JGL/MID/GLD/ROAM, lalu pilih fokus **Semua** (analisis komposisi) atau satu hero musuh (counter individu). Rekomendasi dikelompokkan **Best Counter**, **Alternative Counter**, dan **Situational Pick**; tiap kartu menampilkan skor 1–100, label efektivitas **High ≥ 88 / Medium 78–87 / Low < 78**, hero musuh utama + edge, alasan singkat, dan ringkasan strategi.
- Tombol **Skill & strategi** di kartu membuka detail matchup: skill & keunggulan (tag kit + catatan hero), strategi matchup vs hero musuh utama, teamfight, timing engage & farming, tips gameplay, item situasional, dan hal yang harus dihindari. Tombol **Pick [lane]** menaruh hero ke slot aliansi lane tersebut; **Matchup** membuka modal matchup lengkap; ikon ⓘ membuka analisis hero.
- Tombol **Acak Musuh** (ikon dadu di header Musuh) mengisi slot musuh kosong secara acak; **Reset Draft** (ikon di header Aliansi) mengosongkan semua slot + fokus/ekspansi dan kembali ke slide Hero; tombol perisai **Kunci hero aliansi** mempertahankan hero aliansi yang sudah dipilih saat optimizer menyusun sisa slot; tombol salin menyalin ringkasan draft & analisis.
- Draft tersimpan otomatis di `localStorage` browser.

### 2. Analisis 5 hero vs komposisi musuh (di Draft Room)
Begitu ada hero musuh, mesin langsung:
- Membaca **profil komposisi musuh**: gaya main (Teamfight Engage, Dive & Burst, Poke & Siege, Protect the Carry, Pick-off, Split Push), profil damage fisik/magic, ancaman utama (dibobot dengan kekuatan meta: hero S-tier / baru di-buff dianggap ancaman lebih besar), kelemahan, dan catatan item.
- Menyusun **rekomendasi tim 5 hero untuk keenam archetype** (Teamfight Engage, Dive & Burst, Poke & Siege, Protect the Carry, Pick-off & Rotasi, Split Push & Makro), semuanya bisa dipilih lewat tab dan diurutkan dari skor tim tertinggi. Tiap archetype memakai bobot tag gameplay sendiri sehingga daftar hero antar gameplay berbeda. Tiap proposal berisi:
  - 5 hero per lane + peran dalam tim + alasan (kecocokan archetype beserta tag-nya, counter ke musuh mana + vote/+pp, meta tier & WR & status buff/nerf, sinergi, peringatan hero musuh yang punya edge balik).
  - Kotak **Alasan AI memilih 5 hero ini** (identitas gameplay + jumlah hero yang memenuhi kebutuhan kunci, mis. burst/mobile untuk Dive, pick-off/CC untuk Pick-off, split push untuk Makro).
  - **Gameplay early / mid / late**, prioritas fokus, dan catatan item.
  - **Matriks matchup 5 vs N** — sel menampilkan edge gabungan dengan label kecil vote komunitas (`9/0v`), selisih win rate MLBBHub (`+2.7pp` / `−3.3pp`), atau `estimasi`; klik sel untuk membuka strategi detail dua hero.
  - **Catatan komposisi** (keseimbangan damage, frontline, hard CC, anti-heal, dll.) dan alasan pemilihan archetype.
- Panel **Evaluasi Draft Aliansi** menilai tim kamu saat ini: skor tim, verdict (**Counter unggul / Seimbang / Kurang cocok**), rata-rata edge counter vs musuh, tekanan balik, kekuatan meta tim (tier + WR), kelemahan, serta **saran swap per slot** (klik untuk menerapkan; bisa saja hero pengganti sedang berada di tim musuh).
- Tombol **Salin Ringkasan** menyalin draft + rekomendasi + gameplay sebagai teks (termasuk tier, WR, dan +pp).

### 3. Counter Hero (`#/counter`)
- Pilih salah satu dari 133 hero (dengan pencarian & filter role/lane, badge tier di tiap tile) untuk melihat:
  - **Strip meta MLBBHub:** tier, win rate, pick rate, ban rate (Mythic, 7 hari) + kotak patch terbaru (buff/nerf/penyesuaian, nilai lama → baru) + ringkasan MLBBHub.
  - **Counter untuk hero ini** — hero yang mengalahkannya: vote & pangsa vote komunitas, statistik win rate `+pp WR`, label `counter resmi`, tren win rate per fase (Early/Mid/Late), catatan MLBBHub, alasan komunitas, dan **strategi** langkah-langkah.
  - **Hero yang dikalahkan hero ini** — lawan yang bisa di-counter.
  - **Tips melawan hero ini** dan tag kit hero.
- Tombol **Coba di Draft** langsung menaruh pasangan counter ke Draft Room.
- Tombol **Taruh di Aliansi / Musuh** menaruh hero ke tim yang dipilih.

### 4. Panduan (`#/guide`)
Menjelaskan cara membaca analisis, sumber data, meta per lane (lane utama MLBBHub), formula skor, dan batasan.

## Sumber data & metodologi

- **MoleBuild API publik** (snapshot **2026-12-19**) — identitas hero (nama, role, deskripsi, artwork) dan vote counter komunitas:
  - 133 hero, gambar disimpan lokal di `assets/heroes/`.
  - 13.361 vote → 2.473 pasangan counter unik (arah: hero counter → hero target), beserta alasan vote.
- **MLBBHub** (snapshot **2026-12-21**, sumber: [mlbbhub.com/id/tier-list](https://mlbbhub.com/id/tier-list), halaman hero, dan patch notes):
  - Tier list **Mythic, 7 hari**: tier S–D, win rate, pick rate, ban rate, lane utama & flex lane per hero.
  - Halaman hero: statistik counter (`advantagePp`, tren win rate early/mid/late, catatan), counter resmi, sinergi hero, dan matchup resmi.
  - Patch notes **2.2.38**: status perubahan per hero (buff/nerf/penyesuaian/hero feature) + detail nilai skill/atribut.
  - 133 dari 134 hero MLBBHub cocok dengan roster MoleBuild; **Dori** (hero feature patch 2.2.38) belum ada di data MoleBuild sehingga dilewati.
  - `winRateDelta` di statistik Mythic 7 hari semuanya 0, jadi tidak dipakai.
- **Metadata kit hero** (tipe damage, tag kit, catatan gaya main, lane sekunder) ditulis manual untuk 133 hero di `js/hero-meta.js`; lane utama/flex di-override oleh MLBBHub bila tersedia.
- **Edge(a → b)** (seberapa besar `a` unggul melawan `b`):
  - Ada vote **dan** data MLBBHub: `0,48 × votePart + 0,42 × hubEdge + 0,10 × estimasi peran/kit`.
  - Vote saja: `0,82 × votePart + 0,18 × estimasi peran/kit`.
  - MLBBHub saja: `0,80 × hubEdge + 0,20 × estimasi peran/kit`.
  - Tidak ada keduanya: `0,6 × estimasi peran/kit`.
  - `votePart = voteEdge × (0,55 + 0,45 × keyakinan)`, `keyakinan = total / (total + 4)`.
  - `hubEdge = clamp(selisih advantagePp × 0,18, ±0,9) + clamp(selisih sinyal resmi × 0,06, ±0,12)`; bila hanya ada counter resmi (tanpa angka pp): `clamp(selisih × 0,22, ±0,55)`.
  - Estimasi peran/kit memakai matchup role (mis. Assassin vs Marksman) dan interaksi tag (anti-heal vs sustain, anti-dash vs mobile, CC vs mobile, true damage vs tank, early vs late, burst vs rapuh, dll.).
- **Meta power hero** (dipakai di skor pick/tim dan bobot ancaman musuh):
  `0,55 × tier (S 1,0 · A 0,62 · B 0,30 · C 0,00 · D −0,60) + 0,45 × clamp((WR − 50) / 5, ±1,2) + clamp(log1p(banRate / 2) / 12, 0, 0,12)`, dibatasi ±1. Rata-rata roster ≈ 0,22.
- **Skor pick** = `0,56 × edge − 0,26 × risiko + 0,27 × archetype + 0,15 × lane + 0,04 × popularitas + 0,24 × (meta power − 0,22) + kebutuhan komposisi + 0,9 × sinergi`.
- **Skor tim** = `0,54 × rata-rata edge − 0,28 × rata-rata risiko + 0,28 × (kecocokan gaya − 0,3) + 0,85 × sinergi + 0,24 × (meta rata-rata − 0,22) + bonus komposisi`, dengan `kecocokan gaya = 0,58 × rata-rata archetype hero + 0,42 × identitas komposisi` (proporsi hero yang punya tag inti gameplay). Optimizer 5 hero menambahkan bobot pemilihan khusus archetype (Pick-off: pick + CC; Dive: burst + mobile; Split/Macro: push + rotasi; dst.) dan identitas komposisi. Verdict "Counter unggul" hanya keluar jika edge counter terhadap musuh benar-benar positif — tim meta tinggi tanpa counter yang tepat tetap bisa dinilai "Seimbang" atau "Kurang cocok".
- **Daftar counter/victim** menggabungkan vote komunitas + statistik MLBBHub + counter resmi, diurutkan dengan `strength = 0,5 × cSig + 0,5 × hSig` (gabungan pangsa vote dan kekuatan `+pp`).
- **Tim 5 hero** dipilih dengan **beam search** per lane (`roam → jungle → mid → gold → exp`) dengan slot tetap `[exp, jungle, mid, gold, roam]`. Tiap gameplay mendapat bobot tag khusus + target identitas komposisi; keenam hasil dihitung lalu ditampilkan urut skor tim tertinggi, dengan alasan AI per hero dan ringkasan identitas di UI.
- **Strategi** dihasilkan dari aturan tag kit kedua hero (+ catatan resmi MLBBHub dan alasan vote komunitas bila ada).

### Membangun ulang data
Snapshot mentah tersimpan di `tools/raw/` (`heroes.json`, `votes.json` untuk MoleBuild; `hub-stats.json`, `hub-tierlist.json`, `hub-heroes.json`, `hub-patch.json` untuk MLBBHub). Untuk memperbarui data MLBBHub (butuh internet):

```bash
node tools/fetch-hub-meta.mjs   # ambil ulang tier list, statistik hero, patch notes → tools/raw/hub-*.json
node tools/build-meta.mjs       # bangun data/meta.js (window.MLBB_HUB)
```

Untuk meregenerasi data MoleBuild (`data/heroes.js` dan `data/counters.js`):

```bash
node tools/build-data.mjs
```

## Struktur folder

```
mlbb-draft/
├─ index.html
├─ css/styles.css
├─ data/
│  ├─ heroes.js          # window.MLBB_HEROES (133 hero)
│  ├─ counters.js        # window.MLBB_COUNTERS (13.361 vote → 2.473 pasangan + alasan)
│  └─ meta.js            # window.MLBB_HUB (tier list, statistik, sinergi, patch 2.2.38)
├─ js/
│  ├─ hero-meta.js       # tipe damage, tag kit, lane sekunder, catatan per hero + label tag
│  ├─ engine-data.js     # init data + hub power, lane, matchup edge gabungan, counter/victim, strategi
│  ├─ engine-team.js     # lane fit, archetype, sinergi, profil tim, bobot ancaman, gameplan, item
│  ├─ engine-rec.js      # rekomendasi per slot, rekomendasi 3 tim (beam search), evaluasi + swap
│  ├─ app-core.js        # state, localStorage, router, modal, aksi bersama, helper badge tier/patch
│  ├─ view-draft.js      # Draft Room
│  ├─ view-team.js       # analisis tim: proposal, matriks, evaluasi, ringkasan
│  └─ view-counter.js    # analisis hero, halaman Counter Hero, modal matchup, panduan
├─ assets/heroes/*.jpg   # 133 portrait hero (lokal)
└─ tools/
   ├─ serve.mjs          # static server lokal tanpa dependensi
   ├─ build-data.mjs     # generator data/heroes.js & data/counters.js dari snapshot MoleBuild
   ├─ fetch-hub-meta.mjs # fetcher tier list, statistik hero, patch notes MLBBHub
   ├─ build-meta.mjs     # generator data/meta.js dari snapshot MLBBHub
   └─ raw/               # snapshot API MoleBuild + MLBBHub
```

## Catatan & batasan
- Draft berjalan tanpa waktu/aturan giliran; aplikasi ini bukan simulator turnamen resmi.
- Data MLBBHub adalah snapshot 2026-12-21 (patch 2.2.38) dan bisa berubah setelah patch atau update tier list berikutnya — jalankan ulang `fetch-hub-meta.mjs` + `build-meta.mjs` untuk memperbarui.
- Tier & win rate MLBBHub dihitung dari ranked match Mythic (7 hari), bukan pro scene, dan tier-nya berlaku umum per hero (bukan per lane). `advantagePp` adalah keunggulan win rate historis per matchup, bukan jaminan hasil.
- Vote komunitas adalah opini pemain; jumlah vote bisa timpang antar hero. Tag kit, tipe damage, dan lane sekunder ditulis manual sebagai ringkasan peran.
- Strategi yang tampil adalah panduan umum berbasis tag, vote, dan statistik matchup, bukan jaminan hasil match.
- Proyek fan independen; tidak berafiliasi dengan Moonton, Mobile Legends: Bang Bang, MoleBuild, maupun MLBBHub.
