// Tes logika inti kasir. Jalanin: node tests/test_store.js
const assert = require("assert");
const S = require("../js/store.js");

let lolos = 0;
function tes(nama, fn) {
  fn();
  lolos++;
  console.log("OK  " + nama);
}

const produkAwal = [
  { id: "a", nama: "Kopi Sachet", kategori: "Minuman", harga: 2000, stok: 10 },
  { id: "b", nama: "Beras 5 kg", kategori: "Sembako", harga: 68000, stok: 2 },
];

tes("formatRupiah pakai titik ribuan", () => {
  assert.strictEqual(S.formatRupiah(68000), "Rp68.000");
  assert.strictEqual(S.formatRupiah(1500000), "Rp1.500.000");
  assert.strictEqual(S.formatRupiah(0), "Rp0");
});

tes("tambah produk valid + tolak yang kosong", () => {
  const ok = S.tambahProduk(produkAwal, { nama: "Gula 1 kg", kategori: "Sembako", harga: 17500, stok: 5 });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.produk.length, 3);
  const gagal = S.tambahProduk(produkAwal, { nama: " ", harga: -1, stok: 1.5 });
  assert.strictEqual(gagal.ok, false);
  assert.strictEqual(gagal.errors.length, 3);
});

tes("ubah & hapus produk", () => {
  const ubah = S.ubahProduk(produkAwal, "a", { nama: "Kopi Sachet", kategori: "Minuman", harga: 2500, stok: 8 });
  assert.strictEqual(ubah.produk[0].harga, 2500);
  assert.strictEqual(S.ubahProduk(produkAwal, "zzz", { nama: "X", harga: 1, stok: 1 }).ok, false);
  assert.strictEqual(S.hapusProduk(produkAwal, "a").length, 1);
});

tes("cari produk berdasarkan nama & kategori", () => {
  assert.strictEqual(S.cariProduk(produkAwal, "kopi", "Semua").length, 1);
  assert.strictEqual(S.cariProduk(produkAwal, "", "Sembako")[0].id, "b");
  assert.strictEqual(S.cariProduk(produkAwal, "kopi", "Sembako").length, 0);
});

tes("keranjang: tambah, gabung qty sama, tolak melebihi stok", () => {
  let k = S.tambahKeKeranjang([], produkAwal, "a", 2).keranjang;
  k = S.tambahKeKeranjang(k, produkAwal, "a", 3).keranjang;
  assert.deepStrictEqual(k, [{ produkId: "a", qty: 5 }]);
  assert.strictEqual(S.tambahKeKeranjang(k, produkAwal, "b", 3).ok, false);
  assert.strictEqual(S.tambahKeKeranjang(k, produkAwal, "zzz", 1).ok, false);
});

tes("ubah qty keranjang, qty 0 menghapus baris", () => {
  let k = [{ produkId: "a", qty: 2 }];
  k = S.ubahQtyKeranjang(k, produkAwal, "a", 4).keranjang;
  assert.strictEqual(k[0].qty, 4);
  assert.strictEqual(S.ubahQtyKeranjang(k, produkAwal, "a", 99).ok, false);
  assert.strictEqual(S.ubahQtyKeranjang(k, produkAwal, "a", 0).keranjang.length, 0);
});

tes("rincian keranjang hitung total", () => {
  const r = S.rincianKeranjang(
    [{ produkId: "a", qty: 3 }, { produkId: "b", qty: 1 }],
    produkAwal
  );
  assert.strictEqual(r.total, 3 * 2000 + 68000);
  assert.strictEqual(r.totalItem, 4);
});

tes("checkout: stok berkurang, kembalian benar, keranjang kosong", () => {
  const state = { produk: produkAwal, keranjang: [{ produkId: "a", qty: 2 }], transaksi: [] };
  const hasil = S.checkout(state, 10000, { id: "trx-1", now: new Date("2026-12-25T10:00:00") });
  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(hasil.transaksi.total, 4000);
  assert.strictEqual(hasil.transaksi.kembali, 6000);
  assert.strictEqual(hasil.state.produk[0].stok, 8);
  assert.strictEqual(hasil.state.keranjang.length, 0);
  assert.strictEqual(hasil.state.transaksi.length, 1);
});

