import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'
import ReportCardDesignPreview from './ReportCardDesignPreview'

type Props = { role: 'admin' | 'principal' | 'teacher' }
type AcademicYear = { id: string; name: string; start_date: string; end_date: string; is_active: boolean }
type Semester = { id: string; academic_year_id: string; semester_number: number; semester_name: string; start_date: string; end_date: string; status: string; input_enabled: boolean; input_start_date: string | null; input_end_date: string | null }
type Program = { id: string; program_code: string; program_name: string; display_order: number; is_active: boolean }
type StudentClass = { id: string; program_id: string; class_code: string; class_name: string; level_order: number; is_active: boolean }
type Student = { id: string; student_number: string | null; full_name: string; status: string }
type ClassSubject = { id: string; subject_name_snapshot: string; display_order: number; is_active: boolean }
type Component = { id: string; semester_id: string; class_subject_id: string; component_code: string; component_name: string; weight: number; is_required: boolean; display_order: number; is_active: boolean }
type Grade = { id: string; student_id: string; grading_component_id: string; teacher_id: string; score: number | null; teacher_note: string | null; status: string }
type QuranRow = { student_id: string; evaluator_teacher_id: string; hafalan: string | null; jilid: string | null; tahsin: string | null; makharijul_huruf: string | null; tajwid: string | null; kelancaran: string | null; evaluation_note: string | null }
type QuranDraft = { tahfizh: string; jilid: string; tahsin: string; makharijul_huruf: string; tajwid: string; evaluation_note: string }
type Evaluator = { id: string; name: string }
type Assignment = { class_subject_id: string; teacher_id: string; effective_from: string; effective_until: string | null }

