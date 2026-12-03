import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Status = 'present' | 'permission' | 'sick' | 'alpha'
type Session = {
  id: string
  meeting_date: string
  teacher_id: string
  status: string
  student_class_teaching_schedule_id: string | null
  class_subject_schedule_id: string | null
  class_subject_id: string
  class_id: string
  class_name: string
  subject_name: string
}
type AttendanceRow = {
  session_id: string
  student_id: string
  student_number: string
  full_name: string
  attendance_status: Status
}
type StudentLine = {
  student_id: string
  student_number: string
  full_name: string
  statuses: Record<string, Status | null>
  present: number
  permission: number
  sick: number
  alpha: number
}
type ReportGroup = {
  key: string
  class_name: string
  subject_name: string
  sessions: Session[]
  students: StudentLine[]
}
const labels: Record<Status, string> = { present: 'Hadir', permission: 'Izin', sick: 'Sakit', alpha: 'Alpha' }
const shortLabels: Record<Status, string> = { present: 'H', permission: 'I', sick: 'S', alpha: 'A' }
const inputStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid #DCE5DF', borderRadius: 10, padding: '10px 11px', background: '#fff', fontSize: 13, color: '#26352D' }
const panelStyle: React.CSSProperties = { background: '#fff', border: '1px solid #E4EBE6', borderRadius: 14, padding: 14 }
const buttonStyle: React.CSSProperties = { border: 0, borderRadius: 10, padding: '11px 13px', background: '#087447', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 12 }
const today = new Date()
const firstDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
const lastDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()).padStart(2, '0')}`
const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] as string))
const countStatus = (rows: StudentLine[], status: Status) => rows.reduce((sum, row) => sum + row[status], 0)

export default function StudentAttendanceHistory() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [records, setRecords] = useState<AttendanceRow[]>([])
  const [from, setFrom] = useState(firstDay(today))
  const [to, setTo] = useState(lastDay(today))
  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [classes, setClasses] = useState<{ id: string; class_name: string }[]>([])
  const [subjects, setSubjects] = useState<{ id: string; class_id: string; subject_name_snapshot: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { void loadHistory() }, [])

  async function loadHistory() {
    setBusy(true)
    setError('')
    const query = supabase.from('student_attendance_sessions')
      .select('id,meeting_date,teacher_id,status,student_class_teaching_schedule_id,class_subject_schedule_id')
      .gte('meeting_date', from).lte('meeting_date', to)
      .order('meeting_date', { ascending: true }).limit(2000)

    const { data: sessionRows, error: sessionError } = await query
    if (sessionError) {
      setError(`Gagal memuat riwayat: ${sessionError.message}`)
      setBusy(false)
      return
    }
    const rawSessions = sessionRows ?? []
    if (!rawSessions.length) {
      setSessions([])
      setRecords([])
      setClasses([])
      setSubjects([])
      setBusy(false)
      return
    }

    const currentIds = [...new Set(rawSessions.map(row => row.student_class_teaching_schedule_id).filter(Boolean))] as string[]
    const legacyIds = [...new Set(rawSessions.map(row => row.class_subject_schedule_id).filter(Boolean))] as string[]
    const [currentResult, legacyResult] = await Promise.all([
      currentIds.length ? supabase.from('student_class_teaching_schedules').select('id,class_subject_id').in('id', currentIds) : Promise.resolve({ data: [], error: null }),
      legacyIds.length ? supabase.from('class_subject_schedules').select('id,class_subject_id').in('id', legacyIds) : Promise.resolve({ data: [], error: null })
    ])
    if (currentResult.error || legacyResult.error) {
      setError('Gagal membaca hubungan sesi dengan jadwal kelas.')
      setBusy(false)
      return
    }
    const scheduleMap = new Map([...(currentResult.data ?? []), ...(legacyResult.data ?? [])].map(row => [row.id, row.class_subject_id]))
    const classSubjectIds = [...new Set(rawSessions.map(row => scheduleMap.get(row.student_class_teaching_schedule_id ?? row.class_subject_schedule_id ?? '')).filter(Boolean))] as string[]
    const { data: subjectRows, error: subjectError } = classSubjectIds.length
      ? await supabase.from('class_subjects').select('id,class_id,subject_name_snapshot').in('id', classSubjectIds)
      : { data: [], error: null }
    if (subjectError) {
      setError(`Gagal memuat mata pelajaran: ${subjectError.message}`)
      setBusy(false)
      return
    }
    const classIds = [...new Set((subjectRows ?? []).map(row => row.class_id))]
    const { data: classRows, error: classError } = classIds.length
      ? await supabase.from('student_classes').select('id,class_name').in('id', classIds)
      : { data: [], error: null }
    if (classError) {
      setError(`Gagal memuat kelas: ${classError.message}`)
      setBusy(false)
      return
    }
    const subjectMap = new Map((subjectRows ?? []).map(row => [row.id, row]))
    const classMap = new Map((classRows ?? []).map(row => [row.id, row]))
    const mappedSessions: Session[] = rawSessions.map(row => {
      const csId = scheduleMap.get(row.student_class_teaching_schedule_id ?? row.class_subject_schedule_id ?? '') ?? ''
      const subject = subjectMap.get(csId)
      const cls = subject ? classMap.get(subject.class_id) : null
      return {
        ...row,
        class_subject_id: csId,
        class_id: subject?.class_id ?? '',
        class_name: cls?.class_name ?? 'Kelas tidak tersedia',
        subject_name: subject?.subject_name_snapshot ?? 'Mata pelajaran tidak tersedia'
      }
    })
    setSessions(mappedSessions)
    setClasses((classRows ?? []).sort((a, b) => a.class_name.localeCompare(b.class_name, 'id')))
    setSubjects((subjectRows ?? []).sort((a, b) => a.subject_name_snapshot.localeCompare(b.subject_name_snapshot, 'id')))

    const ids = mappedSessions.map(row => row.id)
    const recordRows: any[] = []
    for (let start = 0; start < ids.length; start += 250) {
      const part = ids.slice(start, start + 250)
      const { data, error: recordsError } = await supabase.from('student_attendance_records')
        .select('session_id,student_id,attendance_status')
        .in('session_id', part)
      if (recordsError) {
        setError(`Gagal memuat catatan santri: ${recordsError.message}`)
        setBusy(false)
        return
      }
      recordRows.push(...(data ?? []))
    }
    const studentIds = [...new Set(recordRows.map(row => row.student_id))]
    const studentRows: any[] = []
    for (let start = 0; start < studentIds.length; start += 400) {
      const part = studentIds.slice(start, start + 400)
      const { data, error: studentsError } = await supabase.from('students')
        .select('id,student_number,full_name').in('id', part)
      if (studentsError) {
        setError(`Gagal memuat nama santri: ${studentsError.message}`)
        setBusy(false)
        return
      }
      studentRows.push(...(data ?? []))
    }
    const studentMap = new Map(studentRows.map(row => [row.id, row]))
    setRecords(recordRows.flatMap(row => {
      const student = studentMap.get(row.student_id)
      return student && ['present', 'permission', 'sick', 'alpha'].includes(row.attendance_status)
        ? [{ session_id: row.session_id, student_id: student.id, student_number: student.student_number ?? '', full_name: student.full_name, attendance_status: row.attendance_status as Status }]
        : []
    }))
    setBusy(false)
  }

  const filteredSessions = useMemo(() => sessions.filter(row =>
    (!classId || row.class_id === classId) &&
    (!subjectId || row.class_subject_id === subjectId)
  ), [sessions, classId, subjectId, classes])

  const reportGroups = useMemo<ReportGroup[]>(() => {
    const groups = new Map<string, { class_name: string; subject_name: string; sessions: Session[] }>()
    filteredSessions.forEach(session => {
      const key = `${session.class_subject_id || session.class_name}::${session.subject_name}`
      if (!groups.has(key)) groups.set(key, { class_name: session.class_name, subject_name: session.subject_name, sessions: [] })
      groups.get(key)!.sessions.push(session)
    })
    return [...groups.entries()].map(([key, group]) => {
      const groupSessionIds = new Set(group.sessions.map(session => session.id))
      const studentMap = new Map<string, StudentLine>()
      records.filter(record => groupSessionIds.has(record.session_id)).forEach(record => {
        let student = studentMap.get(record.student_id)
        if (!student) {
          student = { student_id: record.student_id, student_number: record.student_number, full_name: record.full_name, statuses: {}, present: 0, permission: 0, sick: 0, alpha: 0 }
          studentMap.set(record.student_id, student)
        }
        student.statuses[record.session_id] = record.attendance_status
        student[record.attendance_status] += 1
      })
      const students = [...studentMap.values()].sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'))
      return { key, class_name: group.class_name, subject_name: group.subject_name, sessions: group.sessions, students }
    }).sort((a, b) => `${a.class_name} ${a.subject_name}`.localeCompare(`${b.class_name} ${b.subject_name}`, 'id'))
  }, [filteredSessions, records])

  function buildReportHtml() {
    const sections = reportGroups.map(group => {
      const headerCells = group.sessions.map(session => `<th>${escapeHtml(dateLabel(session.meeting_date))}</th>`).join('')
      const studentRows = group.students.map((student, index) => `<tr>
        <td>${index + 1}</td><td>${escapeHtml(student.student_number)}</td><td class="name">${escapeHtml(student.full_name)}</td>
        ${group.sessions.map(session => {
          const status = student.statuses[session.id]
          return `<td class="status">${status ? escapeHtml(shortLabels[status]) : '—'}</td>`
        }).join('')}
        <td>${student.present}</td><td>${student.permission}</td><td>${student.sick}</td><td>${student.alpha}</td>
      </tr>`).join('')
      return `<section class="report-page">
        <h1>MADRASAH RIYADHUL ILMI</h1><h2>REKAP RIWAYAT ABSENSI SANTRI</h2>
        <p class="meta">${escapeHtml(group.class_name)} · ${escapeHtml(group.subject_name)}<br>Periode ${escapeHtml(dateLabel(from))} s.d. ${escapeHtml(dateLabel(to))}</p>
        <table><thead><tr><th>No.</th><th>No. Induk</th><th>Nama Santri</th>${headerCells}<th>Hadir</th><th>Izin</th><th>Sakit</th><th>Alpha</th></tr></thead>
        <tbody>${studentRows || `<tr><td colspan="${7 + group.sessions.length}">Belum ada catatan santri.</td></tr>`}</tbody></table>
        <div class="legend">Keterangan: H = Hadir · I = Izin · S = Sakit · A = Alpha</div>
        <div class="signature">Surakarta, ${escapeHtml(dateLabel(to))}<br>Guru Pengampu<br><br><br><strong>(........................................)</strong></div>
      </section>`
    }).join('')
    return `<!doctype html><html><head><meta charset="utf-8"><title>Rekap Absensi Santri</title>
      <style>
      @page{size:landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#18251e;margin:0}
      .report-page{page-break-after:always;padding:4mm 2mm}.report-page:last-child{page-break-after:auto}
      h1{text-align:center;font-size:17px;margin:0 0 4px;color:#075D39}h2{text-align:center;font-size:13px;margin:0 0 7px}
      .meta{text-align:center;font-size:10px;line-height:1.5;margin:0 0 12px}
      table{width:100%;border-collapse:collapse;font-size:9px}th,td{border:1px solid #7b8b80;padding:5px 4px;text-align:center}
      th{background:#eaf3ed;font-weight:700}.name{text-align:left;min-width:120px}.status{font-weight:700}
      .legend{font-size:9px;margin-top:7px}.signature{width:220px;margin:24px 25px 0 auto;text-align:center;font-size:10px;line-height:1.6}
      @media screen{body{background:#eef2ef}.report-page{background:white;margin:14px auto;padding:18px;max-width:1200px;overflow:auto;box-shadow:0 2px 12px #0001}}
      </style></head><body>${sections}</body></html>`
  }

  function downloadExcel() {
    if (!reportGroups.length) return
    const summaryRows = reportGroups.map(group => {
      const totals = (['present', 'permission', 'sick', 'alpha'] as Status[]).map(status => countStatus(group.students, status))
      return `<Row><Cell><Data ss:Type="String">${escapeHtml(group.class_name)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeHtml(group.subject_name)}</Data></Cell>
        <Cell><Data ss:Type="Number">${group.sessions.length}</Data></Cell>
        <Cell><Data ss:Type="Number">${group.students.length}</Data></Cell>
        ${totals.map(value => `<Cell><Data ss:Type="Number">${value}</Data></Cell>`).join('')}</Row>`
    }).join('')
    const summarySheet = `<Worksheet ss:Name="Rekap Kelas"><Table>
      <Row>${['Kelas', 'Mata Pelajaran', 'Jumlah Pertemuan', 'Jumlah Santri', 'Hadir', 'Izin', 'Sakit', 'Alpha'].map(value => `<Cell><Data ss:Type="String">${value}</Data></Cell>`).join('')}</Row>
      ${summaryRows}</Table></Worksheet>`
    const sheets = reportGroups.map((group, index) => {
      const rows = group.students.map((student, rowIndex) => `<Row>
        <Cell><Data ss:Type="Number">${rowIndex + 1}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeHtml(student.student_number)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeHtml(student.full_name)}</Data></Cell>
        ${group.sessions.map(session => `<Cell><Data ss:Type="String">${escapeHtml(student.statuses[session.id] ? labels[student.statuses[session.id] as Status] : '—')}</Data></Cell>`).join('')}
        <Cell><Data ss:Type="Number">${student.present}</Data></Cell><Cell><Data ss:Type="Number">${student.permission}</Data></Cell>
        <Cell><Data ss:Type="Number">${student.sick}</Data></Cell><Cell><Data ss:Type="Number">${student.alpha}</Data></Cell>
      </Row>`).join('')
      const columns = `<Row>${['No.', 'No. Induk', 'Nama Santri', ...group.sessions.map(s => dateLabel(s.meeting_date)), 'Hadir', 'Izin', 'Sakit', 'Alpha'].map(value => `<Cell><Data ss:Type="String">${escapeHtml(value)}</Data></Cell>`).join('')}</Row>`
      const sheetName = `Mapel ${index + 1}`.slice(0, 31)
      return `<Worksheet ss:Name="${sheetName}"><Table>${columns}${rows}</Table></Worksheet>`
    }).join('')
    const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${summarySheet}${sheets}</Workbook>`
    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `Rekap-Absensi-Santri-${from}-${to}.xls`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function downloadPdf() {
    if (!reportGroups.length) return
    const popup = window.open('', '_blank')
    if (!popup) {
      setError('Jendela cetak diblokir browser. Izinkan pop-up lalu tekan Unduh PDF kembali.')
      return
    }
    popup.document.open()
    popup.document.write(buildReportHtml())
    popup.document.close()
    popup.onload = () => {
      popup.focus()
      popup.print()
    }
  }

  const totalMeetings = reportGroups.reduce((sum, group) => sum + group.sessions.length, 0)
  const totalStudents = reportGroups.reduce((sum, group) => sum + group.students.length, 0)

  return <section style={{ marginTop: 20, color: '#26352D' }}>
    <header style={{ background: 'linear-gradient(135deg,#075D39,#087447)', color: '#fff', padding: '18px 17px', borderRadius: 16, marginBottom: 13 }}>
      <div style={{ fontSize: 10, fontWeight: 800, color: '#F3DFA8', letterSpacing: 1.1 }}>RUANG GURU</div>
      <h2 style={{ fontSize: 21, margin: '5px 0 4px' }}>Riwayat Absensi Santri</h2>
      <p style={{ fontSize: 12, margin: 0, color: '#E2F1E8', lineHeight: 1.5 }}>Rekap kelas dan mata pelajaran yang Anda ampu, termasuk sesi pengganti yang tercatat atas akun Anda.</p>
    </header>
    {error && <p role="alert" style={{ background: '#FFF1EF', color: '#9B332A', padding: 11, borderRadius: 10, fontSize: 12 }}>{error}</p>}
    <section style={{ ...panelStyle, marginBottom: 12 }}>
      <strong style={{ display: 'block', color: '#174B35', fontSize: 14, marginBottom: 10 }}>Filter Riwayat</strong>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Dari tanggal</label><input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} style={inputStyle} /></div>
        <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Sampai tanggal</label><input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} style={inputStyle} /></div>
      </div>
      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, margin: '10px 0 5px' }}>Kelas</label>
      <select value={classId} onChange={e => { setClassId(e.target.value); setSubjectId('') }} style={inputStyle}>
        <option value="">Semua kelas yang diajar</option>{classes.map(item => <option key={item.id} value={item.id}>{item.class_name}</option>)}
      </select>
      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, margin: '10px 0 5px' }}>Mata pelajaran</label>
      <select value={subjectId} onChange={e => setSubjectId(e.target.value)} style={inputStyle}>
        <option value="">Semua mata pelajaran</option>{subjects.filter(item => !classId || item.class_id === classId).map(item => <option key={item.id} value={item.id}>{item.subject_name_snapshot}</option>)}
      </select>
      <button type="button" onClick={() => void loadHistory()} disabled={busy} style={{ ...buttonStyle, width: '100%', marginTop: 12 }}>{busy ? 'Memuat riwayat…' : 'Terapkan Periode / Muat Ulang'}</button>
    </section>
    <section style={{ ...panelStyle, marginBottom: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 7 }}>
        <div style={{ background: '#F3F7F4', borderRadius: 10, padding: 10 }}><div style={{ fontSize: 10, color: '#718078' }}>Sesi mengajar</div><strong style={{ color: '#087447', fontSize: 21 }}>{totalMeetings}</strong></div>
        <div style={{ background: '#F3F7F4', borderRadius: 10, padding: 10 }}><div style={{ fontSize: 10, color: '#718078' }}>Kelompok mapel</div><strong style={{ color: '#087447', fontSize: 21 }}>{reportGroups.length}</strong></div>
        <div style={{ background: '#F3F7F4', borderRadius: 10, padding: 10 }}><div style={{ fontSize: 10, color: '#718078' }}>Data santri</div><strong style={{ color: '#087447', fontSize: 21 }}>{totalStudents}</strong></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
        <button type="button" disabled={!reportGroups.length || busy} onClick={downloadExcel} style={buttonStyle}>Unduh Excel</button>
        <button type="button" disabled={!reportGroups.length || busy} onClick={downloadPdf} style={{ ...buttonStyle, background: '#9A7130' }}>Unduh PDF</button>
      </div>
      <p style={{ color: '#718078', fontSize: 10, lineHeight: 1.5, margin: '9px 0 0' }}>Excel disimpan sebagai .xls yang dapat dibuka dan diolah di Microsoft Excel. PDF dibuat melalui dialog cetak; pilih “Simpan sebagai PDF”. Setiap kelas dan mata pelajaran dibuat terpisah.</p>
    </section>
    {busy && <p style={{ textAlign: 'center', color: '#718078', fontSize: 12 }}>Mengambil data absensi…</p>}
    {!busy && reportGroups.length === 0 && <section style={panelStyle}><p style={{ color: '#718078', fontSize: 12, margin: 0 }}>Belum ada sesi absensi santri pada periode dan filter ini.</p></section>}
    {reportGroups.map(group => <section key={group.key} style={{ ...panelStyle, marginBottom: 10 }}>
      <div style={{ fontSize: 10, color: '#9A7130', fontWeight: 800, letterSpacing: .5 }}>REKAP PER MATA PELAJARAN</div>
      <h3 style={{ margin: '4px 0', color: '#174B35', fontSize: 16 }}>{group.subject_name}</h3>
      <div style={{ color: '#718078', fontSize: 11 }}>{group.class_name} · {group.sessions.length} pertemuan</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 5, marginTop: 10 }}>
        {(['present', 'permission', 'sick', 'alpha'] as Status[]).map(status => <div key={status} style={{ background: '#F5F8F5', borderRadius: 8, padding: 7, textAlign: 'center' }}><strong style={{ display: 'block', color: '#087447', fontSize: 17 }}>{countStatus(group.students, status)}</strong><span style={{ color: '#718078', fontSize: 9 }}>{labels[status]}</span></div>)}
      </div>
      <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
        {group.sessions.map((session, index) => <div key={session.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: '1px solid #EDF1EE', paddingTop: 7, fontSize: 11 }}><span>{index + 1}. {dateLabel(session.meeting_date)}</span><span style={{ color: '#718078' }}>{records.filter(row => row.session_id === session.id).length} catatan</span></div>)}
      </div>
    </section>)}
  </section>
}