tes("checkout ditolak kalau keranjang kosong / bayar kurang", () => {
  const kosong = { produk: produkAwal, keranjang: [], transaksi: [] };
  assert.strictEqual(S.checkout(kosong, 100000).ok, false);
  const isi = { produk: produkAwal, keranjang: [{ produkId: "b", qty: 1 }], transaksi: [] };
  assert.strictEqual(S.checkout(isi, 50000).ok, false);
});

tes("batalkan transaksi mengembalikan stok", () => {
  const state = { produk: produkAwal, keranjang: [{ produkId: "a", qty: 2 }], transaksi: [] };
  const hasil = S.checkout(state, 10000, { id: "trx-2" });
  const batal = S.batalkanTransaksi(hasil.state, "trx-2");
  assert.strictEqual(batal.ok, true);
  assert.strictEqual(batal.state.produk[0].stok, 10);
  assert.strictEqual(batal.state.transaksi.length, 0);
  assert.strictEqual(S.batalkanTransaksi(hasil.state, "tidak-ada").ok, false);
});

tes("laporan harian & produk terlaris", () => {
  const trx = [
    { id: "1", waktu: "2026-12-25T09:00:00", total: 4000, items: [{ nama: "Kopi Sachet", qty: 2, subtotal: 4000 }] },
    { id: "2", waktu: "2026-12-25T11:00:00", total: 68000, items: [{ nama: "Beras 5 kg", qty: 1, subtotal: 68000 }] },
    { id: "3", waktu: "2026-12-24T11:00:00", total: 2000, items: [{ nama: "Kopi Sachet", qty: 1, subtotal: 2000 }] },
  ];
  const lap = S.laporanHarian(trx, "2026-12-25");
  assert.strictEqual(lap.jumlahTransaksi, 2);
  assert.strictEqual(lap.totalPenjualan, 72000);
  assert.strictEqual(lap.itemTerjual, 3);
  assert.strictEqual(lap.rataRata, 36000);
  const terlaris = S.produkTerlaris(trx, 5);
  assert.strictEqual(terlaris[0].nama, "Kopi Sachet");
  assert.strictEqual(terlaris[0].qty, 3);
});

tes("penjualan 7 hari & stok menipis", () => {
  const trx = [
    { id: "1", waktu: "2026-12-25T09:00:00", total: 4000, items: [] },
    { id: "2", waktu: "2026-12-19T09:00:00", total: 1000, items: [] },
  ];
  const tujuh = S.penjualan7Hari(trx, new Date("2026-12-25T12:00:00"));
  assert.strictEqual(tujuh.length, 7);
  assert.strictEqual(tujuh[6].total, 4000);
  assert.strictEqual(tujuh[0].total, 1000);
  const menipis = S.stokMenipis(produkAwal, 5);
  assert.deepStrictEqual(menipis.map((p) => p.id), ["b"]);
});

tes("ekspor CSV transaksi & produk", () => {
  const csv = S.transaksiKeCsv([
    { id: "trx-1", waktu: "2026-12-25T09:00:00", total: 4000, bayar: 10000, kembali: 6000, metode: "Tunai",
      items: [{ nama: "Kopi, Sachet", harga: 2000, qty: 2, subtotal: 4000 }] },
  ]);
  assert.ok(csv.startsWith("id_transaksi,waktu,produk"));
  assert.ok(csv.includes('"Kopi, Sachet"'));
  const csvProduk = S.produkKeCsv(produkAwal);
  assert.ok(csvProduk.includes("a,Kopi Sachet,Minuman,2000,10"));
});

console.log("\n" + lolos + " tes lolos semua.");
