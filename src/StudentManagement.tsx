import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type AcademicYear = {
  id: string
  name: string
  start_date: string
  end_date: string
  is_active: boolean
}

type Program = {
  id: string
  program_code: string
  program_name: string
  display_order: number
  is_active: boolean
}

type StudentClass = {
  id: string
  program_id: string
  class_code: string
  class_name: string
  level_order: number
  is_active: boolean
}

type Student = {
  id: string
  student_number: string
  full_name: string
  gender: 'male' | 'female'
  birth_date: string | null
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

type StudentRow = Student & {
  enrollment: Enrollment | null
}

const today = () => {
  const date = new Date()
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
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

const labelStyle: React.CSSProperties = {
  display: 'block',
  color: '#40564A',
  fontSize: 12,
  fontWeight: 700,
  marginBottom: 6,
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

  const activeClasses = useMemo(
    () => classes.filter(item => item.is_active && item.program_id === programId),
    [classes, programId],
  )

  const activeYear = years.find(item => item.id === academicYearId)

  const rows = useMemo<StudentRow[]>(() => {
    return students.map(student => {
      const history = enrollments
        .filter(item => item.student_id === student.id)
        .sort((a, b) => b.effective_from.localeCompare(a.effective_from))
      return {
        ...student,
        enrollment: history.find(item => item.status === 'active') ?? history[0] ?? null,
      }
    })
  }, [students, enrollments])

  const filteredRows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('id-ID')
    return rows.filter(row => {
      const classInfo = classes.find(item => item.id === row.enrollment?.class_id)
      const matchesSearch =
        !term ||
        row.full_name.toLocaleLowerCase('id-ID').includes(term) ||
        row.student_number.toLocaleLowerCase('id-ID').includes(term)
      const matchesProgram =
        filterProgram === 'all' || row.enrollment?.program_id === filterProgram
      const matchesClass =
        filterClass === 'all' || row.enrollment?.class_id === filterClass
      return matchesSearch && matchesProgram && matchesClass && (filterProgram === 'all' || !!classInfo)
    })
  }, [rows, classes, search, filterProgram, filterClass])

  async function loadData() {
    setLoading(true)
    setError('')

    const [
      yearsResult,
      programsResult,
      classesResult,
      studentsResult,
      enrollmentsResult,
    ] = await Promise.all([
      supabase
        .from('academic_years')
        .select('id,name,start_date,end_date,is_active')
        .order('start_date', { ascending: false }),
      supabase
        .from('education_programs')
        .select('id,program_code,program_name,display_order,is_active')
        .order('display_order'),
      supabase
        .from('student_classes')
        .select('id,program_id,class_code,class_name,level_order,is_active')
        .order('level_order'),
      supabase
        .from('students')
        .select('id,student_number,full_name,gender,birth_date,status,enrollment_date')
        .order('full_name'),
      supabase
        .from('student_class_enrollments')
        .select('student_id,academic_year_id,program_id,class_id,effective_from,effective_until,status')
        .order('effective_from', { ascending: false }),
    ])

    const firstError =
      yearsResult.error ||
      programsResult.error ||
      classesResult.error ||
      studentsResult.error ||
      enrollmentsResult.error

    if (firstError) {
      setError(`Gagal memuat data santri: ${firstError.message}`)
      setLoading(false)
      return
    }

    const yearData = (yearsResult.data ?? []) as AcademicYear[]
    const programData = (programsResult.data ?? []) as Program[]
    const classData = (classesResult.data ?? []) as StudentClass[]

    setYears(yearData)
    setPrograms(programData)
    setClasses(classData)
    setStudents((studentsResult.data ?? []) as Student[])
    setEnrollments((enrollmentsResult.data ?? []) as Enrollment[])

    const currentYear = yearData.find(item => item.is_active)
    if (currentYear) setAcademicYearId(currentYear.id)

    const firstProgram = programData.find(item => item.is_active)
    if (firstProgram) {
      setProgramId(current => current || firstProgram.id)
      const firstClass = classData.find(
        item => item.is_active && item.program_id === firstProgram.id,
      )
      if (firstClass) setClassId(current => current || firstClass.id)
    }

    setLoading(false)
  }

  useEffect(() => {
    void loadData()
  }, [])

  useEffect(() => {
    if (!activeClasses.some(item => item.id === classId)) {
      setClassId(activeClasses[0]?.id ?? '')
    }
  }, [programId, classes])

  function resetForm() {
    setFullName('')
    setGender('male')
    setStudentNumber('')
    setBirthPlace('')
    setBirthDate('')
    setAddress('')
    setGuardianName('')
    setGuardianPhone('')
    setGuardianRelationship('')
    setAdministrativeNotes('')
    setEffectiveFrom(today())
    setMessage('')
    setError('')
  }

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')

    if (!fullName.trim() || !academicYearId || !programId || !classId || !effectiveFrom) {
      setError('Nama santri, tahun akademik, program, kelas, dan tanggal mulai wajib diisi.')
      setSaving(false)
      return
    }

    if (birthDate && birthDate > today()) {
      setError('Tanggal lahir tidak boleh berada di masa depan.')
      setSaving(false)
      return
    }

    if (
      activeYear &&
      (effectiveFrom < activeYear.start_date || effectiveFrom > activeYear.end_date)
    ) {
      setError('Tanggal mulai penempatan harus berada dalam rentang tahun akademik yang dipilih.')
      setSaving(false)
      return
    }

    const { data, error: rpcError } = await supabase.rpc('register_student_v1', {
      p_full_name: fullName.trim(),
      p_gender: gender,
      p_academic_year_id: academicYearId,
      p_program_id: programId,
      p_class_id: classId,
      p_effective_from: effectiveFrom,
      p_student_number: studentNumber.trim() || null,
      p_birth_place: birthPlace.trim() || null,
      p_birth_date: birthDate || null,
      p_address: address.trim() || null,
      p_guardian_name: guardianName.trim() || null,
      p_guardian_phone: guardianPhone.trim() || null,
      p_guardian_relationship: guardianRelationship.trim() || null,
      p_administrative_notes: administrativeNotes.trim() || null,
    })

    if (rpcError) {
      setError(`Pendaftaran gagal: ${rpcError.message}`)
      setSaving(false)
      return
    }

    setMessage(`Santri berhasil didaftarkan. ID data: ${data}`)
    resetForm()
    setShowForm(false)
    await loadData()
    setSaving(false)
  }

  function getProgramName(programIdValue?: string) {
    return programs.find(item => item.id === programIdValue)?.program_name ?? '—'
  }

  function getClassName(classIdValue?: string) {
    const item = classes.find(entry => entry.id === classIdValue)
    return item ? item.class_name : 'Belum ditempatkan'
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
          ADMINISTRASI SANTRI
        </div>
        <h2 style={{ margin: '5px 0', fontSize: 22 }}>Data Santri</h2>
        <p style={{ margin: 0, color: '#E2F1E8', fontSize: 13, lineHeight: 1.5 }}>
          Pendaftaran, identitas, dan penempatan santri pada program serta kelas.
        </p>
      </header>

      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 10,
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
      }}>
        <div style={{ fontSize: 13, color: '#64756A' }}>
          Total data santri: <strong style={{ color: '#174B35' }}>{students.length}</strong>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('')
            setMessage('')
            setShowForm(value => !value)
          }}
          style={{
            border: 0,
            borderRadius: 10,
            padding: '11px 15px',
            background: '#087447',
            color: '#fff',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {showForm ? 'Tutup Formulir' : '+ Daftarkan Santri'}
        </button>
      </div>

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

      {showForm && (
        <form onSubmit={handleRegister} style={{
          background: '#fff',
          border: '1px solid #E1EAE3',
          borderRadius: 14,
          padding: 16,
          marginBottom: 18,
          boxShadow: '0 3px 12px rgba(20,65,43,0.04)',
        }}>
          <h3 style={{ color: '#174B35', fontSize: 17, margin: '0 0 14px' }}>
            Formulir Pendaftaran Santri
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12 }}>
            <label>
              <span style={labelStyle}>Nama lengkap *</span>
              <input required value={fullName} onChange={e => setFullName(e.target.value)} style={inputStyle} placeholder="Nama lengkap santri" />
            </label>
            <label>
              <span style={labelStyle}>Jenis kelamin *</span>
              <select value={gender} onChange={e => setGender(e.target.value as 'male' | 'female')} style={inputStyle}>
                <option value="male">Laki-laki</option>
                <option value="female">Perempuan</option>
              </select>
            </label>
            <label>
              <span style={labelStyle}>Nomor induk (opsional)</span>
              <input value={studentNumber} onChange={e => setStudentNumber(e.target.value.toUpperCase())} style={inputStyle} placeholder="Kosongkan untuk nomor otomatis" />
            </label>
            <label>
              <span style={labelStyle}>Tempat lahir</span>
              <input value={birthPlace} onChange={e => setBirthPlace(e.target.value)} style={inputStyle} placeholder="Kota/kabupaten" />
            </label>
            <label>
              <span style={labelStyle}>Tanggal lahir</span>
              <input type="date" max={today()} value={birthDate} onChange={e => setBirthDate(e.target.value)} style={inputStyle} />
            </label>
            <label>
              <span style={labelStyle}>Tahun akademik *</span>
              <select required value={academicYearId} onChange={e => setAcademicYearId(e.target.value)} style={inputStyle}>
                <option value="">Pilih tahun akademik</option>
                {years.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}{item.is_active ? ' (Aktif)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span style={labelStyle}>Program *</span>
              <select required value={programId} onChange={e => setProgramId(e.target.value)} style={inputStyle}>
                <option value="">Pilih program</option>
                {programs.filter(item => item.is_active).map(item => (
                  <option key={item.id} value={item.id}>{item.program_name}</option>
                ))}
              </select>
            </label>
            <label>
              <span style={labelStyle}>Kelas *</span>
              <select required value={classId} onChange={e => setClassId(e.target.value)} style={inputStyle}>
                <option value="">Pilih kelas</option>
                {activeClasses.map(item => (
                  <option key={item.id} value={item.id}>{item.class_name}</option>
                ))}
              </select>
            </label>
            <label>
              <span style={labelStyle}>Tanggal mulai penempatan *</span>
              <input type="date" required min={activeYear?.start_date} max={activeYear?.end_date} value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} style={inputStyle} />
            </label>
            <label>
              <span style={labelStyle}>Nama wali santri</span>
              <input value={guardianName} onChange={e => setGuardianName(e.target.value)} style={inputStyle} placeholder="Nama orang tua/wali" />
            </label>
            <label>
              <span style={labelStyle}>Nomor HP wali</span>
              <input type="tel" value={guardianPhone} onChange={e => setGuardianPhone(e.target.value)} style={inputStyle} placeholder="Nomor yang dapat dihubungi" />
            </label>
            <label>
              <span style={labelStyle}>Hubungan dengan santri</span>
              <input value={guardianRelationship} onChange={e => setGuardianRelationship(e.target.value)} style={inputStyle} placeholder="Ayah, ibu, wali, dll." />
            </label>
          </div>

          <label style={{ display: 'block', marginTop: 12 }}>
            <span style={labelStyle}>Alamat</span>
            <textarea rows={2} value={address} onChange={e => setAddress(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />
          </label>
          <label style={{ display: 'block', marginTop: 12 }}>
            <span style={labelStyle}>Catatan administrasi</span>
            <textarea rows={2} value={administrativeNotes} onChange={e => setAdministrativeNotes(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, marginTop: 16 }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                border: 0, borderRadius: 9, padding: '12px 18px',
                background: saving ? '#8AA99A' : '#087447', color: '#fff',
                fontWeight: 700, cursor: saving ? 'wait' : 'pointer',
              }}
            >
              {saving ? 'Menyimpan...' : 'Simpan Pendaftaran'}
            </button>
            <button
              type="button"
              onClick={() => { resetForm(); setShowForm(false) }}
              disabled={saving}
              style={{
                border: '1px solid #D7E3DA', borderRadius: 9,
                padding: '12px 18px', background: '#fff',
                color: '#53665A', fontWeight: 700, cursor: 'pointer',
              }}
            >
              Batal
            </button>
          </div>
          <p style={{ color: '#7A8980', fontSize: 11, lineHeight: 1.5, margin: '12px 0 0' }}>
            Nomor induk akan dibuat otomatis jika kolom nomor induk dikosongkan. Tanggal lahir digunakan untuk identitas administrasi dan tidak ditampilkan pada layar absensi guru.
          </p>
        </form>
      )}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
        gap: 9,
        marginBottom: 12,
      }}>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Cari nama atau nomor induk..."
          style={inputStyle}
        />
        <select value={filterProgram} onChange={e => { setFilterProgram(e.target.value); setFilterClass('all') }} style={inputStyle}>
          <option value="all">Semua program</option>
          {programs.map(item => <option key={item.id} value={item.id}>{item.program_name}</option>)}
        </select>
        <select value={filterClass} onChange={e => setFilterClass(e.target.value)} style={inputStyle}>
          <option value="all">Semua kelas</option>
          {classes
            .filter(item => filterProgram === 'all' || item.program_id === filterProgram)
            .map(item => <option key={item.id} value={item.id}>{item.class_name}</option>)}
        </select>
      </div>

      <div style={{
        background: '#fff',
        border: '1px solid #E1EAE3',
        borderRadius: 13,
        overflow: 'hidden',
      }}>
        {loading ? (
          <p style={{ padding: 18, color: '#718078', fontSize: 13 }}>Memuat data santri...</p>
        ) : filteredRows.length === 0 ? (
          <p style={{ padding: 18, color: '#718078', fontSize: 13, textAlign: 'center' }}>
            Belum ada data santri yang sesuai.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 570, fontSize: 12 }}>
              <thead>
                <tr style={{ background: '#F0F6F1', color: '#315441', textAlign: 'left' }}>
                  <th style={{ padding: 11 }}>Nomor Induk</th>
                  <th style={{ padding: 11 }}>Nama Santri</th>
                  <th style={{ padding: 11 }}>Program / Kelas</th>
                  <th style={{ padding: 11 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map(row => (
                  <tr key={row.id} style={{ borderTop: '1px solid #EDF1EE' }}>
                    <td style={{ padding: 11, whiteSpace: 'nowrap', fontWeight: 700, color: '#42604D' }}>{row.student_number}</td>
                    <td style={{ padding: 11 }}>
                      <div style={{ fontWeight: 700, color: '#26352D' }}>{row.full_name}</div>
                      <div style={{ color: '#849188', fontSize: 11 }}>{row.gender === 'male' ? 'Laki-laki' : 'Perempuan'}</div>
                    </td>
                    <td style={{ padding: 11 }}>
                      <div>{getProgramName(row.enrollment?.program_id)}</div>
                      <div style={{ color: '#849188', fontSize: 11 }}>{getClassName(row.enrollment?.class_id)}</div>
                    </td>
                    <td style={{ padding: 11 }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '4px 8px',
                        borderRadius: 99,
                        background: row.status === 'active' ? '#EAF5ED' : '#F1F2F1',
                        color: row.status === 'active' ? '#17613D' : '#68736C',
                        fontWeight: 700,
                        fontSize: 11,
                      }}>
                        {row.status === 'active' ? 'Aktif' : 'Tidak aktif'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p style={{ color: '#89958D', fontSize: 11, lineHeight: 1.5, marginTop: 10 }}>
        Tahap ini mencakup pendaftaran dan daftar santri. Pengubahan identitas, kenaikan kelas, perpindahan program, serta aktivasi kembali akan ditambahkan melalui fungsi khusus agar riwayat penempatan tetap terjaga.
      </p>
    </section>
  )
}
