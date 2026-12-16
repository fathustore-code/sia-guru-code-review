import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type AccountRow = {
  id: string
  student_number: string | null
  full_name: string
  account_exists: boolean
  account_active: boolean
  must_change_password: boolean
}

type ListResponse = { success: boolean; students?: AccountRow[]; message?: string }
type ActionResponse = {
  success: boolean
  message?: string
  status?: string
  created?: number
  skipped?: number
  failed?: number
  results?: Array<{ student_id: string; student_name?: string; status: string; message?: string }>
}

const card: React.CSSProperties = {
  background: '#fff', border: '1px solid #E1EAE4', borderRadius: 15,
  padding: 16, boxShadow: '0 3px 12px rgba(25,65,42,0.045)',
}
const primary: React.CSSProperties = {
  border: 0, borderRadius: 9, padding: '11px 14px', background: '#087447',
  color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 12,
}
const secondary: React.CSSProperties = {
  border: '1px solid #D7E3DA', borderRadius: 9, padding: '10px 13px',
  background: '#fff', color: '#315441', fontWeight: 700, cursor: 'pointer', fontSize: 12,
}

export default function StudentAccountManagement() {
  const [rows, setRows] = useState<AccountRow[]>([])
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [bulkSummary, setBulkSummary] = useState('')

  async function loadAccounts() {
    setLoading(true)
    setError('')
    const { data, error: invokeError } = await supabase.functions.invoke<ListResponse>(
      'create-student-account',
      { body: { action: 'list' } },
    )
    if (invokeError) {
      setError(`Gagal memuat akun santri: ${invokeError.message}`)
      setLoading(false)
      return
    }
    if (!data?.success) {
      setError(data?.message || 'Server tidak dapat memuat daftar akun santri.')
      setLoading(false)
      return
    }
    setRows(data.students ?? [])
    setLoading(false)
  }

  useEffect(() => { void loadAccounts() }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('id-ID')
    if (!term) return rows
    return rows.filter(row =>
      (row.full_name || '').toLocaleLowerCase('id-ID').includes(term) ||
      (row.student_number || '').toLocaleLowerCase('id-ID').includes(term),
    )
  }, [rows, search])

  const activeCount = rows.length
  const createdCount = rows.filter(row => row.account_exists && row.account_active).length
  const pendingCount = rows.filter(row => !row.account_exists).length
  const disabledCount = rows.filter(row => row.account_exists && !row.account_active).length

  async function createOne(student: AccountRow) {
    if (!window.confirm(`Buat akun untuk ${student.full_name} (NIS ${student.student_number || '-'})?\n\nKata sandi awal mengikuti NIS dan harus diganti saat pertama kali masuk.`)) return
    setWorking(true); setNotice(''); setError(''); setBulkSummary('')
    const { data, error: invokeError } = await supabase.functions.invoke<ActionResponse>(
      'create-student-account',
      { body: { action: 'create', student_id: student.id } },
    )
    if (invokeError) setError(`Gagal membuat akun: ${invokeError.message}`)
    else if (!data?.success) setError(data?.message || 'Akun tidak berhasil dibuat.')
    else setNotice(data.message || `Akun ${student.full_name} berhasil diproses.`)
    await loadAccounts()
    setWorking(false)
  }

  async function createBulk() {
    if (pendingCount === 0) {
      setNotice('Tidak ada akun baru yang perlu dibuat.')
      return
    }
    if (!window.confirm(`Buat akun untuk ${pendingCount} santri aktif yang belum memiliki akun?\n\nAkun yang sudah ada atau dinonaktifkan tidak akan diubah. Proses dapat berlangsung beberapa saat.`)) return
    setWorking(true); setNotice(''); setError(''); setBulkSummary('')
    const { data, error: invokeError } = await supabase.functions.invoke<ActionResponse>(
      'create-student-account',
      { body: { action: 'bulk' } },
    )
    if (invokeError) {
      setError(`Proses massal gagal dipanggil: ${invokeError.message}`)
    } else if (!data?.success) {
      setError(data?.message || 'Proses pembuatan akun massal gagal.')
    } else {
      setBulkSummary(`Selesai. Berhasil dibuat: ${data.created ?? 0} • Dilewati: ${data.skipped ?? 0} • Gagal: ${data.failed ?? 0}`)
      const failed = (data.results ?? []).filter(item => item.status === 'failed')
      if (failed.length) {
        setError(failed.slice(0, 8).map(item => `${item.student_name || item.student_id}: ${item.message || 'Gagal'}`).join('\n'))
      }
    }
    await loadAccounts()
    setWorking(false)
  }

  return (
    <section style={{ marginTop: 8, paddingBottom: 24, color: '#26352D' }}>
      <div style={{
        padding: '20px 18px', borderRadius: 17, color: '#fff',
        background: 'linear-gradient(125deg,#064E3B 0%,#08785B 60%,#0C8A68 100%)',
        border: '1px solid rgba(213,180,91,.7)', marginBottom: 15,
      }}>
        <div style={{ color: '#F6E5B7', fontSize: 10, fontWeight: 800, letterSpacing: 1 }}>AKADEMIK & KESANTRIAN</div>
        <h2 style={{ margin: '7px 0', fontSize: 21 }}>Manajemen Akun Santri</h2>
        <p style={{ margin: 0, color: '#E2F3EA', fontSize: 12, lineHeight: 1.6 }}>
          Buat dan pantau akun portal SIA SANTRI. Setiap santri menggunakan NIS sebagai nama pengguna.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(125px,1fr))', gap: 9, marginBottom: 13 }}>
        {[
          ['Santri Aktif', activeCount, '#174B35'],
          ['Sudah Berakun', createdCount, '#087447'],
          ['Belum Berakun', pendingCount, '#A66B16'],
          ['Akun Nonaktif', disabledCount, '#A33A32'],
        ].map(([label, value, color]) => (
          <div key={String(label)} style={card}>
            <div style={{ color: '#718078', fontSize: 11, fontWeight: 700 }}>{label}</div>
            <div style={{ color: String(color), fontSize: 24, fontWeight: 800, marginTop: 5 }}>{value}</div>
          </div>
        ))}
      </div>

      <div style={{ ...card, marginBottom: 13 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <strong style={{ color: '#174B35', fontSize: 14 }}>Pembuatan Akun</strong>
            <p style={{ margin: '4px 0 0', color: '#718078', fontSize: 11, lineHeight: 1.5 }}>
              Kata sandi awal = NIS. Santri wajib mengganti kata sandi setelah masuk pertama kali.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => void loadAccounts()} disabled={loading || working} style={secondary}>↻ Muat Ulang</button>
            <button type="button" onClick={() => void createBulk()} disabled={loading || working || pendingCount === 0} style={{ ...primary, opacity: pendingCount === 0 ? .55 : 1 }}>
              {working ? 'Memproses...' : `Buat Semua (${pendingCount})`}
            </button>
          </div>
        </div>
      </div>

      {notice && <div role="status" style={{ ...card, marginBottom: 12, borderColor: '#B9DDC5', color: '#17633B', fontSize: 12 }}>{notice}</div>}
      {bulkSummary && <div role="status" style={{ ...card, marginBottom: 12, borderColor: '#B9DDC5', color: '#17633B', fontSize: 12, fontWeight: 700 }}>{bulkSummary}</div>}
      {error && <div role="alert" style={{ ...card, marginBottom: 12, borderColor: '#E7C9C4', color: '#A33A32', fontSize: 12, whiteSpace: 'pre-wrap' }}>{error}</div>}

      <div style={card}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 12 }}>
          <strong style={{ color: '#174B35', fontSize: 14 }}>Daftar Akun Santri Aktif</strong>
          <input
            value={search} onChange={event => setSearch(event.target.value)}
            placeholder="Cari nama atau NIS..."
            aria-label="Cari nama atau NIS"
            style={{ width: '100%', maxWidth: 250, boxSizing: 'border-box', border: '1px solid #D7E3DA', borderRadius: 9, padding: '10px 11px', fontSize: 12 }}
          />
        </div>
        {loading ? <p style={{ color: '#718078', fontSize: 13 }}>Memuat data akun santri...</p> :
          filtered.length === 0 ? <p style={{ color: '#718078', fontSize: 13 }}>Tidak ada data yang sesuai.</p> :
          <div style={{ display: 'grid', gap: 8 }}>
            {filtered.map(student => {
              const status = !student.account_exists ? 'Belum dibuat' : student.account_active ? 'Aktif' : 'Dinonaktifkan'
              const statusColor = !student.account_exists ? '#A66B16' : student.account_active ? '#087447' : '#A33A32'
              return (
                <article key={student.id} style={{ border: '1px solid #E7EEE9', borderRadius: 11, padding: 12, display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                    <strong style={{ display: 'block', color: '#174B35', fontSize: 13, overflowWrap: 'anywhere' }}>{student.full_name}</strong>
                    <span style={{ display: 'block', marginTop: 4, color: '#718078', fontSize: 11 }}>NIS: {student.student_number || 'Belum diisi'}</span>
                    <span style={{ display: 'inline-block', marginTop: 7, padding: '4px 8px', borderRadius: 999, background: `${statusColor}14`, color: statusColor, fontSize: 10, fontWeight: 800 }}>{status}</span>
                    {student.account_exists && student.account_active && (
                      <span style={{ display: 'block', marginTop: 5, color: '#718078', fontSize: 10 }}>
                        {student.must_change_password ? 'Wajib mengganti kata sandi saat masuk pertama' : 'Kata sandi awal sudah diganti'}
                      </span>
                    )}
                  </div>
                  {!student.account_exists && (
                    <button type="button" disabled={working || !student.student_number} onClick={() => void createOne(student)} style={primary}>
                      Buat Akun
                    </button>
                  )}
                </article>
              )
            })}
          </div>
        }
      </div>
      <p style={{ margin: '12px 2px 0', color: '#718078', fontSize: 10, lineHeight: 1.6 }}>
        Catatan keamanan: kata sandi tidak ditampilkan atau disimpan di halaman ini. Akun yang sudah ada maupun dinonaktifkan tidak akan direset atau diaktifkan otomatis.
      </p>
    </section>
  )
}
