import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type AcademicYear = {
  id: string; name: string; start_date: string; end_date: string; is_active: boolean
}
type Program = {
  id: string; program_code: string; program_name: string; display_order: number; is_active: boolean
}
type StudentClass = {
  id: string; program_id: string; class_code: string; class_name: string; level_order: number; is_active: boolean
}
type Student = {
  id: string
  student_number: string | null
  full_name: string
  gender: 'male' | 'female'
  birth_place: string | null
  birth_date: string | null
  address: string | null
  guardian_name: string | null
  guardian_phone: string | null
  guardian_relationship: string | null
  administrative_notes: string | null
  status: 'active' | 'inactive'
  enrollment_date: string
}
type Enrollment = {
  student_id: string
  academic_year_id: string
  program_id: string
  class_id: string
  effective_from: string
  effective_until: string | null
  status: 'active' | 'completed' | 'transferred' | 'withdrawn'
}
type StudentRow = Student & { enrollment: Enrollment | null }

const today = () => {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const inputStyle: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', border: '1px solid #D7E3DA',
  borderRadius: 9, padding: '11px 12px', background: '#fff', color: '#26352D', fontSize: 14,
}
const labelStyle: React.CSSProperties = {
  display: 'block', color: '#40564A', fontSize: 12, fontWeight: 700, marginBottom: 6,
}
const buttonStyle: React.CSSProperties = {
  border: 0, borderRadius: 9, padding: '10px 13px', background: '#087447',
  color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 12,
}
const secondaryStyle: React.CSSProperties = {
  border: '1px solid #D7E3DA', borderRadius: 9, padding: '9px 11px',
  background: '#fff', color: '#315441', fontWeight: 700, cursor: 'pointer', fontSize: 12,
}

