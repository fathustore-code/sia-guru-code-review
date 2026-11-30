import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type TeacherUser = {
  id: string
  full_name: string | null
  email: string | null
  is_active: boolean | null
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  padding: '11px 12px',
  marginTop: 6,
  marginBottom: 14,
  border: '1px solid #d7e3da',
  borderRadius: 9,
  boxSizing: 'border-box',
  background: '#fff',
  color: '#20352a',
  fontSize: 14,
}

const primaryButtonStyle: React.CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  background: '#087447',
  color: '#fff',
  border: 'none',
  borderRadius: 9,
  cursor: 'pointer',
  fontWeight: 700,
  fontSize: 14,
}

const secondaryButtonStyle: React.CSSProperties = {
  padding: '9px 12px',
  background: '#fff',
  color: '#087447',
  border: '1px solid #b8d4c2',
  borderRadius: 9,
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 13,
}

const cardStyle: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #e1ebe4',
  borderRadius: 14,
  padding: 18,
  boxShadow: '0 3px 12px rgba(20, 65, 42, 0.05)',
}

export default function TeacherRegistration() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [employeeNumber, setEmployeeNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const [teachers, setTeachers] = useState<TeacherUser[]>([])
  const [teachersLoading, setTeachersLoading] = useState(true)
  const [teachersError, setTeachersError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedTeacherId, setSelectedTeacherId] = useState('')
  const [editName, setEditName] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [editMessage, setEditMessage] = useState('')
  const [editError, setEditError] = useState('')

  async function loadTeachers() {
    setTeachersLoading(true)
    setTeachersError('')

    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, full_name, email, is_active')
        .eq('role', 'teacher')
        .order('full_name', { ascending: true })

      if (error) throw error
      setTeachers((data ?? []) as TeacherUser[])
    } catch (error) {
      setTeachersError(
        error instanceof Error
          ? error.message
          : 'Daftar guru gagal dimuat. Silakan coba lagi.',
      )
    } finally {
      setTeachersLoading(false)
    }
  }

  useEffect(() => {
    void loadTeachers()
  }, [])

  const filteredTeachers = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('id-ID')
    if (!keyword) return teachers

    return teachers.filter((teacher) =>
      `${teacher.full_name ?? ''} ${teacher.email ?? ''}`
        .toLocaleLowerCase('id-ID')
        .includes(keyword),
    )
  }, [teachers, search])

  const selectedTeacher = teachers.find(
    (teacher) => teacher.id === selectedTeacherId,
  )

  function chooseTeacher(teacher: TeacherUser) {
    setSelectedTeacherId(teacher.id)
    setEditName(teacher.full_name ?? '')
    setEditMessage('')
    setEditError('')
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setMessage('')
    setLoading(true)

    try {
      const { data, error } = await supabase.functions.invoke(
        'create-teacher-account',
        {
          body: {
            name,
            email,
            employee_number: employeeNumber,
            phone,
          },
        },
      )

      if (error) throw error
      if (!data?.success) {
        throw new Error(data?.error || 'Pendaftaran guru gagal.')
      }

      setMessage('Berhasil! Undangan akun telah dikirim ke email guru.')
      setName('')
      setEmail('')
      setEmployeeNumber('')
      setPhone('')
      await loadTeachers()
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan. Silakan coba lagi.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveName(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEditMessage('')
    setEditError('')

    const cleanName = editName.trim()
    if (!selectedTeacher) {
      setEditError('Pilih guru yang akan diperbaiki namanya.')
      return
    }
    if (!cleanName) {
      setEditError('Nama guru tidak boleh kosong.')
      return
    }
    if (cleanName.length > 150) {
      setEditError('Nama guru maksimal 150 karakter.')
      return
    }

    setSavingName(true)
    try {
      const { error } = await supabase.rpc('update_teacher_full_name', {
        p_teacher_id: selectedTeacher.id,
        p_new_name: cleanName,
      })

      if (error) throw error

      setTeachers((current) =>
        current.map((teacher) =>
          teacher.id === selectedTeacher.id
            ? { ...teacher, full_name: cleanName }
            : teacher,
        ),
      )
      setEditName(cleanName)
      setEditMessage(`Nama ${cleanName} berhasil diperbarui.`)
    } catch (error) {
      setEditError(
        error instanceof Error
          ? error.message
          : 'Nama guru gagal diperbarui. Silakan coba lagi.',
      )
    } finally {
      setSavingName(false)
    }
  }

  return (
    <div
      style={{
        maxWidth: 1000,
        margin: '18px auto',
        padding: '0 14px 24px',
        color: '#26382e',
      }}
    >
      <header style={{ marginBottom: 18 }}>
        <p
          style={{
            margin: '0 0 5px',
            color: '#b08a2e',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1.2,
            textTransform: 'uppercase',
          }}
        >
          Madrasah Diniyyah Riyadhul Ilmi
        </p>
        <h2 style={{ margin: 0, color: '#075d39', fontSize: 23 }}>
          Pengelolaan Data Guru
        </h2>
        <p style={{ margin: '6px 0 0', color: '#68796e', fontSize: 13 }}>
          Pendaftaran akun baru dan perbaikan nama guru.
        </p>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
          gap: 16,
          alignItems: 'start',
        }}
      >
        <section style={cardStyle}>
          <h3 style={{ margin: '0 0 5px', color: '#075d39', fontSize: 17 }}>
            Pendaftaran Guru
          </h3>
          <p style={{ margin: '0 0 16px', color: '#718077', fontSize: 13 }}>
            Buat akun baru untuk guru yang belum terdaftar.
          </p>

          <form onSubmit={handleSubmit}>
            <label htmlFor="teacher-new-name" style={{ fontSize: 13, fontWeight: 650 }}>
              Nama Lengkap
            </label>
            <input
              id="teacher-new-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={inputStyle}
              placeholder="Nama lengkap guru"
            />

            <label htmlFor="teacher-new-email" style={{ fontSize: 13, fontWeight: 650 }}>
              Email Guru
            </label>
            <input
              id="teacher-new-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={inputStyle}
              placeholder="Email aktif guru"
            />

            <label htmlFor="teacher-new-number" style={{ fontSize: 13, fontWeight: 650 }}>
              Nomor Induk Pegawai
            </label>
            <input
              id="teacher-new-number"
              value={employeeNumber}
              onChange={(e) => setEmployeeNumber(e.target.value)}
              style={inputStyle}
              placeholder="Opsional"
            />

            <label htmlFor="teacher-new-phone" style={{ fontSize: 13, fontWeight: 650 }}>
              Nomor WhatsApp
            </label>
            <input
              id="teacher-new-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              style={inputStyle}
              placeholder="Opsional"
            />

            <button type="submit" disabled={loading} style={primaryButtonStyle}>
              {loading ? 'Memproses...' : 'Daftarkan Guru'}
            </button>
          </form>

          {message && (
            <p
              role="status"
              style={{
                margin: '13px 0 0',
                color: message.startsWith('Berhasil') ? '#087447' : '#b42318',
                fontSize: 13,
              }}
            >
              {message}
            </p>
          )}
        </section>

        <section style={cardStyle}>
          <h3 style={{ margin: '0 0 5px', color: '#075d39', fontSize: 17 }}>
            Koreksi Nama Guru
          </h3>
          <p style={{ margin: '0 0 14px', color: '#718077', fontSize: 13 }}>
            Pilih guru, lalu perbaiki ejaan namanya. Email dan akun guru tidak diubah.
          </p>

          <label htmlFor="teacher-search" style={{ fontSize: 13, fontWeight: 650 }}>
            Cari nama atau email guru
          </label>
          <input
            id="teacher-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={inputStyle}
            placeholder="Ketik nama atau email..."
          />

          <div
            style={{
              maxHeight: 250,
              overflowY: 'auto',
              border: '1px solid #e2ebe4',
              borderRadius: 10,
              marginBottom: 16,
            }}
          >
            {teachersLoading ? (
              <p style={{ padding: 14, color: '#718077', fontSize: 13 }}>
                Memuat daftar guru...
              </p>
            ) : teachersError ? (
              <div style={{ padding: 14 }}>
                <p style={{ margin: '0 0 10px', color: '#b42318', fontSize: 13 }}>
                  {teachersError}
                </p>
                <button type="button" onClick={() => void loadTeachers()} style={secondaryButtonStyle}>
                  Coba Muat Ulang
                </button>
              </div>
            ) : filteredTeachers.length === 0 ? (
              <p style={{ padding: 14, color: '#718077', fontSize: 13 }}>
                {teachers.length === 0 ? 'Belum ada data guru.' : 'Guru tidak ditemukan.'}
              </p>
            ) : (
              filteredTeachers.map((teacher) => {
                const selected = teacher.id === selectedTeacherId
                return (
                  <button
                    key={teacher.id}
                    type="button"
                    onClick={() => chooseTeacher(teacher)}
                    style={{
                      display: 'block',
                      width: '100%',
                      padding: '11px 12px',
                      textAlign: 'left',
                      border: 'none',
                      borderBottom: '1px solid #edf2ee',
                      background: selected ? '#edf7f0' : '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ display: 'block', color: '#244333', fontWeight: 700, fontSize: 13 }}>
                      {teacher.full_name || '(Nama belum diisi)'}
                    </span>
                    <span style={{ display: 'block', marginTop: 3, color: '#7a887f', fontSize: 11 }}>
                      {teacher.email || 'Email tidak tersedia'}
                      {' · '}
                      {teacher.is_active ? 'Aktif' : 'Tidak aktif'}
                    </span>
                  </button>
                )
              })
            )}
          </div>

          {selectedTeacher && (
            <form onSubmit={handleSaveName}>
              <p style={{ margin: '0 0 8px', color: '#607367', fontSize: 12 }}>
                Guru terpilih: <strong>{selectedTeacher.email || selectedTeacher.full_name}</strong>
              </p>
              <label htmlFor="teacher-corrected-name" style={{ fontSize: 13, fontWeight: 650 }}>
                Nama yang benar
              </label>
              <input
                id="teacher-corrected-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                maxLength={150}
                style={inputStyle}
                placeholder="Masukkan nama yang benar"
              />
              <button
                type="submit"
                disabled={savingName || editName.trim() === (selectedTeacher.full_name ?? '')}
                style={{
                  ...primaryButtonStyle,
                  opacity: savingName || editName.trim() === (selectedTeacher.full_name ?? '') ? 0.65 : 1,
                }}
              >
                {savingName ? 'Menyimpan...' : 'Simpan Perubahan Nama'}
              </button>
            </form>
          )}

          {editMessage && (
            <p role="status" style={{ margin: '12px 0 0', color: '#087447', fontSize: 13 }}>
              {editMessage}
            </p>
          )}
          {editError && (
            <p role="alert" style={{ margin: '12px 0 0', color: '#b42318', fontSize: 13 }}>
              {editError}
            </p>
          )}

          <div style={{ marginTop: 14, padding: 11, borderRadius: 9, background: '#f5f8f5' }}>
            <p style={{ margin: 0, color: '#617268', fontSize: 11, lineHeight: 1.6 }}>
              Perbaikan ini hanya mengubah nama pada data akun guru. ID akun, email, kata sandi,
              status akun, jadwal, absensi, dan riwayat honor tetap dipertahankan.
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
