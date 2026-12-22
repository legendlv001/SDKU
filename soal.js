// soal.js - Bank Soal Terpusat (Siap Multi-Kategori)
// Saat ini berisi kategori 'pramuka' (25 soal Pramuka Siaga).
// Nanti bisa tambah kategori lain seperti matematika: [ ... ], ipa: [ ... ]

const BANK_SOAL = {
  pramuka: [
    {
      tanya: "Apa bunyi Dwi Darma yang pertama?",
      pilihan: [
        "Siaga berbakti kepada ayah dan bundanya",
        "Siaga berani dan tidak putus asa",
        "Siaga selalu menolong sesama"
      ],
      benar: 0
    },
    {
      tanya: "Apa bunyi Dwi Darma yang kedua?",
      pilihan: [
        "Siaga rajin, terampil, dan gembira",
        "Siaga berani dan tidak putus asa",
        "Siaga berbakti kepada ayah dan bundanya"
      ],
      benar: 1
    },
    {
      tanya: "Apa sebutan untuk pembina putra di Pramuka Siaga?",
      pilihan: ["Pak Cik", "Yanda", "Kakak"],
      benar: 1
    },
    {
      tanya: "Apa sebutan untuk pembina putri di Pramuka Siaga?",
      pilihan: ["Bunda", "Ibu Cik", "Tante"],
      benar: 0
    },
    {
      tanya: "Apa lambang Gerakan Pramuka Indonesia?",
      pilihan: ["Padi dan Kapas", "Tunas Kelapa", "Bintang Emas"],
      benar: 1
    },
    {
      tanya: "Berapakah usia anggota Pramuka Siaga?",
      pilihan: ["7 sampai 10 tahun", "11 sampai 15 tahun", "16 sampai 20 tahun"],
      benar: 0
    },
    {
      tanya: "Apa nama kode kehormatan (janji) untuk Pramuka Siaga?",
      pilihan: ["Tri Satya", "Dwi Satya", "Dasa Darma"],
      benar: 1
    },
    {
      tanya: "Apa warna khas golongan Pramuka Siaga?",
      pilihan: ["Merah", "Kuning", "Hijau"],
      benar: 2
    },
    {
      tanya: "Satuan terkecil dalam Pramuka Siaga disebut...",
      pilihan: ["Regu", "Barung", "Sangga"],
      benar: 1
    },
    {
      tanya: "Kumpulan dari beberapa barung disebut...",
      pilihan: ["Perindukan", "Pasukan", "Ambalan"],
      benar: 0
    },
    {
      tanya: "Pemimpin di dalam satu barung disebut...",
      pilihan: ["Pratama", "Pinrung (Pemimpin Barung)", "Sulung"],
      benar: 1
    },
    {
      tanya: "Pemimpin barung utama dalam satu perindukan disebut...",
      pilihan: ["Sulung", "Pradana", "Pinru"],
      benar: 0
    },
    {
      tanya: "Siapakah Bapak Pramuka Indonesia?",
      pilihan: [
        "Ir. Soekarno",
        "Sri Sultan Hamengkubuwono IX",
        "Jenderal Sudirman"
      ],
      benar: 1
    },
    {
      tanya: "Tanggal berapakah Hari Pramuka Indonesia diperingati?",
      pilihan: ["14 Agustus", "17 Agustus", "20 Mei"],
      benar: 0
    },
    {
      tanya: "Apa warna seragam utama Pramuka Indonesia?",
      pilihan: [
        "Merah dan Putih",
        "Cokelat Muda dan Cokelat Tua",
        "Biru dan Putih"
      ],
      benar: 1
    },
    {
      tanya: "Apa nama dasi atau kain segitiga yang dipakai di leher Pramuka?",
      pilihan: ["Setangan Leher (Hasduk)", "Selendang", "Pita Leher"],
      benar: 0
    },
    {
      tanya: "Ada berapakah jumlah arah mata angin utama?",
      pilihan: ["4 arah", "6 arah", "8 arah"],
      benar: 0
    },
    {
      tanya: "Arah mata angin yang berlawanan dengan arah UTARA adalah...",
      pilihan: ["Timur", "Barat", "Selatan"],
      benar: 2
    },
    {
      tanya: "Matahari terbit dari sebelah...",
      pilihan: ["Barat", "Timur", "Utara"],
      benar: 1
    },
    {
      tanya: "Apa bentuk formasi barisan saat upacara pembukaan latihan Siaga?",
      pilihan: ["Lingkaran", "Berbanjar", "Angkare"],
      benar: 0
    },
    {
      tanya: "Tingkatan kecakapan umum (SKU) pertama pada Pramuka Siaga adalah...",
      pilihan: ["Siaga Bantu", "Siaga Mula", "Siaga Tata"],
      benar: 1
    },
    {
      tanya: "Tingkatan kecakapan umum tertinggi pada Pramuka Siaga adalah...",
      pilihan: ["Siaga Mula", "Siaga Bantu", "Siaga Tata"],
      benar: 2
    },
    {
      tanya: "Apa nama alat yang digunakan untuk menentukan arah mata angin?",
      pilihan: ["Termometer", "Kompas", "Penggaris"],
      benar: 1
    },
    {
      tanya: "Simpul yang digunakan untuk mengakhiri suatu ikatan adalah...",
      pilihan: ["Simpul Mati", "Simpul Pangkal", "Simpul Jangkar"],
      benar: 0
    },
    {
      tanya: "Setiap tanggal 22 Februari diperingati sebagai hari lahir Bapak Pandu Dunia, siapakah beliau?",
      pilihan: ["Lord Baden-Powell", "Thomas Edison", "Albert Einstein"],
      benar: 0
    }
  ]

  // Nanti bisa ditambah kategori lain di bawah ini:
  // matematika: [ ... ],
  // ipa: [ ... ]
};

/**
 * Mengambil soal secara acak dari BANK_SOAL berdasarkan kategori
 * @param {string} kategori - contoh: 'pramuka'
 * @param {number} jumlah - berapa soal yang dibutuhkan
 */
function ambilSoalAcak(kategori = 'pramuka', jumlah = 4) {
  const daftar = BANK_SOAL[kategori] || BANK_SOAL.pramuka || [];
  if (daftar.length === 0) return [];
  // Acak menggunakan Fisher-Yates shuffle agar benar-benar merata
  const salinan = [...daftar];
  for (let i = salinan.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [salinan[i], salinan[j]] = [salinan[j], salinan[i]];
  }
  return salinan.slice(0, Math.min(jumlah, salinan.length));
}
