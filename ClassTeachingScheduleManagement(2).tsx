import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type AcademicYear = { id: string; name: string; start_date: string; end_date: string; is_active: boolean }
type Program = { id: string; program_name: string; is_active: boolean }
type StudentClass = { id: string; program_id: string; class_name: string; class_code: string; is_active: boolean }
type Subject = { id: string; subject_code: string; subject_name: string; description: string | null; is_active: boolean }
type ClassSubject = { id: string; academic_year_id: string; class_id: string; subject_id: string; subject_name_snapshot: string; display_order: number; is_active: boolean }
type Teacher = { id: string; employee_number: string | null; full_name: string }
type TeachingSchedule = { id: string; class_subject_id: string; teacher_id: string; day_of_week: number; start_time: string; end_time: string; effective_from: string; effective_until: string | null; is_active: boolean }
type ScheduleView = TeachingSchedule & { class_name: string; subject_name: string; teacher_name: string; employee_number: string | null }

const today = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const days = [{ value: 1, label: 'Senin' }, { value: 2, label: 'Selasa' }, { value: 3, label: 'Rabu' }, { value: 5, label: 'Jumat' }]
const inputStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #D7E3DA', borderRadius: 9, background: '#fff', color: '#26352D', fontSize: 14 }
const labelStyle: React.CSSProperties = { display: 'block', marginBottom: 6, color: '#40564A', fontSize: 12, fontWeight: 700 }
const primaryButton: React.CSSProperties = { border: 0, borderRadius: 9, padding: '11px 15px', background: '#087447', color: '#fff', fontWeight: 700, cursor: 'pointer' }
const secondaryButton: React.CSSProperties = { border: '1px solid #D7E3DA', borderRadius: 9, padding: '10px 14px', background: '#fff', color: '#40564A', fontWeight: 700, cursor: 'pointer' }

