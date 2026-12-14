import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './services/supabase'

type Schedule = {
  id: string; class_subject_id: string; teacher_id: string; day_of_week: number
  start_time: string; end_time: string; effective_from: string; effective_until: string | null
  is_active: boolean; class_name: string; subject_name: string
  replacement_assignment_id?: string | null; original_teacher_id?: string | null
}
type Status = 'present' | 'permission' | 'sick' | 'alpha'
type Entry = { student_id: string; student_number: string; full_name: string; attendance_status: Status | ''; individual_note: string }
type SessionRow = { id: string; meeting_date: string; teacher_id: string; status: string; student_class_teaching_schedule_id: string | null; class_subject_schedule_id: string | null; replacement_assignment_id: string | null; started_at: string; closed_at: string | null }
const labels: Record<Status, string> = { present: 'Hadir', permission: 'Izin', sick: 'Sakit', alpha: 'Alpha' }
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid #D7E3DA', borderRadius: 9, padding: '10px 11px', background: '#fff', color: '#26352D', fontSize: 14 }
const primary: React.CSSProperties = { border: 0, borderRadius: 9, padding: '11px 15px', background: '#087447', color: '#fff', fontWeight: 700, cursor: 'pointer' }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
const weekday = (s: string) => new Date(`${s}T12:00:00`).getDay() || 7
const time = (s: string) => s?.slice(0,5) ?? ''