const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const panel: React.CSSProperties = { background: '#fff', border: '1px solid #e0e9e2', borderRadius: 14, padding: 15, marginBottom: 14 }
const field: React.CSSProperties = { width: '100%', minWidth: 0, boxSizing: 'border-box', border: '1px solid #d7e3da', borderRadius: 9, padding: '10px', background: '#fff', color: '#26352d', fontSize: 13 }
const label: React.CSSProperties = { display: 'block', color: '#40564a', fontSize: 12, fontWeight: 700, marginBottom: 5 }
const primary: React.CSSProperties = { border: 0, borderRadius: 9, padding: '10px 14px', background: '#087447', color: '#fff', fontWeight: 800, cursor: 'pointer', fontSize: 13 }
const secondary: React.CSSProperties = { border: '1px solid #d7e3da', borderRadius: 9, padding: '9px 12px', background: '#fff', color: '#315441', fontWeight: 700, cursor: 'pointer', fontSize: 12 }
const emptyQuran = (): QuranDraft => ({ tahfizh: '', jilid: '', tahsin: '', makharijul_huruf: '', tajwid: '', evaluation_note: '' })
const defaultComponents = (semesterNumber: number) => [
  { component_code: 'ukd_1', component_name: 'UKD 1', display_order: 1, is_required: true, weight: 25 },
  { component_code: 'ukd_2', component_name: 'UKD 2', display_order: 2, is_required: true, weight: 25 },
  {
    component_code: semesterNumber === 1 ? 'uas_1' : 'uas_2',
    component_name: semesterNumber === 1 ? 'UAS 1' : 'UAS 2',
    display_order: 3,
    is_required: true,
    weight: 50,
  },
]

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
  const [teacherNotes, setTeacherNotes] = useState<Record<string, string>>({})
  const [gradeOwners, setGradeOwners] = useState<Record<string, Record<string, string>>>({})
  const [quran, setQuran] = useState<Record<string, QuranDraft>>({})
  const [quranOwners, setQuranOwners] = useState<Record<string, string>>({})
  const [evaluators, setEvaluators] = useState<Evaluator[]>([])
  const [evaluatorId, setEvaluatorId] = useState('')
  const [gradeTeacherId, setGradeTeacherId] = useState('')
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [academicYearId, setAcademicYearId] = useState('')
  const [semesterId, setSemesterId] = useState('')
  const [programId, setProgramId] = useState('')
  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [configSaving, setConfigSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [semester1Weight, setSemester1Weight] = useState('')
  const [semester2Weight, setSemester2Weight] = useState('')
  const [annualSettingExists, setAnnualSettingExists] = useState(false)
  const [publishedReportData, setPublishedReportData] = useState<Record<string, any>>({})
  const [previewStudentId, setPreviewStudentId] = useState('')

  const selectedYear = years.find(x => x.id === academicYearId)
  const selectedSemester = semesters.find(x => x.id === semesterId)
  const selectedProgram = programs.find(x => x.id === programId)
  const selectedSubject = subjects.find(x => x.id === subjectId)
  const isQuranProgram = (selectedProgram?.program_code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '') === 'ALQURAN'
  const availableSemesters = useMemo(() => semesters.filter(s => s.academic_year_id === academicYearId && (manager || (s.status === 'active' && s.input_enabled && (!s.input_start_date || today() >= s.input_start_date) && (!s.input_end_date || today() <= s.input_end_date)))), [semesters, academicYearId, manager])
  const visibleStudents = useMemo(() => { const term = search.trim().toLocaleLowerCase('id-ID'); return students.filter(s => !term || s.full_name.toLocaleLowerCase('id-ID').includes(term) || (s.student_number ?? '').toLocaleLowerCase('id-ID').includes(term)) }, [students, search])
  const weightTotal = components.filter(c => c.is_active).reduce((sum, c) => sum + Number(c.weight || 0), 0)
  const weightsValid = components.length > 0 && Math.abs(weightTotal - 100) < 0.01
  const inputOpen = !!selectedSemester && selectedSemester.status === 'active' && selectedSemester.input_enabled && (!selectedSemester.input_start_date || today() >= selectedSemester.input_start_date) && (!selectedSemester.input_end_date || today() <= selectedSemester.input_end_date)
  const annualWeightTotal = (Number(semester1Weight) || 0) + (Number(semester2Weight) || 0)
  // Admin/Principal dapat memilih guru yang tercatat pernah/masih ditugaskan
  // pada mata pelajaran ini, termasuk untuk semester sebelum SIA GURU digunakan.
  // Hak akses guru tetap dibatasi pada jadwal yang beririsan dengan semester terpilih.
  const assignedTeacherIds = [...new Set(assignments.filter(a => a.class_subject_id === subjectId && (manager || !selectedSemester || (a.effective_from <= selectedSemester.end_date && (!a.effective_until || a.effective_until >= selectedSemester.start_date)))).map(a => a.teacher_id))]
  const assignedTeachers = evaluators.filter(t => assignedTeacherIds.includes(t.id))
    async function loadInitial() {
    setLoading(true); setError('')
    const { data: auth, error: authError } = await supabase.auth.getUser()
    if (authError || !auth.user) { setError('Sesi pengguna tidak ditemukan. Silakan masuk kembali.'); setLoading(false); return }
    setUserId(auth.user.id)
    const [yr, sem, pro, cls] = await Promise.all([
      supabase.from('academic_years').select('id,name,start_date,end_date,is_active').order('start_date', { ascending: false }),
      supabase.from('academic_semesters').select('id,academic_year_id,semester_number,semester_name,start_date,end_date,status,input_enabled,input_start_date,input_end_date').order('semester_number'),
      supabase.from('education_programs').select('id,program_code,program_name,display_order,is_active').eq('is_active', true).order('display_order'),
      supabase.from('student_classes').select('id,program_id,class_code,class_name,level_order,is_active').eq('is_active', true).order('level_order'),
    ])
    const firstError = yr.error || sem.error || pro.error || cls.error
    if (firstError) { setError(`Gagal memuat pengaturan akademik: ${firstError.message}`); setLoading(false); return }
    const yearRows = (yr.data ?? []) as AcademicYear[]
    const semesterRows = (sem.data ?? []) as Semester[]
    const programRows = (pro.data ?? []) as Program[]
    const classRows = (cls.data ?? []) as StudentClass[]
    setYears(yearRows); setSemesters(semesterRows); setPrograms(programRows); setClasses(classRows)
    const initialYear = yearRows.find(y => y.is_active) ?? yearRows[0]
    if (initialYear) setAcademicYearId(initialYear.id)
    const initialSemester = semesterRows.find(s => s.academic_year_id === initialYear?.id && (manager || (s.status === 'active' && s.input_enabled && (!s.input_start_date || today() >= s.input_start_date) && (!s.input_end_date || today() <= s.input_end_date))))
    if (initialSemester) setSemesterId(initialSemester.id)
    const initialProgram = programRows[0]
    if (initialProgram) { setProgramId(initialProgram.id); const initialClass = classRows.find(c => c.program_id === initialProgram.id); if (initialClass) setClassId(initialClass.id) }
    
    if (manager) {
      const { data: userRows, error: userError } = await supabase
        .from('users')
        .select('id, full_name')
        .eq('role', 'teacher')
        .eq('is_active', true)
        .order('full_name')

      if (userError) {
        setError(`Gagal memuat daftar guru: ${userError.message}`)
      } else {
        const list = (userRows ?? []).map(
          (x: { id: string; full_name: string }) => ({
            id: x.id,
            name: x.full_name,
          })
        ) as Evaluator[]

        setEvaluators(list)
        setEvaluatorId(list[0]?.id ?? '')

      }
    }
    setLoading(false)
  }
  useEffect(() => { void loadInitial() }, [])

  useEffect(() => {
    if (!academicYearId) { setSemester1Weight(''); setSemester2Weight(''); setAnnualSettingExists(false); return }
    let cancelled = false
    async function loadAnnualSettings() {
      const { data, error: settingsError } = await supabase.from('annual_grading_settings').select('id,semester_1_weight,semester_2_weight').eq('academic_year_id', academicYearId).maybeSingle()
      if (cancelled) return
      if (settingsError) { setError(`Gagal memuat bobot tahunan: ${settingsError.message}`); return }
      setAnnualSettingExists(!!data)
      setSemester1Weight(data?.semester_1_weight == null ? '50' : String(data.semester_1_weight))
      setSemester2Weight(data?.semester_2_weight == null ? '50' : String(data.semester_2_weight))
    }
    void loadAnnualSettings()
    return () => { cancelled = true }
  }, [academicYearId])

  async function saveAnnualSettings() {
    if (!manager || !academicYearId) return
    const w1 = Number(semester1Weight); const w2 = Number(semester2Weight)
    if (!Number.isFinite(w1) || !Number.isFinite(w2) || w1 < 0 || w2 < 0 || w1 > 100 || w2 > 100 || Math.abs(w1 + w2 - 100) > 0.01) {
      setError('Bobot Semester 1 dan Semester 2 harus berjumlah tepat 100%.'); return
    }
    setConfigSaving(true); setError(''); setMessage('')
    const now = new Date().toISOString()
    const payload = { semester_1_weight: w1, semester_2_weight: w2, updated_at: now }
    const result = annualSettingExists
      ? await supabase.from('annual_grading_settings').update(payload).eq('academic_year_id', academicYearId)
      : await supabase.from('annual_grading_settings').insert({ ...payload, academic_year_id: academicYearId, created_by: userId, created_at: now })
    if (result.error) setError(`Gagal menyimpan bobot tahunan: ${result.error.message}`)
    else { setAnnualSettingExists(true); setMessage('Bobot nilai tahunan berhasil disimpan.'); }
    setConfigSaving(false)
  }

  useEffect(() => {
    if (!academicYearId) return
    if (!availableSemesters.some(s => s.id === semesterId)) setSemesterId(availableSemesters[0]?.id ?? '')
  }, [academicYearId, availableSemesters])
  useEffect(() => {
    const valid = classes.filter(c => c.is_active && c.program_id === programId)
    if (!valid.some(c => c.id === classId)) setClassId(valid[0]?.id ?? '')
  }, [programId, classes])

  useEffect(() => {
    if (assignedTeacherIds.length && !assignedTeacherIds.includes(gradeTeacherId)) setGradeTeacherId(assignedTeacherIds[0])
    if (!assignedTeacherIds.length) setGradeTeacherId('')
  }, [subjectId, semesterId, assignments])

  
  async function loadClassData() {
    if (!userId || !academicYearId || !programId || !classId) {
      setStudents([])
      setSubjects([])
      setAssignments([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const activeSemester = semesters.find(s => s.id === semesterId)

    const [enrollmentRes, subjectRes] = await Promise.all([
      supabase
        .from('student_class_enrollments')
        .select('student_id')
        .eq('academic_year_id', academicYearId)
        .eq('program_id', programId)
        .eq('class_id', classId)
        .in('status', ['active', 'completed']),
      
      supabase
        .from('class_subjects')
        .select('id,subject_name_snapshot,display_order,is_active')
        .eq('academic_year_id', academicYearId)
        .eq('class_id', classId)
        .eq('is_active', true)
        .order('display_order'),
    ])

    const loadError = enrollmentRes.error || subjectRes.error

    if (loadError) {
      setError(`Gagal memuat kelas atau mata pelajaran: ${loadError.message}`)
      setLoading(false)
      return
    }

    const subjectRows = (subjectRes.data ?? []) as ClassSubject[]
    const subjectIds = subjectRows.map(row => row.id)

    let assignmentRows: Assignment[] = []

    if (subjectIds.length) {
      let scheduleQuery = supabase
        .from('student_class_teaching_schedules')
        .select('class_subject_id,teacher_id,effective_from,effective_until,is_active')
        .in('class_subject_id', subjectIds)
        .eq('is_active', true)

      if (!manager) {
        scheduleQuery = scheduleQuery.eq('teacher_id', userId)
      }

      const scheduleRes = await scheduleQuery

      if (scheduleRes.error) {
        setError(`Gagal memuat guru pengampu dari jadwal mengajar: ${scheduleRes.error.message}`)
        setLoading(false)
        return
      }

      assignmentRows = (scheduleRes.data ?? []) as Assignment[]
    }

    const studentIds = [
      ...new Set(
        (enrollmentRes.data ?? []).map(
          (x: { student_id: string }) => x.student_id
        )
      ),
    ]

    const studentRes = studentIds.length
      ? await supabase
          .from('students')
          .select('id,student_number,full_name,status')
          .in('id', studentIds)
          .eq('status', 'active')
          .order('full_name')
      : { data: [], error: null }

    if (studentRes.error) {
      setError(`Gagal memuat daftar santri: ${studentRes.error.message}`)
      setLoading(false)
      return
    }

    setAssignments(assignmentRows)
const assignedIds = new Set(
  assignmentRows
    .filter(
      x =>
        !manager ||
        !activeSemester ||
        (
          x.effective_from <= activeSemester.end_date &&
          (
            !x.effective_until ||
            x.effective_until >= activeSemester.start_date
          )
        )
    )
    .map(x => x.class_subject_id)
)

    const allowedSubjects = manager
      ? subjectRows
      : subjectRows.filter(s => assignedIds.has(s.id))

    
      setStudents((studentRes.data ?? []) as Student[])
      setSubjects(allowedSubjects)

      if (!allowedSubjects.some(s => s.id === subjectId)) {
        setSubjectId(allowedSubjects[0]?.id ?? '')
        }


      setLoading(false)              
        }

  useEffect(() => {
    void loadClassData()
  }, [userId, academicYearId, programId, classId, semesterId, manager])
  async function loadGradeData() {
    if (!semesterId || !subjectId || !students.length) { setComponents([]); setGrades({}); setTeacherNotes({}); setGradeOwners({}); setQuran({}); setQuranOwners({}); return }
    setLoading(true); setError('')
    const ids = students.map(s => s.id)
    const [componentRes, gradeRes, quranRes] = await Promise.all([
      supabase.from('grading_components').select('id,semester_id,class_subject_id,component_code,component_name,weight,is_required,display_order,is_active').eq('semester_id', semesterId).eq('class_subject_id', subjectId).eq('is_active', true).order('display_order'),
      supabase.from('student_subject_grades').select('id,student_id,grading_component_id,teacher_id,score,teacher_note,status').eq('semester_id', semesterId).eq('class_subject_id', subjectId).in('student_id', ids),
      isQuranProgram ? supabase.from('student_quran_evaluations').select('student_id,evaluator_teacher_id,hafalan,jilid,tahsin,makharijul_huruf,tajwid,kelancaran,evaluation_note').eq('semester_id', semesterId).in('student_id', ids) : Promise.resolve({ data: [], error: null }),
    ])
    const err = componentRes.error || gradeRes.error || quranRes.error
    if (err) { setError(`Gagal memuat nilai tersimpan: ${err.message}`); setLoading(false); return }
    const componentRows = (componentRes.data ?? []) as Component[]
    const gradeRows = (gradeRes.data ?? []) as Grade[]
    const nextGrades: Record<string, Record<string, string>> = {}; const nextNotes: Record<string, string> = {}; const nextOwners: Record<string, Record<string, string>> = {}
    gradeRows.forEach(g => { nextGrades[g.student_id] ??= {}; nextGrades[g.student_id][g.grading_component_id] = g.score == null ? '' : String(g.score); nextNotes[g.student_id] = g.teacher_note ?? ''; nextOwners[g.student_id] ??= {}; nextOwners[g.student_id][g.grading_component_id] = g.teacher_id })
    const nextQuran: Record<string, QuranDraft> = {}; const nextQuranOwners: Record<string, string> = {}
    ;((quranRes.data ?? []) as QuranRow[]).forEach(q => { nextQuran[q.student_id] = { tahfizh: q.hafalan ?? '', jilid: q.jilid ?? '', tahsin: q.tahsin ?? '', makharijul_huruf: q.makharijul_huruf ?? '', tajwid: q.tajwid ?? '', evaluation_note: q.evaluation_note ?? '' }; nextQuranOwners[q.student_id] = q.evaluator_teacher_id })
    setComponents(componentRows); setGrades(nextGrades); setTeacherNotes(nextNotes); setGradeOwners(nextOwners); setQuran(nextQuran); setQuranOwners(nextQuranOwners); setLoading(false)
  }
  useEffect(() => { void loadGradeData() }, [semesterId, subjectId, students, academicYearId, classId, isQuranProgram])

  useEffect(() => {
    if (!manager || !academicYearId || !students.length) { setPublishedReportData({}); setPreviewStudentId(''); return }
    let cancelled = false
    async function loadPublishedSnapshots() {
      const studentIds = students.map(s => s.id)
      const { data: cards, error: cardsError } = await supabase.from('student_report_cards').select('id,student_id,current_version,status').eq('academic_year_id', academicYearId).eq('status', 'published').in('student_id', studentIds)
      if (cancelled) return
      if (cardsError) { setError(`Gagal memuat rapor terbit: ${cardsError.message}`); return }
   
