import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type TeachingSchedule = {
  id: string
  class_subject_id: string
  teacher_id: string
  day_of_week: number
  start_time: string
  end_time: string
  effective_from: string
  effective_until: string | null
  is_active: boolean
  class_name: string
  subject_name: string
}

type AttendanceStatus = 'present' | 'permission' | 'sick' | 'alpha'

type RosterStudent = {
  student_id: string
  student_number: string
  full_name: string
  gender: string
  attendance_status: AttendanceStatus | null
  individual_note: string | null
  session_id: string | null
}

type AttendanceEntry = {
  student_id: string
  student_number: string
  full_name: string
  attendance_status: AttendanceStatus | ''
  individual_note: string
}

const statusLabels: Record<AttendanceStatus, string> = {
  present: 'Hadir',
  permission: 'Izin',
  sick: 'Sakit',
  alpha: 'Alpha',
}

const dayLabels: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  5: 'Jumat',
}

function localDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function todayKey() {
  return localDateKey(new Date())
}

function getWeekday(dateValue: string) {
  const date = new Date(`${dateValue}T12:00:00`)
  return date.getDay() || 7
}

function formatTime(value: string) {
  return value.slice(0, 5)
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  border: '1px solid #D7E3DA',
  borderRadius: 9,
  padding: '11px 12px',
  background: '#fff',
  color: '#26352D',
  fontSize: 14,
}

const primaryButtonStyle: React.CSSProperties = {
  border: 0,
  borderRadius: 9,
  padding: '12px 16px',
  background: '#087447',
  color: '#fff',
  fontWeight: 700,
  cursor: 'pointer',
}

