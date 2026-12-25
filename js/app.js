// Tampilan kasir. Semua hitungan ada di store.js, file ini cuma
// ngurus DOM + simpan state ke localStorage.
(function () {
  "use strict";
  var S = window.KasirStore;
  var KUNCI = "kasir-pos-sederhana-v1";

  function muatState() {
    try {
      var mentah = localStorage.getItem(KUNCI);
      if (mentah) {
        var s = JSON.parse(mentah);
        if (s && Array.isArray(s.produk) && Array.isArray(s.transaksi)) {
          s.keranjang = Array.isArray(s.keranjang) ? s.keranjang : [];
          return s;
        }
      }
    } catch (e) { /* localStorage tidak tersedia, pakai data contoh */ }
    return JSON.parse(JSON.stringify(window.KASIR_DATA_CONTOH));
  }

  var state = muatState();

  function simpan() {
    try { localStorage.setItem(KUNCI, JSON.stringify(state)); } catch (e) {}
  }

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var timerPesan = null;
  function pesan(teks, gagal) {
    var p = el("pesan");
    p.textContent = teks;
    p.className = "pesan" + (gagal ? " gagal" : "");
    p.hidden = false;
    clearTimeout(timerPesan);
    timerPesan = setTimeout(function () { p.hidden = true; }, 4000);
  }

  // ---------- Tabs ----------
  document.querySelectorAll(".tab").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".tab").forEach(function (b) { b.classList.remove("aktif"); });
      document.querySelectorAll(".panel").forEach(function (p) { p.classList.remove("aktif"); });
      btn.classList.add("aktif");
      el("tab-" + btn.dataset.tab).classList.add("aktif");
    });
  });

  // ---------- Render ----------
  function kategoriSemua() {
    var set = {};
    state.produk.forEach(function (p) { set[p.kategori] = true; });
    return Object.keys(set).sort();
  }

  function renderRingkasan() {
    var lap = S.laporanHarian(state.transaksi);
    el("ringkasanHari").innerHTML =
      "Penjualan hari ini<br><strong>" + S.formatRupiah(lap.totalPenjualan) + "</strong><br>" +
      lap.jumlahTransaksi + " transaksi · " + lap.itemTerjual + " item terjual";
  }

  function renderKatalog() {
    var filter = el("filterKategori");
    var terpilih = filter.value || "Semua";
    filter.innerHTML = ["Semua"].concat(kategoriSemua())
      .map(function (k) { return '<option' + (k === terpilih ? " selected" : "") + ">" + esc(k) + "</option>"; })
      .join("");
    el("listKategori").innerHTML = kategoriSemua()
      .map(function (k) { return '<option value="' + esc(k) + '">'; }).join("");

    var hasil = S.cariProduk(state.produk, el("cari").value, filter.value);
    el("gridProduk").innerHTML = hasil.length
      ? hasil.map(function (p) {
          return '<button class="kartu-produk" data-tambah="' + esc(p.id) + '"' +
            (p.stok <= 0 ? " disabled" : "") + ">" +
            '<span class="nama">' + esc(p.nama) + "</span>" +
            '<span class="kat">' + esc(p.kategori) + "</span>" +
            '<span class="harga">' + S.formatRupiah(p.harga) + "</span>" +
            '<span class="stok' + (p.stok <= 5 ? " menipis" : "") + '">Stok: ' + p.stok +
            (p.stok <= 0 ? " (habis)" : "") + "</span></button>";
        }).join("")
      : '<p class="kosong">Tidak ada produk yang cocok. Tambah lewat tab Produk.</p>';
  }

  function renderKeranjang() {
    var r = S.rincianKeranjang(state.keranjang, state.produk);
    el("isiKeranjang").innerHTML = r.baris.length
      ? r.baris.map(function (b) {
          return '<div class="baris-keranjang"><div><strong>' + esc(b.nama) + "</strong><br>" +
            '<span class="sub">' + S.formatRupiah(b.harga) + " × " + b.qty + "</span></div>" +
            '<div class="qty"><button data-kurang="' + esc(b.produkId) + '">−</button>' +
            "<span>" + b.qty + "</span>" +
            '<button data-tambah-qty="' + esc(b.produkId) + '">+</button></div>' +
            "<div></div><strong>" + S.formatRupiah(b.subtotal) + "</strong></div>";
        }).join("")
      : '<p class="kosong">Keranjang kosong. Klik produk di sebelah kiri buat nambah.</p>';
    el("totalBelanja").textContent = S.formatRupiah(r.total);

    var bayar = Number(el("bayar").value) || 0;
    el("kembalian").textContent = S.formatRupiah(Math.max(0, bayar - r.total));

    var pecahan = [5000, 10000, 20000, 50000, 100000];
    var pilihan = pecahan.filter(function (n) { return n >= r.total; }).slice(0, 3);
    if (r.total > 0) pilihan = [r.total].concat(pilihan.filter(function (n) { return n !== r.total; }));
    el("uangCepat").innerHTML = pilihan.map(function (n) {
      return '<button type="button" data-uang="' + n + '">' +
        (n === r.total ? "Uang pas" : S.formatRupiah(n)) + "</button>";
    }).join("");
  }

  function renderTabelProduk() {
    el("tabelProduk").innerHTML = state.produk.length
      ? state.produk.map(function (p) {
          return "<tr><td><strong>" + esc(p.nama) + "</strong></td><td>" + esc(p.kategori) +
            "</td><td>" + S.formatRupiah(p.harga) + "</td><td>" + p.stok +
            (p.stok <= 5 ? ' <span class="badge-menipis">menipis</span>' : "") +
            '</td><td class="aksi"><button class="btn-halus" data-edit="' + esc(p.id) + '">Edit</button>' +
            '<button class="btn-halus" data-hapus="' + esc(p.id) + '">Hapus</button></td></tr>';
        }).join("")
      : '<tr><td colspan="5" class="kosong">Belum ada produk.</td></tr>';
  }

  function formatWaktu(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) +
      " " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  }

  function renderRiwayat() {
    el("daftarTransaksi").innerHTML = state.transaksi.length
      ? state.transaksi.map(function (t) {
          return '<div class="transaksi"><div class="kepala"><strong>' + esc(t.id) + "</strong>" +
            '<span class="waktu">' + formatWaktu(t.waktu) + " · " + esc(t.metode) + "</span></div>" +
            "<ul>" + t.items.map(function (b) {
              return "<li>" + esc(b.nama) + " × " + b.qty + " — " + S.formatRupiah(b.subtotal) + "</li>";
            }).join("") + "</ul>" +
            '<div class="kaki"><span class="total">Total ' + S.formatRupiah(t.total) +
            " · Bayar " + S.formatRupiah(t.bayar) + " · Kembali " + S.formatRupiah(t.kembali) + "</span>" +
            '<button class="btn-halus" data-struk="' + esc(t.id) + '">Cetak Struk</button>' +
            '<button class="btn-halus" data-batal="' + esc(t.id) + '">Batalkan</button></div></div>';
        }).join("")
      : '<p class="kosong">Belum ada transaksi. Transaksi pertama akan muncul di sini setelah checkout.</p>';
  }

  function renderLaporan() {
    var lap = S.laporanHarian(state.transaksi);
    var totalSemua = state.transaksi.reduce(function (s, t) { return s + t.total; }, 0);
    var nilaiStok = state.produk.reduce(function (s, p) { return s + p.harga * p.stok; }, 0);
    var stats = [
      ["Penjualan hari ini", S.formatRupiah(lap.totalPenjualan)],
      ["Transaksi hari ini", lap.jumlahTransaksi],
      ["Rata-rata per transaksi", S.formatRupiah(lap.rataRata)],
      ["Total semua penjualan", S.formatRupiah(totalSemua)],
      ["Jumlah produk", state.produk.length],
      ["Nilai stok di gudang", S.formatRupiah(nilaiStok)],
    ];
    el("gridStat").innerHTML = stats.map(function (s) {
      return '<div class="stat"><div class="label">' + s[0] + '</div><div class="nilai">' + s[1] + "</div></div>";
    }).join("");

    var tujuh = S.penjualan7Hari(state.transaksi);
    var maks = Math.max.apply(null, tujuh.map(function (h) { return h.total; }).concat([1]));
    el("grafik7Hari").innerHTML = tujuh.map(function (h) {
      var label = new Date(h.hari + "T00:00:00")
        .toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
      return '<div class="batang-baris"><span>' + label + '</span>' +
        '<div class="batang-luar"><div class="batang-dalam" style="width:' +
        Math.round((h.total / maks) * 100) + '%"></div></div>' +
        '<span class="nilai">' + S.formatRupiah(h.total) + "</span></div>";
    }).join("");

    var terlaris = S.produkTerlaris(state.transaksi, 5);
    el("daftarTerlaris").innerHTML = terlaris.length
      ? '<ul class="daftar-sederhana">' + terlaris.map(function (t) {
          return "<li><span>" + esc(t.nama) + "</span><strong>" + t.qty + " terjual · " +
            S.formatRupiah(t.omzet) + "</strong></li>";
        }).join("") + "</ul>"
      : '<p class="kosong">Belum ada penjualan.</p>';

    var menipis = S.stokMenipis(state.produk, 5);
    el("daftarMenipis").innerHTML = menipis.length
      ? '<ul class="daftar-sederhana">' + menipis.map(function (p) {
          return "<li><span>" + esc(p.nama) + '</span><span class="badge-menipis">stok ' + p.stok + "</span></li>";
        }).join("") + "</ul>"
      : '<p class="kosong">Aman, tidak ada stok yang menipis.</p>';
  }

  function renderSemua() {
    renderRingkasan();
    renderKatalog();
    renderKeranjang();
    renderTabelProduk();
    renderRiwayat();
    renderLaporan();
  }

  // ---------- Aksi kasir ----------
  el("cari").addEventListener("input", renderKatalog);
  el("filterKategori").addEventListener("change", renderKatalog);
  el("bayar").addEventListener("input", renderKeranjang);

  document.addEventListener("click", function (e) {
    var t = e.target;
    var idTambah = t.closest("[data-tambah]");
    var idTambahQty = t.closest("[data-tambah-qty]");
    var idKurang = t.closest("[data-kurang]");
    var uang = t.closest("[data-uang]");
    var edit = t.closest("[data-edit]");
    var hapus = t.closest("[data-hapus]");
    var struk = t.closest("[data-struk]");
    var batal = t.closest("[data-batal]");

    if (idTambah) {
      var h = S.tambahKeKeranjang(state.keranjang, state.produk, idTambah.dataset.tambah, 1);
      if (!h.ok) return pesan(h.errors.join(". "), true);
      state.keranjang = h.keranjang; simpan(); renderKeranjang();
    } else if (idTambahQty) {
      var pid = idTambahQty.dataset.tambahQty;
      var sekarang = state.keranjang.filter(function (k) { return k.produkId === pid; })[0];
      var h2 = S.ubahQtyKeranjang(state.keranjang, state.produk, pid, (sekarang ? sekarang.qty : 0) + 1);
      if (!h2.ok) return pesan(h2.errors.join(". "), true);
      state.keranjang = h2.keranjang; simpan(); renderKeranjang();
    } else if (idKurang) {
      var pid2 = idKurang.dataset.kurang;
      var cur = state.keranjang.filter(function (k) { return k.produkId === pid2; })[0];
      var h3 = S.ubahQtyKeranjang(state.keranjang, state.produk, pid2, (cur ? cur.qty : 1) - 1);
      state.keranjang = h3.keranjang; simpan(); renderKeranjang();
    } else if (uang) {
      el("bayar").value = uang.dataset.uang;
      renderKeranjang();
    } else if (edit) {
      var p = state.produk.filter(function (x) { return x.id === edit.dataset.edit; })[0];
      if (!p) return;
      el("pId").value = p.id;
      el("pNama").value = p.nama;
      el("pKategori").value = p.kategori;
      el("pHarga").value = p.harga;
      el("pStok").value = p.stok;
      el("judulFormProduk").textContent = "Edit Produk";
      el("btnBatalEdit").hidden = false;
      el("pNama").focus();
    } else if (hapus) {
      var produk = state.produk.filter(function (x) { return x.id === hapus.dataset.hapus; })[0];
      if (!produk || !confirm("Hapus produk \"" + produk.nama + "\"?")) return;
      state.produk = S.hapusProduk(state.produk, produk.id);
      state.keranjang = state.keranjang.filter(function (k) { return k.produkId !== produk.id; });
      simpan(); renderSemua();
      pesan("Produk \"" + produk.nama + "\" dihapus.");
    } else if (struk) {
      cetakStruk(struk.dataset.struk);
    } else if (batal) {
      if (!confirm("Batalkan transaksi ini? Stok akan dikembalikan.")) return;
      var hb = S.batalkanTransaksi(state, batal.dataset.batal);
      if (!hb.ok) return pesan(hb.errors.join(". "), true);
      state = hb.state; simpan(); renderSemua();
      pesan("Transaksi dibatalkan, stok dikembalikan.");
    }
  });

  el("btnKosongkan").addEventListener("click", function () {
    state.keranjang = [];
    el("bayar").value = "";
    simpan(); renderKeranjang();
  });

  el("btnCheckout").addEventListener("click", function () {
    var hasil = S.checkout(state, Number(el("bayar").value) || 0, { metode: el("metode").value });
    if (!hasil.ok) return pesan(hasil.errors.join(". "), true);
    state = hasil.state;
    el("bayar").value = "";
    simpan(); renderSemua();
    pesan("Transaksi " + hasil.transaksi.id + " tersimpan. Kembalian " +
      S.formatRupiah(hasil.transaksi.kembali) + ". Struk bisa dicetak dari tab Riwayat.");
  });

  // ---------- Form produk ----------
  function resetFormProduk() {
    el("formProduk").reset();
    el("pId").value = "";
    el("judulFormProduk").textContent = "Tambah Produk";
    el("btnBatalEdit").hidden = true;
  }
  el("btnBatalEdit").addEventListener("click", resetFormProduk);
  el("formProduk").addEventListener("submit", function (e) {
    e.preventDefault();
    var input = {
      nama: el("pNama").value,
      kategori: el("pKategori").value,
      harga: Number(el("pHarga").value),
      stok: Number(el("pStok").value),
    };
    var id = el("pId").value;
    var hasil = id ? S.ubahProduk(state.produk, id, input) : S.tambahProduk(state.produk, input);
    if (!hasil.ok) return pesan(hasil.errors.join(". "), true);
    state.produk = hasil.produk;
    simpan(); resetFormProduk(); renderSemua();
    pesan(id ? "Produk diperbarui." : "Produk \"" + input.nama + "\" ditambahkan.");
  });

  // ---------- CSV & reset ----------
  function unduh(namaFile, isi) {
    var blob = new Blob([isi], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = namaFile;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  el("btnCsvProduk").addEventListener("click", function () {
    unduh("produk.csv", S.produkKeCsv(state.produk));
  });
  el("btnCsvTransaksi").addEventListener("click", function () {
    if (!state.transaksi.length) return pesan("Belum ada transaksi buat diekspor.", true);
    unduh("transaksi.csv", S.transaksiKeCsv(state.transaksi));
  });
  el("btnReset").addEventListener("click", function () {
    if (!confirm("Reset semua data ke data contoh? Transaksi yang ada akan hilang.")) return;
    state = JSON.parse(JSON.stringify(window.KASIR_DATA_CONTOH));
    el("bayar").value = "";
    simpan(); renderSemua();
    pesan("Data direset ke contoh awal.");
  });

  // ---------- Struk ----------
  function cetakStruk(id) {
    var t = state.transaksi.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var garis = "--------------------------------";
    var baris = [
      "        TOKO KITA",
      "     Kasir POS Sederhana",
      garis,
      t.id,
      formatWaktu(t.waktu) + " · " + t.metode,
      garis,
    ];
    t.items.forEach(function (b) {
      baris.push(b.nama);
      baris.push("  " + b.qty + " x " + S.formatRupiah(b.harga) + " = " + S.formatRupiah(b.subtotal));
    });
    baris.push(garis);
    baris.push("TOTAL   : " + S.formatRupiah(t.total));
    baris.push("BAYAR   : " + S.formatRupiah(t.bayar));
    baris.push("KEMBALI : " + S.formatRupiah(t.kembali));
    baris.push(garis);
    baris.push("Terima kasih sudah belanja!");
    el("struk").textContent = baris.join("\n");
    window.print();
  }

  renderSemua();
})();