export default function StudentAttendance() {
  const [tab, setTab] = useState<'new'|'history'>('new')
  const [userId, setUserId] = useState('')
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [selected, setSelected] = useState('')
  const [date, setDate] = useState(today())
  const [entries, setEntries] = useState<Entry[]>([])
  const [sessionId, setSessionId] = useState('')
  const [original, setOriginal] = useState<Entry[]>([])
  const [history, setHistory] = useState<(SessionRow & { class_name: string; subject_name: string })[]>([])
  const [historyDate, setHistoryDate] = useState('')
  const [historyClass, setHistoryClass] = useState('')
  const [historySubject, setHistorySubject] = useState('')
  const [classes, setClasses] = useState<string[]>([])
  const [subjects, setSubjects] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editingHistory, setEditingHistory] = useState(false)

  const daySchedules = useMemo(() => schedules.filter(s => s.day_of_week === weekday(date) && s.is_active && s.effective_from <= date && (!s.effective_until || s.effective_until >= date)), [schedules,date])
  const chosen = schedules.find(s => s.id === selected)
  const changed = (a: Entry[], b: Entry[]) => a.some(x => { const y=b.find(z=>z.student_id===x.student_id); return !y || x.attendance_status!==y.attendance_status || x.individual_note!==y.individual_note })

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) { setError('Sesi login tidak ditemukan.'); return }
      setUserId(auth.user.id)
      await loadSchedules(auth.user.id, date)
      await loadHistory()
    })()
  }, [])

  async function mapSchedules(raw: any[]): Promise<Schedule[]> {
    if (!raw.length) return []
    const subjectIds = [...new Set(raw.map(x=>x.class_subject_id).filter(Boolean))]
    const { data: subs } = await supabase.from('class_subjects').select('id,class_id,subject_name_snapshot,is_active').in('id',subjectIds)
    const classIds = [...new Set((subs??[]).map(x=>x.class_id))]
    const { data: cls } = classIds.length ? await supabase.from('student_classes').select('id,class_name,is_active').in('id',classIds) : {data:[] as any[]}
    const sm = new Map((subs??[]).map(x=>[x.id,x])), cm = new Map((cls??[]).map(x=>[x.id,x]))
    return raw.flatMap(x => { const sub=sm.get(x.class_subject_id), c=sub?cm.get(sub.class_id):null; return sub&&c ? [{...x,class_name:c.class_name,subject_name:sub.subject_name_snapshot}] : [] })
  }

  async function loadSchedules(uid: string, forDate: string) {
    setLoading(true); setError('')
    const { data: own, error: ownErr } = await supabase.from('student_class_teaching_schedules')
      .select('id,class_subject_id,teacher_id,day_of_week,start_time,end_time,effective_from,effective_until,is_active')
      .eq('teacher_id',uid).order('day_of_week').order('start_time')
    if (ownErr) { setError(`Gagal memuat jadwal: ${ownErr.message}`); setLoading(false); return }
    const { data: replacement, error: replErr } = await supabase.rpc('get_my_replacement_class_schedules_v1',{p_meeting_date:forDate})
    if (replErr) { setError(`Gagal memuat jadwal pengganti: ${replErr.message}`); setLoading(false); return }
    const merged = [...(own??[]), ...(replacement??[])]
    const mapped = await mapSchedules(merged)
    const unique = Array.from(new Map(mapped.map(x=>[`${x.id}:${x.replacement_assignment_id??'own'}`,x])).values())
    setSchedules(unique); setLoading(false)
  }

  async function loadHistory() {
    const { data, error: e } = await supabase.from('student_attendance_sessions')
      .select('id,meeting_date,teacher_id,status,student_class_teaching_schedule_id,class_subject_schedule_id,replacement_assignment_id,started_at,closed_at')
      .order('meeting_date',{ascending:false}).limit(500)
    if (e) { setError(`Gagal memuat riwayat: ${e.message}`); return }
    const rows = data??[]
    const classScheduleIds = [...new Set(rows.map(x=>x.student_class_teaching_schedule_id).filter(Boolean))]
    const legacyIds = [...new Set(rows.map(x=>x.class_subject_schedule_id).filter(Boolean))]
    const [{data:cs},{data:legacy}] = await Promise.all([
      classScheduleIds.length ? supabase.from('student_class_teaching_schedules').select('id,class_subject_id').in('id',classScheduleIds as string[]) : Promise.resolve({data:[] as any[]}),
      legacyIds.length ? supabase.from('class_subject_schedules').select('id,class_subject_id').in('id',legacyIds as string[]) : Promise.resolve({data:[] as any[]})
    ])
    const scheduleMap = new Map([...(cs??[]),...(legacy??[])].map(x=>[x.id,x.class_subject_id]))
    const subIds = [...new Set([...scheduleMap.values()])]
    const {data:subs} = subIds.length ? await supabase.from('class_subjects').select('id,class_id,subject_name_snapshot').in('id',subIds) : {data:[] as any[]}
    const classIds = [...new Set((subs??[]).map(x=>x.class_id))]
    const {data:cls} = classIds.length ? await supabase.from('student_classes').select('id,class_name').in('id',classIds) : {data:[] as any[]}
    const subMap=new Map((subs??[]).map(x=>[x.id,x])), classMap=new Map((cls??[]).map(x=>[x.id,x]))
    const mapped=rows.map(x=>{const sub=subMap.get(scheduleMap.get(x.student_class_teaching_schedule_id??x.class_subject_schedule_id??'')??'');const c=sub?classMap.get(sub.class_id):null;return {...x,class_name:c?.class_name??'Kelas tidak tersedia',subject_name:sub?.subject_name_snapshot??'Mata pelajaran tidak tersedia'}})
    setHistory(mapped); setClasses([...new Set(mapped.map(x=>x.class_name))].sort()); setSubjects([...new Set(mapped.map(x=>x.subject_name))].sort())
  }

  async function openNew(schedule?: Schedule) {
    const activeSchedule = schedule ?? chosen
    if (!activeSchedule) { setError('Pilih jadwal terlebih dahulu.'); return }
    setBusy(true); setError(''); setMessage(''); setReason('')
    const {data:opened,error:e}=await supabase.rpc('open_student_class_attendance_session_v1',{
      p_student_class_teaching_schedule_id:activeSchedule.id,p_meeting_date:date,p_replacement_assignment_id:activeSchedule.replacement_assignment_id??null
    })
    if(e){setError(`Tidak dapat membuka absensi: ${e.message}`);setBusy(false);return}
    const {data:roster,error:r}=await supabase.rpc('get_student_class_attendance_roster_v1',{p_student_class_teaching_schedule_id:activeSchedule.id,p_meeting_date:date})
    if(r){setError(`Gagal mengambil daftar santri: ${r.message}`);setBusy(false);return}
    const sid=(roster??[]).find((x:any)=>x.session_id)?.session_id??opened
    const list=(roster??[]).map((x:any)=>({student_id:x.student_id,student_number:x.student_number,full_name:x.full_name,attendance_status:x.attendance_status??'',individual_note:x.individual_note??''}))
    setSessionId(sid);setEntries(list);setOriginal(list.map((x:Entry)=>({...x})));setEditingHistory(false)
    setMessage(`Daftar santri dimuat: ${list.length} santri.`);setBusy(false)
  }

  async function openHistorySession(row: SessionRow & {class_name:string;subject_name:string}) {
    setBusy(true);setError('');setMessage('');setReason('')
    const {data:records,error:e}=await supabase.from('student_attendance_records').select('student_id,attendance_status,individual_note').eq('session_id',row.id)
    if(e){setError(`Gagal membaca detail absensi: ${e.message}`);setBusy(false);return}
    const ids=(records??[]).map(x=>x.student_id)
    const {data:students,error:se}=ids.length?await supabase.from('students').select('id,student_number,full_name').in('id',ids):{data:[] as any[],error:null}
    if(se){setError(`Gagal membaca data santri: ${se.message}`);setBusy(false);return}
    const sm=new Map((students??[]).map(x=>[x.id,x]))
    const list=(records??[]).flatMap(x=>{const s=sm.get(x.student_id);return s?[{student_id:s.id,student_number:s.student_number,full_name:s.full_name,attendance_status:x.attendance_status as Status,individual_note:x.individual_note??''}]:[]})
    setSessionId(row.id);setEntries(list);setOriginal(list.map(x=>({...x})));setEditingHistory(true);setTab('history');setBusy(false)
  }

  async function save() {
    if(!sessionId||!entries.length){setError('Belum ada daftar santri.');return}
    if(entries.some(x=>!x.attendance_status)){setError('Lengkapi status kehadiran seluruh santri.');return}
    const hasSavedAttendance = original.some(x => !!x.attendance_status)
    const isCorrection = editingHistory || (hasSavedAttendance && changed(entries, original))
    if(isCorrection&&!reason.trim()){setError('Alasan koreksi wajib diisi.');return}
    setBusy(true);setError('');setMessage('')
    const records=entries.filter(x=>!original.length||!original.some(y=>y.student_id===x.student_id)||x.attendance_status!==original.find(y=>y.student_id===x.student_id)?.attendance_status||x.individual_note!==original.find(y=>y.student_id===x.student_id)?.individual_note)
      .map(x=>({student_id:x.student_id,attendance_status:x.attendance_status,individual_note:x.individual_note.trim()||null}))
    if(!records.length){setMessage('Data absensi kelas ini sudah tersimpan. Tidak ada perubahan baru yang perlu dikirim.');setBusy(false);return}
    const {data,error:e}=await supabase.rpc('save_student_attendance_v1',{p_session_id:sessionId,p_records:records,p_correction_reason:isCorrection?reason.trim():null})
    if(e){setError(`Gagal menyimpan: ${e.message}`);setBusy(false);return}
    setOriginal(entries.map(x=>({...x})));setReason('');setMessage(`${isCorrection?'Koreksi absensi berhasil disimpan.':'Absensi berhasil disimpan.'} ${data??records.length} data santri tersimpan.`)
    await loadHistory();setBusy(false)
  }

  const filteredHistory=history.filter(x=>(!historyDate||x.meeting_date===historyDate)&&(!historyClass||x.class_name===historyClass)&&(!historySubject||x.subject_name===historySubject))
  const update=(id:string,patch:Partial<Entry>)=>setEntries(prev=>prev.map(x=>x.student_id===id?{...x,...patch}:x))

  return <section style={{marginTop:20,color:'#26352D'}}>
    <header style={{background:'linear-gradient(135deg,#075D39,#087447)',color:'#fff',borderRadius:16,padding:'19px 17px',marginBottom:14}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:1,color:'#F3DFA8'}}>KEGIATAN PEMBELAJARAN</div>
      <h2 style={{margin:'5px 0',fontSize:22}}>Absensi Santri</h2>
      <p style={{margin:0,fontSize:13,color:'#E2F1E8'}}>Pencatatan dan koreksi riwayat kehadiran kelas.</p>
    </header>
    <div style={{display:'flex',gap:8,marginBottom:14}}>
      <button onClick={()=>{setTab('new');setEntries([]);setSessionId('');setMessage('');setError('')}} style={{...primary,flex:1,background:tab==='new'?'#087447':'#EAF3ED',color:tab==='new'?'white':'#087447'}}>Absensi Baru</button>
      <button onClick={()=>{setTab('history');void loadHistory()}} style={{...primary,flex:1,background:tab==='history'?'#087447':'#EAF3ED',color:tab==='history'?'white':'#087447'}}>Riwayat Absensi</button>
    </div>
    {message&&<p role="status" style={{background:'#EAF5ED',color:'#17613D',padding:11,borderRadius:9,fontSize:13}}>{message}</p>}
    {error&&<p role="alert" style={{background:'#FFF1EF',color:'#9B332A',padding:11,borderRadius:9,fontSize:13}}>{error}</p>}
    {tab==='new'&&<section style={{background:'#fff',border:'1px solid #E1EAE3',borderRadius:14,padding:15}}>
      <label style={{fontSize:12,fontWeight:700}}>Tanggal pertemuan</label>
      <input type="date" value={date} max={today()} onChange={async e=>{setDate(e.target.value);setEntries([]);setSessionId('');setSelected('');await loadSchedules(userId,e.target.value)}} style={{...input,marginTop:6,marginBottom:12}}/>
      <label style={{fontSize:12,fontWeight:700}}>Jadwal mengajar / penugasan pengganti</label>
      {loading?<p>Memuat jadwal...</p>:daySchedules.length===0?<p style={{fontSize:13,color:'#9B332A'}}>Tidak ada jadwal atau penugasan pengganti pada tanggal tersebut.</p>:
        <select value={selected} onChange={e=>setSelected(e.target.value)} style={{...input,marginTop:6}}>
          <option value="">Pilih kelas dan mata pelajaran</option>
          {daySchedules.map(s=><option key={`${s.id}-${s.replacement_assignment_id??'own'}`} value={`${s.id}|${s.replacement_assignment_id??''}`}>{s.class_name} · {s.subject_name} · {time(s.start_time)}–{time(s.end_time)}{s.replacement_assignment_id?' (Pengganti)':''}</option>)}
        </select>}
      <button disabled={busy||!selected} onClick={()=>{const [id,repl]=selected.split('|');const s=daySchedules.find(x=>x.id===id&&((x.replacement_assignment_id??'')===repl));if(s){setSchedules(prev=>prev.map(x=>x.id===s.id?{...s}:x));setSelected(s.id);void openNew(s)}}} style={{...primary,width:'100%',marginTop:13,opacity:busy||!selected?.includes('|')?0.55:1}}>{busy?'Memuat...':'Mulai / Buka Absensi'}</button>
      {entries.length>0&&<Roster entries={entries} update={update} save={save} busy={busy} reason={reason} setReason={setReason} correction={editingHistory || (original.some(x => !!x.attendance_status) && changed(entries, original))}/>}
    </section>}
    {tab==='history'&&<section style={{background:'#fff',border:'1px solid #E1EAE3',borderRadius:14,padding:14}}>
      <div style={{display:'grid',gap:8,gridTemplateColumns:'1fr 1fr'}}>
        <input type="date" value={historyDate} onChange={e=>setHistoryDate(e.target.value)} style={input}/>
        <select value={historyClass} onChange={e=>setHistoryClass(e.target.value)} style={input}><option value="">Semua kelas</option>{classes.map(x=><option key={x}>{x}</option>)}</select>
      </div>
      <select value={historySubject} onChange={e=>setHistorySubject(e.target.value)} style={{...input,marginTop:8}}><option value="">Semua mata pelajaran</option>{subjects.map(x=><option key={x}>{x}</option>)}</select>
      <button onClick={()=>void loadHistory()} style={{...primary,width:'100%',marginTop:9}}>Muat Ulang Riwayat</button>
      <div style={{display:'grid',gap:9,marginTop:13}}>
        {filteredHistory.map(x=><button key={x.id} onClick={()=>void openHistorySession(x)} style={{textAlign:'left',background:'#F8FBF8',border:'1px solid #DCE8DF',borderRadius:10,padding:12,cursor:'pointer',color:'#26352D'}}>
          <strong style={{display:'block',color:'#174B35'}}>{x.class_name} · {x.subject_name}</strong>
          <span style={{fontSize:12,color:'#68796F'}}>{x.meeting_date} · {x.status==='closed'?'Ditutup':'Sesi '+x.status}</span>
          <span style={{display:'block',fontSize:12,color:'#087447',marginTop:5}}>Buka detail / koreksi →</span>
        </button>)}
        {filteredHistory.length===0&&<p style={{fontSize:13,color:'#718078'}}>Tidak ada riwayat yang sesuai filter.</p>}
      </div>
      {editingHistory&&entries.length>=0&&<div style={{marginTop:16}}>
        <h3 style={{fontSize:16,color:'#174B35'}}>Koreksi absensi · {entries.length} santri</h3>
        <Roster entries={entries} update={update} save={save} busy={busy} reason={reason} setReason={setReason} correction/>
      </div>}
    </section>}
  </section>
}

