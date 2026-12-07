import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { supabase } from './services/supabase'

// Kolom disesuaikan dengan hasil RPC get_teacher_spp_arrears_roster_v2.
type Row = {
  student_id: string
  student_number: string | null
  full_name: string
  class_names: string
  unpaid_months: number
  arrears_status: string
  scholarship_label: string
}

type ClassGroup = {
  className: string
  students: Row[]
}

const panel: CSSProperties = {
  background: '#fff',
  border: '1px solid #e3ebe5',
  borderRadius: 14,
  padding: 14,
  boxShadow: '0 3px 12px rgba(20,65,43,.04)',
}

const refreshButton: CSSProperties = {
  border: '1px solid #cbded1',
  background: '#f4faf6',
  color: '#075D39',
  borderRadius: 9,
  padding: '9px 12px',
  fontWeight: 700,
  fontSize: 12,
  cursor: 'pointer',
}

export default function TeacherSPPStatus() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [refreshNote, setRefreshNote] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [query, setQuery] = useState('')
  const [refreshSignal, setRefreshSignal] = useState(0)

  useEffect(() => {
    let alive = true
    let inFlight = false
    let hasLoadedSuccessfully = false

    const loadRoster = async () => {
      if (inFlight) return
      inFlight = true

      if (alive) {
        setRefreshing(true)
        setRefreshNote('')
      }

      const { data, error: rpcError } = await supabase.rpc(
        'get_teacher_spp_arrears_roster_v2',
      )

      if (alive) {
        if (rpcError) {
          const message = `Pembaruan status SPP gagal: ${rpcError.message}`
          if (!hasLoadedSuccessfully) {
            setError(message)
          } else {
            setRefreshNote(message)
          }
        } else {
          setRows((data ?? []) as Row[])
          hasLoadedSuccessfully = true
          setError('')
          setRefreshNote('')
          setLastUpdated(new Date())
        }

        setLoading(false)
        setRefreshing(false)
      }

      inFlight = false
    }

    void loadRoster()

    // Periksa ulang setiap 30 detik selama halaman terlihat.
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadRoster()
      }
    }, 30000)

    const handleFocus = () => {
      void loadRoster()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadRoster()
      }
    }

    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      alive = false
      window.clearInterval(intervalId)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [refreshSignal])

  const filteredRows = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase('id-ID')
    if (!keyword) return rows

    return rows.filter((student) =>
      `${student.full_name} ${student.student_number ?? ''} ${student.class_names ?? ''}`
        .toLocaleLowerCase('id-ID')
        .includes(keyword),
    )
  }, [rows, query])

  // Kelompokkan santri berdasarkan nama kelas yang dikirim oleh RPC.
  const classGroups = useMemo<ClassGroup[]>(() => {
    const groups = new Map<string, Row[]>()

    filteredRows.forEach((student) => {
      const className = student.class_names?.trim() || 'Kelas belum ditentukan'
      const existing = groups.get(className) ?? []
      existing.push(student)
      groups.set(className, existing)
    })

    return Array.from(groups.entries())
      .map(([className, students]) => ({
        className,
        students: students.sort((a, b) =>
          a.full_name.localeCompare(b.full_name, 'id'),
        ),
      }))
      .sort((a, b) => a.className.localeCompare(b.className, 'id'))
  }, [filteredRows])

  return (
    <section
      style={{
        marginTop: 18,
        display: 'grid',
        gap: 14,
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <header
        style={{
          background: 'linear-gradient(135deg,#075D39,#0B8050)',
          color: '#fff',
          padding: 19,
          borderRadius: 16,
          boxShadow: '0 5px 16px rgba(7,93,57,.14)',
        }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: 1.2,
            color: '#F3DFA8',
          }}
        >
          RUANG GURU
        </div>
        <h2 style={{ fontSize: 21, margin: '6px 0 5px' }}>Status SPP Santri</h2>
        <p style={{ fontSize: 12, lineHeight: 1.6, margin: 0, color: '#e4f1e8' }}>
          Pantau status SPP santri pada kelas yang Anda ajar.
        </p>
      </header>

      <div style={panel}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari nama santri atau kelas"
          aria-label="Cari nama santri atau kelas"
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '12px 13px',
            border: '1px solid #d5e1d8',
            borderRadius: 10,
            outlineColor: '#0B8050',
            fontSize: 13,
          }}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
            marginTop: 11,
          }}
        >
          <span style={{ fontSize: 10, color: '#718078' }}>
            {lastUpdated
              ? `Diperbarui ${lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
              : 'Menyiapkan data status SPP'}
          </span>
          <button
            type="button"
            onClick={() => setRefreshSignal((value) => value + 1)}
            disabled={refreshing}
            style={{
              ...refreshButton,
              opacity: refreshing ? 0.6 : 1,
              cursor: refreshing ? 'wait' : 'pointer',
            }}
          >
            {refreshing ? 'Memuat...' : '↻ Muat Ulang'}
          </button>
        </div>
      </div>

      {loading && <div style={panel}>Memuat daftar status SPP santri...</div>}

      {!loading && error && (
        <div role="alert" style={{ ...panel, color: '#a33a32', fontSize: 12 }}>
          {error}
        </div>
      )}

      {!loading && refreshNote && (
        <div role="status" style={{ ...panel, color: '#9b4a24', fontSize: 12 }}>
          {refreshNote}. Data yang ditampilkan adalah pembaruan terakhir yang berhasil.
        </div>
      )}

      {!loading && !error && filteredRows.length === 0 && (
        <div style={panel}>
          <p style={{ margin: 0, color: '#718078', fontSize: 13 }}>
            {rows.length === 0
              ? 'Belum ada data santri untuk kelas yang Anda ajar.'
              : 'Santri yang dicari tidak ditemukan.'}
          </p>
        </div>
      )}

      {!loading && !error && classGroups.map((group) => (
        <section
          key={group.className}
          style={{
            background: '#f7faf8',
            border: '1px solid #e1ebe4',
            borderRadius: 15,
            padding: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '3px 2px 11px',
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  color: '#0B8050',
                  letterSpacing: 0.8,
                  marginBottom: 4,
                }}
              >
                KELOMPOK KELAS
              </div>
              <h3
                style={{
                  fontSize: 15,
                  lineHeight: 1.4,
                  color: '#174B35',
                  margin: 0,
                }}
              >
                {group.className}
              </h3>
            </div>
            <span
              style={{
                flexShrink: 0,
                background: '#e5f2e9',
                color: '#17613D',
                borderRadius: 20,
                padding: '5px 9px',
                fontSize: 10,
                fontWeight: 800,
              }}
            >
              {group.students.length} santri
            </span>
          </div>

          <div
            style={{
              background: '#fff',
              border: '1px solid #e7eee9',
              borderRadius: 11,
              overflow: 'hidden',
            }}
          >
            {group.students.map((student, index) => {
              const hasArrears = Number(student.unpaid_months) > 0

              return (
                <div
                  key={student.student_id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '12px 11px',
                    borderTop: index === 0 ? 'none' : '1px solid #edf2ee',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <strong
                      style={{
                        display: 'block',
                        color: '#214b37',
                        fontSize: 13,
                        lineHeight: 1.45,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {student.full_name}
                    </strong>
                    <span
                      style={{
                        display: 'block',
                        color: '#829087',
                        fontSize: 10,
                        marginTop: 3,
                      }}
                    >
                      No. {student.student_number || '-'}
                    </span>
                    {student.scholarship_label && student.scholarship_label !== 'Reguler' && (
                      <span
                        style={{
                          display: 'inline-block',
                          marginTop: 6,
                          padding: '4px 8px',
                          borderRadius: 7,
                          background: '#fff7df',
                          border: '1px solid #f0dfaa',
                          color: '#805b12',
                          fontSize: 10,
                          fontWeight: 800,
                          lineHeight: 1.35,
                        }}
                      >
                        {student.scholarship_label}
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      flexShrink: 0,
                      maxWidth: '46%',
                      fontSize: 10,
                      lineHeight: 1.35,
                      fontWeight: 800,
                      color: hasArrears ? '#96501f' : '#087447',
                      background: hasArrears ? '#fff3e6' : '#eaf5ed',
                      border: `1px solid ${hasArrears ? '#f4dfc8' : '#d8eadc'}`,
                      borderRadius: 20,
                      padding: '6px 9px',
                      textAlign: 'center',
                    }}
                  >
                    {student.arrears_status}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      ))}

      <p
        style={{
          fontSize: 10,
          color: '#829087',
          lineHeight: 1.6,
          margin: '0 2px',
        }}
      >
        Informasi yang ditampilkan hanya nama santri, nomor santri, kelas, status SPP, dan label beasiswa tanpa nominal rupiah.
        Nominal pembayaran, transaksi, serta kuitansi hanya dapat diakses oleh Admin/Principal.
        Data diperbarui otomatis setiap 30 detik saat halaman aktif.
      </p>
    </section>
  )
}
