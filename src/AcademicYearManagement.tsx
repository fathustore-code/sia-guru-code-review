import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type AcademicYear = {
  id: string
  name: string
  start_date: string
  end_date: string
  is_active: boolean
  created_at?: string
}

type Semester = {
  id: string
  academic_year_id: string
  semester_number: 1 | 2
  semester_name: string
  start_date: string
  end_date: string
  input_start_date: string | null
  input_end_date: string | null
  status: 'preparation' | 'active' | 'completed'
  input_enabled: boolean
}

type YearForm = {
  name: string
  start_date: string
  end_date: string
}

type SemesterForm = {
  id: string
  semester_number: 1 | 2
  semester_name: string
  start_date: string
  end_date: string
  input_start_date: string
  input_end_date: string
  status: 'preparation' | 'active' | 'completed'
  input_enabled: boolean
}

const emptyForm: YearForm = { name: '', start_date: '', end_date: '' }

const inputStyle: React.CSSProperties = {
  display: 'block', width: '100%', boxSizing: 'border-box', padding: 11,
  border: '1px solid #CBD8CE', borderRadius: 8, fontSize: 14, background: '#fff',
}

const labelStyle: React.CSSProperties = {
  display: 'block', marginBottom: 6, color: '#40584A', fontSize: 12, fontWeight: 700,
}

const primaryButton: React.CSSProperties = {
  border: 0, borderRadius: 8, padding: '10px 14px', background: '#087447',
  color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 12,
}

const secondaryButton: React.CSSProperties = {
  border: '1px solid #D5E0D8', borderRadius: 8, padding: '9px 12px',
  background: '#fff', color: '#315441', fontWeight: 700, cursor: 'pointer', fontSize: 12,
}

const disabledButton: React.CSSProperties = {
  ...primaryButton, opacity: 0.55, cursor: 'not-allowed',
}

function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  return new Date(value + 'T00:00:00').toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

function localDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getStatus(year: AcademicYear) {
  const today = localDateString()
  if (today < year.start_date) return 'Persiapan'
  if (today > year.end_date) return 'Selesai'
  return 'Berjalan'
}

function toSemesterForm(semester: Semester): SemesterForm {
  return {
    id: semester.id,
    semester_number: semester.semester_number,
    semester_name: semester.semester_name,
    start_date: semester.start_date,
    end_date: semester.end_date,
    input_start_date: semester.input_start_date ?? '',
    input_end_date: semester.input_end_date ?? '',
    status: semester.status,
    input_enabled: semester.input_enabled,
  }
}

