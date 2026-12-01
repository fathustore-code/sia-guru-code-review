import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type HonorPeriod = {
  id: string
  period_month: string
  locked_at: string | null
}

type HonorDetail = {
  id: string
  attendance_date: string
  session_number: number
  assignment_type: string
  attendance_status: string
  rate_snapshot: number
  honor_amount: number
  explanation: string | null
}

const money = (value: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(value)

const dateLabel = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
  day: 'numeric', month: 'long', year: 'numeric',
})

const periodLabel = (value: string) => new Date(`${value.slice(0, 7)}-01T00:00:00`).toLocaleDateString('id-ID', {
  month: 'long', year: 'numeric',
})

const statusLabel = (status: string) => {
  const labels: Record<string, string> = {
    present: 'Hadir', late: 'Terlambat', approved_leave: 'Izin disetujui',
    absent: 'Tidak hadir', replacement_not_attended: 'Pengganti tidak hadir',
  }
  return labels[status] || status.replaceAll('_', ' ')
}

export default function SlipHonor() {
  const [periods, setPeriods] = useState<HonorPeriod[]>([])
  const [selectedPeriodId, setSelectedPeriodId] = useState('')
  const [details, setDetails] = useState<HonorDetail[]>([])
  const [teacherName, setTeacherName] = useState('')
  const [loading, setLoading] = useState(true)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [message, setMessage] = useState('')

  const selectedPeriod = periods.find((period) => period.id === selectedPeriodId) || null
  const totalHonor = useMemo(() => details.reduce((sum, item) => sum + Number(item.honor_amount || 0), 0), [details])
  const paidSessions = details.filter((item) => Number(item.honor_amount || 0) > 0).length
  const paidAmount = details.filter((item) => Number(item.honor_amount || 0) > 0)
    .reduce((sum, item) => sum + Number(item.honor_amount || 0), 0)
  const lateCount = details.filter((item) => item.attendance_status === 'late').length
  const leaveCount = details.filter((item) => item.attendance_status === 'approved_leave').length
  const absentCount = details.filter((item) => item.attendance_status === 'absent' || item.attendance_status === 'replacement_not_attended').length

  useEffect(() => {
    let active = true
    async function loadPeriods() {
      setLoading(true)
      setMessage('')
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError || !authData.user) {
        if (active) { setMessage('Sesi login tidak ditemukan. Silakan masuk kembali.'); setLoading(false) }
        return
      }
      const [{ data: userData }, { data: periodData, error }] = await Promise.all([
        supabase.from('users').select('full_name').eq('id', authData.user.id).maybeSingle(),
        supabase.from('honor_periods').select('id, period_month, locked_at').eq('status', 'locked').order('period_month', { ascending: false }),
      ])
      if (!active) return
      setTeacherName(userData?.full_name || 'Asatidz')
      if (error) {
        setMessage(`Belum dapat memuat slip honor: ${error.message}`)
      } else {
        const lockedPeriods = periodData || []
        setPeriods(lockedPeriods)
        if (lockedPeriods.length) setSelectedPeriodId(lockedPeriods[0].id)
      }
      setLoading(false)
    }
    loadPeriods()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    async function loadDetails() {
      if (!selectedPeriodId) { setDetails([]); return }
      setDetailsLoading(true)
      setMessage('')
      const { data: authData } = await supabase.auth.getUser()
      if (!authData.user) { if (active) setDetailsLoading(false); return }
      const { data, error } = await supabase
        .from('honor_details')
        .select('id, attendance_date, session_number, assignment_type, attendance_status, rate_snapshot, honor_amount, explanation')
        .eq('period_id', selectedPeriodId)
        .eq('teacher_id', authData.user.id)
        .order('attendance_date', { ascending: true })
        .order('session_number', { ascending: true })
      if (!active) return
      if (error) setMessage(`Rincian honor belum dapat dibuka: ${error.message}`)
      setDetails(data || [])
      setDetailsLoading(false)
    }
    loadDetails()
    return () => { active = false }
  }, [selectedPeriodId])

  function printSlip() {
    window.print()
  }

  const cardStyle: React.CSSProperties = { background: '#fff', border: '1px solid #e3ebe5', borderRadius: 15, padding: 16 }
  const muted: React.CSSProperties = { color: '#718078', fontSize: 12 }

  if (loading) return <div style={{ ...cardStyle, marginTop: 18, textAlign: 'center', color: '#64748b' }}>Memuat slip honor...</div>

  return (
    <div style={{ marginTop: 18, color: '#26372e' }}>
      <style>{`@media print { body * { visibility: hidden !important; } .slip-print-area, .slip-print-area * { visibility: visible !important; } .slip-print-area { position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; margin: 0 !important; padding: 18px !important; background: white !important; } .slip-no-print { display: none !important; } @page { size: A4; margin: 12mm; } }`}</style>
      <div className="slip-print-area">
        <div style={{ marginBottom: 16 }}>
          <div style={{ color: '#087447', fontSize: 11, fontWeight: 800, letterSpacing: 1.1 }}>RUANG GURU · MADRASAH RIYADHUL ILMI</div>
          <h2 style={{ margin: '5px 0', color: '#20372b', fontSize: 23 }}>Slip Honor Saya</h2>
          <p style={{ ...muted, margin: 0 }}>Rincian honor mengajar pribadi Anda.</p>
        </div>

        <div className="slip-no-print" style={{ ...cardStyle, marginBottom: 14 }}>
          <label htmlFor="slip-period" style={{ display: 'block', ...muted, fontWeight: 700, marginBottom: 7 }}>PILIH PERIODE HONOR</label>
          {periods.length > 0 ? (
            <select id="slip-period" value={selectedPeriodId} onChange={(event) => setSelectedPeriodId(event.target.value)} style={{ width: '100%', padding: '12px 13px', border: '1px solid #d8e2db', borderRadius: 9, background: '#fff', color: '#26372e', fontSize: 14 }}>
              {periods.map((period) => <option key={period.id} value={period.id}>{periodLabel(period.period_month)}</option>)}
            </select>
          ) : <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Belum ada periode honor yang dikunci.</p>}
        </div>

        {message && <div style={{ ...cardStyle, borderColor: '#f0c9c4', color: '#9f352d', marginBottom: 14, fontSize: 13 }}>{message}</div>}

        {selectedPeriod && (
          <>
            <section style={{ ...cardStyle, borderTop: '4px solid #087447', marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div style={muted}>PERIODE HONOR</div>
                  <h3 style={{ margin: '4px 0 0', fontSize: 18, color: '#20372b' }}>{periodLabel(selectedPeriod.period_month)}</h3>
                </div>
                <span style={{ borderRadius: 999, background: '#e8f5ed', color: '#087447', padding: '6px 10px', fontSize: 11, fontWeight: 800 }}>✓ SUDAH DIKUNCI</span>
              </div>
              <div style={{ borderTop: '1px solid #e7eee9', marginTop: 14, paddingTop: 14 }}>
                <div style={muted}>TOTAL HONOR</div>
                <div style={{ color: '#087447', fontSize: 28, fontWeight: 800, letterSpacing: '-0.6px', marginTop: 3 }}>{money(totalHonor)}</div>
                <div style={{ ...muted, marginTop: 3 }}>{teacherName}</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 9, marginTop: 15 }}>
                <div style={{ background: '#f4f8f5', padding: 11, borderRadius: 10 }}><div style={muted}>Sesi dibayar</div><strong style={{ fontSize: 18 }}>{paidSessions}</strong></div>
                <div style={{ background: '#f4f8f5', padding: 11, borderRadius: 10 }}><div style={muted}>Nilai sesi dibayar</div><strong style={{ fontSize: 15 }}>{money(paidAmount)}</strong></div>
              </div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 12, ...muted }}>
                <span>Terlambat: {lateCount}</span><span>Izin: {leaveCount}</span><span>Tidak hadir: {absentCount}</span>
              </div>
            </section>

            <section style={{ ...cardStyle, marginBottom: 14 }}>
              <h3 style={{ fontSize: 16, margin: '0 0 12px', color: '#20372b' }}>Rincian Sesi Mengajar</h3>
              {detailsLoading ? <p style={muted}>Memuat rincian...</p> : details.length === 0 ? <p style={muted}>Tidak ada rincian honor untuk Anda pada periode ini.</p> : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 430 }}>
                    <thead><tr style={{ background: '#f1f6f2' }}>{['Tanggal / Sesi', 'Status', 'Tarif', 'Honor'].map((heading) => <th key={heading} style={{ padding: '10px 8px', border: '1px solid #dce6df', textAlign: heading === 'Tanggal / Sesi' ? 'left' : 'right', color: '#496052', fontSize: 11 }}>{heading}</th>)}</tr></thead>
                    <tbody>{details.map((item) => (
                      <tr key={item.id}>
                        <td style={{ padding: '10px 8px', border: '1px solid #e1e9e3', textAlign: 'left' }}><strong>{dateLabel(item.attendance_date)}</strong><div style={{ ...muted, marginTop: 3 }}>Sesi {item.session_number}{item.assignment_type === 'replacement' ? ' · Pengganti' : ''}</div></td>
                        <td style={{ padding: '10px 8px', border: '1px solid #e1e9e3', textAlign: 'right' }}>{statusLabel(item.attendance_status)}</td>
                        <td style={{ padding: '10px 8px', border: '1px solid #e1e9e3', textAlign: 'right', whiteSpace: 'nowrap' }}>{money(Number(item.rate_snapshot || 0))}</td>
                        <td style={{ padding: '10px 8px', border: '1px solid #e1e9e3', textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 700 }}>{money(Number(item.honor_amount || 0))}</td>
                      </tr>
                    ))}</tbody>
                    <tfoot><tr style={{ background: '#f1f6f2' }}><th colSpan={3} style={{ padding: 10, border: '1px solid #dce6df', textAlign: 'right' }}>TOTAL HONOR</th><th style={{ padding: 10, border: '1px solid #dce6df', textAlign: 'right', whiteSpace: 'nowrap', color: '#087447' }}>{money(totalHonor)}</th></tr></tfoot>
                  </table>
                </div>
              )}
            </section>
            <div className="slip-no-print" style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div><strong style={{ fontSize: 13 }}>Slip honor pribadi</strong><div style={muted}>Gunakan tombol untuk mencetak atau menyimpan sebagai PDF.</div></div>
              <button type="button" onClick={printSlip} disabled={detailsLoading || details.length === 0} style={{ background: '#087447', color: '#fff', border: 0, borderRadius: 9, padding: '11px 15px', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: detailsLoading || details.length === 0 ? 0.55 : 1 }}>Unduh Slip PDF</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
