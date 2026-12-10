import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Status = 'present' | 'permission' | 'sick' | 'alpha'
type Period = 'month' | 'quarter' | 'semester' | 'custom'
type Session = {
  id: string; meeting_date: string; teacher_id: string; status: string
  student_class_teaching_schedule_id: string | null; class_subject_schedule_id: string | null
  replacement_assignment_id: string | null; started_at: string; closed_at: string | null
  class_subject_id: string; class_id: string; class_name: string; program_name: string
  subject_name: string; academic_year_id: string | null
}
type RecordRow = { session_id: string; student_id: string; student_number: string; full_name: string; attendance_status: Status; individual_note: string }
type Summary = { present: number; alpha: number; permission: number; sick: number; total: number }
type ReportStudent = { student_id: string; student_number: string; full_name: string; statuses: Record<string, Status | null>; present: number; permission: number; sick: number; alpha: number }
type ReportGroup = { key: string; class_name: string; program_name: string; subject_name: string; sessions: Session[]; students: ReportStudent[] }

const labels: Record<Status, string> = { present: 'Hadir', permission: 'Izin', sick: 'Sakit', alpha: 'Alpha' }
const short: Record<Status, string> = { present: 'H', permission: 'I', sick: 'S', alpha: 'A' }
const colors: Record<Status, string> = { present: '#16834D', permission: '#B7791F', sick: '#3478B8', alpha: '#C3443D' }
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid #DCE5DF', borderRadius: 10, padding: '10px 11px', background: '#fff', fontSize: 13, color: '#26352D' }
const button: React.CSSProperties = { border: 0, borderRadius: 10, padding: '10px 13px', background: '#087447', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }
const panel: React.CSSProperties = { background: '#fff', border: '1px solid #E4EBE6', borderRadius: 14, padding: 14 }
const monthNow = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
const monthStart = (m: string) => `${m}-01`
const monthEnd = (m: string) => { const [y, n] = m.split('-').map(Number); return `${m}-${String(new Date(y, n, 0).getDate()).padStart(2, '0')}` }
const dateText = (v: string) => new Date(`${v}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const dateShort = (v: string) => new Date(`${v}T12:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
const empty = (): Summary => ({ present: 0, alpha: 0, permission: 0, sick: 0, total: 0 })
const count = (rows: RecordRow[]) => { const x = empty(); rows.forEach(r => { x[r.attendance_status]++; x.total++ }); return x }
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
const pct = (n: number, total: number) => total ? `${(n / total * 100).toFixed(1).replace('.', ',')}%` : '—'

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
  const [anchorMonth, setAnchorMonth] = useState(monthNow())
  const [from, setFrom] = useState(monthStart(monthNow()))
  const [to, setTo] = useState(monthEnd(monthNow()))
  const [tab, setTab] = useState<'students' | 'subjects' | 'dates'>('students')
  const [selected, setSelected] = useState<Session | null>(null)
  const [detail, setDetail] = useState<RecordRow[]>([])
  const [original, setOriginal] = useState<RecordRow[]>([])
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const range = useMemo(() => {
    if (period === 'custom') return { from, to }
    if (period === 'month') return { from: monthStart(anchorMonth), to: monthEnd(anchorMonth) }
    const [y, m] = anchorMonth.split('-').map(Number)
    const start = period === 'quarter' ? Math.floor((m - 1) / 3) * 3 + 1 : (m <= 6 ? 1 : 7)
    const end = period === 'quarter' ? start + 2 : start + 5
    const a = `${y}-${String(start).padStart(2, '0')}`, b = `${y}-${String(end).padStart(2, '0')}`
    return { from: monthStart(a), to: monthEnd(b) }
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
    const pids = [...new Set((c.data ?? []).map(x => x.program_id).filter(Boolean))]
    const { data: ps, error: pe } = pids.length ? await supabase.from('education_programs').select('id,program_name').in('id', pids) : { data: [], error: null }
    if (pe) { setError(`Gagal memuat program: ${pe.message}`); return }
    const pm = new Map((ps ?? []).map(x => [x.id, x.program_name]))
    setYears(y.data ?? [])
    setClasses((c.data ?? []).map(x => ({ ...x, program_name: pm.get(x.program_id) ?? 'Program belum ditentukan' })))
    setSubjects(s.data ?? [])
  }

  async function loadData() {
    setBusy(true); setError(''); setMessage('')
    const { data, error: se } = await supabase.from('student_attendance_sessions')
      .select('id,meeting_date,teacher_id,status,student_class_teaching_schedule_id,class_subject_schedule_id,replacement_assignment_id,started_at,closed_at')
      .gte('meeting_date', range.from).lte('meeting_date', range.to).order('meeting_date', { ascending: false }).limit(2000)
    if (se) { setError(`Gagal memuat riwayat sesi: ${se.message}`); setBusy(false); return }
    const rows = data ?? []
    if (!rows.length) { setSessions([]); setRecords([]); setBusy(false); return }
    const currentIds = [...new Set(rows.map(x => x.student_class_teaching_schedule_id).filter(Boolean))]
    const legacyIds = [...new Set(rows.map(x => x.class_subject_schedule_id).filter(Boolean))]
    const [cur, old] = await Promise.all([
      currentIds.length ? supabase.from('student_class_teaching_schedules').select('id,class_subject_id').in('id', currentIds as string[]) : Promise.resolve({ data: [], error: null }),
      legacyIds.length ? supabase.from('class_subject_schedules').select('id,class_subject_id').in('id', legacyIds as string[]) : Promise.resolve({ data: [], error: null })
    ])
    if (cur.error || old.error) { setError('Gagal menghubungkan sesi dengan jadwal kelas.'); setBusy(false); return }
    const scheduleMap = new Map([...(cur.data ?? []), ...(old.data ?? [])].map(x => [x.id, x.class_subject_id]))
    const subjectIds = [...new Set([...scheduleMap.values()].filter(Boolean))]
    const { data: subs, error: subErr } = subjectIds.length ? await supabase.from('class_subjects').select('id,class_id,academic_year_id,subject_name_snapshot').in('id', subjectIds) : { data: [], error: null }
    if (subErr) { setError('Gagal memuat mata pelajaran.'); setBusy(false); return }
    const classIds = [...new Set((subs ?? []).map(x => x.class_id))]
    const { data: cls, error: clsErr } = classIds.length ? await supabase.from('student_classes').select('id,class_name,program_id').in('id', classIds) : { data: [], error: null }
    if (clsErr) { setError('Gagal memuat kelas.'); setBusy(false); return }
    const programIds = [...new Set((cls ?? []).map(x => x.program_id).filter(Boolean))]
    const { data: progs, error: progErr } = programIds.length ? await supabase.from('education_programs').select('id,program_name').in('id', programIds) : { data: [], error: null }
    if (progErr) { setError(`Gagal memuat program: ${progErr.message}`); setBusy(false); return }
    const sm = new Map<string, any>((subs ?? []).map(x => [x.id, x])), cm = new Map<string, any>((cls ?? []).map(x => [x.id, x])), pm = new Map<string, string>((progs ?? []).map(x => [x.id, x.program_name]))
    const mapped: Session[] = rows.map(x => {
      const sid = scheduleMap.get(x.student_class_teaching_schedule_id ?? x.class_subject_schedule_id ?? '') ?? ''
      const sub = sm.get(sid), cl = sub ? cm.get(sub.class_id) : null
      return { ...x, class_subject_id: sid, class_id: cl?.id ?? '', class_name: cl?.class_name ?? 'Kelas tidak tersedia',
        program_name: cl ? pm.get(cl.program_id) ?? 'Program belum ditentukan' : 'Program tidak tersedia',
        subject_name: sub?.subject_name_snapshot ?? 'Mata pelajaran tidak tersedia', academic_year_id: sub?.academic_year_id ?? null }
    })
    setSessions(mapped)
    const fetched: any[] = []
    const ids = mapped.map(x => x.id)
    for (let i = 0; i < ids.length; i += 300) {
      const part = ids.slice(i, i + 300); let page = 0
      while (true) {
        const { data: chunk, error: re } = await supabase.from('student_attendance_records').select('session_id,student_id,attendance_status,individual_note').in('session_id', part).range(page * 1000, page * 1000 + 999)
        if (re) { setError(`Gagal memuat rekap kehadiran: ${re.message}`); setBusy(false); return }
        fetched.push(...(chunk ?? [])); if (!chunk || chunk.length < 1000) break; page++
      }
    }
    const studentIds = [...new Set(fetched.map(x => x.student_id))]
    const studentRows: any[] = []
    for (let i = 0; i < studentIds.length; i += 500) {
      const { data: chunk, error: ste } = await supabase.from('students').select('id,student_number,full_name').in('id', studentIds.slice(i, i + 500))
      if (ste) { setError(`Gagal memuat nama santri: ${ste.message}`); setBusy(false); return }
      studentRows.push(...(chunk ?? []))
    }
    const studentMap = new Map(studentRows.map(x => [x.id, x]))
    setRecords(fetched.flatMap(x => {
      const st = studentMap.get(x.student_id)
      return st && ['present', 'alpha', 'permission', 'sick'].includes(x.attendance_status)
        ? [{ session_id: x.session_id, student_id: st.id, student_number: st.student_number ?? '', full_name: st.full_name, attendance_status: x.attendance_status as Status, individual_note: x.individual_note ?? '' }]
        : []
    }))
    setBusy(false)
  }

  const filteredSessions = sessions.filter(s => (!year || s.academic_year_id === year) && (!classId || s.class_id === classId) && (!subjectId || s.class_subject_id === subjectId))
  const sessionSet = new Set(filteredSessions.map(s => s.id))
  const filteredRecords = records.filter(r => sessionSet.has(r.session_id))
  const overall = count(filteredRecords)
  const studentSummary = (() => {
    const map = new Map<string, RecordRow & Summary>()
    filteredRecords.forEach(r => { let x = map.get(r.student_id); if (!x) { x = { ...r, ...empty() }; map.set(r.student_id, x) }; x[r.attendance_status]++; x.total++ })
    return [...map.values()].sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'))
  })()
  const subjectSummary = (() => {
    const map = new Map<string, { key: string; class_name: string; program_name: string; subject_name: string; sessions: Set<string>; rows: RecordRow[] }>()
    filteredSessions.forEach(s => { const k = `${s.class_id}|${s.class_subject_id || s.class_name}|${s.subject_name}`; if (!map.has(k)) map.set(k, { key: k, class_name: s.class_name, program_name: s.program_name, subject_name: s.subject_name, sessions: new Set(), rows: [] }); map.get(k)!.sessions.add(s.id) })
    filteredRecords.forEach(r => { const s = filteredSessions.find(x => x.id === r.session_id); if (s) map.get(`${s.class_id}|${s.class_subject_id || s.class_name}|${s.subject_name}`)?.rows.push(r) })
    return [...map.values()].map(x => ({ ...x, summary: count(x.rows) })).sort((a, b) => `${a.program_name} ${a.class_name} ${a.subject_name}`.localeCompare(`${b.program_name} ${b.class_name} ${b.subject_name}`, 'id'))
  })()
  const dailyGroups = (() => { const m = new Map<string, Session[]>(); filteredSessions.forEach(s => { if (!m.has(s.meeting_date)) m.set(s.meeting_date, []); m.get(s.meeting_date)!.push(s) }); return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])) })()

  const reportGroups = useMemo<ReportGroup[]>(() => {
    const groups = new Map<string, { class_name: string; program_name: string; subject_name: string; sessions: Session[] }>()
    filteredSessions.forEach(s => { const k = `${s.class_id}|${s.class_subject_id || s.class_name}|${s.subject_name}`; if (!groups.has(k)) groups.set(k, { class_name: s.class_name, program_name: s.program_name, subject_name: s.subject_name, sessions: [] }); groups.get(k)!.sessions.push(s) })
    return [...groups.entries()].map(([key, g]) => {
      const ids = new Set(g.sessions.map(s => s.id)), students = new Map<string, ReportStudent>()
      filteredRecords.filter(r => ids.has(r.session_id)).forEach(r => {
        let st = students.get(r.student_id)
        if (!st) { st = { student_id: r.student_id, student_number: r.student_number, full_name: r.full_name, statuses: {}, present: 0, permission: 0, sick: 0, alpha: 0 }; students.set(r.student_id, st) }
        st.statuses[r.session_id] = r.attendance_status; st[r.attendance_status]++
      })
      return { key, ...g, sessions: [...g.sessions].sort((a, b) => a.meeting_date.localeCompare(b.meeting_date) || a.id.localeCompare(b.id)), students: [...students.values()].sort((a, b) => a.full_name.localeCompare(b.full_name, 'id')) }
    }).sort((a, b) => `${a.program_name} ${a.class_name} ${a.subject_name}`.localeCompare(`${b.program_name} ${b.class_name} ${b.subject_name}`, 'id'))
  }, [sessions, records, year, classId, subjectId, range.from, range.to])

  function dateHeaders(g: ReportGroup) {
    const totals = new Map<string, number>(), seen = new Map<string, number>()
    g.sessions.forEach(s => totals.set(s.meeting_date, (totals.get(s.meeting_date) ?? 0) + 1))
    return g.sessions.map(s => { const n = (seen.get(s.meeting_date) ?? 0) + 1; seen.set(s.meeting_date, n); return (totals.get(s.meeting_date) ?? 0) > 1 ? `${dateShort(s.meeting_date)} (${n})` : dateShort(s.meeting_date) })
  }

  function buildReportHtml() {
    const pages = reportGroups.map(g => {
      const body = g.students.map((st, i) => `<tr><td>${i + 1}</td><td>${esc(st.student_number)}</td><td class="name">${esc(st.full_name)}</td>${g.sessions.map(s => `<td>${st.statuses[s.id] ? esc(short[st.statuses[s.id] as Status]) : '—'}</td>`).join('')}<td>${st.present}</td><td>${st.permission}</td><td>${st.sick}</td><td>${st.alpha}</td></tr>`).join('')
      return `<section class="page"><h1>MADRASAH RIYADHUL ILMI</h1><h2>REKAP RIWAYAT ABSENSI SANTRI</h2><p class="meta"><b>${esc(g.program_name)} · ${esc(g.class_name)}</b><br>${esc(g.subject_name)}<br>Periode ${esc(dateText(range.from))} s.d. ${esc(dateText(range.to))}</p><table><thead><tr><th>No.</th><th>No. Induk</th><th>Nama Santri</th>${dateHeaders(g).map(d => `<th>${esc(d)}</th>`).join('')}<th>Hadir</th><th>Izin</th><th>Sakit</th><th>Alpha</th></tr></thead><tbody>${body || `<tr><td colspan="${7 + g.sessions.length}">Belum ada catatan santri.</td></tr>`}</tbody></table><p class="legend">Keterangan: H = Hadir · I = Izin · S = Sakit · A = Alpha · — = Tidak ada catatan status.</p><div class="sign">Surakarta, ${esc(dateText(range.to))}<br>Guru Pengampu<br><br><br><b>(........................................)</b></div></section>`
    }).join('')
    return `<!doctype html><html><head><meta charset="utf-8"><title>Rekap Absensi Santri</title><style>@page{size:landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#18251e;margin:0}.page{page-break-after:always;padding:4mm 2mm}.page:last-child{page-break-after:auto}h1,h2{text-align:center;margin:0 0 5px}h1{font-size:17px;color:#075D39}h2{font-size:13px}.meta{text-align:center;font-size:10px;line-height:1.5;margin:0 0 12px}table{width:100%;border-collapse:collapse;font-size:9px}th,td{border:1px solid #7b8b80;padding:5px 4px;text-align:center}th{background:#eaf3ed}.name{text-align:left;min-width:120px}.legend{font-size:9px;margin-top:7px}.sign{width:220px;margin:24px 25px 0 auto;text-align:center;font-size:10px;line-height:1.6}@media screen{body{background:#eef2ef}.page{background:white;margin:14px auto;padding:18px;max-width:1200px;overflow:auto;box-shadow:0 2px 12px #0001}}</style></head><body>${pages}</body></html>`
  }

  function downloadExcel() {
    if (!reportGroups.length) return
    const sheets = reportGroups.map((g, i) => {
      const headers = ['No.', 'No. Induk', 'Nama Santri', ...dateHeaders(g), 'Hadir', 'Izin', 'Sakit', 'Alpha']
      const info = `<Row><Cell><Data ss:Type="String">Program</Data></Cell><Cell ss:MergeAcross="1"><Data ss:Type="String">${esc(g.program_name)}</Data></Cell></Row><Row><Cell><Data ss:Type="String">Kelas</Data></Cell><Cell ss:MergeAcross="1"><Data ss:Type="String">${esc(g.class_name)}</Data></Cell></Row><Row><Cell><Data ss:Type="String">Mata Pelajaran</Data></Cell><Cell ss:MergeAcross="1"><Data ss:Type="String">${esc(g.subject_name)}</Data></Cell></Row><Row><Cell><Data ss:Type="String">Periode</Data></Cell><Cell ss:MergeAcross="1"><Data ss:Type="String">${esc(dateText(range.from))} s.d. ${esc(dateText(range.to))}</Data></Cell></Row>`
      const head = `<Row>${headers.map(h => `<Cell ss:StyleID="head"><Data ss:Type="String">${esc(h)}</Data></Cell>`).join('')}</Row>`
      const rows = g.students.map((st, n) => `<Row><Cell><Data ss:Type="Number">${n + 1}</Data></Cell><Cell><Data ss:Type="String">${esc(st.student_number)}</Data></Cell><Cell><Data ss:Type="String">${esc(st.full_name)}</Data></Cell>${g.sessions.map(s => `<Cell><Data ss:Type="String">${st.statuses[s.id] ? short[st.statuses[s.id] as Status] : '—'}</Data></Cell>`).join('')}<Cell><Data ss:Type="Number">${st.present}</Data></Cell><Cell><Data ss:Type="Number">${st.permission}</Data></Cell><Cell><Data ss:Type="Number">${st.sick}</Data></Cell><Cell><Data ss:Type="Number">${st.alpha}</Data></Cell></Row>`).join('')
      return `<Worksheet ss:Name="Kelas ${i + 1}"><Table>${info}${head}${rows}</Table></Worksheet>`
    }).join('')
    const xml = `<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="head"><Font ss:Bold="1"/><Interior ss:Color="#EAF3ED" ss:Pattern="Solid"/><Alignment ss:Horizontal="Center"/></Style></Styles>${sheets}</Workbook>`
    const blob = new Blob(['\ufeff', xml], { type: 'application/vnd.ms-excel;charset=utf-8' })
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href = url; a.download = `Rekap-Absensi-Santri-${range.from}-${range.to}.xls`; document.body.appendChild(a); a.click(); a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function downloadPdf() {
    if (!reportGroups.length) return
    const win = window.open('', '_blank')
    if (!win) { setError('Jendela cetak diblokir browser. Izinkan pop-up lalu tekan Unduh PDF kembali.'); return }
    win.document.open(); win.document.write(buildReportHtml()); win.document.close()
    win.onload = () => { win.focus(); win.print() }
  }

  const changed = detail.filter(x => {
    const old = original.find(y => y.student_id === x.student_id)
    return !old || old.attendance_status !== x.attendance_status || old.individual_note !== x.individual_note
  })

  async function openSession(session: Session) {
    setBusy(true); setSelected(session); setReason(''); setMessage(''); setError('')
    const { data, error: re } = await supabase.from('student_attendance_records').select('student_id,attendance_status,individual_note').eq('session_id', session.id)
    if (re) { setError(`Gagal membaca detail absensi: ${re.message}`); setBusy(false); return }
    const ids = (data ?? []).map(x => x.student_id)
    const { data: sts, error: ste } = ids.length ? await supabase.from('students').select('id,student_number,full_name').in('id', ids) : { data: [], error: null }
    if (ste) { setError(`Gagal memuat data santri: ${ste.message}`); setBusy(false); return }
    const sm = new Map<string, any>((sts ?? []).map(x => [x.id, x]))
    const list: RecordRow[] = (data ?? []).flatMap(x => { const st = sm.get(x.student_id); return st ? [{ session_id: session.id, student_id: st.id, student_number: st.student_number ?? '', full_name: st.full_name, attendance_status: x.attendance_status as Status, individual_note: x.individual_note ?? '' }] : [] })
    setDetail(list); setOriginal(list.map(x => ({ ...x }))); setBusy(false)
  }
  function updateRecord(id: string, patch: Partial<RecordRow>) { setDetail(rows => rows.map(x => x.student_id === id ? { ...x, ...patch } : x)) }
  async function saveCorrection() {
    if (!selected || !changed.length) return
    if (!reason.trim()) { setError('Alasan koreksi wajib diisi sebelum menyimpan.'); return }
    setBusy(true); setError(''); setMessage('')
    const payload = changed.map(x => ({ student_id: x.student_id, attendance_status: x.attendance_status, individual_note: x.individual_note.trim() || null }))
    const { data, error: saveError } = await supabase.rpc('save_student_attendance_v1', { p_session_id: selected.id, p_records: payload, p_correction_reason: reason.trim() })
    if (saveError) { setError(`Koreksi gagal disimpan: ${saveError.message}`); setBusy(false); return }
    setOriginal(detail.map(x => ({ ...x }))); setReason('')
    setMessage(`Koreksi berhasil disimpan untuk ${data ?? payload.length} santri. Riwayat audit tercatat.`)
    await loadData(); setBusy(false)
  }

  const tabs = [{ id: 'students' as const, label: 'Per Santri' }, { id: 'subjects' as const, label: 'Per Mapel' }, { id: 'dates' as const, label: 'Per Tanggal' }]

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
      {period !== 'custom' ? <><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>{period === 'month' ? 'Pilih bulan' : 'Pilih salah satu bulan dalam periode'}</label><input type="month" value={anchorMonth} onChange={e => setAnchorMonth(e.target.value)} style={{ ...input, marginBottom: 9 }} /></> :
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 9 }}>
          <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Dari</label><input type="date" value={from} onChange={e => setFrom(e.target.value)} style={input} /></div>
          <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Sampai</label><input type="date" value={to} onChange={e => setTo(e.target.value)} style={input} /></div>
        </div>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Tahun akademik</label><select value={year} onChange={e => setYear(e.target.value)} style={input}><option value="">Semua tahun</option>{years.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
        <div><label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 5 }}>Kelas / Program</label><select value={classId} onChange={e => { setClassId(e.target.value); setSubjectId('') }} style={input}><option value="">Semua kelas dan program</option>{classes.map(x => <option key={x.id} value={x.id}>{x.class_name} · {x.program_name}</option>)}</select></div>
      </div>
      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, margin: '9px 0 5px' }}>Mata pelajaran</label>
      <select value={subjectId} onChange={e => setSubjectId(e.target.value)} style={input}><option value="">Semua mata pelajaran</option>{subjects.filter(x => !classId || x.class_id === classId).map(x => <option key={x.id} value={x.id}>{x.subject_name_snapshot}</option>)}</select>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 10 }}><span style={{ fontSize: 11, color: '#718078' }}>{dateText(range.from)} – {dateText(range.to)}</span><button type="button" onClick={() => void loadData()} disabled={busy} style={button}>{busy ? 'Memuat…' : 'Muat Ulang'}</button></div>
    </section>

    <section style={{ ...panel, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}><strong style={{ color: '#174B35', fontSize: 14 }}>Ringkasan Periode</strong><span style={{ fontSize: 10, color: '#718078' }}>{filteredSessions.length} sesi</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
        {(['present', 'alpha', 'permission', 'sick'] as Status[]).map(s => <div key={s} style={{ background: '#F6F8F6', border: '1px solid #EDF1EE', borderRadius: 11, padding: 11 }}><div style={{ color: '#718078', fontSize: 11 }}>{labels[s]}</div><div style={{ color: colors[s], fontSize: 24, lineHeight: 1.3, fontWeight: 800 }}>{overall[s].toLocaleString('id-ID')}</div><div style={{ color: '#87948C', fontSize: 10 }}>catatan kehadiran</div></div>)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 11, paddingTop: 10, borderTop: '1px solid #EDF1EE', fontSize: 12 }}><span style={{ color: '#718078' }}>Total catatan santri</span><strong>{overall.total.toLocaleString('id-ID')}</strong></div>
    </section>

    <section style={{ ...panel, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div><strong style={{ color: '#174B35', fontSize: 14 }}>Unduh Laporan Riwayat</strong><div style={{ color: '#718078', fontSize: 10, marginTop: 3 }}>{reportGroups.reduce((n, g) => n + g.sessions.length, 0)} pertemuan · {reportGroups.reduce((n, g) => n + g.students.length, 0)} santri tercatat</div></div>
        <div style={{ display: 'flex', gap: 7 }}><button type="button" disabled={!reportGroups.length || busy} onClick={downloadExcel} style={button}>Unduh Excel</button><button type="button" disabled={!reportGroups.length || busy} onClick={downloadPdf} style={{ ...button, background: '#9A7130' }}>Unduh PDF</button></div>
      </div>
      <p style={{ color: '#718078', fontSize: 10, lineHeight: 1.5, margin: '9px 0 0' }}>Laporan mengikuti filter aktif dan dipisahkan per kelas serta mata pelajaran. Setiap kolom tanggal menunjukkan satu sesi absensi yang tercatat.</p>
    </section>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 6, marginBottom: 10 }}>
      {tabs.map(t => <button type="button" key={t.id} onClick={() => setTab(t.id)} style={{ border: tab === t.id ? '1px solid #087447' : '1px solid #DCE5DF', background: tab === t.id ? '#EAF4ED' : '#fff', color: tab === t.id ? '#075D39' : '#607168', borderRadius: 10, padding: '10px 4px', fontSize: 12, fontWeight: 800 }}>{t.label}</button>)}
    </div>
    {tab === 'students' && <section style={panel}><strong style={{ color: '#174B35', fontSize: 14 }}>Rekap Per Santri · {studentSummary.length} santri</strong>
      {studentSummary.length ? <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>{studentSummary.map((s, i) => <article key={s.student_id} style={{ border: '1px solid #E8EEE9', borderRadius: 11, padding: 11 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><div><strong style={{ fontSize: 13 }}>{i + 1}. {s.full_name}</strong><div style={{ fontSize: 10, color: '#87948C', marginTop: 3 }}>{s.student_number || 'Nomor induk belum tersedia'}</div></div><strong style={{ color: '#087447' }}>{pct(s.present, s.total)}</strong></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 4, marginTop: 10 }}>{(['present', 'alpha', 'permission', 'sick'] as Status[]).map(st => <div key={st} style={{ background: '#F7F9F7', borderRadius: 8, padding: 7, textAlign: 'center' }}><strong style={{ display: 'block', color: colors[st] }}>{s[st]}</strong><span style={{ color: '#718078', fontSize: 9 }}>{labels[st]}</span></div>)}</div>
        <div style={{ color: '#87948C', fontSize: 10, marginTop: 8 }}>Total {s.total} catatan absensi</div></article>)}</div> : <p style={{ color: '#718078', fontSize: 12 }}>Belum ada catatan absensi pada periode dan filter ini.</p>}
    </section>}
    {tab === 'subjects' && <section style={panel}><strong style={{ color: '#174B35', fontSize: 14 }}>Rekap Per Mata Pelajaran · {subjectSummary.length} mapel/kelas</strong>
      {subjectSummary.length ? <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>{subjectSummary.map(x => <article key={x.key} style={{ border: '1px solid #E8EEE9', borderRadius: 11, padding: 11 }}><strong style={{ color: '#174B35', fontSize: 13 }}>{x.subject_name}</strong><div style={{ color: '#718078', fontSize: 11, marginTop: 3 }}>{x.class_name} · {x.program_name} · {x.sessions.size} sesi</div><div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 4, marginTop: 10 }}>{(['present', 'alpha', 'permission', 'sick'] as Status[]).map(st => <div key={st} style={{ background: '#F7F9F7', borderRadius: 8, padding: 7, textAlign: 'center' }}><strong style={{ display: 'block', color: colors[st] }}>{x.summary[st]}</strong><span style={{ color: '#718078', fontSize: 9 }}>{labels[st]}</span></div>)}</div><div style={{ color: '#87948C', fontSize: 10, marginTop: 8 }}>{x.summary.total} catatan kehadiran santri</div></article>)}</div> : <p style={{ color: '#718078', fontSize: 12 }}>Belum ada rekap mata pelajaran pada periode ini.</p>}
    </section>}
    {tab === 'dates' && <section style={{ display: 'grid', gap: 9 }}><div style={{ fontSize: 12, color: '#718078' }}>{filteredSessions.length} sesi ditemukan. Pilih sesi untuk melihat nama santri atau melakukan koreksi.</div>
      {dailyGroups.map(([d, ss]) => <article key={d} style={panel}><strong style={{ color: '#174B35', fontSize: 13 }}>{dateText(d)}</strong><div style={{ display: 'grid', gap: 7, marginTop: 9 }}>{ss.map(s => { const sm = count(filteredRecords.filter(r => r.session_id === s.id)); return <button type="button" key={s.id} onClick={() => void openSession(s)} style={{ textAlign: 'left', width: '100%', padding: 11, border: selected?.id === s.id ? '1px solid #087447' : '1px solid #E5ECE7', borderRadius: 10, background: selected?.id === s.id ? '#F0F7F1' : '#fff', color: '#26352D', cursor: 'pointer' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}><strong style={{ fontSize: 12, color: '#174B35' }}>{s.class_name} · {s.program_name} · {s.subject_name}</strong><span style={{ fontSize: 10, color: '#718078' }}>{s.status === 'closed' ? 'Ditutup' : s.status}</span></div><div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 3, marginTop: 9 }}>{(['present', 'alpha', 'permission', 'sick'] as Status[]).map(st => <div key={st} style={{ fontSize: 10, color: colors[st] }}>{labels[st]} <strong>{sm[st]}</strong></div>)}</div><div style={{ color: '#087447', fontSize: 10, fontWeight: 700, marginTop: 8 }}>Buka detail dan koreksi →</div></button>})}</div></article>)}
      {!dailyGroups.length && <div style={panel}><p style={{ color: '#718078', fontSize: 12 }}>Tidak ada sesi pada periode ini.</p></div>}
    </section>}
    {selected && <section style={{ ...panel, marginTop: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}><div><strong style={{ color: '#174B35', fontSize: 14 }}>Detail Absensi</strong><div style={{ color: '#718078', fontSize: 11, marginTop: 4 }}>{selected.class_name} · {selected.program_name} · {selected.subject_name}</div><div style={{ color: '#718078', fontSize: 11 }}>{dateText(selected.meeting_date)} · {detail.length} santri</div></div><button type="button" onClick={() => { setSelected(null); setDetail([]); setOriginal([]) }} style={{ border: '1px solid #DCE5DF', background: '#fff', color: '#52645A', borderRadius: 8, padding: '7px 9px', fontSize: 11 }}>Tutup</button></div>
      <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>{detail.map((r, i) => <article key={r.student_id} style={{ border: '1px solid #E8EEE9', borderRadius: 10, padding: 10 }}><strong style={{ fontSize: 12 }}>{i + 1}. {r.full_name}</strong><div style={{ fontSize: 10, color: '#87948C', margin: '3px 0 7px' }}>{r.student_number}</div><select value={r.attendance_status} onChange={e => updateRecord(r.student_id, { attendance_status: e.target.value as Status })} style={{ ...input, marginBottom: 7 }}>{Object.entries(labels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><input value={r.individual_note} onChange={e => updateRecord(r.student_id, { individual_note: e.target.value })} placeholder="Catatan santri (opsional)" style={input} /></article>)}</div>
      {changed.length > 0 ? <div style={{ marginTop: 12 }}><label style={{ display: 'block', fontSize: 11, fontWeight: 800, marginBottom: 5 }}>Alasan koreksi (wajib)</label><textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Tuliskan alasan perubahan status atau catatan…" style={{ ...input, resize: 'vertical' }} /><button type="button" disabled={busy} onClick={() => void saveCorrection()} style={{ ...button, width: '100%', marginTop: 9 }}>{busy ? 'Menyimpan…' : `Simpan ${changed.length} Koreksi`}</button></div> : <p style={{ fontSize: 11, color: '#718078', marginBottom: 0 }}>Tidak ada perubahan. Ubah status atau catatan untuk melakukan koreksi.</p>}
    </section>}
    {busy && <p style={{ color: '#718078', fontSize: 11, textAlign: 'center' }}>Memproses data absensi…</p>}
  </section>
}