function addOneDay(dateValue: string) {
  const date = new Date(dateValue + 'T00:00:00')
  date.setDate(date.getDate() + 1)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function AcademicYearManagement() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [form, setForm] = useState<YearForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [selectedYearId, setSelectedYearId] = useState<string | null>(null)
  const [semesterForms, setSemesterForms] = useState<SemesterForm[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const selectedYear = useMemo(
    () => years.find(year => year.id === selectedYearId) ?? null,
    [years, selectedYearId],
  )

  async function loadYears() {
    const { data, error: queryError } = await supabase
      .from('academic_years')
      .select('id,name,start_date,end_date,is_active,created_at')
      .order('start_date', { ascending: false })

    if (queryError) {
      setError('Gagal memuat tahun akademik: ' + queryError.message)
      return false
    }
    setYears((data ?? []) as AcademicYear[])
    return true
  }

  async function loadSemesters() {
    const { data, error: queryError } = await supabase
      .from('academic_semesters')
      .select('id,academic_year_id,semester_number,semester_name,start_date,end_date,input_start_date,input_end_date,status,input_enabled')
      .order('semester_number', { ascending: true })

    if (queryError) {
      setError('Gagal memuat pengaturan semester: ' + queryError.message)
      return false
    }
    setSemesters((data ?? []) as Semester[])
    return true
  }

  async function refreshData() {
    setLoading(true)
    const yearsOk = await loadYears()
    const semestersOk = await loadSemesters()
    setLoading(false)
    return yearsOk && semestersOk
  }

  useEffect(() => { void refreshData() }, [])

  function openCreate() {
    setForm(emptyForm)
    setEditingId(null)
    setError('')
    setMessage('')
    setShowForm(true)
  }

  function openEdit(year: AcademicYear) {
    setForm({ name: year.name, start_date: year.start_date, end_date: year.end_date })
    setEditingId(year.id)
    setError('')
    setMessage('')
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  function openSemesterSettings(year: AcademicYear) {
    const yearSemesters = semesters
      .filter(semester => semester.academic_year_id === year.id)
      .sort((a, b) => a.semester_number - b.semester_number)

    if (yearSemesters.length !== 2) {
      setError(`Pengaturan semester untuk ${year.name} belum lengkap. Pastikan Semester 1 dan Semester 2 sudah dibuat di database.`)
      setMessage('')
      return
    }

    setSelectedYearId(year.id)
    setSemesterForms(yearSemesters.map(toSemesterForm))
    setError('')
    setMessage('')
  }

  function closeSemesterSettings() {
    setSelectedYearId(null)
    setSemesterForms([])
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')

    const name = form.name.trim()
    if (!name || !form.start_date || !form.end_date) {
      setError('Nama dan tanggal awal/akhir wajib diisi.')
      return
    }
    if (form.end_date < form.start_date) {
      setError('Tanggal akhir tidak boleh lebih awal daripada tanggal awal.')
      return
    }

    const overlap = years.find(year =>
      year.id !== editingId &&
      form.start_date <= year.end_date &&
      form.end_date >= year.start_date
    )
    if (overlap) {
      setError(`Periode bertabrakan dengan tahun akademik ${overlap.name} (${formatDate(overlap.start_date)} – ${formatDate(overlap.end_date)}).`)
      return
    }

    if (editingId) {
      const existingSemesters = semesters.filter(semester => semester.academic_year_id === editingId)
      const outsideSemester = existingSemesters.find(semester =>
        semester.start_date < form.start_date || semester.end_date > form.end_date
      )
      if (outsideSemester) {
        setError(`Tanggal tahun akademik belum dapat disimpan karena ${outsideSemester.semester_name} berada di luar periode baru. Atur tanggal semester terlebih dahulu.`)
        return
      }
    }

    setSaving(true)
    if (editingId) {
      const { error: updateError } = await supabase
        .from('academic_years')
        .update({ name, start_date: form.start_date, end_date: form.end_date })
        .eq('id', editingId)
      if (updateError) {
        setError(updateError.code === '23505' ? 'Nama tahun akademik tersebut sudah digunakan.' : 'Gagal memperbarui: ' + updateError.message)
        setSaving(false)
        return
      }
      setMessage('Tahun akademik berhasil diperbarui.')
    } else {
      const { data: userData, error: userError } = await supabase.auth.getUser()
      if (userError || !userData.user) {
        setError('Sesi pengguna tidak ditemukan. Silakan masuk kembali.')
        setSaving(false)
        return
      }
      const { error: insertError } = await supabase
        .from('academic_years')
        .insert({
          name, start_date: form.start_date, end_date: form.end_date,
          is_active: false, created_by: userData.user.id,
        })
      if (insertError) {
        setError(insertError.code === '23505' ? 'Nama tahun akademik tersebut sudah digunakan.' : 'Gagal menambahkan: ' + insertError.message)
        setSaving(false)
        return
      }
      setMessage('Tahun akademik baru berhasil ditambahkan. Semester 1 dan 2 dibuat otomatis dengan tanggal awal sementara; silakan atur tanggal resminya.')
    }

    closeForm()
    await refreshData()
    setSaving(false)
  }

  async function activateYear(year: AcademicYear) {
    if (year.is_active) return
    const confirmed = window.confirm(
      `Aktifkan tahun akademik "${year.name}"? Tahun akademik aktif sebelumnya akan menjadi nonaktif. Riwayat tahun akademik tetap tersimpan dan data santri tidak akan otomatis naik kelas.`
    )
    if (!confirmed) return

    setError('')
    setMessage('')
    setSaving(true)
    const { error: rpcError } = await supabase.rpc('set_active_academic_year_v1', {
      p_academic_year_id: year.id,
    })
    if (rpcError) {
      setError('Gagal mengaktifkan tahun akademik: ' + rpcError.message)
      setSaving(false)
      return
    }
    setMessage(`Tahun akademik ${year.name} sekarang aktif.`)
    await refreshData()
    setSaving(false)
  }

  function updateSemesterForm(index: number, patch: Partial<SemesterForm>) {
    setSemesterForms(current => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, ...patch } : item
    ))
  }

  async function handleSaveSemesters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedYear || semesterForms.length !== 2) return

    setError('')
    setMessage('')

    const first = semesterForms.find(item => item.semester_number === 1)
    const second = semesterForms.find(item => item.semester_number === 2)
    if (!first || !second) {
      setError('Data Semester 1 dan Semester 2 tidak lengkap.')
      return
    }

    for (const semester of semesterForms) {
      if (!semester.start_date || !semester.end_date || semester.end_date < semester.start_date) {
        setError(`${semester.semester_name}: tanggal mulai dan akhir harus diisi dengan benar.`)
        return
      }
      if (semester.start_date < selectedYear.start_date || semester.end_date > selectedYear.end_date) {
        setError(`${semester.semester_name} harus berada di dalam periode tahun akademik (${formatDate(selectedYear.start_date)} – ${formatDate(selectedYear.end_date)}).`)
        return
      }
      if (Boolean(semester.input_start_date) !== Boolean(semester.input_end_date)) {
        setError(`${semester.semester_name}: isi kedua tanggal periode input nilai atau kosongkan keduanya.`)
        return
      }
      if (semester.input_start_date && semester.input_end_date) {
        if (semester.input_end_date < semester.input_start_date) {
          setError(`${semester.semester_name}: tanggal akhir input nilai tidak boleh lebih awal dari tanggal mulai.`)
          return
        }
        if (semester.input_start_date < semester.start_date || semester.input_end_date > semester.end_date) {
          setError(`${semester.semester_name}: periode input nilai harus berada di dalam periode semester.`)
          return
        }
      }
      if (semester.input_enabled && (!semester.input_start_date || !semester.input_end_date)) {
        setError(`${semester.semester_name}: atur periode input nilai sebelum membuka input.`)
        return
      }
      if (semester.status === 'completed' && semester.input_enabled) {
        setError(`${semester.semester_name}: semester yang sudah selesai tidak boleh membuka input nilai.`)
        return
      }
    }

    if (first.start_date !== selectedYear.start_date || second.end_date !== selectedYear.end_date) {
      setError('Awal Semester 1 harus sama dengan awal tahun akademik, dan akhir Semester 2 harus sama dengan akhir tahun akademik.')
      return
    }
    if (first.end_date >= second.start_date) {
      setError('Periode Semester 1 dan Semester 2 tidak boleh bertumpang tindih.')
      return
    }
    if (addOneDay(first.end_date) !== second.start_date) {
      setError('Semester 2 harus dimulai sehari setelah Semester 1 berakhir.')
      return
    }

    const confirmed = window.confirm(
      `Simpan pengaturan Semester 1 dan Semester 2 tahun ${selectedYear.name}? Pastikan tanggal sudah sesuai kalender pendidikan madrasah.`
    )
    if (!confirmed) return

    setSaving(true)
    for (const semester of [first, second]) {
      const { data, error: updateError } = await supabase
        .from('academic_semesters')
        .update({
          start_date: semester.start_date,
          end_date: semester.end_date,
          input_start_date: semester.input_start_date || null,
          input_end_date: semester.input_end_date || null,
          status: semester.status,
          input_enabled: semester.input_enabled,
          updated_at: new Date().toISOString(),
        })
        .eq('id', semester.id)
        .select('id')
        .single()

      if (updateError || !data) {
        setError(`Gagal menyimpan ${semester.semester_name}: ${updateError?.message ?? 'Data tidak ditemukan atau tidak memiliki izin perubahan.'} Pengaturan semester sebelumnya mungkin sudah tersimpan; periksa kembali sebelum mencoba lagi.`)
        setSaving(false)
        await loadSemesters()
        return
      }
    }

    setMessage(`Pengaturan Semester 1 dan Semester 2 tahun ${selectedYear.name} berhasil disimpan.`)
    await loadSemesters()
    setSaving(false)
  }

  return (
    <section style={{ marginTop: 20, color: '#26352D' }}>
      <header style={{
        background: 'linear-gradient(135deg, #075D39, #087447)', color: '#fff',
        borderRadius: 16, padding: '20px 18px', marginBottom: 16,
      }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.1, color: '#F3DFA8' }}>PENGELOLAAN AKADEMIK</div>
        <h2 style={{ margin: '5px 0', fontSize: 22 }}>Tahun Akademik & Semester</h2>
        <p style={{ margin: 0, color: '#E2F1E8', fontSize: 13, lineHeight: 1.5 }}>
          Kelola tahun ajaran, tanggal semester, dan periode pengisian nilai guru.
        </p>
      </header>

      {message && <div role="status" style={{ background: '#EAF5ED', color: '#17613D', border: '1px solid #C8E4D0', padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13 }}>{message}</div>}
      {error && <div role="alert" style={{ background: '#FFF1EF', color: '#9B332A', border: '1px solid #F0CBC5', padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13, overflowWrap: 'anywhere' }}>{error}</div>}

      {selectedYear && (
        <form onSubmit={handleSaveSemesters} style={{ background: '#fff', border: '1px solid #CFE1D4', borderRadius: 14, padding: 15, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <div style={{ color: '#718078', fontSize: 10, fontWeight: 800, letterSpacing: 0.8 }}>PENGATURAN SEMESTER</div>
              <h3 style={{ margin: '4px 0', color: '#174B35', fontSize: 18 }}>{selectedYear.name}</h3>
              <p style={{ margin: 0, color: '#718078', fontSize: 11 }}>{formatDate(selectedYear.start_date)} – {formatDate(selectedYear.end_date)}</p>
            </div>
            <button type="button" onClick={closeSemesterSettings} disabled={saving} style={secondaryButton}>Tutup</button>
          </div>

          <div style={{ marginTop: 13, padding: 11, borderRadius: 9, background: '#FFF8E9', border: '1px solid #F0DDAF', color: '#79551D', fontSize: 11, lineHeight: 1.55 }}>
            Tanggal semester harus mengikuti kalender pendidikan resmi. Periode input nilai berada di dalam periode semester. Input nilai hanya dapat dibuka setelah tanggalnya ditentukan.
          </div>

          {semesterForms.map((semester, index) => (
            <div key={semester.id} style={{ marginTop: 14, padding: 13, border: '1px solid #E1EAE3', borderRadius: 11, background: '#FCFDFC' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
                <strong style={{ color: '#174B35', fontSize: 15 }}>{semester.semester_name}</strong>
                <span style={{
                  padding: '4px 8px', borderRadius: 99, fontSize: 10, fontWeight: 800,
                  background: semester.status === 'active' ? '#EAF5ED' : semester.status === 'completed' ? '#F0F1F0' : '#FFF6E5',
                  color: semester.status === 'active' ? '#17613D' : semester.status === 'completed' ? '#68736C' : '#8B5A22',
                }}>
                  {semester.status === 'active' ? 'BERJALAN' : semester.status === 'completed' ? 'SELESAI' : 'PERSIAPAN'}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 11 }}>
                <label>
                  <span style={labelStyle}>Tanggal mulai semester *</span>
                  <input type="date" required value={semester.start_date} onChange={event => updateSemesterForm(index, { start_date: event.target.value })} style={inputStyle} />
                </label>
                <label>
                  <span style={labelStyle}>Tanggal akhir semester *</span>
                  <input type="date" required min={semester.start_date} value={semester.end_date} onChange={event => updateSemesterForm(index, { end_date: event.target.value })} style={inputStyle} />
                </label>
                <label>
                  <span style={labelStyle}>Mulai input nilai</span>
                  <input type="date" value={semester.input_start_date} min={semester.start_date} max={semester.end_date} onChange={event => updateSemesterForm(index, { input_start_date: event.target.value })} style={inputStyle} />
                </label>
                <label>
                  <span style={labelStyle}>Batas akhir input nilai</span>
                  <input type="date" value={semester.input_end_date} min={semester.input_start_date || semester.start_date} max={semester.end_date} onChange={event => updateSemesterForm(index, { input_end_date: event.target.value })} style={inputStyle} />
                </label>
                <label>
                  <span style={labelStyle}>Status semester</span>
                  <select value={semester.status} onChange={event => updateSemesterForm(index, { status: event.target.value as SemesterForm['status'], input_enabled: event.target.value === 'completed' ? false : semester.input_enabled })} style={inputStyle}>
                    <option value="preparation">Persiapan</option>
                    <option value="active">Berjalan</option>
                    <option value="completed">Selesai</option>
                  </select>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 2px', color: '#315441', fontSize: 12, fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={semester.input_enabled}
                    disabled={semester.status === 'completed'}
                    onChange={event => updateSemesterForm(index, { input_enabled: event.target.checked })}
                    style={{ width: 18, height: 18, accentColor: '#087447' }}
                  />
                  Buka input nilai guru
                </label>
              </div>
              <p style={{ margin: '9px 0 0', color: '#718078', fontSize: 10, lineHeight: 1.5 }}>
                {semester.input_enabled
                  ? `Input nilai diizinkan sesuai periode ${formatDate(semester.input_start_date)} sampai ${formatDate(semester.input_end_date)}.`
                  : 'Input nilai guru tertutup.'}
              </p>
            </div>
          ))}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            <button type="submit" disabled={saving} style={saving ? disabledButton : primaryButton}>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Semester'}</button>
            <button type="button" disabled={saving} onClick={closeSemesterSettings} style={secondaryButton}>Batal</button>
          </div>
        </form>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 13 }}>
        <div style={{ fontSize: 13, color: '#64756A' }}>
          Total tahun akademik: <strong style={{ color: '#174B35' }}>{years.length}</strong>
        </div>
        <button type="button" onClick={openCreate} disabled={saving} style={primaryButton}>+ Tambah Tahun Akademik</button>
      </div>

      {showForm && <form onSubmit={handleSave} style={{ background: '#fff', border: '1px solid #DCE7DE', borderRadius: 14, padding: 16, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 14px', color: '#174B35', fontSize: 17 }}>{editingId ? 'Edit Tahun Akademik' : 'Tambah Tahun Akademik'}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 12 }}>
          <label><span style={labelStyle}>Nama tahun akademik *</span><input required maxLength={60} value={form.name} onChange={event => setForm(value => ({ ...value, name: event.target.value }))} placeholder="Contoh: 1448–1449 H" style={inputStyle} /></label>
          <label><span style={labelStyle}>Tanggal mulai *</span><input required type="date" value={form.start_date} onChange={event => setForm(value => ({ ...value, start_date: event.target.value }))} style={inputStyle} /></label>
          <label><span style={labelStyle}>Tanggal berakhir *</span><input required type="date" min={form.start_date || undefined} value={form.end_date} onChange={event => setForm(value => ({ ...value, end_date: event.target.value }))} style={inputStyle} /></label>
        </div>
        <p style={{ margin: '11px 0 0', color: '#718077', fontSize: 11, lineHeight: 1.5 }}>
          Periode tahun akademik tidak boleh bertumpang tindih. Tahun baru dibuat nonaktif sampai diaktifkan. Semester 1 dan 2 akan dibuat otomatis dengan pembagian tanggal awal sementara; atur tanggal resminya setelah tahun dibuat.
        </p>
        {editingId && <p style={{ margin: '7px 0 0', color: '#8B5A22', fontSize: 11, lineHeight: 1.5 }}>
          Tanggal tahun akademik tidak dapat diubah melewati tanggal semester yang sudah tersimpan. Atur semester terlebih dahulu bila perlu memperluas atau menggeser periode.
        </p>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          <button type="submit" disabled={saving} style={saving ? disabledButton : primaryButton}>{saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Tahun Akademik'}</button>
          <button type="button" disabled={saving} onClick={closeForm} style={secondaryButton}>Batal</button>
        </div>
      </form>}

      <div style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, overflow: 'hidden' }}>
        {loading ? <p style={{ padding: 18, color: '#718078', fontSize: 13 }}>Memuat tahun akademik...</p>
          : years.length === 0 ? <p style={{ padding: 18, color: '#718078', fontSize: 13, textAlign: 'center' }}>Belum ada tahun akademik. Tambahkan tahun pertama untuk memulai.</p>
          : <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 620, fontSize: 12 }}>
              <thead><tr style={{ background: '#F0F6F1', color: '#315441', textAlign: 'left' }}>
                <th style={{ padding: 11 }}>Tahun Akademik</th>
                <th style={{ padding: 11 }}>Periode</th>
                <th style={{ padding: 11 }}>Status</th>
                <th style={{ padding: 11 }}>Semester</th>
                <th style={{ padding: 11 }}>Tindakan</th>
              </tr></thead>
              <tbody>{years.map(year => {
                const status = getStatus(year)
                const yearSemesters = semesters.filter(semester => semester.academic_year_id === year.id)
                  .sort((a, b) => a.semester_number - b.semester_number)
                return <tr key={year.id} style={{ borderTop: '1px solid #EDF1EE' }}>
                  <td style={{ padding: 11, fontWeight: 700, color: '#26352D' }}>
                    {year.name}
                    {year.is_active && <div style={{ color: '#087447', fontSize: 10, marginTop: 4 }}>● AKTIF UNTUK OPERASIONAL</div>}
                  </td>
                  <td style={{ padding: 11, whiteSpace: 'nowrap', color: '#52665A' }}>{formatDate(year.start_date)}<br />s.d. {formatDate(year.end_date)}</td>
                  <td style={{ padding: 11 }}>
                    <span style={{ display: 'inline-block', padding: '4px 8px', borderRadius: 99, background: status === 'Berjalan' ? '#EAF5ED' : status === 'Persiapan' ? '#FFF6E5' : '#F1F2F1', color: status === 'Berjalan' ? '#17613D' : status === 'Persiapan' ? '#8B5A22' : '#68736C', fontWeight: 700, fontSize: 11 }}>{status}</span>
                  </td>
                  <td style={{ padding: 11, color: '#52665A', minWidth: 150 }}>
                    {yearSemesters.length === 2
                      ? yearSemesters.map(semester => <div key={semester.id} style={{ marginBottom: 4 }}>{semester.semester_name}: {formatDate(semester.start_date)} – {formatDate(semester.end_date)}</div>)
                      : <span style={{ color: '#9B332A' }}>Semester belum lengkap</span>}
                  </td>
                  <td style={{ padding: 9 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <button type="button" disabled={saving} onClick={() => openSemesterSettings(year)} style={secondaryButton}>Atur Semester</button>
                      <button type="button" disabled={saving} onClick={() => openEdit(year)} style={secondaryButton}>Edit Tahun</button>
                      {!year.is_active && <button type="button" disabled={saving} onClick={() => void activateYear(year)} style={primaryButton}>Aktifkan</button>}
                    </div>
                  </td>
                </tr>
              })}</tbody>
            </table>
          </div>}
      </div>

      {!loading && !years.some(year => year.is_active) && <div style={{ marginTop: 12, padding: 12, borderRadius: 9, background: '#FFF6E5', border: '1px solid #F0D9A8', color: '#80551B', fontSize: 12, lineHeight: 1.5 }}>
        Belum ada tahun akademik aktif. Pilih salah satu tahun akademik dan tekan Aktifkan agar dapat digunakan sebagai periode operasional.
      </div>}
      <p style={{ color: '#89958D', fontSize: 11, lineHeight: 1.5, marginTop: 12 }}>
        Tahun akademik yang sudah selesai tetap disimpan sebagai arsip. Mengaktifkan tahun baru tidak otomatis memindahkan atau menaikkan kelas santri. Pengaturan semester tahun sebelumnya tetap tersimpan.
      </p>
    </section>
  )
}
