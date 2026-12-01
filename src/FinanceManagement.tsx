import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Tab = 'record' | 'history' | 'monthly' | 'yearly'
type Transaction = {
  id: string
  transaction_no: number
  receipt_date: string
  recap_period: number
  spp_period: string
  payment_count: number
  cash_amount: number | string
  transfer_amount: number | string
  total_amount: number | string
  notes: string | null
  status: 'active' | 'cancelled'
  created_at: string
  cancellation_reason: string | null
}
type MonthlyReport = {
  id: string
  report_month: string
  status: 'open' | 'checked' | 'locked'
  checked_at: string | null
  locked_at: string | null
}
type AuditLog = {
  id: string
  action: string
  reason: string | null
  actor_at: string
  metadata: Record<string, unknown>
}

const monthNow = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const dateNow = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const monthDate = (month: string) => `${month}-01`
const nextMonthDate = (month: string) => {
  const [year, m] = month.split('-').map(Number)
  return `${m === 12 ? year + 1 : year}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`
}
const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0))
const number = (value: number | string | null | undefined) => Number(value || 0)
const monthLabel = (month: string) => new Date(`${month}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
const recapPeriodLabel = (period: number) => period === 1 ? 'Tanggal 1–10' : period === 2 ? 'Tanggal 11–20' : 'Tanggal 21–akhir bulan'

const card: React.CSSProperties = {
  background: '#fff', border: '1px solid #E3EBE5', borderRadius: 15,
  padding: 16, boxShadow: '0 3px 12px rgba(25,65,42,.035)',
}
const field: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '11px 12px', borderRadius: 9,
  border: '1px solid #CBD8CF', background: '#fff', color: '#26352D', fontSize: 14,
}
const primaryButton: React.CSSProperties = {
  border: 0, borderRadius: 9, padding: '11px 15px', background: '#087447',
  color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13,
}
const secondaryButton: React.CSSProperties = {
  border: '1px solid #D5E1D8', borderRadius: 9, padding: '10px 13px',
  background: '#fff', color: '#174B35', fontWeight: 700, cursor: 'pointer', fontSize: 13,
}

export default function FinanceManagement() {
  const [tab, setTab] = useState<Tab>('record')
  const [receiptDate, setReceiptDate] = useState(dateNow())
  const [sppPeriod, setSppPeriod] = useState(monthNow())
  const [paymentCount, setPaymentCount] = useState('1')
  const [cashAmount, setCashAmount] = useState('0')
  const [transferAmount, setTransferAmount] = useState('0')
  const [notes, setNotes] = useState('')
  const [editReason, setEditReason] = useState('')
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Transaction | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [month, setMonth] = useState(monthNow())
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [receiptRows, setReceiptRows] = useState<Transaction[]>([])
  const [allocationRows, setAllocationRows] = useState<Transaction[]>([])
  const [report, setReport] = useState<MonthlyReport | null>(null)
  const [audit, setAudit] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const resetForm = () => {
    setReceiptDate(dateNow())
    setSppPeriod(monthNow())
    setPaymentCount('1')
    setCashAmount('0')
    setTransferAmount('0')
    setNotes('')
    setEditReason('')
    setEditing(null)
  }

  const loadTransactions = useCallback(async () => {
    const { data, error } = await supabase
      .from('spp_transactions')
      .select('id, transaction_no, receipt_date, recap_period, spp_period, payment_count, cash_amount, transfer_amount, total_amount, notes, status, created_at, cancellation_reason')
      .order('receipt_date', { ascending: false })
      .order('transaction_no', { ascending: false })
      .limit(300)
    if (error) throw error
    setTransactions((data ?? []) as Transaction[])
  }, [])

  const loadMonthly = useCallback(async (selectedMonth: string) => {
    const selectedDate = monthDate(selectedMonth)
    const nextDate = nextMonthDate(selectedMonth)
    const { error: ensureError } = await supabase.rpc('ensure_spp_monthly_report_v1', {
      p_report_month: selectedDate,
    })
    if (ensureError) throw ensureError

    const [reportResult, receiptResult, allocationResult, auditResult] = await Promise.all([
      supabase.from('spp_monthly_reports').select('id, report_month, status, checked_at, locked_at').eq('report_month', selectedDate).maybeSingle(),
      supabase.from('spp_transactions').select('id, transaction_no, receipt_date, recap_period, spp_period, payment_count, cash_amount, transfer_amount, total_amount, notes, status, created_at, cancellation_reason').eq('status', 'active').gte('receipt_date', selectedDate).lt('receipt_date', nextDate).order('receipt_date'),
      supabase.from('spp_transactions').select('id, transaction_no, receipt_date, recap_period, spp_period, payment_count, cash_amount, transfer_amount, total_amount, notes, status, created_at, cancellation_reason').eq('status', 'active').eq('spp_period', selectedDate).order('receipt_date'),
      supabase.from('spp_report_audit_logs').select('id, action, reason, actor_at, metadata').eq('report_month', selectedDate).order('actor_at', { ascending: false }).limit(100),
    ])
    if (reportResult.error) throw reportResult.error
    if (receiptResult.error) throw receiptResult.error
    if (allocationResult.error) throw allocationResult.error
    if (auditResult.error) throw auditResult.error
    setReport(reportResult.data as MonthlyReport | null)
    setReceiptRows((receiptResult.data ?? []) as Transaction[])
    setAllocationRows((allocationResult.data ?? []) as Transaction[])
    setAudit((auditResult.data ?? []) as AuditLog[])
  }, [])

  useEffect(() => {
    if (tab !== 'history') return
    setLoading(true)
    loadTransactions().catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat transaksi.'))
      .finally(() => setLoading(false))
  }, [tab, loadTransactions])

  useEffect(() => {
    if (tab !== 'monthly') return
    setLoading(true)
    setErrorMessage('')
    loadMonthly(month).catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat laporan bulanan.'))
      .finally(() => setLoading(false))
  }, [tab, month, loadMonthly])

  const totalForm = useMemo(() => number(cashAmount) + number(transferAmount), [cashAmount, transferAmount])
  const activeTransactions = useMemo(() => transactions.filter((item) => item.status === 'active'), [transactions])
  const cancelledTransactions = useMemo(() => transactions.filter((item) => item.status === 'cancelled'), [transactions])
  const receiptTotal = receiptRows.reduce((sum, item) => sum + number(item.total_amount), 0)
  const receiptPayments = receiptRows.reduce((sum, item) => sum + number(item.payment_count), 0)
  const allocationTotal = allocationRows.reduce((sum, item) => sum + number(item.total_amount), 0)
  const allocationPayments = allocationRows.reduce((sum, item) => sum + number(item.payment_count), 0)

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setErrorMessage('')
    if (number(paymentCount) <= 0 || totalForm <= 0) {
      setErrorMessage('Jumlah santri dan total pemasukan harus lebih dari nol.')
      return
    }
    if (editing && editReason.trim().length < 5) {
      setErrorMessage('Alasan perubahan wajib diisi minimal 5 karakter.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        const { error } = await supabase.rpc('update_spp_transaction_v1', {
          p_transaction_id: editing.id,
          p_receipt_date: receiptDate,
          p_spp_period: monthDate(sppPeriod),
          p_payment_count: Number(paymentCount),
          p_cash_amount: number(cashAmount),
          p_transfer_amount: number(transferAmount),
          p_notes: notes,
          p_reason: editReason.trim(),
        })
        if (error) throw error
        setMessage('Perubahan transaksi berhasil disimpan dan dicatat dalam audit.')
      } else {
        const { error } = await supabase.rpc('create_spp_transaction_v1', {
          p_receipt_date: receiptDate,
          p_spp_period: monthDate(sppPeriod),
          p_payment_count: Number(paymentCount),
          p_cash_amount: number(cashAmount),
          p_transfer_amount: number(transferAmount),
          p_notes: notes,
        })
        if (error) throw error
        setMessage('Pemasukan SPP berhasil dicatat.')
      }
      resetForm()
      if (tab === 'history') await loadTransactions()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Transaksi gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  function beginEdit(item: Transaction) {
    setEditing(item)
    setReceiptDate(item.receipt_date)
    setSppPeriod(item.spp_period.slice(0, 7))
    setPaymentCount(String(item.payment_count))
    setCashAmount(String(item.cash_amount))
    setTransferAmount(String(item.transfer_amount))
    setNotes(item.notes ?? '')
    setEditReason('')
    setMessage('')
    setErrorMessage('')
    setTab('record')
  }

  async function handleCancel() {
    if (!cancelTarget || cancelReason.trim().length < 5) {
      setErrorMessage('Alasan pembatalan wajib diisi minimal 5 karakter.')
      return
    }
    setSaving(true)
    setErrorMessage('')
    try {
      const { error } = await supabase.rpc('cancel_spp_transaction_v1', {
        p_transaction_id: cancelTarget.id,
        p_reason: cancelReason.trim(),
      })
      if (error) throw error
      setCancelTarget(null)
      setCancelReason('')
      setMessage('Transaksi berhasil dibatalkan. Riwayat tetap tersimpan.')
      await loadTransactions()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Pembatalan transaksi gagal.')
    } finally {
      setSaving(false)
    }
  }

  async function runReportAction(action: 'check' | 'lock' | 'reopen') {
    setErrorMessage('')
    setMessage('')
    let reason = ''
    if (action === 'reopen') {
      reason = window.prompt('Tuliskan alasan membuka kembali laporan (minimal 5 karakter):')?.trim() ?? ''
      if (reason.length < 5) return
    }
    setSaving(true)
    try {
      const rpcName = action === 'check' ? 'check_spp_month_v1' : action === 'lock' ? 'lock_spp_month_v1' : 'reopen_spp_month_v1'
      const args = action === 'reopen'
        ? { p_report_month: monthDate(month), p_reason: reason }
        : { p_report_month: monthDate(month) }
      const { error } = await supabase.rpc(rpcName, args)
      if (error) throw error
      setMessage(action === 'check' ? 'Laporan berhasil ditandai sudah diperiksa.' : action === 'lock' ? 'Laporan berhasil dikunci.' : 'Laporan berhasil dibuka kembali.')
      await loadMonthly(month)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Aksi laporan gagal dilakukan.')
    } finally {
      setSaving(false)
    }
  }

  async function loadYearly() {
    setLoading(true)
    setErrorMessage('')
    try {
      const start = `${year}-01-01`
      const end = `${Number(year) + 1}-01-01`
      const [receiptResult, allocationResult] = await Promise.all([
        supabase.from('spp_transactions').select('id, receipt_date, payment_count, total_amount').eq('status', 'active').gte('receipt_date', start).lt('receipt_date', end),
        supabase.from('spp_transactions').select('id, spp_period, payment_count, total_amount').eq('status', 'active').gte('spp_period', start).lt('spp_period', end),
      ])
      if (receiptResult.error) throw receiptResult.error
      if (allocationResult.error) throw allocationResult.error
      setYearlyReceiptRows((receiptResult.data ?? []) as { id: string; receipt_date: string; payment_count: number; total_amount: number | string }[])
      setYearlyAllocationRows((allocationResult.data ?? []) as { id: string; spp_period: string; payment_count: number; total_amount: number | string }[])
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat laporan tahunan.')
    } finally {
      setLoading(false)
    }
  }

  const [yearlyReceiptRows, setYearlyReceiptRows] = useState<{ id: string; receipt_date: string; payment_count: number; total_amount: number | string }[]>([])
  const [yearlyAllocationRows, setYearlyAllocationRows] = useState<{ id: string; spp_period: string; payment_count: number; total_amount: number | string }[]>([])
  useEffect(() => {
    if (tab === 'yearly') void loadYearly()
    // loadYearly is intentionally triggered by selected year and tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, year])

  const yearlyData = useMemo(() => Array.from({ length: 12 }, (_, index) => {
    const key = `${year}-${String(index + 1).padStart(2, '0')}`
    const receipts = yearlyReceiptRows.filter((item) => item.receipt_date.slice(0, 7) === key)
    const allocations = yearlyAllocationRows.filter((item) => item.spp_period.slice(0, 7) === key)
    return {
      month: key,
      receiptTotal: receipts.reduce((sum, item) => sum + number(item.total_amount), 0),
      receiptCount: receipts.reduce((sum, item) => sum + number(item.payment_count), 0),
      transactionCount: receipts.length,
      allocationTotal: allocations.reduce((sum, item) => sum + number(item.total_amount), 0),
      allocationCount: allocations.reduce((sum, item) => sum + number(item.payment_count), 0),
    }
  }), [year, yearlyReceiptRows, yearlyAllocationRows])

  function exportCsv() {
    const rows = [
      ['Bulan', 'Penerimaan berdasarkan tanggal rekap', 'Jumlah santri membayar', 'Alokasi berdasarkan periode SPP', 'Jumlah santri pada periode SPP'],
      ...yearlyData.map((item) => [monthLabel(item.month), item.receiptTotal, item.receiptCount, item.allocationTotal, item.allocationCount]),
    ]
    const csv = '\uFEFF' + rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `Laporan-SPP-${year}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'record', label: 'Catat SPP' },
    { id: 'history', label: 'Riwayat' },
    { id: 'monthly', label: 'Bulanan' },
    { id: 'yearly', label: 'Tahunan' },
  ]

  return (
    <section className="finance-report-print" style={{ marginTop: 8, color: '#26352D', textAlign: 'left' }}>
      <div style={{ ...card, background: 'linear-gradient(135deg,#075D39,#087447)', color: '#fff', borderColor: '#C9A13B', marginBottom: 14 }}>
        <div style={{ color: '#F3DFA8', fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>KEUANGAN MADRASAH</div>
        <h2 style={{ color: '#fff', margin: '5px 0', fontSize: 22 }}>Pemasukan SPP</h2>
        <p style={{ color: '#E2F1E8', fontSize: 12, lineHeight: 1.5 }}>Pencatatan penerimaan, alokasi periode SPP, dan pengendalian laporan.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 6, marginBottom: 14 }}>
        {tabs.map((item) => (
          <button key={item.id} type="button" onClick={() => { setTab(item.id); setMessage(''); setErrorMessage('') }}
            style={{ padding: '10px 4px', borderRadius: 9, border: tab === item.id ? '1px solid #087447' : '1px solid #DCE6DF', background: tab === item.id ? '#EAF3ED' : '#fff', color: tab === item.id ? '#075D39' : '#64746A', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>
            {item.label}
          </button>
        ))}
      </div>

      {message && <div role="status" style={{ ...card, marginBottom: 12, background: '#EDF8F0', color: '#17643D', fontSize: 13 }}>{message}</div>}
      {errorMessage && <div role="alert" style={{ ...card, marginBottom: 12, background: '#FFF1EF', color: '#A33A32', fontSize: 13 }}>{errorMessage}</div>}
      {loading && <p style={{ padding: 12, color: '#64746A', fontSize: 13 }}>Memuat data keuangan...</p>}

      {tab === 'record' && (
        <form onSubmit={handleSave} style={{ ...card, display: 'grid', gap: 13 }}>
          <div>
            <h3 style={{ color: '#174B35', margin: '0 0 4px', fontSize: 17 }}>{editing ? 'Ubah Transaksi SPP' : 'Catat Pemasukan SPP'}</h3>
            <p style={{ color: '#718078', margin: 0, fontSize: 12 }}>Satu rekap mewakili penerimaan SPP dalam satu rentang tanggal. Tunai dan transfer dapat dicatat bersamaan.</p>
          </div>
          <label style={{ display: 'grid', gap: 6, color: '#43564A', fontSize: 12, fontWeight: 700 }}>Tanggal rekap aktual
            <input required type="date" max={dateNow()} value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} style={field} />
            <span style={{ color: '#087447', fontSize: 11, fontWeight: 700 }}>Periode rekap otomatis: {recapPeriodLabel(Number(receiptDate.slice(8, 10)) <= 12 ? 1 : Number(receiptDate.slice(8, 10)) <= 22 ? 2 : 3)}</span>
          </label>
          <label style={{ display: 'grid', gap: 6, color: '#43564A', fontSize: 12, fontWeight: 700 }}>Periode SPP yang dibayar
            <input required type="month" value={sppPeriod} onChange={(e) => setSppPeriod(e.target.value)} style={field} />
          </label>
          <label style={{ display: 'grid', gap: 6, color: '#43564A', fontSize: 12, fontWeight: 700 }}>Jumlah santri membayar
            <input required type="number" min="1" step="1" value={paymentCount} onChange={(e) => setPaymentCount(e.target.value)} style={field} />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ display: 'grid', gap: 6, color: '#43564A', fontSize: 12, fontWeight: 700 }}>Tunai (Rp)
              <input required type="number" min="0" step="1" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} style={field} />
            </label>
            <label style={{ display: 'grid', gap: 6, color: '#43564A', fontSize: 12, fontWeight: 700 }}>Transfer (Rp)
              <input required type="number" min="0" step="1" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} style={field} />
            </label>
          </div>
          <div style={{ ...card, background: '#F4F8F5', padding: 13 }}>
            <div style={{ color: '#718078', fontSize: 11, fontWeight: 700 }}>TOTAL PEMASUKAN (OTOMATIS)</div>
            <div style={{ color: '#075D39', fontSize: 23, fontWeight: 800, marginTop: 3 }}>{money(totalForm)}</div>
          </div>
          <label style={{ display: 'grid', gap: 6, color: '#43564A', fontSize: 12, fontWeight: 700 }}>Catatan (opsional)
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Contoh: Penerimaan SPP Oktober susulan" style={{ ...field, resize: 'vertical' }} />
          </label>
          {editing && <label style={{ display: 'grid', gap: 6, color: '#43564A', fontSize: 12, fontWeight: 700 }}>Alasan perubahan (wajib)
            <textarea required minLength={5} value={editReason} onChange={(e) => setEditReason(e.target.value)} rows={2} style={{ ...field, resize: 'vertical' }} placeholder="Jelaskan alasan perubahan transaksi" />
          </label>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="submit" disabled={saving} style={{ ...primaryButton, flex: 1, opacity: saving ? .6 : 1 }}>{saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Pemasukan'}</button>
            {editing && <button type="button" onClick={resetForm} style={secondaryButton}>Batal Ubah</button>}
          </div>
          <p style={{ color: '#718078', fontSize: 11, lineHeight: 1.5, margin: 0 }}>Nomor transaksi dan total dihitung oleh database. Jangan mencatat transaksi yang sama dua kali.</p>
        </form>
      )}

      {tab === 'history' && (
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ ...card, display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div><strong style={{ color: '#174B35', fontSize: 15 }}>Riwayat Transaksi</strong><p style={{ color: '#718078', fontSize: 11, marginTop: 3 }}>Maksimal 300 transaksi terbaru, termasuk yang dibatalkan.</p></div>
            <button type="button" onClick={() => { setLoading(true); loadTransactions().catch((e: unknown) => setErrorMessage(e instanceof Error ? e.message : 'Gagal memuat data.')).finally(() => setLoading(false)) }} style={secondaryButton}>Muat Ulang</button>
          </div>
          <div style={{ ...card, display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ color: '#718078', fontSize: 12 }}>Transaksi aktif: <b style={{ color: '#17643D' }}>{activeTransactions.length}</b></span><span style={{ color: '#718078', fontSize: 12 }}>Dibatalkan: <b style={{ color: '#A33A32' }}>{cancelledTransactions.length}</b></span></div>
          {transactions.map((item) => (
            <article key={item.id} style={{ ...card, opacity: item.status === 'cancelled' ? .72 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                <div><strong style={{ color: '#174B35', fontSize: 14 }}>SPP #{item.transaction_no}</strong><div style={{ color: '#718078', fontSize: 11, marginTop: 3 }}>Direkap {item.receipt_date} · {recapPeriodLabel(item.recap_period)} · SPP {item.spp_period.slice(0, 7)}</div></div>
                <span style={{ borderRadius: 20, padding: '4px 8px', fontSize: 10, fontWeight: 800, background: item.status === 'active' ? '#EAF3ED' : '#FDECEA', color: item.status === 'active' ? '#17643D' : '#A33A32' }}>{item.status === 'active' ? 'AKTIF' : 'DIBATALKAN'}</span>
              </div>
              <div style={{ color: '#075D39', fontSize: 19, fontWeight: 800, margin: '10px 0 6px' }}>{money(item.total_amount)}</div>
              <div style={{ color: '#64746A', fontSize: 11, lineHeight: 1.6 }}>Santri: {item.payment_count} · Tunai: {money(item.cash_amount)} · Transfer: {money(item.transfer_amount)}</div>
              {item.notes && <p style={{ color: '#64746A', fontSize: 11, marginTop: 6 }}>Catatan: {item.notes}</p>}
              {item.status === 'cancelled' && <p style={{ color: '#A33A32', fontSize: 11, marginTop: 6 }}>Alasan pembatalan: {item.cancellation_reason || 'Tidak tersedia'}</p>}
              {item.status === 'active' && <div style={{ display: 'flex', gap: 8, marginTop: 12 }}><button type="button" onClick={() => beginEdit(item)} style={secondaryButton}>Ubah</button><button type="button" onClick={() => { setCancelTarget(item); setCancelReason(''); setErrorMessage('') }} style={{ ...secondaryButton, color: '#A33A32', borderColor: '#E7C9C4' }}>Batalkan</button></div>}
            </article>
          ))}
          {!loading && transactions.length === 0 && <div style={card}><p style={{ color: '#718078', fontSize: 13 }}>Belum ada transaksi SPP.</p></div>}
        </div>
      )}

      {tab === 'monthly' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ ...card, display: 'grid', gap: 8 }}><label style={{ color: '#43564A', fontSize: 12, fontWeight: 700 }}>Pilih bulan laporan<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ ...field, marginTop: 6 }} /></label><div style={{ color: '#174B35', fontWeight: 800 }}>{monthLabel(month)}</div></div>
          <div style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><div><div style={{ color: '#718078', fontSize: 11 }}>STATUS LAPORAN</div><strong style={{ color: report?.status === 'locked' ? '#A33A32' : report?.status === 'checked' ? '#8A6410' : '#17643D', fontSize: 15 }}>{report?.status === 'locked' ? 'TERKUNCI' : report?.status === 'checked' ? 'SUDAH DIPERIKSA' : 'TERBUKA'}</strong></div><button type="button" style={secondaryButton} onClick={() => { setLoading(true); loadMonthly(month).catch((e: unknown) => setErrorMessage(e instanceof Error ? e.message : 'Gagal memuat laporan.')).finally(() => setLoading(false)) }}>Muat Ulang</button></div>
          <div style={card}><h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 10px' }}>A. Penerimaan berdasarkan tanggal rekap</h3><div style={{ color: '#075D39', fontSize: 22, fontWeight: 800 }}>{money(receiptTotal)}</div><p style={{ color: '#718078', fontSize: 11, marginTop: 4 }}>{receiptRows.length} transaksi · {receiptPayments} santri membayar</p><div style={{ marginTop: 12, display: 'grid', gap: 8 }}>{receiptRows.map((item) => <div key={item.id} style={{ borderTop: '1px solid #EDF1EE', paddingTop: 8, display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11 }}><span style={{ color: '#64746A' }}>{item.receipt_date} · {recapPeriodLabel(item.recap_period)} · SPP {item.spp_period.slice(0, 7)}</span><b style={{ color: '#174B35' }}>{money(item.total_amount)}</b></div>)}</div></div>
          <div style={card}><h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 10px' }}>B. Alokasi berdasarkan periode SPP</h3><div style={{ color: '#075D39', fontSize: 22, fontWeight: 800 }}>{money(allocationTotal)}</div><p style={{ color: '#718078', fontSize: 11, marginTop: 4 }}>{allocationRows.length} transaksi · {allocationPayments} santri membayar</p><div style={{ marginTop: 12, display: 'grid', gap: 8 }}>{allocationRows.map((item) => <div key={item.id} style={{ borderTop: '1px solid #EDF1EE', paddingTop: 8, display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11 }}><span style={{ color: '#64746A' }}>{item.receipt_date} · #{item.transaction_no}</span><b style={{ color: '#174B35' }}>{money(item.total_amount)}</b></div>)}</div></div>
          <div style={{ ...card, display: 'grid', gap: 8 }}><h3 style={{ color: '#174B35', fontSize: 15, margin: 0 }}>Pengendalian Laporan</h3><p style={{ color: '#718078', fontSize: 11, margin: 0 }}>Periksa setelah data cocok. Kunci setelah pemeriksaan selesai. Laporan terkunci hanya dapat dibuka kembali dengan alasan.</p><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{report?.status === 'open' && <button type="button" disabled={saving} onClick={() => void runReportAction('check')} style={primaryButton}>Tandai Diperiksa</button>}{report?.status === 'checked' && <button type="button" disabled={saving} onClick={() => void runReportAction('lock')} style={{ ...primaryButton, background: '#A33A32' }}>Kunci Laporan</button>}{report?.status === 'locked' && <button type="button" disabled={saving} onClick={() => void runReportAction('reopen')} style={secondaryButton}>Buka Kembali</button>}</div></div>
          <div style={card}><h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 10px' }}>Riwayat Aktivitas</h3>{audit.length === 0 ? <p style={{ color: '#718078', fontSize: 11 }}>Belum ada aktivitas yang tercatat untuk bulan ini.</p> : audit.map((item) => <div key={item.id} style={{ borderTop: '1px solid #EDF1EE', padding: '8px 0', fontSize: 11 }}><b style={{ color: '#174B35' }}>{item.action.replaceAll('_', ' ').toUpperCase()}</b><div style={{ color: '#718078', marginTop: 3 }}>{new Date(item.actor_at).toLocaleString('id-ID')} {item.reason ? `· ${item.reason}` : ''}</div></div>)}</div>
        </div>
      )}

      {tab === 'yearly' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ ...card, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><label style={{ color: '#43564A', fontSize: 12, fontWeight: 700 }}>Tahun laporan<select value={year} onChange={(e) => setYear(e.target.value)} style={{ ...field, width: 120, marginTop: 5 }}>{Array.from({ length: 8 }, (_, i) => String(new Date().getFullYear() - 5 + i)).map((item) => <option key={item} value={item}>{item}</option>)}</select></label><button type="button" onClick={exportCsv} style={secondaryButton}>Ekspor Excel (CSV)</button><button type="button" onClick={() => window.print()} style={secondaryButton}>Cetak / PDF</button></div>
          <div style={{ ...card, overflowX: 'auto' }}><h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 10px' }}>Rekap Penerimaan dan Alokasi SPP {year}</h3><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11, minWidth: 470 }}><thead><tr style={{ background: '#EAF3ED', color: '#174B35', textAlign: 'left' }}><th style={{ padding: 9 }}>Bulan</th><th style={{ padding: 9 }}>Penerimaan</th><th style={{ padding: 9 }}>Alokasi SPP</th></tr></thead><tbody>{yearlyData.map((item) => <tr key={item.month} style={{ borderBottom: '1px solid #EDF1EE' }}><td style={{ padding: 9 }}>{monthLabel(item.month)}</td><td style={{ padding: 9, whiteSpace: 'nowrap' }}>{money(item.receiptTotal)}<div style={{ color: '#718078' }}>{item.receiptCount} santri · {item.transactionCount} transaksi</div></td><td style={{ padding: 9, whiteSpace: 'nowrap' }}>{money(item.allocationTotal)}<div style={{ color: '#718078' }}>{item.allocationCount} santri</div></td></tr>)}</tbody></table></div>
          <div style={card}>
            <h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 12px' }}>Grafik Penerimaan SPP per Bulan</h3>
            <div role="img" aria-label={`Grafik penerimaan SPP tahun ${year}, berdasarkan bulan tanggal rekap`} style={{ display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,1fr))', gap: 8, alignItems: 'end', minHeight: 150 }}>
              {yearlyData.map((item) => {
                const maxValue = Math.max(1, ...yearlyData.map((row) => row.receiptTotal))
                const barHeight = item.receiptTotal > 0 ? Math.max(5, (item.receiptTotal / maxValue) * 100) : 2
                return <div key={item.month} title={`${monthLabel(item.month)}: ${money(item.receiptTotal)}`} style={{ display: 'grid', gridTemplateRows: '1fr auto', gap: 6, minWidth: 0, height: 145, alignItems: 'end', textAlign: 'center' }}>
                  <div style={{ height: 112, display: 'flex', alignItems: 'end', justifyContent: 'center', borderBottom: '1px solid #DCE6DF' }}>
                    <div style={{ width: '70%', height: `${barHeight}%`, minHeight: 2, borderRadius: '5px 5px 0 0', background: '#087447' }} />
                  </div>
                  <span style={{ color: '#64746A', fontSize: 10 }}>{monthLabel(item.month).split(' ')[0].slice(0, 3)}</span>
                </div>
              })}
            </div>
            <p style={{ color: '#718078', fontSize: 10, margin: '8px 0 0' }}>Tinggi batang menunjukkan jumlah uang yang diterima pada bulan tersebut.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div style={card}>
              <div style={{ color: '#718078', fontSize: 10 }}>TOTAL PENERIMAAN TAHUNAN</div>
              <strong style={{ color: '#075D39', fontSize: 16 }}>{money(yearlyData.reduce((sum, item) => sum + item.receiptTotal, 0))}</strong>
              <div style={{ color: '#718078', fontSize: 10, marginTop: 4 }}>{yearlyData.reduce((sum, item) => sum + item.transactionCount, 0)} transaksi · {yearlyData.reduce((sum, item) => sum + item.receiptCount, 0)} santri</div>
            </div>
            <div style={card}>
              <div style={{ color: '#718078', fontSize: 10 }}>TOTAL ALOKASI SPP</div>
              <strong style={{ color: '#075D39', fontSize: 16 }}>{money(yearlyData.reduce((sum, item) => sum + item.allocationTotal, 0))}</strong>
              <div style={{ color: '#718078', fontSize: 10, marginTop: 4 }}>{yearlyData.reduce((sum, item) => sum + item.allocationCount, 0)} santri</div>
            </div>
          </div>
          <div style={card}><div style={{ color: '#718078', fontSize: 10, fontWeight: 700 }}>BULAN PENERIMAAN TERTINGGI / TERENDAH</div><p style={{ color: '#174B35', fontSize: 12, marginTop: 7 }}>Tertinggi: <b>{[...yearlyData].filter((item) => item.receiptTotal > 0).sort((a, b) => b.receiptTotal - a.receiptTotal)[0] ? `${monthLabel([...yearlyData].filter((item) => item.receiptTotal > 0).sort((a, b) => b.receiptTotal - a.receiptTotal)[0].month)} (${money([...yearlyData].filter((item) => item.receiptTotal > 0).sort((a, b) => b.receiptTotal - a.receiptTotal)[0].receiptTotal)})` : 'Belum ada data'}</b></p><p style={{ color: '#174B35', fontSize: 12, marginTop: 5 }}>Terendah: <b>{[...yearlyData].filter((item) => item.receiptTotal > 0).sort((a, b) => a.receiptTotal - b.receiptTotal)[0] ? `${monthLabel([...yearlyData].filter((item) => item.receiptTotal > 0).sort((a, b) => a.receiptTotal - b.receiptTotal)[0].month)} (${money([...yearlyData].filter((item) => item.receiptTotal > 0).sort((a, b) => a.receiptTotal - b.receiptTotal)[0].receiptTotal)})` : 'Belum ada data'}</b></p></div>
          <p style={{ color: '#718078', fontSize: 11, lineHeight: 1.5 }}>Laporan tahunan memisahkan bulan uang diterima dan bulan SPP yang dibayarkan. Transaksi yang dibatalkan tidak dihitung.</p>
        </div>
      )}

      {cancelTarget && (
        <div role="dialog" aria-modal="true" aria-label="Pembatalan transaksi" style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(10,25,16,.48)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
          <div style={{ ...card, width: '100%', maxWidth: 420, display: 'grid', gap: 12 }}><h3 style={{ color: '#A33A32', margin: 0, fontSize: 17 }}>Batalkan Transaksi #{cancelTarget.transaction_no}</h3><p style={{ color: '#64746A', fontSize: 12, margin: 0 }}>Transaksi tidak akan dihapus. Riwayat tetap tersimpan dan nominalnya tidak dihitung dalam laporan aktif.</p><textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} rows={3} style={{ ...field, resize: 'vertical' }} placeholder="Alasan pembatalan (minimal 5 karakter)" /><div style={{ display: 'flex', gap: 8 }}><button type="button" disabled={saving} onClick={() => void handleCancel()} style={{ ...primaryButton, background: '#A33A32', flex: 1 }}>Konfirmasi Pembatalan</button><button type="button" onClick={() => setCancelTarget(null)} style={secondaryButton}>Kembali</button></div></div>
        </div>
      )}
      <style>{`@media print { body * { visibility: hidden !important; } .finance-report-print, .finance-report-print * { visibility: visible !important; } .finance-report-print { position: absolute; left: 0; top: 0; width: 100%; } .finance-report-print button { display: none !important; } }`}</style>
    </section>
  )
}
