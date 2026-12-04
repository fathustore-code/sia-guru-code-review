import { useEffect, useState } from 'react'
import { supabase } from './services/supabase'

type AcademicYear = {
  id: string
  name: string
  start_date: string
  end_date: string
  is_active: boolean
  created_at?: string
}

type YearForm = {
  name: string
  start_date: string
  end_date: string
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

function formatDate(value: string) {
  if (!value) return '—'
  return new Date(value + 'T00:00:00').toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

function getStatus(year: AcademicYear) {
  const today = new Date().toISOString().slice(0, 10)
  if (today < year.start_date) return 'Persiapan'
  if (today > year.end_date) return 'Selesai'
  return 'Berjalan'
}

export default function AcademicYearManagement() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [form, setForm] = useState<YearForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadYears() {
    setLoading(true)
    const { data, error: queryError } = await supabase
      .from('academic_years')
      .select('id,name,start_date,end_date,is_active,created_at')
      .order('start_date', { ascending: false })

    if (queryError) setError('Gagal memuat tahun akademik: ' + queryError.message)
    else setYears((data ?? []) as AcademicYear[])
    setLoading(false)
  }

  useEffect(() => { void loadYears() }, [])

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
      setMessage('Tahun akademik baru berhasil ditambahkan dalam status nonaktif.')
    }

    closeForm()
    await loadYears()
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
    await loadYears()
    setSaving(false)
  }

  return (
    <section style={{ marginTop: 20, color: '#26352D' }}>
      <header style={{
        background: 'linear-gradient(135deg, #075D39, #087447)', color: '#fff',
        borderRadius: 16, padding: '20px 18px', marginBottom: 16,
      }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.1, color: '#F3DFA8' }}>PENGELOLAAN AKADEMIK</div>
        <h2 style={{ margin: '5px 0', fontSize: 22 }}>Tahun Akademik</h2>
        <p style={{ margin: 0, color: '#E2F1E8', fontSize: 13, lineHeight: 1.5 }}>
          Tambahkan periode akademik, perbarui tanggalnya, dan tentukan tahun yang digunakan saat ini.
        </p>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 13 }}>
        <div style={{ fontSize: 13, color: '#64756A' }}>
          Total tahun akademik: <strong style={{ color: '#174B35' }}>{years.length}</strong>
        </div>
        <button type="button" onClick={openCreate} style={primaryButton}>+ Tambah Tahun Akademik</button>
      </div>

      {message && <div role="status" style={{ background: '#EAF5ED', color: '#17613D', border: '1px solid #C8E4D0', padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13 }}>{message}</div>}
      {error && <div role="alert" style={{ background: '#FFF1EF', color: '#9B332A', border: '1px solid #F0CBC5', padding: 12, borderRadius: 9, marginBottom: 12, fontSize: 13, overflowWrap: 'anywhere' }}>{error}</div>}

      {showForm && <form onSubmit={handleSave} style={{ background: '#fff', border: '1px solid #DCE7DE', borderRadius: 14, padding: 16, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 14px', color: '#174B35', fontSize: 17 }}>{editingId ? 'Edit Tahun Akademik' : 'Tambah Tahun Akademik'}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 12 }}>
          <label><span style={labelStyle}>Nama tahun akademik *</span><input required maxLength={60} value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} placeholder="Contoh: 1448–1449 H" style={inputStyle} /></label>
          <label><span style={labelStyle}>Tanggal mulai *</span><input required type="date" value={form.start_date} onChange={e => setForm(v => ({ ...v, start_date: e.target.value }))} style={inputStyle} /></label>
          <label><span style={labelStyle}>Tanggal berakhir *</span><input required type="date" min={form.start_date || undefined} value={form.end_date} onChange={e => setForm(v => ({ ...v, end_date: e.target.value }))} style={inputStyle} /></label>
        </div>
        <p style={{ margin: '11px 0 0', color: '#718077', fontSize: 11, lineHeight: 1.5 }}>
          Periode tahun akademik tidak boleh bertumpang tindih dengan periode lain. Tahun baru dibuat nonaktif sampai diaktifkan secara terpisah.
        </p>
        {editingId && <p style={{ margin: '7px 0 0', color: '#8B5A22', fontSize: 11, lineHeight: 1.5 }}>
          Perubahan tanggal dapat memengaruhi pilihan periode pada formulir akademik. Riwayat penempatan dan absensi yang sudah tercatat tidak dihapus.
        </p>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          <button type="submit" disabled={saving} style={primaryButton}>{saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Tahun Akademik'}</button>
          <button type="button" disabled={saving} onClick={closeForm} style={secondaryButton}>Batal</button>
        </div>
      </form>}

      <div style={{ background: '#fff', border: '1px solid #E1EAE3', borderRadius: 13, overflow: 'hidden' }}>
        {loading ? <p style={{ padding: 18, color: '#718078', fontSize: 13 }}>Memuat tahun akademik...</p>
          : years.length === 0 ? <p style={{ padding: 18, color: '#718078', fontSize: 13, textAlign: 'center' }}>Belum ada tahun akademik. Tambahkan tahun pertama untuk memulai.</p>
          : <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 560, fontSize: 12 }}>
              <thead><tr style={{ background: '#F0F6F1', color: '#315441', textAlign: 'left' }}>
                <th style={{ padding: 11 }}>Tahun Akademik</th>
                <th style={{ padding: 11 }}>Periode</th>
                <th style={{ padding: 11 }}>Status</th>
                <th style={{ padding: 11 }}>Tindakan</th>
              </tr></thead>
              <tbody>{years.map(year => {
                const status = getStatus(year)
                return <tr key={year.id} style={{ borderTop: '1px solid #EDF1EE' }}>
                  <td style={{ padding: 11, fontWeight: 700, color: '#26352D' }}>
                    {year.name}
                    {year.is_active && <div style={{ color: '#087447', fontSize: 10, marginTop: 4 }}>● AKTIF UNTUK OPERASIONAL</div>}
                  </td>
                  <td style={{ padding: 11, whiteSpace: 'nowrap', color: '#52665A' }}>{formatDate(year.start_date)}<br />s.d. {formatDate(year.end_date)}</td>
                  <td style={{ padding: 11 }}>
                    <span style={{ display: 'inline-block', padding: '4px 8px', borderRadius: 99, background: status === 'Berjalan' ? '#EAF5ED' : status === 'Persiapan' ? '#FFF6E5' : '#F1F2F1', color: status === 'Berjalan' ? '#17613D' : status === 'Persiapan' ? '#8B5A22' : '#68736C', fontWeight: 700, fontSize: 11 }}>{status}</span>
                  </td>
                  <td style={{ padding: 9 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <button type="button" disabled={saving} onClick={() => openEdit(year)} style={secondaryButton}>Edit</button>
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
        Tahun akademik yang sudah selesai tetap disimpan sebagai arsip. Mengaktifkan tahun baru tidak otomatis memindahkan atau menaikkan kelas santri; keputusan penempatan tetap dilakukan melalui menu Data Santri.
      </p>
    </section>
  )
}