export default function StudentManagement() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [classes, setClasses] = useState<StudentClass[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [filterProgram, setFilterProgram] = useState('all')
  const [filterClass, setFilterClass] = useState('all')

  // Form pendaftaran baru
  const [fullName, setFullName] = useState('')
  const [gender, setGender] = useState<'male' | 'female'>('male')
  const [academicYearId, setAcademicYearId] = useState('')
  const [programId, setProgramId] = useState('')
  const [classId, setClassId] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState(today())
  const [studentNumber, setStudentNumber] = useState('')
  const [birthPlace, setBirthPlace] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [address, setAddress] = useState('')
  const [guardianName, setGuardianName] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [guardianRelationship, setGuardianRelationship] = useState('')
  const [administrativeNotes, setAdministrativeNotes] = useState('')

  // Form edit identitas
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [editIdentity, setEditIdentity] = useState({
    full_name: '', gender: 'male' as 'male' | 'female', student_number: '',
    birth_place: '', birth_date: '', address: '', guardian_name: '',
    guardian_phone: '', guardian_relationship: '', administrative_notes: '',
  })

  // Form keputusan penempatan tahun akademik
  const [placementStudent, setPlacementStudent] = useState<StudentRow | null>(null)
  const [placementYearId, setPlacementYearId] = useState('')
  const [placementProgramId, setPlacementProgramId] = useState('')
  const [placementClassId, setPlacementClassId] = useState('')
  const [placementReason, setPlacementReason] = useState('Naik kelas')
  const [placementNotes, setPlacementNotes] = useState('')

  // Form keluar/aktivasi kembali
  const [statusStudent, setStatusStudent] = useState<StudentRow | null>(null)
  const [statusDate, setStatusDate] = useState(today())
  const [statusReason, setStatusReason] = useState('')
  const [statusNotes, setStatusNotes] = useState('')
  const [reactivateYearId, setReactivateYearId] = useState('')
  const [reactivateProgramId, setReactivateProgramId] = useState('')
  const [reactivateClassId, setReactivateClassId] = useState('')

  const activeClasses = useMemo(
    () => classes.filter(item => item.is_active && item.program_id === programId),
    [classes, programId],
  )
  const activeYear = years.find(item => item.id === academicYearId)
  const placementClasses = classes.filter(item => item.is_active && item.program_id === placementProgramId)
  const reactivateClasses = classes.filter(item => item.is_active && item.program_id === reactivateProgramId)
  const reactivateYear = years.find(item => item.id === reactivateYearId)

  const rows = useMemo<StudentRow[]>(() => students.map(student => {
    const history = enrollments.filter(item => item.student_id === student.id)
      .sort((a, b) => b.effective_from.localeCompare(a.effective_from))
    return { ...student, enrollment: history.find(item => item.status === 'active') ?? history[0] ?? null }
  }), [students, enrollments])

  const filteredRows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('id-ID')
    return rows.filter(row => {
      const matchesSearch = !term ||
        (row.full_name ?? '').toLocaleLowerCase('id-ID').includes(term) ||
        (row.student_number ?? '').toLocaleLowerCase('id-ID').includes(term)
      const matchesProgram = filterProgram === 'all' || row.enrollment?.program_id === filterProgram
      const matchesClass = filterClass === 'all' || row.enrollment?.class_id === filterClass
      return matchesSearch && matchesProgram && matchesClass
    })
  }, [rows, search, filterProgram, filterClass])

  async function loadData() {
    setLoading(true)
    setError('')
    const [yearsResult, programsResult, classesResult, studentsResult, enrollmentsResult] = await Promise.all([
      supabase.from('academic_years').select('id,name,start_date,end_date,is_active').order('start_date', { ascending: false }),
      supabase.from('education_programs').select('id,program_code,program_name,display_order,is_active').order('display_order'),
      supabase.from('student_classes').select('id,program_id,class_code,class_name,level_order,is_active').order('level_order'),
      supabase.from('students').select('id,student_number,full_name,gender,birth_place,birth_date,address,guardian_name,guardian_phone,guardian_relationship,administrative_notes,status,enrollment_date').order('full_name'),
      supabase.from('student_class_enrollments').select('student_id,academic_year_id,program_id,class_id,effective_from,effective_until,status').order('effective_from', { ascending: false }),
    ])
    const firstError = yearsResult.error || programsResult.error || classesResult.error || studentsResult.error || enrollmentsResult.error
    if (firstError) {
      setError(`Gagal memuat data santri: ${firstError.message}`)
      setLoading(false)
      return
    }
    const yearData = (yearsResult.data ?? []) as AcademicYear[]
    const programData = (programsResult.data ?? []) as Program[]
    const classData = (classesResult.data ?? []) as StudentClass[]
    setYears(yearData); setPrograms(programData); setClasses(classData)
    setStudents((studentsResult.data ?? []) as Student[])
    setEnrollments((enrollmentsResult.data ?? []) as Enrollment[])
    const currentYear = yearData.find(item => item.is_active)
    if (currentYear) setAcademicYearId(current => current || currentYear.id)
    const firstProgram = programData.find(item => item.is_active)
    if (firstProgram) {
      setProgramId(current => current || firstProgram.id)
      const firstClass = classData.find(item => item.is_active && item.program_id === firstProgram.id)
      if (firstClass) setClassId(current => current || firstClass.id)
    }
    setLoading(false)
  }

  useEffect(() => { void loadData() }, [])
  useEffect(() => {
    if (!activeClasses.some(item => item.id === classId)) setClassId(activeClasses[0]?.id ?? '')
  }, [programId, classes])

  function resetRegistration() {
    setFullName(''); setGender('male'); setStudentNumber(''); setBirthPlace(''); setBirthDate('')
    setAddress(''); setGuardianName(''); setGuardianPhone(''); setGuardianRelationship('')
    setAdministrativeNotes(''); setEffectiveFrom(today())
  }

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setMessage(''); setError('')
    if (!fullName.trim() || !academicYearId || !programId || !classId || !effectiveFrom) {
      setError('Nama santri, tahun akademik, program, kelas, dan tanggal mulai wajib diisi.')
      setSaving(false); return
    }
    if (birthDate && birthDate > today()) {
      setError('Tanggal lahir tidak boleh berada di masa depan.'); setSaving(false); return
    }
    if (activeYear && (effectiveFrom < activeYear.start_date || effectiveFrom > activeYear.end_date)) {
      setError('Tanggal mulai penempatan harus berada dalam rentang tahun akademik yang dipilih.')
      setSaving(false); return
    }
    const { data, error: rpcError } = await supabase.rpc('register_student_v1', {
      p_full_name: fullName.trim(), p_gender: gender, p_academic_year_id: academicYearId,
      p_program_id: programId, p_class_id: classId, p_effective_from: effectiveFrom,
      p_student_number: studentNumber.trim() || null, p_birth_place: birthPlace.trim() || null,
      p_birth_date: birthDate || null, p_address: address.trim() || null,
      p_guardian_name: guardianName.trim() || null, p_guardian_phone: guardianPhone.trim() || null,
      p_guardian_relationship: guardianRelationship.trim() || null,
      p_administrative_notes: administrativeNotes.trim() || null,
    })
    if (rpcError) {
      setError(`Pendaftaran gagal: ${rpcError.message}`); setSaving(false); return
    }
    setMessage(`Santri berhasil didaftarkan. ID data: ${data}`)
    resetRegistration(); setShowForm(false); await loadData(); setSaving(false)
  }

  function openIdentity(row: StudentRow) {
    setEditingStudent(row)
    setEditIdentity({
      full_name: row.full_name ?? '', gender: row.gender ?? 'male',
      student_number: row.student_number ?? '', birth_place: row.birth_place ?? '',
      birth_date: row.birth_date ?? '', address: row.address ?? '',
      guardian_name: row.guardian_name ?? '', guardian_phone: row.guardian_phone ?? '',
      guardian_relationship: row.guardian_relationship ?? '',
      administrative_notes: row.administrative_notes ?? '',
    })
    setError(''); setMessage('')
  }

  async function handleSaveIdentity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingStudent) return
    if (editIdentity.birth_date && editIdentity.birth_date > today()) {
      setError('Tanggal lahir tidak boleh berada di masa depan.'); return
    }
    setSaving(true); setError(''); setMessage('')
    const { error: rpcError } = await supabase.rpc('update_student_identity_v1', {
      p_student_id: editingStudent.id,
      p_full_name: editIdentity.full_name.trim(),
      p_gender: editIdentity.gender,
      p_student_number: editIdentity.student_number.trim() || null,
      p_birth_place: editIdentity.birth_place.trim() || null,
      p_birth_date: editIdentity.birth_date || null,
      p_address: editIdentity.address.trim() || null,
      p_guardian_name: editIdentity.guardian_name.trim() || null,
      p_guardian_phone: editIdentity.guardian_phone.trim() || null,
      p_guardian_relationship: editIdentity.guardian_relationship.trim() || null,
      p_administrative_notes: editIdentity.administrative_notes.trim() || null,
    })
    if (rpcError) {
      setError(`Perubahan identitas gagal: ${rpcError.message}`); setSaving(false); return
    }
    setMessage(`Identitas ${editIdentity.full_name.trim()} berhasil diperbarui.`)
    setEditingStudent(null); await loadData(); setSaving(false)
  }

  function openPlacement(row: StudentRow) {
    setPlacementStudent(row)
    const nextYear = years.find(year => year.is_active && year.start_date > (row.enrollment?.effective_from ?? ''))
      ?? years.find(year => year.start_date > (row.enrollment?.effective_from ?? ''))
    const oldProgram = programs.find(item => item.id === row.enrollment?.program_id)
    setPlacementYearId(nextYear?.id ?? '')
    setPlacementProgramId(oldProgram?.id ?? programs.find(item => item.is_active)?.id ?? '')
    setPlacementClassId(row.enrollment?.class_id ?? '')
    setPlacementReason('Naik kelas'); setPlacementNotes('')
    setError(''); setMessage('')
  }

  async function handlePlacement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!placementStudent) return
    const year = years.find(item => item.id === placementYearId)
    if (!year || !placementProgramId || !placementClassId) {
      setError('Tahun akademik, program, dan kelas tujuan wajib dipilih.'); return
    }
    if (year.start_date <= (placementStudent.enrollment?.effective_from ?? '')) {
      setError('Tahun akademik tujuan harus dimulai setelah tanggal mulai penempatan sebelumnya.'); return
    }
    setSaving(true); setError(''); setMessage('')
    const { error: rpcError } = await supabase.rpc('promote_student_v1', {
      p_student_id: placementStudent.id,
      p_new_academic_year_id: placementYearId,
      p_new_program_id: placementProgramId,
      p_new_class_id: placementClassId,
      p_change_reason: placementReason,
      p_notes: placementNotes.trim() || null,
    })
    if (rpcError) {
      setError(`Keputusan penempatan gagal: ${rpcError.message}`); setSaving(false); return
    }
    setMessage(`Penempatan ${placementStudent.full_name} berhasil diperbarui mulai ${year.start_date}. Riwayat penempatan sebelumnya tetap disimpan.`)
    setPlacementStudent(null); await loadData(); setSaving(false)
  }

  function openStatus(row: StudentRow) {
    setStatusStudent(row); setStatusDate(today()); setStatusReason(''); setStatusNotes('')
    const activeYear = years.find(year => year.is_active)
    const oldProgram = programs.find(item => item.id === row.enrollment?.program_id)
    setReactivateYearId(activeYear?.id ?? '')
    setReactivateProgramId(oldProgram?.id ?? programs.find(item => item.is_active)?.id ?? '')
    setReactivateClassId(row.enrollment?.class_id ?? '')
    setError(''); setMessage('')
  }

  async function handleDeactivate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!statusStudent) return
    if (!statusReason.trim() || !statusDate) {
      setError('Tanggal efektif dan alasan penonaktifan wajib diisi.'); return
    }
    if (statusStudent.enrollment?.effective_from && statusDate <= statusStudent.enrollment.effective_from) {
      setError('Tanggal penonaktifan harus setelah tanggal mulai penempatan aktif.'); return
    }
    setSaving(true); setError(''); setMessage('')
    const { error: rpcError } = await supabase.rpc('deactivate_student_v1', {
      p_student_id: statusStudent.id,
      p_effective_date: statusDate,
      p_reason: statusReason.trim(),
      p_notes: statusNotes.trim() || null,
    })
    if (rpcError) {
      setError(`Penonaktifan gagal: ${rpcError.message}`); setSaving(false); return
    }
    setMessage(`${statusStudent.full_name} berhasil dinonaktifkan. Riwayat penempatannya tetap tersimpan.`)
    setStatusStudent(null); await loadData(); setSaving(false)
  }

  async function handleReactivate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!statusStudent) return
    const year = years.find(item => item.id === reactivateYearId)
    if (!year || !reactivateProgramId || !reactivateClassId || !statusDate) {
      setError('Tahun akademik, program, kelas, dan tanggal efektif wajib dipilih.'); return
    }
    if (statusDate < year.start_date || statusDate > year.end_date) {
      setError('Tanggal efektif harus berada dalam rentang tahun akademik yang dipilih.'); return
    }
    setSaving(true); setError(''); setMessage('')
    const { error: rpcError } = await supabase.rpc('reactivate_student_v1', {
      p_student_id: statusStudent.id,
      p_academic_year_id: reactivateYearId,
      p_program_id: reactivateProgramId,
      p_class_id: reactivateClassId,
      p_effective_from: statusDate,
      p_reason: statusReason.trim() || 'Aktivasi kembali santri',
      p_notes: statusNotes.trim() || null,
    })
    if (rpcError) {
      setError(`Aktivasi kembali gagal: ${rpcError.message}`); setSaving(false); return
    }
    setMessage(`${statusStudent.full_name} berhasil diaktifkan kembali.`)
    setStatusStudent(null); await loadData(); setSaving(false)
  }

  function getProgramName(value?: string) {
    return programs.find(item => item.id === value)?.program_name ?? '—'
  }
  function getClassName(value?: string) {
    return classes.find(item => item.id === value)?.class_name ?? 'Belum ditempatkan'
  }

  const modalStyle: React.CSSProperties = {
    position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,35,24,.55)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12,
  }
  const panelStyle: React.CSSProperties = {
    background: '#fff', borderRadius: 15, padding: 18, width: 'min(100%, 720px)',
    maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 15px 45px rgba(0,0,0,.2)',
  }
  const field = (label: string, control: React.ReactNode) => (
    <label><span style={labelStyle}>{label}</span>{control}</label>
  )

  return (
    <section style={{ marginTop: 20, color: '#26352D' }}>
      <header style={{ background: 'linear-gradient(135deg, #075D39, #087447)', color: '#fff', borderRadius: 16, padding: '20px 18px', marginBottom: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.1, color: '#F3DFA8' }}>ADMINISTRASI SANTRI</div>
        <h2 style={{ margin: '5px 0', fontSize: 22 }}>Data Santri</h2>
        <p style={{ margin: 0, color: '#E2F1E8', fontSize: 13, lineHeight: 1.5 }}>
          Pendaftaran, koreksi identitas, keputusan penempatan, dan status santri.
        </p>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ fontSize: 13, color: '#64756A' }}>Total data santri: <strong style={{ color: '#174B35' }}>{students.length}</strong></div>
        <button type="button" onClick={() => { setError(''); setMessage(''); setShowForm(value => !value) }} style={buttonStyle}>
          {showForm ? 'Tutup Formulir' : '+ Daftarkan Santri'}
        </button>
      </div>

      {message && <div role="status" style={{ background: '#EAF5ED', color: '#17613D', border: '1px solid #C8E4D0', padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13 }}>{message}</div>}
      {error && <div role="alert" style={{ background: '#FFF1EF', color: '#9B332A', border: '1px solid #F0CBC5', padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13 }}>{error}</div>}

      {showForm && <form onSubmit={handleRegister} style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 14, padding: 16, marginBottom: 18 }}>
        <h3 style={{ color: '#174B35', fontSize: 17, margin: '0 0 14px' }}>Formulir Pendaftaran Santri</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12 }}>
          {field('Nama lengkap *', <input required value={fullName} onChange={e => setFullName(e.target.value)} style={inputStyle} placeholder="Nama lengkap santri" />)}
          {field('Jenis kelamin *', <select value={gender} onChange={e => setGender(e.target.value as 'male' | 'female')} style={inputStyle}><option value="male">Laki-laki</option><option value="female">Perempuan</option></select>)}
          {field('Nomor induk (opsional)', <input value={studentNumber} onChange={e => setStudentNumber(e.target.value.toUpperCase())} style={inputStyle} placeholder="Kosongkan untuk nomor otomatis" />)}
          {field('Tempat lahir', <input value={birthPlace} onChange={e => setBirthPlace(e.target.value)} style={inputStyle} />)}
          {field('Tanggal lahir', <input type="date" max={today()} value={birthDate} onChange={e => setBirthDate(e.target.value)} style={inputStyle} />)}
          {field('Tahun akademik *', <select required value={academicYearId} onChange={e => setAcademicYearId(e.target.value)} style={inputStyle}><option value="">Pilih tahun akademik</option>{years.map(item => <option key={item.id} value={item.id}>{item.name}{item.is_active ? ' (Aktif)' : ''}</option>)}</select>)}
          {field('Program *', <select required value={programId} onChange={e => setProgramId(e.target.value)} style={inputStyle}><option value="">Pilih program</option>{programs.filter(item => item.is_active).map(item => <option key={item.id} value={item.id}>{item.program_name}</option>)}</select>)}
          {field('Kelas *', <select required value={classId} onChange={e => setClassId(e.target.value)} style={inputStyle}><option value="">Pilih kelas</option>{activeClasses.map(item => <option key={item.id} value={item.id}>{item.class_name}</option>)}</select>)}
          {field('Tanggal mulai penempatan *', <input type="date" required min={activeYear?.start_date} max={activeYear?.end_date} value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} style={inputStyle} />)}
          {field('Nama wali santri', <input value={guardianName} onChange={e => setGuardianName(e.target.value)} style={inputStyle} />)}
          {field('Nomor HP wali', <input type="tel" value={guardianPhone} onChange={e => setGuardianPhone(e.target.value)} style={inputStyle} />)}
          {field('Hubungan dengan santri', <input value={guardianRelationship} onChange={e => setGuardianRelationship(e.target.value)} style={inputStyle} />)}
        </div>
        {field('Alamat', <textarea rows={2} value={address} onChange={e => setAddress(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />)}
        {field('Catatan administrasi', <textarea rows={2} value={administrativeNotes} onChange={e => setAdministrativeNotes(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />)}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, marginTop: 14 }}>
          <button type="submit" disabled={saving} style={buttonStyle}>{saving ? 'Menyimpan...' : 'Simpan Pendaftaran'}</button>
          <button type="button" disabled={saving} onClick={() => { resetRegistration(); setShowForm(false) }} style={secondaryStyle}>Batal</button>
        </div>
        <p style={{ color: '#7A8980', fontSize: 11, lineHeight: 1.5, margin: '12px 0 0' }}>Nomor induk akan dibuat otomatis jika dikosongkan, mengikuti fungsi pendaftaran yang sudah ada.</p>
      </form>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 9, marginBottom: 12 }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari nama atau nomor induk..." style={inputStyle} />
        <select value={filterProgram} onChange={e => { setFilterProgram(e.target.value); setFilterClass('all') }} style={inputStyle}>
          <option value="all">Semua program</option>{programs.map(item => <option key={item.id} value={item.id}>{item.program_name}</option>)}
        </select>
        <select value={filterClass} onChange={e => setFilterClass(e.target.value)} style={inputStyle}>
          <option value="all">Semua kelas</option>{classes.filter(item => filterProgram === 'all' || item.program_id === filterProgram).map(item => <option key={item.id} value={item.id}>{item.class_name}</option>)}
        </select>
      </div>

      <div style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, overflow: 'hidden' }}>
        {loading ? <p style={{ padding: 18, color: '#718078', fontSize: 13 }}>Memuat data santri...</p>
          : filteredRows.length === 0 ? <p style={{ padding: 18, color: '#718078', fontSize: 13, textAlign: 'center' }}>Belum ada data santri yang sesuai.</p>
          : <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 850, fontSize: 12 }}>
              <thead><tr style={{ background: '#F0F6F1', color: '#315441', textAlign: 'left' }}>
                <th style={{ padding: 11 }}>Nomor Induk</th><th style={{ padding: 11 }}>Nama Santri</th>
                <th style={{ padding: 11 }}>Program / Kelas</th><th style={{ padding: 11 }}>Status</th>
                <th style={{ padding: 11 }}>Pengelolaan</th>
              </tr></thead>
              <tbody>{filteredRows.map(row => <tr key={row.id} style={{ borderTop: '1px solid #EDF1EE' }}>
                <td style={{ padding: 11, whiteSpace: 'nowrap', fontWeight: 700, color: '#42604D' }}>{row.student_number || '—'}</td>
                <td style={{ padding: 11 }}><div style={{ fontWeight: 700, color: '#26352D' }}>{row.full_name}</div><div style={{ color: '#849188', fontSize: 11 }}>{row.gender === 'male' ? 'Laki-laki' : 'Perempuan'}</div></td>
                <td style={{ padding: 11 }}><div>{getProgramName(row.enrollment?.program_id)}</div><div style={{ color: '#849188', fontSize: 11 }}>{getClassName(row.enrollment?.class_id)}</div></td>
                <td style={{ padding: 11 }}><span style={{ display: 'inline-block', padding: '4px 8px', borderRadius: 99, background: row.status === 'active' ? '#EAF5ED' : '#F1F2F1', color: row.status === 'active' ? '#17613D' : '#68736C', fontWeight: 700, fontSize: 11 }}>{row.status === 'active' ? 'Aktif' : 'Tidak aktif'}</span></td>
                <td style={{ padding: 9 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <button type="button" onClick={() => openIdentity(row)} style={secondaryStyle}>Edit Identitas</button>
                    {row.status === 'active' ? <>
                      <button type="button" onClick={() => openPlacement(row)} style={secondaryStyle}>Keputusan Kelas</button>
                      <button type="button" onClick={() => openStatus(row)} style={{ ...secondaryStyle, color: '#9B332A', borderColor: '#E8C9C4' }}>Nonaktifkan</button>
                    </> : <button type="button" onClick={() => openStatus(row)} style={buttonStyle}>Aktifkan Kembali</button>}
                  </div>
                </td>
              </tr>)}</tbody>
            </table>
          </div>}
      </div>
      <p style={{ color: '#89958D', fontSize: 11, lineHeight: 1.5, marginTop: 10 }}>
        Setiap keputusan kelas membuat riwayat penempatan baru pada tahun akademik tujuan. Data identitas, riwayat kelas, dan absensi lama tidak dihapus.
      </p>

      {editingStudent && <div style={modalStyle}><section style={panelStyle}>
        <h3 style={{ margin: '0 0 6px', color: '#075d39' }}>Edit Identitas Santri</h3>
        <p style={{ margin: '0 0 16px', color: '#718077', fontSize: 12 }}>{editingStudent.full_name} · Perubahan tidak mengubah riwayat kelas dan absensi.</p>
        <form onSubmit={handleSaveIdentity}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12 }}>
            {field('Nama lengkap *', <input required maxLength={150} value={editIdentity.full_name} onChange={e => setEditIdentity(v => ({ ...v, full_name: e.target.value }))} style={inputStyle} />)}
            {field('Jenis kelamin', <select value={editIdentity.gender} onChange={e => setEditIdentity(v => ({ ...v, gender: e.target.value as 'male' | 'female' }))} style={inputStyle}><option value="male">Laki-laki</option><option value="female">Perempuan</option></select>)}
            {field('Nomor induk', <input value={editIdentity.student_number} onChange={e => setEditIdentity(v => ({ ...v, student_number: e.target.value.toUpperCase() }))} style={inputStyle} />)}
            {field('Tempat lahir', <input value={editIdentity.birth_place} onChange={e => setEditIdentity(v => ({ ...v, birth_place: e.target.value }))} style={inputStyle} />)}
            {field('Tanggal lahir', <input type="date" max={today()} value={editIdentity.birth_date} onChange={e => setEditIdentity(v => ({ ...v, birth_date: e.target.value }))} style={inputStyle} />)}
            {field('Nama wali', <input value={editIdentity.guardian_name} onChange={e => setEditIdentity(v => ({ ...v, guardian_name: e.target.value }))} style={inputStyle} />)}
            {field('Nomor HP wali', <input value={editIdentity.guardian_phone} onChange={e => setEditIdentity(v => ({ ...v, guardian_phone: e.target.value }))} style={inputStyle} />)}
            {field('Hubungan dengan santri', <input value={editIdentity.guardian_relationship} onChange={e => setEditIdentity(v => ({ ...v, guardian_relationship: e.target.value }))} style={inputStyle} />)}
          </div>
          {field('Alamat', <textarea rows={2} value={editIdentity.address} onChange={e => setEditIdentity(v => ({ ...v, address: e.target.value }))} style={{ ...inputStyle, resize: 'vertical' }} />)}
          {field('Catatan administrasi', <textarea rows={2} value={editIdentity.administrative_notes} onChange={e => setEditIdentity(v => ({ ...v, administrative_notes: e.target.value }))} style={{ ...inputStyle, resize: 'vertical' }} />)}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            <button type="submit" disabled={saving} style={buttonStyle}>{saving ? 'Menyimpan...' : 'Simpan Identitas'}</button>
            <button type="button" disabled={saving} onClick={() => setEditingStudent(null)} style={secondaryStyle}>Batal</button>
          </div>
        </form>
      </section></div>}

      {placementStudent && <div style={modalStyle}><section style={panelStyle}>
        <h3 style={{ margin: '0 0 6px', color: '#075d39' }}>Keputusan Penempatan Santri</h3>
        <p style={{ margin: '0 0 14px', color: '#718077', fontSize: 12 }}>{placementStudent.full_name} · Penempatan sebelumnya: {getProgramName(placementStudent.enrollment?.program_id)} / {getClassName(placementStudent.enrollment?.class_id)}</p>
        <form onSubmit={handlePlacement}>
          {field('Keputusan', <select value={placementReason} onChange={e => setPlacementReason(e.target.value)} style={inputStyle}>
            <option value="Naik kelas">Naik kelas</option><option value="Tidak naik kelas">Tidak naik kelas</option><option value="Pindah program/kelas">Pindah program/kelas</option>
          </select>)}
          {field('Tahun akademik berikutnya *', <select required value={placementYearId} onChange={e => setPlacementYearId(e.target.value)} style={inputStyle}>
            <option value="">Pilih tahun akademik</option>{years.filter(item => item.start_date > (placementStudent.enrollment?.effective_from ?? '')).map(item => <option key={item.id} value={item.id}>{item.name} · mulai {item.start_date}</option>)}
          </select>)}
          {field('Program tujuan *', <select required value={placementProgramId} onChange={e => { setPlacementProgramId(e.target.value); setPlacementClassId('') }} style={inputStyle}>
            <option value="">Pilih program</option>{programs.filter(item => item.is_active).map(item => <option key={item.id} value={item.id}>{item.program_name}</option>)}
          </select>)}
          {field('Kelas tujuan *', <select required value={placementClassId} onChange={e => setPlacementClassId(e.target.value)} style={inputStyle}>
            <option value="">Pilih kelas</option>{placementClasses.map(item => <option key={item.id} value={item.id}>{item.class_name}</option>)}
          </select>)}
          <p style={{ margin: '-4px 0 12px', color: '#718077', fontSize: 11, lineHeight: 1.5 }}>
            Untuk “Tidak naik kelas”, pilih kembali kelas yang sama. Sistem tetap membuat penempatan baru pada tahun akademik berikutnya.
          </p>
          {field('Alasan/catatan keputusan', <textarea rows={3} value={placementNotes} onChange={e => setPlacementNotes(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} placeholder="Tuliskan pertimbangan atau keterangan keputusan..." />)}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <button type="submit" disabled={saving || !placementYearId} style={buttonStyle}>{saving ? 'Menyimpan...' : 'Simpan Keputusan'}</button>
            <button type="button" disabled={saving} onClick={() => setPlacementStudent(null)} style={secondaryStyle}>Batal</button>
          </div>
        </form>
      </section></div>}

      {statusStudent && <div style={modalStyle}><section style={panelStyle}>
        <h3 style={{ margin: '0 0 6px', color: '#075d39' }}>{statusStudent.status === 'active' ? 'Nonaktifkan Santri' : 'Aktifkan Kembali Santri'}</h3>
        <p style={{ margin: '0 0 14px', color: '#718077', fontSize: 12 }}>{statusStudent.full_name}</p>
        {statusStudent.status === 'active' ? <form onSubmit={handleDeactivate}>
          {field('Tanggal efektif *', <input type="date" required min={statusStudent.enrollment?.effective_from ? `${statusStudent.enrollment.effective_from.slice(0, 4)}-01-01` : undefined} value={statusDate} onChange={e => setStatusDate(e.target.value)} style={inputStyle} />)}
          {field('Alasan penonaktifan *', <input required value={statusReason} onChange={e => setStatusReason(e.target.value)} style={inputStyle} placeholder="Contoh: mengundurkan diri/pindah" />)}
          {field('Catatan tambahan', <textarea rows={2} value={statusNotes} onChange={e => setStatusNotes(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />)}
          <p style={{ margin: '0 0 12px', color: '#8b5a22', fontSize: 11, lineHeight: 1.5 }}>Penonaktifan akan menutup penempatan aktif sehari sebelum tanggal efektif dan mempertahankan seluruh riwayat.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="submit" disabled={saving} style={{ ...buttonStyle, background: '#a83c32' }}>{saving ? 'Memproses...' : 'Konfirmasi Nonaktifkan'}</button><button type="button" onClick={() => setStatusStudent(null)} style={secondaryStyle}>Batal</button></div>
        </form> : <form onSubmit={handleReactivate}>
          {field('Tahun akademik *', <select required value={reactivateYearId} onChange={e => setReactivateYearId(e.target.value)} style={inputStyle}><option value="">Pilih tahun akademik</option>{years.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>)}
          {field('Program *', <select required value={reactivateProgramId} onChange={e => { setReactivateProgramId(e.target.value); setReactivateClassId('') }} style={inputStyle}><option value="">Pilih program</option>{programs.filter(item => item.is_active).map(item => <option key={item.id} value={item.id}>{item.program_name}</option>)}</select>)}
          {field('Kelas *', <select required value={reactivateClassId} onChange={e => setReactivateClassId(e.target.value)} style={inputStyle}><option value="">Pilih kelas</option>{reactivateClasses.map(item => <option key={item.id} value={item.id}>{item.class_name}</option>)}</select>)}
          {field('Tanggal efektif *', <input type="date" required min={reactivateYear?.start_date} max={reactivateYear?.end_date} value={statusDate} onChange={e => setStatusDate(e.target.value)} style={inputStyle} />)}
          {field('Alasan aktivasi kembali', <input value={statusReason} onChange={e => setStatusReason(e.target.value)} style={inputStyle} placeholder="Opsional" />)}
          {field('Catatan tambahan', <textarea rows={2} value={statusNotes} onChange={e => setStatusNotes(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />)}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="submit" disabled={saving} style={buttonStyle}>{saving ? 'Memproses...' : 'Aktifkan Kembali'}</button><button type="button" onClick={() => setStatusStudent(null)} style={secondaryStyle}>Batal</button></div>
        </form>}
      </section></div>}
    </section>
  )
}
