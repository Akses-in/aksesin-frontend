export const adminSections = [
  {
    slug: "peta",
    title: "Peta",
    heading: "Manajemen Peta",
    description: "Kelola lokasi dan informasi aksesibilitas.",
    next: "Daftar lokasi dan keputusan validasi akan tersedia setelah data peta terhubung.",
  },
  {
    slug: "kontribusi",
    title: "Kontribusi lokasi",
    description: "Tinjau pengajuan lokasi dari pengguna sebelum diterbitkan ke peta.",
    next: "Daftar kontribusi akan tersedia setelah backend terhubung.",
  },
  {
    slug: "laporan",
    title: "Report Management",
    heading: "Report Management",
    description: "Tinjau laporan lokasi dari pengguna, verifikasi bukti foto, dan kelola keputusan serta poin reward.",
    next: "Daftar laporan lokasi akan tampil setelah backend terhubung.",
  },
  {
    slug: "impor-osm",
    title: "Impor OSM",
    heading: "Impor data OpenStreetMap",
    description: "Ambil data tempat Jakarta dari OpenStreetMap, pantau status impor, lalu rapikan data hasil impor.",
    next: "Status impor dan daftar tempat akan tampil setelah backend terhubung.",
  },
  {
    slug: "kartu-digital",
    title: "Kartu digital",
    heading: "Verifikasi & penerbitan kartu digital",
    description: "Tinjau pengajuan Digital Accessibility Card, terbitkan kartu beserta QR verifikasi, serta kelola masa berlaku dan pencabutan.",
    next: "Daftar pengajuan kartu akan tampil setelah backend terhubung.",
  },
  {
    slug: "pengguna",
    title: "Pengguna",
    description: "Tinjau akun yang terdaftar di Aksesin.",
    next: "Daftar pengguna akan tersedia setelah modul pengelolaan akun terhubung.",
  },
  {
    slug: "komunitas",
    title: "Komunitas",
    description: "Kelola komunitas yang tersedia di Aksesin.",
    next: "Daftar komunitas akan tersedia setelah data komunitas terhubung.",
  },
  {
    slug: "postingan",
    title: "Postingan",
    description: "Tinjau dan moderasi konten yang dibagikan di komunitas.",
    next: "Daftar postingan dan tindakan moderasi akan tersedia setelah data konten terhubung.",
  },
] as const;

export type AdminSection = (typeof adminSections)[number];
