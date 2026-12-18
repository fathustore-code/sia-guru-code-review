type TeacherMenuId =
  | 'attendance' | 'student-attendance' | 'student-attendance-history' | 'history'
  | 'leave' | 'account' | 'my-schedule' | 'slip-honor' | 'schedule-documents'
  | 'kaldik' | 'teacher-spp-status' | 'report-cards'

type TeacherNavigationProps = { onSelect: (menu: TeacherMenuId) => void }

const menus: { id: TeacherMenuId; title: string; description: string; icon: string }[] = [
  { id: 'attendance', title: 'Absensi Masuk', description: 'Lakukan absensi mengajar melalui pemindaian QR.', icon: '▦' },
  { id: 'student-attendance', title: 'Absensi Santri', description: 'Catat kehadiran santri sesuai jadwal kelas dan mata pelajaran.', icon: '✓' },
  { id: 'student-attendance-history', title: 'Riwayat Absensi Santri', description: 'Lihat dan unduh rekap kehadiran santri per kelas dan mata pelajaran.', icon: '▤' },
  { id: 'report-cards', title: 'Penilaian & Rapor', description: 'Input nilai dan catatan santri sesuai penugasan mengajar.', icon: '▤' },
  { id: 'history', title: 'Riwayat Absensi Mengajar', description: 'Lihat catatan kehadiran mengajar Anda.', icon: '◷' },
  { id: 'leave', title: 'Pengajuan Izin', description: 'Ajukan izin, sakit, atau keperluan lainnya.', icon: '✎' },
  { id: 'account', title: 'Informasi Akun', description: 'Periksa informasi akun dan profil Anda.', icon: '♙' },
  { id: 'my-schedule', title: 'Jadwal Mengajar Saya', description: 'Lihat jadwal mingguan dan kalender mengajar.', icon: '▤' },
  { id: 'slip-honor', title: 'Slip Honor Saya', description: 'Lihat rincian honor dari periode yang sudah dikunci.', icon: '▣' },
  { id: 'teacher-spp-status', title: 'Status SPP Santri', description: 'Lihat status pelunasan SPP santri di kelas yang Anda ajar.', icon: 'Rp' },
  { id: 'schedule-documents', title: 'Dokumen Jadwal Mengajar', description: 'Buka jadwal lengkap seluruh guru madrasah.', icon: '▧' },
  { id: 'kaldik', title: 'Kalender Pendidikan', description: 'Lihat kegiatan akademik dan hari libur madrasah.', icon: '▦' },
]

export default function TeacherNavigation({ onSelect }: TeacherNavigationProps) {
  return (
    <div style={{ marginTop: 26, textAlign: 'left' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div>
          <div style={{ color: '#087447', fontSize: 11, fontWeight: 800, letterSpacing: 1.2, textTransform: 'uppercase' }}>Ruang Guru</div>
          <h3 style={{ color: '#20372b', fontSize: 21, fontWeight: 800, margin: '3px 0 0' }}>Menu Utama</h3>
        </div>
        <span style={{ color: '#9a7830', background: '#fbf5e6', border: '1px solid #ead9aa', borderRadius: 999, padding: '5px 10px', fontSize: 11, fontWeight: 700 }}>SIA GURU</span>
      </div>
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 13 }}>
        {menus.map(item => (
          <button key={item.id} type="button" onClick={() => onSelect(item.id)} style={{
            display: 'flex', alignItems: 'flex-start', gap: 13, width: '100%', minHeight: 104,
            padding: 16, textAlign: 'left', background: '#fff', color: '#26352d',
            border: '1px solid #e2ebe4', borderRadius: 15, cursor: 'pointer',
            boxShadow: '0 3px 12px rgba(20,65,43,.055)', transition: 'transform 150ms ease, box-shadow 150ms ease'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 43, height: 43, borderRadius: 12, background: '#eaf3ed', color: '#087447', fontSize: 23, fontWeight: 800 }}>{item.icon}</span>
            <span style={{ display: 'block', minWidth: 0 }}>
              <strong style={{ display: 'block', color: '#087447', fontSize: 14, lineHeight: 1.35, fontWeight: 800 }}>{item.title}</strong>
              <span style={{ display: 'block', marginTop: 6, color: '#718078', fontSize: 12, lineHeight: 1.5 }}>{item.description}</span>
            </span>
            <span aria-hidden="true" style={{ marginLeft: 'auto', color: '#c9a13b', fontSize: 18, fontWeight: 700 }}>›</span>
          </button>
        ))}
      </section>
    </div>
  )
}
