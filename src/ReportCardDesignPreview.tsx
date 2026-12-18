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
  'Al-Qur’an dan Tafsir', 'Hadis', 'Akidah', 'Akhlak', 'Fikih',
  'Sejarah Kebudayaan Islam', 'Bahasa Arab', 'Nahwu', 'Sharaf',
]

const quranEvaluations = [
  'Hafalan', 'Jilid terakhir', 'Makharijul huruf',
  'Tajwid', 'Kelancaran', 'Catatan evaluasi',
]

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
    <section className="rcp-shell">
      <style>{`
        .rcp-shell{--forest:#123f31;--green:#1d5b43;--gold:#b59655;--ink:#263b32;--muted:#718078;font-family:Arial,Helvetica,sans-serif;color:var(--ink)}
        .rcp-toolbar{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 14px}
        .rcp-actions{display:flex;gap:8px;flex-wrap:wrap}
        .rcp-btn{border:1px solid #d6e0d9;background:#fff;color:#24543f;border-radius:10px;padding:10px 14px;font-weight:700;cursor:pointer}
        .rcp-btn.active{background:#164c38;color:#fff;border-color:#164c38}
        .rcp-stage{max-width:850px;margin:0 auto;padding:10px;background:#edf1ec;border-radius:18px}
        .rcp-paper{position:relative;isolation:isolate;box-sizing:border-box;width:100%;max-width:794px;min-height:1123px;margin:0 auto;padding:17px;background:#123f31;box-shadow:0 16px 44px rgba(24,48,35,.17);overflow:hidden}
        .rcp-paper:before{content:"";position:absolute;z-index:-1;inset:7px;border:1px solid rgba(220,190,122,.78);pointer-events:none}
        .rcp-paper:after{content:"";position:absolute;z-index:-1;inset:13px;border:1px solid rgba(220,190,122,.34);pointer-events:none}
        .rcp-paper.digital{background-color:#123f31;background-image:radial-gradient(circle at 12px 12px,rgba(219,190,128,.17) 1px,transparent 1.6px),radial-gradient(circle at 24px 24px,rgba(219,190,128,.12) 1px,transparent 1.6px);background-size:36px 36px}
        .rcp-paper.print{background:#fff;padding:0;box-shadow:0 8px 28px rgba(24,48,35,.10)}
        .rcp-paper.print:before,.rcp-paper.print:after{display:none}
        .rcp-inner{position:relative;min-height:1089px;box-sizing:border-box;padding:35px 39px 30px;background:#fbfaf4;border:1px solid rgba(201,174,118,.75);overflow:hidden}
        .rcp-inner:before{content:"";position:absolute;inset:10px;border:1px solid rgba(181,150,85,.30);pointer-events:none}
        .rcp-inner:after{content:"";position:absolute;z-index:0;right:-95px;top:290px;width:310px;height:310px;border:1px solid rgba(29,91,67,.055);transform:rotate(45deg);box-shadow:0 0 0 18px rgba(29,91,67,.018),0 0 0 38px rgba(29,91,67,.014),0 0 0 58px rgba(29,91,67,.010);pointer-events:none}
        .rcp-corner{position:absolute;width:42px;height:42px;border-color:#b59655;border-style:solid;opacity:.9;z-index:1}
        .rcp-corner.tl{top:17px;left:17px;border-width:2px 0 0 2px}
        .rcp-corner.tr{top:17px;right:17px;border-width:2px 2px 0 0}
        .rcp-corner.bl{bottom:17px;left:17px;border-width:0 0 2px 2px}
        .rcp-corner.br{bottom:17px;right:17px;border-width:0 2px 2px 0}
        .rcp-content{position:relative;z-index:1}
        .rcp-kicker{text-align:center;color:#987b43;font-size:9px;letter-spacing:3px;font-weight:700;text-transform:uppercase;margin:0 0 17px}
        .rcp-head{display:flex;align-items:center;justify-content:center;gap:22px;text-align:left;padding:5px 8px 20px;border-bottom:2px solid #1d5b43;position:relative}
        .rcp-head:after{content:"";position:absolute;bottom:-5px;left:25%;right:25%;height:1px;background:#b59655}
        .rcp-logo{width:92px;height:92px;object-fit:contain;flex:none}
        .rcp-school{font-family:Georgia,'Times New Roman',serif;color:#174b37;font-size:clamp(19px,3vw,27px);font-weight:700;letter-spacing:.5px;line-height:1.18;text-align:center}
        .rcp-school-sub{font-size:10px;letter-spacing:2.5px;color:#967844;margin-top:8px;text-align:center}
        .rcp-title-wrap{text-align:center;margin:25px 0 21px}
        .rcp-title{font-family:Georgia,'Times New Roman',serif;color:#174b37;font-size:23px;letter-spacing:1.15px;margin:0;font-weight:700}
        .rcp-title-rule{display:flex;align-items:center;justify-content:center;gap:9px;margin:10px auto 0;color:#b59655;font-size:10px;letter-spacing:4px}
        .rcp-title-rule:before,.rcp-title-rule:after{content:"";width:54px;height:1px;background:#b59655}
        .rcp-meta{display:grid;grid-template-columns:1fr 1fr;gap:7px 26px;margin:0 0 19px;padding:13px 15px;border:1px solid #d8d5c8;background:rgba(255,255,255,.58);font-size:11px}
        .rcp-meta div{display:flex;gap:8px;align-items:baseline;border-bottom:1px dotted #c9c9bb;padding:5px 0}
        .rcp-meta b{min-width:103px;color:#315c47;font-size:10px}
        .rcp-meta span{color:#394a40}
        .rcp-section{display:flex;align-items:center;gap:9px;font-family:Georgia,'Times New Roman',serif;font-weight:700;color:#1b563e;margin:17px 0 7px;font-size:12px;letter-spacing:.35px}
        .rcp-section:after{content:"";height:1px;flex:1;background:linear-gradient(90deg,#c5ad79,transparent)}
        .rcp-table{width:100%;border-collapse:collapse;font-size:10px;background:rgba(255,255,255,.68)}
        .rcp-table th,.rcp-table td{border:1px solid #c9d0c8;padding:6px 8px;text-align:left}
        .rcp-table th{background:#e9eee7;color:#234e39;font-weight:700}
        .rcp-table td.num{text-align:center;width:68px}
        .rcp-table .rcp-empty{color:#a2aaa3;font-style:italic}
        .rcp-att{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
        .rcp-att div{border:1px solid #cbd2ca;background:rgba(255,255,255,.65);padding:8px 10px;font-size:10px;color:#42564a}
        .rcp-note{min-height:43px;border:1px solid #cbd2ca;background:rgba(255,255,255,.65);padding:9px 10px;font-size:10px;color:#89948c}
        .rcp-sign{display:flex;justify-content:flex-end;margin-top:19px;text-align:center;font-size:10px;color:#46564b}
        .rcp-signbox{width:230px;min-height:90px}.rcp-signspace{height:37px}
        .rcp-sign strong{color:#263f32;font-family:Georgia,'Times New Roman',serif;font-size:11px}
        .rcp-footer{margin-top:12px;padding-top:8px;border-top:1px solid #d6c79f;text-align:center;font-size:8px;letter-spacing:2px;color:#967d4b}
        .rcp-paper.print .rcp-inner{min-height:1123px;padding:28px 34px;background:#fff;border:0}
        .rcp-paper.print .rcp-inner:before,.rcp-paper.print .rcp-inner:after,.rcp-paper.print .rcp-corner{display:none}
        .rcp-paper.print .rcp-head{border-bottom:1px solid #315c47}
        .rcp-paper.print .rcp-meta,.rcp-paper.print .rcp-att div,.rcp-paper.print .rcp-note{background:#fff}
        .rcp-paper.print .rcp-table th{background:#f0f2ef}
        @media(max-width:600px){.rcp-stage{padding:0;background:transparent}.rcp-paper{padding:10px;min-height:0}.rcp-inner{min-height:0;padding:27px 20px 23px}.rcp-head{gap:12px;padding-bottom:14px}.rcp-logo{width:68px;height:68px}.rcp-school{font-size:17px}.rcp-school-sub{font-size:8px;letter-spacing:1.4px}.rcp-title{font-size:17px}.rcp-title-wrap{margin:19px 0 15px}.rcp-meta{gap:5px 12px;padding:9px}.rcp-meta div{gap:5px}.rcp-meta b{min-width:82px;font-size:9px}.rcp-table{font-size:9px}.rcp-table th,.rcp-table td{padding:5px 4px}.rcp-att{grid-template-columns:1fr}.rcp-sign{margin-top:15px}.rcp-corner{width:28px;height:28px}}
        @media print{
          @page{size:A4 portrait;margin:0}
          html,body{margin:0!important;padding:0!important;background:#fff!important}
          body *{visibility:hidden}
          .rcp-shell,.rcp-shell *{visibility:visible}
          .rcp-toolbar,.rcp-stage{margin:0!important;padding:0!important;background:transparent!important;box-shadow:none!important}
          .rcp-toolbar{display:none!important}
          .rcp-stage{max-width:none!important;width:210mm!important}
          .rcp-paper{width:210mm!important;max-width:none!important;min-height:297mm!important;height:297mm!important;margin:0!important;padding:4mm!important;box-shadow:none!important;border-radius:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
          .rcp-paper.digital{background-color:#123f31!important;background-image:radial-gradient(circle at 12px 12px,rgba(219,190,128,.17) 1px,transparent 1.6px),radial-gradient(circle at 24px 24px,rgba(219,190,128,.12) 1px,transparent 1.6px)!important}
          .rcp-inner{height:289mm!important;min-height:0!important;padding:9mm 10mm 7mm!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
          .rcp-paper.print{padding:0!important;background:#fff!important}
          .rcp-paper.print .rcp-inner{height:297mm!important;padding:9mm 10mm!important}
        }
      `}</style>

      <div className="rcp-toolbar">
        <strong>Pratinjau rapor tahunan · A4 Portrait</strong>
        <div className="rcp-actions">
          <button className={`rcp-btn ${layout === 'digital' ? 'active' : ''}`} onClick={() => setLayout('digital')}>Digital Premium</button>
          <button className={`rcp-btn ${layout === 'print' ? 'active' : ''}`} onClick={() => setLayout('print')}>Cetak Hemat Tinta</button>
          <button className="rcp-btn" onClick={() => window.print()}>Cetak</button>
        </div>
      </div>

      <div className="rcp-stage">
        <article className={`rcp-paper ${layout}`}>
          <div className="rcp-inner">
            <span className="rcp-corner tl" />
            <span className="rcp-corner tr" />
            <span className="rcp-corner bl" />
            <span className="rcp-corner br" />
            <div className="rcp-content">
              <div className="rcp-kicker">Dokumen resmi · Tahun akademik</div>
              <header className="rcp-head">
                <img className="rcp-logo" src={logoSrc} alt="Logo Madrasah Riyadhul Ilmi" />
                <div>
                  <div className="rcp-school">MADRASAH RIYADHUL ILMI<br />SURAKARTA</div>
                  <div className="rcp-school-sub">PENDIDIKAN ISLAM · ADAB · ILMU</div>
                </div>
              </header>

              <div className="rcp-title-wrap">
                <h2 className="rcp-title">LAPORAN HASIL BELAJAR SANTRI</h2>
                <div className="rcp-title-rule">✧</div>
              </div>

              <div className="rcp-meta">
                <div><b>Nama Santri</b><span>{studentName || '—'}</span></div>
                <div><b>Nomor Induk</b><span>{studentNumber || '—'}</span></div>
                <div><b>Program</b><span>{programName || '—'}</span></div>
                <div><b>Kelas</b><span>{className || '—'}</span></div>
                <div><b>Tahun Akademik</b><span>{academicYear || '—'}</span></div>
              </div>

              <div className="rcp-section">A. HASIL BELAJAR</div>
              <table className="rcp-table">
                <thead><tr><th style={{width:34}}>No.</th><th>Mata Pelajaran</th><th style={{width:72,textAlign:'center'}}>Nilai Akhir</th><th style={{width:95,textAlign:'center'}}>Predikat</th></tr></thead>
                <tbody>{subjects.map((subject,index)=><tr key={`${subject}-${index}`}><td className="num">{index+1}</td><td>{subject}</td><td className="num rcp-empty">—</td><td className="num rcp-empty">—</td></tr>)}</tbody>
              </table>

              <div className="rcp-section">B. KEHADIRAN</div>
              <div className="rcp-att"><div>Hadir: <span className="rcp-empty">—</span></div><div>Izin: <span className="rcp-empty">—</span></div><div>Sakit: <span className="rcp-empty">—</span></div></div>

              <div className="rcp-section">C. CATATAN GURU</div>
              <div className="rcp-note">Catatan perkembangan dan pembelajaran santri akan ditampilkan di sini.</div>

              <div className="rcp-section">D. EVALUASI AL-QUR’AN <span style={{fontFamily:'Arial',fontSize:9,fontWeight:400}}>(jika mengikuti program)</span></div>
              <table className="rcp-table"><tbody>{quranEvaluations.map(label=><tr key={label}><th style={{width:150}}>{label}</th><td className="rcp-empty">—</td></tr>)}</tbody></table>

              <div className="rcp-sign">
                <div className="rcp-signbox">
                  <div>Surakarta, ................................</div>
                  <div>Pengasuh Madrasah</div>
                  <div className="rcp-signspace" />
                  <strong><u>Ustadz Muhammad bin Husein Alhabsyi</u></strong>
                </div>
              </div>
              <div className="rcp-footer">MADRASAH RIYADHUL ILMI SURAKARTA</div>
            </div>
          </div>
        </article>
      </div>
    </section>
  )
}
