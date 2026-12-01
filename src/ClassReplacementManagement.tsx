import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Schedule = {
  id: string
  class_subject_id: string
  teacher_id: string
  day_of_week: number
  start_time: string
  end_time: string
  effective_from: string
  effective_until: string | null
  class_name: string
  subject_name: string
  teacher_name: string
}

type Assignment = {
  id: string
  assignment_date: string
  session_number: number
  original_teacher_id: string
  substitute_teacher_id: string
  subject_name: string | null
  notes: string | null
  is_active: boolean
  cancelled_at: string | null
  created_at: string
}

type AssignmentLink = {
  replacement_assignment_id: string
  student_class_teaching_schedule_id: string
}

type TeacherOption = {
  id: string
  full_name: string
}

const dayNames: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  0: 'Minggu',
}

function localDateValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function timeLabel(value: string) {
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

const buttonStyle: React.CSSProperties = {
  border: 0,
  borderRadius: 9,
  padding: '12px 16px',
  background: '#087447',
  color: '#fff',
  fontWeight: 700,
  cursor: 'pointer',
}

export default function ClassReplacementManagement() {
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [teachers, setTeachers] = useState<TeacherOption[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [links, setLinks] = useState<AssignmentLink[]>([])
  const [assignmentDate, setAssignmentDate] = useState(localDateValue(new Date()))
  const [scheduleId, setScheduleId] = useState('')
  const [substituteId, setSubstituteId] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [cancellingId, setCancellingId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const schedulesForDate = useMemo(() => {
    const weekday = new Date(`${assignmentDate}T12:00:00`).getDay()
    return schedules.filter(item =>
      item.day_of_week === weekday &&
      item.effective_from <= assignmentDate &&
      (!item.effective_until || item.effective_until >= assignmentDate)
    )
  }, [schedules, assignmentDate])

  const scheduleMap = useMemo(
    () => new Map(schedules.map(item => [item.id, item])),
    [schedules],
  )
  const teacherMap = useMemo(
    () => new Map(teachers.map(item => [item.id, item.full_name])),
    [teachers],
  )
  const linkedAssignmentIds = useMemo(
    () => new Set(links.map(item => item.replacement_assignment_id)),
    [links],
  )

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    const { data: rawSchedules, error: scheduleError } = await supabase
      .from('student_class_teaching_schedules')
      .select('id,class_subject_id,teacher_id,day_of_week,start_time,end_time,effective_from,effective_until')
      .eq('is_active', true)
      .order('day_of_week')
      .order('start_time')

    if (scheduleError) {
      setError(`Gagal memuat jadwal kelas: ${scheduleError.message}`)
      setLoading(false)
      return
    }

    const scheduleRows = rawSchedules ?? []
    const classSubjectIds = [...new Set(scheduleRows.map(item => item.class_subject_id))]
    const teacherIds = [...new Set(scheduleRows.map(item => item.teacher_id))]

    const { data: classSubjects, error: subjectError } = classSubjectIds.length
      ? await supabase
          .from('class_subjects')
          .select('id,class_id,subject_name_snapshot')
          .in('id', classSubjectIds)
      : { data: [], error: null }

    if (subjectError) {
      setError(`Gagal memuat mata pelajaran: ${subjectError.message}`)
      setLoading(false)
      return
    }

    const classIds = [...new Set((classSubjects ?? []).map(item => item.class_id))]
    const { data: classes, error: classError } = classIds.length
      ? await supabase.from('student_classes').select('id,class_name').in('id', classIds)
      : { data: [], error: null }

    if (classError) {
      setError(`Gagal memuat kelas: ${classError.message}`)
      setLoading(false)
      return
    }

    const { data: assignmentRows, error: assignmentError } = await supabase
      .from('teacher_replacement_assignments')
      .select('id,assignment_date,session_number,original_teacher_id,substitute_teacher_id,subject_name,notes,is_active,cancelled_at,created_at')
      .order('assignment_date', { ascending: false })
      .limit(100)

    if (assignmentError) {
      setError(`Gagal memuat penugasan: ${assignmentError.message}`)
      setLoading(false)
      return
    }

    const { data: linkRows, error: linkError } = await supabase
      .from('student_class_schedule_replacement_links')
      .select('replacement_assignment_id,student_class_teaching_schedule_id')

    if (linkError) {
      setError(`Gagal memuat relasi jadwal pengganti: ${linkError.message}`)
      setLoading(false)
      return
    }

    const subjectMap = new Map((classSubjects ?? []).map(item => [item.id, item]))
    const classMap = new Map((classes ?? []).map(item => [item.id, item]))
    const mappedSchedules: Schedule[] = scheduleRows.flatMap(item => {
      const subject = subjectMap.get(item.class_subject_id)
      const classInfo = subject ? classMap.get(subject.class_id) : undefined
      if (!subject || !classInfo) return []
      return [{
        ...item,
        class_name: classInfo.class_name,
        subject_name: subject.subject_name_snapshot,
        teacher_name: '',
      }]
    })

    const { data: allTeacherRows, error: allTeachersError } = await supabase
      .from('teachers')
      .select('id')

    if (allTeachersError) {
      setError(`Gagal memuat daftar guru: ${allTeachersError.message}`)
      setLoading(false)
      return
    }

    const allTeacherIds = [...new Set([
      ...teacherIds,
      ...(allTeacherRows ?? []).map(item => item.id),
      ...(assignmentRows ?? []).flatMap(item => [
        item.original_teacher_id,
        item.substitute_teacher_id,
      ]),
    ])]

    const { data: userRows, error: userError } = allTeacherIds.length
      ? await supabase
          .from('users')
          .select('id,full_name')
          .in('id', allTeacherIds)
      : { data: [], error: null }

    if (userError) {
      setError(`Gagal memuat nama guru: ${userError.message}`)
      setLoading(false)
      return
    }

    const userMap = new Map((userRows ?? []).map(item => [item.id, item.full_name]))
    setTeachers((userRows ?? []).map(item => ({ id: item.id, full_name: item.full_name })))
    setSchedules(mappedSchedules.map(item => ({
      ...item,
      teacher_name: userMap.get(item.teacher_id) ?? 'Nama guru tidak tersedia',
    })))
    setAssignments((assignmentRows ?? []) as Assignment[])
    setLinks((linkRows ?? []) as AssignmentLink[])
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    if (!schedulesForDate.some(item => item.id === scheduleId)) {
      setScheduleId(schedulesForDate[0]?.id ?? '')
    }
  }, [schedulesForDate, scheduleId])

  async function createAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!scheduleId || !substituteId) {
      setError('Pilih jadwal kelas dan guru pengganti terlebih dahulu.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    const { data, error: rpcError } = await supabase.rpc(
      'create_class_teacher_replacement_v1',
      {
        p_student_class_teaching_schedule_id: scheduleId,
        p_assignment_date: assignmentDate,
        p_substitute_teacher_id: substituteId,
        p_notes: notes.trim() || null,
      },
    )

    if (rpcError) {
      setError(`Gagal membuat penugasan: ${rpcError.message}`)
      setSaving(false)
      return
    }

    setMessage(`Penugasan guru pengganti berhasil dibuat. ID: ${data}`)
    setNotes('')
    setSubstituteId('')
    await loadData()
    setSaving(false)
  }

  async function cancelAssignment(assignmentId: string) {
    const confirmed = window.confirm(
      'Batalkan penugasan ini? Penugasan yang sudah dipakai untuk absensi tidak dapat dibatalkan.',
    )
    if (!confirmed) return

    setCancellingId(assignmentId)
    setError('')
    setMessage('')

    const { error: cancelError } = await supabase.rpc(
      'cancel_teacher_replacement_assignment',
      { p_assignment_id: assignmentId },
    )

    if (cancelError) {
      setError(`Gagal membatalkan penugasan: ${cancelError.message}`)
      setCancellingId('')
      return
    }

    setMessage('Penugasan berhasil dibatalkan.')
    await loadData()
    setCancellingId('')
  }

  const classAssignments = assignments.filter(item => linkedAssignmentIds.has(item.id))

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
          PENGELOLAAN PEMBELAJARAN
        </div>
        <h2 style={{ margin: '5px 0', fontSize: 22 }}>Guru Pengganti Kelas</h2>
        <p style={{ margin: 0, color: '#E2F1E8', fontSize: 13, lineHeight: 1.5 }}>
          Tugaskan guru pengganti berdasarkan jadwal kelas dan mata pelajaran santri.
          Fitur ini terpisah dari pengganti absensi dan honor guru.
        </p>
      </header>

      {message && <div role="status" style={{
        background: '#EAF5ED', color: '#17613D', border: '1px solid #C8E4D0',
        padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13,
      }}>{message}</div>}
      {error && <div role="alert" style={{
        background: '#FFF1EF', color: '#9B332A', border: '1px solid #F0CBC5',
        padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13,
        overflowWrap: 'anywhere',
      }}>{error}</div>}

      <form onSubmit={createAssignment} style={{
        background: '#fff', border: '1px solid #E1EAE3',
        borderRadius: 14, padding: 16, marginBottom: 16,
      }}>
        <h3 style={{ color: '#174B35', fontSize: 16, margin: '0 0 14px' }}>
          Buat Penugasan Baru
        </h3>

        <label style={{ display: 'block', color: '#40564A', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
          Tanggal penggantian
        </label>
        <input
          type="date"
          required
          value={assignmentDate}
          onChange={event => setAssignmentDate(event.target.value)}
          style={{ ...inputStyle, marginBottom: 13 }}
        />

        <label style={{ display: 'block', color: '#40564A', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
          Jadwal kelas
        </label>
        <select
          required
          value={scheduleId}
          onChange={event => setScheduleId(event.target.value)}
          style={{ ...inputStyle, marginBottom: 13 }}
        >
          <option value="">Pilih jadwal kelas</option>
          {schedulesForDate.map(item => (
            <option key={item.id} value={item.id}>
              {item.class_name} — {item.subject_name} ({timeLabel(item.start_time)}–{timeLabel(item.end_time)})
            </option>
          ))}
        </select>

        {schedulesForDate.length === 0 && (
          <p style={{ color: '#9B332A', fontSize: 12, margin: '-5px 0 13px' }}>
            Tidak ada jadwal aktif pada hari dan tanggal yang dipilih.
          </p>
        )}

        {scheduleId && (() => {
          const selected = schedules.find(item => item.id === scheduleId)
          return selected ? (
            <div style={{
              background: '#F0F7F2', border: '1px solid #D5E8DA',
              borderRadius: 9, padding: 11, marginBottom: 13, fontSize: 12,
              color: '#40564A', lineHeight: 1.6,
            }}>
              <strong style={{ color: '#174B35' }}>Guru yang digantikan:</strong> {selected.teacher_name}<br />
              <strong style={{ color: '#174B35' }}>Hari:</strong> {dayNames[selected.day_of_week]}<br />
              <strong style={{ color: '#174B35' }}>Jam:</strong> {timeLabel(selected.start_time)}–{timeLabel(selected.end_time)}
            </div>
          ) : null
        })()}

        <label style={{ display: 'block', color: '#40564A', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
          Guru pengganti
        </label>
        <select
          required
          value={substituteId}
          onChange={event => setSubstituteId(event.target.value)}
          style={{ ...inputStyle, marginBottom: 13 }}
        >
          <option value="">Pilih guru pengganti</option>
          {teachers
            .filter(item => item.id !== schedules.find(row => row.id === scheduleId)?.teacher_id)
            .sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'))
            .map(item => (
              <option key={item.id} value={item.id}>{item.full_name}</option>
            ))}
        </select>

        <label style={{ display: 'block', color: '#40564A', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
          Catatan (opsional)
        </label>
        <textarea
          value={notes}
          onChange={event => setNotes(event.target.value)}
          rows={3}
          placeholder="Contoh: Guru asli berhalangan hadir"
          style={{ ...inputStyle, resize: 'vertical', marginBottom: 14 }}
        />

        <button
          type="submit"
          disabled={saving || loading || !scheduleId || !substituteId}
          style={{
            ...buttonStyle,
            width: '100%',
            opacity: saving || loading || !scheduleId || !substituteId ? 0.6 : 1,
          }}
        >
          {saving ? 'Menyimpan penugasan...' : 'Simpan Penugasan Guru Pengganti'}
        </button>
      </form>

      <section style={{
        background: '#fff', border: '1px solid #E1EAE3',
        borderRadius: 14, padding: 16,
      }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', gap: 10, marginBottom: 12,
        }}>
          <h3 style={{ color: '#174B35', fontSize: 16, margin: 0 }}>
            Riwayat Penugasan Kelas
          </h3>
          <button type="button" onClick={() => void loadData()} disabled={loading}
            style={{
              border: '1px solid #D7E3DA', borderRadius: 8,
              padding: '8px 10px', background: '#fff',
              color: '#087447', fontWeight: 700, cursor: 'pointer',
            }}>
            Muat Ulang
          </button>
        </div>

        {loading ? (
          <p style={{ color: '#64756A', fontSize: 13 }}>Memuat data penugasan...</p>
        ) : classAssignments.length === 0 ? (
          <p style={{ color: '#64756A', fontSize: 13 }}>
            Belum ada penugasan guru pengganti kelas.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {classAssignments.map(item => {
              const link = links.find(row => row.replacement_assignment_id === item.id)
              const schedule = link ? scheduleMap.get(link.student_class_teaching_schedule_id) : undefined
              const originalName = teacherMap.get(item.original_teacher_id) ?? 'Guru tidak ditemukan'
              const substituteName = teacherMap.get(item.substitute_teacher_id) ?? 'Guru tidak ditemukan'
              return (
                <article key={item.id} style={{
                  border: '1px solid #E1EAE3', borderRadius: 11, padding: 12,
                }}>
                  <div style={{
                    display: 'flex', justifyContent: 'space-between',
                    alignItems: 'flex-start', gap: 10,
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ color: '#174B35', fontSize: 14, display: 'block' }}>
                        {schedule ? `${schedule.class_name} · ${schedule.subject_name}` : item.subject_name ?? 'Jadwal kelas'}
                      </strong>
                      <span style={{ color: '#64756A', fontSize: 12 }}>
                        {item.assignment_date} · Sesi {item.session_number}
                        {schedule ? ` · ${timeLabel(schedule.start_time)}–${timeLabel(schedule.end_time)}` : ''}
                      </span>
                    </div>
                    <span style={{
                      flexShrink: 0, borderRadius: 20, padding: '4px 8px',
                      background: item.is_active ? '#EAF5ED' : '#F1F3F2',
                      color: item.is_active ? '#17613D' : '#68756D',
                      fontSize: 10, fontWeight: 800,
                    }}>
                      {item.is_active ? 'AKTIF' : 'DIBATALKAN'}
                    </span>
                  </div>
                  <div style={{ color: '#40564A', fontSize: 12, lineHeight: 1.7, marginTop: 8 }}>
                    <strong>Guru asli:</strong> {originalName}<br />
                    <strong>Guru pengganti:</strong> {substituteName}
                    {item.notes && <><br /><strong>Catatan:</strong> {item.notes}</>}
                  </div>
                  {item.is_active && (
                    <button
                      type="button"
                      onClick={() => void cancelAssignment(item.id)}
                      disabled={cancellingId === item.id}
                      style={{
                        marginTop: 10, border: '1px solid #E7C9C4',
                        borderRadius: 8, padding: '8px 11px',
                        background: '#fff', color: '#A33A32',
                        fontWeight: 700, cursor: 'pointer', fontSize: 12,
                      }}
                    >
                      {cancellingId === item.id ? 'Membatalkan...' : 'Batalkan Penugasan'}
                    </button>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}
