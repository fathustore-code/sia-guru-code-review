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

const defaultSubjects = [
  'Al-Qur’an dan Tafsir',
  'Hadis',
  'Akidah',
  'Akhlak',
  'Fikih',
  'Sejarah Kebudayaan Islam',
  'Bahasa Arab',
  'Nahwu',
  'Sharaf',
]

const assessmentComponents = ['Tugas', 'UKD 1', 'UKD 2', 'UAS 1', 'UAS 2']

export default function ReportCardDesignPreview({
  studentName = '',
  studentNumber = '',
  programName = '',
  className = '',
  academicYear = '',
  subjects = defaultSubjects,
  logoSrc = '/logo-madrasah.png',
}: Props) {
  const [layout, setLayout] = useState<'digital' | 'print'>('digital')

  return (
    <section className="ri-report">
      <style>{`
        .ri-report{--green:#07583e;--deep:#063d2e;--gold:#c49b43;--cream:#fffaf0;--ink:#26372e;--muted:#718078;font-family:Arial,Helvetica,sans-serif;color:var(--ink)}
        .ri-toolbar{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap;margin:0 0 12px}
        .ri-toolbar strong{font-size:14px;color:#244638}
        .ri-actions{display:flex;gap:7px;flex-wrap:wrap}
        .ri-btn{border:1px solid #d5e1d9;background:#fff;color:#17543d;border-radius:9px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer}
        .ri-btn.active{background:#07583e;color:#fff;border-color:#07583e}
        .ri-stage{max-width:790px;margin:0 auto;padding:8px;background:#e9eee9;border-radius:14px}
        .ri-page{position:relative;box-sizing:border-box;width:100%;aspect-ratio:210/297;min-height:0;padding:4.5mm;background:#073f30;overflow:hidden;box-shadow:0 12px 34px rgba(13,48,33,.18);-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .ri-page:before{content:"";position:absolute;inset:2mm;border:1px solid rgba(224,190,112,.9);pointer-events:none}
        .ri-page:after{content:"";position:absolute;inset:3.5mm;border:1px solid rgba(224,190,112,.35);pointer-events:none}
        .ri-page.digital{background-color:#06432f;background-image:radial-gradient(circle at 8px 8px,rgba(226,198,139,.12) 1px,transparent 1.5px),radial-gradient(circle at 24px 24px,rgba(226,198,139,.08) 1px,transparent 1.5px);background-size:32px 32px}
        .ri-sheet{position:relative;z-index:1;box-sizing:border-box;width:100%;height:100%;padding:5mm 6mm 4mm;background:linear-gradient(145deg,#fffdf6,#f8f3e5);border:1px solid rgba(211,179,112,.9);overflow:hidden;display:flex;flex-direction:column;gap:2.1mm}
        .ri-sheet:before{content:"";position:absolute;inset:2mm;border:1px solid rgba(190,157,91,.35);pointer-events:none}
        .ri-sheet:after{content:"";position:absolute;right:-25mm;top:65mm;width:75mm;height:75mm;border:1px solid rgba(7,88,62,.06);transform:rotate(45deg);box-shadow:0 0 0 5mm rgba(7,88,62,.018),0 0 0 10mm rgba(7,88,62,.014);pointer-events:none}
        .ri-content{position:relative;z-index:1;display:flex;flex-direction:column;gap:2mm;height:100%;min-height:0}
        .ri-topline{text-align:center;font-family:Georgia,serif;font-size:7pt;letter-spacing:2.1px;color:#9a793b;text-transform:uppercase}
        .ri-head{display:flex;align-items:center;justify-content:center;gap:4mm;padding:0 2mm 3mm;border-bottom:1.3px solid #1b684b;position:relative}
        .ri-head:after{content:"";position:absolute;bottom:-1.6px;left:31%;right:31%;height:2px;background:#c49b43}
        .ri-logo{width:19mm;height:19mm;object-fit:contain;flex:none}
        .ri-brand{text-align:center}
        .ri-school{font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:17pt;line-height:1.06;letter-spacing:.2px;color:#104d37}
        .ri-school-sub{margin-top:1.4mm;font-size:6.5pt;letter-spacing:1.8px;color:#98783f}
        .ri-report-title{text-align:center;margin:1mm 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:14pt;letter-spacing:.45px;color:#174b36}
        .ri-period{display:table;margin:1mm auto 0;padding:1.2mm 7mm;border-radius:20px;background:linear-gradient(90deg,#b88b2d,#e2c36c,#b88b2d);color:#3b2b0b;font-family:Georgia,serif;font-weight:700;font-size:8pt;letter-spacing:.3px}
        .ri-identity{display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:1.5mm;padding:2mm 2.5mm;border:1px solid #dfd1ac;border-radius:2.5mm;background:rgba(255,255,255,.7)}
        .ri-id{min-width:0}
        .ri-id label{display:block;color:#7e704e;font-size:6pt;text-transform:uppercase;letter-spacing:.7px;margin-bottom:.7mm}
        .ri-id span{display:block;font-family:Georgia,serif;font-size:8.5pt;font-weight:700;color:#264a38;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .ri-main{display:grid;grid-template-columns:1.13fr .87fr;gap:2.2mm;min-height:0}
        .ri-panel{border:1px solid #d9d0b7;border-radius:3mm;background:rgba(255,255,255,.65);padding:2mm 2.2mm;min-width:0}
        .ri-panel-title{display:flex;align-items:center;gap:1.5mm;margin:0 0 1.5mm;color:#fff;background:linear-gradient(90deg,#07583e,#168052);border-radius:20px;padding:1.2mm 2.2mm;font-family:Georgia,serif;font-weight:700;font-size:8pt;letter-spacing:.1px}
        .ri-panel-title .ri-icon{width:5mm;height:5mm;border:1px solid rgba(255,255,255,.7);border-radius:50%;display:grid;place-items:center;font-size:8pt;flex:none}
        .ri-subjects{width:100%;border-collapse:collapse;font-size:6.8pt}
        .ri-subjects th{background:#e8eee6;color:#23513b;font-size:6.4pt;text-align:left;padding:1.25mm 1.4mm;border:1px solid #cbd4c9}
        .ri-subjects td{padding:1.15mm 1.4mm;border:1px solid #d5d9cf;line-height:1.1}
        .ri-subjects td:first-child{width:5mm;text-align:center;color:#758178}
        .ri-subjects td:nth-child(2){font-weight:600}
        .ri-subjects td:nth-child(3),.ri-subjects td:nth-child(4){text-align:center;width:13mm;color:#89958d}
        .ri-empty{font-style:italic;color:#9aa49d}
        .ri-chart-caption{font-size:6.4pt;color:#68786e;line-height:1.35;margin:0 0 1mm}
        .ri-chart{width:100%;height:43mm;display:block}
        .ri-chart-label{font:7px Arial,sans-serif;fill:#65756a}
        .ri-chart-small{font:6px Arial,sans-serif;fill:#8a968d}
        .ri-chart-legend{display:flex;justify-content:center;gap:3mm;flex-wrap:wrap;font-size:6.2pt;color:#627268;margin-top:1mm}
        .ri-key{display:inline-flex;align-items:center;gap:1mm}
        .ri-dot{width:2mm;height:2mm;border-radius:50%;background:#c49b43}
        .ri-lower{display:grid;grid-template-columns:.78fr 1.22fr;gap:2.2mm}
        .ri-att-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1mm}
        .ri-att{background:#f5f4e9;border:1px solid #ded8c4;border-radius:1.5mm;text-align:center;padding:2mm .5mm}
        .ri-att b{display:block;font-family:Georgia,serif;color:#17533c;font-size:12pt;line-height:1.1}
        .ri-att span{font-size:6pt;color:#738077}
        .ri-note{font-size:6.8pt;line-height:1.35;color:#536259;min-height:11mm}
        .ri-quran{display:grid;grid-template-columns:1fr 1fr;gap:2mm}
        .ri-quran-box{border:1px solid #ddd4bc;border-radius:2mm;background:rgba(255,255,255,.55);padding:1.5mm 2mm;font-size:6.5pt;line-height:1.3;color:#5e6d62}
        .ri-quran-box b{display:block;color:#1b593f;font-family:Georgia,serif;font-size:7pt;margin-bottom:.7mm}
        .ri-signrow{display:flex;justify-content:space-between;align-items:flex-end;gap:3mm;margin-top:auto;padding:1.5mm 2mm 0}
        .ri-prayer{max-width:62%;font-family:Georgia,serif;font-style:italic;font-size:7pt;line-height:1.35;color:#68745e}
        .ri-sign{text-align:center;width:36%;font-size:6.5pt;color:#59685e}
        .ri-signspace{height:9mm}
        .ri-sign strong{font-family:Georgia,serif;font-size:7pt;color:#294936}
        .ri-footer{border-top:1px solid #c9b47f;padding-top:1.3mm;text-align:center;font-family:Georgia,serif;font-size:6pt;letter-spacing:1.4px;color:#947b49}
        .ri-page.print{background:#fff;padding:0;box-shadow:none}
        .ri-page.print:before,.ri-page.print:after{display:none}
        .ri-page.print .ri-sheet{background:#fff;border:0;padding:5mm 6mm 4mm}
        .ri-page.print .ri-sheet:before,.ri-page.print .ri-sheet:after{display:none}
        .ri-page.print .ri-panel-title{background:#e9eee9;color:#164d37;border:1px solid #b8c8bb}
        .ri-page.print .ri-panel-title .ri-icon{border-color:#8aa391}
        .ri-page.print .ri-period{background:#f1f1ed;border:1px solid #c7c7bb;color:#333}
        .ri-page.print .ri-identity,.ri-page.print .ri-panel,.ri-page.print .ri-att{background:#fff}
        @media(max-width:600px){.ri-stage{padding:0;background:transparent}.ri-page{min-width:0}.ri-sheet{padding:4mm 4mm 3mm}.ri-school{font-size:clamp(12px,4vw,17pt)}.ri-logo{width:15mm;height:15mm}.ri-report-title{font-size:11pt}.ri-subjects{font-size:6pt}.ri-subjects th{font-size:5.7pt}.ri-chart{height:40mm}}
        @media print{
          @page{size:A4 portrait;margin:0}
          html,body{margin:0!important;padding:0!important;background:#fff!important}
          body *{visibility:hidden}
          .ri-report,.ri-report *{visibility:visible}
          .ri-toolbar{display:none!important}
          .ri-stage{width:210mm!important;height:297mm!important;max-width:none!important;margin:0!important;padding:0!important;background:transparent!important;border-radius:0!important}
          .ri-page{width:210mm!important;height:297mm!important;min-height:297mm!important;aspect-ratio:auto!important;margin:0!important;padding:4.5mm!important;box-shadow:none!important;overflow:hidden!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
          .ri-page.digital{background-color:#073f30!important;background-image:radial-gradient(circle at 8px 8px,rgba(226,198,139,.12) 1px,transparent 1.5px),radial-gradient(circle at 24px 24px,rgba(226,198,139,.08) 1px,transparent 1.5px)!important}
          .ri-sheet{width:100%!important;height:100%!important;padding:5mm 6mm 4mm!important;break-inside:avoid!important}
          .ri-page.print{padding:0!important;background:#fff!important}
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
                <div className="ri-id"><label>Tahun Ajaran</label><span>{academicYear || '—'}</span></div>
              </section>

              <section className="ri-main">
                <div className="ri-panel">
                  <h3 className="ri-panel-title"><span className="ri-icon">✦</span> Capaian Hasil Belajar</h3>
                  <table className="ri-subjects">
                    <thead><tr><th>No.</th><th>Mata Pelajaran</th><th>Nilai</th><th>Predikat</th></tr></thead>
                    <tbody>{subjects.map((subject,index)=><tr key={`${subject}-${index}`}><td>{index+1}</td><td>{subject}</td><td className="ri-empty">—</td><td className="ri-empty">—</td></tr>)}</tbody>
                  </table>
                  <div style={{fontSize:'6pt',color:'#78867b',marginTop:'1.2mm'}}>Nilai akhir merupakan hasil pengolahan komponen penilaian aktif selama tahun akademik.</div>
                </div>

                <div className="ri-panel">
                  <h3 className="ri-panel-title"><span className="ri-icon">⌁</span> Profil Capaian Penilaian</h3>
                  <p className="ri-chart-caption">Grafik rerata komponen penilaian seluruh mata pelajaran. Titik dan garis akan terisi dari nilai yang telah disimpan.</p>
                  <svg className="ri-chart" viewBox="0 0 230 150" role="img" aria-label="Grafik komponen penilaian Tugas, UKD 1, UKD 2, UAS 1, UAS 2">
                    {[20,45,70,95,120].map((y,i)=><g key={y}><line x1="27" y1={y} x2="220" y2={y} stroke="#dfe5dc" strokeWidth="1"/><text x="21" y={y+2.5} textAnchor="end" className="ri-chart-small">{[100,75,50,25,0][i]}</text></g>)}
                    <line x1="27" y1="15" x2="27" y2="120" stroke="#9ca99e" strokeWidth="1"/>
                    <line x1="27" y1="120" x2="220" y2="120" stroke="#9ca99e" strokeWidth="1"/>
                    <path d="M 43 69 L 85 69 L 127 69 L 169 69 L 211 69" fill="none" stroke="#b7bfb6" strokeWidth="2" strokeDasharray="4 4"/>
                    {[43,85,127,169,211].map((x)=><circle key={x} cx={x} cy="69" r="3.5" fill="#fffdf6" stroke="#b7bfb6" strokeWidth="1.5"/>)}
                    {assessmentComponents.map((label,i)=><text key={label} x={43+i*42} y="133" textAnchor="middle" className="ri-chart-label">{label}</text>)}
                    <text x="27" y="9" className="ri-chart-small">Skala 0–100</text>
                  </svg>
                  <div className="ri-chart-legend"><span className="ri-key"><i className="ri-dot"/> Komponen penilaian</span></div>
                  <div style={{marginTop:'2mm',padding:'2mm',borderRadius:'2mm',background:'#f2f3e9',fontSize:'6.4pt',color:'#647268',lineHeight:1.35}}>Komponen: Tugas · UKD 1 · UKD 2 · UAS 1 · UAS 2</div>
                </div>
              </section>

              <section className="ri-lower">
                <div className="ri-panel">
                  <h3 className="ri-panel-title"><span className="ri-icon">▦</span> Kehadiran</h3>
                  <div className="ri-att-grid">
                    <div className="ri-att"><b>—</b><span>Hadir</span></div>
                    <div className="ri-att"><b>—</b><span>Izin</span></div>
                    <div className="ri-att"><b>—</b><span>Sakit</span></div>
                  </div>
                </div>
                <div className="ri-panel">
                  <h3 className="ri-panel-title"><span className="ri-icon">✎</span> Catatan Guru</h3>
                  <div className="ri-note">Catatan perkembangan, sikap belajar, dan hal yang perlu ditingkatkan akan ditampilkan di bagian ini.</div>
                </div>
              </section>

              <section className="ri-panel">
                <h3 className="ri-panel-title"><span className="ri-icon">۞</span> Evaluasi Al-Qur’an <span style={{fontFamily:'Arial',fontWeight:400,fontSize:'6pt'}}>(jika mengikuti program)</span></h3>
                <div className="ri-quran">
                  <div className="ri-quran-box"><b>Tahfizh</b>Hafalan · Jilid terakhir · Kelancaran</div>
                  <div className="ri-quran-box"><b>Tahsin</b>Makharijul huruf · Sifat huruf · Tajwid · Catatan evaluasi</div>
                </div>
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
