import { useState } from 'react'

type Props = {
  studentName?: string
  studentNumber?: string
  programName?: string
  className?: string
  academicYear?: string
  subjects?: string[]
  logoSrc?: string
}

const previewSubjects = ['', '', '', '', '']

export default function ReportCardDesignPreview({
  studentName = '',
  studentNumber = '',
  programName = '',
  className = '',
  academicYear = '',
  subjects = previewSubjects,
  logoSrc = '/logo-madrasah.png',
}: Props) {
  const [layout, setLayout] = useState<'digital' | 'print'>('digital')
  const visibleSubjects = subjects.slice(0, 5)

  return (
    <section className="ri-report">
      <style>{`
        .ri-report{--green:#07583e;--deep:#063d2e;--gold:#c49b43;--cream:#fffaf0;--ink:#26372e;font-family:Arial,Helvetica,sans-serif;color:var(--ink)}
        .ri-toolbar{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap;margin:0 0 12px}
        .ri-toolbar strong{font-size:14px;color:#244638}
        .ri-actions{display:flex;gap:7px;flex-wrap:wrap}
        .ri-btn{border:1px solid #d5e1d9;background:#fff;color:#17543d;border-radius:9px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer}
        .ri-btn.active{background:#07583e;color:#fff;border-color:#07583e}
        .ri-stage{width:100%;max-width:790px;margin:0 auto;padding:8px;background:#e9eee9;border-radius:14px;overflow:visible}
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
        .ri-attendance{display:grid;grid-template-columns:repeat(3,1fr);gap:1.5mm}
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
        .ri-fill{height:100%;width:0;border-radius:20px;background:linear-gradient(90deg,#0a6548,#31a071)}
        .ri-score{min-width:8mm;text-align:right;font-weight:700;color:#1b563e;font-family:Georgia,serif;font-size:8pt}
        .ri-score.empty{color:#9aa49d;font-weight:400}
        .ri-note{width:100%;min-height:14mm;box-sizing:border-box;border:1px solid #d8d2c0;border-radius:1.5mm;background:rgba(255,255,255,.72);padding:2mm 2.5mm;color:#879188;font-size:7pt;line-height:1.4}
        .ri-signrow{display:flex;justify-content:space-between;align-items:flex-end;gap:3mm;margin-top:1.5mm;padding:1mm 2mm 0;flex-shrink:0}
        .ri-prayer{max-width:58%;font-family:Georgia,serif;font-style:italic;font-size:6.8pt;line-height:1.35;color:#68745e}
        .ri-sign{text-align:center;width:39%;font-size:6.3pt;color:#59685e}
        .ri-signspace{height:5mm}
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
        @media(max-width:600px){.ri-report{width:100%;max-width:100%;overflow:visible}.ri-toolbar{align-items:flex-start}.ri-stage{width:100%;max-width:100%;box-sizing:border-box;padding:0;background:transparent;overflow:visible}.ri-page{height:auto;min-height:0;aspect-ratio:auto;overflow:visible;padding:2mm;box-shadow:0 5px 18px rgba(13,48,33,.14)}.ri-sheet{height:auto;min-height:0;overflow:visible;padding:4mm 4mm 3mm}.ri-content{height:auto;min-height:0;gap:2mm}.ri-school{font-size:clamp(12px,4vw,18pt)}.ri-logo{width:17mm;height:17mm;left:1mm}.ri-report-title{font-size:11pt}.ri-subjects{font-size:6.5pt}.ri-subjects th{font-size:6pt}.ri-eval{font-size:6.2pt}.ri-signrow{margin-top:2mm}.ri-signspace{height:5mm}}
        @media print{
          @page{size:A4 portrait;margin:5mm}
          html,body{width:auto!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important;overflow:visible!important;background:#fff!important}
          body{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
          body *{visibility:hidden!important}
          .ri-report,.ri-report *{visibility:visible!important}
          .ri-report{position:static!important;display:block!important;width:200mm!important;height:287mm!important;max-width:none!important;margin:0!important;padding:0!important;overflow:visible!important;background:#fff!important}
          .ri-toolbar{display:none!important}
          .ri-stage{display:block!important;position:static!important;width:200mm!important;height:287mm!important;max-width:none!important;margin:0!important;padding:0!important;overflow:visible!important;background:transparent!important;border:0!important;border-radius:0!important}
          .ri-page{display:block!important;position:relative!important;box-sizing:border-box!important;width:200mm!important;height:287mm!important;min-height:287mm!important;max-height:287mm!important;aspect-ratio:auto!important;margin:0!important;padding:3mm!important;overflow:hidden!important;box-shadow:none!important;break-after:avoid!important;page-break-after:avoid!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
          .ri-head{position:relative!important;display:flex!important;justify-content:center!important;align-items:center!important;min-height:21mm!important}.ri-logo{position:absolute!important;left:2mm!important;top:50%!important;transform:translateY(-50%)!important;width:19mm!important;height:19mm!important}.ri-brand{width:100%!important;max-width:100%!important;flex:none!important;margin:0 auto!important;padding:0 23mm!important;text-align:center!important}.ri-page.digital{background-color:#073f30!important;background-image:radial-gradient(circle at 8px 8px,rgba(226,198,139,.12) 1px,transparent 1.5px),radial-gradient(circle at 24px 24px,rgba(226,198,139,.08) 1px,transparent 1.5px)!important;background-size:32px 32px!important}
          .ri-sheet{box-sizing:border-box!important;width:100%!important;height:100%!important;min-height:0!important;max-height:100%!important;padding:3.5mm 4.5mm 2.5mm!important;overflow:hidden!important;break-inside:avoid!important;page-break-inside:avoid!important}
          .ri-content{height:100%!important;min-height:0!important;gap:1mm!important;overflow:hidden!important}
          .ri-topline{font-size:6.2pt!important}.ri-school{font-size:16pt!important}.ri-school-sub{font-size:5.8pt!important}.ri-report-title{font-size:11.5pt!important}.ri-period{font-size:6.7pt!important}
          .ri-id span{font-size:7.4pt!important}.ri-id label{font-size:5.3pt!important}
          .ri-panel{padding:1.2mm 1.6mm!important}.ri-panel-title{font-size:7.3pt!important;margin-bottom:1mm!important}
          .ri-subjects{font-size:6.8pt!important}.ri-subjects th{font-size:6.2pt!important;padding:.9mm 1.2mm!important}.ri-subjects td{height:5mm!important;padding:.7mm 1.2mm!important}
          .ri-att span{font-size:6.1pt!important}.ri-att b{font-size:9.5pt!important}
          .ri-eval{font-size:6.3pt!important}.ri-eval th{font-size:6.5pt!important}.ri-eval th,.ri-eval td{padding:.8mm 1.3mm!important}
          .ri-track{height:2.5mm!important}.ri-score{font-size:7.2pt!important}
          .ri-note{min-height:9mm!important;padding:1.3mm 1.8mm!important;font-size:6.5pt!important}
          .ri-signrow{margin-top:1mm!important;padding:.5mm 2mm 0!important}.ri-prayer{font-size:6.2pt!important}.ri-sign{font-size:6pt!important}.ri-sign strong{font-size:6.3pt!important}.ri-signspace{height:4mm!important}.ri-footer{font-size:5.5pt!important;padding-top:.8mm!important}
          .ri-page.print{padding:0!important;background:#fff!important}.ri-page.print .ri-sheet{padding:3.5mm 4.5mm 2.5mm!important}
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
                    {Array.from({length:5},(_,index)=>(
                      <tr key={index}>
                        <td>{index+1}</td>
                        <td>{visibleSubjects[index] || <span className="ri-empty"> </span>}</td>
                        <td className="ri-empty">—</td>
                        <td className="ri-empty">—</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="ri-panel">
                <h3 className="ri-panel-title"><span className="ri-icon">▦</span> B. KEHADIRAN</h3>
                <div className="ri-attendance">
                  <div className="ri-att"><span>Hadir</span><b>—</b></div>
                  <div className="ri-att"><span>Izin</span><b>—</b></div>
                  <div className="ri-att"><span>Sakit</span><b>—</b></div>
                </div>
              </section>

              <section className="ri-panel">
                <h3 className="ri-panel-title"><span className="ri-icon">۞</span> C. EVALUASI AL-QUR’AN</h3>
                <table className="ri-eval">
                  <tbody>
                    <tr><th>Tahfizh</th><td className="detail">Capaian hafalan: —</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill"/></div><span className="ri-score empty">—</span></div></td></tr>
                    <tr><th>Jilid</th><td className="detail">Jilid terakhir: —</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill"/></div><span className="ri-score empty">—</span></div></td></tr>
                    <tr><th>Tahsin</th><td className="detail">Kualitas bacaan: —</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill"/></div><span className="ri-score empty">—</span></div></td></tr>
                    <tr><th>Makharijul Huruf</th><td className="detail">Penilaian makhraj</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill"/></div><span className="ri-score empty">—</span></div></td></tr>
                    <tr><th>Tajwid</th><td className="detail">Penerapan hukum tajwid</td><td className="barcell"><div className="ri-barline"><div className="ri-track"><div className="ri-fill"/></div><span className="ri-score empty">—</span></div></td></tr>
                  </tbody>
                </table>
                <div style={{fontSize:'5.8pt',color:'#7c897f',marginTop:'1mm'}}>Diagram batang dan angka akan mengikuti hasil evaluasi yang diinput; bagian yang belum dinilai tetap kosong.</div>
              </section>

              <section className="ri-panel">
                <h3 className="ri-panel-title"><span className="ri-icon">✎</span> D. CATATAN GURU</h3>
                <div className="ri-note">Catatan perkembangan, sikap belajar, keunggulan, dan hal yang perlu ditingkatkan akan ditampilkan di sini.</div>
              </section>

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
