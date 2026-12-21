import { useState } from 'react'

type Props = {
  studentName?: string
  studentNumber?: string
  programName?: string
  className?: string
  academicYear?: string
  subjects?: string[]
  subjectResults?: Array<{ subject_name: string; score: number | null; predicate?: string | null }>
  attendance?: { present: number; permission: number; sick: number; alpha?: number } | null
  quran?: { tahfizh?: string | null; jilid?: string | null; tahsin?: string | null; makharijul_huruf?: string | null; tajwid?: string | null } | null
  teacherNote?: string
  showSupplementarySections?: boolean
  logoSrc?: string
}

const previewSubjects = ['', '', '', '', '']

// Menghitung panjang batang sesuai batas maksimal masing-masing evaluasi.
// Tahfizh maksimal 30, Jilid maksimal 6, sedangkan evaluasi lainnya maksimal 100.
// Teks nonnumerik seperti "Jilid 3–6" tidak dianggap sebagai nilai angka.
const quranBarWidth = (value?: string | null, maximum = 100): number => {
  if (value == null || value.trim() === '' || maximum <= 0) return 0
  const normalized = value.trim().replace(',', '.')
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) return 0
  const score = Number(normalized)
  if (!Number.isFinite(score)) return 0
  return Math.max(0, Math.min(100, (score / maximum) * 100))
}

