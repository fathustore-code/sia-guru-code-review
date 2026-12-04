import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Status = 'present' | 'permission' | 'sick' | 'alpha'
type Period = 'month' | 'quarter' | 'semester' | 'custom'
type Session = {
  id: string
  meeting_date: string
  teacher_id: string
  status: string
  student_class_teaching_schedule_id: string | null
  class_subject_schedule_id: string | null
  replacement_assignment_id: string | null
  started_at: string
  closed_at: string | null
  class_subject_id: string
  class_id: string
  class_name: string
  program_name: string
  subject_name: string
  academic_year_id: string | null
}
type RecordRow = {
  session_id: string
  student_id: string
  student_number: string
  full_name: string
  attendance_status: Status
  individual_note: string
}
type Summary = { present: number; alpha: number; permission: number; sick: number; total: number }
const statusLabels: Record<Status, string> = { present: 'Hadir', alpha: 'Alpha', permission: 'Izin', sick: 'Sakit' }
const statusColors: Record<Status, string> = { present: '#16834D', alpha: '#C3443D', permission: '#B7791F', sick: '#3478B8' }
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid #DCE5DF', borderRadius: 10, padding: '10px 11px', background: '#fff', fontSize: 13, color: '#26352D' }
const button: React.CSSProperties = { border: 0, borderRadius: 10, padding: '10px 13px', background: '#087447', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }
const panel: React.CSSProperties = { background: '#fff', border: '1px solid #E4EBE6', borderRadius: 14, padding: 14 }
const todayMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
const dateText = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const emptySummary = (): Summary => ({ present: 0, alpha: 0, permission: 0, sick: 0, total: 0 })