export default function StudentAttendance() {
  const [schedules, setSchedules] = useState<TeachingSchedule[]>([])
  const [selectedScheduleId, setSelectedScheduleId] = useState('')
  const [meetingDate, setMeetingDate] = useState(todayKey())
  const [entries, setEntries] = useState<AttendanceEntry[]>([])
  const [sessionId, setSessionId] = useState('')
  const [loadingSchedules, setLoadingSchedules] = useState(true)
  const [loadingRoster, setLoadingRoster] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [attendanceOpened, setAttendanceOpened] = useState(false)

  const schedulesForDate = useMemo(() => {
    const weekday = getWeekday(meetingDate)
    return schedules.filter(item =>
      item.day_of_week === weekday &&
      item.is_active &&
      item.effective_from <= meetingDate &&
      (!item.effective_until || item.effective_until >= meetingDate)
    )
  }, [schedules, meetingDate])

  const selectedSchedule = schedules.find(item => item.id === selectedScheduleId)

  useEffect(() => {
    async function loadSchedules() {
      setLoadingSchedules(true)
      setError('')

      const { data: userData, error: userError } = await supabase.auth.getUser()
      if (userError || !userData.user) {
        setError('Sesi login tidak ditemukan. Silakan login kembali.')
        setLoadingSchedules(false)
        return
      }

      const { data: scheduleData, error: scheduleError } = await supabase
        .from('student_class_teaching_schedules')
        .select('id,class_subject_id,teacher_id,day_of_week,start_time,end_time,effective_from,effective_until,is_active')
        .eq('teacher_id', userData.user.id)
        .eq('is_active', true)
        .order('day_of_week')
        .order('start_time')

      if (scheduleError) {
        setError(`Gagal memuat jadwal kelas: ${scheduleError.message}`)
        setLoadingSchedules(false)
        return
      }

      const rawSchedules = scheduleData ?? []
      if (rawSchedules.length === 0) {
        setSchedules([])
        setLoadingSchedules(false)
        return
      }

      const subjectIds = [...new Set(rawSchedules.map(item => item.class_subject_id))]
      const { data: subjectData, error: subjectError } = await supabase
        .from('class_subjects')
        .select('id,class_id,subject_name_snapshot,is_active')
        .in('id', subjectIds)

      if (subjectError) {
        setError(`Gagal memuat mata pelajaran kelas: ${subjectError.message}`)
        setLoadingSchedules(false)
        return
      }

      const activeSubjects = (subjectData ?? []).filter(item => item.is_active)
      const classIds = [...new Set(activeSubjects.map(item => item.class_id))]
      const { data: classData, error: classError } = await supabase
        .from('student_classes')
        .select('id,class_name,is_active')
        .in('id', classIds)

      if (classError) {
        setError(`Gagal memuat nama kelas: ${classError.message}`)
        setLoadingSchedules(false)
        return
      }

      const subjectMap = new Map(activeSubjects.map(item => [item.id, item]))
      const classMap = new Map((classData ?? []).map(item => [item.id, item]))

      const mapped: TeachingSchedule[] = rawSchedules.flatMap(item => {
        const subject = subjectMap.get(item.class_subject_id)
        const classInfo = subject ? classMap.get(subject.class_id) : undefined
        if (!subject || !classInfo || !classInfo.is_active) return []
        return [{
          ...item,
          class_name: classInfo.class_name,
          subject_name: subject.subject_name_snapshot,
        }]
      })

      setSchedules(mapped)
      setLoadingSchedules(false)
    }

    void loadSchedules()
  }, [])

  useEffect(() => {
    if (!schedulesForDate.some(item => item.id === selectedScheduleId)) {
      setSelectedScheduleId(schedulesForDate[0]?.id ?? '')
      setEntries([])
      setSessionId('')
      setAttendanceOpened(false)
    }
  }, [meetingDate, schedules])

  async function openAttendance() {
    if (!selectedScheduleId) {
      setError('Tidak ada jadwal mengajar kelas pada tanggal yang dipilih.')
      return
    }

    setLoadingRoster(true)
    setError('')
    setMessage('')

    const { data: openedSessionId, error: openError } = await supabase.rpc(
      'open_student_class_attendance_session_v1',
      {
        p_student_class_teaching_schedule_id: selectedScheduleId,
        p_meeting_date: meetingDate,
        p_replacement_assignment_id: null,
      },
    )

    if (openError) {
      setError(`Tidak dapat membuka absensi: ${openError.message}`)
      setLoadingRoster(false)
      return
    }

    const { data: rosterData, error: rosterError } = await supabase.rpc(
      'get_student_class_attendance_roster_v1',
      {
        p_student_class_teaching_schedule_id: selectedScheduleId,
        p_meeting_date: meetingDate,
      },
    )

    if (rosterError) {
      setError(`Gagal mengambil daftar santri: ${rosterError.message}`)
      setLoadingRoster(false)
      return
    }

    const roster = (rosterData ?? []) as RosterStudent[]
    const actualSessionId = roster.find(item => item.session_id)?.session_id ?? openedSessionId

    if (!actualSessionId) {
      setError('Sesi absensi berhasil dibuka, tetapi ID sesi tidak ditemukan.')
      setLoadingRoster(false)
      return
    }

    setSessionId(actualSessionId)
    setEntries(roster.map(item => ({
      student_id: item.student_id,
      student_number: item.student_number,
      full_name: item.full_name,
      attendance_status: item.attendance_status ?? '',
      individual_note: item.individual_note ?? '',
    })))
    setAttendanceOpened(true)
    setMessage(`Daftar santri berhasil dimuat: ${roster.length} santri.`)
    setLoadingRoster(false)
  }

  function updateEntry(studentId: string, changes: Partial<AttendanceEntry>) {
    setEntries(current => current.map(item =>
      item.student_id === studentId ? { ...item, ...changes } : item
    ))
  }

  async function saveAttendance() {
    if (!sessionId || entries.length === 0) {
      setError('Belum ada daftar santri yang dibuka.')
      return
    }

    const incomplete = entries.filter(item => !item.attendance_status)
    if (incomplete.length > 0) {
      setError(`Masih ada ${incomplete.length} santri yang belum diberi status kehadiran.`)
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    const records = entries.map(item => ({
      student_id: item.student_id,
      attendance_status: item.attendance_status,
      individual_note: item.individual_note.trim() || null,
    }))

    const { data: savedCount, error: saveError } = await supabase.rpc(
      'save_student_attendance_v1',
      {
        p_session_id: sessionId,
        p_records: records,
        p_correction_reason: null,
      },
    )

    if (saveError) {
      setError(`Gagal menyimpan absensi: ${saveError.message}`)
      setSaving(false)
      return
    }

    setMessage(`Absensi berhasil disimpan untuk ${savedCount ?? records.length} santri.`)
    setSaving(false)
  }

  return (
    <section style={{ marginTop: 20, color: '#26352D' }}>
      <header style={{
        background: 'linear-gradient(135deg, #075D39, #087447)',
        color: '#fff',
        borderRadius: 16,
        padding: '20px 18px',
        marginBottom: 16,
      }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.1, color: '#F3DFA8' }}>
          KEGIATAN PEMBELAJARAN
        </div>
        <h2 style={{ margin: '5px 0', fontSize: 22 }}>Absensi Santri</h2>
        <p style={{ margin: 0, color: '#E2F1E8', fontSize: 13, lineHeight: 1.5 }}>
          Catat kehadiran santri sesuai jadwal kelas dan mata pelajaran.
        </p>
      </header>

      {message && (
        <div role="status" style={{
          background: '#EAF5ED', color: '#17613D', border: '1px solid #C8E4D0',
          padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13,
        }}>{message}</div>
      )}
      {error && (
        <div role="alert" style={{
          background: '#FFF1EF', color: '#9B332A', border: '1px solid #F0CBC5',
          padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13,
        }}>{error}</div>
      )}

      <div style={{
        background: '#fff', border: '1px solid #E1EAE3',
        borderRadius: 14, padding: 16, marginBottom: 16,
      }}>
        <label style={{ display: 'block', color: '#40564A', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
          Tanggal pertemuan
        </label>
        <input
          type="date"
          value={meetingDate}
          max={todayKey()}
          onChange={event => {
            setMeetingDate(event.target.value)
            setEntries([])
            setSessionId('')
            setAttendanceOpened(false)
            setMessage('')
            setError('')
          }}
          style={inputStyle}
        />

        <div style={{ color: '#64756A', fontSize: 12, margin: '12px 0 6px' }}>
          Jadwal kelas pada {meetingDate ? dayLabels[getWeekday(meetingDate)] ?? 'hari tersebut' : 'tanggal dipilih'}
        </div>

        {loadingSchedules ? (
          <p style={{ color: '#64756A', fontSize: 13 }}>Memuat jadwal mengajar kelas...</p>
        ) : schedulesForDate.length === 0 ? (
          <p style={{ color: '#9B332A', fontSize: 13, lineHeight: 1.5 }}>
            Tidak ada jadwal kelas yang ditugaskan kepada Anda pada tanggal ini. Jika Anda bertugas sebagai guru pengganti, penugasan pengganti perlu dipilih melalui alur khusus.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 9 }}>
            {schedulesForDate.map(item => (
              <label key={item.id} style={{
                display: 'flex', gap: 10, alignItems: 'flex-start',
                border: selectedScheduleId === item.id ? '1px solid #087447' : '1px solid #D7E3DA',
                background: selectedScheduleId === item.id ? '#F0F7F2' : '#fff',
                borderRadius: 10, padding: 12, cursor: 'pointer',
              }}>
                <input
                  type="radio"
                  name="student-class-schedule"
                  checked={selectedScheduleId === item.id}
                  onChange={() => {
                    setSelectedScheduleId(item.id)
                    setEntries([])
                    setSessionId('')
                    setAttendanceOpened(false)
                    setMessage('')
                    setError('')
                  }}
                  style={{ marginTop: 3 }}
                />
                <span>
                  <strong style={{ display: 'block', color: '#174B35', fontSize: 14 }}>
                    {item.class_name} · {item.subject_name}
                  </strong>
                  <span style={{ display: 'block', color: '#64756A', fontSize: 12, marginTop: 4 }}>
                    {formatTime(item.start_time)}–{formatTime(item.end_time)}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={openAttendance}
          disabled={loadingRoster || !selectedScheduleId || schedulesForDate.length === 0}
          style={{
            ...primaryButtonStyle,
            width: '100%',
            marginTop: 14,
            opacity: loadingRoster || !selectedScheduleId ? 0.6 : 1,
          }}
        >
          {loadingRoster ? 'Memuat daftar santri...' : attendanceOpened ? 'Muat Ulang Daftar Santri' : 'Mulai Absensi'}
        </button>
      </div>

      {attendanceOpened && (
        <section style={{
          background: '#fff', border: '1px solid #E1EAE3',
          borderRadius: 14, padding: 14,
        }}>
          <div style={{ marginBottom: 12 }}>
            <h3 style={{ color: '#174B35', fontSize: 17, margin: '0 0 4px' }}>
              {selectedSchedule?.class_name} · {selectedSchedule?.subject_name}
            </h3>
            <p style={{ color: '#718078', fontSize: 12, margin: 0 }}>
              {entries.length} santri · {meetingDate}
            </p>
          </div>

          {entries.length === 0 ? (
            <p style={{ color: '#64756A', fontSize: 13 }}>
              Belum ada santri aktif pada kelas ini. Periksa penempatan santri di menu Data Santri.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {entries.map((item, index) => (
                <article key={item.student_id} style={{
                  border: '1px solid #E1EAE3', borderRadius: 11, padding: 12,
                }}>
                  <div style={{ display: 'flex', gap: 9, alignItems: 'center', marginBottom: 9 }}>
                    <span style={{
                      width: 28, height: 28, borderRadius: 9, flexShrink: 0,
                      display: 'grid', placeItems: 'center',
                      background: '#EAF3ED', color: '#087447', fontSize: 12, fontWeight: 800,
                    }}>{index + 1}</span>
                    <span style={{ minWidth: 0 }}>
                      <strong style={{ display: 'block', color: '#26352D', fontSize: 13 }}>
                        {item.full_name}
                      </strong>
                      <span style={{ color: '#87948C', fontSize: 11 }}>{item.student_number}</span>
                    </span>
                  </div>

                  <label style={{ display: 'block', color: '#40564A', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>
                    Status kehadiran
                  </label>
                  <select
                    value={item.attendance_status}
                    onChange={event => updateEntry(item.student_id, {
                      attendance_status: event.target.value as AttendanceEntry['attendance_status'],
                    })}
                    style={inputStyle}
                  >
                    <option value="">Pilih status</option>
                    {Object.entries(statusLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>

                  <input
                    value={item.individual_note}
                    onChange={event => updateEntry(item.student_id, {
                      individual_note: event.target.value,
                    })}
                    placeholder="Catatan (opsional)"
                    style={{ ...inputStyle, marginTop: 8 }}
                  />
                </article>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={saveAttendance}
            disabled={saving || entries.length === 0}
            style={{
              ...primaryButtonStyle,
              width: '100%',
              marginTop: 14,
              opacity: saving || entries.length === 0 ? 0.6 : 1,
            }}
          >
            {saving ? 'Menyimpan...' : 'Simpan Absensi Santri'}
          </button>
        </section>
      )}
    </section>
  )
}
