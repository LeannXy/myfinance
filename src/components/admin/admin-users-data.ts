export type UserStatus = "Aktif" | "Ditangguhkan";

export type AdminUser = {
  id: number;
  uid: string;
  name: string;
  email: string;
  joined: string;
  lastActive: string;
  notes: number;
  personalNotes: number;
  sharedNotes: number;
  groups: {
    name: string;
    members: number;
    role: "Admin grup" | "Anggota";
  }[];
  status: UserStatus;
  emailVerified: boolean;
  currency: string;
  device: string;
  activities: {
    time: string;
    activity: string;
    context: string;
    type: string;
  }[];
};

export const demoAdminUsers: AdminUser[] = [
  {
    id: 1,
    uid: "USR-001",
    name: "Nadya Pratama",
    email: "nadya.pratama@kasku.id",
    joined: "12 Jan 2026",
    lastActive: "16 Des 2026, 10:15 WIB",
    notes: 32,
    personalNotes: 18,
    sharedNotes: 14,
    groups: [
      { name: "Kontrakan Mawar", members: 4, role: "Admin grup" },
      { name: "Liburan Bali", members: 6, role: "Admin grup" },
      { name: "Arisan Kantor", members: 12, role: "Anggota" },
      { name: "Patungan Proyek", members: 3, role: "Anggota" },
    ],
    status: "Aktif",
    emailVerified: true,
    currency: "IDR (Rp)",
    device: "Chrome · macOS",
    activities: [
      { time: "16 Des · 10:15", activity: "Catat transaksi patungan baru", context: "Grup Kontrakan Mawar", type: "Kas Bersama" },
      { time: "15 Des · 19:42", activity: "Catat pengeluaran pribadi", context: "Kategori Transportasi", type: "Pribadi" },
      { time: "14 Des · 11:08", activity: "Selesaikan patungan anggota", context: "Grup Liburan Bali", type: "Lunas" },
      { time: "12 Des · 08:30", activity: "Masuk dari perangkat terverifikasi", context: "Chrome · macOS · Jakarta", type: "Keamanan" },
      { time: "09 Des · 16:20", activity: "Tambah kategori kustom", context: "Kategori Kopi & Kerja", type: "Pengaturan" },
    ],
  },
  {
    id: 2,
    uid: "USR-002",
    name: "Dimas Wijaya",
    email: "dimas.wijaya@contoh.id",
    joined: "16 Des 2026",
    lastActive: "16 Des 2026, 09:40 WIB",
    notes: 4,
    personalNotes: 3,
    sharedNotes: 1,
    groups: [{ name: "Kontrakan Mawar", members: 4, role: "Anggota" }],
    status: "Aktif",
    emailVerified: true,
    currency: "IDR (Rp)",
    device: "Chrome · Windows",
    activities: [
      { time: "16 Des · 09:40", activity: "Catat transaksi patungan", context: "Grup Kontrakan Mawar", type: "Kas Bersama" },
      { time: "16 Des · 08:55", activity: "Catat pengeluaran pribadi", context: "Kategori Makanan", type: "Pribadi" },
    ],
  },
  {
    id: 3,
    uid: "USR-003",
    name: "Sari Wulandari",
    email: "sari.w@contoh.id",
    joined: "16 Des 2026",
    lastActive: "16 Des 2026, 08:20 WIB",
    notes: 7,
    personalNotes: 7,
    sharedNotes: 0,
    groups: [],
    status: "Aktif",
    emailVerified: true,
    currency: "IDR (Rp)",
    device: "Safari · iPhone",
    activities: [
      { time: "16 Des · 08:20", activity: "Tambah kategori kustom", context: "Kategori Pekerjaan", type: "Pengaturan" },
    ],
  },
  {
    id: 4,
    uid: "USR-004",
    name: "Bima Saputra",
    email: "bima.saputra@contoh.id",
    joined: "04 Feb 2026",
    lastActive: "15 Des 2026, 21:05 WIB",
    notes: 28,
    personalNotes: 20,
    sharedNotes: 8,
    groups: [
      { name: "Kontrakan Mawar", members: 4, role: "Anggota" },
      { name: "Trip Bandung", members: 5, role: "Admin grup" },
    ],
    status: "Aktif",
    emailVerified: true,
    currency: "IDR (Rp)",
    device: "Chrome · Android",
    activities: [
      { time: "15 Des · 21:05", activity: "Catat pengeluaran pribadi", context: "Kategori Transportasi", type: "Pribadi" },
      { time: "14 Des · 18:30", activity: "Konfirmasi catatan kas bersama", context: "Grup Trip Bandung", type: "Kas Bersama" },
    ],
  },
  {
    id: 5,
    uid: "USR-005",
    name: "Rendi Kusuma",
    email: "rendi.k@contoh.id",
    joined: "18 Nov 2026",
    lastActive: "02 Des 2026, 14:30 WIB",
    notes: 2,
    personalNotes: 2,
    sharedNotes: 0,
    groups: [],
    status: "Ditangguhkan",
    emailVerified: false,
    currency: "IDR (Rp)",
    device: "Firefox · Windows",
    activities: [
      { time: "02 Des · 14:30", activity: "Masuk ke OTW", context: "Firefox · Windows", type: "Keamanan" },
    ],
  },
];