function addMonths(month: string, amount: number) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + amount, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
function monthStart(month: string) { return `${month}-01` }
function monthEnd(month: string) {
  const [y, m] = month.split('-').map(Number)
  return `${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
}
function countRecords(rows: RecordRow[]): Summary {
  const result = emptySummary()
  rows.forEach(row => {
    result[row.attendance_status] += 1
    result.total += 1
  })
  return result
}
function percent(value: number, total: number) {
  return total ? `${(value / total * 100).toFixed(1).replace('.', ',')}%` : '—'
}

export default function StudentAttendanceAdmin() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [records, setRecords] = useState<RecordRow[]>([])
  const [years, setYears] = useState<any[]>([])
  const [classes, setClasses] = useState<any[]>([])
  const [subjects, setSubjects] = useState<any[]>([])
  const [year, setYear] = useState('')
  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [period, setPeriod] = useState<Period>('quarter')
  const [anchorMonth, setAnchorMonth] = useState(todayMonth())
  const [from, setFrom] = useState(monthStart(addMonths(todayMonth(), -2)))
  const [to, setTo] = useState(monthEnd(todayMonth()))
  const [tab, setTab] = useState<'students' | 'subjects' | 'dates'>('students')
  const [selected, setSelected] = useState<Session | null>(null)
  const [detailRecords, setDetailRecords] = useState<RecordRow[]>([])
  const [original, setOriginal] = useState<RecordRow[]>([])
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const range = useMemo(() => {
    if (period === 'custom') return { from, to }
    if (period === 'month') return { from: monthStart(anchorMonth), to: monthEnd(anchorMonth) }
    const [y, m] = anchorMonth.split('-').map(Number)
    const startMonth = period === 'quarter' ? Math.floor((m - 1) / 3) * 3 + 1 : (m <= 6 ? 1 : 7)
    const endMonth = period === 'quarter' ? startMonth + 2 : startMonth + 5
    const start = `${y}-${String(startMonth).padStart(2, '0')}`
    const end = `${y}-${String(endMonth).padStart(2, '0')}`
    return { from: monthStart(start), to: monthEnd(end) }
  }, [period, anchorMonth, from, to])

  useEffect(() => { void loadFilters() }, [])
  useEffect(() => { void loadData() }, [range.from, range.to])

  async function loadFilters() {
    const [y, c, s] = await Promise.all([
      supabase.from('academic_years').select('id,name').order('start_date', { ascending: false }),
      supabase.from('student_classes').select('id,class_name,program_id').order('class_name'),
      supabase.from('class_subjects').select('id,class_id,academic_year_id,subject_name_snapshot').order('subject_name_snapshot')
    ])
    if (y.error || c.error || s.error) { setError('Gagal memuat filter data akademik.'); return }
    const programIds = [...new Set((c.data ?? []).map(x => x.program_id).filter(Boolean))]
    const { data: programs, error: programError } = programIds.length
      ? await supabase.from('education_programs').select('id,program_name').in('id', programIds)
      : { data: [] as any[], error: null }
    if (programError) { setError(`Gagal memuat program pendidikan: ${programError.message}`); return }
    const programMap = new Map((programs ?? []).map(x => [x.id, x.program_name]))
    setYears(y.data ?? [])
    setClasses((c.data ?? []).map(x => ({
      ...x,
      program_name: programMap.get(x.program_id) ?? 'Program belum ditentukan'
    })))
    setSubjects(s.data ?? [])
  }

  async function loadData() {
    setBusy(true); setError(''); setMessage('')
    let q = supabase.from('student_attendance_sessions')
      .select('id,meeting_date,teacher_id,status,student_class_teaching_schedule_id,class_subject_schedule_id,replacement_assignment_id,started_at,closed_at')
      .gte('meeting_date', range.from).lte('meeting_date', range.to)
      .order('meeting_date', { ascending: false }).limit(2000)
    const { data, error: sessionError } = await q
    if (sessionError) { setError(`Gagal memuat riwayat sesi: ${sessionError.message}`); setBusy(false); return }
    const rows = data ?? []
    if (!rows.length) { setSessions([]); setRecords([]); setBusy(false); return }

    const currentIds = [...new Set(rows.map(x => x.student_class_teaching_schedule_id).filter(Boolean))]
    const legacyIds = [...new Set(rows.map(x => x.class_subject_schedule_id).filter(Boolean))]
    const [current, legacy] = await Promise.all([
      currentIds.length ? supabase.from('student_class_teaching_schedules').select('id,class_subject_id').in('id', currentIds as string[]) : Promise.resolve({ data: [] as any[], error: null }),
      legacyIds.length ? supabase.from('class_subject_schedules').select('id,class_subject_id').in('id', legacyIds as string[]) : Promise.resolve({ data: [] as any[], error: null })
    ])
    if (current.error || legacy.error) { setError('Gagal menghubungkan sesi dengan jadwal kelas.'); setBusy(false); return }
    const scheduleMap = new Map([...(current.data ?? []), ...(legacy.data ?? [])].map(x => [x.id, x.class_subject_id]))
    const subjectIds = [...new Set([...scheduleMap.values()].filter(Boolean))]
    const { data: subjectRows, error: subjectError } = subjectIds.length
      ? await supabase.from('class_subjects').select('id,class_id,academic_year_id,subject_name_snapshot').in('id', subjectIds)
      : { data: [] as any[], error: null }
    if (subjectError) { setError('Gagal memuat informasi mata pelajaran.'); setBusy(false); return }
    const classIds = [...new Set((subjectRows ?? []).map(x => x.class_id))]
    const { data: classRows, error: classError } = classIds.length
      ? await supabase.from('student_classes').select('id,class_name,program_id').in('id', classIds)
      : { data: [] as any[], error: null }
    if (classError) { setError('Gagal memuat informasi kelas.'); setBusy(false); return }
    const programIds = [...new Set((classRows ?? []).map(x => x.program_id).filter(Boolean))]
    const { data: programRows, error: programError } = programIds.length
      ? await supabase.from('education_programs').select('id,program_name').in('id', programIds)
      : { data: [] as any[], error: null }
    if (programError) { setError(`Gagal memuat nama program pendidikan: ${programError.message}`); setBusy(false); return }
    const programMap = new Map((programRows ?? []).map(x => [x.id, x.program_name]))
    const subjectMap = new Map((subjectRows ?? []).map(x => [x.id, x]))
    const classMap = new Map((classRows ?? []).map(x => [x.id, x]))
    const mapped: Session[] = rows.map(x => {
      const subjectIdForSession = scheduleMap.get(x.student_class_teaching_schedule_id ?? x.class_subject_schedule_id ?? '') ?? ''
      const sub = subjectMap.get(subjectIdForSession)
      const cls = sub ? classMap.get(sub.class_id) : null
      return {
        ...x,
        class_subject_id: subjectIdForSession,
        class_id: cls?.id ?? '',
        class_name: cls?.class_name ?? 'Kelas tidak tersedia',
        program_name: cls ? (programMap.get(cls.program_id) ?? 'Program belum ditentukan') : 'Program tidak tersedia',
        subject_name: sub?.subject_name_snapshot ?? 'Mata pelajaran tidak tersedia',
        academic_year_id: sub?.academic_year_id ?? null
      }
    })
    setSessions(mapped)

    const sessionIds = mapped.map(x => x.id)
    const fetched: any[] = []
    for (let start = 0; start < sessionIds.length; start += 300) {
      const part = sessionIds.slice(start, start + 300)
      let page = 0
      while (true) {
        const { data: chunk, error: recordError } = await supabase.from('student_attendance_records')
          .select('session_id,student_id,attendance_status,individual_note')
          .in('session_id', part).range(page * 1000, page * 1000 + 999)
        if (recordError) { setError(`Gagal memuat rekap kehadiran: ${recordError.message}`); setBusy(false); return }
        fetched.push(...(chunk ?? []))
        if (!chunk || chunk.length < 1000) break
        page += 1
      }
    }
    const studentIds = [...new Set(fetched.map(x => x.student_id))]
    const studentRows: any[] = []
    for (let start = 0; start < studentIds.length; start += 500) {
      const part = studentIds.slice(start, start + 500)
      const { data: chunk, error: studentError } = await supabase.from('students').select('id,student_number,full_name').in('id', part)
      if (studentError) { setError(`Gagal memuat nama santri: ${studentError.message}`); setBusy(false); return }
      studentRows.push(...(chunk ?? []))
    }
    const studentMap = new Map(studentRows.map(x => [x.id, x]))
    setRecords(fetched.flatMap(x => {
      const student = studentMap.get(x.student_id)
      return student ? [{ session_id: x.session_id, student_id: student.id, student_number: student.student_number ?? '', full_name: student.full_name, attendance_status: x.attendance_status as Status, individual_note: x.individual_note ?? '' }] : []
    }).filter(x => ['present', 'alpha', 'permission', 'sick'].includes(x.attendance_status)))
    setBusy(false)
  }

  const filteredSessions = useMemo(() => sessions.filter(s =>
    (!year || s.academic_year_id === year) &&
    (!classId || s.class_id === classId) &&
    (!subjectId || s.class_subject_id === subjectId)
  ), [sessions, year, classId, subjectId])
  const sessionIds = useMemo(() => new Set(filteredSessions.map(s => s.id)), [filteredSessions])
  const filteredRecords = useMemo(() => records.filter(r => sessionIds.has(r.session_id)), [records, sessionIds])
  const overall = useMemo(() => countRecords(filteredRecords), [filteredRecords])

  const studentSummary = useMemo(() => {
    const map = new Map<string, RecordRow & Summary>()
    filteredRecords.forEach(r => {
      let item = map.get(r.student_id)
      if (!item) { item = { ...r, ...emptySummary() }; map.set(r.student_id, item) }
      item[r.attendance_status] += 1
      item.total += 1
    })
    return [...map.values()].sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'))
  }, [filteredRecords])

  const subjectSummary = useMemo(() => {
    const map = new Map<string, { key: string; class_name: string; program_name: string; subject_name: string; sessions: Set<string>; rows: RecordRow[] }>()
    filteredSessions.forEach(s => {
      const key = `${s.class_id}|${s.class_subject_id || s.class_name}|${s.subject_name}`
      if (!map.has(key)) map.set(key, { key, class_name: s.class_name, program_name: s.program_name, subject_name: s.subject_name, sessions: new Set(), rows: [] })
      map.get(key)!.sessions.add(s.id)
    })
    filteredRecords.forEach(r => {
      const session = filteredSessions.find(s => s.id === r.session_id)
      if (!session) return
      const key = `${session.class_id}|${session.class_subject_id || session.class_name}|${session.subject_name}`
      map.get(key)?.rows.push(r)
    })
    return [...map.values()].map(x => ({ ...x, summary: countRecords(x.rows) }))
      .sort((a, b) => `${a.program_name} ${a.class_name} ${a.subject_name}`.localeCompare(`${b.program_name} ${b.class_name} ${b.subject_name}`, 'id'))
  }, [filteredSessions, filteredRecords])

  const dailyGroups = useMemo(() => {
    const map = new Map<string, Session[]>()
    filteredSessions.forEach(s => { if (!map.has(s.meeting_date)) map.set(s.meeting_date, []); map.get(s.meeting_date)!.push(s) })
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [filteredSessions])

  const changed = useMemo(() => detailRecords.filter(x => {
    const old = original.find(y => y.student_id === x.student_id)
    return !old || old.attendance_status !== x.attendance_status || old.individual_note !== x.individual_note
  }), [detailRecords, original])

  async function openSession(session: Session) {
    setBusy(true); setSelected(session); setReason(''); setMessage(''); setError('')
    const { data, error: recordError } = await supabase.from('student_attendance_records')
      .select('student_id,attendance_status,individual_note').eq('session_id', session.id)
    if (recordError) { setError(`Gagal membaca detail absensi: ${recordError.message}`); setBusy(false); return }
    const ids = (data ?? []).map(x => x.student_id)
    const { data: students, error: studentError } = ids.length
      ? await supabase.from('students').select('id,student_number,full_name').in('id', ids)
      : { data: [] as any[], error: null }
    if (studentError) { setError(`Gagal memuat data santri: ${studentError.message}`); setBusy(false); return }
    const studentMap = new Map((students ?? []).map(x => [x.id, x]))
    const list: RecordRow[] = (data ?? []).flatMap(x => {
      const student = studentMap.get(x.student_id)
      return student ? [{ session_id: session.id, student_id: student.id, student_number: student.student_number ?? '', full_name: student.full_name, attendance_status: x.attendance_status as Status, individual_note: x.individual_note ?? '' }] : []
    })
    setDetailRecords(list); setOriginal(list.map(x => ({ ...x }))); setBusy(false)
  }

  function updateRecord(id: string, patch: Partial<RecordRow>) {
    setDetailRecords(rows => rows.map(x => x.student_id === id ? { ...x, ...patch } : x))
  }

  async function saveCorrection() {
    if (!selected || !changed.length) return
    if (!reason.trim()) { setError('Alasan koreksi wajib diisi sebelum menyimpan.'); return }
    setBusy(true); setError(''); setMessage('')
    const payload = changed.map(x => ({ student_id: x.student_id, attendance_status: x.attendance_status, individual_note: x.individual_note.trim() || null }))
    const { data, error: saveError } = await supabase.rpc('save_student_attendance_v1', {
      p_session_id: selected.id, p_records: payload, p_correction_reason: reason.trim()
    })
    if (saveError) { setError(`Koreksi gagal disimpan: ${saveError.message}`); setBusy(false); return }
    setOriginal(detailRecords.map(x => ({ ...x })))
    setReason('')
    setMessage(`Koreksi berhasil disimpan untuk ${data ?? payload.length} santri. Riwayat audit tercatat.`)
    await loadData()
    setBusy(false)
  }

  const tabs = [
    { id: 'students' as const, label: 'Per Santri' },
    { id: 'subjects' as const, label: 'Per Mapel' },
    { id: 'dates' as const, label: 'Per Tanggal' }
  ]

  return <section style={{ marginTop: 20, color: '#26352D' }}>
    <header style={{ background: 'linear-gradient(135deg,#075D39,#087447)', color: '#fff', padding: '18px 17px', borderRadius: 16, marginBottom: 13 }}>
      <div style={{ fontSize: 10, fontWeight: 800, color: '#F3DFA8', letterSpacing: 1.1 }}>ADMINISTRASI SANTRI</div>
      <h2 style={{ fontSize: 21, margin: '5px 0 4px' }}>Rekap Absensi Santri</h2>
      <p style={{ fontSize: 12, margin: 0, color: '#E2F1E8', lineHeight: 1.5 }}>Ringkasan kehadiran per periode, santri, mata pelajaran, dan tanggal.</p>
    </header>

    {error && <p role="alert" style={{ background: '#FFF1EF', color: '#9B332A', padding: 11, borderRadius: 10, fontSize: 12 }}>{error}</p>}
    {message && <p role="status" style={{ background: '#EAF5ED', color: '#17613D', padding: 11, borderRadius: 10, fontSize: 12 }}>{message}</p>}

    <section style={{ ...panel, marginBottom: 12 }}>
      <div style={{ fontSize: 14, fontWeight: 800, color: '#174B35', marginBottom: 10 }}>Atur Periode Rekap</div>
      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Jenis periode</label>
      <select value={period} onChange={e => setPeriod(e.target.value as Period)} style={{ ...input, marginBottom: 9 }}>
        <option value="month">Bulanan</option><option value="quarter">Tiga bulanan</option><option value="semester">Enam bulanan</option><option value="custom">Rentang tanggal khusus</option>
      </select>
      {period !== 'custom' ? <>
        <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>{period === 'month' ? 'Pilih bulan' : 'Pilih salah satu bulan dalam periode'}</label>
        <input type="month" value={anchorMonth} onChange={e => setAnchorMonth(e.target.value)} style={{ ...input, marginBottom: 9 }} />
      </> : <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 9 }}>
        <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Dari</label><input type="date" value={from} onChange={e => setFrom(e.target.value)} style={input} /></div>
        <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Sampai</label><input type="date" value={to} onChange={e => setTo(e.target.value)} style={input} /></div>
      </div>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Tahun akademik</label><select value={year} onChange={e => setYear(e.target.value)} style={input}><option value="">Semua tahun</option>{years.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
        <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Kelas / Program</label><select value={classId} onChange={e => { setClassId(e.target.value); setSubjectId('') }} style={input}><option value="">Semua kelas dan program</option>{classes.map(x => <option key={x.id} value={x.id}>{x.class_name} · {x.program_name}</option>)}</select></div>
      </div>
      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, margin: '9px 0 5px' }}>Mata pelajaran</label>
      <select value={subjectId} onChange={e => setSubjectId(e.target.value)} style={input}>
        <option value="">Semua mata pelajaran</option>
        {subjects.filter(x => !classId || x.class_id === classId).map(x => <option key={x.id} value={x.id}>{x.subject_name_snapshot}</option>)}
      </select>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 10 }}>
        <span style={{ fontSize: 11, color: '#718078' }}>{dateText(range.from)} – {dateText(range.to)}</span>
        <button type="button" onClick={() => void loadData()} disabled={busy} style={button}>{busy ? 'Memuat…' : 'Muat Ulang'}</button>
      </div>
    </section>

    <section style={{ ...panel, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <strong style={{ color: '#174B35', fontSize: 14 }}>Ringkasan Periode</strong>
        <span style={{ fontSize: 10, color: '#718078' }}>{filteredSessions.length} sesi</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
        {(['present', 'alpha', 'permission', 'sick'] as Status[]).map(status => <div key={status} style={{ background: '#F6F8F6', border: '1px solid #EDF1EE', borderRadius: 11, padding: 11 }}>
          <div style={{ color: '#718078', fontSize: 11 }}>{statusLabels[status]}</div>
          <div style={{ color: statusColors[status], fontSize: 24, lineHeight: 1.3, fontWeight: 800 }}>{overall[status].toLocaleString('id-ID')}</div>
          <div style={{ color: '#87948C', fontSize: 10 }}>catatan kehadiran</div>
        </div>)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 11, paddingTop: 10, borderTop: '1px solid #EDF1EE', fontSize: 12 }}>
        <span style={{ color: '#718078' }}>Total catatan santri</span><strong>{overall.total.toLocaleString('id-ID')}</strong>
      </div>
    </section>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 6, marginBottom: 10 }}>
      {tabs.map(item => <button type="button" key={item.id} onClick={() => setTab(item.id)} style={{ border: tab === item.id ? '1px solid #087447' : '1px solid #DCE5DF', background: tab === item.id ? '#EAF4ED' : '#fff', color: tab === item.id ? '#075D39' : '#607168', borderRadius: 10, padding: '10px 4px', fontSize: 12, fontWeight: 800 }}>{item.label}</button>)}
    </div>

    {tab === 'students' && <section style={panel}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <strong style={{ color: '#174B35', fontSize: 14 }}>Rekap Per Santri</strong><span style={{ color: '#718078', fontSize: 10 }}>{studentSummary.length} santri</span>
      </div>
      {studentSummary.length ? <div style={{ display: 'grid', gap: 8 }}>
        {studentSummary.map((s, index) => <article key={s.student_id} style={{ border: '1px solid #E8EEE9', borderRadius: 11, padding: 11 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
            <div style={{ minWidth: 0 }}><strong style={{ fontSize: 13, color: '#26352D' }}>{index + 1}. {s.full_name}</strong><div style={{ fontSize: 10, color: '#87948C', marginTop: 3 }}>{s.student_number || 'Nomor induk belum tersedia'}</div></div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}><strong style={{ color: '#087447', fontSize: 15 }}>{percent(s.present, s.total)}</strong><div style={{ color: '#87948C', fontSize: 9 }}>kehadiran</div></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 4, marginTop: 10 }}>
            {(['present', 'alpha', 'permission', 'sick'] as Status[]).map(status => <div key={status} style={{ background: '#F7F9F7', borderRadius: 8, padding: '7px 4px', textAlign: 'center' }}><strong style={{ display: 'block', color: statusColors[status], fontSize: 15 }}>{s[status]}</strong><span style={{ color: '#718078', fontSize: 9 }}>{statusLabels[status]}</span></div>)}
          </div>
          <div style={{ color: '#87948C', fontSize: 10, marginTop: 8 }}>Total {s.total} catatan absensi</div>
        </article>)}
      </div> : <p style={{ color: '#718078', fontSize: 12 }}>Belum ada catatan absensi pada periode dan filter ini.</p>}
    </section>}

    {tab === 'subjects' && <section style={panel}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}><strong style={{ color: '#174B35', fontSize: 14 }}>Rekap Per Mata Pelajaran</strong><span style={{ color: '#718078', fontSize: 10 }}>{subjectSummary.length} mapel/kelas</span></div>
      {subjectSummary.length ? <div style={{ display: 'grid', gap: 8 }}>
        {subjectSummary.map(item => <article key={item.key} style={{ border: '1px solid #E8EEE9', borderRadius: 11, padding: 11 }}>
          <strong style={{ color: '#174B35', fontSize: 13 }}>{item.subject_name}</strong><div style={{ color: '#718078', fontSize: 11, marginTop: 3 }}>{item.class_name} · {item.program_name} · {item.sessions.size} sesi</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 4, marginTop: 10 }}>
            {(['present', 'alpha', 'permission', 'sick'] as Status[]).map(status => <div key={status} style={{ background: '#F7F9F7', borderRadius: 8, padding: '7px 4px', textAlign: 'center' }}><strong style={{ display: 'block', color: statusColors[status], fontSize: 15 }}>{item.summary[status]}</strong><span style={{ color: '#718078', fontSize: 9 }}>{statusLabels[status]}</span></div>)}
          </div>
          <div style={{ color: '#87948C', fontSize: 10, marginTop: 8 }}>{item.summary.total} catatan kehadiran santri</div>
        </article>)}
      </div> : <p style={{ color: '#718078', fontSize: 12 }}>Belum ada rekap mata pelajaran pada periode ini.</p>}
    </section>}

    {tab === 'dates' && <section style={{ display: 'grid', gap: 9 }}>
      <div style={{ fontSize: 12, color: '#718078' }}>{filteredSessions.length} sesi ditemukan. Pilih sesi untuk melihat nama santri atau melakukan koreksi.</div>
      {dailyGroups.map(([date, daySessions]) => <article key={date} style={panel}>
        <strong style={{ color: '#174B35', fontSize: 13 }}>{dateText(date)}</strong>
        <div style={{ display: 'grid', gap: 7, marginTop: 9 }}>
          {daySessions.map(s => {
            const summary = countRecords(filteredRecords.filter(r => r.session_id === s.id))
            return <button type="button" key={s.id} onClick={() => void openSession(s)} style={{ textAlign: 'left', width: '100%', padding: 11, border: selected?.id === s.id ? '1px solid #087447' : '1px solid #E5ECE7', borderRadius: 10, background: selected?.id === s.id ? '#F0F7F1' : '#fff', color: '#26352D', cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}><strong style={{ fontSize: 12, color: '#174B35' }}>{s.class_name} · {s.program_name} · {s.subject_name}</strong><span style={{ fontSize: 10, color: '#718078' }}>{s.status === 'closed' ? 'Ditutup' : s.status}</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 3, marginTop: 9 }}>
                {(['present', 'alpha', 'permission', 'sick'] as Status[]).map(status => <div key={status} style={{ fontSize: 10, color: statusColors[status] }}>{statusLabels[status]} <strong>{summary[status]}</strong></div>)}
              </div>
              <div style={{ color: '#087447', fontSize: 10, fontWeight: 700, marginTop: 8 }}>Buka detail dan koreksi →</div>
            </button>
          })}
        </div>
      </article>)}
      {!dailyGroups.length && <div style={panel}><p style={{ color: '#718078', fontSize: 12 }}>Tidak ada sesi pada periode ini.</p></div>}
    </section>}

    {selected && <section style={{ ...panel, marginTop: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div><strong style={{ color: '#174B35', fontSize: 14 }}>Detail Absensi</strong><div style={{ color: '#718078', fontSize: 11, marginTop: 4 }}>{selected.class_name} · {selected.program_name} · {selected.subject_name}</div><div style={{ color: '#718078', fontSize: 11 }}>{dateText(selected.meeting_date)} · {detailRecords.length} santri</div></div>
        <button type="button" onClick={() => { setSelected(null); setDetailRecords([]); setOriginal([]) }} style={{ border: '1px solid #DCE5DF', background: '#fff', color: '#52645A', borderRadius: 8, padding: '7px 9px', fontSize: 11 }}>Tutup</button>
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
        {detailRecords.map((r, index) => <article key={r.student_id} style={{ border: '1px solid #E8EEE9', borderRadius: 10, padding: 10 }}>
          <strong style={{ fontSize: 12 }}>{index + 1}. {r.full_name}</strong><div style={{ fontSize: 10, color: '#87948C', margin: '3px 0 7px' }}>{r.student_number}</div>
          <select value={r.attendance_status} onChange={e => updateRecord(r.student_id, { attendance_status: e.target.value as Status })} style={{ ...input, marginBottom: 7 }}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <input value={r.individual_note} onChange={e => updateRecord(r.student_id, { individual_note: e.target.value })} placeholder="Catatan santri (opsional)" style={input} />
        </article>)}
      </div>
      {changed.length > 0 ? <div style={{ marginTop: 12 }}>
        <label style={{ display: 'block', fontSize: 11, fontWeight: 800, marginBottom: 5 }}>Alasan koreksi (wajib)</label>
        <textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Tuliskan alasan perubahan status atau catatan…" style={{ ...input, resize: 'vertical' }} />
        <button type="button" disabled={busy} onClick={() => void saveCorrection()} style={{ ...button, width: '100%', marginTop: 9 }}>{busy ? 'Menyimpan…' : `Simpan ${changed.length} Koreksi`}</button>
      </div> : <p style={{ fontSize: 11, color: '#718078', marginBottom: 0 }}>Tidak ada perubahan. Ubah status atau catatan untuk melakukan koreksi.</p>}
    </section>}
    {busy && <p style={{ color: '#718078', fontSize: 11, textAlign: 'center' }}>Memproses data absensi…</p>}
  </section>
}
