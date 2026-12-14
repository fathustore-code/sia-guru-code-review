import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Student = { id: string; student_number: string; full_name: string; status: string }
type Program = { id: string; program_name: string; display_order: number; is_active: boolean }
type StudentClass = { id: string; program_id: string; class_name: string; level_order: number; is_active: boolean }
type Enrollment = { student_id: string; program_id: string; class_id: string; effective_from: string; effective_until: string | null; status: string }
type StudentDisplay = Student & { programId: string; programName: string; classId: string; className: string }
type AcademicYear = { id: string; name: string; start_date: string; end_date: string; hijri_start_year: number; hijri_end_year: number; status: string }
type Obligation = { id: string; spp_academic_year_id: string; hijri_year: number; hijri_month: number; period_start_date: string; tariff_amount: number | string; discount_amount: number | string; billed_amount: number | string; paid: number; outstanding: number }
type Allocation = { obligation_id: string; allocated_amount: number | string; cancelled_at: string | null }
type Payment = { id: string; payment_no: number; receipt_date: string; cash_amount: number | string; transfer_amount: number | string; total_amount: number | string; status: string; notes: string | null }
type Adjustment = { id: string; adjustment_type: string; adjustment_value: number | string; effective_from: string; effective_until: string | null; reason: string | null; notes: string | null }

const monthNames = ['Muharam','Safar','Rabiul Awal','Rabiul Akhir','Jumadil Awal','Jumadil Akhir','Rajab','Syaban','Ramadan','Syawal','Zulkaidah','Zulhijah']
const money = (v: number | string | null | undefined) => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(v || 0))
const field: React.CSSProperties = { width:'100%', boxSizing:'border-box', padding:11, border:'1px solid #d5e1d8', borderRadius:9, fontSize:14, background:'#fff' }
const card: React.CSSProperties = { background:'#fff', border:'1px solid #e3ebe5', borderRadius:13, padding:14, boxShadow:'0 3px 12px rgba(20,65,43,.04)' }
const primary: React.CSSProperties = { border:0, borderRadius:9, padding:'11px 15px', background:'#087447', color:'#fff', fontWeight:700, cursor:'pointer' }

