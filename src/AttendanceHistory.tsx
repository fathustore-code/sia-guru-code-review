import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Attendance = {
  id: string
  teacher_id: string
  attendance_date: string
  check_in_at: string
  status: string
}

type Teacher = {
  id: string
  full_name: string
}

type LeaveRecord = {
  teacher_id: string
  leave_type: string
  start_date: string
  end_date: string
  status: string
}

type Props = {
  role: string
}

const monthNow = () =>
  new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).slice(0, 7)

const statusLabel = (status: string) =>
  status === 'present' ? 'HADIR' : status === 'late' ? 'TERLAMBAT' : status.toUpperCase()

const statusStyle = (status: string) => ({
  color: status === 'present' ? '#047857' : '#b45309',
  background: status === 'present' ? '#d1fae5' : '#fef3c7',
  border: `1px solid ${status === 'present' ? '#a7f3d0' : '#fde68a'}`
})

export default function AttendanceHistory({ role }: Props) {
  const [records, setRecords] = useState<Attendance[]>([])
  const [teacherNames, setTeacherNames] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [leaveRecords, setLeaveRecords] = useState<LeaveRecord[]>([])
  const [selectedMonth, setSelectedMonth] = useState(monthNow)
  const [expandedTeacher, setExpandedTeacher] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  async function loadHistory() {
    setLoading(true)
    setMessage('')
    try {
      const { data, error } = await supabase
        .from('attendance_records')
        .select('id, teacher_id, attendance_date, check_in_at, status')
        .order('attendance_date', { ascending: false })
        .order('check_in_at', { ascending: false })

      if (error) throw error
      setRecords((data || []) as Attendance[])

      if (role !== 'teacher') {
        const { data: users, error: usersError } = await supabase
          .from('users')
          .select('id, full_name')
          .eq('role', 'teacher')
          .order('full_name', { ascending: true })

        if (usersError) throw usersError

        const names: Record<string, string> = {}
        ;((users || []) as Teacher[]).forEach(user => {
          names[user.id] = user.full_name
        })
        setTeacherNames(names)

        const { data: leaves, error: leavesError } = await supabase
          .from('leave_requests')
          .select('teacher_id, leave_type, start_date, end_date, status')
          .eq('status', 'approved')

        if (leavesError) throw leavesError
        setLeaveRecords((leaves || []) as LeaveRecord[])
      }
    } catch (error: any) {
      setMessage(error?.message || 'Gagal memuat riwayat absensi.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadHistory()
  }, [])

  function formatDate(value: string) {
    return new Date(value + 'T00:00:00+07:00').toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jakarta'
    })
  }

  function formatTime(value: string) {
    return new Date(value).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta'
    }) + ' WIB'
  }

  const filteredRecords = useMemo(
    () => records.filter(record => record.attendance_date.startsWith(selectedMonth)),
    [records, selectedMonth]
  )

  const groupedRecords = useMemo(() => {
    return Object.entries(teacherNames)
      .sort(([, nameA], [, nameB]) => nameA.localeCompare(nameB, 'id'))
      .map(([teacherId, teacherName]) => ({
        teacherId,
        teacherName,
        teacherRecords: filteredRecords.filter(record => record.teacher_id === teacherId)
      }))
      .filter(item => item.teacherName.toLowerCase().includes(search.trim().toLowerCase()))
  }, [teacherNames, filteredRecords, search])

  const totalPresent = filteredRecords.filter(record => record.status === 'present').length
  const totalLate = filteredRecords.filter(record => record.status === 'late').length
  const totalAttendance = totalPresent + totalLate

  const monthLabel = new Date(`${selectedMonth}-01T00:00:00+07:00`).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  })

  const cardStyle = {
    background: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '16px',
    padding: '16px',
    boxShadow: '0 5px 18px rgba(15, 23, 42, 0.045)'
  } as const

  return (
    <section style={{ display: 'grid', gap: '18px', color: '#1f2937' }}>
      <div style={{
        background: 'linear-gradient(120deg, #064e3b 0%, #047857 58%, #0f766e 100%)',
        borderRadius: '20px',
        padding: '22px 20px',
        color: '#ffffff',
        boxShadow: '0 12px 28px rgba(6, 78, 59, 0.18)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ color: '#fde68a', fontSize: '11px', fontWeight: 800, letterSpacing: '1.6px', textTransform: 'uppercase' }}>
            SIA GURU • MADRASAH RIYADHUL ILMI
          </div>
          <h2 style={{ margin: '9px 0 6px', fontSize: 'clamp(22px, 5vw, 29px)', lineHeight: 1.2, fontWeight: 800 }}>
            {role === 'teacher' ? 'Riwayat Absensi Saya' : 'Riwayat Absensi Guru'}
          </h2>
          <p style={{ margin: 0, color: '#d1fae5', fontSize: '13px', lineHeight: 1.6 }}>
            Pantau catatan kehadiran berdasarkan periode yang dipilih.
          </p>
          <div style={{ marginTop: '15px', display: 'inline-flex', alignItems: 'center', gap: '7px', background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '999px', padding: '7px 11px', fontSize: '12px', color: '#fffbeb' }}>
            <span style={{ color: '#fbbf24' }}>◆</span> Periode {monthLabel}
          </div>
        </div>
        <div aria-hidden="true" style={{ position: 'absolute', right: '-25px', bottom: '-65px', width: '190px', height: '190px', border: '1px solid rgba(253,230,138,0.22)', borderRadius: '50%' }} />
        <div aria-hidden="true" style={{ position: 'absolute', right: '28px', bottom: '-90px', width: '155px', height: '155px', border: '1px solid rgba(253,230,138,0.18)', borderRadius: '50%' }} />
      </div>

      <div style={{ ...cardStyle, display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: '13px' }}>
        <div style={{ flex: '1 1 190px' }}>
          <label htmlFor="attendance-history-month" style={{ display: 'block', color: '#475569', fontSize: '12px', fontWeight: 700, marginBottom: '7px' }}>
            PILIH PERIODE ABSENSI
          </label>
          <input
            id="attendance-history-month"
            type="month"
            value={selectedMonth}
            onChange={event => setSelectedMonth(event.target.value)}
            style={{ width: '100%', maxWidth: '260px', boxSizing: 'border-box', minHeight: '44px', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '10px', background: '#f8fafc', color: '#0f172a', fontSize: '14px' }}
          />
        </div>
        <button
          type="button"
          onClick={loadHistory}
          disabled={loading}
          style={{ minHeight: '44px', border: 'none', borderRadius: '10px', padding: '0 17px', background: loading ? '#94a3b8' : '#047857', color: '#ffffff', fontWeight: 700, fontSize: '13px', cursor: loading ? 'wait' : 'pointer' }}
        >
          {loading ? 'Memuat...' : '↻ Muat Ulang'}
        </button>
      </div>

      {role !== 'teacher' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 145px), 1fr))', gap: '11px' }}>
          {[
            { label: 'Total Kehadiran', value: totalAttendance, note: 'Catatan pada periode ini', color: '#047857', bg: '#ecfdf5', icon: '✓' },
            { label: 'Hadir Tepat Waktu', value: totalPresent, note: 'Status hadir', color: '#047857', bg: '#f0fdf4', icon: '◷' },
            { label: 'Terlambat', value: totalLate, note: 'Perlu evaluasi kedisiplinan', color: '#b45309', bg: '#fffbeb', icon: '!' }
          ].map(item => (
            <div key={item.label} style={{ ...cardStyle, padding: '15px', borderTop: `3px solid ${item.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ color: '#64748b', fontSize: '11px', fontWeight: 700 }}>{item.label}</span>
                <span style={{ display: 'grid', placeItems: 'center', width: '27px', height: '27px', borderRadius: '9px', background: item.bg, color: item.color, fontWeight: 900 }}>{item.icon}</span>
              </div>
              <div style={{ marginTop: '9px', color: '#0f172a', fontSize: '29px', fontWeight: 800, lineHeight: 1 }}>{item.value}</div>
              <div style={{ marginTop: '7px', color: '#94a3b8', fontSize: '10px' }}>{item.note}</div>
            </div>
          ))}
        </div>
      )}

      {role !== 'teacher' && (
        <div style={cardStyle}>
          <label htmlFor="attendance-history-search" style={{ display: 'block', color: '#475569', fontSize: '12px', fontWeight: 700, marginBottom: '7px' }}>
            CARI NAMA GURU
          </label>
          <input
            id="attendance-history-search"
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Ketik nama guru..."
            style={{ width: '100%', boxSizing: 'border-box', minHeight: '43px', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '10px', background: '#f8fafc', fontSize: '14px' }}
          />
        </div>
      )}

      {loading && <div style={{ ...cardStyle, textAlign: 'center', color: '#64748b', padding: '28px 16px' }}>Memuat riwayat absensi...</div>}

      {!loading && message && (
        <div role="alert" style={{ ...cardStyle, borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '13px' }}>
          {message}
        </div>
      )}

      {!loading && !message && role === 'teacher' && filteredRecords.length === 0 && (
        <div style={{ ...cardStyle, textAlign: 'center', padding: '30px 18px' }}>
          <div style={{ fontSize: '30px', marginBottom: '8px', color: '#94a3b8' }}>◷</div>
          <strong style={{ color: '#334155' }}>Belum ada riwayat absensi</strong>
          <p style={{ margin: '6px 0 0', color: '#94a3b8', fontSize: '12px' }}>Catatan kehadiran pada periode ini akan tampil di sini.</p>
        </div>
      )}

      {!loading && !message && role === 'teacher' && filteredRecords.map(record => (
        <article key={record.id} style={{ ...cardStyle, display: 'grid', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ color: '#94a3b8', fontSize: '10px', fontWeight: 800, letterSpacing: '1px' }}>CATATAN KEHADIRAN</div>
              <strong style={{ display: 'block', marginTop: '4px', color: '#0f172a', fontSize: '15px' }}>{formatDate(record.attendance_date)}</strong>
            </div>
            <span style={{ ...statusStyle(record.status), display: 'inline-flex', alignItems: 'center', borderRadius: '999px', padding: '6px 10px', fontSize: '10px', fontWeight: 800, letterSpacing: '.5px' }}>
              {statusLabel(record.status)}
            </span>
          </div>
          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '11px', color: '#64748b', fontSize: '13px' }}>
            Waktu scan: <strong style={{ color: '#334155' }}>{formatTime(record.check_in_at)}</strong>
          </div>
        </article>
      ))}

      {!loading && !message && role !== 'teacher' && groupedRecords.length === 0 && (
        <div style={{ ...cardStyle, textAlign: 'center', padding: '28px 16px', color: '#64748b', fontSize: '13px' }}>
          Tidak ada guru yang sesuai dengan pencarian.
        </div>
      )}

      {!loading && !message && role !== 'teacher' && groupedRecords.map(({ teacherId, teacherName, teacherRecords }) => {
        const totalHadir = teacherRecords.filter(item => item.status === 'present').length
        const totalTerlambat = teacherRecords.filter(item => item.status === 'late').length
        const teacherLeaves = leaveRecords.filter(item =>
          item.teacher_id === teacherId &&
          item.status === 'approved' &&
          item.start_date <= selectedMonth + '-31' &&
          item.end_date >= selectedMonth + '-01'
        )
        const totalIzin = teacherLeaves.filter(item => item.leave_type === 'permission').length
        const totalSakit = teacherLeaves.filter(item => item.leave_type === 'sick').length
        const isExpanded = expandedTeacher === teacherId

        return (
          <article key={teacherId} style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '15px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0 }}>
                <div style={{ flex: '0 0 40px', width: '40px', height: '40px', display: 'grid', placeItems: 'center', borderRadius: '13px', background: '#ecfdf5', color: '#047857', fontWeight: 900, fontSize: '16px' }}>
                  {teacherName.trim().charAt(0).toUpperCase()}
                </div>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', color: '#0f172a', fontSize: '14px', overflowWrap: 'anywhere' }}>{teacherName || 'Guru'}</strong>
                  <span style={{ display: 'block', marginTop: '3px', color: '#94a3b8', fontSize: '11px' }}>{teacherRecords.length} catatan kehadiran</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExpandedTeacher(isExpanded ? null : teacherId)}
                aria-expanded={isExpanded}
                style={{ flex: '0 0 auto', border: '1px solid #a7f3d0', borderRadius: '9px', padding: '9px 12px', background: isExpanded ? '#ecfdf5' : '#047857', color: isExpanded ? '#047857' : '#ffffff', fontWeight: 800, fontSize: '11px', cursor: 'pointer' }}
              >
                {isExpanded ? 'Tutup −' : 'Detail +'}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', background: '#f8fafc', borderTop: '1px solid #f1f5f9', borderBottom: isExpanded ? '1px solid #e2e8f0' : 'none' }}>
              {[
                { label: 'Hadir', value: totalHadir + totalTerlambat, color: '#047857' },
                { label: 'Tepat waktu', value: totalHadir, color: '#047857' },
                { label: 'Terlambat', value: totalTerlambat, color: '#b45309' }
              ].map(item => (
                <div key={item.label} style={{ textAlign: 'center', padding: '12px 4px', borderRight: item.label !== 'Terlambat' ? '1px solid #e2e8f0' : 'none' }}>
                  <div style={{ color: item.color, fontWeight: 800, fontSize: '19px' }}>{item.value}</div>
                  <div style={{ color: '#94a3b8', fontSize: '9px', fontWeight: 700, marginTop: '3px' }}>{item.label}</div>
                </div>
              ))}
            </div>

            {isExpanded && (
              <div style={{ padding: '15px', display: 'grid', gap: '13px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ borderRadius: '8px', padding: '7px 9px', background: '#eff6ff', color: '#1d4ed8', fontSize: '11px' }}>Izin disetujui: <strong>{totalIzin}</strong></span>
                  <span style={{ borderRadius: '8px', padding: '7px 9px', background: '#f5f3ff', color: '#6d28d9', fontSize: '11px' }}>Sakit disetujui: <strong>{totalSakit}</strong></span>
                </div>
                <div>
                  <div style={{ color: '#334155', fontWeight: 800, fontSize: '12px', marginBottom: '9px' }}>RINCIAN ABSENSI</div>
                  {teacherRecords.length === 0 ? (
                    <p style={{ color: '#94a3b8', fontSize: '12px', margin: 0 }}>Belum ada catatan absensi pada periode ini.</p>
                  ) : teacherRecords.map(record => (
                    <div key={record.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '11px 0', borderTop: '1px solid #f1f5f9' }}>
                      <div>
                        <strong style={{ display: 'block', color: '#334155', fontSize: '12px' }}>{formatDate(record.attendance_date)}</strong>
                        <span style={{ display: 'block', color: '#94a3b8', fontSize: '11px', marginTop: '4px' }}>{formatTime(record.check_in_at)}</span>
                      </div>
                      <span style={{ ...statusStyle(record.status), borderRadius: '999px', padding: '5px 8px', fontSize: '9px', fontWeight: 800 }}>
                        {statusLabel(record.status)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        )
      })}
    </section>
  )
}
