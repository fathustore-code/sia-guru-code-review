import React, { useState } from 'react'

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

export default function ReportCardDesignPreview({
  studentName = '', studentNumber = '', programName = '', className = '',
  academicYear = '', subjects = defaultSubjects, logoSrc = '/logo-madrasah.png',
}: Props) {
  const [layout, setLayout] = useState<'digital' | 'print'>('digital')
  return (
    <section className="rcp-shell">
      <style>{`
        .rcp-shell{font-family:Arial,sans-serif;color:#20352a}
        .rcp-toolbar{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 14px}
        .rcp-actions{display:flex;gap:8px;flex-wrap:wrap}
        .rcp-btn{border:1px solid #d7e4da;background:#fff;color:#17613f;border-radius:10px;padding:10px 14px;font-weight:700;cursor:pointer}
        .rcp-btn.active{background:#075b3a;color:#fff;border-color:#075b3a}
        .rcp-paper{position:relative;overflow:hidden;max-width:900px;margin:auto;padding:34px;background:#fff;border:1px solid #e4e9e4;border-radius:18px;box-shadow:0 12px 35px rgba(22,55,35,.09)}
        .rcp-paper.digital{background:linear-gradient(145deg,#fffef9,#f7f8ef);border:7px double #b8953d}
        .rcp-paper.digital:before{content:"";position:absolute;inset:12px;border:1px solid rgba(184,149,61,.35);pointer-events:none}
        .rcp-head{display:flex;align-items:center;gap:20px;justify-content:center;text-align:center;padding:8px 20px 18px;border-bottom:2px solid #17613f}
        .rcp-logo{width:108px;height:108px;object-fit:contain;flex:none}
        .rcp-school{font-family:Georgia,serif;color:#075b3a;font-size:clamp(17px,3vw,25px);font-weight:700;letter-spacing:.5px;line-height:1.2}
        .rcp-subtitle{font-size:11px;letter-spacing:2px;color:#98752b;margin-top:6px}
        .rcp-title{text-align:center;margin:22px 0 18px;color:#075b3a;font-family:Georgia,serif;font-size:22px;letter-spacing:1.2px}
        .rcp-meta{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;margin:0 0 18px;font-size:13px}
        .rcp-meta div{display:flex;gap:8px;border-bottom:1px dotted #b9c5bb;padding:5px 0}
        .rcp-meta b{min-width:118px;color:#355c45}
        .rcp-section{font-weight:800;color:#075b3a;margin:18px 0 8px;font-size:13px}
        .rcp-table{width:100%;border-collapse:collapse;font-size:12px}
        .rcp-table th,.rcp-table td{border:1px solid #bdcbbf;padding:8px 9px;text-align:left}
        .rcp-table th{background:#eaf1e9;color:#174c32}
        .rcp-table td.num{text-align:center;width:72px}
        .rcp-note{min-height:48px;border:1px solid #bdcbbf;padding:10px;font-size:12px;color:#53645a}
        .rcp-att{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
        .rcp-att div{border:1px solid #bdcbbf;padding:9px;font-size:12px}
        .rcp-sign{display:flex;justify-content:flex-end;margin-top:28px;text-align:center;font-size:12px}
        .rcp-signbox{width:250px;min-height:105px}.rcp-signspace{height:48px}
        .rcp-footer{margin-top:18px;text-align:center;font-size:9px;letter-spacing:1px;color:#8c783e}
        .rcp-empty{color:#9aa69d;font-style:italic}
        @media(max-width:600px){.rcp-paper{padding:18px 13px;border-radius:12px}.rcp-head{gap:10px;padding:4px 4px 14px}.rcp-logo{width:76px;height:76px}.rcp-meta{grid-template-columns:1fr;gap:3px}.rcp-meta b{min-width:105px}.rcp-table{font-size:10px}.rcp-table th,.rcp-table td{padding:6px 5px}.rcp-att{grid-template-columns:1fr}.rcp-sign{margin-top:20px}}
        @media print{@page{size:A4 portrait;margin:13mm}body *{visibility:hidden}.rcp-paper,.rcp-paper *{visibility:visible}.rcp-paper{position:absolute;left:0;top:0;width:100%;max-width:none;margin:0;padding:0;border:0;border-radius:0;box-shadow:none;background:#fff!important;color:#000!important}.rcp-paper:before{display:none}.rcp-head{border-bottom:2px solid #17613f}.rcp-school,.rcp-title,.rcp-section,.rcp-meta b{color:#111!important}.rcp-table th{background:#f0f0f0!important;color:#111!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.rcp-toolbar{display:none!important}}
      `}</style>
      <div className="rcp-toolbar">
        <strong>Pratinjau desain rapor tahunan</strong>
        <div className="rcp-actions">
          <button className={`rcp-btn ${layout === 'digital' ? 'active' : ''}`} onClick={() => setLayout('digital')}>Digital</button>
          <button className={`rcp-btn ${layout === 'print' ? 'active' : ''}`} onClick={() => setLayout('print')}>Cetak A4</button>
          <button className="rcp-btn" onClick={() => window.print()}>Cetak</button>
        </div>
      </div>
      <article className={`rcp-paper ${layout}`}>
        <header className="rcp-head">
          <img className="rcp-logo" src={logoSrc} alt="Logo Madrasah Diniyyah Riyadhul Ilmi" />
          <div><div className="rcp-school">MADRASAH RIYADHUL ILMI SURAKARTA</div><div className="rcp-subtitle">LAPORAN HASIL BELAJAR SANTRI</div></div>
        </header>
        <h2 className="rcp-title">LAPORAN HASIL BELAJAR SANTRI</h2>
        <div className="rcp-meta">
          <div><b>Nama Santri</b><span>{studentName || '—'}</span></div>
          <div><b>Nomor Induk</b><span>{studentNumber || '—'}</span></div>
          <div><b>Program</b><span>{programName || '—'}</span></div>
          <div><b>Kelas</b><span>{className || '—'}</span></div>
          <div><b>Tahun Akademik</b><span>{academicYear || '—'}</span></div>
        </div>
        <div className="rcp-section">A. HASIL BELAJAR</div>
        <table className="rcp-table"><thead><tr><th style={{width:38}}>No.</th><th>Mata Pelajaran</th><th style={{width:76}}>Nilai Akhir</th><th style={{width:110}}>Predikat</th></tr></thead>
          <tbody>{subjects.map((subject,index)=><tr key={`${subject}-${index}`}><td className="num">{index+1}</td><td>{subject}</td><td className="num rcp-empty">—</td><td className="num rcp-empty">—</td></tr>)}</tbody>
        </table>
        <div className="rcp-section">B. KEHADIRAN</div>
        <div className="rcp-att"><div>Hadir: <span className="rcp-empty">—</span></div><div>Izin: <span className="rcp-empty">—</span></div><div>Sakit: <span className="rcp-empty">—</span></div></div>
        <div className="rcp-section">C. CATATAN GURU</div>
        <div className="rcp-note rcp-empty">Catatan perkembangan dan pembelajaran santri akan ditampilkan di sini.</div>
        <div className="rcp-section">D. EVALUASI AL-QUR’AN (JIKA MENGIKUTI PROGRAM)</div>
        <table className="rcp-table"><tbody>{['Hafalan','Jilid terakhir','Makharijul huruf','Tajwid','Kelancaran','Catatan evaluasi'].map(label=><tr key={label}><th style={{width:170}}>{label}</th><td className="rcp-empty">—</td></tr>)}</tbody></table>
        <div className="rcp-sign"><div className="rcp-signbox"><div>Surakarta, ................................</div><div>Pengasuh Madrasah</div><div className="rcp-signspace"></div><strong><u>Ustadz Muhammad bin Husein Alhabsyi</u></strong></div></div>
        <div className="rcp-footer">MADRASAH RIYADHUL ILMI SURAKARTA</div>
      </article>
    </section>
  )
}
