type AdminMenu =
  | 'summary'
  | 'admin-history'
  | 'teachers'
  | 'leave-approval'
  | 'qr-settings'
  | 'teacher-schedules'
  | 'schedule-documents'
  | 'teacher-replacements'
  | 'honor-settings'
  | 'honor-management'
  | 'kaldik'
  | 'finance'
  | 'spp-management'
  | 'teacher-spp-status'
  | 'student-management'
  | 'student-account-management'
  | 'academic-years'
  | 'class-teaching-schedules'
  | 'class-replacements'
  | 'student-attendance-history'

type Props = {
  onSelect: (menu: AdminMenu) => void
}

type MenuItem = {
  id: AdminMenu
  title: string
  description: string
  symbol: string
}

const menuGroups: {
  title: string
  subtitle: string
  symbol: string
  items: MenuItem[]
}[] = [
  {
    title: 'Kepegawaian & Operasional',
    subtitle: 'Pantau kehadiran, kelola guru, jadwal mengajar, dan administrasi honor.',
    symbol: '♙',
    items: [
      { id: 'summary', title: 'Ringkasan Kehadiran', description: 'Pantau rekap kehadiran guru.', symbol: '▥' },
      { id: 'admin-history', title: 'Riwayat Absensi', description: 'Lihat riwayat absensi seluruh guru.', symbol: '◷' },
      { id: 'teachers', title: 'Pengelolaan Guru', description: 'Daftarkan dan kelola akun guru.', symbol: '♙' },
      { id: 'leave-approval', title: 'Pengajuan Izin', description: 'Periksa dan setujui pengajuan izin.', symbol: '✓' },
      { id: 'teacher-schedules', title: 'Jadwal Mengajar', description: 'Kelola jadwal mengajar guru.', symbol: '▤' },
      { id: 'schedule-documents', title: 'Dokumen Jadwal', description: 'Unggah dan kelola dokumen jadwal.', symbol: '▧' },
      { id: 'teacher-replacements', title: 'Guru Pengganti', description: 'Kelola penugasan guru pengganti.', symbol: '⇄' },
      { id: 'qr-settings', title: 'Pengaturan QR Absensi', description: 'Kelola QR absensi madrasah.', symbol: '▦' },
      { id: 'honor-settings', title: 'Pengaturan Honor', description: 'Atur tarif honor dan riwayatnya.', symbol: '◇' },
      { id: 'honor-management', title: 'Manajemen Honor', description: 'Periksa dan kelola rekap honor guru.', symbol: 'Rp' },
    ],
  },
  {
    title: 'Akademik & Kesantrian',
    subtitle: 'Kelola data santri, jadwal kelas, dan kalender pendidikan.',
    symbol: '▤',
    items: [
      { id: 'student-management', title: 'Data Santri', description: 'Kelola identitas dan penempatan kelas santri.', symbol: '♟' },
      { id: 'student-account-management', title: 'Manajemen Akun Santri', description: 'Kelola akun portal santri dan pembuatan akun massal.', symbol: '♙' },
      { id: 'academic-years', title: 'Tahun Akademik', description: 'Buat dan aktifkan tahun akademik.', symbol: '▦' },
      { id: 'class-teaching-schedules', title: 'Jadwal Mengajar Kelas', description: 'Atur mata pelajaran, kelas, guru, dan jadwal.', symbol: '▤' },
      { id: 'class-replacements', title: 'Guru Pengganti Kelas', description: 'Atur guru pengganti jadwal kelas.', symbol: '⇄' },
      { id: 'student-attendance-history', title: 'Riwayat Absensi Santri', description: 'Lihat dan koreksi riwayat kehadiran santri.', symbol: '◷' },
      { id: 'kaldik', title: 'Kalender Pendidikan', description: 'Lihat kalender pendidikan dan hari libur.', symbol: '▦' },
    ],
  },
  {
    title: 'Keuangan Madrasah',
    subtitle: 'Kelola administrasi pembayaran dan pantau laporan keuangan.',
    symbol: 'Rp',
    items: [
      { id: 'spp-management', title: 'Pengelolaan SPP Santri', description: 'Kelola tagihan, pembayaran, dan status SPP.', symbol: 'Rp' },
      { id: 'finance', title: 'Keuangan Madrasah', description: 'Catat pemasukan dan lihat laporan keuangan.', symbol: '▤' },
    ],
  },
]

