// Logika inti kasir: produk, keranjang, transaksi, laporan.
// Ditulis tanpa DOM supaya bisa dites di Node (tests/test_store.js)
// dan dipakai di browser lewat window.KasirStore.
(function (global) {
  "use strict";

  function buatId(prefix, now) {
    var t = (now || Date.now()).toString(36);
    var acak = Math.random().toString(36).slice(2, 7);
    return prefix + "-" + t + acak;
  }

  function formatRupiah(n) {
    var angka = Math.round(Number(n) || 0);
    var tanda = angka < 0 ? "-" : "";
    var s = String(Math.abs(angka)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return tanda + "Rp" + s;
  }

  // ---------- Produk ----------
  function validasiProduk(p) {
    var errors = [];
    if (!p || !String(p.nama || "").trim()) errors.push("Nama produk wajib diisi");
    if (!(Number(p.harga) >= 0)) errors.push("Harga harus angka >= 0");
    if (!(Number(p.stok) >= 0) || !Number.isInteger(Number(p.stok)))
      errors.push("Stok harus bilangan bulat >= 0");
    return errors;
  }

  function tambahProduk(produk, input) {
    var errors = validasiProduk(input);
    if (errors.length) return { ok: false, errors: errors };
    var baru = {
      id: input.id || buatId("prd"),
      nama: String(input.nama).trim(),
      kategori: String(input.kategori || "Umum").trim() || "Umum",
      harga: Number(input.harga),
      stok: Number(input.stok),
    };
    return { ok: true, produk: produk.concat([baru]), item: baru };
  }

  function ubahProduk(produk, id, input) {
    var errors = validasiProduk(input);
    if (errors.length) return { ok: false, errors: errors };
    var ketemu = false;
    var hasil = produk.map(function (p) {
      if (p.id !== id) return p;
      ketemu = true;
      return {
        id: p.id,
        nama: String(input.nama).trim(),
        kategori: String(input.kategori || "Umum").trim() || "Umum",
        harga: Number(input.harga),
        stok: Number(input.stok),
      };
    });
    if (!ketemu) return { ok: false, errors: ["Produk tidak ditemukan"] };
    return { ok: true, produk: hasil };
  }

  function hapusProduk(produk, id) {
    return produk.filter(function (p) { return p.id !== id; });
  }

  function cariProduk(produk, kata, kategori) {
    var k = String(kata || "").toLowerCase();
    return produk.filter(function (p) {
      var cocokNama = !k || p.nama.toLowerCase().indexOf(k) !== -1;
      var cocokKat = !kategori || kategori === "Semua" || p.kategori === kategori;
      return cocokNama && cocokKat;
    });
  }

  // ---------- Keranjang ----------
  // keranjang: [{ produkId, qty }]
  function tambahKeKeranjang(keranjang, produk, produkId, qty) {
    qty = qty == null ? 1 : Number(qty);
    var item = null;
    produk.forEach(function (p) { if (p.id === produkId) item = p; });
    if (!item) return { ok: false, errors: ["Produk tidak ditemukan"] };
    if (!(qty > 0) || !Number.isInteger(qty))
      return { ok: false, errors: ["Jumlah harus bilangan bulat > 0"] };
    var ada = null;
    keranjang.forEach(function (k) { if (k.produkId === produkId) ada = k; });
    var qtyBaru = (ada ? ada.qty : 0) + qty;
    if (qtyBaru > item.stok)
      return { ok: false, errors: ["Stok " + item.nama + " tinggal " + item.stok] };
    var hasil = ada
      ? keranjang.map(function (k) {
          return k.produkId === produkId ? { produkId: produkId, qty: qtyBaru } : k;
        })
      : keranjang.concat([{ produkId: produkId, qty: qty }]);
    return { ok: true, keranjang: hasil };
  }

  function ubahQtyKeranjang(keranjang, produk, produkId, qty) {
    qty = Number(qty);
    if (qty <= 0)
      return { ok: true, keranjang: keranjang.filter(function (k) { return k.produkId !== produkId; }) };
    var item = null;
    produk.forEach(function (p) { if (p.id === produkId) item = p; });
    if (!item) return { ok: false, errors: ["Produk tidak ditemukan"] };
    if (!Number.isInteger(qty)) return { ok: false, errors: ["Jumlah harus bilangan bulat"] };
    if (qty > item.stok)
      return { ok: false, errors: ["Stok " + item.nama + " tinggal " + item.stok] };
    return {
      ok: true,
      keranjang: keranjang.map(function (k) {
        return k.produkId === produkId ? { produkId: produkId, qty: qty } : k;
      }),
    };
  }

  function rincianKeranjang(keranjang, produk) {
    var byId = {};
    produk.forEach(function (p) { byId[p.id] = p; });
    var baris = [];
    var total = 0;
    var totalItem = 0;
    keranjang.forEach(function (k) {
      var p = byId[k.produkId];
      if (!p) return;
      var subtotal = p.harga * k.qty;
      baris.push({ produkId: p.id, nama: p.nama, harga: p.harga, qty: k.qty, subtotal: subtotal });
      total += subtotal;
      totalItem += k.qty;
    });
    return { baris: baris, total: total, totalItem: totalItem };
  }

  // ---------- Checkout ----------
  function checkout(state, bayar, opts) {
    opts = opts || {};
    var rincian = rincianKeranjang(state.keranjang, state.produk);
    if (!rincian.baris.length) return { ok: false, errors: ["Keranjang masih kosong"] };
    bayar = Number(bayar);
    if (!(bayar >= rincian.total))
      return { ok: false, errors: ["Uang bayar kurang dari total " + formatRupiah(rincian.total)] };
    var now = opts.now || new Date();
    var transaksi = {
      id: opts.id || buatId("trx", now.getTime()),
      waktu: now.toISOString(),
      items: rincian.baris,
      total: rincian.total,
      bayar: bayar,
      kembali: bayar - rincian.total,
      metode: opts.metode || "Tunai",
    };
    var stokBaru = state.produk.map(function (p) {
      var terjual = 0;
      rincian.baris.forEach(function (b) { if (b.produkId === p.id) terjual = b.qty; });
      return terjual ? Object.assign({}, p, { stok: p.stok - terjual }) : p;
    });
    return {
      ok: true,
      transaksi: transaksi,
      state: {
        produk: stokBaru,
        keranjang: [],
        transaksi: [transaksi].concat(state.transaksi || []),
      },
    };
  }

  // Batalkan transaksi: stok dikembalikan.
  function batalkanTransaksi(state, transaksiId) {
    var target = null;
    (state.transaksi || []).forEach(function (t) { if (t.id === transaksiId) target = t; });
    if (!target) return { ok: false, errors: ["Transaksi tidak ditemukan"] };
    var produk = state.produk.map(function (p) {
      var balik = 0;
      target.items.forEach(function (b) { if (b.produkId === p.id) balik = b.qty; });
      return balik ? Object.assign({}, p, { stok: p.stok + balik }) : p;
    });
    return {
      ok: true,
      state: {
        produk: produk,
        keranjang: state.keranjang,
        transaksi: state.transaksi.filter(function (t) { return t.id !== transaksiId; }),
      },
    };
  }

  // ---------- Laporan ----------
  function kunciHari(iso) {
    var d = new Date(iso);
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  function laporanHarian(transaksi, hari) {
    var hariIni = hari || kunciHari(new Date().toISOString());
    var hariIniList = (transaksi || []).filter(function (t) {
      return kunciHari(t.waktu) === hariIni;
    });
    var total = hariIniList.reduce(function (s, t) { return s + t.total; }, 0);
    var itemTerjual = hariIniList.reduce(function (s, t) {
      return s + t.items.reduce(function (a, b) { return a + b.qty; }, 0);
    }, 0);
    return {
      hari: hariIni,
      jumlahTransaksi: hariIniList.length,
      totalPenjualan: total,
      itemTerjual: itemTerjual,
      rataRata: hariIniList.length ? Math.round(total / hariIniList.length) : 0,
    };
  }

  function produkTerlaris(transaksi, batas) {
    var peta = {};
    (transaksi || []).forEach(function (t) {
      t.items.forEach(function (b) {
        if (!peta[b.nama]) peta[b.nama] = { nama: b.nama, qty: 0, omzet: 0 };
        peta[b.nama].qty += b.qty;
        peta[b.nama].omzet += b.subtotal;
      });
    });
    return Object.keys(peta)
      .map(function (k) { return peta[k]; })
      .sort(function (a, b) { return b.qty - a.qty || b.omzet - a.omzet; })
      .slice(0, batas || 5);
  }

  function penjualan7Hari(transaksi, sekarang) {
    var hasil = [];
    var base = sekarang ? new Date(sekarang) : new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
      var kunci = kunciHari(d.toISOString());
      var total = (transaksi || [])
        .filter(function (t) { return kunciHari(t.waktu) === kunci; })
        .reduce(function (s, t) { return s + t.total; }, 0);
      hasil.push({ hari: kunci, total: total });
    }
    return hasil;
  }

  function stokMenipis(produk, ambang) {
    ambang = ambang == null ? 5 : ambang;
    return produk
      .filter(function (p) { return p.stok <= ambang; })
      .sort(function (a, b) { return a.stok - b.stok; });
  }

  // ---------- CSV ----------
  function escapeCsv(v) {
    var s = String(v == null ? "" : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function transaksiKeCsv(transaksi) {
    var baris = ["id_transaksi,waktu,produk,harga,qty,subtotal,total,bayar,kembali,metode"];
    (transaksi || []).forEach(function (t) {
      t.items.forEach(function (b) {
        baris.push([
          t.id, t.waktu, b.nama, b.harga, b.qty, b.subtotal,
          t.total, t.bayar, t.kembali, t.metode,
        ].map(escapeCsv).join(","));
      });
    });
    return baris.join("\n") + "\n";
  }

  function produkKeCsv(produk) {
    var baris = ["id,nama,kategori,harga,stok"];
    (produk || []).forEach(function (p) {
      baris.push([p.id, p.nama, p.kategori, p.harga, p.stok].map(escapeCsv).join(","));
    });
    return baris.join("\n") + "\n";
  }

  var api = {
    buatId: buatId,
    formatRupiah: formatRupiah,
    validasiProduk: validasiProduk,
    tambahProduk: tambahProduk,
    ubahProduk: ubahProduk,
    hapusProduk: hapusProduk,
    cariProduk: cariProduk,
    tambahKeKeranjang: tambahKeKeranjang,
    ubahQtyKeranjang: ubahQtyKeranjang,
    rincianKeranjang: rincianKeranjang,
    checkout: checkout,
    batalkanTransaksi: batalkanTransaksi,
    laporanHarian: laporanHarian,
    produkTerlaris: produkTerlaris,
    penjualan7Hari: penjualan7Hari,
    stokMenipis: stokMenipis,
    transaksiKeCsv: transaksiKeCsv,
    produkKeCsv: produkKeCsv,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.KasirStore = api;
})(typeof window !== "undefined" ? window : globalThis);
