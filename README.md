# Kasir POS Sederhana

Halo, saya Muhammad Aditiya Fieri Gunawan. Ini aplikasi kasir (POS) sederhana
buat toko kecil / UMKM yang saya buat sebagai proyek portofolio. Idenya simpel:
kasir toko kelontong tidak perlu aplikasi ribet, yang penting produk gampang
diklik, total dan kembalian kehitung otomatis, stok berkurang sendiri, dan
pemilik toko bisa lihat laporan penjualan hari ini tanpa buka buku catatan.

Aplikasinya jalan full di browser, tanpa server dan tanpa install apa-apa.
Semua data tersimpan di `localStorage` browser yang dipakai, jadi tidak ada
data yang dikirim ke mana-mana.

## Fitur

- **Kasir** — klik produk buat masukin ke keranjang, atur jumlah pakai tombol
  +/−, cari produk, filter per kategori, pilihan metode bayar
  (Tunai / QRIS / Transfer / E-Wallet), tombol uang cepat (uang pas, Rp10.000,
  dst.), dan kembalian kehitung otomatis. Checkout ditolak kalau uang bayar
  kurang atau jumlah melebihi stok.
- **Produk** — tambah, edit, dan hapus produk (nama, kategori, harga, stok).
  Stok yang tinggal ≤ 5 dikasih tanda "menipis".
- **Riwayat transaksi** — semua transaksi tercatat lengkap dengan isi, total,
  uang bayar, dan kembalian. Transaksi bisa dibatalkan (stok otomatis balik)
  dan struknya bisa dicetak (tampilan cetak ukuran kertas thermal 72 mm).
- **Laporan** — penjualan hari ini, jumlah transaksi, rata-rata per transaksi,
  total semua penjualan, nilai stok, grafik penjualan 7 hari terakhir, produk
  terlaris, dan daftar stok menipis.
- **Ekspor CSV** — daftar produk dan riwayat transaksi bisa diunduh sebagai
  CSV buat dibuka di Excel / Google Sheets.
- **Data contoh** — sudah ada 12 produk contoh toko kelontong biar langsung
  bisa dicoba. Bisa direset kapan saja dari tab Laporan.

## Cara jalanin

Tidak perlu install apa-apa:

1. Clone atau download repo ini.
2. Buka file `index.html` di browser (klik dua kali juga bisa).
3. Langsung pakai. Data yang diubah akan tersimpan di browser itu.

Kalau mau jalanin lewat server lokal (opsional):

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

## Struktur file

```
kasir-pos-sederhana/
├── index.html          # halaman utama (tab Kasir, Produk, Riwayat, Laporan)
├── css/
│   └── style.css       # tampilan + aturan cetak struk
├── js/
│   ├── data.js         # 12 produk contoh
│   ├── store.js        # logika inti: produk, keranjang, checkout, laporan, CSV
│   └── app.js          # tampilan (DOM) + simpan ke localStorage
├── data/
│   └── contoh-produk.csv
└── tests/
    └── test_store.js   # tes logika inti
```

Logika intinya sengaja saya pisah di `js/store.js` tanpa sentuhan DOM, supaya
bisa dites di luar browser dan gampang dikembangkan lagi (misalnya nanti
disambungkan ke backend beneran).

## Tes

Butuh Node.js, tanpa package tambahan:

```bash
node tests/test_store.js
```

Isinya 13 tes: format rupiah, tambah/ubah/hapus produk, pencarian, keranjang
(termasuk penolakan kalau melebihi stok), checkout (stok berkurang, kembalian
benar, bayar kurang ditolak), pembatalan transaksi, laporan harian, produk
terlaris, penjualan 7 hari, stok menipis, dan ekspor CSV.

## Catatan

- Data hanya tersimpan di satu browser. Kalau ganti perangkat atau clear
  data browser, datanya hilang — rajin-rajin ekspor CSV buat cadangan.
- Ini proyek portofolio / latihan, belum ada login kasir, multi-toko, atau
  sinkronisasi antarperangkat. Itu pengembangan berikutnya kalau memang
  dibutuhkan toko beneran.