export default function ClassTeachingScheduleManagement() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [classes, setClasses] = useState<StudentClass[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [classSubjects, setClassSubjects] = useState<ClassSubject[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [schedules, setSchedules] = useState<TeachingSchedule[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [tab, setTab] = useState<'subjects' | 'class-subjects' | 'schedules'>('subjects')
  const [subjectCode, setSubjectCode] = useState('')
  const [subjectName, setSubjectName] = useState('')
  const [subjectDescription, setSubjectDescription] = useState('')
  const [editingSubjectId, setEditingSubjectId] = useState('')
  const [yearId, setYearId] = useState('')
  const [programId, setProgramId] = useState('')
  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [editingClassSubjectId, setEditingClassSubjectId] = useState('')
  const [editingClassSubjectName, setEditingClassSubjectName] = useState('')
  const [classSubjectId, setClassSubjectId] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [day, setDay] = useState('1')
  const [startTime, setStartTime] = useState('18:30')
  const [endTime, setEndTime] = useState('19:30')
  const [effectiveFrom, setEffectiveFrom] = useState(today())
  const [endingScheduleId, setEndingScheduleId] = useState('')
  const [effectiveUntil, setEffectiveUntil] = useState(today())
  const [editingScheduleId, setEditingScheduleId] = useState('')
  const [editStartTime, setEditStartTime] = useState('18:30')
  const [editEndTime, setEditEndTime] = useState('19:30')
  const [editEffectiveFrom, setEditEffectiveFrom] = useState(today())

  const activeYear = years.find(y => y.id === yearId)
  const filteredClasses = useMemo(() => classes.filter(c => c.is_active && (!programId || c.program_id === programId)), [classes, programId])
  const filteredClassSubjects = useMemo(() => classSubjects.filter(cs => cs.is_active && cs.academic_year_id === yearId && cs.class_id === classId), [classSubjects, yearId, classId])
  const className = (id: string) => classes.find(c => c.id === id)?.class_name ?? 'Kelas tidak ditemukan'
  const yearName = (id: string) => years.find(y => y.id === id)?.name ?? 'Tahun ajaran'
  const teacherName = (id: string) => teachers.find(t => t.id === id)?.full_name ?? 'Guru tidak ditemukan'

  async function loadData() {
    setLoading(true); setError('')
    const [yearsRes, programsRes, classesRes, subjectsRes, classSubjectsRes, teachersRes, usersRes, schedulesRes] = await Promise.all([
      supabase.from('academic_years').select('id,name,start_date,end_date,is_active').order('start_date', { ascending: false }),
      supabase.from('education_programs').select('id,program_name,is_active').order('display_order'),
      supabase.from('student_classes').select('id,program_id,class_name,class_code,is_active').order('class_name'),
      supabase.from('subjects').select('id,subject_code,subject_name,description,is_active').order('subject_name'),
      supabase.from('class_subjects').select('id,academic_year_id,class_id,subject_id,subject_name_snapshot,display_order,is_active').order('display_order'),
      supabase.from('teachers').select('id,employee_number').order('employee_number'),
      supabase.from('users').select('id,full_name'),
      supabase.from('student_class_teaching_schedules').select('id,class_subject_id,teacher_id,day_of_week,start_time,end_time,effective_from,effective_until,is_active').order('effective_from', { ascending: false }),
    ])
    const firstError = yearsRes.error || programsRes.error || classesRes.error || subjectsRes.error || classSubjectsRes.error || teachersRes.error || usersRes.error || schedulesRes.error
    if (firstError) { setError(`Gagal memuat data: ${firstError.message}`); setLoading(false); return }
    setYears((yearsRes.data ?? []) as AcademicYear[])
    setPrograms((programsRes.data ?? []) as Program[])
    setClasses((classesRes.data ?? []) as StudentClass[])
    setSubjects((subjectsRes.data ?? []) as Subject[])
    setClassSubjects((classSubjectsRes.data ?? []) as ClassSubject[])
    const userRows = (usersRes.data ?? []) as { id: string; full_name: string }[]
    const userNames = new Map(userRows.map(u => [u.id, u.full_name]))
    const teacherRows = (teachersRes.data ?? []) as { id: string; employee_number: string | null }[]
    setTeachers(teacherRows.map(t => ({ id: t.id, employee_number: t.employee_number, full_name: userNames.get(t.id) ?? 'Nama guru belum tersedia' })))
    setSchedules((schedulesRes.data ?? []) as TeachingSchedule[])
    const active = (yearsRes.data ?? []).find((y: AcademicYear) => y.is_active)
    if (active) setYearId(current => current || active.id)
    setLoading(false)
  }
  useEffect(() => { void loadData() }, [])

  async function saveSubject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('')
    const code = subjectCode.trim().toUpperCase(), name = subjectName.trim()
    if (!code || !name) { setError('Kode dan nama mata pelajaran wajib diisi.'); setSaving(false); return }
    const payload = { subject_code: code, subject_name: name, description: subjectDescription.trim() || null }
    const result = editingSubjectId ? await supabase.from('subjects').update(payload).eq('id', editingSubjectId) : await supabase.from('subjects').insert(payload)
    if (result.error) setError(`Gagal menyimpan mata pelajaran: ${result.error.message}`)
    else { setMessage(editingSubjectId ? 'Mata pelajaran berhasil diperbarui.' : 'Mata pelajaran berhasil ditambahkan.'); setSubjectCode(''); setSubjectName(''); setSubjectDescription(''); setEditingSubjectId(''); await loadData() }
    setSaving(false)
  }
  async function toggleSubject(item: Subject) {
    const result = await supabase.from('subjects').update({ is_active: !item.is_active }).eq('id', item.id)
    if (result.error) setError(`Gagal mengubah status: ${result.error.message}`)
    else { setMessage('Status mata pelajaran diperbarui.'); await loadData() }
  }
  async function addClassSubject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('')
    const subject = subjects.find(s => s.id === subjectId)
    if (!yearId || !classId || !subject) { setError('Tahun ajaran, kelas, dan mata pelajaran wajib dipilih.'); setSaving(false); return }
    const existing = classSubjects.find(cs => cs.academic_year_id === yearId && cs.class_id === classId && cs.subject_id === subjectId && cs.is_active)
    if (existing) { setError('Mata pelajaran tersebut sudah terdaftar pada kelas dan tahun ajaran ini.'); setSaving(false); return }
    const result = await supabase.from('class_subjects').insert({
      academic_year_id: yearId, class_id: classId, subject_id: subjectId, subject_name_snapshot: subject.subject_name,
      display_order: classSubjects.filter(cs => cs.academic_year_id === yearId && cs.class_id === classId).length + 1, is_active: true,
    })
    if (result.error) setError(`Gagal memasangkan mata pelajaran ke kelas: ${result.error.message}`)
    else { setMessage('Mata pelajaran berhasil ditambahkan ke kelas.'); setSubjectId(''); await loadData() }
    setSaving(false)
  }

  async function saveClassSubjectEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('')
    const current = classSubjects.find(cs => cs.id === editingClassSubjectId)
    const subject = subjects.find(s => s.id === subjectId)
    if (!current || !subject) { setError('Pilih mata pelajaran pengganti yang valid.'); setSaving(false); return }
    const duplicate = classSubjects.some(cs => cs.id !== current.id && cs.is_active && cs.academic_year_id === current.academic_year_id && cs.class_id === current.class_id && cs.subject_id === subject.id)
    if (duplicate) { setError('Mapel tersebut sudah terpasang pada kelas dan tahun ajaran ini.'); setSaving(false); return }
    // Ubah pasangan mapel pada baris yang sama. Karena belum ada absensi, jadwal terkait tetap tersambung.
    const result = await supabase.from('class_subjects').update({ subject_id: subject.id, subject_name_snapshot: subject.subject_name }).eq('id', current.id).select('id').maybeSingle()
    if (result.error) setError(`Gagal mengubah mapel kelas: ${result.error.message}`)
    else if (!result.data) setError('Tidak ada data yang berubah. Periksa hak akses Admin/Principal (RLS), lalu coba lagi.')
    else { setMessage(`Mapel kelas berhasil diubah menjadi ${subject.subject_name}.`); setEditingClassSubjectId(''); setEditingClassSubjectName(''); await loadData() }
    setSaving(false)
  }

  async function toggleClassSubject(item: ClassSubject) {
    setSaving(true); setError(''); setMessage('')
    const result = await supabase.from('class_subjects').update({ is_active: !item.is_active }).eq('id', item.id).select('id').maybeSingle()
    if (result.error) setError(`Gagal mengubah status mapel kelas: ${result.error.message}`)
    else if (!result.data) setError('Status tidak berubah. Periksa hak akses Admin/Principal (RLS).')
    else { setMessage(item.is_active ? 'Mapel dinonaktifkan dari kelas.' : 'Mapel diaktifkan kembali pada kelas.'); await loadData() }
    setSaving(false)
  }

  async function addSchedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('')
    if (!classSubjectId || !teacherId || !effectiveFrom || !startTime || !endTime) { setError('Semua data jadwal wajib diisi.'); setSaving(false); return }
    if (endTime <= startTime) { setError('Jam selesai harus lebih akhir daripada jam mulai.'); setSaving(false); return }
    if (activeYear && (effectiveFrom < activeYear.start_date || effectiveFrom > activeYear.end_date)) { setError('Tanggal mulai harus berada dalam rentang tahun ajaran yang dipilih.'); setSaving(false); return }
    const result = await supabase.from('student_class_teaching_schedules').insert({
      class_subject_id: classSubjectId, teacher_id: teacherId, day_of_week: Number(day), start_time: startTime, end_time: endTime,
      effective_from: effectiveFrom, effective_until: null, is_active: true,
    })
    if (result.error) setError(`Gagal menyimpan jadwal: ${result.error.message}`)
    else { setMessage('Jadwal mengajar kelas berhasil ditambahkan.'); await loadData() }
    setSaving(false)
  }

  function beginScheduleTimeEdit(item: TeachingSchedule) {
    setEditingScheduleId(item.id)
    setEditStartTime(item.start_time.slice(0, 5))
    setEditEndTime(item.end_time.slice(0, 5))
    setEditEffectiveFrom(today() > item.effective_from ? today() : item.effective_from)
    setError('')
    setMessage('')
  }

  async function saveScheduleTimeEdit(item: TeachingSchedule) {
    setError(''); setMessage('')
    if (!editEffectiveFrom || !editStartTime || !editEndTime) {
      setError('Jam mulai, jam selesai, dan tanggal mulai berlaku wajib diisi.')
      return
    }
    if (editEndTime <= editStartTime) {
      setError('Jam selesai harus lebih akhir daripada jam mulai.')
      return
    }
    if (editEffectiveFrom < item.effective_from) {
      setError('Tanggal mulai perubahan tidak boleh sebelum tanggal mulai jadwal lama.')
      return
    }
    if (item.effective_until && editEffectiveFrom > item.effective_until) {
      setError('Tanggal mulai perubahan tidak boleh melewati tanggal akhir jadwal lama.')
      return
    }
    if (editStartTime === item.start_time.slice(0, 5) && editEndTime === item.end_time.slice(0, 5)) {
      setError('Tidak ada perubahan jam yang perlu disimpan.')
      return
    }
    if (!window.confirm(`Simpan perubahan jam ${editStartTime}–${editEndTime} mulai ${editEffectiveFrom}? Jadwal lama tetap menjadi riwayat.`)) return

    setSaving(true)
    if (editEffectiveFrom === item.effective_from) {
      const updated = await supabase.from('student_class_teaching_schedules')
        .update({ start_time: editStartTime, end_time: editEndTime })
        .eq('id', item.id).select('id').maybeSingle()
      if (updated.error) setError(`Gagal mengubah jam jadwal: ${updated.error.message}`)
      else if (!updated.data) setError('Jam tidak berubah. Periksa hak akses Admin/Principal (RLS).')
      else {
        setMessage('Jam jadwal berhasil diperbarui.')
        setEditingScheduleId('')
        await loadData()
      }
      setSaving(false)
      return
    }

    const previousDay = new Date(`${editEffectiveFrom}T12:00:00`)
    previousDay.setDate(previousDay.getDate() - 1)
    const oldEndDate = `${previousDay.getFullYear()}-${String(previousDay.getMonth() + 1).padStart(2, '0')}-${String(previousDay.getDate()).padStart(2, '0')}`

    const inserted = await supabase.from('student_class_teaching_schedules').insert({
      class_subject_id: item.class_subject_id,
      teacher_id: item.teacher_id,
      day_of_week: item.day_of_week,
      start_time: editStartTime,
      end_time: editEndTime,
      effective_from: editEffectiveFrom,
      effective_until: item.effective_until,
      is_active: item.is_active,
    }).select('id').maybeSingle()

    if (inserted.error || !inserted.data) {
      setError(`Gagal membuat jadwal baru: ${inserted.error?.message ?? 'Data jadwal baru tidak berhasil dibuat.'}`)
      setSaving(false)
      return
    }

    const ended = await supabase.from('student_class_teaching_schedules')
      .update({ effective_until: oldEndDate })
      .eq('id', item.id).select('id').maybeSingle()

    if (ended.error || !ended.data) {
      const rollback = await supabase.from('student_class_teaching_schedules')
        .delete().eq('id', inserted.data.id).select('id').maybeSingle()
      setError(
        `Jadwal baru sudah dibuat, tetapi jadwal lama gagal diakhiri: ${ended.error?.message ?? 'Tidak ada baris yang diperbarui.'}` +
        (rollback.error || !rollback.data ? ' Penghapusan jadwal baru otomatis juga gagal. Mohon jangan ulangi dulu dan hubungi pengelola database.' : ' Perubahan baru dibatalkan otomatis.')
      )
      setSaving(false)
      return
    }

    setMessage(`Jam jadwal berhasil diubah mulai ${editEffectiveFrom}. Jadwal lama berakhir pada ${oldEndDate} dan tetap tersimpan sebagai riwayat.`)
    setEditingScheduleId('')
    await loadData()
    setSaving(false)
  }

  async function endSchedule(item: TeachingSchedule, selectedEndDate: string) {
    setError(''); setMessage('')
    if (!selectedEndDate) { setError('Pilih tanggal akhir jadwal terlebih dahulu.'); return }
    if (selectedEndDate < item.effective_from) { setError('Tanggal akhir tidak boleh sebelum tanggal mulai jadwal.'); return }
    if (!window.confirm(`Akhiri jadwal ini pada ${selectedEndDate}? Riwayat absensi santri tidak dihapus.`)) return
    setSaving(true)
    const result = await supabase.from('student_class_teaching_schedules')
      .update({ effective_until: selectedEndDate }).eq('id', item.id).select('id').maybeSingle()
    if (result.error) setError(`Gagal mengakhiri jadwal: ${result.error.message}`)
    else if (!result.data) setError('Jadwal tidak berubah. Kemungkinan akses database ditolak oleh kebijakan RLS atau jadwal tidak ditemukan. Pastikan Anda masuk sebagai Admin/Principal.')
    else { setMessage(`Jadwal berhasil diakhiri pada ${selectedEndDate}. Riwayat jadwal dan absensi tetap tersimpan.`); setEndingScheduleId(''); await loadData() }
    setSaving(false)
  }

  const scheduleViews: ScheduleView[] = schedules.map(s => {
    const cs = classSubjects.find(c => c.id === s.class_subject_id)
    const subject = subjects.find(x => x.id === cs?.subject_id)
    return { ...s, class_name: className(cs?.class_id ?? ''), subject_name: cs?.subject_name_snapshot || subject?.subject_name || 'Mapel',
      teacher_name: teacherName(s.teacher_id), employee_number: teachers.find(t => t.id === s.teacher_id)?.employee_number ?? null }
  })
  const current = scheduleViews.filter(s => s.is_active && s.effective_from <= today() && (!s.effective_until || s.effective_until >= today()))
  const future = scheduleViews.filter(s => s.is_active && s.effective_from > today())
  const history = scheduleViews.filter(s => s.effective_until && s.effective_until < today())

  return <section style={{ marginTop: 20, color: '#26352D' }}>
    <header style={{ background: 'linear-gradient(135deg,#075D39,#087447)', color: '#fff', borderRadius: 16, padding: '20px 18px', marginBottom: 16 }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.1, color: '#F3DFA8' }}>AKADEMIK SANTRI</div>
      <h2 style={{ margin: '5px 0', fontSize: 22 }}>Pengaturan Jadwal Mengajar Kelas</h2>
      <p style={{ margin: 0, color: '#E2F1E8', fontSize: 13, lineHeight: 1.5 }}>Atur mata pelajaran setiap kelas, guru pengampu, hari, jam, dan masa berlaku jadwal.</p>
    </header>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
      {([['subjects', 'Master Mapel'], ['class-subjects', 'Mapel per Kelas'], ['schedules', 'Jadwal Mengajar']] as const).map(([id, label]) =>
        <button key={id} type="button" onClick={() => { setTab(id); setError(''); setMessage('') }} style={{ ...secondaryButton, background: tab === id ? '#EAF3ED' : '#fff', borderColor: tab === id ? '#8CB99D' : '#D7E3DA', color: '#174B35' }}>{label}</button>)}
    </div>
    {message && <div role="status" style={{ background: '#EAF5ED', color: '#17613D', border: '1px solid #C8E4D0', padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13 }}>{message}</div>}
    {error && <div role="alert" style={{ background: '#FFF1EF', color: '#9B332A', border: '1px solid #F0CBC5', padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13 }}>{error}</div>}
    {loading ? <p style={{ color: '#718078' }}>Memuat data pengaturan...</p> : <>
      {tab === 'subjects' && <>
        <form onSubmit={saveSubject} style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, padding: 15, marginBottom: 14 }}>
          <h3 style={{ margin: '0 0 12px', color: '#174B35', fontSize: 16 }}>{editingSubjectId ? 'Ubah Mata Pelajaran' : 'Tambah Mata Pelajaran'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,190px),1fr))', gap: 10 }}>
            <label><span style={labelStyle}>Kode mapel *</span><input required value={subjectCode} onChange={e => setSubjectCode(e.target.value)} style={inputStyle} placeholder="Contoh: FIQIH" /></label>
            <label><span style={labelStyle}>Nama mata pelajaran *</span><input required value={subjectName} onChange={e => setSubjectName(e.target.value)} style={inputStyle} placeholder="Contoh: Fiqih" /></label>
          </div>
          <label style={{ display: 'block', marginTop: 10 }}><span style={labelStyle}>Keterangan (opsional)</span><textarea rows={2} value={subjectDescription} onChange={e => setSubjectDescription(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} /></label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <button disabled={saving} style={primaryButton}>{saving ? 'Menyimpan...' : editingSubjectId ? 'Simpan Perubahan' : 'Tambah Mapel'}</button>
            {editingSubjectId && <button type="button" style={secondaryButton} onClick={() => { setEditingSubjectId(''); setSubjectCode(''); setSubjectName(''); setSubjectDescription('') }}>Batal</button>}
          </div>
        </form>
        <div style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, overflow: 'hidden' }}>
          <div style={{ padding: 13, background: '#F0F6F1', color: '#315441', fontWeight: 700, fontSize: 13 }}>Daftar Mata Pelajaran ({subjects.length})</div>
          {subjects.length === 0 ? <p style={{ padding: 14, color: '#718078' }}>Belum ada mata pelajaran.</p> : subjects.map(s => <div key={s.id} style={{ padding: 13, borderTop: '1px solid #EDF1EE', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div><strong style={{ display: 'block', color: '#174B35', fontSize: 14 }}>{s.subject_name}</strong><span style={{ color: '#718078', fontSize: 11 }}>{s.subject_code} · {s.is_active ? 'Aktif' : 'Nonaktif'}</span></div>
            <div style={{ display: 'flex', gap: 7 }}>
              <button type="button" style={secondaryButton} onClick={() => { setEditingSubjectId(s.id); setSubjectCode(s.subject_code); setSubjectName(s.subject_name); setSubjectDescription(s.description ?? '') }}>Ubah</button>
              <button type="button" style={{ ...secondaryButton, color: s.is_active ? '#A33B32' : '#087447' }} onClick={() => void toggleSubject(s)}>{s.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
            </div>
          </div>)}
        </div>
      </>}

      {tab === 'class-subjects' && <>
        <form onSubmit={editingClassSubjectId ? saveClassSubjectEdit : addClassSubject} style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, padding: 15, marginBottom: 14 }}>
          <h3 style={{ margin: '0 0 12px', color: '#174B35', fontSize: 16 }}>{editingClassSubjectId ? 'Ganti Mapel pada Kelas' : 'Pasangkan Mapel ke Kelas'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,190px),1fr))', gap: 10 }}>
            <label><span style={labelStyle}>Tahun ajaran *</span><select required value={yearId} onChange={e => setYearId(e.target.value)} style={inputStyle}><option value="">Pilih tahun ajaran</option>{years.map(y => <option key={y.id} value={y.id}>{y.name}{y.is_active ? ' (Aktif)' : ''}</option>)}</select></label>
            <label><span style={labelStyle}>Program *</span><select required value={programId} onChange={e => { setProgramId(e.target.value); setClassId('') }} style={inputStyle}><option value="">Pilih program</option>{programs.filter(p => p.is_active).map(p => <option key={p.id} value={p.id}>{p.program_name}</option>)}</select></label>
            <label><span style={labelStyle}>Kelas *</span><select required value={classId} onChange={e => setClassId(e.target.value)} style={inputStyle}><option value="">Pilih kelas</option>{filteredClasses.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}</select></label>
            <label><span style={labelStyle}>{editingClassSubjectId ? 'Mapel pengganti *' : 'Mata pelajaran *'}</span><select required value={subjectId} onChange={e => setSubjectId(e.target.value)} style={inputStyle}><option value="">Pilih mata pelajaran</option>{subjects.filter(s => s.is_active).map(s => <option key={s.id} value={s.id}>{s.subject_name}</option>)}</select></label>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            <button disabled={saving} style={primaryButton}>{saving ? 'Menyimpan...' : editingClassSubjectId ? 'Simpan Perubahan Mapel' : 'Tambahkan Mapel ke Kelas'}</button>
            {editingClassSubjectId && <button type="button" style={secondaryButton} onClick={() => { setEditingClassSubjectId(''); setSubjectId(''); setEditingClassSubjectName('') }}>Batal</button>}
          </div>
        </form>
        <div style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, overflow: 'hidden' }}>
          <div style={{ padding: 13, background: '#F0F6F1', color: '#315441', fontWeight: 700, fontSize: 13 }}>Mapel yang Sudah Dipasangkan</div>
          {classSubjects.length === 0 ? <p style={{ padding: 14, color: '#718078' }}>Belum ada mapel per kelas.</p> : classSubjects.map(cs => <div key={cs.id} style={{ padding: 13, borderTop: '1px solid #EDF1EE', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div><strong style={{ color: '#174B35', fontSize: 13 }}>{cs.subject_name_snapshot}</strong><div style={{ marginTop: 4, color: '#718078', fontSize: 12 }}>{className(cs.class_id)} · {yearName(cs.academic_year_id)} · {cs.is_active ? 'Aktif' : 'Nonaktif'}</div></div>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              {cs.is_active && <button type="button" style={secondaryButton} onClick={() => { setEditingClassSubjectId(cs.id); setEditingClassSubjectName(cs.subject_id); setYearId(cs.academic_year_id); setClassId(cs.class_id); setSubjectId(cs.subject_id); setError(''); setMessage('') }}>Ubah Mapel</button>}
              <button type="button" disabled={saving} style={{ ...secondaryButton, color: cs.is_active ? '#A33B32' : '#087447' }} onClick={() => void toggleClassSubject(cs)}>{cs.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
            </div>
          </div>)}
        </div>
      </>}

      {tab === 'schedules' && <>
        <form onSubmit={addSchedule} style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, padding: 15, marginBottom: 14 }}>
          <h3 style={{ margin: '0 0 12px', color: '#174B35', fontSize: 16 }}>Tambah Jadwal Mengajar Kelas</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,190px),1fr))', gap: 10 }}>
            <label><span style={labelStyle}>Tahun ajaran *</span><select required value={yearId} onChange={e => { setYearId(e.target.value); setClassSubjectId('') }} style={inputStyle}><option value="">Pilih tahun ajaran</option>{years.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
            <label><span style={labelStyle}>Program *</span><select required value={programId} onChange={e => { setProgramId(e.target.value); setClassId(''); setClassSubjectId('') }} style={inputStyle}><option value="">Pilih program</option>{programs.filter(p => p.is_active).map(p => <option key={p.id} value={p.id}>{p.program_name}</option>)}</select></label>
            <label><span style={labelStyle}>Kelas *</span><select required value={classId} onChange={e => { setClassId(e.target.value); setClassSubjectId('') }} style={inputStyle}><option value="">Pilih kelas</option>{filteredClasses.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}</select></label>
            <label><span style={labelStyle}>Mapel *</span><select required value={classSubjectId} onChange={e => setClassSubjectId(e.target.value)} style={inputStyle}><option value="">Pilih mapel kelas</option>{filteredClassSubjects.map(cs => <option key={cs.id} value={cs.id}>{cs.subject_name_snapshot}</option>)}</select></label>
            <label><span style={labelStyle}>Guru pengampu *</span><select required value={teacherId} onChange={e => setTeacherId(e.target.value)} style={inputStyle}><option value="">Pilih guru</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.full_name}{t.employee_number ? ` · ${t.employee_number}` : ''}</option>)}</select></label>
            <label><span style={labelStyle}>Hari *</span><select value={day} onChange={e => setDay(e.target.value)} style={inputStyle}>{days.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}</select></label>
            <label><span style={labelStyle}>Jam mulai *</span><input type="time" required value={startTime} onChange={e => setStartTime(e.target.value)} style={inputStyle} /></label>
            <label><span style={labelStyle}>Jam selesai *</span><input type="time" required value={endTime} onChange={e => setEndTime(e.target.value)} style={inputStyle} /></label>
            <label><span style={labelStyle}>Mulai berlaku *</span><input type="date" required min={activeYear?.start_date} max={activeYear?.end_date} value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} style={inputStyle} /></label>
          </div>
          <button disabled={saving} style={{ ...primaryButton, marginTop: 12 }}>{saving ? 'Menyimpan...' : 'Simpan Jadwal'}</button>
        </form>
        <div style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, overflow: 'hidden' }}>
          <div style={{ padding: 13, background: '#F0F6F1', color: '#315441', fontWeight: 700, fontSize: 13 }}>Jadwal Aktif dan Akan Datang ({current.length + future.length})</div>
          {[...current, ...future].length === 0 ? <p style={{ padding: 14, color: '#718078' }}>Belum ada jadwal aktif.</p> : [...current, ...future].map(s => {
            const selectedEndDate = endingScheduleId === s.id ? effectiveUntil : today()
            return <div key={s.id} style={{ padding: 13, borderTop: '1px solid #EDF1EE' }}>
              <strong style={{ color: '#174B35', fontSize: 14 }}>{s.class_name} · {s.subject_name}</strong>
              <div style={{ marginTop: 5, color: '#40564A', fontSize: 13 }}>{s.teacher_name}{s.employee_number ? ` (${s.employee_number})` : ''}</div>
              <div style={{ marginTop: 4, color: '#718078', fontSize: 12 }}>{days.find(d => d.value === s.day_of_week)?.label} · {s.start_time.slice(0,5)}–{s.end_time.slice(0,5)}</div>
              <div style={{ marginTop: 4, color: '#718078', fontSize: 11 }}>Berlaku {s.effective_from}{s.effective_until ? ` sampai ${s.effective_until}` : ' dan seterusnya'}</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
                <label style={{ fontSize: 11, color: '#718078' }}>Akhiri pada <input type="date" min={s.effective_from} value={selectedEndDate} onChange={e => { setEndingScheduleId(s.id); setEffectiveUntil(e.target.value) }} style={{ ...inputStyle, width: 'auto', padding: '7px 9px', marginLeft: 5 }} /></label>
                <button type="button" disabled={saving} style={secondaryButton} onClick={() => beginScheduleTimeEdit(s)}>Ubah Jam</button>
                <button type="button" disabled={saving} style={{ ...secondaryButton, color: '#A33B32', opacity: saving ? 0.6 : 1 }} onClick={() => void endSchedule(s, selectedEndDate)}>{saving ? 'Memproses...' : 'Akhiri Jadwal'}</button>
              </div>
              {editingScheduleId === s.id && <div style={{ marginTop: 12, padding: 12, border: '1px solid #BFD9C8', background: '#F7FBF8', borderRadius: 10 }}>
                <strong style={{ display: 'block', color: '#174B35', fontSize: 13, marginBottom: 10 }}>Ubah Jam Mengajar</strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,150px),1fr))', gap: 9 }}>
                  <label><span style={labelStyle}>Jam mulai baru *</span><input type="time" value={editStartTime} onChange={e => setEditStartTime(e.target.value)} style={inputStyle} /></label>
                  <label><span style={labelStyle}>Jam selesai baru *</span><input type="time" value={editEndTime} onChange={e => setEditEndTime(e.target.value)} style={inputStyle} /></label>
                  <label><span style={labelStyle}>Mulai berlaku *</span><input type="date" min={s.effective_from} max={s.effective_until ?? undefined} value={editEffectiveFrom} onChange={e => setEditEffectiveFrom(e.target.value)} style={inputStyle} /></label>
                </div>
                <p style={{ color: '#718078', fontSize: 11, lineHeight: 1.5, margin: '9px 0' }}>Jadwal lama akan tetap tersimpan sampai sehari sebelum tanggal mulai perubahan. Jadwal baru memakai kelas, mapel, guru, dan hari yang sama.</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" disabled={saving} style={primaryButton} onClick={() => void saveScheduleTimeEdit(s)}>{saving ? 'Menyimpan...' : 'Simpan Perubahan Jam'}</button>
                  <button type="button" disabled={saving} style={secondaryButton} onClick={() => setEditingScheduleId('')}>Batal</button>
                </div>
              </div>}
            </div>
          })}
        </div>
        <div style={{ marginTop: 16, background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, overflow: 'hidden' }}>
          <div style={{ padding: 13, background: '#F0F6F1', color: '#315441', fontWeight: 700, fontSize: 13 }}>Riwayat Jadwal ({history.length})</div>
          {history.length === 0 ? <p style={{ padding: 14, color: '#718078' }}>Belum ada riwayat jadwal berakhir.</p> : history.map(s => <div key={s.id} style={{ padding: 13, borderTop: '1px solid #EDF1EE' }}>
            <strong style={{ color: '#52675A', fontSize: 13 }}>{s.class_name} · {s.subject_name}</strong>
            <div style={{ marginTop: 4, color: '#718078', fontSize: 12 }}>{s.teacher_name} · {days.find(d => d.value === s.day_of_week)?.label} · {s.start_time.slice(0,5)}–{s.end_time.slice(0,5)}</div>
            <div style={{ marginTop: 4, color: '#718078', fontSize: 11 }}>Periode {s.effective_from} sampai {s.effective_until ?? '—'}</div>
          </div>)}
        </div>
      </>}
    </>}
    <p style={{ marginTop: 14, color: '#829087', fontSize: 11, lineHeight: 1.5 }}>Catatan: mengakhiri jadwal tidak menghapus riwayat absensi santri. Untuk pergantian guru atau jam, akhiri jadwal lama lalu tambahkan jadwal baru dengan tanggal mulai berlaku yang sesuai.</p>
  </section>
}
