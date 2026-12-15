import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Student = { id: string; student_number: string; full_name: string; status: string }
type Program = { id: string; program_name: string; display_order: number; is_active: boolean }
type StudentClass = { id: string; program_id: string; class_name: string; level_order: number; is_active: boolean }
type Enrollment = { student_id: string; academic_year_id: string; program_id: string; class_id: string; effective_from: string; effective_until: string | null; status: string }
type AcademicCalendarYear = { id: string; name: string; start_date: string; end_date: string }
type StudentDisplay = Student & { programId: string; programName: string; classId: string; className: string }
type AcademicYear = { id: string; name: string; start_date: string; end_date: string; hijri_start_year: number; hijri_end_year: number; status: string }
type Obligation = { id: string; spp_academic_year_id: string; hijri_year: number; hijri_month: number; period_start_date: string; tariff_amount: number | string; discount_amount: number | string; billed_amount: number | string; paid: number; outstanding: number }
type Allocation = { obligation_id: string; allocated_amount: number | string; cancelled_at: string | null }
type Payment = { id: string; payment_no: number; receipt_date: string; cash_amount: number | string; transfer_amount: number | string; total_amount: number | string; status: string; notes: string | null }
type Adjustment = { id: string; adjustment_type: string; adjustment_value: number | string; effective_from: string; effective_until: string | null; reason: string | null; notes: string | null }

type ReportObligation = { id: string; student_id: string; hijri_year: number; hijri_month: number; period_start_date: string; billed_amount: number | string }
type ReportAllocation = { payment_id: string; obligation_id: string; allocated_amount: number | string; cancelled_at: string | null }
type ReportPaymentStatus = { id: string; status: string }
type ReportStudent = StudentDisplay & { billed: number; paid: number; outstanding: number; hasObligation: boolean; monthPaid: number[]; monthBilled: number[] }

