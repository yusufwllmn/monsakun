// 1. Data tiruan untuk Login Guru
export const mockAkunGuru = [
  { id: "g-1", nama: "Irsyad", password: "123" },
  { id: "g-2", nama: "Santi Rahmawati", password: "123" },
  { id: "g-3", nama: "Budi Santoso", password: "123" },
  { id: "g-4", nama: "Hartono Setiawan", password: "123" },
];

// 2. Paket Soal Utama (Dari Tim Monsakun)
// Level 1 = 5 kartu (3 inti + 2 pengecoh)
// Level 2 = 6 kartu (3 inti + 3 pengecoh)
// Level 3 = 8 kartu (3 inti + 5 pengecoh)
export const mockPaketDeveloper = [
  {
    id: "dev-1",
    judul: "Paket Pemula",
    level: 1,
    kelas: "Kelas 4",
    pembuat: "Tim Monsakun",
    deskripsi:
      "Belajar menyusun soal cerita penjumlahan dan pengurangan sederhana.",
    daftarSoal: [
      {
        id: 1,
        rumus: "5 + 3 = ?",
        kartuKalimat: [
          "Budi memiliki 5 buah apel.",
          "Ibu memberi Budi 3 buah apel lagi.",
          "Total apel Budi sekarang ada 8 buah.",
          "Siti membeli 2 buah jeruk di pasar.",
          "Ayah menanam 4 pohon mangga.",
        ],
        urutanBenar: [0, 1, 2],
      },
      {
        id: 2,
        rumus: "9 - 4 = ?",
        kartuKalimat: [
          "Di meja ada 9 gelas jus jeruk.",
          "Sebanyak 4 gelas jus sudah diminum.",
          "Sisa jus jeruk di meja adalah 5 gelas.",
          "Ibu menggoreng 6 pisang kepok.",
          "Kakak membeli 2 botol air mineral.",
        ],
        urutanBenar: [0, 1, 2],
      },
    ],
  },
  {
    id: "dev-2",
    judul: "Paket Seru",
    level: 2,
    kelas: "Kelas 4",
    pembuat: "Tim Monsakun",
    deskripsi:
      "Tantangan menyusun cerita tentang perbandingan dan selisih jumlah benda sehari-hari!",
    daftarSoal: [
      {
        id: 1,
        rumus: "12 - 5 = ?",
        kartuKalimat: [
          "Andi mengumpulkan 12 kelereng biru.",
          "Kelereng Doni 5 buah lebih sedikit dari Andi.",
          "Jumlah kelereng milik Doni adalah 7 buah.",
          "Mereka bermain kelereng di lapangan.",
          "Budi membawa 10 kartu gambar.",
          "Kelereng Andi disimpan di dalam toples.",
        ],
        urutanBenar: [0, 1, 2],
      },
    ],
  },
  {
    id: "dev-3",
    judul: "Paket Juara",
    level: 3,
    kelas: "Kelas 4",
    pembuat: "Tim Monsakun",
    deskripsi:
      "Asah logika dengan soal cerita teka-teki dan alur berpikir terbalik. Siap jadi juara?",
    daftarSoal: [
      {
        id: 1,
        rumus: "? + 6 = 14",
        kartuKalimat: [
          "Awalnya ada beberapa burung hinggap di dahan.",
          "Datang lagi 6 ekor burung ke dahan itu.",
          "Sekarang seluruhnya ada 14 ekor burung.",
          "Kucing tidur di bawah pohon rindang.",
          "Ada 3 kupu-kupu terbang di taman.",
          "Angin bertiup sepoi-sepoi di pagi hari.",
          "Sebanyak 4 burung terbang menuju sawah.",
          "Pohon mangga itu berbuah sangat lebat.",
        ],
        urutanBenar: [0, 1, 2],
      },
    ],
  },
  {
    id: "dev-4",
    judul: "Paket Pemula",
    level: 1,
    kelas: "Kelas 5",
    pembuat: "Tim Monsakun",
    deskripsi:
      "Latihan menyusun soal cerita penjumlahan bilangan puluhan untuk Kelas 5.",
    daftarSoal: [
      {
        id: 1,
        rumus: "25 + 15 = ?",
        kartuKalimat: [
          "Perpustakaan memiliki 25 buku cerita baru.",
          "Kepala sekolah menyumbang 15 buku cerita lagi.",
          "Jumlah buku cerita baru sekarang ada 40 buku.",
          "Siswa kelas 5 meminjam 8 buku sains.",
          "Rak buku dicat warna biru cerah.",
        ],
        urutanBenar: [0, 1, 2],
      },
    ],
  },
  {
    id: "dev-5",
    judul: "Paket Juara",
    level: 3,
    kelas: "Kelas 6",
    pembuat: "Tim Monsakun",
    deskripsi:
      "Tantangan logika soal cerita bertingkat khusus persiapan ujian Kelas 6.",
    daftarSoal: [
      {
        id: 1,
        rumus: "? - 18 = 27",
        kartuKalimat: [
          "Koperasi sekolah menyiapkan sejumlah pensil.",
          "Sebanyak 18 pensil terjual saat istirahat.",
          "Sisa pensil di koperasi tinggal 27 buah.",
          "Harga satu buku tulis adalah Rp3.000.",
          "Penjaga koperasi merapikan meja kasir.",
          "Tersedia juga 15 penghapus karet baru.",
          "Bel masuk berbunyi pukul 10.00 pagi.",
          "Kotak pensil disusun rapi di etalase.",
        ],
        urutanBenar: [0, 1, 2],
      },
    ],
  },
];

