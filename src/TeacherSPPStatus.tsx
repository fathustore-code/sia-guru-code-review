import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { supabase } from './services/supabase'

// Nama properti disamakan dengan kolom hasil RPC:
// full_name, class_names, dan unpaid_months.
type Row = {
  student_id: string
  student_number: string | null
  full_name: string
  class_names: string
  unpaid_months: number
  arrears_status: string
}

const panel: CSSProperties = {
  background: '#fff',
  border: '1px solid #e3ebe5',
  borderRadius: 13,
  padding: 14,
  boxShadow: '0 3px 12px rgba(20,65,43,.04)',
}

export default function TeacherSPPStatus() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    let alive = true

    const loadRoster = async () => {
      setLoading(true)
      setError('')

      const { data, error: rpcError } = await supabase.rpc(
        'get_teacher_spp_arrears_roster_v1',
      )

      if (!alive) return

      if (rpcError) {
        setError(`Data status SPP belum dapat dimuat: ${rpcError.message}`)
        setRows([])
      } else {
        setRows((data ?? []) as Row[])
      }

      setLoading(false)
    }

    void loadRoster()

    return () => {
      alive = false
    }
  }, [])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase('id-ID')
    if (!keyword) return rows

    return rows.filter((student) =>
      `${student.full_name} ${student.student_number ?? ''} ${student.class_names}`
        .toLocaleLowerCase('id-ID')
        .includes(keyword),
    )
  }, [rows, query])

  return (
    <section
      style={{
        marginTop: 18,
        display: 'grid',
        gap: 12,
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <header
        style={{
          background: 'linear-gradient(135deg,#075D39,#0B8050)',
          color: '#fff',
          padding: 18,
          borderRadius: 15,
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1,
            color: '#F3DFA8',
          }}
        >
          RUANG GURU
        </div>
        <h2 style={{ fontSize: 21, margin: '5px 0' }}>Status SPP Santri</h2>
        <p style={{ fontSize: 12, lineHeight: 1.5, margin: 0, color: '#e4f1e8' }}>
          Hanya menampilkan santri dari kelas yang Anda ajar dan status pelunasan SPP.
        </p>
      </header>

      <div style={panel}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari nama, nomor santri, atau kelas"
          aria-label="Cari santri"
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: 11,
            border: '1px solid #d5e1d8',
            borderRadius: 9,
          }}
        />
      </div>

      {loading && <div style={panel}>Memuat status SPP...</div>}

      {!loading && error && (
        <div role="alert" style={{ ...panel, color: '#a33a32' }}>
          {error}
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div style={panel}>
          <p style={{ margin: 0, color: '#718078', fontSize: 13 }}>
            {rows.length === 0
              ? 'Belum ada data santri untuk kelas yang Anda ajar.'
              : 'Santri yang dicari tidak ditemukan.'}
          </p>
        </div>
      )}

      {!loading && !error && filtered.map((student) => {
        const hasArrears = student.unpaid_months > 0

        return (
          <article key={student.student_id} style={panel}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 10,
              }}
            >
              <div>
                <strong
                  style={{ display: 'block', color: '#174B35', fontSize: 14 }}
                >
                  {student.full_name}
                </strong>
                <span
                  style={{
                    display: 'block',
                    fontSize: 11,
                    color: '#718078',
                    marginTop: 3,
                  }}
                >
                  No. {student.student_number || '-'} · {student.class_names || '-'}
                </span>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: hasArrears ? '#9b4a24' : '#087447',
                  background: hasArrears ? '#fff4e9' : '#eaf5ed',
                  borderRadius: 20,
                  padding: '6px 9px',
                  textAlign: 'center',
                  flexShrink: 0,
                }}
              >
                {student.arrears_status}
              </span>
            </div>
          </article>
        )
      })}

      <p
        style={{
          fontSize: 10,
          color: '#829087',
          lineHeight: 1.5,
          margin: '2px 2px',
        }}
      >
        Tampilan guru tidak memuat nominal SPP, transaksi, kuitansi, maupun bukti pembayaran.
      </p>
    </section>
  )
}
