import React from 'react'
import ReportCardDesignPreview from './ReportCardDesignPreview'

type Props = { role: 'admin' | 'principal' | 'teacher' }

export default function RaporModule({ role }: Props) {
  const manager = role === 'admin' || role === 'principal'
  return (
    <main style={{ marginTop: 18, color: '#20352a' }}>
      <section style={{ padding: 18, borderRadius: 16, marginBottom: 16, background: 'linear-gradient(130deg,#075b3a,#0a7650)', border: '1px solid #c5a04b', color: '#fff' }}>
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, color: '#f4dfaa' }}>MODUL AKADEMIK • SIA GURU</div>
        <h2 style={{ margin: '7px 0', fontSize: 22 }}>Pengelolaan Rapor Santri</h2>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#e3f1e8' }}>
          {manager
            ? 'Ruang Admin/Principal untuk pengelolaan, pemantauan, pemeriksaan, dan penerbitan rapor.'
            : 'Ruang Guru untuk pengisian nilai dan catatan santri sesuai penugasan mengajar.'}
        </p>
      </section>
      <section style={{ background: '#fff', border: '1px solid #e0e9e2', borderRadius: 14, padding: 16, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 8px', color: '#075b3a', fontSize: 16 }}>{manager ? 'Panel Admin & Principal' : 'Panel Guru'}</h3>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, color: '#5f6f64' }}>
          {manager
            ? 'Halaman ini menjadi tempat pratinjau desain. Pengaturan bobot, pemantauan nilai, persetujuan, snapshot penerbitan, dan riwayat revisi akan diaktifkan setelah layanan database rapor dipasang.'
            : 'Halaman ini menjadi tempat pratinjau desain. Formulir input nilai akan diaktifkan setelah layanan database dan pemeriksaan penugasan guru dipasang.'}
        </p>
        <div style={{ marginTop: 12, padding: 11, borderRadius: 10, background: '#fff8e8', border: '1px solid #ead8a7', color: '#75591d', fontSize: 12, lineHeight: 1.55 }}>
          Pratinjau ini belum menyimpan nilai dan belum menerbitkan rapor resmi.
        </div>
      </section>
      <ReportCardDesignPreview />
    </main>
  )
}