export default function AdminNavigation({ onSelect }: Props) {
  return (
    <section style={{ marginTop: 24, paddingBottom: 8 }}>
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: '22px 20px',
          marginBottom: 22,
          borderRadius: 20,
          color: '#FFFFFF',
          background: 'linear-gradient(125deg, #064E3B 0%, #08785B 58%, #0C8A68 100%)',
          border: '1px solid rgba(213, 180, 91, 0.7)',
          boxShadow: '0 12px 28px rgba(6, 78, 59, 0.16)',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            width: 150,
            height: 150,
            right: -52,
            top: -72,
            borderRadius: '50%',
            border: '1px solid rgba(244, 218, 153, 0.24)',
            boxShadow: '0 0 0 18px rgba(244, 218, 153, 0.05), 0 0 0 38px rgba(244, 218, 153, 0.035)',
          }}
        />
        <div style={{ position: 'relative' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '6px 10px',
              marginBottom: 12,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(245, 222, 166, 0.35)',
              color: '#F6E5B7',
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 1.1,
            }}
          >
            <span aria-hidden="true">✦</span>
            PANEL KENDALI MADRASAH
          </div>
          <h2 style={{ margin: '0 0 7px', color: '#FFFFFF', fontSize: 21, lineHeight: 1.25, fontWeight: 800 }}>
            Menu Administrasi
          </h2>
          <p style={{ margin: 0, maxWidth: 440, color: '#E2F3EA', fontSize: 13, lineHeight: 1.6 }}>
            Selamat bekerja. Pilih layanan untuk mengelola kegiatan dan administrasi Madrasah Riyadhul Ilmi.
          </p>
        </div>
        <div
          style={{
            height: 2,
            width: 58,
            marginTop: 17,
            borderRadius: 10,
            background: 'linear-gradient(90deg, #F3D58C, rgba(243,213,140,0.15))',
          }}
        />
      </div>

      <div style={{ display: 'grid', gap: 20 }}>
        {menuGroups.map((group) => (
          <section key={group.title}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 12 }}>
              <div
                aria-hidden="true"
                style={{
                  width: 37,
                  height: 37,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 12,
                  background: '#E8F2EC',
                  border: '1px solid #D7E7DC',
                  color: '#087447',
                  fontSize: 19,
                  fontWeight: 800,
                }}
              >
                {group.symbol}
              </div>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: 0, color: '#174B35', fontSize: 14, lineHeight: 1.35, fontWeight: 800 }}>
                  {group.title}
                </h3>
                <p style={{ margin: '3px 0 0', color: '#718078', fontSize: 11, lineHeight: 1.45 }}>
                  {group.subtitle}
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 235px), 1fr))',
                gap: 10,
              }}
            >
              {group.items.map((menu) => (
                <button
                  key={menu.id}
                  type="button"
                  onClick={() => onSelect(menu.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    minHeight: 82,
                    width: '100%',
                    padding: '13px 13px',
                    textAlign: 'left',
                    background: '#FFFFFF',
                    border: '1px solid #E1EAE4',
                    borderRadius: 14,
                    cursor: 'pointer',
                    color: '#26352D',
                    boxShadow: '0 3px 11px rgba(25, 65, 42, 0.045)',
                    boxSizing: 'border-box',
                    transition: 'border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 41,
                      height: 41,
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 12,
                      background: 'linear-gradient(145deg, #EDF6F0, #E3F0E8)',
                      border: '1px solid #DCEBE1',
                      color: '#087447',
                      fontSize: 20,
                      fontWeight: 800,
                    }}
                  >
                    {menu.symbol}
                  </span>
                  <span style={{ display: 'block', minWidth: 0, flex: 1 }}>
                    <strong style={{ display: 'block', marginBottom: 4, color: '#174B35', fontSize: 12, lineHeight: 1.4 }}>
                      {menu.title}
                    </strong>
                    <span style={{ display: 'block', color: '#718078', fontSize: 11, lineHeight: 1.45 }}>
                      {menu.description}
                    </span>
                  </span>
                  <span aria-hidden="true" style={{ color: '#B59A5A', fontSize: 19, lineHeight: 1, flexShrink: 0 }}>
                    ›
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  )
}
