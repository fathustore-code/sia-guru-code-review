import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Props = { role: 'admin' | 'principal' | 'teacher' }
type AcademicYear = { id: string; name: string; start_date: string; end_date: string; is_active: boolean }
type Semester = { id: string; academic_year_id: string; semester_number: number; semester_name: string; status: string; input_enabled: boolean; input_start_date: string | null; input_end_date: string | null }
type Program = { id: string; program_code: string; program_name: string; display_order: number; is_active: boolean }
type StudentClass = { id: string; program_id: string; class_code: string; class_name: string; level_order: number; is_active: boolean }
type Enrollment = { student_id: string; program_id: string; class_id: string; effective_from: string | null; effective_until: string | null; status: string }
type Student = { id: string; student_number: string | null; full_name: string; status: string }
type ClassSubject = { id: string; subject_name_snapshot: string; display_order: number; is_active: boolean }
type Component = { id: string; component_code: string; component_name: string; weight: number; is_required: boolean; display_order: number; is_active: boolean }
type Grade = { id: string; student_id: string; grading_component_id: string; score: number | null; teacher_note: string | null; status: string; teacher_id: string }
type Note = { id: string; student_id: string; note: string; status: string; teacher_id: string }
type QuranEvaluation = { id: string; student_id: string; hafalan: string | null; jilid: string | null; tahsin: string | null; makharijul_huruf: string | null; tajwid: string | null; evaluation_note: string | null; status: string; evaluator_teacher_id: string }
type QuranDraft = { hafalan: string; jilid: string; tahsin: string; makharijul_huruf: string; tajwid: string; evaluation_note: string }

const today = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const inputStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid #d7e3da', borderRadius: 9, padding: '9px 10px', background: '#fff', color: '#26352d', fontSize: 13 }
const labelStyle: React.CSSProperties = { display: 'block', color: '#40564a', fontSize: 12, fontWeight: 700, marginBottom: 5 }
const primaryButton: React.CSSProperties = { border: 0, borderRadius: 9, padding: '11px 16px', background: '#087447', color: '#fff', fontWeight: 800, cursor: 'pointer', fontSize: 13 }
const panelStyle: React.CSSProperties = { background: '#fff', border: '1px solid #e0e9e2', borderRadius: 14, padding: 15, marginBottom: 14 }
const emptyQuran = (): QuranDraft => ({ hafalan: '', jilid: '', tahsin: '', makharijul_huruf: '', tajwid: '', evaluation_note: '' })

