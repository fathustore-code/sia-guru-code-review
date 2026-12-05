import { useEffect, useState } from 'react'
import { supabase } from './services/supabase'

export default function AttendanceSummary() {
  const [total, setTotal] = useState(0)
  const [present, setPresent] = useState(0)
  const [late, setLate] = useState(0)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit'
    }).format(new Date())
  )
  const [monthlyRows, setMonthlyRows] = useState<any[]>([])
  const [monthlyMessage, setMonthlyMessage] = useState('')
  const [expandedTeacher, setExpandedTeacher] = useState<string | null>(null)

  async function loadSummary() {
    setLoading(true)
    setMessage('')

    try {
      const { data: teachers, error: teacherError } = await supabase
        .from('teachers')
        .select('id')

      if (teacherError) throw teacherError

      const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date())

      const { data: attendance, error: attendanceError } = await supabase
        .from('attendance_records')
        .select('teacher_id, status')
        .eq('attendance_date', today)

      if (attendanceError) throw attendanceError

      const teacherList = teachers || []
      const attendanceList = attendance || []

      const hadir = attendanceList.filter(
        item => item.status === 'present'
      ).length

      const terlambat = attendanceList.filter(
        item => item.status === 'late'
      ).length

      setTotal(teacherList.length)
      setPresent(hadir)
      setLate(terlambat)
    } catch (error: any) {
      setMessage(error.message || 'Gagal memuat ringkasan.')
    }

    setLoading(false)
  }

  async function loadMonthlySummary() {
    setMonthlyMessage('')

    try {
      const { data: teachers, error: teacherError } = await supabase
        .from('teachers')
        .select('id')

      if (teacherError) throw teacherError

      const teacherList = teachers || []
      const teacherIds = teacherList.map(item => item.id)

      if (teacherIds.length === 0) {
        setMonthlyRows([])
        return
      }

      const { data: users, error: userError } = await supabase
        .from('users')
        .select('id, full_name')
        .in('id', teacherIds)

      if (userError) throw userError

      const [year, month] = selectedMonth.split('-').map(Number)
      const startDate = `${selectedMonth}-01`
      const endDate = new Date(Date.UTC(year, month, 0))
        .toISOString()
        .slice(0, 10)

      const { data: attendance, error: attendanceError } = await supabase
        .from('attendance_records')
        .select('teacher_id, attendance_date, check_in_at, status')
        .in('teacher_id', teacherIds)
        .gte('attendance_date', startDate)
        .lte('attendance_date', endDate)

      if (attendanceError) throw attendanceError

      const userList = users || []
      const attendanceList = attendance || []

      const rows = teacherList.map(teacher => {
        const records = attendanceList
          .filter(item => item.teacher_id === teacher.id)
          .sort((a, b) =>
            b.attendance_date.localeCompare(a.attendance_date)
          )

        return {
          id: teacher.id,
          name: userList.find(user => user.id === teacher.id)?.full_name
            || 'Nama tidak tersedia',
          total: records.filter(
            item => item.status === 'present' || item.status === 'late'
          ).length,
          present: records.filter(item => item.status === 'present').length,
          late: records.filter(item => item.status === 'late').length,
          records
        }
      })

      rows.sort((a, b) => b.late - a.late)
      setMonthlyRows(rows)
    } catch (error: any) {
      setMonthlyMessage(
        error.message || 'Gagal memuat rekap bulanan.'
      )
    }
  }

  useEffect(() => {
    loadSummary()
  }, [])

  useEffect(() => {
    loadMonthlySummary()
  }, [selectedMonth])

  const monthLabel = new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString(
    'id-ID',
    { month: 'long', year: 'numeric' }
  )

  const cards = [
    {
      label: 'Total Guru',
      value: total,
      note: 'Guru terdaftar',
      icon: 'G',
      tone: 'green'
    },
    {
      label: 'Hadir Tepat Waktu',
      value: present,
      note: 'Catatan kehadiran',
      icon: '✓',
      tone: 'gold'
    },
    {
      label: 'Hadir Terlambat',
      value: late,
      note: 'Perlu evaluasi kedisiplinan',
      icon: '!',
      tone: 'orange'
    }
  ]

  return (
    <section className="attendance-summary">
      <style>{`
        .attendance-summary {
          --as-green: #087447;
          --as-deep: #075b39;
          --as-gold: #c69a35;
          --as-ink: #17352a;
          --as-muted: #718078;
          --as-line: #e5eee9;
          color: var(--as-ink);
          width: 100%;
          box-sizing: border-box;
        }
        .attendance-summary * { box-sizing: border-box; }
        .as-hero {
          position: relative;
          overflow: hidden;
          padding: 24px;
          border-radius: 20px;
          color: white;
          background: linear-gradient(120deg, #075b39 0%, #087447 58%, #159363 100%);
          box-shadow: 0 12px 28px rgba(7, 91, 57, .15);
        }
        .as-hero:after {
          content: "";
          position: absolute;
          width: 190px;
          height: 190px;
          border: 1px solid rgba(255,255,255,.16);
          border-radius: 50%;
          right: -55px;
          top: -90px;
          box-shadow: 0 0 0 22px rgba(255,255,255,.04), 0 0 0 48px rgba(255,255,255,.035);
        }
        .as-eyebrow {
          margin: 0 0 8px;
          color: #d8f0e4;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }
        .as-hero h2 { margin: 0; font-size: 23px; line-height: 1.25; font-weight: 800; }
        .as-hero p { margin: 8px 0 0; color: #e0f2e8; font-size: 13px; }
        .as-hero-row {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .as-refresh {
          flex: 0 0 auto;
          border: 1px solid rgba(255,255,255,.35);
          background: rgba(255,255,255,.13);
          color: white;
          padding: 10px 14px;
          border-radius: 11px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }
        .as-refresh:disabled { opacity: .65; cursor: wait; }
        .as-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
          margin-top: 16px;
        }
        .as-stat {
          min-width: 0;
          padding: 18px;
          background: #fff;
          border: 1px solid var(--as-line);
          border-radius: 16px;
          box-shadow: 0 5px 16px rgba(21, 65, 45, .045);
        }
        .as-stat-top { display: flex; align-items: center; gap: 10px; }
        .as-stat-icon {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          border-radius: 11px;
          font-size: 17px;
          font-weight: 800;
        }
        .as-stat-icon.green { background: #e8f5ee; color: #087447; }
        .as-stat-icon.gold { background: #fbf4e4; color: #a77a19; }
        .as-stat-icon.orange { background: #fff0e7; color: #c45d22; }
        .as-stat-label { color: #65766d; font-size: 12px; font-weight: 700; line-height: 1.35; }
        .as-stat-value { margin: 13px 0 3px; font-size: 30px; line-height: 1; font-weight: 800; color: #17352a; }
        .as-stat-note { color: #91a097; font-size: 11px; }
        .as-error {
          margin-top: 14px;
          padding: 12px 14px;
          border: 1px solid #fecaca;
          border-radius: 11px;
          color: #b91c1c;
          background: #fff7f7;
          font-size: 13px;
        }
        .as-month-panel {
          margin-top: 24px;
          padding: 20px;
          border: 1px solid var(--as-line);
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 5px 18px rgba(21, 65, 45, .04);
        }
        .as-section-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
          margin-bottom: 18px;
        }
        .as-section-head h3 { margin: 0; color: #17352a; font-size: 18px; }
        .as-section-head p { margin: 5px 0 0; color: var(--as-muted); font-size: 12px; }
        .as-month-input {
          width: 100%;
          max-width: 190px;
          padding: 10px 12px;
          border: 1px solid #d8e5dd;
          border-radius: 10px;
          color: #244b38;
          background: #fbfdfb;
          font: inherit;
          font-size: 13px;
        }
        .as-teacher-list { display: grid; gap: 11px; }
        .as-teacher {
          overflow: hidden;
          border: 1px solid #e7eee9;
          border-radius: 14px;
          background: #fff;
        }
        .as-teacher-main { padding: 15px; }
        .as-teacher-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }
        .as-teacher-name { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .as-avatar {
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          width: 38px;
          height: 38px;
          border-radius: 12px;
          color: #087447;
          background: #eaf5ef;
          font-size: 15px;
          font-weight: 800;
        }
        .as-teacher-name strong {
          display: block;
          overflow: hidden;
          color: #254334;
          font-size: 14px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .as-teacher-name small { display: block; margin-top: 3px; color: #91a097; font-size: 11px; }
        .as-detail-btn {
          flex: 0 0 auto;
          border: 1px solid #cfe3d7;
          border-radius: 9px;
          padding: 8px 11px;
          color: #087447;
          background: #f5fbf7;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }
        .as-counts {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
          margin-top: 15px;
        }
        .as-count {
          padding: 10px;
          border-radius: 10px;
          background: #f7faf8;
        }
        .as-count strong { display: block; font-size: 19px; line-height: 1.1; }
        .as-count span { display: block; margin-top: 4px; color: #718078; font-size: 10px; }
        .as-count.total strong { color: #087447; }
        .as-count.ontime strong { color: #248653; }
        .as-count.late strong { color: #c45d22; }
        .as-history {
          padding: 14px 15px 8px;
          border-top: 1px solid #edf2ee;
          background: #fbfdfb;
        }
        .as-history-title { margin: 0 0 8px; color: #52665a; font-size: 12px; font-weight: 800; }
        .as-history-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding: 10px 0;
          border-bottom: 1px solid #edf2ee;
          font-size: 12px;
        }
        .as-history-row:last-child { border-bottom: 0; }
        .as-history-date { color: #53665b; }
        .as-history-status { text-align: right; font-weight: 700; }
        .as-history-status.present { color: #16804b; }
        .as-history-status.late { color: #c45d22; }
        .as-empty {
          padding: 24px 14px;
          border: 1px dashed #dbe8df;
          border-radius: 12px;
          color: #819087;
          text-align: center;
          font-size: 13px;
          background: #fbfdfb;
        }
        .as-loading { color: #819087; font-size: 13px; padding: 12px 2px; }
        @media (max-width: 620px) {
          .as-hero { padding: 19px; border-radius: 16px; }
          .as-hero h2 { font-size: 20px; }
          .as-hero-row { align-items: flex-start; flex-direction: column; }
          .as-refresh { width: 100%; }
          .as-stats { gap: 9px; }
          .as-stat { padding: 12px 10px; border-radius: 13px; }
          .as-stat-top { align-items: flex-start; flex-direction: column; gap: 7px; }
          .as-stat-icon { width: 30px; height: 30px; }
          .as-stat-label { font-size: 10px; }
          .as-stat-value { margin-top: 10px; font-size: 25px; }
          .as-stat-note { font-size: 9px; line-height: 1.3; }
          .as-month-panel { margin-top: 17px; padding: 15px 12px; border-radius: 15px; }
          .as-section-head { flex-direction: column; }
          .as-month-input { max-width: none; }
          .as-teacher-main { padding: 12px; }
          .as-count { padding: 9px 7px; }
          .as-count strong { font-size: 17px; }
          .as-count span { font-size: 9px; }
        }
        @media (max-width: 360px) {
          .as-stats { grid-template-columns: 1fr; }
          .as-stat-top { flex-direction: row; align-items: center; }
          .as-stat-note { font-size: 10px; }
        }
      `}</style>

      <div className="as-hero">
        <div className="as-hero-row">
          <div>
            <p className="as-eyebrow">SIA GURU · MADRASAH RIYADHUL ILMI</p>
            <h2>Ringkasan Kehadiran</h2>
            <p>Pantau catatan kehadiran guru hari ini dan rekap setiap bulan.</p>
          </div>
          <button className="as-refresh" onClick={loadSummary} disabled={loading}>
            {loading ? 'Memuat data...' : '↻  Perbarui Data'}
          </button>
        </div>
      </div>

      {message && <div className="as-error">{message}</div>}

      <div className="as-stats">
        {cards.map(card => (
          <div className="as-stat" key={card.label}>
            <div className="as-stat-top">
              <span className={`as-stat-icon ${card.tone}`}>{card.icon}</span>
              <span className="as-stat-label">{card.label}</span>
            </div>
            <div className="as-stat-value">{loading ? '—' : card.value}</div>
            <div className="as-stat-note">{card.note}</div>
          </div>
        ))}
      </div>

      <div className="as-month-panel">
        <div className="as-section-head">
          <div>
            <h3>Rekap Kehadiran Bulanan</h3>
            <p>Ringkasan kehadiran setiap guru · {monthLabel}</p>
          </div>
          <input
            className="as-month-input"
            type="month"
            value={selectedMonth}
            onChange={e => {
              setSelectedMonth(e.target.value)
              setExpandedTeacher(null)
            }}
            aria-label="Pilih bulan rekap kehadiran"
          />
        </div>

        {monthlyMessage && <div className="as-error">{monthlyMessage}</div>}

        {monthlyRows.length === 0 && !monthlyMessage ? (
          <div className="as-empty">Belum ada data guru untuk ditampilkan.</div>
        ) : (
          <div className="as-teacher-list">
            {monthlyRows.map(teacher => (
              <div className="as-teacher" key={teacher.id}>
                <div className="as-teacher-main">
                  <div className="as-teacher-head">
                    <div className="as-teacher-name">
                      <span className="as-avatar">
                        {(teacher.name || 'G').trim().charAt(0).toUpperCase()}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <strong>{teacher.name}</strong>
                        <small>Rekap bulan {monthLabel}</small>
                      </div>
                    </div>
                    <button
                      className="as-detail-btn"
                      onClick={() =>
                        setExpandedTeacher(
                          expandedTeacher === teacher.id ? null : teacher.id
                        )
                      }
                    >
                      {expandedTeacher === teacher.id ? 'Tutup' : 'Detail'}
                    </button>
                  </div>

                  <div className="as-counts">
                    <div className="as-count total">
                      <strong>{teacher.total}</strong>
                      <span>Total Hadir</span>
                    </div>
                    <div className="as-count ontime">
                      <strong>{teacher.present}</strong>
                      <span>Tepat Waktu</span>
                    </div>
                    <div className="as-count late">
                      <strong>{teacher.late}</strong>
                      <span>Terlambat</span>
                    </div>
                  </div>
                </div>

                {expandedTeacher === teacher.id && (
                  <div className="as-history">
                    <p className="as-history-title">RIWAYAT ABSENSI</p>
                    {teacher.records.length === 0 ? (
                      <div className="as-loading">Belum ada catatan kehadiran pada bulan ini.</div>
                    ) : (
                      teacher.records.map((record: any, index: number) => (
                        <div
                          className="as-history-row"
                          key={`${record.check_in_at || record.attendance_date}-${index}`}
                        >
                          <span className="as-history-date">
                            {new Date(
                              record.attendance_date + 'T00:00:00'
                            ).toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'long',
                              year: 'numeric'
                            })}
                            <br />
                            <span style={{ color: '#91a097', fontSize: '11px' }}>
                              {new Date(record.check_in_at).toLocaleTimeString(
                                'id-ID',
                                {
                                  timeZone: 'Asia/Jakarta',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                }
                              )} WIB
                            </span>
                          </span>
                          <span className={`as-history-status ${record.status === 'present' ? 'present' : record.status === 'late' ? 'late' : ''}`}>
                            {record.status === 'present'
                              ? '✓ Hadir · Tepat waktu'
                              : record.status === 'late'
                                ? '• Hadir · Terlambat'
                                : record.status.toUpperCase()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