// 3. Paket Soal Buatan Guru (Tampil di Home Murid & Home Guru)
export const mockPaketGuru = [
  {
    id: "guru-1",
    judul: "Petualangan Belanja",
    level: 1,
    kelas: "Kelas 4",
    pembuat: "Santi Rahmawati",
    deskripsi: "Menghitung total belanjaan buah dan sayur di pasar.",
    daftarSoal: mockPaketDeveloper[0].daftarSoal,
  },
  {
    id: "guru-2",
    judul: "Balapan Kelereng",
    level: 2,
    kelas: "Kelas 4",
    pembuat: "Budi Santoso",
    deskripsi: "Mencari selisih skor kelereng antar teman sekelas.",
    daftarSoal: mockPaketDeveloper[1].daftarSoal,
  },
  {
    id: "guru-3",
    judul: "Kisah Kebun Binatang",
    level: 3,
    kelas: "Kelas 4",
    pembuat: "Hartono Setiawan",
    deskripsi: "Teka-teki jumlah hewan yang masuk dan keluar kandang.",
    daftarSoal: mockPaketDeveloper[2].daftarSoal,
  },
  {
    id: "guru-4",
    judul: "Ekspedisi Panen Raya",
    level: 1,
    kelas: "Kelas 5",
    pembuat: "Irsyad",
    deskripsi: "Menghitung hasil panen buah di kebun desa.",
    daftarSoal: mockPaketDeveloper[3].daftarSoal,
  },
  {
    id: "guru-5",
    judul: "Misteri Gudang Logistik",
    level: 3,
    kelas: "Kelas 6",
    pembuat: "Irsyad",
    deskripsi: "Menentukan stok awal barang di gudang sekolah.",
    daftarSoal: mockPaketDeveloper[4].daftarSoal,
  },
];

// 4. Data Leaderboard (Sesuai urutan Top 5 di desain Figma)
export const mockLeaderboard = [
  { id: 1, nama: "Irsyad Afif Musyaffa", skor: 1200 },
  { id: 2, nama: "Winter Aespa", skor: 900 },
  { id: 3, nama: "Ian H2H", skor: 890 },
  { id: 4, nama: "Taehyun TXT", skor: 800 },
  { id: 5, nama: "Taylor Swift", skor: 780 },
];