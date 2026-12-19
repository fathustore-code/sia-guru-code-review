import ReportCardDesignPreview from './ReportCardDesignPreview'

export default function ReportCardDesignPage() {
  return (
    <main style={{ marginTop: 18, color: '#20352a' }}>
      <section style={{ padding: 18, borderRadius: 16, marginBottom: 16, background: 'linear-gradient(130deg,#075b3a,#0a7650)', border: '1px solid #c5a04b', color: '#fff' }}>
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, color: '#f4dfaa' }}>MODUL AKADEMIK • SIA GURU</div>
        <h2 style={{ margin: '7px 0', fontSize: 22 }}>Desain Rapor Santri</h2>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#e3f1e8' }}>Pratinjau desain resmi rapor Madrasah Riyadhul Ilmi dalam format satu halaman A4.</p>
      </section>
      <ReportCardDesignPreview />
    </main>
  )
}