function Roster({entries,update,save,busy,reason,setReason,correction}:{entries:Entry[];update:(id:string,p:Partial<Entry>)=>void;save:()=>void;busy:boolean;reason:string;setReason:(s:string)=>void;correction:boolean}) {
  const missing = entries.filter(x => !x.attendance_status)
  const firstMissingRef = useRef<HTMLElementTagNameMap['article'] | null>(null)

  return <div style={{marginTop:16}}>
    <div style={{fontSize:12,color:'#52645A',marginBottom:9,fontWeight:700}}>
      Status absensi: {entries.length - missing.length} dari {entries.length} santri sudah diisi
    </div>
    <div style={{height:7,background:'#E8EFEA',borderRadius:99,overflow:'hidden',marginBottom:13}}>
      <div style={{height:'100%',width:`${entries.length ? ((entries.length-missing.length)/entries.length)*100 : 0}%`,background:'#087447',transition:'width .2s'}}/>
    </div>
    {entries.map((x,i)=>{
      const isMissing = !x.attendance_status
      return <article
        key={x.student_id}
        ref={isMissing && missing[0]?.student_id===x.student_id ? firstMissingRef : undefined}
        style={{border:isMissing?'1px solid #D97706':'1px solid #E1EAE3',background:isMissing?'#FFFBEB':'#fff',borderRadius:10,padding:11,marginBottom:9}}
      >
        <strong style={{fontSize:13,color:'#26352D'}}>{i+1}. {x.full_name}</strong>
        <div style={{fontSize:11,color:'#87948C',margin:'3px 0 8px'}}>{x.student_number}</div>
        {isMissing&&<div style={{fontSize:11,color:'#A65A00',fontWeight:700,marginBottom:6}}>Status belum diisi</div>}
        <select value={x.attendance_status} onChange={e=>update(x.student_id,{attendance_status:e.target.value as Entry['attendance_status']})} style={{...input,marginBottom:7,borderColor:isMissing?'#D97706':'#D7E3DA'}}>
          <option value="">Pilih status</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}
        </select>
        <input value={x.individual_note} onChange={e=>update(x.student_id,{individual_note:e.target.value})} placeholder="Catatan (opsional)" style={input}/>
      </article>
    })}
    {correction&&<div style={{margin:'12px 0'}}>
      <label style={{display:'block',fontSize:12,fontWeight:700,marginBottom:5}}>Alasan koreksi (wajib)</label>
      <textarea value={reason} onChange={e=>setReason(e.target.value)} placeholder="Jelaskan alasan perubahan data absensi..." rows={3} style={{...input,resize:'vertical'}}/>
    </div>}
    <button disabled={busy||entries.length===0||missing.length>0} onClick={save} style={{...primary,width:'100%',opacity:busy||!entries.length||missing.length>0?0.55:1}}>
      {busy?'Menyimpan...':missing.length>0?'Lengkapi Absensi Terlebih Dahulu':'Simpan Absensi / Koreksi'}
    </button>
    {missing.length>0&&<div role="alert" style={{marginTop:11,padding:12,border:'1px solid #F2C078',background:'#FFFBEB',borderRadius:10,color:'#854D0E'}}>
      <strong style={{display:'block',fontSize:13}}>Absensi belum lengkap: {missing.length} santri</strong>
      <div style={{fontSize:12,lineHeight:1.6,marginTop:5}}>{missing.map(x=>x.full_name).join(', ')}</div>
      <button type="button" onClick={()=>firstMissingRef.current?.scrollIntoView({behavior:'smooth',block:'center'})} style={{...primary,background:'#A65A00',width:'100%',marginTop:10}}>
        Kembali ke santri yang belum diabsen
      </button>
    </div>}
  </div>
}