export default function RaporModule({ role }: Props) {
  const manager = role === 'admin' || role === 'principal'
  const [userId, setUserId] = useState('')
  const [years, setYears] = useState<AcademicYear[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [classes, setClasses] = useState<StudentClass[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [subjects, setSubjects] = useState<ClassSubject[]>([])
  const [components, setComponents] = useState<Component[]>([])
  const [grades, setGrades] = useState<Record<string, Record<string, string>>>({})
  const [gradeNotes, setGradeNotes] = useState<Record<string, Record<string, string>>>({})
  const [developmentNotes, setDevelopmentNotes] = useState<Record<string, string>>({})
  const [quranDrafts, setQuranDrafts] = useState<Record<string, QuranDraft>>({})
  const [developmentNoteIds, setDevelopmentNoteIds] = useState<Record<string, string>>({})
  const [academicYearId, setAcademicYearId] = useState('')
  const [semesterId, setSemesterId] = useState('')
  const [programId, setProgramId] = useState('')
  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const activeYear = years.find(x => x.id === academicYearId)
  const selectedProgram = programs.find(x => x.id === programId)
  const selectedClass = classes.find(x => x.id === classId)
  const selectedSemester = semesters.find(x => x.id === semesterId)
  const selectedSubject = subjects.find(x => x.id === subjectId)
  const isQuranProgram = (selectedProgram?.program_code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '') === 'ALQURAN'
  const visibleStudents = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('id-ID')
    return students.filter(s => !term || s.full_name.toLocaleLowerCase('id-ID').includes(term) || (s.student_number ?? '').toLocaleLowerCase('id-ID').includes(term))
  }, [students, search])

  async function loadInitial() {
    setLoading(true); setError(''); setMessage('')
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError || !authData.user) { setError('Sesi pengguna tidak ditemukan. Silakan masuk kembali.'); setLoading(false); return }
    setUserId(authData.user.id)
    const [yearRes, semesterRes, programRes, classRes] = await Promise.all([
      supabase.from('academic_years').select('id,name,start_date,end_date,is_active').eq('is_active', true).order('start_date', { ascending: false }),
      supabase.from('academic_semesters').select('id,academic_year_id,semester_number,semester_name,status,input_enabled,input_start_date,input_end_date').eq('status', 'active').eq('input_enabled', true).order('semester_number'),
      supabase.from('education_programs').select('id,program_code,program_name,display_order,is_active').eq('is_active', true).order('display_order'),
      supabase.from('student_classes').select('id,program_id,class_code,class_name,level_order,is_active').eq('is_active', true).order('level_order'),
    ])
    const firstError = yearRes.error || semesterRes.error || programRes.error || classRes.error
    if (firstError) { setError(`Gagal memuat pengaturan rapor: ${firstError.message}`); setLoading(false); return }
    const yearData = (yearRes.data ?? []) as AcademicYear[]
    const semesterData = (semesterRes.data ?? []) as Semester[]
    setYears(yearData); setSemesters(semesterData); setPrograms((programRes.data ?? []) as Program[]); setClasses((classRes.data ?? []) as StudentClass[])
    const year = yearData[0]
    if (year) setAcademicYearId(year.id)
    const validSemester = semesterData.find(s => s.academic_year_id === year?.id && (!s.input_start_date || today() >= s.input_start_date) && (!s.input_end_date || today() <= s.input_end_date))
    if (validSemester) setSemesterId(validSemester.id)
    const firstProgram = (programRes.data ?? [])[0] as Program | undefined
    if (firstProgram) {
      setProgramId(firstProgram.id)
      const firstClass = ((classRes.data ?? []) as StudentClass[]).find(c => c.program_id === firstProgram.id)
      if (firstClass) setClassId(firstClass.id)
    }
    setLoading(false)
  }

  useEffect(() => { void loadInitial() }, [])

  useEffect(() => {
    if (!academicYearId) return
    const available = semesters.filter(s => s.academic_year_id === academicYearId && s.status === 'active' && s.input_enabled && (!s.input_start_date || today() >= s.input_start_date) && (!s.input_end_date || today() <= s.input_end_date))
    if (!available.some(s => s.id === semesterId)) setSemesterId(available[0]?.id ?? '')
  }, [academicYearId, semesters])

  useEffect(() => {
    const available = classes.filter(c => c.is_active && c.program_id === programId)
    if (!available.some(c => c.id === classId)) setClassId(available[0]?.id ?? '')
  }, [programId, classes])

  async function loadClassData() {
    if (!userId || !academicYearId || !programId || !classId) {
      setStudents([]); setSubjects([]); setComponents([])
      setGrades({}); setGradeNotes({}); setDevelopmentNotes({}); setDevelopmentNoteIds({}); setQuranDrafts({})
      return
    }
    setLoading(true); setError(''); setMessage('')
    const { data: enrollmentData, error: enrollmentError } = await supabase.from('student_class_enrollments')
      .select('student_id,program_id,class_id,effective_from,effective_until,status')
      .eq('academic_year_id', academicYearId).eq('program_id', programId).eq('class_id', classId).eq('status', 'active')
      .or(`effective_from.is.null,effective_from.lte.${today()}`)
      .or(`effective_until.is.null,effective_until.gte.${today()}`)
    if (enrollmentError) { setError(`Gagal memuat daftar penempatan santri: ${enrollmentError.message}`); setLoading(false); return }
    const studentIds = [...new Set((enrollmentData ?? []).map((e: Enrollment) => e.student_id))]
    const [studentRes, subjectRes] = await Promise.all([
      studentIds.length ? supabase.from('students').select('id,student_number,full_name,status').in('id', studentIds).eq('status', 'active').order('full_name') : Promise.resolve({ data: [], error: null }),
      supabase.from('class_subjects').select('id,subject_name_snapshot,display_order,is_active').eq('academic_year_id', academicYearId).eq('class_id', classId).eq('is_active', true).order('display_order'),
    ])
    if (studentRes.error || subjectRes.error) { setError(`Gagal memuat santri atau mata pelajaran: ${(studentRes.error || subjectRes.error)?.message}`); setLoading(false); return }
    const studentData = (studentRes.data ?? []) as Student[]
    const subjectData = (subjectRes.data ?? []) as ClassSubject[]
    setStudents(studentData); setSubjects(subjectData)
    const validIds = new Set(studentData.map(s => s.id))
    const { data: gradeComponents, error: componentError } = semesterId && subjectId && subjectData.some(s => s.id === subjectId)
      ? await supabase.from('grading_components').select('id,component_code,component_name,weight,is_required,display_order,is_active').eq('semester_id', semesterId).eq('class_subject_id', subjectId).eq('is_active', true).order('display_order')
      : { data: [], error: null }
    if (componentError) { setError(`Gagal memuat komponen penilaian: ${componentError.message}`); setLoading(false); return }
    const componentData = (gradeComponents ?? []) as Component[]
    setComponents(componentData)
    if (validIds.size && semesterId) {
      const [gradeRes, noteRes, quranRes] = await Promise.all([
        subjectId && componentData.length ? supabase.from('student_subject_grades').select('id,student_id,grading_component_id,score,teacher_note,status,teacher_id').eq('semester_id', semesterId).eq('class_subject_id', subjectId).in('student_id', [...validIds]) : Promise.resolve({ data: [], error: null }),
        supabase.from('student_development_notes').select('id,student_id,note,status,teacher_id').eq('semester_id', semesterId).eq('teacher_id', userId).in('student_id', [...validIds]),
        isQuranProgram ? supabase.from('student_quran_evaluations').select('id,student_id,hafalan,jilid,tahsin,makharijul_huruf,tajwid,evaluation_note,status,evaluator_teacher_id').eq('semester_id', semesterId).in('student_id', [...validIds]) : Promise.resolve({ data: [], error: null }),
      ])
      const dataError = gradeRes.error || noteRes.error || quranRes.error
      if (dataError) { setError(`Gagal memuat nilai yang sudah tersimpan: ${dataError.message}`); setLoading(false); return }
      const nextGrades: Record<string, Record<string, string>> = {}
      const nextGradeNotes: Record<string, Record<string, string>> = {}
      ;((gradeRes.data ?? []) as Grade[]).forEach(g => {
        if (!nextGrades[g.student_id]) nextGrades[g.student_id] = {}
        nextGrades[g.student_id][g.grading_component_id] = g.score === null ? '' : String(g.score)
        nextGradeNotes[g.student_id] ??= {}
        nextGradeNotes[g.student_id][g.grading_component_id] = g.teacher_note ?? ''
      })
      setGrades(nextGrades); setGradeNotes(nextGradeNotes)
      const nextNotes: Record<string, string> = {}; const nextNoteIds: Record<string, string> = {}
      ;((noteRes.data ?? []) as Note[]).forEach(n => { nextNotes[n.student_id] = n.note; nextNoteIds[n.student_id] = n.id })
      setDevelopmentNotes(nextNotes); setDevelopmentNoteIds(nextNoteIds)
      const nextQuran: Record<string, QuranDraft> = {}
      ;((quranRes.data ?? []) as QuranEvaluation[]).forEach(q => {
        nextQuran[q.student_id] = { hafalan: q.hafalan ?? '', jilid: q.jilid ?? '', tahsin: q.tahsin ?? '', makharijul_huruf: q.makharijul_huruf ?? '', tajwid: q.tajwid ?? '', evaluation_note: q.evaluation_note ?? '' }
      })
      setQuranDrafts(nextQuran)
    } else {
      setGrades({}); setGradeNotes({}); setDevelopmentNotes({}); setDevelopmentNoteIds({}); setQuranDrafts({})
    }
    setLoading(false)
  }

  useEffect(() => { void loadClassData() }, [userId, academicYearId, semesterId, programId, classId, subjectId, isQuranProgram])

  function setScore(studentId: string, componentId: string, value: string) {
    setGrades(prev => ({ ...prev, [studentId]: { ...(prev[studentId] ?? {}), [componentId]: value } }))
  }
  function setTeacherNote(studentId: string, componentId: string, value: string) {
    setGradeNotes(prev => ({ ...prev, [studentId]: { ...(prev[studentId] ?? {}), [componentId]: value } }))
  }
  function setQuranValue(studentId: string, key: keyof QuranDraft, value: string) {
    setQuranDrafts(prev => ({ ...prev, [studentId]: { ...(prev[studentId] ?? emptyQuran()), [key]: value } }))
  }

  async function saveAll() {
    if (!userId || !selectedSemester || !selectedSubject) { setError('Pilih semester dan mata pelajaran terlebih dahulu.'); return }
    if (!components.length) { setError('Komponen penilaian untuk mata pelajaran ini belum tersedia.'); return }
    setSaving(true); setError(''); setMessage('')
    let savedGrades = 0; let savedNotes = 0; let savedQuran = 0
    for (const student of students) {
      for (const component of components) {
        const raw = grades[student.id]?.[component.id] ?? ''
        if (raw.trim() === '') {
          if (component.is_required) { setError(`Nilai ${component.component_name} untuk ${student.full_name} wajib diisi.`); setSaving(false); return }
          continue
        }
        const score = Number(raw)
        if (!Number.isFinite(score) || score < 0 || score > 100) { setError(`Nilai ${component.component_name} untuk ${student.full_name} harus antara 0 sampai 100.`); setSaving(false); return }
      }
    }
    for (const student of students) {
      for (const component of components) {
        const raw = grades[student.id]?.[component.id] ?? ''
        if (raw.trim() === '') continue
        const payload = { student_id: student.id, semester_id: semesterId, class_subject_id: subjectId, grading_component_id: component.id, teacher_id: userId, score: Number(raw), teacher_note: gradeNotes[student.id]?.[component.id]?.trim() || null, status: 'draft' }
        const { error: saveError } = await supabase.from('student_subject_grades').upsert(payload, { onConflict: 'student_id,grading_component_id' })
        if (saveError) { setError(`Gagal menyimpan nilai ${student.full_name} — ${component.component_name}: ${saveError.message}`); setSaving(false); return }
        savedGrades++
      }
      const note = developmentNotes[student.id]?.trim() ?? ''
      if (note) {
        const existingId = developmentNoteIds[student.id]
        const result = existingId
          ? await supabase.from('student_development_notes').update({ note, status: 'draft', updated_at: new Date().toISOString() }).eq('id', existingId)
          : await supabase.from('student_development_notes').insert({ student_id: student.id, semester_id: semesterId, teacher_id: userId, note, status: 'draft' })
        if (result.error) { setError(`Gagal menyimpan catatan ${student.full_name}: ${result.error.message}`); setSaving(false); return }
        savedNotes++
      }
      if (isQuranProgram) {
        const q = quranDrafts[student.id] ?? emptyQuran()
        const hasQuran = Object.values(q).some(v => v.trim() !== '')
        if (hasQuran) {
          const payload = { student_id: student.id, semester_id: semesterId, evaluator_teacher_id: userId, hafalan: q.hafalan.trim() || null, jilid: q.jilid.trim() || null, tahsin: q.tahsin.trim() || null, makharijul_huruf: q.makharijul_huruf.trim() || null, tajwid: q.tajwid.trim() || null, evaluation_note: q.evaluation_note.trim() || null, status: 'draft' }
          const { error: qError } = await supabase.from('student_quran_evaluations').upsert(payload, { onConflict: 'student_id,semester_id' })
          if (qError) { setError(`Gagal menyimpan evaluasi Al-Qur’an ${student.full_name}: ${qError.message}`); setSaving(false); return }
          savedQuran++
        }
      }
    }
    setMessage(`Tersimpan sebagai draf. Nilai: ${savedGrades}, catatan guru: ${savedNotes}${isQuranProgram ? `, evaluasi Al-Qur’an: ${savedQuran}` : ''}.`)
    await loadClassData()
    setSaving(false)
  }

  if (manager) return (
    <main style={{ marginTop: 18, color: '#20352a' }}>
      <section style={{ padding: 18, borderRadius: 16, marginBottom: 16, background: 'linear-gradient(130deg,#075b3a,#0a7650)', border: '1px solid #c5a04b', color: '#fff' }}>
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, color: '#f4dfaa' }}>MODUL AKADEMIK • SIA GURU</div>
        <h2 style={{ margin: '7px 0', fontSize: 22 }}>Pengelolaan Penilaian & Rapor</h2>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#e3f1e8' }}>Ruang Admin/Principal untuk memantau kesiapan data penilaian santri.</p>
      </section>
      <section style={panelStyle}>
        <h3 style={{ marginTop: 0, color: '#075b3a' }}>Panel Admin & Principal</h3>
        <p style={{ color: '#5f6f64', fontSize: 13, lineHeight: 1.6, marginBottom: 0 }}>
          Halaman ini dipisahkan dari Input Nilai Guru. Desain dan pratinjau rapor tersedia melalui menu khusus “Desain Rapor”.
          Pemeriksaan, persetujuan, dan penerbitan rapor belum diaktifkan pada modul ini.
        </p>
      </section>
    </main>
  )

  return (
    <main style={{ marginTop: 18, color: '#20352a' }}>
      <section style={{ padding: 18, borderRadius: 16, marginBottom: 14, background: 'linear-gradient(130deg,#075b3a,#0a7650)', border: '1px solid #c5a04b', color: '#fff' }}>
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, color: '#f4dfaa' }}>MODUL AKADEMIK • SIA GURU</div>
        <h2 style={{ margin: '7px 0', fontSize: 22 }}>Input Nilai & Rapor Santri</h2>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#e3f1e8' }}>Pilih program, kelas, semester, dan mata pelajaran untuk mengisi nilai santri. Semua perubahan disimpan sebagai draf.</p>
      </section>
      {error && <div role="alert" style={{ ...panelStyle, borderColor: '#efc2bd', background: '#fff7f6', color: '#9d3028', fontSize: 13 }}>{error}</div>}
      {message && <div role="status" style={{ ...panelStyle, borderColor: '#b9ddc7', background: '#f3fbf5', color: '#17633d', fontSize: 13 }}>{message}</div>}
      <section style={panelStyle}>
        <h3 style={{ margin: '0 0 13px', color: '#075b3a', fontSize: 16 }}>1. Pilih Periode dan Kelas</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 11 }}>
          <div><label style={labelStyle}>Tahun Akademik</label><select value={academicYearId} onChange={e => setAcademicYearId(e.target.value)} style={inputStyle}><option value="">Pilih tahun akademik</option>{years.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}</select></div>
          <div><label style={labelStyle}>Semester Aktif</label><select value={semesterId} onChange={e => setSemesterId(e.target.value)} style={inputStyle}><option value="">Pilih semester</option>{semesters.filter(s => s.academic_year_id === academicYearId && s.input_enabled && (!s.input_start_date || today() >= s.input_start_date) && (!s.input_end_date || today() <= s.input_end_date)).map(s => <option key={s.id} value={s.id}>{s.semester_name || `Semester ${s.semester_number}`}</option>)}</select></div>
          <div><label style={labelStyle}>Program</label><select value={programId} onChange={e => { setProgramId(e.target.value); setSubjectId('') }} style={inputStyle}><option value="">Pilih program</option>{programs.map(p => <option key={p.id} value={p.id}>{p.program_name}</option>)}</select></div>
          <div><label style={labelStyle}>Kelas</label><select value={classId} onChange={e => { setClassId(e.target.value); setSubjectId('') }} style={inputStyle}><option value="">Pilih kelas</option>{classes.filter(c => c.program_id === programId).map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}</select></div>
          <div><label style={labelStyle}>Mata Pelajaran</label><select value={subjectId} onChange={e => setSubjectId(e.target.value)} style={inputStyle}><option value="">Pilih mata pelajaran</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.subject_name_snapshot}</option>)}</select></div>
        </div>
        {selectedSemester && <p style={{ margin: '10px 0 0', color: '#64756a', fontSize: 11 }}>Periode input mengikuti pengaturan semester yang aktif.</p>}
      </section>
      {loading && <section style={panelStyle}>Memuat daftar santri dan data penilaian...</section>}
      {!loading && (!programId || !classId) && <section style={panelStyle}>Pilih program dan kelas untuk menampilkan daftar santri.</section>}
      {!loading && programId && classId && (
        <>
          <section style={panelStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <h3 style={{ margin: 0, color: '#075b3a', fontSize: 16 }}>2. Daftar Santri</h3>
                <p style={{ margin: '5px 0 0', color: '#68776d', fontSize: 12 }}>{selectedProgram?.program_name} · {selectedClass?.class_name} · {activeYear?.name ?? ''}</p>
              </div>
              <span style={{ borderRadius: 20, padding: '6px 10px', background: '#edf6ef', color: '#17633d', fontSize: 11, fontWeight: 800 }}>{students.length} santri</span>
            </div>
            <div style={{ marginTop: 12 }}><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari nama atau nomor induk santri..." style={inputStyle} /></div>
            {students.length === 0
              ? <p style={{ color: '#68776d', fontSize: 13, marginBottom: 0 }}>Belum ada santri aktif pada kelas ini, atau data penempatan santri belum tersedia.</p>
              : <div style={{ marginTop: 12, display: 'grid', gap: 7 }}>
                  {visibleStudents.map((student, index) => (
                    <div key={student.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', border: '1px solid #e1e9e3', borderRadius: 10, background: '#fcfefc' }}>
                      <span style={{ width: 27, height: 27, flexShrink: 0, borderRadius: 8, display: 'grid', placeItems: 'center', background: '#eaf4ed', color: '#17633d', fontWeight: 800, fontSize: 11 }}>{index + 1}</span>
                      <span style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', color: '#294936', fontSize: 13 }}>{student.full_name}</strong>
                        <span style={{ color: '#7b897f', fontSize: 11 }}>{student.student_number || 'Tanpa nomor induk'}</span>
                      </span>
                    </div>
                  ))}
                </div>}
          </section>

          {!semesterId && <section style={panelStyle}><strong style={{ color: '#805c19' }}>Periode input nilai belum dibuka.</strong><p style={{ fontSize: 13, color: '#65746a', marginBottom: 0 }}>Daftar santri tetap ditampilkan. Admin/Principal perlu mengaktifkan semester dan periode input nilai sebelum guru mengisi nilai.</p></section>}
          {semesterId && !subjectId && <section style={panelStyle}>Pilih mata pelajaran untuk menampilkan komponen penilaian.</section>}
          {semesterId && subjectId && components.length === 0 && <section style={panelStyle}><strong style={{ color: '#805c19' }}>Komponen penilaian belum tersedia.</strong><p style={{ marginBottom: 0, fontSize: 13, color: '#65746a' }}>Admin/Principal perlu membuat komponen dan bobot penilaian untuk mata pelajaran serta semester ini.</p></section>}
          {semesterId && subjectId && components.length > 0 && (
            <section style={panelStyle}>
              <div style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0, color: '#075b3a', fontSize: 15 }}>Input Nilai — {selectedSubject?.subject_name_snapshot}</h3>
                <p style={{ margin: '4px 0 0', color: '#68776d', fontSize: 11 }}>Bobot komponen: {components.reduce((sum, c) => sum + Number(c.weight), 0)}% · Nilai 0–100 · Komponen bertanda wajib harus diisi.</p>
              </div>
              {visibleStudents.length === 0 ? <p style={{ color: '#68776d', fontSize: 13 }}>Tidak ada santri yang cocok dengan pencarian.</p> : visibleStudents.map((student, index) => (
                <article key={student.id} style={{ border: '1px solid #e1e9e3', borderRadius: 12, padding: 12, marginBottom: 11, background: '#fcfefc' }}>
                  <div style={{ display: 'flex', gap: 9, alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ width: 30, height: 30, borderRadius: 9, display: 'grid', placeItems: 'center', background: '#eaf4ed', color: '#17633d', fontWeight: 800, fontSize: 12 }}>{index + 1}</div>
                    <div><strong style={{ display: 'block', color: '#294936', fontSize: 13 }}>{student.full_name}</strong><span style={{ color: '#7b897f', fontSize: 11 }}>{student.student_number || 'Tanpa nomor induk'}</span></div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 9 }}>
                    {components.map(component => <div key={component.id}><label style={labelStyle}>{component.component_name} · {component.weight}% {component.is_required ? '*' : ''}</label><input type="number" min="0" max="100" step="0.01" inputMode="decimal" value={grades[student.id]?.[component.id] ?? ''} onChange={e => setScore(student.id, component.id, e.target.value)} placeholder="0–100" style={inputStyle} /><input value={gradeNotes[student.id]?.[component.id] ?? ''} onChange={e => setTeacherNote(student.id, component.id, e.target.value)} placeholder="Catatan nilai (opsional)" style={{ ...inputStyle, marginTop: 5, fontSize: 11 }} /></div>)}
                  </div>
                  <div style={{ marginTop: 10 }}><label style={labelStyle}>Catatan Perkembangan Santri (opsional)</label><textarea rows={2} value={developmentNotes[student.id] ?? ''} onChange={e => setDevelopmentNotes(prev => ({ ...prev, [student.id]: e.target.value }))} placeholder="Tuliskan perkembangan, sikap belajar, keunggulan, atau hal yang perlu ditingkatkan..." style={{ ...inputStyle, resize: 'vertical' }} /></div>
                  {isQuranProgram && <div style={{ marginTop: 12, padding: 11, borderRadius: 10, background: '#f7faf5', border: '1px solid #dce8d9' }}><strong style={{ display: 'block', color: '#176044', fontSize: 12, marginBottom: 9 }}>Evaluasi Al-Qur’an</strong><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 8 }}>{([['hafalan','Tahfizh'],['jilid','Jilid'],['tahsin','Tahsin'],['makharijul_huruf','Makharijul Huruf'],['tajwid','Tajwid']] as [keyof QuranDraft,string][]).map(([key,label]) => <div key={key}><label style={labelStyle}>{label}</label><input value={quranDrafts[student.id]?.[key] ?? ''} onChange={e => setQuranValue(student.id,key,e.target.value)} placeholder={`Isi ${label.toLowerCase()}`} style={inputStyle} /></div>)}</div><div style={{ marginTop: 8 }}><label style={labelStyle}>Catatan Evaluasi Al-Qur’an (opsional)</label><textarea rows={2} value={quranDrafts[student.id]?.evaluation_note ?? ''} onChange={e => setQuranValue(student.id,'evaluation_note',e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} /></div></div>}
                </article>
              ))}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
                <span style={{ color: '#718076', fontSize: 11 }}>Data disimpan sebagai draf dan belum menjadi rapor resmi.</span>
                <button type="button" disabled={saving || students.length === 0} onClick={() => void saveAll()} style={{ ...primaryButton, opacity: saving || students.length === 0 ? .6 : 1 }}>{saving ? 'Menyimpan...' : 'Simpan Semua sebagai Draf'}</button>
              </div>
            </section>
          )}
        </>
      )}

    </main>
  )
}