export default function ReportCardDesignPreview({
  studentName = '',
  studentNumber = '',
  programName = '',
  className = '',
  academicYear = '',
  subjects = previewSubjects,
  subjectResults = [],
  attendance = null,
  quran = null,
  teacherNote = '',
  showSupplementarySections = true,
  logoSrc = '/logo-madrasah.png',
}: Props) {
  const [layout, setLayout] = useState<'digital' | 'print'>('digital')
  const visibleSubjects = subjects.slice(0, 5)
  const visibleResults = subjectResults.slice(0, 5)
  const displayTeacherNote = Array.from(
    new Set(teacherNote.split(' • ').map(note => note.trim()).filter(Boolean))
  ).join(' • ')

  return (
    <section className="ri-report">
      <style>{`
        .ri-report{--green:#07583e;--deep:#063d2e;--gold:#c49b43;--cream:#fffaf0;--ink:#26372e;font-family:Arial,Helvetica,sans-serif;color:var(--ink)}
        .ri-toolbar{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap;margin:0 0 12px}
        .ri-toolbar strong{font-size:14px;color:#244638}
        .ri-actions{display:flex;gap:7px;flex-wrap:wrap}
        .ri-btn{border:1px solid #d5e1d9;background:#fff;color:#17543d;border-radius:9px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer}
        .ri-btn.active{background:#07583e;color:#fff;border-color:#07583e}
        .ri-stage{max-width:790px;margin:0 auto;padding:8px;background:#e9eee9;border-radius:14px}
        .ri-page{position:relative;box-sizing:border-box;width:100%;aspect-ratio:210/297;padding:4.5mm;background:#073f30;overflow:hidden;box-shadow:0 12px 34px rgba(13,48,33,.18);-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .ri-page:before{content:"";position:absolute;inset:2mm;border:1px solid rgba(224,190,112,.9);pointer-events:none}
        .ri-page:after{content:"";position:absolute;inset:3.5mm;border:1px solid rgba(224,190,112,.35);pointer-events:none}
        .ri-page.digital{background-color:#06432f;background-image:radial-gradient(circle at 8px 8px,rgba(226,198,139,.12) 1px,transparent 1.5px),radial-gradient(circle at 24px 24px,rgba(226,198,139,.08) 1px,transparent 1.5px);background-size:32px 32px}
        .ri-sheet{position:relative;z-index:1;box-sizing:border-box;width:100%;height:100%;padding:5mm 6mm 4mm;background:linear-gradient(145deg,#fffdf6,#f8f3e5);border:1px solid rgba(211,179,112,.9);overflow:hidden}
        .ri-sheet:before{content:"";position:absolute;inset:2mm;border:1px solid rgba(190,157,91,.35);pointer-events:none}
        .ri-content{position:relative;z-index:1;height:100%;display:flex;flex-direction:column;gap:2mm}
        .ri-topline{text-align:center;font-family:Georgia,serif;font-size:7pt;letter-spacing:2px;color:#9a793b;text-transform:uppercase}
        .ri-head{display:flex;align-items:center;justify-content:center;position:relative;min-height:23mm;box-sizing:border-box;padding:0 2mm 3mm;border-bottom:1.3px solid #1b684b}
        .ri-head:after{content:"";position:absolute;bottom:-1.6px;left:31%;right:31%;height:2px;background:#c49b43}
        .ri-logo{position:absolute;left:2mm;top:50%;transform:translateY(-50%);width:20mm;height:20mm;object-fit:contain;display:block}
        .ri-brand{text-align:center;width:100%;max-width:100%;margin:0 auto;flex:none;min-width:0;box-sizing:border-box;padding:0 24mm}
        .ri-school{font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:18pt;line-height:1.06;color:#104d37}
        .ri-school-sub{margin-top:1.2mm;font-size:6.8pt;letter-spacing:1.5px;color:#98783f}
        .ri-report-title{text-align:center;margin:1mm 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:13.5pt;letter-spacing:.4px;color:#174b36}
        .ri-period{display:table;margin:1mm auto 0;padding:1mm 7mm;border-radius:20px;background:linear-gradient(90deg,#b88b2d,#e2c36c,#b88b2d);color:#3b2b0b;font-family:Georgia,serif;font-weight:700;font-size:7.5pt}
        .ri-identity{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:1.3mm;padding:1.8mm 2.5mm;border:1px solid #dfd1ac;border-radius:2.5mm;background:rgba(255,255,255,.7)}
        .ri-id{min-width:0}
        .ri-id label{display:block;color:#7e704e;font-size:5.8pt;text-transform:uppercase;letter-spacing:.6px;margin-bottom:.5mm}
        .ri-id span{display:block;font-family:Georgia,serif;font-size:8pt;font-weight:700;color:#264a38;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .ri-panel{border:1px solid #d9d0b7;border-radius:2.5mm;background:rgba(255,255,255,.68);padding:1.8mm 2mm;min-width:0}
        .ri-panel-title{display:flex;align-items:center;gap:1.5mm;margin:0 0 1.5mm;color:#fff;background:linear-gradient(90deg,#07583e,#168052);border-radius:20px;padding:1.15mm 2.2mm;font-family:Georgia,serif;font-weight:700;font-size:8pt;letter-spacing:.1px}
        .ri-icon{width:5mm;height:5mm;border:1px solid rgba(255,255,255,.75);border-radius:50%;display:grid;place-items:center;font-size:8pt;flex:none;color:#fff}
        .ri-subjects{width:100%;border-collapse:collapse;font-size:7pt}
        .ri-subjects th{background:#e8eee6;color:#23513b;font-size:6.5pt;text-align:left;padding:1.25mm 1.5mm;border:1px solid #cbd4c9}
        .ri-subjects td{height:6mm;padding:1mm 1.5mm;border:1px solid #d5d9cf;line-height:1.1}
        .ri-subjects td:first-child{width:7mm;text-align:center;color:#758178}
        .ri-subjects td:nth-child(2){font-weight:600}
        .ri-subjects td:nth-child(3),.ri-subjects td:nth-child(4){text-align:center;width:17mm;color:#89958d}
        .ri-empty{color:#9aa49d;font-style:italic}
        .ri-attendance{display:grid;grid-template-columns:repeat(4,1fr);gap:1.5mm}
        .ri-att{display:flex;align-items:center;justify-content:space-between;gap:2mm;border:1px solid #ded8c4;border-radius:1.5mm;background:#f8f6ed;padding:1.5mm 2mm}
        .ri-att span{font-size:6.8pt;color:#65746a}
        .ri-att b{font-family:Georgia,serif;font-size:11pt;color:#17533c}
        .ri-eval{width:100%;border-collapse:separate;border-spacing:0;font-size:6.8pt}
        .ri-eval th,.ri-eval td{padding:1.25mm 1.6mm;border-bottom:1px solid #e1ddcf;text-align:left;vertical-align:middle}
        .ri-eval th{width:27%;font-family:Georgia,serif;color:#24543c;font-size:7pt}
        .ri-eval td.detail{width:28%;color:#69766d}
        .ri-eval td.barcell{width:45%}
        .ri-barline{display:flex;align-items:center;gap:2mm}
        .ri-track{height:3.2mm;flex:1;background:#e5e8e1;border-radius:20px;overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.08)}
        .ri-fill{height:100%;width:0;border-radius:20px;background:linear-gradient(90deg,#0a6548,#31a071);transition:width .25s ease}
        .ri-score{min-width:8mm;text-align:right;font-weight:700;color:#1b563e;font-family:Georgia,serif;font-size:8pt}
        .ri-score.empty{color:#9aa49d;font-weight:400}
        .ri-note{width:100%;min-height:14mm;box-sizing:border-box;border:1px solid #d8d2c0;border-radius:1.5mm;background:rgba(255,255,255,.72);padding:2mm 2.5mm;color:#879188;font-size:7pt;line-height:1.4}
        .ri-signrow{display:flex;justify-content:space-between;align-items:flex-end;gap:3mm;margin-top:auto;padding:1mm 2mm 0}
        .ri-prayer{max-width:58%;font-family:Georgia,serif;font-style:italic;font-size:6.8pt;line-height:1.35;color:#68745e}
        .ri-sign{text-align:center;width:39%;font-size:6.3pt;color:#59685e}
        .ri-signspace{height:8mm}
        .ri-sign strong{font-family:Georgia,serif;font-size:6.8pt;color:#294936}
        .ri-footer{border-top:1px solid #c9b47f;padding-top:1.2mm;text-align:center;font-family:Georgia,serif;font-size:5.8pt;letter-spacing:1.3px;color:#947b49}
        .ri-page.print{background:#fff;padding:0;box-shadow:none}
        .ri-page.print:before,.ri-page.print:after{display:none}
        .ri-page.print .ri-sheet{background:#fff;border:0;padding:5mm 6mm 4mm}
        .ri-page.print .ri-sheet:before{display:none}
        .ri-page.print .ri-panel-title{background:#e9eee9;color:#164d37;border:1px solid #b8c8bb}
        .ri-page.print .ri-icon{border-color:#8aa391;color:#164d37}
        .ri-page.print .ri-period{background:#f1f1ed;border:1px solid #c7c7bb;color:#333}
        .ri-page.print .ri-identity,.ri-page.print .ri-panel,.ri-page.print .ri-att{background:#fff}

        /* Pratinjau digital: tampilkan seluruh tinggi halaman dan perbesar sesuai layar HP */
        @media screen {
          .ri-stage{width:100%;max-width:100%;padding:0;background:transparent;overflow:visible}
          .ri-page{width:100%;height:auto;min-height:0;aspect-ratio:auto;overflow:visible}
          .ri-sheet{height:auto;min-height:0;overflow:visible}
          .ri-content{height:auto;min-height:0;overflow:visible}
          .ri-signrow{margin-top:1.5mm;flex-shrink:0}
        }

        @media(max-width:600px){
          .ri-stage{padding:0;background:transparent}
          .ri-page{padding:3mm}
          .ri-sheet{padding:4mm 4mm 3mm}
          .ri-school{font-size:clamp(12px,4vw,18pt)}
          .ri-logo{width:17mm;height:17mm;left:1mm}
          .ri-brand{padding-left:20mm;padding-right:20mm}
          .ri-report-title{font-size:11pt}
          .ri-subjects{font-size:6.5pt}
          .ri-subjects th{font-size:6pt}
          .ri-eval{font-size:6.2pt}
        }

        @media print{
          @page{size:A4 portrait;margin:0}
          html,body{width:210mm!important;height:297mm!important;margin:0!important;padding:0!important;overflow:hidden!important;background:#fff!important}
          body{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
          body *{visibility:hidden!important}
          .ri-report,.ri-report *{visibility:visible!important}
          .ri-report{position:fixed!important;left:0!important;top:0!important;width:210mm!important;height:297mm!important;max-width:none!important;margin:0!important;padding:0!important;overflow:hidden!important;z-index:2147483000!important;background:#fff!important}
          .ri-toolbar{display:none!important}
          .ri-stage{display:block!important;position:absolute!important;left:0!important;top:0!important;width:210mm!important;height:297mm!important;max-width:none!important;margin:0!important;padding:0!important;overflow:hidden!important;background:transparent!important;border:0!important;border-radius:0!important}
          .ri-page{display:block!important;position:relative!important;box-sizing:border-box!important;width:210mm!important;height:297mm!important;min-height:297mm!important;max-height:297mm!important;aspect-ratio:auto!important;margin:0!important;padding:4.5mm!important;overflow:hidden!important;box-shadow:none!important;break-after:avoid!important;page-break-after:avoid!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
          .ri-head{position:relative!important;display:flex!important;justify-content:center!important;align-items:center!important;min-height:23mm!important}
          .ri-logo{position:absolute!important;left:2mm!important;top:50%!important;transform:translateY(-50%)!important;width:20mm!important;height:20mm!important}
          .ri-brand{width:100%!important;max-width:100%!important;flex:none!important;margin:0 auto!important;padding:0 24mm!important;text-align:center!important}
          .ri-page.digital{background-color:#073f30!important;background-image:radial-gradient(circle at 8px 8px,rgba(226,198,139,.12) 1px,transparent 1.5px),radial-gradient(circle at 24px 24px,rgba(226,198,139,.08) 1px,transparent 1.5px)!important;background-size:32px 32px!important}
          .ri-sheet{box-sizing:border-box!important;width:100%!important;height:100%!important;min-height:0!important;max-height:100%!important;padding:4.5mm 5.5mm 3.5mm!important;overflow:hidden!important;break-inside:avoid!important;page-break-inside:avoid!important}
          .ri-content{height:100%!important;min-height:0!important;gap:1.1mm!important;overflow:hidden!important}
          .ri-topline{font-size:6.5pt!important}
          .ri-school{font-size:17pt!important}
          .ri-school-sub{font-size:6pt!important}
          .ri-report-title{font-size:12.2pt!important}
          .ri-period{font-size:7pt!important}
          .ri-id span{font-size:7.8pt!important}
          .ri-id label{font-size:5.5pt!important}
          .ri-panel{padding:1.1mm 1.6mm!important}
          .ri-panel-title{font-size:7.7pt!important;margin-bottom:1mm!important}
          .ri-subjects{font-size:7pt!important}
          .ri-subjects th{font-size:6.4pt!important;padding:1mm 1.3mm!important}
          .ri-subjects td{height:5mm!important;padding:.7mm 1.3mm!important}
          .ri-att span{font-size:6.3pt!important}
          .ri-att b{font-size:10pt!important}
          .ri-eval{font-size:6.6pt!important}
          .ri-eval th{font-size:6.8pt!important}
          .ri-eval th,.ri-eval td{padding:.85mm 1.3mm!important}
          .ri-track{height:2.8mm!important}
          .ri-score{font-size:7.5pt!important}
          .ri-note{min-height:7mm!important;padding:1.2mm 2mm!important;font-size:6.8pt!important}
          .ri-signrow{margin-top:1mm!important;padding:0 2mm!important;flex-shrink:0!important}
          .ri-prayer{font-size:6.5pt!important}
          .ri-sign{font-size:6.2pt!important}
          .ri-sign strong{font-size:6.6pt!important}
          .ri-signspace{height:5mm!important}
          .ri-footer{font-size:5.8pt!important}
          .ri-page.print{padding:0!important;background:#fff!important}
          .ri-page.print .ri-sheet{padding:4.5mm 5.5mm 3.5mm!important}
        }
      `}</style>

      <div className="ri-toolbar">
        <strong>Rapor Tahunan · Satu Halaman A4</strong>
        <div className="ri-actions">
          <button className={`ri-btn ${layout === 'digital' ? 'active' : ''}`} onClick={() => setLayout('digital')}>Digital Premium</button>
          <button className={`ri-btn ${layout === 'print' ? 'active' : ''}`} onClick={() => setLayout('print')}>Cetak A4</button>
          <button className="ri-btn" onClick={() => window.print()}>Cetak</button>
        </div>
      </div>

      <div className="ri-stage">
        <article className={`ri-page ${layout}`}>
          <div className="ri-sheet">
            <div className="ri-content">
              <div className="ri-topline">Laporan resmi hasil pendidikan dan pembinaan</div>
              <header className="ri-head">
                <img className="ri-logo" src={logoSrc} alt="Logo Madrasah Riyadhul Ilmi" />
                <div className="ri-brand">
                  <div className="ri-school">MADRASAH RIYADHUL ILMI<br />SURAKARTA</div>
                  <div className="ri-school-sub">ILMU · ADAB · AMAL</div>
                </div>
              </header>
              <div>
                <h2 className="ri-report-title">LAPORAN HASIL BELAJAR SANTRI</h2>
                <div className="ri-period">TAHUN AKADEMIK {academicYear || '—'}</div>
              </div>

              <section className="ri-identity">
                <div className="ri-id"><label>Nama Santri</label><span>{studentName || '—'}</span></div>
                <div className="ri-id"><label>Nomor Induk</label><span>{studentNumber || '—'}</span></div>
                <div className="ri-id"><label>Program</label><span>{programName || '—'}</span></div>
                <div className="ri-id"><label>Kelas</label><span>{className || '—'}</span></div>
                <div className="ri-id"><label>Tahun Akademik</label><span>{academicYear || '—'}</span></div>
              </section>

              <section className="ri-panel">
                <h3 className="ri-panel-title"><span className="ri-icon">✦</span> A. HASIL BELAJAR</h3>
                <table className="ri-subjects">
                  <thead><tr><th>No.</th><th>Mata Pelajaran</th><th>Nilai Akhir</th><th>Predikat</th></tr></thead>
                  <tbody>
                    {Array.from({length:5},(_,index)=>{
                      const result = visibleResults[index]
                      return <tr key={index}>
                        <td>{index+1}</td>
                        <td>{result?.subject_name || visibleSubjects[index] || <span className="ri-empty"> </span>}</td>
                        <td>{result?.score == null ? <span className="ri-empty">—</span> : Number(result.score).toFixed(2)}</td>
                        <td>{result?.predicate || <span className="ri-empty">—</span>}</td>
                      </tr>
                    })}
                  </tbody>
                </table>
              </section>

              {showSupplementarySections && (
                <>
                  <section className="ri-panel">
                    <h3 className="ri-panel-title"><span className="ri-icon">▦</span> B. KEHADIRAN</h3>
                    <div className="ri-attendance">
                      <div className="ri-att"><span>Hadir</span><b>{attendance ? attendance.present : '—'}</b></div>
                      <div className="ri-att"><span>Izin</span><b>{attendance ? attendance.permission : '—'}</b></div>
                      <div className="ri-att"><span>Sakit</span><b>{attendance ? attendance.sick : '—'}</b></div>
                      <div className="ri-att"><span>Alpa</span><b>{attendance ? attendance.alpha ?? 0 : '—'}</b></div>
                    </div>
                  </section>

                  <section className="ri-panel">
                    <h3 className="ri-panel-title"><span className="ri-icon">۞</span> C. EVALUASI AL-QUR’AN</h3>
                    <table className="ri-eval">
                      <tbody>
                        <tr><th>Tahfizh</th><td className="detail">{quran?.tahfizh || 'Capaian hafalan: —'}</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill" style={{ width: `${quranBarWidth(quran?.tahfizh, 30)}%` }}/></div><span className={quran?.tahfizh ? 'ri-score' : 'ri-score empty'}>{quran?.tahfizh || '—'}</span></div></td></tr>
                        <tr><th>Jilid</th><td className="detail">{quran?.jilid || 'Jilid terakhir: —'}</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill" style={{ width: `${quranBarWidth(quran?.jilid, 6)}%` }}/></div><span className={quran?.jilid ? 'ri-score' : 'ri-score empty'}>{quran?.jilid || '—'}</span></div></td></tr>
                        <tr><th>Tahsin</th><td className="detail">{quran?.tahsin || 'Kualitas bacaan: —'}</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill" style={{ width: `${quranBarWidth(quran?.tahsin)}%` }}/></div><span className={quran?.tahsin ? 'ri-score' : 'ri-score empty'}>{quran?.tahsin || '—'}</span></div></td></tr>
                        <tr><th>Makharijul Huruf</th><td className="detail">{quran?.makharijul_huruf || 'Penilaian makhraj'}</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill" style={{ width: `${quranBarWidth(quran?.makharijul_huruf)}%` }}/></div><span className={quran?.makharijul_huruf ? 'ri-score' : 'ri-score empty'}>{quran?.makharijul_huruf || '—'}</span></div></td></tr>
                        <tr><th>Tajwid</th><td className="detail">{quran?.tajwid || 'Penerapan hukum tajwid'}</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill" style={{ width: `${quranBarWidth(quran?.tajwid)}%` }}/></div><span className={quran?.tajwid ? 'ri-score' : 'ri-score empty'}>{quran?.tajwid || '—'}</span></div></td></tr>
                      </tbody>
                    </table>
                    <div style={{fontSize:'5.8pt',color:'#7c897f',marginTop:'1mm'}}>Diagram batang dan angka akan mengikuti hasil evaluasi yang diinput; bagian yang belum dinilai tetap kosong.</div>
                  </section>

                  <section className="ri-panel">
                    <h3 className="ri-panel-title"><span className="ri-icon">✎</span> D. CATATAN GURU</h3>
                    <div className="ri-note">{displayTeacherNote || 'Belum ada catatan guru.'}</div>
                  </section>
                </>
              )}

              <div className="ri-signrow">
                <div className="ri-prayer">“Semoga Allah memberikan keberkahan ilmu, memperindah adab, dan memudahkan setiap langkah dalam menuntut ilmu.”</div>
                <div className="ri-sign">
                  <div>Surakarta, ................................</div>
                  <div>Pengasuh Madrasah</div>
                  <div className="ri-signspace"/>
                  <strong><u>Ustadz Muhammad bin Husein Alhabsyi</u></strong>
                </div>
              </div>
              <div className="ri-footer">MADRASAH RIYADHUL ILMI SURAKARTA · LAPORAN HASIL BELAJAR SANTRI</div>
            </div>
          </div>
        </article>
      </div>
    </section>
  )
}