const xmlEscape = (v: unknown) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')
const excelColumn = (n:number) => { let out=''; while(n>0){const r=(n-1)%26;out=String.fromCharCode(65+r)+out;n=Math.floor((n-1)/26)} return out }
const crc32 = (bytes:Uint8Array) => { let c=0xffffffff; for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)} return (c^0xffffffff)>>>0 }
const zipStored = (files:{name:string;data:string}[]) => {
  const enc=new TextEncoder(), locals:Uint8Array[]=[], centrals:Uint8Array[]=[]; let offset=0
  const u16=(n:number)=>new Uint8Array([n&255,(n>>>8)&255])
  const u32=(n:number)=>new Uint8Array([n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255])
  const join=(parts:Uint8Array[])=>{const out=new Uint8Array(parts.reduce((a,b)=>a+b.length,0));let p=0;for(const b of parts){out.set(b,p);p+=b.length}return out}
  for(const f of files){const name=enc.encode(f.name),data=enc.encode(f.data),crc=crc32(data)
    const local=join([u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),name,data]);locals.push(local)
    const central=join([u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name]);centrals.push(central);offset+=local.length
  }
  const cd=join(centrals),end=join([u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(cd.length),u32(offset),u16(0)])
  return new Blob([join([...locals,cd,end])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}

const monthNames = ['Muharam','Safar','Rabiul Awal','Rabiul Akhir','Jumadil Awal','Jumadil Akhir','Rajab','Syaban','Ramadhan','Syawal','Zulkaidah','Zulhijah']
const hijriPeriodKey = (year:number,month:number) => `${year}-${month}`
const reportStatus = (row:ReportStudent) => !row.hasObligation ? 'BELUM ADA TAGIHAN' : row.outstanding<=0.0001 ? 'LUNAS' : 'BELUM LUNAS'
const reportRemainingText = (row:ReportStudent) => !row.hasObligation ? 'Belum ada tagihan' : row.outstanding<=0.0001 ? (row.billed<=0.0001 ? 'Tidak ada tagihan (beasiswa penuh)' : 'Tidak ada kekurangan') : `Kurang ${money(row.outstanding)}`
const reportClassName = (row:ReportStudent) => row.className==='Riwayat kelas belum tersedia' ? 'Riwayat kelas belum tersedia' : !row.programName || row.programName==='Riwayat kelas belum tersedia' ? row.className : `${row.programName} - ${row.className}`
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
  const [activeTab,setActiveTab] = useState<'payments'|'reports'>('payments')
  const [reportRows,setReportRows] = useState<ReportStudent[]>([])
  const [reportMonthLabels,setReportMonthLabels] = useState<string[]>([])
  const [reportBusy,setReportBusy] = useState(false)
  const [reportLoaded,setReportLoaded] = useState(false)
  const [reportFilter,setReportFilter] = useState<'all'|'paid'|'partial'|'unpaid'>('all')
  const [reportAcademicYearName,setReportAcademicYearName] = useState('')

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
      supabase.from('student_class_enrollments').select('student_id,academic_year_id,program_id,class_id,effective_from,effective_until,status').order('effective_from',{ascending:false})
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


  const loadReportData = useCallback(async (): Promise<{rows:ReportStudent[];labels:string[]}|null> => {
    if(!selectedYearId) { setReportRows([]); setReportMonthLabels([]); setReportLoaded(false); return null }
    setReportBusy(true);setReportLoaded(false)
    let obs:ReportObligation[]=[]
    let obligationOffset=0
    while(true){
      const {data,error:obligationError}=await supabase.from('student_spp_obligations')
        .select('id,student_id,hijri_year,hijri_month,period_start_date,billed_amount')
        .eq('spp_academic_year_id',selectedYearId).order('period_start_date',{ascending:true})
        .range(obligationOffset,obligationOffset+999)
      if(obligationError){setError('Gagal memuat data laporan SPP: '+obligationError.message);setReportBusy(false);return null}
      const batch=(data??[]) as ReportObligation[]
      obs.push(...batch)
      if(batch.length<1000) break
      obligationOffset+=1000
    }
    // Bentuk tepat 12 periode dari tanggal awal tahun SPP, bukan dari jumlah
    // tagihan yang kebetulan sudah terbentuk. Dengan demikian bulan yang belum
    // memiliki tagihan tetap tampil sebagai kolom kosong pada seluruh laporan.
    const yearMeta=academicYears.find(y=>y.id===selectedYearId)
    const startDate=yearMeta?.start_date || [...obs].sort((a,b)=>a.period_start_date.localeCompare(b.period_start_date))[0]?.period_start_date
    let startHijriYear=Number(yearMeta?.hijri_start_year||0)
    let startHijriMonth=0
    if(startDate){
      try{
        const date=new Date(`${startDate}T12:00:00Z`)
        const parts=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{month:'numeric',year:'numeric',timeZone:'UTC'}).formatToParts(date)
        startHijriMonth=Number(parts.find(x=>x.type==='month')?.value||0)
        const dateHijriYear=Number(parts.find(x=>x.type==='year')?.value||0)
        if(dateHijriYear) startHijriYear=dateHijriYear
      }catch{startHijriMonth=0}
    }
    // Fallback ke periode tagihan pertama bila kalender Hijriah Intl tidak
    // tersedia pada perangkat/browser.
    if(!startHijriMonth){
      const first=[...obs].sort((a,b)=>a.period_start_date.localeCompare(b.period_start_date))[0]
      if(first){startHijriMonth=Number(first.hijri_month);startHijriYear=Number(first.hijri_year)}
    }
    const periods=Array.from({length:12},(_,i)=>{
      const absoluteMonth=startHijriMonth-1+i
      const month=(absoluteMonth%12)+1
      const year=startHijriYear+Math.floor(absoluteMonth/12)
      return {key:hijriPeriodKey(year,month),year,month}
    })
    const periodIndex=new Map(periods.map((period,i)=>[period.key,i]))
    const labels=periods.map(period=>`${monthNames[period.month-1]||'Bulan'} ${period.year} H`)
    setReportMonthLabels(labels)
    const ids=obs.map(x=>x.id)
    let allocs:ReportAllocation[]=[]
    // Ambil alokasi hanya untuk tagihan tahun terpilih dan gunakan pagination
    // agar data tidak terpotong oleh batas maksimum hasil REST (umumnya 1.000).
    for(let i=0;i<ids.length;i+=400){
      const chunk=ids.slice(i,i+400)
      let from=0
      while(true){
        const {data,error:e}=await supabase.from('student_spp_payment_allocations')
          .select('payment_id,obligation_id,allocated_amount,cancelled_at').in('obligation_id',chunk).is('cancelled_at',null)
          .range(from,from+999)
        if(e){setError('Gagal memuat alokasi laporan: '+e.message);setReportBusy(false);return null}
        const batch=(data??[]) as ReportAllocation[]
        allocs.push(...batch)
        if(batch.length<1000) break
        from+=1000
      }
    }
    // Pastikan alokasi dari kuitansi yang sudah dibatalkan tidak ikut dihitung.
    const paymentIds=[...new Set(allocs.map(x=>x.payment_id).filter(Boolean))]
    const activePaymentIds=new Set<string>()
    for(let i=0;i<paymentIds.length;i+=400){
      const chunk=paymentIds.slice(i,i+400)
      let from=0
      while(true){
        const {data,error:e}=await supabase.from('student_spp_payments').select('id,status').in('id',chunk).range(from,from+999)
        if(e){setError('Gagal memeriksa status kuitansi laporan: '+e.message);setReportBusy(false);return null}
        const batch=(data??[]) as ReportPaymentStatus[]
        batch.filter(x=>x.status==='active').forEach(x=>activePaymentIds.add(x.id))
        if(batch.length<1000) break
        from+=1000
      }
    }
    const paidMap=new Map<string,number>()
    allocs.filter(x=>activePaymentIds.has(x.payment_id)).forEach(x=>paidMap.set(x.obligation_id,(paidMap.get(x.obligation_id)||0)+Number(x.allocated_amount||0)))
    // Laporan memakai seluruh santri yang memiliki tagihan pada tahun SPP
    // terpilih (termasuk santri nonaktif), bukan state students yang memang
    // sengaja hanya memuat santri aktif untuk operasional pembayaran.
    const reportStudentIds=[...new Set(obs.map(x=>x.student_id).filter(Boolean))]
    const reportStudentsResult=reportStudentIds.length
      ? await supabase.from('students').select('id,student_number,full_name,status').in('id',reportStudentIds)
      : {data:[],error:null}
    if(reportStudentsResult.error){setError('Gagal memuat identitas santri untuk laporan: '+reportStudentsResult.error.message);setReportBusy(false);return null}
    const reportStudentMap=new Map<string,Student>(((reportStudentsResult.data??[]) as Student[]).map(x=>[x.id,x]))
    const [reportEnrollmentResult,reportProgramResult,reportClassResult,academicCalendarResult]=await Promise.all([
      reportStudentIds.length ? supabase.from('student_class_enrollments').select('student_id,academic_year_id,program_id,class_id,effective_from,effective_until,status').in('student_id',reportStudentIds).order('effective_from',{ascending:false}) : Promise.resolve({data:[],error:null} as any),
      supabase.from('education_programs').select('id,program_name,display_order,is_active').order('display_order'),
      supabase.from('student_classes').select('id,program_id,class_name,level_order,is_active').order('level_order'),
      supabase.from('academic_years').select('id,name,start_date,end_date').order('start_date',{ascending:true})
    ])
    const reportLookupError=reportEnrollmentResult.error||reportProgramResult.error||reportClassResult.error||academicCalendarResult.error
    if(reportLookupError){setError('Gagal memuat riwayat kelas/Tahun Akademik laporan: '+reportLookupError.message);setReportBusy(false);return null}
    const reportEnrollments=(reportEnrollmentResult.data??[]) as Enrollment[]
    const reportPrograms=(reportProgramResult.data??[]) as Program[]
    const reportClasses=(reportClassResult.data??[]) as StudentClass[]
    const academicCalendarYears=(academicCalendarResult.data??[]) as AcademicCalendarYear[]
    const sppStart=yearMeta?.start_date||startDate||''
    const sppEnd=yearMeta?.end_date||sppStart
    const overlapDays=(aStart:string,aEnd:string,bStart:string,bEnd:string)=>{
      if(!aStart||!aEnd||!bStart||!bEnd) return 0
      const start=Math.max(Date.parse(`${aStart}T00:00:00Z`),Date.parse(`${bStart}T00:00:00Z`))
      const end=Math.min(Date.parse(`${aEnd}T00:00:00Z`),Date.parse(`${bEnd}T00:00:00Z`))
      return Number.isFinite(start)&&Number.isFinite(end)&&end>=start ? Math.floor((end-start)/86400000)+1 : 0
    }
    // Tahun Akademik dan Tahun SPP memang dua periode berbeda. Pilih Tahun
    // Akademik dengan irisan tanggal terbesar terhadap Tahun SPP terpilih.
    const matchedAcademicYear=academicCalendarYears
      .map(y=>({...y,overlap:overlapDays(sppStart,sppEnd,y.start_date,y.end_date)}))
      .filter(y=>y.overlap>0)
      .sort((a,b)=>b.overlap-a.overlap||a.start_date.localeCompare(b.start_date))[0]
    setReportAcademicYearName(matchedAcademicYear?.name||'')
    const classPeriodStart=matchedAcademicYear ? (sppStart>matchedAcademicYear.start_date?sppStart:matchedAcademicYear.start_date) : ''
    const classPeriodEnd=matchedAcademicYear ? (sppEnd<matchedAcademicYear.end_date?sppEnd:matchedAcademicYear.end_date) : ''
    const grouped=new Map<string,ReportStudent>()
    for(const studentId of reportStudentIds){
      const st=reportStudentMap.get(studentId); if(!st) continue
      // Kelas ditentukan dari enrollment pada academic_year_id hasil pemetaan
      // irisan terbesar. Tidak memakai kelas saat ini sebagai fallback.
      const candidates=matchedAcademicYear ? reportEnrollments
        .filter(x=>x.student_id===studentId && x.academic_year_id===matchedAcademicYear.id &&
          x.effective_from<=classPeriodEnd && (!x.effective_until || x.effective_until>=classPeriodStart))
        .sort((a,b)=>b.effective_from.localeCompare(a.effective_from)) : []
      const enrollment=candidates[0]
      const program=reportPrograms.find(x=>x.id===enrollment?.program_id)
      const cls=reportClasses.find(x=>x.id===enrollment?.class_id && (!program || x.program_id===program.id))
      const historyAvailable=!!enrollment && !!program && !!cls
      const display:StudentDisplay={...st,programId:historyAvailable?program.id:'',programName:historyAvailable?program.program_name:'Riwayat kelas belum tersedia',classId:historyAvailable?cls.id:'',className:historyAvailable?cls.class_name:'Riwayat kelas belum tersedia'}
      grouped.set(studentId,{...display,billed:0,paid:0,outstanding:0,hasObligation:false,monthPaid:Array(12).fill(0),monthBilled:Array(12).fill(0)})
    }
    for(const o of obs){
      const row=grouped.get(o.student_id); if(!row) continue
      const key=hijriPeriodKey(Number(o.hijri_year),Number(o.hijri_month))
      const month=periodIndex.get(key)
      const billed=Number(o.billed_amount||0),paid=paidMap.get(o.id)||0
      row.hasObligation=true
      row.billed+=billed;row.paid+=paid;row.outstanding+=Math.max(0,billed-paid)
      if(month!==undefined){row.monthPaid[month]+=paid;row.monthBilled[month]+=billed}
    }
    const freshRows=Array.from(grouped.values()).sort((a,b)=>a.programName.localeCompare(b.programName,'id')||a.className.localeCompare(b.className,'id')||a.full_name.localeCompare(b.full_name,'id'))
    setReportRows(freshRows)
    setReportLoaded(true);setReportBusy(false)
    return {rows:freshRows,labels}
  },[selectedYearId,academicYears])

  useEffect(()=>{ if(activeTab==='reports' && selectedYearId) void loadReportData() },[activeTab,loadReportData,selectedYearId])

  const reportSummary=useMemo(()=>{
    const total=reportRows.length,fully=reportRows.filter(x=>x.hasObligation&&x.outstanding<=0.0001).length
    const partial=reportRows.filter(x=>x.hasObligation&&x.paid>0&&x.outstanding>0.0001).length
    const unpaid=reportRows.filter(x=>x.hasObligation&&x.outstanding>0.0001&&x.paid<=0.0001).length
    const billed=reportRows.reduce((a,x)=>a+x.billed,0),paid=reportRows.reduce((a,x)=>a+x.paid,0),arrears=reportRows.reduce((a,x)=>a+x.outstanding,0)
    const byClass=new Map<string,{name:string;paid:number;billed:number;students:ReportStudent[]}>()
    reportRows.forEach(x=>{const key=`${x.programId}:${x.classId||x.className}`;const v=byClass.get(key)||{name:reportClassName(x),paid:0,billed:0,students:[]};v.paid+=x.paid;v.billed+=x.billed;v.students.push(x);byClass.set(key,v)})
    const classes=Array.from(byClass.values())
    const topAmount=[...classes].sort((a,b)=>b.paid-a.paid)[0]
    const classRanking=[...classes].map(c=>({...c,percent:c.billed>0?c.paid/c.billed:0})).filter(c=>c.billed>0).sort((a,b)=>b.percent-a.percent||b.paid-a.paid)
    const topPercent=classRanking[0]
    const monthPaid=Array.from({length:12},(_,i)=>reportRows.reduce((a,x)=>a+x.monthPaid[i],0))
    return {total,fully,partial,unpaid,billed,paid,arrears,percent:total?fully/total*100:0,collectionPercent:billed?paid/billed*100:0,classes,classRanking,topAmount,topPercent,monthPaid}
  },[reportRows])
  const displayedReportRows=reportRows.filter(x=>reportFilter==='all'||(reportFilter==='paid'?x.hasObligation&&x.outstanding<=0.0001:reportFilter==='partial'?x.hasObligation&&x.paid>0&&x.outstanding>0.0001:x.hasObligation&&x.outstanding>0.0001&&x.paid<=0.0001))

  async function exportReportXlsx(){
    if(reportBusy){setError('Laporan masih diperbarui. Tunggu sampai selesai.');return}
    setError('');setMessage('Mengambil data SPP terbaru sebelum membuat Excel...')
    const fresh=await loadReportData()
    if(!fresh){setMessage('');return}
    const rows=fresh.rows, labels=fresh.labels
    if(!rows.length){setMessage('');setError('Belum ada data laporan untuk diekspor.');return}
    if(labels.length!==12){setMessage('');setError('Laporan belum memuat 12 periode tahun ajaran.');return}
    const grouped=new Map<string,{name:string;students:ReportStudent[]}>()
    rows.forEach(x=>{
      const key=`${x.programId}:${x.classId||x.className}`
      const name=reportClassName(x)
      const item=grouped.get(key)||{name,students:[]};item.students.push(x);grouped.set(key,item)
    })
    const usedNames=new Set<string>()
    const sheets=Array.from(grouped.values()).sort((a,b)=>a.name.localeCompare(b.name,'id')).map((c,i)=>{
      c.students.sort((a,b)=>a.full_name.localeCompare(b.full_name,'id'))
      let base=c.name.replace(/[\\/?*\[\]:]/g,' ').trim().slice(0,31)||`Kelas ${i+1}`
      let name=base,n=2
      while(usedNames.has(name.toLocaleLowerCase('en'))) { const suffix=` (${n++})`;name=base.slice(0,31-suffix.length)+suffix }
      usedNames.add(name.toLocaleLowerCase('en'))
      return {...c,sheetName:name}
    })
    const colWidths=[7,16,30,...Array(12).fill(15),18,18,18,22]
    const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="10"/><name val="Aptos"/><color rgb="FF26352D"/></font><font><b/><sz val="15"/><name val="Aptos Display"/><color rgb="FF075C3C"/></font><font><b/><sz val="10"/><name val="Aptos"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="10"/><name val="Aptos"/><color rgb="FF075C3C"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF087447"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F2EC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD7E2DA"/></left><right style="thin"><color rgb="FFD7E2DA"/></right><top style="thin"><color rgb="FFD7E2DA"/></top><bottom style="thin"><color rgb="FFD7E2DA"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="4" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
    const files:{name:string;data:string}[]=[]
    files.push({name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`})
    files.push({name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`})
    files.push({name:'xl/workbook.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${sheets.map((x,i)=>`<sheet name="${xmlEscape(x.sheetName)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets><calcPr calcId="191029"/></workbook>`})
    files.push({name:'xl/_rels/workbook.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`})
    files.push({name:'xl/styles.xml',data:styles})
    const textCell=(ref:string,value:unknown,style=0)=>`<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`
    const numberCell=(ref:string,value:number,style=3)=>`<c r="${ref}" t="n" s="${style}"><v>${Number.isFinite(value)?value:0}</v></c>`
    sheets.forEach((sh,i)=>{
      const dataRows:string[]=[]
      const addRow=(r:number,cells:string[],height?:number)=>dataRows.push(`<row r="${r}"${height?` ht="${height}" customHeight="1"`:''}>${cells.join('')}</row>`)
      addRow(1,[`<c r="A1" t="inlineStr" s="1"><is><t>REKAP PEMBAYARAN SPP SANTRI</t></is></c>`],27)
      addRow(2,[textCell('A2',sh.name,1)],21)
      addRow(3,[textCell('A3',`Tahun SPP: ${selectedYear?.name||'Tahun SPP'} | TA Akademik: ${reportAcademicYearName||'Riwayat kelas tidak dapat dipetakan'} | Periode: ${labels[0]} s.d. ${labels[11]}`,0)],20)
      const headers=['No','Nomor Induk','Nama Santri',...labels,'Total Tagihan','Total Terbayar','Kurang Bayar','Status']
      addRow(5,headers.map((v,j)=>textCell(`${excelColumn(j+1)}5`,v,2)),38)
      let billedTotal=0,paidTotal=0,outstandingTotal=0
      sh.students.forEach((student,index)=>{
        const rowNo=index+6;billedTotal+=student.billed;paidTotal+=student.paid;outstandingTotal+=student.outstanding
        const cells=[numberCell(`A${rowNo}`,index+1,6),textCell(`B${rowNo}`,student.student_number,6),textCell(`C${rowNo}`,student.full_name,6),...student.monthPaid.map((v,j)=>numberCell(`${excelColumn(j+4)}${rowNo}`,v,3)),numberCell(`P${rowNo}`,student.billed,4),numberCell(`Q${rowNo}`,student.paid,4),numberCell(`R${rowNo}`,student.outstanding,4),textCell(`S${rowNo}`,reportStatus(student),5)]
        addRow(rowNo,cells,21)
      })
      const totalRow=sh.students.length+6
      addRow(totalRow,[textCell(`A${totalRow}`,'TOTAL KELAS',5),...Array.from({length:14},(_,j)=>textCell(`${excelColumn(j+2)}${totalRow}`,'',5)),numberCell(`P${totalRow}`,billedTotal,4),numberCell(`Q${totalRow}`,paidTotal,4),numberCell(`R${totalRow}`,outstandingTotal,4),textCell(`S${totalRow}`,'',5)],23)
      const lastRow=totalRow
      const cols=colWidths.map((w,j)=>`<col min="${j+1}" max="${j+1}" width="${w}" customWidth="1"/>`).join('')
      const merge=`<mergeCells count="3"><mergeCell ref="A1:S1"/><mergeCell ref="A2:S2"/><mergeCell ref="A3:S3"/></mergeCells>`
      const sheetXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:S${lastRow}"/><sheetViews><sheetView showGridLines="0" tabSelected="${i===0?1:0}" workbookViewId="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A6" sqref="A6"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/><cols>${cols}</cols><sheetData>${dataRows.join('')}</sheetData>${merge}<autoFilter ref="A5:S${Math.max(5,lastRow-1)}"/><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0" paperSize="8"/><printOptions horizontalCentered="1"/><headerFooter><oddHeader>&amp;BREKAP PEMBAYARAN SPP SANTRI</oddHeader><oddFooter>&amp;P dari &amp;N</oddFooter></headerFooter></worksheet>`
      files.push({name:`xl/worksheets/sheet${i+1}.xml`,data:sheetXml})
    })
    const blob=zipStored(files),url=URL.createObjectURL(blob),a=document.createElement('a')
    a.href=url;a.download=`Rekap_SPP_${(selectedYear?.name||'Tahun_SPP').replace(/[^a-z0-9_-]/gi,'_')}.xlsx`;a.style.display='none'
    document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),2000)
    setMessage(`Excel terbaru berhasil dibuat: ${sheets.length} lembar kelas, 12 periode.`)
  }

  async function printReportPdf(){
    if(reportBusy){setError('Laporan masih diperbarui. Tunggu sampai selesai.');return}
    setError('');setMessage('Mengambil data SPP terbaru sebelum membuat PDF...')
    const fresh=await loadReportData()
    if(!fresh){setMessage('');return}
    const pdfRows=fresh.rows
    const pdfLabels=fresh.labels
    if(!pdfRows.length){setMessage('');setError('Belum ada data laporan untuk diunduh.');return}
    if(pdfLabels.length!==12){setMessage('');setError('Laporan belum memuat 12 periode tahun ajaran.');return}
    const pdfGrouped=new Map<string,{name:string;paid:number;billed:number;students:ReportStudent[]}>()
    pdfRows.forEach(x=>{
      const key=`${x.programId}:${x.classId||x.className}`
      const name=reportClassName(x)
      const item=pdfGrouped.get(key)||{name,paid:0,billed:0,students:[]}
      item.paid+=x.paid;item.billed+=x.billed;item.students.push(x);pdfGrouped.set(key,item)
    })
    const pdfClasses=Array.from(pdfGrouped.values()).map(c=>({...c,students:[...c.students].sort((a,b)=>a.full_name.localeCompare(b.full_name,'id'))})).sort((a,b)=>a.name.localeCompare(b.name,'id'))
    try{
      // Buat berkas PDF asli langsung di perangkat, tanpa membuka tab about:blank
      // atau bergantung pada dialog cetak browser Android.
      const W=1190,H=842,left=25
      const widths=[24,62,125,...Array(12).fill(52),72,72,72,88]
      const headers=['No','Nomor Induk','Nama Santri',...pdfLabels,'Total Tagihan','Total Terbayar','Kurang Bayar','Status']
      const clean=(value:string)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7E]/g,' ').replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)')
      const number=new Intl.NumberFormat('id-ID',{maximumFractionDigits:0})
      const pages:string[]=[]
      let cmd='',y=0
      const txt=(x:number,top:number,value:string,size=7,bold=false)=>{cmd+=`0 g\nBT /${bold?'F2':'F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${(H-top).toFixed(2)} Tm (${clean(value)}) Tj ET\n`}
      const line=(x1:number,t1:number,x2:number,t2:number)=>{cmd+=`0.72 G 0.45 w ${x1} ${(H-t1).toFixed(2)} m ${x2} ${(H-t2).toFixed(2)} l S\n`}
      const fill=(x:number,top:number,w:number,h:number)=>{cmd+=`0.91 0.95 0.92 rg ${x} ${H-top-h} ${w} ${h} re f\n`}
      const tableWidth=widths.reduce((a,b)=>a+b,0)
      const drawHeader=()=>{
        fill(left,y,tableWidth,34)
        let x=left
        headers.forEach((header,i)=>{
          const max=Math.max(7,Math.floor((widths[i]-7)/(i>=3&&i<15?3.5:4.0)))
          const parts=header.split(' ')
          let first=header,second=''
          if(i>=3&&i<15){first=parts[0]||header;second=parts.slice(1).join(' ')}
          else if(header.length>max){let cut=header.lastIndexOf(' ',max);if(cut<1)cut=max;first=header.slice(0,cut);second=header.slice(cut).trim()}
          txt(x+3,y+13,first.slice(0,max),i>=3&&i<15?5.7:6.2,true)
          if(second)txt(x+3,y+24,second.slice(0,max),i>=3&&i<15?5.5:5.8,true)
          x+=widths[i]
        })
        line(left,y+34,left+tableWidth,y+34)
        let vx=left
        line(vx,y,vx,y+34)
        widths.forEach(w=>{vx+=w;line(vx,y,vx,y+34)})
        y+=34
      }
      const beginPage=(className:string)=>{
        cmd=''
        txt(left,28,'REKAP PEMBAYARAN SPP SANTRI',15,true)
        txt(left,46,`${className} - ${selectedYear?.name||'Tahun SPP'}`,9,true)
        txt(left,61,`TA Akademik: ${reportAcademicYearName||'Riwayat kelas tidak dapat dipetakan'} | ${pdfLabels[0]} s.d. ${pdfLabels[11]}`,7)
        y=77;drawHeader()
      }
      const drawRow=(values:string[],bold=false)=>{
        let x=left
        values.forEach((value,i)=>{
          const max=Math.max(5,Math.floor((widths[i]-7)/(i===2?3.5:3.6)))
          const shown=value.length>max?value.slice(0,Math.max(3,max-2))+'..':value
          txt(x+3,y+14,shown,i===2?6.2:6.0,bold||i===values.length-1)
          x+=widths[i]
        })
        line(left,y+21,left+tableWidth,y+21)
        let vx=left;line(vx,y,vx,y+21)
        widths.forEach(w=>{vx+=w;line(vx,y,vx,y+21)})
        y+=21
      }
      pdfClasses.forEach(c=>{
        beginPage(c.name)
        let classBilled=0,classPaid=0,classOutstanding=0
        c.students.forEach((student,index)=>{
          if(y+24>H-45){pages.push(cmd);beginPage(c.name+' (lanjutan)')}
          classBilled+=student.billed;classPaid+=student.paid;classOutstanding+=student.outstanding
          drawRow([String(index+1),student.student_number,student.full_name,...student.monthPaid.map(v=>v?number.format(v):'-'),number.format(student.billed),number.format(student.paid),number.format(student.outstanding),reportStatus(student)])
        })
        if(y+26>H-35){pages.push(cmd);beginPage(c.name+' (lanjutan)')}
        drawRow(['','','TOTAL KELAS',...Array(12).fill(''),number.format(classBilled),number.format(classPaid),number.format(classOutstanding),''],true)
        txt(left,H-18,`Dicetak dari Sistem Pengelolaan SPP - ${new Date().toLocaleDateString('id-ID')}`,6)
        pages.push(cmd)
      })
      const objects:string[]=[]
      objects[1]='<< /Type /Catalog /Pages 2 0 R >>'
      objects[2]=`<< /Type /Pages /Kids [${pages.map((_,i)=>`${5+i*2} 0 R`).join(' ')}] /Count ${pages.length} >>`
      objects[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
      objects[4]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
      pages.forEach((page,i)=>{
        const pageObject=5+i*2,streamObject=pageObject+1
        objects[pageObject]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObject} 0 R >>`
        objects[streamObject]=`<< /Length ${new TextEncoder().encode(page).length} >>\nstream\n${page}endstream`
      })
      let pdf='%PDF-1.4\n'
      const offsets=[0]
      for(let i=1;i<objects.length;i++){offsets[i]=new TextEncoder().encode(pdf).length;pdf+=`${i} 0 obj\n${objects[i]}\nendobj\n`}
      const xref=new TextEncoder().encode(pdf).length
      pdf+=`xref\n0 ${objects.length}\n0000000000 65535 f \n`
      for(let i=1;i<objects.length;i++)pdf+=`${String(offsets[i]).padStart(10,'0')} 00000 n \n`
      pdf+=`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
      const blob=new Blob([new TextEncoder().encode(pdf)],{type:'application/pdf'})
      const url=URL.createObjectURL(blob)
      const link=document.createElement('a')
      const safeName=(selectedYear?.name||'Tahun_SPP').replace(/[^a-z0-9_-]/gi,'_')
      link.href=url;link.download=`Rekap_SPP_${safeName}.pdf`;link.style.display='none'
      document.body.appendChild(link);link.click();link.remove()
      window.setTimeout(()=>URL.revokeObjectURL(url),2000)
      setMessage('Berkas PDF terbaru sedang diunduh. Periksa folder Download pada perangkat.')
    }catch(e){setError('Gagal membuat PDF: '+(e instanceof Error?e.message:'Kesalahan tidak diketahui'))}
  }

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
      else setMessage(`Pembayaran ${money(total)} berhasil dicatat. ${remaining>0?`Kelebihan ${money(remaining)} tersimpan sebagai saldo kredit santri.`:'Tagihan tertua berhasil dialokasikan.'}`)
    } else setMessage(`Pembayaran ${money(total)} berhasil dicatat sebagai saldo kredit santri.`)
    setCash('');setTransfer('');setNotes('');await loadStudentFinance();if(activeTab==='reports')await loadReportData();setSaving(false)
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
    else { setMessage(`${Number(data||0)} tagihan baru berhasil dibentuk untuk tahun ${year.name}. Tagihan yang sudah ada tetap dipertahankan.`); await loadStudentFinance();if(activeTab==='reports')await loadReportData() }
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
    await loadStudentFinance();if(activeTab==='reports')await loadReportData();setScholarshipBusy(false)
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
      await loadStudentFinance();if(activeTab==='reports')await loadReportData()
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
        await loadStudentFinance();if(activeTab==='reports')await loadReportData()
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
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
      <button type="button" onClick={()=>setActiveTab('payments')} style={{...primary,background:activeTab==='payments'?'#087447':'#eaf1ec',color:activeTab==='payments'?'#fff':'#315441'}}>Pengelolaan Pembayaran</button>
      <button type="button" onClick={()=>setActiveTab('reports')} style={{...primary,background:activeTab==='reports'?'#087447':'#eaf1ec',color:activeTab==='reports'?'#fff':'#315441'}}>Laporan dan Evaluasi</button>
    </div>
    {activeTab==='reports'&&<div style={{display:'grid',gap:12}}>
      <div style={card}>
        <label style={{display:'block',fontSize:12,fontWeight:700,color:'#43564a'}}>Tahun SPP untuk laporan
          <select value={selectedYearId} onChange={e=>setSelectedYearId(e.target.value)} style={{...field,marginTop:6}}>
            <option value="">Pilih tahun SPP</option>{academicYears.map(y=><option key={y.id} value={y.id}>{y.name} ({y.start_date} s.d. {y.end_date})</option>)}
          </select>
        </label>
      </div>
      <div style={card}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}><div><h3 style={{margin:0,color:'#174B35',fontSize:15}}>Dashboard SPP</h3><p style={{margin:'4px 0 0',fontSize:11,color:'#718078'}}>Ringkasan dihitung dari alokasi aktif ke tagihan pada tahun terpilih.</p>{reportAcademicYearName&&<p style={{margin:'3px 0 0',fontSize:10,color:'#718078'}}>Pemetaan riwayat kelas: Tahun Akademik {reportAcademicYearName} (irisan tanggal terbesar).</p>}</div><button type="button" onClick={()=>void loadReportData()} disabled={reportBusy} style={{...primary,padding:'8px 10px',fontSize:11}}>{reportBusy?'Memuat...':'↻ Perbarui'}</button></div>
        {reportBusy&&!reportLoaded?<p style={{fontSize:12,color:'#718078'}}>Memuat laporan...</p>:<>
          <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,marginTop:12}}>
            <div style={{...card,background:'#f5faf6'}}><small>JUMLAH SANTRI</small><strong style={{display:'block',fontSize:20,color:'#174B35'}}>{reportSummary.total}</strong></div>
            <div style={{...card,background:'#f5faf6'}}><small>LUNAS PENUH</small><strong style={{display:'block',fontSize:20,color:'#087447'}}>{reportSummary.fully}</strong></div>
            <div style={{...card,background:'#fff9f0'}}><small>BELUM LUNAS</small><strong style={{display:'block',fontSize:20,color:'#9a5a18'}}>{reportSummary.partial+reportSummary.unpaid}</strong><small>{reportSummary.partial} sudah membayar sebagian · {reportSummary.unpaid} belum membayar</small></div>
            <div style={{...card,background:'#f5faf6'}}><small>PERSENTASE SANTRI LUNAS</small><strong style={{display:'block',fontSize:20,color:'#174B35'}}>{reportSummary.percent.toFixed(1)}%</strong></div>
          </div>
          <div style={{display:'grid',gap:7,marginTop:10}}>
            <div style={{fontSize:12,color:'#43564a'}}>Total tagihan: <b>{money(reportSummary.billed)}</b> · Terbayar teralokasi: <b>{money(reportSummary.paid)}</b> · Tunggakan: <b style={{color:'#a33a32'}}>{money(reportSummary.arrears)}</b><br/>Realisasi nominal tagihan: <b>{reportSummary.collectionPercent.toFixed(1)}%</b></div>
            <div style={{height:10,background:'#edf1ee',borderRadius:20,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.min(100,reportSummary.collectionPercent)}%`,background:'#0b8050',borderRadius:20}} /></div>
          </div>
          <div style={{display:'grid',gap:6,marginTop:12,fontSize:12}}>
            <div style={card}>Kelas dengan nominal pembayaran tertinggi: <b>{reportSummary.topAmount?.name||'–'}</b><br/><span style={{color:'#087447'}}>{money(reportSummary.topAmount?.paid||0)}</span></div>
            <div style={card}>Kelas dengan realisasi pembayaran tertinggi: <b>{reportSummary.topPercent?.name||'–'}</b><br/><span style={{color:'#087447'}}>{((reportSummary.topPercent?.percent||0)*100).toFixed(1)}% dari tagihan</span></div>
          </div>
          <div style={{marginTop:12,borderTop:'1px solid #edf1ee',paddingTop:10}}>
            <h4 style={{margin:'0 0 8px',fontSize:12,color:'#174B35'}}>Peringkat Realisasi Pembayaran per Kelas</h4>
            {reportSummary.classRanking.length===0?<p style={{fontSize:11,color:'#718078'}}>Belum ada tagihan bernilai untuk dibandingkan.</p>:<div style={{display:'grid',gap:8}}>{reportSummary.classRanking.map((c,i)=><div key={c.name} style={{display:'grid',gridTemplateColumns:'22px minmax(0,1fr) auto',gap:7,alignItems:'center',fontSize:11}}><b style={{color:'#087447'}}>#{i+1}</b><div style={{minWidth:0}}><b>{c.name}</b><div style={{height:6,background:'#edf1ee',borderRadius:8,overflow:'hidden',marginTop:4}}><div style={{height:'100%',width:`${Math.min(100,c.percent*100)}%`,background:'#0b8050'}} /></div><small style={{color:'#718078'}}>{money(c.paid)} / {money(c.billed)}</small></div><b>{(c.percent*100).toFixed(1)}%</b></div>)}</div>}
          </div>
        </>}
      </div>
      <div style={card}>
        <h3 style={{margin:'0 0 10px',fontSize:15,color:'#174B35'}}>Tren Pembayaran per Periode Tahun SPP</h3>
        <div style={{display:'grid',gap:8}}>{reportMonthLabels.map((m,i)=>{const max=Math.max(1,...reportSummary.monthPaid);const v=reportSummary.monthPaid[i];return <div key={m} style={{display:'grid',gridTemplateColumns:'94px 1fr',alignItems:'center',gap:8,fontSize:10}}><span>{m}</span><div><div style={{height:9,background:'#edf1ee',borderRadius:10,overflow:'hidden'}}><div style={{height:'100%',width:`${v/max*100}%`,background:'#0b8050'}} /></div><small style={{color:'#718078'}}>{money(v)}</small></div></div>})}</div>
      </div>
      <div style={card}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}><h3 style={{margin:0,fontSize:15,color:'#174B35'}}>Rincian Status Santri</h3><select value={reportFilter} onChange={e=>setReportFilter(e.target.value as typeof reportFilter)} style={{...field,width:'auto',fontSize:11}}><option value="all">Semua santri</option><option value="paid">Lunas penuh</option><option value="partial">Belum lunas (sudah membayar sebagian)</option><option value="unpaid">Belum lunas (belum membayar)</option></select></div>
        <div style={{fontSize:10,color:'#718078',margin:'7px 0'}}>Menampilkan {displayedReportRows.length} dari {reportRows.length} santri. Status lunas dihitung dari alokasi aktif, bukan total kuitansi atau saldo kredit.</div>
        <div style={{display:'grid',gap:6}}>{displayedReportRows.map(x=><div key={x.id} style={{padding:'9px 0',borderTop:'1px solid #edf1ee',fontSize:11,display:'flex',justifyContent:'space-between',gap:8}}><div><b>{x.full_name}</b><div style={{color:'#718078'}}>{x.className} · {x.student_number}</div></div><div style={{textAlign:'right',whiteSpace:'nowrap'}}><b>{reportStatus(x)}</b><div style={{color:'#718078'}}>{reportRemainingText(x)}</div></div></div>)}</div>
      </div>
      <div style={card}>
        <h3 style={{margin:'0 0 6px',fontSize:15,color:'#174B35'}}>Unduh Rekap Pembayaran per Kelas</h3>
        <p style={{fontSize:11,color:'#718078',lineHeight:1.5}}>Excel berisi satu lembar untuk setiap kelas. PDF diunduh langsung sebagai berkas, disusun per kelas, orientasi lanskap.</p>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}><button type="button" onClick={exportReportXlsx} disabled={!reportRows.length||reportBusy} style={primary}>Unduh Excel (.xlsx)</button><button type="button" onClick={printReportPdf} disabled={!reportRows.length||reportBusy} style={{...primary,background:'#245b9b'}}>Unduh PDF</button></div>
      </div>
    </div>}
    {activeTab==='payments'&&<>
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
        <div style={card}><div style={{fontSize:10,color:'#718078',fontWeight:700}}>KURANG BAYAR</div><strong style={{display:'block',fontSize:17,color:outstandingTotal?'#A33A32':'#087447',marginTop:5}}>{money(outstandingTotal)}</strong></div>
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
        {dueRows.length===0?<p style={{fontSize:12,color:'#718078'}}>Belum ada tagihan untuk santri ini.</p>:dueRows.map(o=><div key={o.id} style={{display:'flex',justifyContent:'space-between',gap:8,padding:'9px 0',borderTop:'1px solid #edf1ee',fontSize:12}}><div><b style={{color:'#174B35'}}>{monthNames[o.hijri_month-1]} {o.hijri_year} H</b><div style={{color:'#718078',fontSize:10}}>Tagihan {money(o.billed_amount)} · Terbayar {money(o.paid)}</div></div><b style={{color:o.outstanding?'#A33A32':'#087447',whiteSpace:'nowrap'}}>{o.outstanding?`Kurang ${money(o.outstanding)}`:(Number(o.billed_amount)<=0?'Lunas · Beasiswa penuh':'Lunas')}</b></div>)}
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
