import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Student = { id: string; student_number: string; full_name: string; status: string }
type Obligation = { id: string; hijri_year: number; hijri_month: number; period_start_date: string; tariff_amount: number | string; discount_amount: number | string; billed_amount: number | string }
type Allocation = { obligation_id: string; allocated_amount: number | string; cancelled_at: string | null }
type Payment = { id: string; payment_no: number; receipt_date: string; cash_amount: number | string; transfer_amount: number | string; total_amount: number | string; status: string; notes: string | null }

const monthNames = ['Muharam','Safar','Rabiul Awal','Rabiul Akhir','Jumadil Awal','Jumadil Akhir','Rajab','Syaban','Ramadan','Syawal','Zulkaidah','Zulhijah']
const money = (v: number | string | null | undefined) => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(v || 0))
const field: React.CSSProperties = { width:'100%', boxSizing:'border-box', padding:11, border:'1px solid #d5e1d8', borderRadius:9, fontSize:14, background:'#fff' }
const card: React.CSSProperties = { background:'#fff', border:'1px solid #e3ebe5', borderRadius:13, padding:14, boxShadow:'0 3px 12px rgba(20,65,43,.04)' }
const primary: React.CSSProperties = { border:0, borderRadius:9, padding:'11px 15px', background:'#087447', color:'#fff', fontWeight:700, cursor:'pointer' }