export default function SPPManagement() {
  const [students,setStudents] = useState<StudentDisplay[]>([])
  const [academicYears,setAcademicYears] = useState<AcademicYear[]>([])
  const [selectedYearId,setSelectedYearId] = useState('')
  const [yearActionBusy,setYearActionBusy] = useState(false)
  const [studentId,setStudentId] = useState('')
  const [obligations,setObligations] = useState<Obligation[]>([])
  const [allocations,setAllocations] = useState<Allocation[]>([])
  const [payments,setPayments] = useState<Payment[]>([])
  const [adjustments,setAdjustments] = useState<Adjustment[]>([])
  const [cash,setCash] = useState('')
  const [transfer,setTransfer] = useState('')
  const [receiptDate,setReceiptDate] = useState(new Date().toISOString().slice(0,10))
  const [notes,setNotes] = useState('')
  const [search,setSearch] = useState('')
  const [selectedProgramId,setSelectedProgramId] = useState('')
  const [selectedClassId,setSelectedClassId] = useState('')
  const [,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const [message,setMessage] = useState('')

  const [showScholarship,setShowScholarship] = useState(false)
  const [scholarshipType,setScholarshipType] = useState<'full_exemption'|'percentage_discount'|'fixed_discount'>('percentage_discount')
  const [scholarshipValue,setScholarshipValue] = useState('100')
  const [scholarshipFrom,setScholarshipFrom] = useState(new Date().toISOString().slice(0,10))
  const [scholarshipUntil,setScholarshipUntil] = useState('')
  const [scholarshipReason,setScholarshipReason] = useState('')
  const [scholarshipNotes,setScholarshipNotes] = useState('')
  const [scholarshipTarget,setScholarshipTarget] = useState<'future'|'arrears'|'both'>('future')
  const [selectedArrears,setSelectedArrears] = useState<string[]>([])
  const [scholarshipBusy,setScholarshipBusy] = useState(false)
  const [cancelingAdjustmentId,setCancelingAdjustmentId] = useState('')
  const [cancellationDate,setCancellationDate] = useState(new Date().toISOString().slice(0,10))
  const [cancellationReason,setCancellationReason] = useState('')

  // State khusus untuk koreksi satu kuitansi.
  const [editingPayment,setEditingPayment] = useState<Payment|null>(null)
  const [editCash,setEditCash] = useState('')
  const [editTransfer,setEditTransfer] = useState('')
  const [editReason,setEditReason] = useState('')
  const [editBusy,setEditBusy] = useState(false)

  const loadAcademicYears = useCallback(async () => {
    const {data,error:e} = await supabase.from('spp_academic_years').select('id,name,start_date,end_date,hijri_start_year,hijri_end_year,status').order('start_date',{ascending:true})
    if(e) { setError('Gagal memuat tahun SPP: '+e.message); return }
    const rows=(data??[]) as AcademicYear[]
    setAcademicYears(rows)
    if(!selectedYearId && rows.length) {
      const today=new Date().toISOString().slice(0,10)
      const current=rows.find(y=>y.start_date<=today && y.end_date>=today)
      setSelectedYearId((current||rows[0]).id)
    }
  },[selectedYearId])

  const loadStudents = useCallback(async () => {
    setLoading(true); setError('')
    const [studentResult,programResult,classResult,enrollmentResult] = await Promise.all([
      supabase.from('students').select('id,student_number,full_name,status').eq('status','active').order('full_name'),
      supabase.from('education_programs').select('id,program_name,display_order,is_active').order('display_order'),
      supabase.from('student_classes').select('id,program_id,class_name,level_order,is_active').order('level_order'),
      supabase.from('student_class_enrollments').select('student_id,program_id,class_id,effective_from,effective_until,status').order('effective_from',{ascending:false})
    ])
    const e=studentResult.error||programResult.error||classResult.error||enrollmentResult.error
    if(e) { setError('Gagal memuat data santri/program/kelas: '+e.message); setLoading(false); return }
    const programs=(programResult.data??[]) as Program[]
    const classes=(classResult.data??[]) as StudentClass[]
    const enrollments=(enrollmentResult.data??[]) as Enrollment[]
    const rows=((studentResult.data??[]) as Student[]).map(student=>{
      const enrollment=enrollments.find(x=>x.student_id===student.id && x.status==='active')
      const program=programs.find(x=>x.id===enrollment?.program_id)
      const cls=classes.find(x=>x.id===enrollment?.class_id)
      return {...student,programId:program?.id||'',programName:program?.program_name||'Program belum ditetapkan',classId:cls?.id||'',className:cls?.class_name||'Kelas belum ditetapkan'}
    })
    setStudents(rows); setLoading(false)
  },[])

  const loadStudentFinance = useCallback(async () => {
    if(!studentId) { setObligations([]); setAllocations([]); setPayments([]); setAdjustments([]); return }
    setError('')
    const [o,a,p,j] = await Promise.all([
      supabase.from('student_spp_obligations').select('id,spp_academic_year_id,hijri_year,hijri_month,period_start_date,tariff_amount,discount_amount,billed_amount').eq('student_id',studentId).order('period_start_date'),
      supabase.from('student_spp_payment_allocations').select('obligation_id,allocated_amount,cancelled_at'),
      supabase.from('student_spp_payments').select('id,payment_no,receipt_date,cash_amount,transfer_amount,total_amount,status,notes').eq('student_id',studentId).order('receipt_date',{ascending:false}),
      supabase.from('student_spp_adjustments').select('id,adjustment_type,adjustment_value,effective_from,effective_until,reason,notes').eq('student_id',studentId).order('effective_from',{ascending:false})
    ])
    const e=o.error||a.error||p.error||j.error
    if(e) { setError('Gagal memuat rincian SPP: '+e.message); return }
    setObligations((o.data??[]) as Obligation[]); setAllocations((a.data??[]) as Allocation[]); setPayments((p.data??[]) as Payment[]); setAdjustments((j.data??[]) as Adjustment[])
  },[studentId])

  useEffect(()=>{ void loadStudents() },[loadStudents])
  useEffect(()=>{ void loadAcademicYears() },[loadAcademicYears])
  useEffect(()=>{ void loadStudentFinance() },[loadStudentFinance])

  const paidByObligation = useMemo(()=>{
    const map=new Map<string,number>()
    allocations.filter(x=>!x.cancelled_at).forEach(x=>map.set(x.obligation_id,(map.get(x.obligation_id)||0)+Number(x.allocated_amount||0)))
    return map
  },[allocations])
  const dueRowsAll = useMemo(()=>obligations.map(o=>({...o,paid:paidByObligation.get(o.id)||0,outstanding:Math.max(0,Number(o.billed_amount)-(paidByObligation.get(o.id)||0))})).sort((a,b)=>a.period_start_date.localeCompare(b.period_start_date)),[obligations,paidByObligation])
  const dueRows = dueRowsAll.filter(o=>o.spp_academic_year_id===selectedYearId)
  const outstandingTotal=dueRows.reduce((s,x)=>s+x.outstanding,0)
  const eligibleArrears=dueRowsAll.filter(o=>o.outstanding>0 && Number(o.discount_amount||0)===0)
  const filteredStudents=students.filter(s=>`${s.full_name} ${s.student_number} ${s.programName} ${s.className}`.toLocaleLowerCase('id-ID').includes(search.toLocaleLowerCase('id-ID').trim()))
  const programOptions = useMemo(()=>Array.from(new Map<string,{id:string;name:string}>(students.filter(s=>s.programId).map(s=>[s.programId,{id:s.programId,name:s.programName}])).values()).sort((a,b)=>a.name.localeCompare(b.name,'id')),[students])
  const classOptions = useMemo(()=>Array.from(new Map<string,{id:string;name:string}>(students.filter(s=>s.programId===selectedProgramId && s.classId).map(s=>[s.classId,{id:s.classId,name:s.className}])).values()).sort((a,b)=>a.name.localeCompare(b.name,'id')),[students,selectedProgramId])
  const visibleStudents = useMemo(()=>search.trim()?filteredStudents:students.filter(s=>s.programId===selectedProgramId && s.classId===selectedClassId),[search,filteredStudents,students,selectedProgramId,selectedClassId])
  const selected=students.find(s=>s.id===studentId)

  useEffect(()=>{
    if(!selectedProgramId && programOptions.length) {
      const firstProgram=programOptions[0]
      setSelectedProgramId(firstProgram.id)
      const firstClass=students.find(s=>s.programId===firstProgram.id && s.classId)
      setSelectedClassId(firstClass?.classId || '')
    }
  },[programOptions,students,selectedProgramId])
  useEffect(()=>{
    if(selectedProgramId && !classOptions.some(c=>c.id===selectedClassId)) setSelectedClassId(classOptions[0]?.id || '')
  },[selectedProgramId,classOptions,selectedClassId])

  async function recordPayment(e:React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(''); setMessage('')
    const cashValue=Number(cash||0), transferValue=Number(transfer||0), total=cashValue+transferValue
    if(!studentId || total<=0 || cashValue<0 || transferValue<0) { setError('Pilih santri dan isi nominal pembayaran yang benar.'); setSaving(false); return }
    const {data:paymentId,error:createError}=await supabase.rpc('create_student_spp_payment_v1',{p_student_id:studentId,p_receipt_date:receiptDate,p_cash_amount:cashValue,p_transfer_amount:transferValue,p_notes:notes.trim()||null})
    if(createError || !paymentId) { setError('Pembayaran gagal dicatat: '+(createError?.message||'ID pembayaran tidak diterima.')); setSaving(false); return }
    let remaining=total
    const plan:{obligation_id:string;amount:number}[]=[]
    for(const row of dueRowsAll) {
      if(remaining<=0) break
      if(row.outstanding<=0) continue
      const amount=Math.min(remaining,row.outstanding)
      plan.push({obligation_id:row.id,amount}); remaining-=amount
    }
    if(plan.length) {
      const {error:allocationError}=await supabase.rpc('allocate_student_spp_credit_v1',{p_payment_id:paymentId,p_allocations:plan})
      if(allocationError) { setMessage('Pembayaran sudah tercatat, tetapi alokasi otomatis belum berhasil. Dana tersimpan sebagai saldo belum dialokasikan. Catat ID pembayaran: '+paymentId+'. Muat ulang sebelum mencoba alokasi ulang.'); setError('Alokasi belum selesai: '+allocationError.message) }
      else setMessage(`Pembayaran ${money(total)} berhasil dicatat. ${remaining>0?`Sisa ${money(remaining)} tersimpan sebagai saldo kredit santri.`:'Tagihan tertua berhasil dialokasikan.'}`)
    } else setMessage(`Pembayaran ${money(total)} berhasil dicatat sebagai saldo kredit santri.`)
    setCash('');setTransfer('');setNotes('');await loadStudentFinance();setSaving(false)
  }

  async function createCoverage() {
    if(!selectedYearId) return
    const year=academicYears.find(y=>y.id===selectedYearId); if(!year) return
    if(!window.confirm(`Buat cakupan SPP 12 bulan untuk seluruh santri aktif pada tahun ${year.name}? Data tahun lain tidak diubah.`)) return
    setYearActionBusy(true);setError('');setMessage('')
    const {data,error:e}=await supabase.rpc('create_student_spp_coverage_bulk_v1',{p_spp_academic_year_id:selectedYearId})
    if(e) setError('Gagal membuat cakupan SPP: '+e.message)
    else setMessage(`Cakupan SPP berhasil diproses. ${Number(data||0)} cakupan baru dibuat; cakupan yang sudah ada tidak diubah.`)
    setYearActionBusy(false)
  }

  async function generateObligations() {
    if(!selectedYearId) return
    const year=academicYears.find(y=>y.id===selectedYearId); if(!year) return
    if(!window.confirm(`Bentuk tagihan SPP 12 bulan untuk cakupan aktif tahun ${year.name}? Tagihan yang sudah ada tidak dibuat ulang.`)) return
    setYearActionBusy(true);setError('');setMessage('')
    const {data,error:e}=await supabase.rpc('generate_student_spp_obligations_v1',{p_spp_academic_year_id:selectedYearId})
    if(e) setError('Gagal membentuk tagihan SPP: '+e.message)
    else { setMessage(`${Number(data||0)} tagihan baru berhasil dibentuk untuk tahun ${year.name}. Tagihan yang sudah ada tetap dipertahankan.`); await loadStudentFinance() }
    setYearActionBusy(false)
  }

  async function saveScholarship(e:React.FormEvent) {
    e.preventDefault()
    if(!studentId) return
    const value=scholarshipType==='full_exemption'?0:Number(scholarshipValue)
    if(scholarshipType!=='full_exemption' && (!Number.isFinite(value)||value<=0)) { setError('Isi nilai beasiswa lebih dari nol.'); return }
    if(scholarshipType==='percentage_discount' && value>100) { setError('Persentase beasiswa maksimal 100%.'); return }
    if(scholarshipUntil && scholarshipUntil<scholarshipFrom) { setError('Tanggal akhir tidak boleh sebelum tanggal mulai.'); return }
    if((scholarshipTarget==='arrears'||scholarshipTarget==='both') && selectedArrears.length===0) { setError('Pilih minimal satu tunggakan yang akan diberi beasiswa.'); return }
    if(!window.confirm('Simpan beasiswa untuk santri ini? Tunggakan yang dipilih akan diperbarui; pembayaran dan alokasinya tidak diubah.')) return
    setScholarshipBusy(true);setError('');setMessage('')
    const {data:created,error:createError}=await supabase.from('student_spp_adjustments').insert({
      student_id:studentId,adjustment_type:scholarshipType,adjustment_value:value,
      effective_from:scholarshipFrom,effective_until:scholarshipUntil||null,
      reason:scholarshipReason.trim()||'Beasiswa santri',notes:scholarshipNotes.trim()||null
    }).select('id').single()
    if(createError||!created?.id) { setError('Gagal menyimpan beasiswa: '+(createError?.message||'ID tidak diterima.'));setScholarshipBusy(false);return }
    if(scholarshipTarget==='arrears'||scholarshipTarget==='both') {
      const {data:applied,error:applyError}=await supabase.rpc('apply_student_spp_adjustment_to_arrears_v1',{p_adjustment_id:created.id,p_obligation_ids:selectedArrears})
      if(applyError) {
        setError('Data beasiswa sudah tersimpan, tetapi penerapan ke tunggakan gagal: '+applyError.message+' Beasiswa tetap tersedia untuk tagihan baru sesuai tanggal berlakunya.')
        setMessage('Beasiswa tersimpan sebagian: belum diterapkan ke tunggakan terpilih.')
      } else setMessage(`Beasiswa tersimpan dan diterapkan pada ${Number(applied||0)} tagihan terpilih. Pembayaran dan alokasi lama tidak diubah.`)
    } else setMessage('Beasiswa tersimpan. Beasiswa akan digunakan saat tagihan baru dibentuk sesuai tanggal efektif.')
    setShowScholarship(false);setSelectedArrears([]);setScholarshipReason('');setScholarshipNotes('')
    await loadStudentFinance();setScholarshipBusy(false)
  }


  async function revokeScholarship(formEvent:React.FormEvent, adjustment:Adjustment) {
    formEvent.preventDefault()
    if(!cancellationDate || cancellationDate<adjustment.effective_from) {
      setError('Tanggal pencabutan tidak boleh sebelum tanggal mulai beasiswa.')
      return
    }
    if(adjustment.effective_until && cancellationDate>adjustment.effective_until) {
      setError('Tanggal pencabutan tidak boleh melewati tanggal akhir beasiswa yang sudah ditetapkan.')
      return
    }
    if(!cancellationReason.trim()) {
      setError('Alasan pencabutan wajib diisi.')
      return
    }
    if(!window.confirm(`Cabut beasiswa ini mulai ${cancellationDate}? Tagihan yang pernah menerima beasiswa dan masih memiliki sisa akan dikembalikan ke tarif normal. Tagihan lunas, pembayaran, dan alokasi pembayaran tetap dipertahankan.`)) return
    setScholarshipBusy(true);setError('');setMessage('')
    const {data:restoredCount,error:revokeError}=await supabase.rpc('revoke_student_spp_adjustment_v1',{
      p_adjustment_id:adjustment.id,
      p_effective_until:cancellationDate,
      p_reason:cancellationReason.trim()
    })
    if(revokeError) {
      setError('Pencabutan beasiswa gagal diproses: '+revokeError.message+' Tidak ada perubahan parsial karena proses database dijalankan dalam satu transaksi.')
    } else {
      setMessage(`Beasiswa berhasil dicabut. ${Number(restoredCount||0)} tagihan yang masih memiliki sisa dikembalikan ke tarif normal. Tagihan lunas, pembayaran, alokasi, dan riwayat transaksi tetap dipertahankan.`)
      setCancelingAdjustmentId('')
      setCancellationReason('')
      await loadStudentFinance()
    }
    setScholarshipBusy(false)
  }

  async function savePaymentCorrection(e:React.FormEvent) {
    e.preventDefault()
    if(!editingPayment || editBusy) return
    const cashValue=Number(editCash)
    const transferValue=Number(editTransfer)
    const newTotal=cashValue+transferValue
    if(!Number.isFinite(cashValue)||!Number.isFinite(transferValue)||cashValue<0||transferValue<0||newTotal<=0) {
      setError('Nominal tunai dan transfer tidak valid.')
      return
    }
    if(editReason.trim().length<5) {
      setError('Alasan koreksi wajib diisi minimal 5 karakter.')
      return
    }
    const oldTotal=Number(editingPayment.total_amount)
    if(!window.confirm(
      `Koreksi Kuitansi #${editingPayment.payment_no}?\n\n`+
      `Nominal lama: ${money(oldTotal)}\n`+
      `Nominal baru: ${money(newTotal)}\n\n`+
      `Alokasi kuitansi ini akan dihitung ulang. Kuitansi lain tidak diubah.`
    )) return

    setEditBusy(true);setError('');setMessage('')
    try {
      const {error:e}=await supabase.rpc('edit_student_spp_payment_v1',{
        p_payment_id:editingPayment.id,
        p_cash_amount:cashValue,
        p_transfer_amount:transferValue,
        p_reason:editReason.trim()
      })
      if(e) {
        setError('Koreksi kuitansi gagal: '+e.message)
      } else {
        setMessage(`Kuitansi #${editingPayment.payment_no} berhasil dikoreksi dari ${money(oldTotal)} menjadi ${money(newTotal)}. Tagihan dan saldo kredit telah diperbarui.`)
        setEditingPayment(null);setEditCash('');setEditTransfer('');setEditReason('')
        await loadStudentFinance()
      }
    } catch(err) {
      setError('Terjadi kesalahan saat mengoreksi kuitansi: '+(err instanceof Error?err.message:String(err)))
    } finally {
      setEditBusy(false)
    }
  }

  const selectedYear=academicYears.find(y=>y.id===selectedYearId)

  return <section style={{marginTop:18,display:'grid',gap:13,fontFamily:'Arial,sans-serif'}}>
    <header style={{background:'linear-gradient(135deg,#075D39,#0B8050)',color:'#fff',padding:18,borderRadius:15}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:1,color:'#F3DFA8'}}>KEUANGAN MADRASAH</div>
      <h2 style={{fontSize:21,margin:'5px 0'}}>Pengelolaan SPP Santri</h2>
      <p style={{fontSize:12,lineHeight:1.5,margin:0,color:'#e4f1e8'}}>Tagihan per santri, pencatatan pembayaran, alokasi periode, saldo kredit, dan beasiswa.</p>
    </header>
    <div style={card}>
      <label style={{display:'block',fontSize:12,fontWeight:700,color:'#43564a'}}>Tahun SPP<select value={selectedYearId} onChange={e=>setSelectedYearId(e.target.value)} style={{...field,marginTop:6}}><option value="">Pilih tahun SPP</option>{academicYears.map(y=><option key={y.id} value={y.id}>{y.name} ({y.start_date} s.d. {y.end_date})</option>)}</select></label>
      {selectedYear&&<div style={{fontSize:11,color:'#718078',marginTop:7}}>Status: {selectedYear.status} · Periode {selectedYear.hijri_start_year}–{selectedYear.hijri_end_year} H</div>}
      <div style={{display:'grid',gap:8,marginTop:12}}>
        <button type="button" disabled={!selectedYearId||yearActionBusy} onClick={createCoverage} style={{...primary,opacity:yearActionBusy?0.65:1}}>{yearActionBusy?'Memproses...':'1. Buat Cakupan SPP 12 Bulan untuk Santri Aktif'}</button>
        <button type="button" disabled={!selectedYearId||yearActionBusy} onClick={generateObligations} style={{...primary,background:'#245b9b',opacity:yearActionBusy?0.65:1}}>2. Bentuk Tagihan Tahun Terpilih</button>
      </div>
      <p style={{fontSize:11,lineHeight:1.5,color:'#718078',margin:'9px 0 0'}}>Jalankan langkah 1 terlebih dahulu. Langkah 2 membentuk tagihan berdasarkan cakupan, kalender Hijriah, tarif, dan penyesuaian yang berlaku. Tagihan yang sudah ada tidak dibuat ulang.</p>
    </div>
    <div style={card}>
      <label style={{display:'block',fontSize:12,fontWeight:700,color:'#43564a'}}>Cari santri<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nama atau nomor induk santri" style={{...field,marginTop:6}} /></label>
      {search.trim()?<>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:13,marginBottom:7}}><b style={{fontSize:13,color:'#174B35'}}>Hasil Pencarian</b><span style={{fontSize:10,color:'#718078'}}>{visibleStudents.length} santri</span></div>
        {visibleStudents.length===0?<p style={{fontSize:12,color:'#718078'}}>Santri tidak ditemukan.</p>:<div style={{display:'grid',gap:6}}>
          {visibleStudents.map(s=><button key={s.id} type="button" onClick={()=>{setStudentId(s.id);setSearch('');setSelectedProgramId(s.programId);setSelectedClassId(s.classId)}} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,width:'100%',padding:11,border:'1px solid #e3ebe5',borderRadius:9,background:studentId===s.id?'#edf6f0':'#fff',color:'#26352D',textAlign:'left',cursor:'pointer'}}>
            <span style={{minWidth:0}}><b style={{display:'block',fontSize:12,lineHeight:1.45}}>{s.full_name}</b><small style={{display:'block',fontSize:10,color:'#718078',marginTop:2}}>{s.student_number} · {s.programName} · {s.className}</small></span>{studentId===s.id?<span style={{fontSize:10,fontWeight:700,color:'#087447'}}>Dipilih ✓</span>:<span>›</span>}
          </button>)}
        </div>}
      </>:<>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginTop:14,marginBottom:7}}><b style={{fontSize:13,color:'#174B35'}}>Pilih Program</b><span style={{fontSize:10,color:'#718078'}}>{students.length} santri aktif</span></div>
        <select value={selectedProgramId} onChange={e=>{const id=e.target.value;setSelectedProgramId(id);const first=students.find(s=>s.programId===id&&s.classId);setSelectedClassId(first?.classId||'');setStudentId('')}} style={field}><option value="">Pilih program</option>{programOptions.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <div style={{marginTop:13,marginBottom:7,fontSize:12,fontWeight:700,color:'#43564a'}}>Pilih Kelas</div>
        {classOptions.length===0?<p style={{fontSize:12,color:'#718078'}}>Belum ada kelas aktif pada program ini.</p>:<div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:7}}>
          {classOptions.map(c=>{const count=students.filter(s=>s.programId===selectedProgramId&&s.classId===c.id).length;const active=selectedClassId===c.id;return <button key={c.id} type="button" onClick={()=>{setSelectedClassId(c.id);setStudentId('')}} style={{padding:'10px 5px',border:active?'1px solid #087447':'1px solid #e3ebe5',borderRadius:9,background:active?'#087447':'#f7f9f7',color:active?'#fff':'#26352D',cursor:'pointer'}}><b style={{display:'block',fontSize:12}}>{c.name}</b><small style={{display:'block',fontSize:10,marginTop:3,opacity:.8}}>{count} santri</small></button>})}
        </div>}
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginTop:14,marginBottom:7}}><b style={{fontSize:13,color:'#174B35'}}>Daftar Santri</b><span style={{fontSize:10,color:'#718078'}}>{visibleStudents.length} santri</span></div>
        {!selectedProgramId||!selectedClassId?<p style={{fontSize:12,color:'#718078'}}>Pilih program dan kelas untuk melihat santri.</p>:visibleStudents.length===0?<p style={{fontSize:12,color:'#718078'}}>Belum ada santri pada kelas ini.</p>:<div style={{display:'grid',gap:6}}>
          {visibleStudents.map(s=><button key={s.id} type="button" onClick={()=>setStudentId(s.id)} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,width:'100%',padding:11,border:studentId===s.id?'1px solid #9ac9aa':'1px solid #e3ebe5',borderRadius:9,background:studentId===s.id?'#edf6f0':'#fff',color:'#26352D',textAlign:'left',cursor:'pointer'}}><span><b style={{display:'block',fontSize:12}}>{s.full_name}</b><small style={{fontSize:10,color:'#718078'}}>{s.student_number}</small></span>{studentId===s.id?<span style={{fontSize:10,fontWeight:700,color:'#087447'}}>Dipilih ✓</span>:<span>›</span>}</button>)}
        </div>}
      </>}
    </div>
    {selected&&<>
      <div style={{...card,padding:12}}><div style={{fontSize:10,fontWeight:800,color:'#087447',letterSpacing:.5}}>{selected.programName.toLocaleUpperCase('id-ID')} · {selected.className.toLocaleUpperCase('id-ID')}</div><div style={{fontSize:14,fontWeight:700,color:'#174B35',marginTop:5}}>{selected.full_name}</div><div style={{fontSize:11,color:'#718078',marginTop:3}}>{selected.student_number}</div></div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:9}}>
        <div style={card}><div style={{fontSize:10,color:'#718078',fontWeight:700}}>TOTAL TAGIHAN</div><strong style={{display:'block',fontSize:17,color:'#174B35',marginTop:5}}>{money(dueRows.reduce((s,x)=>s+Number(x.billed_amount),0))}</strong></div>
        <div style={card}><div style={{fontSize:10,color:'#718078',fontWeight:700}}>SISA TAGIHAN</div><strong style={{display:'block',fontSize:17,color:outstandingTotal?'#A33A32':'#087447',marginTop:5}}>{money(outstandingTotal)}</strong></div>
      </div>

      <div style={card}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}><h3 style={{margin:0,fontSize:15,color:'#174B35'}}>Beasiswa / Keringanan SPP</h3><button type="button" onClick={()=>setShowScholarship(v=>!v)} style={{...primary,padding:'8px 11px',fontSize:12}}>{showScholarship?'Tutup':'Tambah Beasiswa'}</button></div>
        <p style={{fontSize:11,color:'#718078',lineHeight:1.5}}>Atur pembebasan 100%, potongan persentase, atau potongan nominal. Penerapan tunggakan hanya mengubah tagihan yang dipilih dan belum lunas.</p>
        {showScholarship&&<form onSubmit={saveScholarship} style={{display:'grid',gap:9,borderTop:'1px solid #edf1ee',paddingTop:12}}>
          <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Jenis beasiswa<select value={scholarshipType} onChange={e=>{const v=e.target.value as typeof scholarshipType;setScholarshipType(v);if(v==='full_exemption')setScholarshipValue('0')}} style={{...field,marginTop:5}}><option value="percentage_discount">Potongan persentase (%)</option><option value="fixed_discount">Potongan nominal (Rp)</option><option value="full_exemption">Bebas penuh (100%)</option></select></label>
          {scholarshipType!=='full_exemption'&&<label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>{scholarshipType==='percentage_discount'?'Persentase potongan':'Nominal potongan (Rp)'}<input type="number" min="0.01" max={scholarshipType==='percentage_discount'?100:undefined} step={scholarshipType==='percentage_discount'?'0.01':'1000'} value={scholarshipValue} onChange={e=>setScholarshipValue(e.target.value)} required style={{...field,marginTop:5}} /></label>}
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
            <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Mulai berlaku<input type="date" required value={scholarshipFrom} onChange={e=>setScholarshipFrom(e.target.value)} style={{...field,marginTop:5}} /></label>
            <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Akhir berlaku (opsional)<input type="date" min={scholarshipFrom} value={scholarshipUntil} onChange={e=>setScholarshipUntil(e.target.value)} style={{...field,marginTop:5}} /></label>
          </div>
          <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Penerapan<select value={scholarshipTarget} onChange={e=>setScholarshipTarget(e.target.value as typeof scholarshipTarget)} style={{...field,marginTop:5}}><option value="future">Tagihan mendatang saja</option><option value="arrears">Tunggakan terpilih saja</option><option value="both">Tagihan mendatang dan tunggakan terpilih</option></select></label>
          {(scholarshipTarget==='arrears'||scholarshipTarget==='both')&&<div style={{border:'1px solid #e3ebe5',borderRadius:9,padding:10}}>
            <b style={{fontSize:12,color:'#174B35'}}>Pilih tunggakan yang diberi beasiswa</b>
            <p style={{fontSize:10,color:'#718078',margin:'4px 0 8px'}}>Hanya tagihan yang belum lunas dan belum memiliki potongan yang dapat dipilih.</p>
            {eligibleArrears.length===0?<p style={{fontSize:11,color:'#a33a32'}}>Tidak ada tunggakan yang memenuhi syarat.</p>:eligibleArrears.map(o=><label key={o.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:'1px solid #edf1ee',fontSize:11,color:'#34483b'}}><input type="checkbox" checked={selectedArrears.includes(o.id)} onChange={e=>setSelectedArrears(old=>e.target.checked?[...old,o.id]:old.filter(id=>id!==o.id))} /><span style={{flex:1}}>{monthNames[o.hijri_month-1]} {o.hijri_year} H</span><b>{money(o.outstanding)}</b></label>)}
            <div style={{fontSize:10,color:'#087447',marginTop:7}}>{selectedArrears.length} tagihan dipilih</div>
          </div>}
          <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Alasan beasiswa<input value={scholarshipReason} onChange={e=>setScholarshipReason(e.target.value)} placeholder="Contoh: Beasiswa yatim / kebijakan madrasah" style={{...field,marginTop:5}} /></label>
          <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Catatan tambahan (opsional)<textarea rows={2} value={scholarshipNotes} onChange={e=>setScholarshipNotes(e.target.value)} style={{...field,marginTop:5,resize:'vertical'}} /></label>
          <p style={{fontSize:10,color:'#8a5a22',lineHeight:1.5,margin:0}}>Perhatian: apabila penerapan ke tunggakan gagal, data beasiswa tetap tersimpan untuk tagihan mendatang. Periksa pesan hasil setelah menyimpan.</p>
          <button type="submit" disabled={scholarshipBusy||((scholarshipTarget==='arrears'||scholarshipTarget==='both')&&eligibleArrears.length===0)} style={{...primary,opacity:scholarshipBusy?0.6:1}}>{scholarshipBusy?'Menyimpan beasiswa...':'Simpan Beasiswa'}</button>
        </form>}
        {adjustments.length>0&&<div style={{marginTop:12,borderTop:'1px solid #edf1ee',paddingTop:9}}><b style={{fontSize:12,color:'#174B35'}}>Riwayat Beasiswa</b>{adjustments.map(a=>{
          const today=new Date().toISOString().slice(0,10)
          const active=a.effective_from<=today && (!a.effective_until || a.effective_until>=today)
          const cancelOpen=cancelingAdjustmentId===a.id
          return <div key={a.id} style={{padding:'8px 0',borderTop:'1px solid #edf1ee',fontSize:11}}>
            <b>{a.adjustment_type==='full_exemption'?'Bebas penuh':a.adjustment_type==='percentage_discount'?`${a.adjustment_value}% potongan`:`Potongan ${money(a.adjustment_value)}`}</b>
            <div style={{color:'#718078',marginTop:3}}>{a.effective_from}{a.effective_until?` s.d. ${a.effective_until}`:' dan seterusnya'} · {a.reason||'Tanpa keterangan'}</div>
            {active&&<div style={{marginTop:7}}>
              {!cancelOpen?<button type="button" onClick={()=>{setCancelingAdjustmentId(a.id);setCancellationDate(today);setCancellationReason('')}} style={{...primary,background:'#9a4b26',padding:'7px 10px',fontSize:11}}>Cabut Beasiswa</button>:
              <form onSubmit={e=>revokeScholarship(e,a)} style={{display:'grid',gap:7,marginTop:7,padding:9,border:'1px solid #f0d7c9',borderRadius:9,background:'#fffaf7'}}>
                <label style={{fontSize:11,fontWeight:700,color:'#43564a'}}>Tanggal efektif pencabutan<input type="date" required min={a.effective_from} max={a.effective_until||undefined} value={cancellationDate} onChange={e=>setCancellationDate(e.target.value)} style={{...field,marginTop:4}} /></label>
                <label style={{fontSize:11,fontWeight:700,color:'#43564a'}}>Alasan pencabutan<textarea required rows={2} value={cancellationReason} onChange={e=>setCancellationReason(e.target.value)} placeholder="Tuliskan alasan pencabutan beasiswa" style={{...field,marginTop:4,resize:'vertical'}} /></label>
                <div style={{fontSize:10,color:'#8a5a22',lineHeight:1.45}}>Tagihan yang pernah menerima beasiswa dan masih memiliki sisa dikembalikan ke tarif normal. Tagihan lunas, pembayaran, dan alokasi tidak diubah. Semua perubahan dicatat dalam audit keuangan.</div>
                <div style={{display:'flex',gap:7}}><button type="submit" disabled={scholarshipBusy} style={{...primary,background:'#9a4b26',opacity:scholarshipBusy?0.6:1}}>{scholarshipBusy?'Memproses pencabutan...':'Konfirmasi Pencabutan'}</button><button type="button" onClick={()=>setCancelingAdjustmentId('')} disabled={scholarshipBusy} style={{...primary,background:'#68766d'}}>Batal</button></div>
              </form>}
            </div>}
            {a.notes?.includes('Pencabutan beasiswa')&&<div style={{color:'#8a5a22',marginTop:4,whiteSpace:'pre-wrap'}}>{a.notes}</div>}
          </div>
        })}</div>}
      </div>

      <div style={card}>
        <h3 style={{margin:'0 0 10px',fontSize:15,color:'#174B35'}}>Rincian Tagihan Hijriah</h3>
        {dueRows.length===0?<p style={{fontSize:12,color:'#718078'}}>Belum ada tagihan untuk santri ini.</p>:dueRows.map(o=><div key={o.id} style={{display:'flex',justifyContent:'space-between',gap:8,padding:'9px 0',borderTop:'1px solid #edf1ee',fontSize:12}}><div><b style={{color:'#174B35'}}>{monthNames[o.hijri_month-1]} {o.hijri_year} H</b><div style={{color:'#718078',fontSize:10}}>Tagihan {money(o.billed_amount)} · Terbayar {money(o.paid)}</div></div><b style={{color:o.outstanding?'#A33A32':'#087447',whiteSpace:'nowrap'}}>{o.outstanding?`Sisa ${money(o.outstanding)}`:'Lunas'}</b></div>)}
      </div>
      <form onSubmit={recordPayment} style={{...card,display:'grid',gap:10}}>
        <h3 style={{margin:0,fontSize:15,color:'#174B35'}}>Catat Pembayaran SPP</h3>
        <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Tanggal kuitansi<input type="date" required max={new Date().toISOString().slice(0,10)} value={receiptDate} onChange={e=>setReceiptDate(e.target.value)} style={{...field,display:'block',marginTop:5}} /></label>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:9}}><label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Tunai (Rp)<input type="number" min="0" step="1000" value={cash} onChange={e=>setCash(e.target.value)} style={{...field,marginTop:5}} placeholder="0" /></label><label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Transfer (Rp)<input type="number" min="0" step="1000" value={transfer} onChange={e=>setTransfer(e.target.value)} style={{...field,marginTop:5}} placeholder="0" /></label></div>
        <label style={{fontSize:12,fontWeight:700,color:'#43564a'}}>Catatan (opsional)<textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)} style={{...field,marginTop:5,resize:'vertical'}} /></label>
        <p style={{margin:0,fontSize:11,color:'#718078',lineHeight:1.5}}>Pembayaran otomatis dialokasikan ke tunggakan tertua. Kelebihan pembayaran tetap menjadi saldo kredit santri dan tidak hilang.</p>
        <button type="submit" disabled={saving||!studentId} style={{...primary,opacity:saving?0.65:1}}>{saving?'Menyimpan pembayaran...':'Simpan Pembayaran'}</button>
      </form>
      <div style={card}>
        <h3 style={{margin:'0 0 10px',fontSize:15,color:'#174B35'}}>Riwayat Pembayaran SPP</h3>
        {payments.length===0?<p style={{fontSize:12,color:'#718078'}}>Belum ada pembayaran individual.</p>:payments.map(p=><div key={p.id} style={{padding:'10px 0',borderTop:'1px solid #edf1ee',fontSize:12}}>
          <div style={{display:'flex',justifyContent:'space-between',gap:8}}>
            <div>
              <b style={{color:'#174B35'}}>Kuitansi #{p.payment_no}</b>
              <div style={{fontSize:10,color:'#718078',marginTop:3}}>{p.receipt_date} · {p.status==='active'?'Aktif':'Dibatalkan'}</div>
              <div style={{fontSize:10,color:'#718078',marginTop:3}}>Tunai {money(p.cash_amount)} · Transfer {money(p.transfer_amount)}</div>
            </div>
            <b style={{color:'#087447',whiteSpace:'nowrap'}}>{money(p.total_amount)}</b>
          </div>
          {p.status==='active'&&<button type="button" onClick={()=>{
            setError('');setMessage('')
            setEditingPayment(p)
            setEditCash(String(Number(p.cash_amount)))
            setEditTransfer(String(Number(p.transfer_amount)))
            setEditReason('')
          }} style={{...primary,padding:'8px 11px',fontSize:11,marginTop:8}}>Edit Kuitansi</button>}
        </div>)}

        {editingPayment&&<form onSubmit={savePaymentCorrection} style={{display:'grid',gap:10,marginTop:12,padding:12,border:'1px solid #d5e5d9',borderRadius:10,background:'#f8fbf8'}}>
          <h4 style={{margin:0,fontSize:14,color:'#174B35'}}>Koreksi Kuitansi #{editingPayment.payment_no}</h4>
          <div style={{fontSize:11,color:'#718078'}}>Nominal sebelumnya: <b>{money(editingPayment.total_amount)}</b></div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
            <label style={{fontSize:11,fontWeight:700,color:'#43564a'}}>Tunai (Rp)<input type="number" min="0" step="1" required value={editCash} onChange={e=>setEditCash(e.target.value)} style={{...field,marginTop:5}} /></label>
            <label style={{fontSize:11,fontWeight:700,color:'#43564a'}}>Transfer (Rp)<input type="number" min="0" step="1" required value={editTransfer} onChange={e=>setEditTransfer(e.target.value)} style={{...field,marginTop:5}} /></label>
          </div>
          <div style={{fontSize:12,fontWeight:700,color:'#174B35'}}>Total baru: {money(Number(editCash||0)+Number(editTransfer||0))}</div>
          <label style={{fontSize:11,fontWeight:700,color:'#43564a'}}>Alasan koreksi (wajib)<textarea required minLength={5} rows={3} value={editReason} onChange={e=>setEditReason(e.target.value)} placeholder="Contoh: Kesalahan input nominal kuitansi." style={{...field,marginTop:5,resize:'vertical'}} /></label>
          <div style={{fontSize:10,lineHeight:1.5,color:'#8a5a22'}}>Perhatian: alokasi kuitansi ini akan dihitung ulang. Tagihan dan saldo kredit dapat berubah. Kuitansi lain tidak diubah.</div>
          <div style={{display:'flex',gap:8}}>
            <button type="submit" disabled={editBusy} style={{...primary,flex:1,opacity:editBusy?0.6:1}}>{editBusy?'Menyimpan koreksi...':'Simpan Koreksi'}</button>
            <button type="button" disabled={editBusy} onClick={()=>{setEditingPayment(null);setEditReason('')}} style={{...primary,background:'#68766d'}}>Batal</button>
          </div>
        </form>}
      </div>
    </>}
    {(error||message)&&<div style={{
      position:'fixed',left:12,right:12,bottom:82,zIndex:9999,
      maxWidth:720,margin:'0 auto',display:'grid',gap:7,
      filter:'drop-shadow(0 5px 16px rgba(0,0,0,.16))'
    }}>
      {error&&<div role="alert" style={{
        display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:10,
        padding:'13px 14px',borderRadius:12,border:'1px solid #f0c9c5',
        background:'#fff4f2',color:'#9e332b',fontSize:12,lineHeight:1.5
      }}>
        <span><b style={{display:'block',marginBottom:2}}>Gagal / Perlu perhatian</b>{error}</span>
        <button type="button" aria-label="Tutup pesan gagal" onClick={()=>setError('')} style={{border:0,background:'transparent',color:'#9e332b',fontSize:19,lineHeight:1,cursor:'pointer'}}>×</button>
      </div>}
      {message&&<div role="status" style={{
        display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:10,
        padding:'13px 14px',borderRadius:12,border:'1px solid #b9dfc7',
        background:'#effaf2',color:'#17633a',fontSize:12,lineHeight:1.5
      }}>
        <span><b style={{display:'block',marginBottom:2}}>Informasi</b>{message}</span>
        <button type="button" aria-label="Tutup pesan berhasil" onClick={()=>setMessage('')} style={{border:0,background:'transparent',color:'#17633a',fontSize:19,lineHeight:1,cursor:'pointer'}}>×</button>
      </div>}
    </div>}
  </section>
}
