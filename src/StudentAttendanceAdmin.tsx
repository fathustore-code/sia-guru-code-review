import { useEffect, useMemo, useState } from 'react'
import { supabase } from './services/supabase'

type Status = 'present'|'permission'|'sick'|'alpha'
type Session = {id:string;meeting_date:string;teacher_id:string;status:string;student_class_teaching_schedule_id:string|null;class_subject_schedule_id:string|null;replacement_assignment_id:string|null;started_at:string;closed_at:string|null;class_name:string;subject_name:string;academic_year_id:string|null}
type RecordRow = {student_id:string;student_number:string;full_name:string;attendance_status:Status;individual_note:string}
const labels:Record<Status,string>={present:'Hadir',permission:'Izin',sick:'Sakit',alpha:'Alpha'}
const field:React.CSSProperties={width:'100%',boxSizing:'border-box',border:'1px solid #D7E3DA',borderRadius:9,padding:'10px 11px',background:'#fff',fontSize:13,color:'#26352D'}
const btn:React.CSSProperties={border:0,borderRadius:9,padding:'11px 14px',background:'#087447',color:'#fff',fontWeight:700,cursor:'pointer'}
export default function StudentAttendanceAdmin(){
 const [sessions,setSessions]=useState<Session[]>([]),[selected,setSelected]=useState<Session|null>(null),[records,setRecords]=useState<RecordRow[]>([]),[original,setOriginal]=useState<RecordRow[]>([])
 const [years,setYears]=useState<any[]>([]),[classes,setClasses]=useState<any[]>([]),[subjects,setSubjects]=useState<any[]>([])
 const [year,setYear]=useState(''),[classId,setClassId]=useState(''),[subjectId,setSubjectId]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('')
 const [reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('')
 useEffect(()=>{void loadFilters();void loadSessions()},[])
 async function loadFilters(){
  const [y,c,s]=await Promise.all([supabase.from('academic_years').select('id,name').order('start_date',{ascending:false}),supabase.from('student_classes').select('id,class_name').order('class_name'),supabase.from('class_subjects').select('id,class_id,academic_year_id,subject_name_snapshot').order('subject_name_snapshot')])
  if(y.error||c.error||s.error){setError('Gagal memuat filter data akademik.');return}
  setYears(y.data??[]);setClasses(c.data??[]);setSubjects(s.data??[])
 }
 async function loadSessions(){
  setBusy(true);setError('')
  let q=supabase.from('student_attendance_sessions').select('id,meeting_date,teacher_id,status,student_class_teaching_schedule_id,class_subject_schedule_id,replacement_assignment_id,started_at,closed_at').order('meeting_date',{ascending:false}).limit(1500)
  if(from)q=q.gte('meeting_date',from);if(to)q=q.lte('meeting_date',to)
  const {data,error:e}=await q
  if(e){setError(`Gagal memuat riwayat sesi: ${e.message}`);setBusy(false);return}
  const rows=data??[],a=[...new Set(rows.map(x=>x.student_class_teaching_schedule_id).filter(Boolean))],b=[...new Set(rows.map(x=>x.class_subject_schedule_id).filter(Boolean))]
  const [cs,legacy]=await Promise.all([a.length?supabase.from('student_class_teaching_schedules').select('id,class_subject_id').in('id',a as string[]):Promise.resolve({data:[] as any[]}),b.length?supabase.from('class_subject_schedules').select('id,class_subject_id').in('id',b as string[]):Promise.resolve({data:[] as any[]})])
  const sched=new Map([...(cs.data??[]),...(legacy.data??[])].map(x=>[x.id,x.class_subject_id])),subIds=[...new Set([...sched.values()])]
  const {data:subData}=subIds.length?await supabase.from('class_subjects').select('id,class_id,academic_year_id,subject_name_snapshot').in('id',subIds):{data:[] as any[]}
  const classIds=[...new Set((subData??[]).map(x=>x.class_id))]
  const {data:classData}=classIds.length?await supabase.from('student_classes').select('id,class_name').in('id',classIds):{data:[] as any[]}
  const sm=new Map((subData??[]).map(x=>[x.id,x])),cm=new Map((classData??[]).map(x=>[x.id,x]))
  const mapped=rows.map(x=>{const sub=sm.get(sched.get(x.student_class_teaching_schedule_id??x.class_subject_schedule_id??'')??'');const cl=sub?cm.get(sub.class_id):null;return {...x,class_name:cl?.class_name??'Kelas tidak tersedia',subject_name:sub?.subject_name_snapshot??'Mata pelajaran tidak tersedia',academic_year_id:sub?.academic_year_id??null}})
  setSessions(mapped);setBusy(false)
 }
 const visible=sessions.filter(x=>(!year||x.academic_year_id===year)&&(!classId||classes.find(c=>c.id===classId)?.class_name===x.class_name)&&(!subjectId||subjects.find(s=>s.id===subjectId)?.subject_name_snapshot===x.subject_name))
 async function openSession(s:Session){
  setBusy(true);setSelected(s);setReason('');setMessage('');setError('')
  const {data:r,error:e}=await supabase.from('student_attendance_records').select('student_id,attendance_status,individual_note').eq('session_id',s.id)
  if(e){setError(`Gagal membaca detail: ${e.message}`);setBusy(false);return}
  const ids=(r??[]).map(x=>x.student_id),{data:st,error:se}=ids.length?await supabase.from('students').select('id,student_number,full_name').in('id',ids):{data:[] as any[],error:null}
  if(se){setError(`Gagal membaca data santri: ${se.message}`);setBusy(false);return}
  const sm=new Map((st??[]).map(x=>[x.id,x])),list=(r??[]).flatMap(x=>{const v=sm.get(x.student_id);return v?[{student_id:v.id,student_number:v.student_number,full_name:v.full_name,attendance_status:x.attendance_status as Status,individual_note:x.individual_note??''}]:[]})
  setRecords(list);setOriginal(list.map(x=>({...x})));setBusy(false)
 }
 const changed=useMemo(()=>records.filter(x=>{const y=original.find(z=>z.student_id===x.student_id);return !y||x.attendance_status!==y.attendance_status||x.individual_note!==y.individual_note}),[records,original])
 function update(id:string,p:Partial<RecordRow>){setRecords(v=>v.map(x=>x.student_id===id?{...x,...p}:x))}
 async function save(){
  if(!selected||!changed.length){setMessage('Tidak ada perubahan yang perlu disimpan.');return}
  if(!reason.trim()){setError('Alasan koreksi wajib diisi sebelum menyimpan.');return}
  setBusy(true);setError('');setMessage('')
  const payload=changed.map(x=>({student_id:x.student_id,attendance_status:x.attendance_status,individual_note:x.individual_note.trim()||null}))
  const {data,error:e}=await supabase.rpc('save_student_attendance_v1',{p_session_id:selected.id,p_records:payload,p_correction_reason:reason.trim()})
  if(e){setError(`Koreksi gagal disimpan: ${e.message}`);setBusy(false);return}
  setOriginal(records.map(x=>({...x})));setReason('');setMessage(`Koreksi berhasil disimpan untuk ${data??payload.length} santri. Riwayat audit dicatat oleh RPC.`);setBusy(false)
 }
 return <section style={{marginTop:20,color:'#26352D'}}>
  <header style={{background:'linear-gradient(135deg,#075D39,#087447)',color:'#fff',padding:18,borderRadius:15,marginBottom:14}}>
   <div style={{fontSize:11,fontWeight:800,color:'#F3DFA8',letterSpacing:1}}>ADMINISTRASI SANTRI</div><h2 style={{fontSize:21,margin:'5px 0'}}>Riwayat Absensi Santri</h2><p style={{fontSize:13,margin:0,color:'#E2F1E8'}}>Lihat seluruh sesi dan koreksi status maupun catatan santri.</p>
  </header>
  {error&&<p role="alert" style={{background:'#FFF1EF',color:'#9B332A',padding:11,borderRadius:9,fontSize:13}}>{error}</p>}
  {message&&<p role="status" style={{background:'#EAF5ED',color:'#17613D',padding:11,borderRadius:9,fontSize:13}}>{message}</p>}
  <section style={{background:'#fff',border:'1px solid #E1EAE3',borderRadius:13,padding:14,marginBottom:13}}>
   <h3 style={{fontSize:15,color:'#174B35',margin:'0 0 10px'}}>Filter riwayat</h3>
   <label style={{fontSize:11,fontWeight:700}}>Tahun akademik</label><select value={year} onChange={e=>setYear(e.target.value)} style={{...field,margin:'5px 0 9px'}}><option value="">Semua tahun akademik</option>{years.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
   <label style={{fontSize:11,fontWeight:700}}>Kelas</label><select value={classId} onChange={e=>setClassId(e.target.value)} style={{...field,margin:'5px 0 9px'}}><option value="">Semua kelas</option>{classes.map(x=><option key={x.id} value={x.id}>{x.class_name}</option>)}</select>
   <label style={{fontSize:11,fontWeight:700}}>Mata pelajaran</label><select value={subjectId} onChange={e=>setSubjectId(e.target.value)} style={{...field,margin:'5px 0 9px'}}><option value="">Semua mata pelajaran</option>{subjects.filter(x=>!classId||x.class_id===classId).map(x=><option key={x.id} value={x.id}>{x.subject_name_snapshot}</option>)}</select>
   <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}><div><label style={{fontSize:11,fontWeight:700}}>Dari tanggal</label><input type="date" value={from} onChange={e=>setFrom(e.target.value)} style={{...field,marginTop:5}}/></div><div><label style={{fontSize:11,fontWeight:700}}>Sampai tanggal</label><input type="date" value={to} onChange={e=>setTo(e.target.value)} style={{...field,marginTop:5}}/></div></div>
   <button onClick={()=>void loadSessions()} disabled={busy} style={{...btn,width:'100%',marginTop:11}}>Terapkan / Muat Ulang</button>
  </section>
  <section style={{display:'grid',gap:8}}>
   <div style={{fontSize:12,color:'#68796F'}}>{visible.length} sesi ditemukan (termasuk sesi lama/ditutup sesuai akses RLS).</div>
   {visible.map(s=><button key={s.id} onClick={()=>void openSession(s)} style={{textAlign:'left',padding:12,border:'1px solid #DCE8DF',borderRadius:10,background:selected?.id===s.id?'#EDF6EF':'#fff',cursor:'pointer',color:'#26352D'}}>
    <strong style={{display:'block',color:'#174B35'}}>{s.class_name} · {s.subject_name}</strong><span style={{fontSize:12,color:'#68796F'}}>{s.meeting_date} · {s.status==='closed'?'Ditutup':s.status}</span>
   </button>)}
   {!visible.length&&<p style={{fontSize:13,color:'#718078'}}>Tidak ada sesi sesuai filter atau data tidak tersedia melalui kebijakan akses.</p>}
  </section>
  {selected&&<section style={{background:'#fff',border:'1px solid #E1EAE3',borderRadius:13,padding:14,marginTop:15}}>
   <h3 style={{fontSize:16,color:'#174B35',margin:'0 0 4px'}}>Detail: {selected.class_name} · {selected.subject_name}</h3><p style={{fontSize:12,color:'#718078',margin:'0 0 12px'}}>{selected.meeting_date} · {records.length} santri</p>
   {records.map((x,i)=><article key={x.student_id} style={{border:'1px solid #E1EAE3',borderRadius:10,padding:10,marginBottom:9}}>
    <strong style={{fontSize:13}}>{i+1}. {x.full_name}</strong><div style={{fontSize:11,color:'#87948C',margin:'3px 0 7px'}}>{x.student_number}</div>
    <select value={x.attendance_status} onChange={e=>update(x.student_id,{attendance_status:e.target.value as Status})} style={{...field,marginBottom:7}}>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
    <input value={x.individual_note} onChange={e=>update(x.student_id,{individual_note:e.target.value})} placeholder="Catatan santri (opsional)" style={field}/>
   </article>)}
   {changed.length>0&&<div style={{marginTop:12}}><label style={{fontSize:12,fontWeight:700}}>Alasan koreksi wajib diisi</label><textarea rows={3} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Tuliskan alasan perubahan status atau catatan..." style={{...field,marginTop:5,resize:'vertical'}}/><button disabled={busy} onClick={()=>void save()} style={{...btn,width:'100%',marginTop:10}}>{busy?'Menyimpan...':`Simpan ${changed.length} Koreksi`}</button></div>}
   {changed.length===0&&<p style={{fontSize:12,color:'#718078'}}>Tidak ada perubahan. Ubah status atau catatan untuk melakukan koreksi.</p>}
  </section>}
 </section>
}