export default function SPPManagement() {
  const [students,setStudents] = useState<Student[]>([])
  const [studentId,setStudentId] = useState('')
  const [obligations,setObligations] = useState<Obligation[]>([])
  const [allocations,setAllocations] = useState<Allocation[]>([])
  const [payments,setPayments] = useState<Payment[]>([])
  const [cash,setCash] = useState('')
  const [transfer,setTransfer] = useState('')
  const [receiptDate,setReceiptDate] = useState(new Date().toISOString().slice(0,10))
  const [notes,setNotes] = useState('')
  const [search,setSearch] = useState('')
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const [message,setMessage] = useState('')

  const loadStudents = useCallback(async () => {
    setLoading(true); setError('')
    const {data,error:e} = await supabase.from('students').select('id,student_number,full_name,status').eq('status','active').order('full_name')
    if(e) setError('Gagal memuat data santri: '+e.message)
    else { const rows=(data??[]) as Student[]; setStudents(rows); if(!studentId && rows[0]) setStudentId(rows[0].id) }
    setLoading(false)
  },[studentId])

  const loadStudentFinance = useCallback(async () => {
    if(!studentId) { setObligations([]); setAllocations([]); setPayments([]); return }
    setError('')
    const [o,a,p] = await Promise.all([
      supabase.from('student_spp_obligations').select('id,hijri_year,hijri_month,period_start_date,tariff_amount,discount_amount,billed_amount').eq('student_id',studentId).order('period_start_date'),
      supabase.from('student_spp_payment_allocations').select('obligation_id,allocated_amount,cancelled_at'),
      supabase.from('student_spp_payments').select('id,payment_no,receipt_date,cash_amount,transfer_amount,total_amount,status,notes').eq('student_id',studentId).order('receipt_date',{ascending:false})
    ])
    const e=o.error||a.error||p.error
    if(e) { setError('Gagal memuat rincian SPP: '+e.message); return }
    setObligations((o.data??[]) as Obligation[]); setAllocations((a.data??[]) as Allocation[]); setPayments((p.data??[]) as Payment[])
  },[studentId])

  useEffect(()=>{ void loadStudents() },[loadStudents])
  useEffect(()=>{ void loadStudentFinance() },[loadStudentFinance])

  const paidByObligation = useMemo(()=>{
    const map=new Map<string,number>()
    allocations.filter(x=>!x.cancelled_at).forEach(x=>map.set(x.obligation_id,(map.get(x.obligation_id)||0)+Number(x.allocated_amount||0)))
    return map
  },[allocations])
  const dueRows = useMemo(()=>obligations.map(o=>({...o,paid:paidByObligation.get(o.id)||0,outstanding:Math.max(0,Number(o.billed_amount)- (paidByObligation.get(o.id)||0))})),[obligations,paidByObligation])
  const outstandingTotal=dueRows.reduce((s,x)=>s+x.outstanding,0)
  const filteredStudents=students.filter(s=>`${s.full_name} ${s.student_number}`.toLocaleLowerCase('id-ID').includes(search.toLocaleLowerCase('id-ID')))
  const selected=students.find(s=>s.id===studentId)

  async function recordPayment(e:React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(''); setMessage('')
    const cashValue=Number(cash||0), transferValue=Number(transfer||0), total=cashValue+transferValue
    if(!studentId || total<=0 || cashValue<0 || transferValue<0) { setError('Pilih santri dan isi nominal pembayaran yang benar.'); setSaving(false); return }
    const {data:paymentId,error:createError}=await supabase.rpc('create_student_spp_payment_v1',{
      p_student_id:studentId,p_receipt_date:receiptDate,p_cash_amount:cashValue,p_transfer_amount:transferValue,p_notes:notes.trim()||null
    })
    if(createError || !paymentId) { setError('Pembayaran gagal dicatat: '+(createError?.message||'ID pembayaran tidak diterima.')); setSaving(false); return }
    let remaining=total
    const plan:{obligation_id:string;allocated_amount:number}[]=[]
    for(const row of dueRows) {
      if(remaining<=0) break
      if(row.outstanding<=0) continue
      const amount=Math.min(remaining,row.outstanding)
      plan.push({obligation_id:row.id,allocated_amount:amount}); remaining-=amount
    }
    if(plan.length) {
      const {error:allocationError}=await supabase.rpc('allocate_student_spp_credit_v1',{p_payment_id:paymentId,p_allocations:plan})
      if(allocationError) {
        setMessage('Pembayaran sudah tercatat, tetapi alokasi otomatis belum berhasil. Dana tersimpan sebagai saldo belum dialokasikan. Catat ID pembayaran: '+paymentId+'. Muat ulang sebelum mencoba alokasi ulang.')
        setError('Alokasi belum selesai: '+allocationError.message)
      } else setMessage(`Pembayaran ${money(total)} berhasil dicatat. ${remaining>0?`Sisa ${money(remaining)} tersimpan sebagai saldo kredit santri.`:'Tagihan tertua berhasil dialokasikan.'}`)
    } else setMessage(`Pembayaran ${money(total)} berhasil dicatat sebagai saldo kredit santri.`)
    setCash('');setTransfer('');setNotes('');await loadStudentFinance();setSaving(false)
  }

  return <section style={{marginTop:18,display:'grid',gap:13,fontFamily:'Arial,sans-serif'}}>
    <header style={{background:'linear-gradient(135deg,#075D39,#0B8050)',color:'#fff',padding:18,borderRadius:15}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:1,color:'#F3DFA8'}}>KEUANGAN MADRASAH</div>
      <h2 style={{fontSize:21,margin:'5px 0'}}>Pengelolaan SPP Santri</h2>
      <p style={{fontSize:12,lineHeight:1.5,margin:0,color:'#e4f1e8'}}>Tagihan per santri, pencatatan pembayaran, alokasi periode, dan saldo kredit.</p>
    </header>
    {error&&<div role="alert" style={{...card,color:'#a33a32',background:'#fff7f6',fontSize:12}}>{error}</div>}
    {message&&<div role="status" style={{...card,color:'#175b39',background:'#f0f8f2',fontSize:12}}>{message}</div>}
    <div style={card}>
      <label style={{display:'block',fontSize:12,fontWeight:700,color:'#43564a'}}>Cari santri<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nama atau nomor induk" style={{...field,marginTop:6}} /></label>
      <label style={{display:'block',fontSize:12,fontWeight:700,color:'#43564a',marginTop:11}}>Pilih santri<select value={studentId} onChange={e=>setStudentId(e.target.value)} style={{...field,marginTop:6}}><option value="">Pilih santri</option>{filteredStudents.map(s=><option key={s.id} value={s.id}>{s.full_name} · {s.student_number}</option>)}</select></label>
      {loading&&<p style={{fontSize:12,color:'#718078'}}>Memuat data santri...</p>}
    </div>
    {selected&&<>
      <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:9}}>
        <div style={card}><div style={{fontSize:10,color:'#718078',fontWeight:700}}>TOTAL TAGIHAN</div><strong style={{display:'block',fontSize:17,color:'#174B35',marginTop:5}}>{money(dueRows.reduce((s,x)=>s+Number(x.billed_amount),0))}</strong></div>
        <div style={card}><div style={{fontSize:10,color:'#718078',fontWeight:700}}>SISA TAGIHAN</div><strong style={{display:'block',fontSize:17,color:outstandingTotal?'#A33A32':'#087447',marginTop:5}}>{money(outstandingTotal)}</strong></div>
      </div>
      <div style={card}>
        <h3 style={{margin:'0 0 10px',fontSize:15,color:'#174B35'}}>Rincian Tagihan Hijriah</h3>
        {dueRows.length===0?<p style={{fontSize:12,color:'#718078'}}>Belum ada tagihan untuk santri ini.</p>:dueRows.map(o=><div key={o.id} style={{display:'flex',justifyContent:'space-between',gap:8,padding:'9px 0',borderTop:'1px solid #edf1ee',fontSize:12}}><div><b style={{color:'#174B35'}}>{monthNames[o.hijri_month-1]} {o.hijri_year} H</b><div style={{color:'#718078',fontSize:10}}>Tagihan {money(o.billed_amount)} · Terbayar {money(o.paid)}</div></div><b style={{color:o.outstanding?'#A33A32':'#087447',whiteSpace:'nowrap'}}>{o.outstanding?`Sisa ${money(o.outstanding)}`:'Lunas'}</b></div>)}
      </div>
      <form onSubmit={recordPayment} style={{...card,display:'grid',gap:10}}>
        <h3 style={{margin:0,fontSize:15,color:'#174B35'}}>Catat Pembayaran SPP</h3>
        <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Tanggal kuitansi<input type="date" required max={new Date().toISOString().slice(0,10)} value={receiptDate} onChange={e=>setReceiptDate(e.target.value)} style={{...field,display:'block',marginTop:5}} /></label>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:9}}>
          <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Tunai (Rp)<input type="number" min="0" step="1000" value={cash} onChange={e=>setCash(e.target.value)} style={{...field,marginTop:5}} placeholder="0" /></label>
          <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Transfer (Rp)<input type="number" min="0" step="1000" value={transfer} onChange={e=>setTransfer(e.target.value)} style={{...field,marginTop:5}} placeholder="0" /></label>
        </div>
        <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Catatan (opsional)<textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)} style={{...field,marginTop:5,resize:'vertical'}} /></label>
        <p style={{margin:0,fontSize:11,color:'#718078',lineHeight:1.5}}>Pembayaran otomatis dialokasikan ke tunggakan tertua. Kelebihan pembayaran tetap menjadi saldo kredit santri dan tidak hilang.</p>
        <button type="submit" disabled={saving||!studentId} style={{...primary,opacity: saving ? 0.65 : 1}}>{saving?'Menyimpan pembayaran...':'Simpan Pembayaran'}</button>
      </form>
      <div style={card}>
        <h3 style={{margin:'0 0 10px',fontSize:15,color:'#174B35'}}>Riwayat Pembayaran SPP</h3>
        {payments.length===0?<p style={{fontSize:12,color:'#718078'}}>Belum ada pembayaran individual.</p>:payments.map(p=><div key={p.id} style={{padding:'9px 0',borderTop:'1px solid #edf1ee',fontSize:12,display:'flex',justifyContent:'space-between',gap:8}}><div><b style={{color:'#174B35'}}>Kuitansi #{p.payment_no}</b><div style={{fontSize:10,color:'#718078'}}>{p.receipt_date} · {p.status==='active'?'Aktif':'Dibatalkan'}</div></div><b style={{color:'#087447',whiteSpace:'nowrap'}}>{money(p.total_amount)}</b></div>)}
      </div>
    </>}
  </section>
}
