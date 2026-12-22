import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'
import ReportCardDesignPreview from './ReportCardDesignPreview'

type Props = { role: 'admin' | 'principal' | 'teacher' }
type AcademicYear = { id: string; name: string; start_date: string; end_date: string; is_active: boolean }
type Semester = { id: string; academic_year_id: string; semester_number: number; semester_name: string; start_date: string; end_date: string; status: string; input_enabled: boolean; input_start_date: string | null; input_end_date: string | null }
type Program = { id: string; program_code: string; program_name: string; display_order: number; is_active: boolean }
type StudentClass = { id: string; program_id: string; class_code: string; class_name: string; level_order: number; is_active: boolean }
type Student = { id: string; student_number: string | null; full_name: string; status: string }
type ClassSubject = { id: string; subject_id: string; subject_name_snapshot: string; display_order: number; is_active: boolean }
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
  const [canEvaluateQuranCrossProgram, setCanEvaluateQuranCrossProgram] = useState(false)
  const [quranCrossProgramMode, setQuranCrossProgramMode] = useState(false)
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
    const [draftPreviewData, setDraftPreviewData] = useState<Record<string, any>>({})
  const [draftPreviewStudentId, setDraftPreviewStudentId] = useState('')
  const [teacherPreviewData, setTeacherPreviewData] = useState<Record<string, any>>({})
  const [teacherPreviewStudentId, setTeacherPreviewStudentId] = useState('')
  const [previewing, setPreviewing] = useState(false)

  const selectedYear = years.find(x => x.id === academicYearId)
  const selectedSemester = semesters.find(x => x.id === semesterId)
  const selectedProgram = programs.find(x => x.id === programId)
  const selectedSubject = subjects.find(x => x.id === subjectId)
  const isQuranProgram = (selectedProgram?.program_code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '') === 'ALQURAN'
  const isQuranEvaluationSemester = selectedSemester?.semester_number === 2
  const isCrossProgramQuranMode = !manager && canEvaluateQuranCrossProgram && quranCrossProgramMode && isQuranEvaluationSemester
  const availableSemesters = useMemo(
  () => semesters.filter(s => s.academic_year_id === academicYearId),
  [semesters, academicYearId]
)
  const visibleStudents = useMemo(() => { const term = search.trim().toLocaleLowerCase('id-ID'); return students.filter(s => !term || s.full_name.toLocaleLowerCase('id-ID').includes(term) || (s.student_number ?? '').toLocaleLowerCase('id-ID').includes(term)) }, [students, search])
  const weightTotal = components.filter(c => c.is_active).reduce((sum, c) => sum + Number(c.weight || 0), 0)
  const weightsValid = components.length > 0 && Math.abs(weightTotal - 100) < 0.01
  const inputOpen = !!selectedSemester && selectedSemester.status === 'active' && selectedSemester.input_enabled && (!selectedSemester.input_start_date || today() >= selectedSemester.input_start_date) && (!selectedSemester.input_end_date || today() <= selectedSemester.input_end_date)
  const annualWeightTotal = (Number(semester1Weight) || 0) + (Number(semester2Weight) || 0)
  // Hak akses dan penanggung jawab mengikuti penugasan yang aktif hari ini.
  const assignedTeacherIds = [...new Set(
    assignments
      .filter(a =>
        a.class_subject_id === subjectId &&
        a.effective_from <= today() &&
        (!a.effective_until || a.effective_until >= today())
      )
      .map(a => a.teacher_id)
  )]

  const assignedTeachers = evaluators.filter(t =>
    assignedTeacherIds.includes(t.id)
  )
    async function loadInitial() {
    setLoading(true); setError('')
    const { data: auth, error: authError } = await supabase.auth.getUser()
    if (authError || !auth.user) { setError('Sesi pengguna tidak ditemukan. Silakan masuk kembali.'); setLoading(false); return }
    setUserId(auth.user.id)
    if (role === 'teacher') {
      const { data: teacherAccess, error: teacherAccessError } = await supabase.from('teachers').select('can_evaluate_quran_cross_program').eq('id', auth.user.id).maybeSingle()
      if (teacherAccessError) { setError(`Gagal memeriksa izin evaluasi Al-Qur’an: ${teacherAccessError.message}`); setLoading(false); return }
      setCanEvaluateQuranCrossProgram(teacherAccess?.can_evaluate_quran_cross_program === true)
    }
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
    if (selectedSemester?.semester_number !== 2) setQuranCrossProgramMode(false)
  }, [selectedSemester?.semester_number])

  useEffect(() => {
    const valid = classes.filter(c => c.is_active && c.program_id === programId)
    if (!valid.some(c => c.id === classId)) setClassId(valid[0]?.id ?? '')
  }, [programId, classes])

  useEffect(() => {
    if (assignedTeacherIds.length && !assignedTeacherIds.includes(gradeTeacherId)) setGradeTeacherId(assignedTeacherIds[0])
    if (!assignedTeacherIds.length) setGradeTeacherId('')
  }, [subjectId, semesterId, assignments])

  
  async function loadClassData() {
    if (isCrossProgramQuranMode) {
      if (!userId || !academicYearId) { setStudents([]); setSubjects([]); setAssignments([]); setLoading(false); return }
      setLoading(true)
      setError('')
      const { data: enrollmentRows, error: enrollmentError } = await supabase
        .from('student_class_enrollments')
        .select('student_id')
        .eq('academic_year_id', academicYearId)
        .eq('status', 'active')
        .or(`effective_from.is.null,effective_from.lte.${selectedSemester?.end_date ?? today()}`)
        .or(`effective_until.is.null,effective_until.gte.${selectedSemester?.start_date ?? today()}`)
      if (enrollmentError) { setError(`Gagal memuat peserta lintas program: ${enrollmentError.message}`); setLoading(false); return }
      const ids = [...new Set((enrollmentRows ?? []).map((row: { student_id: string }) => row.student_id))]
      const { data: studentRows, error: studentError } = ids.length
        ? await supabase.from('students').select('id,student_number,full_name,status').in('id', ids).eq('status', 'active').order('full_name')
        : { data: [], error: null }
      if (studentError) { setError(`Gagal memuat daftar santri lintas program: ${studentError.message}`); setLoading(false); return }
      setStudents((studentRows ?? []) as Student[])
      setSubjects([])
      setAssignments([])
      setSubjectId('')
      setComponents([])
      setGrades({})
      setTeacherNotes({})
      setGradeOwners({})
      setLoading(false)
      return
    }

    if (!userId || !academicYearId || !programId || !classId) {
      setStudents([])
      setSubjects([])
      setAssignments([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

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
        .select('id,subject_id,subject_name_snapshot,display_order,is_active')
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
    .filter(a =>
      a.effective_from <= today() &&
      (!a.effective_until || a.effective_until >= today())
    )
    .map(a => a.class_subject_id)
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
  }, [userId, academicYearId, programId, classId, semesterId, manager, isCrossProgramQuranMode])
  async function loadGradeData() {
    if (isCrossProgramQuranMode) {
      if (!semesterId || !students.length) { setComponents([]); setGrades({}); setTeacherNotes({}); setGradeOwners({}); setQuran({}); setQuranOwners({}); return }
      setLoading(true); setError('')
      const ids = students.map(student => student.id)
      const { data, error: quranError } = await supabase.from('student_quran_evaluations').select('student_id,evaluator_teacher_id,hafalan,jilid,tahsin,makharijul_huruf,tajwid,kelancaran,evaluation_note').eq('semester_id', semesterId).in('student_id', ids)
      if (quranError) { setError(`Gagal memuat evaluasi Al-Qur’an: ${quranError.message}`); setLoading(false); return }
      const nextQuran: Record<string, QuranDraft> = {}; const nextOwners: Record<string, string> = {}
      ;((data ?? []) as QuranRow[]).forEach(row => { nextQuran[row.student_id] = { tahfizh: row.hafalan ?? '', jilid: row.jilid ?? '', tahsin: row.tahsin ?? '', makharijul_huruf: row.makharijul_huruf ?? '', tajwid: row.tajwid ?? '', evaluation_note: row.evaluation_note ?? '' }; nextOwners[row.student_id] = row.evaluator_teacher_id })
      setComponents([]); setGrades({}); setTeacherNotes({}); setGradeOwners({}); setQuran(nextQuran); setQuranOwners(nextOwners); setLoading(false); return
    }
    if (!semesterId || !subjectId || !students.length) { setComponents([]); setGrades({}); setTeacherNotes({}); setGradeOwners({}); setQuran({}); setQuranOwners({}); return }
    setLoading(true); setError('')
    const ids = students.map(s => s.id)
    const [componentRes, gradeRes, quranRes] = await Promise.all([
      supabase.from('grading_components').select('id,semester_id,class_subject_id,component_code,component_name,weight,is_required,display_order,is_active').eq('semester_id', semesterId).eq('class_subject_id', subjectId).eq('is_active', true).order('display_order'),
      supabase.from('student_subject_grades').select('id,student_id,grading_component_id,teacher_id,score,teacher_note,status').eq('semester_id', semesterId).eq('class_subject_id', subjectId).in('student_id', ids),
      isQuranProgram && isQuranEvaluationSemester ? supabase.from('student_quran_evaluations').select('student_id,evaluator_teacher_id,hafalan,jilid,tahsin,makharijul_huruf,tajwid,kelancaran,evaluation_note').eq('semester_id', semesterId).in('student_id', ids) : Promise.resolve({ data: [], error: null }),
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
  useEffect(() => { void loadGradeData() }, [semesterId, subjectId, students, academicYearId, classId, isQuranProgram, isCrossProgramQuranMode])

  useEffect(() => {
    if (!manager || !academicYearId || !students.length) { setPublishedReportData({}); setPreviewStudentId(''); return }
    let cancelled = false
    async function loadPublishedSnapshots() {
      const studentIds = students.map(s => s.id)
      const { data: cards, error: cardsError } = await supabase.from('student_report_cards').select('id,student_id,current_version,status').eq('academic_year_id', academicYearId).eq('status', 'published').in('student_id', studentIds)
      if (cancelled) return
      if (cardsError) { setError(`Gagal memuat rapor terbit: ${cardsError.message}`); return }
      if (!cards?.length) { setPublishedReportData({}); setPreviewStudentId(''); return }
      const { data: snapshots, error: snapshotsError } = await supabase.from('student_report_snapshots').select('report_card_id,version_number,report_data').in('report_card_id', cards.map((c: any) => c.id))
      if (cancelled) return
      if (snapshotsError) { setError(`Gagal memuat snapshot rapor: ${snapshotsError.message}`); return }
      const next: Record<string, any> = {}
      for (const card of cards as any[]) {
        const snapshot = (snapshots ?? []).find((x: any) => x.report_card_id === card.id && Number(x.version_number) === Number(card.current_version))
        if (snapshot?.report_data) next[card.student_id] = snapshot.report_data
      }
      setPublishedReportData(next)
      setPreviewStudentId(Object.keys(next)[0] ?? '')
    }
    void loadPublishedSnapshots()
    return () => { cancelled = true }
  }, [manager, academicYearId, students])
  
  // Menyiapkan pratinjau rapor tanpa menerbitkan snapshot permanen.
  async function previewClassReports() {
    if (!manager || !selectedYear || !students.length) return

    setPreviewing(true)
    setError('')
    setMessage('')
    setDraftPreviewData({})

    const semesterIds = semesters
      .filter(s => s.academic_year_id === academicYearId)
      .map(s => s.id)

    if (!semesterIds.length) {
      setError('Tidak ada semester pada tahun akademik ini.')
      setPreviewing(false)
      return
    }

    const studentIds = students.map(s => s.id)

    const [
      subjectsRes,
      gradesRes,
      quranRes,
      annualRes,
      settingsRes,
      sessionsRes,
    ] = await Promise.all([
      supabase
        .from('class_subjects')
        .select('id,class_id,subject_id,subject_name_snapshot,display_order')
        .eq('academic_year_id', academicYearId)
        .eq('class_id', classId)
        .order('display_order'),

      supabase
        .from('student_subject_grades')
        .select('student_id,semester_id,class_subject_id,grading_component_id,teacher_id,score,teacher_note')
        .in('semester_id', semesterIds)
        .in('student_id', studentIds),

      (() => {
        const semester2Id = semesters.find(s => s.academic_year_id === academicYearId && s.semester_number === 2)?.id
        return semester2Id
          ? supabase.from('student_quran_evaluations').select('student_id,semester_id,hafalan,jilid,tahsin,makharijul_huruf,tajwid,kelancaran,evaluation_note').eq('semester_id', semester2Id).in('student_id', studentIds)
          : Promise.resolve({ data: [], error: null })
      })(),

      supabase
        .from('student_subject_annual_results')
        .select('*')
        .eq('academic_year_id', academicYearId)
        .in('student_id', studentIds),

      supabase
        .from('annual_grading_settings')
        .select('semester_1_weight,semester_2_weight')
        .eq('academic_year_id', academicYearId)
        .maybeSingle(),

      supabase
        .from('student_attendance_sessions')
        .select('id,meeting_date')
        .gte('meeting_date', selectedYear.start_date)
        .lte('meeting_date', selectedYear.end_date),
    ])

    const fetchError =
      subjectsRes.error ||
      gradesRes.error ||
      quranRes.error ||
      annualRes.error ||
      settingsRes.error ||
      sessionsRes.error

    if (fetchError) {
      setError('Gagal memuat data pratinjau: ' + fetchError.message)
      setPreviewing(false)
      return
    }

    const subjectRows = subjectsRes.data ?? []
    const gradeRows = gradesRes.data ?? []
    const quranRows = quranRes.data ?? []
    const annualRows = annualRes.data ?? []
    const annualSettings = settingsRes.data

    const sessionIds = (sessionsRes.data ?? []).map(
      (x: { id: string }) => x.id
    )

    const attendanceRes = sessionIds.length
      ? await supabase
          .from('student_attendance_records')
          .select('student_id,attendance_status,session_id')
          .in('session_id', sessionIds)
          .in('student_id', studentIds)
      : { data: [], error: null }

    if (attendanceRes.error) {
      setError('Gagal memuat rekap kehadiran: ' + attendanceRes.error.message)
      setPreviewing(false)
      return
    }

    const attendanceRows = attendanceRes.data ?? []

    if (
      !annualSettings ||
      Math.abs(
        Number(annualSettings.semester_1_weight) +
        Number(annualSettings.semester_2_weight) - 100
      ) > 0.01
    ) {
      setError(
        'Bobot tahunan belum disimpan atau total bobot Semester 1 dan Semester 2 bukan 100%.'
      )
      setPreviewing(false)
      return
    }

    if (!annualRows.length) {
      setError(
        'Hasil nilai tahunan belum tersedia. Pastikan nilai kedua semester sudah dikirim untuk review dan komponen masing-masing berbobot 100%.'
      )
      setPreviewing(false)
      return
    }

    for (const student of students) {
      const rows = annualRows.filter(
        (row: any) => row.student_id === student.id
      )

      const missingSubject = subjectRows.some(
        (subject: any) =>
          !rows.some(
            (row: any) => row.subject_id === subject.subject_id
          )
      )

      if (
        !rows.length ||
        missingSubject ||
        rows.some(
          (row: any) =>
            !row.is_annual_complete ||
            row.annual_final_score == null
        )
      ) {
        setError(
          'Nilai tahunan ' + student.full_name +
          ' belum lengkap. Pastikan nilai kedua semester lengkap dan sudah dikirim untuk review.'
        )
        setPreviewing(false)
        return
      }
    }

    const nextPreview: Record<string, any> = {}

    for (const student of students) {
      nextPreview[student.id] = {
        student: {
          id: student.id,
          student_number: student.student_number,
          full_name: student.full_name,
        },

        class: {
          id: classId,
          name: classes.find(c => c.id === classId)?.class_name ?? '',
        },

        program_name: selectedProgram?.program_name ?? '',
        academic_year: selectedYear,

        semesters: semesters.filter(
          s => s.academic_year_id === academicYearId
        ),

        attendance: {
          present: attendanceRows.filter(
            (a: any) =>
              a.student_id === student.id &&
              a.attendance_status === 'present'
          ).length,

          permission: attendanceRows.filter(
            (a: any) =>
              a.student_id === student.id &&
              a.attendance_status === 'permission'
          ).length,

          sick: attendanceRows.filter(
            (a: any) =>
              a.student_id === student.id &&
              a.attendance_status === 'sick'
          ).length,

          alpha: attendanceRows.filter(
            (a: any) =>
              a.student_id === student.id &&
              a.attendance_status === 'alpha'
          ).length,
        },

        teacher_notes: gradeRows
          .filter(
            (g: any) =>
              g.student_id === student.id && g.teacher_note
          )
          .map((g: any) => g.teacher_note),

        subjects: annualRows
          .filter((row: any) => row.student_id === student.id)
          .map((row: any) => ({
            subject_id: row.subject_id,
            subject_name: row.subject_name,
            annual_final_score: row.annual_final_score,
          })),

        quran_evaluations: quranRows.filter(
          (q: any) => q.student_id === student.id
        ),

        generated_at: new Date().toISOString(),
      }
    }

    setDraftPreviewData(nextPreview)
    setDraftPreviewStudentId(students[0]?.id ?? '')

    setMessage(
      'Pratinjau rapor berhasil disiapkan. Rapor belum diterbitkan.'
    )

    setPreviewing(false)
  }
    // Pratinjau guru: hak akses diverifikasi ulang langsung dari database
  // agar tidak bergantung pada state subjects/assignments yang dapat belum sinkron.
  async function previewTeacherReports() {
    if (manager || !selectedYear || !students.length || !userId) return

    const semester1 = semesters.find(
      s => s.academic_year_id === academicYearId &&
        s.semester_number === 1
    )

    const semester2 = semesters.find(
      s => s.academic_year_id === academicYearId &&
        s.semester_number === 2
    )

    if (!semester1 || !semester2) {
      setError('Semester 1 dan Semester 2 belum tersedia pada tahun akademik ini.')
      return
    }

    setPreviewing(true)
    setError('')
    setMessage('')
    setTeacherPreviewData({})
    setTeacherPreviewStudentId('')

    const currentDate = today()
    const studentIds = students.map(s => s.id)

    // Ambil mapel kelas yang aktif langsung dari database.
    const { data: classSubjectRows, error: classSubjectError } = await supabase
      .from('class_subjects')
      .select('id,subject_id,subject_name_snapshot')
      .eq('academic_year_id', academicYearId)
      .eq('class_id', classId)
      .eq('is_active', true)

    if (classSubjectError) {
      setError('Gagal memeriksa mata pelajaran kelas: ' + classSubjectError.message)
      setPreviewing(false)
      return
    }

    const currentClassSubjects = classSubjectRows ?? []
    if (!currentClassSubjects.length) {
      setMessage('Tidak ditemukan mata pelajaran aktif pada kelas dan tahun akademik yang dipilih.')
      setPreviewing(false)
      return
    }

    // Ambil penugasan guru yang benar-benar berlaku hari ini.
    const classSubjectIds = currentClassSubjects.map((subject: any) => subject.id)
    const { data: assignmentRows, error: assignmentError } = await supabase
      .from('student_class_teaching_schedules')
      .select('class_subject_id,teacher_id,effective_from,effective_until')
      .in('class_subject_id', classSubjectIds)
      .eq('teacher_id', userId)
      .eq('is_active', true)
      .lte('effective_from', currentDate)
      .or(`effective_until.is.null,effective_until.gte.${currentDate}`)

    if (assignmentError) {
      setError('Gagal memeriksa penugasan mengajar aktif: ' + assignmentError.message)
      setPreviewing(false)
      return
    }

    const assignedClassSubjectIds = new Set(
      (assignmentRows ?? []).map((assignment: any) => assignment.class_subject_id)
    )

    const assignedSubjects = currentClassSubjects.filter(
      (subject: any) => assignedClassSubjectIds.has(subject.id)
    )
    const assignedSubjectIds = new Set(
      assignedSubjects.map((subject: any) => subject.subject_id)
    )

    if (!assignedSubjectIds.size) {
      setMessage('Tidak ditemukan penugasan mengajar aktif Anda pada kelas ini untuk tanggal ' + currentDate + '.')
      setPreviewing(false)
      return
    }

    const { data, error: resultError } = await supabase
      .from('student_subject_annual_results')
      .select(`
        student_id,
        subject_id,
        subject_name,
        annual_final_score,
        is_annual_complete
      `)
      .eq('academic_year_id', academicYearId)
      .in('student_id', studentIds)
      .in('subject_id', [...assignedSubjectIds])

    if (resultError) {
      setError('Gagal memuat pratinjau nilai tahunan: ' + resultError.message)
      setPreviewing(false)
      return
    }

    const nextPreview: Record<string, any> = {}

    for (const student of students) {
      const ownSubjectRows = (data ?? []).filter((row: any) =>
        row.student_id === student.id &&
        row.is_annual_complete === true &&
        row.annual_final_score !== null
      )

      if (!ownSubjectRows.length) continue

      nextPreview[student.id] = {
        student: {
          id: student.id,
          student_number: student.student_number,
          full_name: student.full_name,
        },
        class: {
          id: classId,
          name: classes.find(c => c.id === classId)?.class_name ?? '',
        },
        program_name: selectedProgram?.program_name ?? '',
        academic_year: selectedYear,
        subjects: ownSubjectRows.map((row: any) => ({
          subject_name: row.subject_name,
          annual_final_score: row.annual_final_score,
        })),
      }
    }

    setTeacherPreviewData(nextPreview)

    const firstStudentId = Object.keys(nextPreview)[0] ?? ''
    setTeacherPreviewStudentId(firstStudentId)

    if (firstStudentId) {
      setMessage('Pratinjau nilai tahunan mata pelajaran Anda berhasil disiapkan.')
    } else {
      
      const fetchedRows = data ?? []
      const completeRows = fetchedRows.filter((row: any) =>
        row.is_annual_complete === true && row.annual_final_score !== null
      )
      const sampleRow = fetchedRows[0] ?? {}
      const rawFlag = sampleRow.is_annual_complete
      const rawScore = sampleRow.annual_final_score

      setMessage(
        'DIAGNOSTIK DETAIL — ' +
        'Kunci baris pertama: ' + Object.keys(sampleRow).join(', ') +
        ' | is_annual_complete mentah: ' + String(rawFlag) +
        ' (tipe ' + typeof rawFlag + ')' +
        ' | annual_final_score mentah: ' + String(rawScore) +
        ' (tipe ' + typeof rawScore + ')' +
        ' | student_id baris pertama: ' + String(sampleRow.student_id) +
        ' | subject_id baris pertama: ' + String(sampleRow.subject_id) +
        ' | Baris diterima: ' + fetchedRows.length +
        ' | Baris lolos pemeriksaan lengkap: ' + completeRows.length
      )
    }

    setPreviewing(false)
  }

  function setScore(studentId: string, componentId: string, value: string) { setGrades(p => ({ ...p, [studentId]: { ...(p[studentId] ?? {}), [componentId]: value } })) }
  function setQuranValue(studentId: string, key: keyof QuranDraft, value: string) { setQuran(p => ({ ...p, [studentId]: { ...(p[studentId] ?? emptyQuran()), [key]: value } })) }

  
async function initializeComponents() {
  if (!manager || !selectedSemester || !subjectId) return

  setConfigSaving(true)
  setError('')
  setMessage('')

  try {
    const standardComponents = defaultComponents(
      selectedSemester.semester_number
    )

    const { error: syncError } = await supabase.rpc(
      'sia_sync_grading_components',
      {
        p_semester_id: semesterId,
        p_class_subject_id: subjectId,
        p_components: standardComponents,
      }
    )

    if (syncError) {
      setError(
        `Gagal menyiapkan komponen penilaian: ${syncError.message}`
      )
      return
    }

    setMessage(
      'Tiga komponen standar berhasil disiapkan. UKD 1, UKD 2, dan UAS telah tersinkronisasi.'
    )

    await loadGradeData()
  } catch (err: any) {
    setError(
      `Terjadi kesalahan saat menyiapkan komponen: ${
        err?.message ?? 'Kesalahan tidak diketahui'
      }`
    )
  } finally {
    setConfigSaving(false)
  }
}

  async function updateComponent(component: Component, patch: Partial<Component>) {
    setConfigSaving(true); setError(''); setMessage('')
    const { error: updateError } = await supabase.from('grading_components').update({ weight: patch.weight ?? component.weight, is_required: patch.is_required ?? component.is_required, component_name: patch.component_name ?? component.component_name, display_order: patch.display_order ?? component.display_order, is_active: patch.is_active ?? component.is_active }).eq('id', component.id)
    if (updateError) setError(`Gagal memperbarui komponen: ${updateError.message}`)
    else { setMessage('Pengaturan komponen diperbarui.'); await loadGradeData() }
    setConfigSaving(false)
  }
  async function saveCrossProgramQuran(submitForReview = false) {
    if (!isCrossProgramQuranMode || !userId || !selectedSemester || !inputOpen) { setError('Mode evaluasi Ummi Dewasa hanya dapat digunakan pada Semester 2 saat periode input dibuka.'); return }
    const rows = students.filter(student => Object.values(quran[student.id] ?? emptyQuran()).some(value => value.trim() !== ''))
    if (!rows.length) { setError('Isi evaluasi minimal satu santri terlebih dahulu.'); return }
    setSaving(true); setError(''); setMessage('')
    for (const student of rows) {
      const item = quran[student.id] ?? emptyQuran()
      const payload = { student_id: student.id, semester_id: semesterId, evaluator_teacher_id: userId, hafalan: item.tahfizh.trim() || null, jilid: item.jilid.trim() || null, tahsin: item.tahsin.trim() || null, makharijul_huruf: item.makharijul_huruf.trim() || null, tajwid: item.tajwid.trim() || null, evaluation_note: item.evaluation_note.trim() || null, status: submitForReview ? 'submitted' : 'draft' }
      const { error: saveError } = await supabase.from('student_quran_evaluations').upsert(payload, { onConflict: 'student_id,semester_id' })
      if (saveError) { setError(`Evaluasi Al-Qur’an ${student.full_name} gagal disimpan: ${saveError.message}`); setSaving(false); return }
    }
    setMessage(`${rows.length} evaluasi Ummi Dewasa berhasil ${submitForReview ? 'dikirim untuk review' : 'disimpan sebagai draf'}.`)
    await loadGradeData(); setSaving(false)
  }

  async function saveAll(submitForReview = false) {
    if (isCrossProgramQuranMode) { await saveCrossProgramQuran(submitForReview); return }
    if (!userId || !selectedSemester || !selectedYear || !selectedProgram || !selectedSubject) { setError('Pastikan tahun, semester, program, kelas, dan mata pelajaran sudah dipilih.'); return }
    if (!manager && !inputOpen) { setError('Periode input nilai untuk Guru belum dibuka atau sudah ditutup.'); return }
    if (!components.length) { setError('Komponen penilaian belum tersedia. Minta Admin/Principal menyiapkannya.'); return }
    for (const student of students) for (const component of components) {
      const raw = grades[student.id]?.[component.id] ?? ''
      if (submitForReview && component.is_required && raw.trim() === '') { setError(`Nilai ${component.component_name} untuk ${student.full_name} wajib diisi sebelum dikirim untuk review.`); return }
      if (raw.trim() !== '' && (!Number.isFinite(Number(raw)) || Number(raw) < 0 || Number(raw) > 100)) { setError(`Nilai ${component.component_name} untuk ${student.full_name} harus antara 0–100.`); return }
    }
    setSaving(true); setError(''); setMessage('')
    const scheduleTeacher = gradeTeacherId || assignments.find(a =>
      a.class_subject_id === subjectId &&
      a.effective_from <= today() &&
      (!a.effective_until || a.effective_until >= today())
    )?.teacher_id
    const payload: Array<{student_id:string;semester_id:string;class_subject_id:string;grading_component_id:string;teacher_id:string;score:number|null;teacher_note:string|null;status:string}> = []
    for (const student of students) {
      const hasAny = components.some(c => (grades[student.id]?.[c.id] ?? '').trim() !== '') || !!teacherNotes[student.id]?.trim() || Object.keys(gradeOwners[student.id] ?? {}).length > 0
      if (!hasAny) continue
      for (const [componentIndex, component] of components.entries()) {
        const raw = grades[student.id]?.[component.id] ?? ''
        const existingOwner = gradeOwners[student.id]?.[component.id]
        const shouldSave = raw.trim() !== '' || !!existingOwner || (!!teacherNotes[student.id]?.trim() && componentIndex === 0)
        if (!shouldSave) continue
        const teacherId = manager ? (scheduleTeacher || existingOwner) : userId
        if (!teacherId) { setError(`Tidak ditemukan guru pengampu untuk ${student.full_name}. Tetapkan guru pada jadwal kelas sebelum Admin/Principal membuat nilai baru.`); setSaving(false); return }
        payload.push({ student_id: student.id, semester_id: semesterId, class_subject_id: subjectId, grading_component_id: component.id, teacher_id: teacherId, score: raw.trim() === '' ? null : Number(raw), teacher_note: teacherNotes[student.id]?.trim() || null, status: submitForReview ? 'submitted' : 'draft' })
      }
    }
    if (payload.length) {
      const { error: gradeError } = await supabase.from('student_subject_grades').upsert(payload, { onConflict: 'student_id,grading_component_id' })
      if (gradeError) { setError(`Gagal menyimpan nilai: ${gradeError.message}`); setSaving(false); return }
    }
    if (isQuranProgram && isQuranEvaluationSemester) {
      for (const student of students) {
        const q = quran[student.id] ?? emptyQuran()
        if (!Object.values(q).some(v => v.trim() !== '')) continue
        const evaluator = manager ? (quranOwners[student.id] || evaluatorId) : userId
        if (!evaluator) { setError('Pilih guru evaluator Al-Qur’an terlebih dahulu.'); setSaving(false); return }
        const qPayload = { student_id: student.id, semester_id: semesterId, evaluator_teacher_id: evaluator, hafalan: q.tahfizh.trim() || null, jilid: q.jilid.trim() || null, tahsin: q.tahsin.trim() || null, makharijul_huruf: q.makharijul_huruf.trim() || null, tajwid: q.tajwid.trim() || null, evaluation_note: q.evaluation_note.trim() || null, status: submitForReview ? 'submitted' : 'draft' }
        const { error: qError } = await supabase.from('student_quran_evaluations').upsert(qPayload, { onConflict: 'student_id,semester_id' })
        if (qError) { setError(`Evaluasi Al-Qur’an ${student.full_name} gagal disimpan: ${qError.message}`); setSaving(false); return }
      }
    }
    setMessage(`${submitForReview ? 'Nilai berhasil dikirim untuk review' : 'Draf nilai berhasil disimpan'}: ${payload.length} baris komponen${isQuranProgram ? ' dan evaluasi Al-Qur’an yang diisi' : ''}.`)
    await loadGradeData(); setSaving(false)
  }

  async function publishClassReports() {
    if (!manager || !selectedYear || !students.length) return
    const ok = window.confirm(`Terbitkan snapshot rapor untuk ${students.length} santri di ${classes.find(c => c.id === classId)?.class_name ?? 'kelas ini'}? Rapor akan melalui tahap pengajuan, persetujuan, lalu penerbitan resmi.`)
    if (!ok) return

    setPublishing(true)
    setError('')
    setMessage('')

    const semesterIds = semesters
      .filter(s => s.academic_year_id === academicYearId)
      .map(s => s.id)

    if (!semesterIds.length) {
      setError('Tidak ada semester pada tahun akademik ini.')
      setPublishing(false)
      return
    }

    const [
      allSubjectsRes,
      existingCardsRes,
      allAnnualResultsRes,
      annualSettingsRes,
    ] = await Promise.all([
      supabase.from('class_subjects').select('id,class_id,subject_id,subject_name_snapshot,display_order').eq('academic_year_id', academicYearId).eq('class_id', classId).order('display_order'),
      supabase.from('student_report_cards').select('id,student_id,current_version,status').eq('academic_year_id', academicYearId).in('student_id', students.map(s => s.id)),
      supabase.from('student_subject_annual_results').select('*').eq('academic_year_id', academicYearId).in('student_id', students.map(s => s.id)),
      supabase.from('annual_grading_settings').select('semester_1_weight,semester_2_weight').eq('academic_year_id', academicYearId).maybeSingle(),
    ])

    const fetchError =
      allSubjectsRes.error ||
      existingCardsRes.error ||
      allAnnualResultsRes.error ||
      annualSettingsRes.error

    if (fetchError) {
      setError(`Gagal menyiapkan data rapor: ${fetchError.message}`)
      setPublishing(false)
      return
    }

    const subjectRows = allSubjectsRes.data ?? []
    const cardRows = existingCardsRes.data ?? []
    const annualResultRows = allAnnualResultsRes.data ?? []
    const annualSettings = annualSettingsRes.data

    if (!annualSettings || Math.abs(Number(annualSettings.semester_1_weight) + Number(annualSettings.semester_2_weight) - 100) > 0.01) {
      setError('Bobot tahunan belum disimpan atau total bobot Semester 1 dan Semester 2 bukan 100%.')
      setPublishing(false)
      return
    }

    if (!annualResultRows.length) {
      setError('Hasil nilai tahunan belum tersedia. Pastikan nilai kedua semester sudah dikirim untuk review dan komponen masing-masing berbobot 100%.')
      setPublishing(false)
      return
    }

    for (const student of students) {
      const rows = annualResultRows.filter((row: any) => row.student_id === student.id)
      const missingSubject = subjectRows.some((subject: any) => !rows.some((row: any) => row.subject_id === subject.subject_id))
      if (!rows.length || missingSubject || rows.some((row: any) => !row.is_annual_complete || row.annual_final_score == null)) {
        setError(`Nilai tahunan ${student.full_name} belum lengkap. Pastikan seluruh mata pelajaran memiliki nilai Semester 1 dan 2 yang lengkap, bobot komponen 100%, lalu kirim untuk review.`)
        setPublishing(false)
        return
      }
    }

    let published = 0
    let stoppedMessage = ''

    for (const student of students) {
      let existing = cardRows.find((c: any) => c.student_id === student.id) as any
      let reportCardId = existing?.id as string | undefined

      if (!reportCardId) {
        const { data: created, error: createError } = await supabase
          .from('student_report_cards')
          .insert({
            student_id: student.id,
            academic_year_id: academicYearId,
            status: 'draft',
          })
          .select('id,status')
          .single()

        if (createError || !created) {
          stoppedMessage = `Gagal membuat rapor ${student.full_name}: ${createError?.message ?? 'ID tidak dikembalikan.'}`
          break
        }

        reportCardId = created.id
        existing = { id: created.id, status: created.status }
      }

      const changeStatus = async (nextStatus: string) => {
        const { error: statusError } = await supabase
          .from('student_report_cards')
          .update({ status: nextStatus })
          .eq('id', reportCardId)
        return statusError
      }

      let status = String(existing?.status ?? 'draft')

      // Rapor yang pernah terbit wajib dibuka melalui alur revisi resmi.
      if (status === 'published') {
        const revisionError = await changeStatus('revision_required')
        if (revisionError) {
          stoppedMessage = `Gagal membuka revisi rapor ${student.full_name}: ${revisionError.message}`
          break
        }
        status = 'revision_required'
      }

      if (status === 'revision_required') {
        const draftError = await changeStatus('draft')
        if (draftError) {
          stoppedMessage = `Gagal mengembalikan rapor ${student.full_name} ke draf revisi: ${draftError.message}`
          break
        }
        status = 'draft'
      }

      if (status === 'draft') {
        const submitError = await changeStatus('submitted')
        if (submitError) {
          stoppedMessage = `Gagal mengajukan rapor ${student.full_name}: ${submitError.message}`
          break
        }
        status = 'submitted'
      }

      if (status === 'submitted') {
        const approveError = await changeStatus('approved')
        if (approveError) {
          stoppedMessage = `Gagal menyetujui rapor ${student.full_name}: ${approveError.message}`
          break
        }
        status = 'approved'
      }

      if (status !== 'approved') {
        stoppedMessage = `Status rapor ${student.full_name} tidak dapat diterbitkan dari status "${status}".`
        break
      }

      // Trigger database yang membuat snapshot resmi, menaikkan versi, dan mencatat audit.
      const publishError = await changeStatus('published')
      if (publishError) {
        stoppedMessage = `Gagal menerbitkan rapor ${student.full_name}: ${publishError.message}`
        break
      }

      published++
    }

    // Ambil kembali snapshot yang dibuat trigger database; jangan membuat snapshot/audit kedua dari aplikasi.
    const { data: refreshedCards, error: refreshedCardsError } = await supabase
      .from('student_report_cards')
      .select('id,student_id,current_version,status')
      .eq('academic_year_id', academicYearId)
      .eq('status', 'published')
      .in('student_id', students.map(s => s.id))

    if (refreshedCardsError) {
      setError(`Sebanyak ${published} rapor berhasil diproses, tetapi daftar rapor terbit gagal dimuat: ${refreshedCardsError.message}`)
      setPublishing(false)
      return
    }

    const publishedCards = refreshedCards ?? []
    const { data: refreshedSnapshots, error: refreshedSnapshotsError } = publishedCards.length
      ? await supabase
          .from('student_report_snapshots')
          .select('report_card_id,version_number,report_data')
          .in('report_card_id', publishedCards.map((c: any) => c.id))
      : { data: [], error: null }

    if (refreshedSnapshotsError) {
      setError(`Sebanyak ${published} rapor berhasil diproses, tetapi snapshot resmi gagal dimuat: ${refreshedSnapshotsError.message}`)
      setPublishing(false)
      return
    }

    const nextPublishedData: Record<string, any> = {}
    for (const card of publishedCards as any[]) {
      const snapshot = (refreshedSnapshots ?? []).find(
        (item: any) =>
          item.report_card_id === card.id &&
          Number(item.version_number) === Number(card.current_version)
      )
      if (snapshot?.report_data) nextPublishedData[card.student_id] = snapshot.report_data
    }

    setPublishedReportData(nextPublishedData)
    setPreviewStudentId(Object.keys(nextPublishedData)[0] ?? '')

    if (stoppedMessage) {
      setError(`${stoppedMessage} ${published} rapor berhasil diterbitkan sebelum proses dihentikan.`)
    } else {
      setMessage(`Berhasil menerbitkan ${published} snapshot rapor. Snapshot resmi dibuat oleh database dan menjadi arsip versi rapor.`)
    }

    setPublishing(false)
  }

  if (loading && !years.length) return <div style={{ ...panel, marginTop: 18 }}>Memuat data penilaian...</div>

  return <main style={{ marginTop: 18, color: '#20352a' }}>
    <section style={{ padding: 18, borderRadius: 16, marginBottom: 14, background: 'linear-gradient(130deg,#075b3a,#0a7650)', border: '1px solid #c5a04b', color: '#fff' }}>
      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, color: '#f4dfaa' }}>MODUL AKADEMIK • SIA GURU</div>
      <h2 style={{ margin: '7px 0', fontSize: 22 }}>{manager ? 'Pengelolaan Penilaian & Koreksi Nilai' : 'Input Nilai Santri'}</h2>
      <p style={{ margin: 0, fontSize: 13, color: '#e3f1e8', lineHeight: 1.5 }}>{manager ? 'Kelola komponen dan bobot, koreksi nilai, serta terbitkan snapshot rapor.' : 'Isi dan perbarui nilai sesuai mata pelajaran yang menjadi penugasan Anda.'}</p>
    </section>
    {error && <div role="alert" style={{ ...panel, borderColor: '#efc2bd', background: '#fff7f6', color: '#9d3028', fontSize: 13 }}>{error}</div>}
    {message && <div role="status" style={{ ...panel, borderColor: '#b9ddc7', background: '#f3fbf5', color: '#17633d', fontSize: 13 }}>{message}</div>}
    <section style={panel}>
      <h3 style={{ margin: '0 0 13px', color: '#075b3a', fontSize: 16 }}>1. Pilih Periode dan Kelas</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 320px),1fr))', gap: 14, alignItems: 'start' }}>
        <div><label style={label}>Tahun Akademik</label><select style={field} value={academicYearId} onChange={e => { setAcademicYearId(e.target.value); setSemesterId(''); setSubjectId('') }}><option value="">Pilih tahun</option>{years.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}</select></div>
        <div><label style={label}>Semester {manager ? '(dapat memilih periode lama)' : 'Aktif'}</label><select style={field} value={semesterId} onChange={e => setSemesterId(e.target.value)}><option value="">Pilih semester</option>{availableSemesters.map(s => <option key={s.id} value={s.id}>{s.semester_name}{s.status !== 'active' || !s.input_enabled ? ' · Ditutup' : ''}</option>)}</select></div>
        {canEvaluateQuranCrossProgram && !manager && <div style={{ gridColumn: '1 / -1', padding: 12, borderRadius: 11, border: '1px solid #d7e8dc', background: '#f5faf6' }}>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, color: '#24513a', fontSize: 13, lineHeight: 1.5 }}>
            <input type="checkbox" checked={quranCrossProgramMode} disabled={!isQuranEvaluationSemester || !inputOpen} onChange={e => { setQuranCrossProgramMode(e.target.checked); setSearch('') }} style={{ marginTop: 3, width: 17, height: 17, accentColor: '#087447' }} />
            <span><strong>Mode Evaluasi Al-Qur’an Dewasa / Ummi Dewasa</strong><br /><span style={{ color: '#68796d', fontSize: 11 }}>Pilih santri peserta dari seluruh program tanpa memilih kelas atau mata pelajaran resmi.</span></span>
          </label>
          {!isQuranEvaluationSemester && <p style={{ margin: '7px 0 0', color: '#8a6a28', fontSize: 11 }}>Evaluasi Al-Qur’an tersedia pada Semester 2.</p>}
          {isCrossProgramQuranMode && <p style={{ margin: '7px 0 0', color: '#68796d', fontSize: 11 }}>Daftar di bawah mencakup santri aktif yang terdaftar pada tahun akademik ini. Pilih hanya peserta Ummi Dewasa yang benar-benar Anda ajar.</p>}
        </div>}
        {!isCrossProgramQuranMode && <>
          <div><label style={label}>Program</label><select style={field} value={programId} onChange={e => { setProgramId(e.target.value); setSubjectId('') }}><option value="">Pilih program</option>{programs.map(p => <option key={p.id} value={p.id}>{p.program_name}</option>)}</select></div>
          <div><label style={label}>Kelas</label><select style={field} value={classId} onChange={e => { setClassId(e.target.value); setSubjectId('') }}><option value="">Pilih kelas</option>{classes.filter(c => c.program_id === programId).map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}</select></div>
          <div><label style={label}>Mata Pelajaran</label><select style={field} value={subjectId} onChange={e => setSubjectId(e.target.value)}><option value="">Pilih mata pelajaran</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.subject_name_snapshot}</option>)}</select></div>
        </>}
      </div>
      {manager && subjectId && <div style={{ marginTop: 14, padding: 13, borderRadius: 11, background: '#f5faf6', border: '1px solid #e0ebe2' }}><label style={label}>Guru pengampu untuk nilai baru</label><select style={field} value={gradeTeacherId} onChange={e => setGradeTeacherId(e.target.value)}><option value="">Pilih guru pengampu</option>{assignedTeachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select><p style={{ margin: '6px 0 0', color: '#718077', fontSize: 11, lineHeight: 1.5 }}>Menentukan guru yang saat ini bertanggung jawab atas mata pelajaran. Koreksi nilai mengikuti guru pengampu yang aktif.</p></div>}
      {!manager && <p style={{ margin: '10px 0 0', color: '#718077', fontSize: 12 }}>Daftar mata pelajaran mengikuti penugasan mengajar aktif Anda.</p>}
      {manager && selectedSemester && <p style={{ margin: '10px 0 0', color: '#718077', fontSize: 12 }}>Status periode input Guru: {inputOpen ? 'Dibuka' : 'Ditutup'}.</p>}
    </section>

    {manager && <section style={panel}>
      <h3 style={{ margin: '0 0 8px', color: '#075b3a', fontSize: 16 }}>2. Pengaturan Bobot Nilai Tahunan</h3>
      <p style={{ margin: '0 0 13px', color: '#68766d', fontSize: 12, lineHeight: 1.55 }}>Atur kontribusi masing-masing semester terhadap nilai akhir tahunan. Bobot standar madrasah adalah 50% untuk Semester 1 dan 50% untuk Semester 2.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 260px),1fr))', gap: 12 }}>
        <div style={{ padding: 14, border: '1px solid #dce9df', borderRadius: 12, background: '#f8fbf8' }}>
          <label style={label}>Kontribusi Semester 1 (%)</label>
          <input style={field} type="number" min="0" max="100" step="0.01" value={semester1Weight} onChange={e => setSemester1Weight(e.target.value)} />
          <p style={{ margin: '6px 0 0', color: '#718077', fontSize: 11 }}>UKD 1, UKD 2, dan UAS 1</p>
        </div>
        <div style={{ padding: 14, border: '1px solid #dce9df', borderRadius: 12, background: '#f8fbf8' }}>
          <label style={label}>Kontribusi Semester 2 (%)</label>
          <input style={field} type="number" min="0" max="100" step="0.01" value={semester2Weight} onChange={e => setSemester2Weight(e.target.value)} />
          <p style={{ margin: '6px 0 0', color: '#718077', fontSize: 11 }}>UKD 1, UKD 2, dan UAS 2</p>
        </div>
      </div>
      <p style={{ margin: '10px 0', color: Math.abs(annualWeightTotal - 100) < 0.01 ? '#17633d' : '#8a6a28', fontSize: 12, fontWeight: 700 }}>Total bobot tahunan: {annualWeightTotal.toFixed(2)}% {Math.abs(annualWeightTotal - 100) < 0.01 ? '✓' : '— target 100%'}</p>
      <button type="button" style={primary} disabled={configSaving || !academicYearId} onClick={() => void saveAnnualSettings()}>{configSaving ? 'Menyimpan...' : 'Simpan Bobot Semester'}</button>
    </section>}

    {manager && <section style={panel}>
      <h3 style={{ margin: '0 0 8px', color: '#075b3a', fontSize: 16 }}>3. Rincian Bobot UKD dan UAS</h3>
      <p style={{ margin: '0 0 12px', color: '#68766d', fontSize: 12, lineHeight: 1.55 }}>Bobot komponen diatur sebagai persentase di dalam semester terpilih. Kontribusi tahunan dihitung otomatis dari bobot semester dikalikan bobot komponen.</p>
      {!semesterId || !subjectId ? <p style={{ color: '#8a6a28', fontSize: 13 }}>Pilih semester dan mata pelajaran terlebih dahulu.</p> : <>
        <div style={{ padding: 12, borderRadius: 11, background: '#f5faf6', border: '1px solid #e0ebe2', marginBottom: 12 }}>
          <strong style={{ color: '#17633d', fontSize: 13 }}>{selectedSemester?.semester_name}</strong>
          <p style={{ margin: '5px 0 0', color: '#68766d', fontSize: 12 }}>Bobot semester terhadap nilai tahunan: {selectedSemester?.semester_number === 1 ? (Number(semester1Weight) || 0).toFixed(2) : (Number(semester2Weight) || 0).toFixed(2)}%</p>
        </div>
        <p style={{ margin: '0 0 10px', color: '#40564a', fontSize: 12 }}>Komponen standar: UKD 1, UKD 2, dan {selectedSemester?.semester_number === 1 ? 'UAS 1' : 'UAS 2'}.</p>
        <button type="button" style={secondary} disabled={configSaving} onClick={() => void initializeComponents()}>{configSaving ? 'Menyinkronkan...' : 'Siapkan / Sinkronkan 3 Komponen Standar'}</button>
        {components.length > 0 && <>
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead><tr style={{ background: '#f2f7f3', textAlign: 'left' }}>
                <th style={{ padding: 9 }}>Komponen</th><th style={{ padding: 9 }}>Bobot dalam semester (%)</th><th style={{ padding: 9 }}>Kontribusi tahunan (%)</th><th style={{ padding: 9 }}>Wajib</th>
              </tr></thead>
              <tbody>{components.filter(c => c.is_active).map(c => {
                const semesterShare = selectedSemester?.semester_number === 1 ? (Number(semester1Weight) || 0) : (Number(semester2Weight) || 0)
                const annualContribution = Number(c.weight || 0) * semesterShare / 100
                return <tr key={c.id} style={{ borderTop: '1px solid #e5ece6' }}>
                  <td style={{ padding: 8, fontWeight: 700 }}>{c.component_name}</td>
                  <td style={{ padding: 8, minWidth: 125 }}><input aria-label={`Bobot ${c.component_name}`} style={field} type="number" min="0" max="100" step="0.01" value={c.weight ?? 0} onChange={e => setComponents(p => p.map(x => x.id === c.id ? { ...x, weight: Number(e.target.value) } : x))} onBlur={() => void updateComponent(c, { weight: components.find(x => x.id === c.id)?.weight ?? c.weight })} /></td>
                  <td style={{ padding: 8, fontWeight: 700, color: '#17633d' }}>{annualContribution.toFixed(2)}%</td>
                  <td style={{ padding: 8 }}><input type="checkbox" checked={c.is_required} onChange={e => void updateComponent(c, { is_required: e.target.checked })} /></td>
                </tr>
              })}</tbody>
            </table>
          </div>
          <p style={{ margin: '10px 0 0', color: weightsValid ? '#17633d' : '#8a6a28', fontWeight: 700, fontSize: 12 }}>Total bobot komponen dalam semester: {weightTotal.toFixed(2)}% {weightsValid ? '✓' : '— target 100%'}</p>
          <p style={{ margin: '6px 0 0', color: '#68766d', fontSize: 11, lineHeight: 1.5 }}>Standar: UKD 1 25% × bobot semester 50% = 12,5% tahunan; UKD 2 12,5% tahunan; UAS 25% tahunan.</p>
        </>}
      </>}
    </section>}

    <section style={panel}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><div><h3 style={{ margin: 0, color: '#075b3a', fontSize: 16 }}>{manager ? '4. Daftar Santri dan Input/Koreksi Nilai' : '2. Daftar Santri dan Input Nilai'}</h3><p style={{ margin: '5px 0 0', color: '#68766d', fontSize: 12 }}>{isCrossProgramQuranMode ? 'Peserta Ummi Dewasa · Semua Program' : `${selectedProgram?.program_name ?? 'Program'} · ${classes.find(c => c.id === classId)?.class_name ?? 'Kelas'}`} · {selectedYear?.name ?? 'Tahun akademik'}</p></div><strong style={{ background: '#eef8f0', color: '#17633d', borderRadius: 20, padding: '7px 12px', fontSize: 12 }}>{students.length} santri</strong></div>
      <input style={{ ...field, margin: '13px 0' }} value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari nama atau nomor induk santri..." />
      {!subjectId && <div style={{ padding: 12, borderRadius: 10, background: '#fff8e8', color: '#75591d', fontSize: 13 }}>Pilih mata pelajaran untuk menampilkan kolom input nilai.</div>}
      {subjectId && !components.length && <div style={{ padding: 12, borderRadius: 10, background: '#fff8e8', color: '#75591d', fontSize: 13 }}>Komponen nilai belum tersedia untuk semester dan mata pelajaran ini.</div>}
      {visibleStudents.map((student, index) => <article key={student.id} style={{ border: '1px solid #e2ebe4', borderRadius: 12, padding: 12, marginTop: 10, background: '#fcfefc' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}><div style={{ width: 34, height: 34, borderRadius: 10, background: '#eaf5ed', color: '#17633d', display: 'grid', placeItems: 'center', fontWeight: 800 }}>{index + 1}</div><div style={{ flex: 1, minWidth: 0 }}><strong style={{ display: 'block', color: '#263d30', fontSize: 14 }}>{student.full_name}</strong><span style={{ color: '#7b8980', fontSize: 12 }}>{student.student_number ?? 'Tanpa nomor induk'}</span></div>{gradeOwners[student.id] && <span style={{ color: '#17633d', fontSize: 11, fontWeight: 700 }}>Nilai tersimpan</span>}</div>
        {subjectId && components.length > 0 && <><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(125px,1fr))', gap: 8 }}>{components.map(c => <div key={c.id}><label style={label}>{c.component_name} · {c.weight}%</label><input style={field} type="number" min="0" max="100" step="0.01" value={grades[student.id]?.[c.id] ?? ''} onChange={e => setScore(student.id, c.id, e.target.value)} placeholder="0–100" /></div>)}</div><div style={{ marginTop: 8 }}><label style={label}>Catatan nilai (opsional)</label><input style={field} value={teacherNotes[student.id] ?? ''} onChange={e => setTeacherNotes(p => ({ ...p, [student.id]: e.target.value }))} placeholder="Catatan perkembangan santri" /></div></>}
        {(isQuranProgram || isCrossProgramQuranMode) && isQuranEvaluationSemester && <div style={{ marginTop: 12, borderTop: '1px solid #e6eee8', paddingTop: 10 }}><strong style={{ display: 'block', color: '#075b3a', fontSize: 13, marginBottom: 8 }}>Evaluasi Al-Qur’an</strong>{manager && <div style={{ marginBottom: 8 }}><label style={label}>Guru evaluator</label><select style={field} value={quranOwners[student.id] || evaluatorId} onChange={e => { setQuranOwners(p => ({ ...p, [student.id]: e.target.value })); setEvaluatorId(e.target.value) }}><option value="">Pilih guru evaluator</option>{evaluators.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>}<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(135px,1fr))', gap: 8 }}>{(['tahfizh','jilid','tahsin','makharijul_huruf','tajwid'] as const).map(k => <div key={k}><label style={label}>{k.replaceAll('_', ' ').replace(/\b\w/g, x => x.toUpperCase())}</label><input style={field} value={quran[student.id]?.[k] ?? ''} onChange={e => setQuranValue(student.id, k, e.target.value)} placeholder="Isi evaluasi" /></div>)}</div><div style={{ marginTop: 8 }}><label style={label}>Catatan evaluasi Al-Qur’an</label><input style={field} value={quran[student.id]?.evaluation_note ?? ''} onChange={e => setQuranValue(student.id, 'evaluation_note', e.target.value)} /></div></div>}
      </article>)}
      {students.length === 0 && <p style={{ color: '#68766d', fontSize: 13 }}>Belum ada santri aktif pada kelas dan tahun akademik ini.</p>}
      {(isCrossProgramQuranMode || (subjectId && components.length > 0)) && <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 14 }}><button type="button" style={secondary} disabled={saving || loading || (!manager && !inputOpen)} onClick={() => void saveAll(false)}>{saving ? 'Menyimpan...' : 'Simpan Draf'}</button><button type="button" style={primary} disabled={saving || loading || (!manager && !inputOpen)} onClick={() => void saveAll(true)}>{saving ? 'Memproses...' : 'Kirim Nilai untuk Review'}</button></div>}
    </section>
        {!manager && <section style={panel}>
      <h3 style={{ margin: '0 0 8px', color: '#075b3a', fontSize: 16 }}>
        3. Pratinjau Nilai Tahunan Saya
      </h3>

      <p style={{ margin: '0 0 12px', color: '#68766d', fontSize: 12, lineHeight: 1.55 }}>
        Lihat hasil nilai tahunan santri untuk mata pelajaran yang Anda ampu.
        Nilai hanya ditampilkan jika penugasan dan hasil kedua semester lengkap.
      </p>

      <button
        type="button"
        style={secondary}
        disabled={previewing || loading || !students.length || !academicYearId}
        onClick={() => void previewTeacherReports()}
      >
        {previewing ? 'Menyiapkan pratinjau...' : 'Muat Pratinjau Nilai Tahunan'}
      </button>

      {Object.keys(teacherPreviewData).length > 0 && <>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0,1fr)',
          gap: 10,
          margin: '14px 0 12px'
        }}>
          <div>
            <label style={label}>Pilih santri</label>
            <select
              style={field}
              value={teacherPreviewStudentId}
              onChange={e => setTeacherPreviewStudentId(e.target.value)}
            >
              {students
                .filter(s => teacherPreviewData[s.id])
                .map(s => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {teacherPreviewStudentId &&
          teacherPreviewData[teacherPreviewStudentId] &&
          (() => {
            const report = teacherPreviewData[teacherPreviewStudentId]

            return (
              <ReportCardDesignPreview
                studentName={report.student.full_name}
                studentNumber={report.student.student_number ?? ''}
                programName={report.program_name}
                className={report.class.name}
                academicYear={report.academic_year.name}
                subjectResults={report.subjects.map((x: any) => ({
                  subject_name: x.subject_name,
                  score: x.annual_final_score,
                }))}
                showSupplementarySections={false}
              />
            )
          })()}
      </>}
    </section>}
    {manager && <section style={panel}>
      <h3 style={{ margin: '0 0 8px', color: '#075b3a', fontSize: 16 }}>
        4. Pratinjau Rapor Sebelum Publish
      </h3>

      <p style={{ margin: '0 0 12px', color: '#68766d', fontSize: 12 }}>
        Periksa rapor dan nilai akhir seluruh santri sebelum diterbitkan.
        Pratinjau ini tidak membuat snapshot permanen.
      </p>

      <button
        type="button"
        style={secondary}
        disabled={previewing || publishing || loading || !students.length}
        onClick={() => void previewClassReports()}
      >
        {previewing
          ? 'Menyiapkan pratinjau...'
          : 'Muat Pratinjau Sebelum Publish'}
      </button>

      {Object.keys(draftPreviewData).length > 0 && <>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0,1fr) 220px',
          gap: 10,
          alignItems: 'end',
          margin: '14px 0 12px'
        }}>
          <div>
            <label style={label}>Pilih santri untuk diperiksa</label>
            <select
              style={field}
              value={draftPreviewStudentId}
              onChange={e => setDraftPreviewStudentId(e.target.value)}
            >
              {students
                .filter(s => draftPreviewData[s.id])
                .map(s => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                  </option>
                ))}
            </select>
          </div>

          <span style={{ color: '#718077', fontSize: 11 }}>
            Belum diterbitkan
          </span>
        </div>

        {draftPreviewStudentId &&
          draftPreviewData[draftPreviewStudentId] &&
          (() => {
            const report = draftPreviewData[draftPreviewStudentId]

            const secondSemesterId =
              (report.semesters ?? []).find(
                (s: any) => s.semester_number === 2
              )?.id

            const q =
              (report.quran_evaluations ?? []).find(
                (x: any) => x.semester_id === secondSemesterId
              )

            return (
              <ReportCardDesignPreview
                studentName={report.student?.full_name}
                studentNumber={report.student?.student_number ?? ''}
                programName={report.program_name}
                className={report.class?.name}
                academicYear={report.academic_year?.name}
                subjectResults={(report.subjects ?? []).map(
                  (x: any) => ({
                    subject_name: x.subject_name,
                    score: x.annual_final_score,
                  })
                )}
                attendance={report.attendance}
                quran={q ? {
                  tahfizh: q.hafalan,
                  jilid: q.jilid,
                  tahsin: q.tahsin,
                  makharijul_huruf: q.makharijul_huruf,
                  tajwid: q.tajwid,
                } : null}
                teacherNote={(report.teacher_notes ?? [])
                  .filter(Boolean)
                  .join(' • ')}
              />
            )
          })()}
      </>}
    </section>}


    {manager && <section style={panel}>
      <h3 style={{ margin: '0 0 8px', color: '#075b3a', fontSize: 16 }}>5. Persetujuan dan Publikasi Rapor</h3>
      <p style={{ margin: '0 0 12px', color: '#68766d', fontSize: 12 }}>Menerbitkan snapshot permanen berdasarkan data nilai dan evaluasi yang tersimpan untuk seluruh santri pada kelas dan tahun akademik terpilih. Penerbitan versi baru tidak mengubah snapshot lama.</p>
      {!weightsValid && subjectId && <p style={{ color: '#8a6a28', fontSize: 12 }}>Periksa bobot mata pelajaran terpilih: total bobot aktif harus 100% sebelum rapor diterbitkan.</p>}
      <button type="button" style={primary} disabled={publishing || loading || !students.length} onClick={() => void publishClassReports()}>{publishing ? 'Menerbitkan snapshot...' : 'Setujui & Terbitkan Snapshot Rapor Kelas'}</button>
    </section>}
    {manager && Object.keys(publishedReportData).length > 0 && <section style={panel}>
      <h3 style={{ margin: '0 0 10px', color: '#075b3a', fontSize: 16 }}>6. Pratinjau Rapor Terbit</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 220px', gap: 10, alignItems: 'end', marginBottom: 12 }}>
        <div><label style={label}>Pilih santri</label><select style={field} value={previewStudentId} onChange={e => setPreviewStudentId(e.target.value)}>{students.filter(s => publishedReportData[s.id]).map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></div>
        <span style={{ color: '#718077', fontSize: 11 }}>Gunakan tombol Cetak pada pratinjau untuk menyimpan sebagai PDF.</span>
      </div>
      {previewStudentId && publishedReportData[previewStudentId] && (() => {
        const report = publishedReportData[previewStudentId]
        const secondSemesterId = (report.semesters ?? []).find((s: any) => s.semester_number === 2)?.id
        const q = (report.quran_evaluations ?? []).find((x: any) => x.semester_id === secondSemesterId)
        return <ReportCardDesignPreview
          studentName={report.student?.full_name}
          studentNumber={report.student?.student_number ?? ''}
          programName={report.program_name}
          className={report.class?.name}
          academicYear={report.academic_year?.name}
          subjectResults={(report.subjects ?? []).map((x: any) => ({ subject_name: x.subject_name, score: x.annual_final_score }))}
          attendance={report.attendance}
          quran={q ? { tahfizh: q.hafalan, jilid: q.jilid, tahsin: q.tahsin, makharijul_huruf: q.makharijul_huruf, tajwid: q.tajwid } : null}
          teacherNote={(report.teacher_notes ?? []).filter(Boolean).join(' • ')}
        />
      })()}
    </section>}
    {loading && <p style={{ color: '#718077', fontSize: 12, textAlign: 'center' }}>Memuat data...</p>}
  </main>
}
   
