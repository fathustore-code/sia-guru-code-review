import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from './services/supabase';

type GlobalRate = {
  id: string;
  rate_amount: number;
  effective_from: string;
  effective_until: string | null;
  notes: string | null;
  created_at: string;
};

type TeacherRate = {
  id: string;
  teacher_id: string;
  rate_amount: number;
  effective_from: string;
  effective_until: string | null;
  notes: string | null;
  created_at: string;
};

type Teacher = {
  id: string;
  full_name: string;
};

type Tab = 'global' | 'special';

const card: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #E3EBE5',
  borderRadius: 15,
  padding: 16,
  boxShadow: '0 3px 12px rgba(25,65,42,.035)',
};

const field: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '11px 12px',
  borderRadius: 9,
  border: '1px solid #CBD8CF',
  background: '#fff',
  color: '#26352D',
  fontSize: 14,
  marginTop: 6,
};

const label: React.CSSProperties = {
  display: 'block',
  color: '#40564A',
  fontWeight: 700,
  fontSize: 13,
};

const primaryButton: React.CSSProperties = {
  border: 0,
  borderRadius: 9,
  padding: '11px 15px',
  background: '#087447',
  color: '#fff',
  fontWeight: 700,
  cursor: 'pointer',
  fontSize: 13,
};

const secondaryButton: React.CSSProperties = {
  border: '1px solid #D5E1D8',
  borderRadius: 9,
  padding: '10px 13px',
  background: '#fff',
  color: '#174B35',
  fontWeight: 700,
  cursor: 'pointer',
  fontSize: 13,
};

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

function nextMonthStart() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
}

function formatDate(value: string | null) {
  if (!value) return 'Masih berlaku';
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

function statusPill(active: boolean) {
  return {
    display: 'inline-block',
    borderRadius: 20,
    padding: '4px 9px',
    fontSize: 10,
    fontWeight: 800,
    background: active ? '#EAF3ED' : '#F1F4F2',
    color: active ? '#17643D' : '#718078',
    letterSpacing: '.04em',
  } as React.CSSProperties;
}

export default function HonorRateManagement() {
  const [tab, setTab] = useState<Tab>('global');
  const [globalRates, setGlobalRates] = useState<GlobalRate[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [teacherRates, setTeacherRates] = useState<TeacherRate[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [globalAmount, setGlobalAmount] = useState('100000');
  const [globalDate, setGlobalDate] = useState(nextMonthStart());
  const [globalNotes, setGlobalNotes] = useState('');
  const [specialAmount, setSpecialAmount] = useState('150000');
  const [specialDate, setSpecialDate] = useState(nextMonthStart());
  const [specialNotes, setSpecialNotes] = useState('');
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setErrorMessage('');

    const [
      { data: globalData, error: globalError },
      { data: teacherData, error: teacherError },
    ] = await Promise.all([
      supabase
        .from('honor_rate_history')
        .select('id, rate_amount, effective_from, effective_until, notes, created_at')
        .order('effective_from', { ascending: false }),
      supabase.from('teachers').select('id'),
    ]);

    if (globalError) setErrorMessage(`Gagal memuat tarif umum: ${globalError.message}`);
    else setGlobalRates((globalData || []) as GlobalRate[]);

    if (teacherError) {
      setErrorMessage(`Gagal memuat daftar guru: ${teacherError.message}`);
      setTeachers([]);
    } else {
      const ids = (teacherData || []).map((item) => item.id);
      if (ids.length) {
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('id, full_name')
          .in('id', ids)
          .order('full_name', { ascending: true });

        if (userError) {
          setErrorMessage(`Gagal memuat nama guru: ${userError.message}`);
          setTeachers([]);
        } else {
          const list = (teacherData || [])
            .map((item) => ({
              id: item.id,
              full_name:
                userData?.find((user) => user.id === item.id)?.full_name ||
                'Nama tidak tersedia',
            }))
            .sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'));
          setTeachers(list);
          setSelectedTeacherId((current) => current || list[0]?.id || '');
        }
      } else {
        setTeachers([]);
        setSelectedTeacherId('');
      }
    }

    setLoading(false);
  }

  async function loadTeacherRates(teacherId: string) {
    if (!teacherId) {
      setTeacherRates([]);
      return;
    }

    const { data, error } = await supabase
      .from('teacher_honor_rate_history')
      .select('id, teacher_id, rate_amount, effective_from, effective_until, notes, created_at')
      .eq('teacher_id', teacherId)
      .order('effective_from', { ascending: false });

    if (error) {
      setErrorMessage(`Gagal memuat riwayat tarif khusus: ${error.message}`);
      setTeacherRates([]);
    } else {
      setTeacherRates((data || []) as TeacherRate[]);
    }
  }

  useEffect(() => {
    if (selectedTeacherId) void loadTeacherRates(selectedTeacherId);
  }, [selectedTeacherId]);

  async function saveGlobalRate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setErrorMessage('');

    const amount = Number(globalAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorMessage('Nominal tarif umum harus lebih besar dari nol.');
      return;
    }
    if (!globalDate) {
      setErrorMessage('Tanggal mulai berlaku wajib diisi.');
      return;
    }

    setSaving(true);
    const { error } = await supabase.rpc('set_honor_rate', {
      p_rate_amount: amount,
      p_effective_from: globalDate,
      p_notes: globalNotes.trim() || null,
    });

    if (error) {
      setErrorMessage(`Gagal menyimpan tarif umum: ${error.message}`);
    } else {
      setMessage('Tarif umum berhasil disimpan dan riwayatnya diperbarui.');
      setGlobalNotes('');
      await loadAll();
    }
    setSaving(false);
  }

  async function saveSpecialRate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setErrorMessage('');

    const amount = Number(specialAmount);
    if (!selectedTeacherId) {
      setErrorMessage('Pilih guru terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorMessage('Nominal tarif khusus harus lebih besar dari nol.');
      return;
    }
    if (!specialDate) {
      setErrorMessage('Tanggal mulai berlaku wajib diisi.');
      return;
    }

    const teacherName =
      teachers.find((teacher) => teacher.id === selectedTeacherId)?.full_name ||
      'guru terpilih';

    if (
      !window.confirm(
        `Simpan tarif khusus ${money(amount)} untuk ${teacherName}, mulai ${formatDate(specialDate)}?`
      )
    ) {
      return;
    }

    setSaving(true);
    const { error } = await supabase.rpc('set_teacher_honor_rate', {
      p_teacher_id: selectedTeacherId,
      p_rate_amount: amount,
      p_effective_from: specialDate,
      p_notes: specialNotes.trim() || null,
    });

    if (error) {
      setErrorMessage(`Gagal menyimpan tarif khusus: ${error.message}`);
    } else {
      setMessage(`Tarif khusus ${teacherName} berhasil disimpan.`);
      setSpecialNotes('');
      await loadTeacherRates(selectedTeacherId);
    }
    setSaving(false);
  }

  const selectedTeacher = teachers.find(
    (teacher) => teacher.id === selectedTeacherId
  );

  const activeGlobalRate = useMemo(
    () => globalRates.find((rate) => !rate.effective_until) || globalRates[0],
    [globalRates]
  );

  const activeTeacherRate = useMemo(
    () => teacherRates.find((rate) => !rate.effective_until),
    [teacherRates]
  );

  return (
    <section style={{ marginTop: 18, paddingBottom: 24, color: '#17352A' }}>
      <div
        style={{
          background: 'linear-gradient(135deg, #075D39 0%, #087447 68%, #0B8050 100%)',
          color: '#fff',
          padding: '19px 18px',
          borderRadius: 16,
          border: '1px solid rgba(201, 161, 59, 0.55)',
          boxShadow: '0 6px 18px rgba(8, 116, 71, 0.12)',
          marginBottom: 14,
        }}
      >
        <div style={{ color: '#F3DFA8', fontSize: 10, fontWeight: 800, letterSpacing: 1.1 }}>
          KEPEGAWAIAN & OPERASIONAL
        </div>
        <h2 style={{ color: '#fff', fontSize: 20, margin: '5px 0 4px' }}>
          Pengaturan Honor Guru
        </h2>
        <p style={{ color: '#E2F1E8', fontSize: 12, lineHeight: 1.55, margin: 0 }}>
          Kelola tarif honor umum dan tarif khusus setiap guru beserta riwayat tanggal berlakunya.
        </p>
      </div>

      {message && (
        <div
          role="status"
          style={{
            ...card,
            marginBottom: 12,
            background: '#EDF8F0',
            color: '#17643D',
            borderColor: '#CDE8D5',
            fontSize: 13,
          }}
        >
          {message}
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          style={{
            ...card,
            marginBottom: 12,
            background: '#FFF1EF',
            color: '#A33A32',
            borderColor: '#F0D0CB',
            fontSize: 13,
          }}
        >
          {errorMessage}
        </div>
      )}

      <div
        style={{
          ...card,
          padding: 7,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 7,
          marginBottom: 14,
        }}
      >
        <button
          type="button"
          onClick={() => {
            setTab('global');
            setMessage('');
            setErrorMessage('');
          }}
          style={{
            ...secondaryButton,
            background: tab === 'global' ? '#EAF3ED' : '#fff',
            borderColor: tab === 'global' ? '#A9CDB5' : '#D5E1D8',
            color: tab === 'global' ? '#075D39' : '#64746A',
          }}
        >
          Tarif Umum
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('special');
            setMessage('');
            setErrorMessage('');
          }}
          style={{
            ...secondaryButton,
            background: tab === 'special' ? '#EAF3ED' : '#fff',
            borderColor: tab === 'special' ? '#A9CDB5' : '#D5E1D8',
            color: tab === 'special' ? '#075D39' : '#64746A',
          }}
        >
          Tarif Khusus Guru
        </button>
      </div>

      {loading ? (
        <div style={{ ...card, color: '#718078', fontSize: 13 }}>
          Memuat data tarif honor...
        </div>
      ) : tab === 'global' ? (
        <>
          <div
            style={{
              ...card,
              background: '#F4F8F5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 14,
            }}
          >
            <div>
              <div style={{ color: '#718078', fontSize: 11, fontWeight: 700 }}>
                TARIF UMUM YANG TERCATAT TERKINI
              </div>
              <div style={{ color: '#075D39', fontSize: 22, fontWeight: 800, marginTop: 3 }}>
                {activeGlobalRate ? money(activeGlobalRate.rate_amount) : 'Belum tersedia'}
              </div>
              <div style={{ color: '#718078', fontSize: 11, marginTop: 2 }}>
                Berlaku sejak {activeGlobalRate ? formatDate(activeGlobalRate.effective_from) : '—'}
              </div>
            </div>
            <span style={statusPill(Boolean(activeGlobalRate && !activeGlobalRate.effective_until))}>
              TARIF UMUM
            </span>
          </div>

          <form onSubmit={saveGlobalRate} style={{ ...card, display: 'grid', gap: 14 }}>
            <div>
              <h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 4px' }}>
                Ubah Tarif Umum
              </h3>
              <p style={{ color: '#718078', fontSize: 12, margin: 0 }}>
                Tarif ini menjadi dasar honor guru yang tidak memiliki tarif khusus.
              </p>
            </div>
            <div>
              <label style={label}>Nominal honor per sesi (Rp)</label>
              <input
                type="number"
                min="1"
                step="1000"
                value={globalAmount}
                onChange={(event) => setGlobalAmount(event.target.value)}
                style={field}
                required
              />
            </div>
            <div>
              <label style={label}>Tanggal mulai berlaku</label>
              <input
                type="date"
                value={globalDate}
                min={nextMonthStart()}
                onChange={(event) => setGlobalDate(event.target.value)}
                style={field}
                required
              />
            </div>
            <div>
              <label style={label}>Catatan perubahan (opsional)</label>
              <textarea
                rows={2}
                value={globalNotes}
                onChange={(event) => setGlobalNotes(event.target.value)}
                placeholder="Contoh: Penyesuaian kebijakan honor semester..."
                style={{ ...field, resize: 'vertical' }}
              />
            </div>
            <button type="submit" disabled={saving} style={{ ...primaryButton, opacity: saving ? 0.65 : 1 }}>
              {saving ? 'Menyimpan...' : 'Simpan Tarif Umum'}
            </button>
          </form>

          <div style={{ ...card, marginTop: 14 }}>
            <h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 10px' }}>
              Riwayat Tarif Umum
            </h3>
            {globalRates.length === 0 ? (
              <p style={{ color: '#718078', fontSize: 12, margin: 0 }}>Belum ada riwayat tarif.</p>
            ) : (
              <div style={{ display: 'grid', gap: 9 }}>
                {globalRates.map((rate) => (
                  <div
                    key={rate.id}
                    style={{
                      padding: 12,
                      border: '1px solid #E8EFEA',
                      borderRadius: 10,
                      background: '#FCFDFC',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ color: '#075D39', fontSize: 15 }}>{money(rate.rate_amount)}</strong>
                      <span style={statusPill(!rate.effective_until)}>
                        {rate.effective_until ? 'RIWAYAT' : 'BERLAKU'}
                      </span>
                    </div>
                    <div style={{ color: '#64746A', fontSize: 11, marginTop: 5 }}>
                      {formatDate(rate.effective_from)} – {formatDate(rate.effective_until)}
                    </div>
                    {rate.notes && (
                      <div style={{ color: '#718078', fontSize: 11, marginTop: 5 }}>{rate.notes}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div style={{ ...card, display: 'grid', gap: 13 }}>
            <div>
              <h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 4px' }}>
                Pengaturan Tarif Khusus
              </h3>
              <p style={{ color: '#718078', fontSize: 12, margin: 0, lineHeight: 1.5 }}>
                Tarif mengikuti guru penerima honor, termasuk ketika guru tersebut menggantikan guru lain.
              </p>
            </div>
            <div>
              <label style={label}>Pilih guru</label>
              <select
                value={selectedTeacherId}
                onChange={(event) => setSelectedTeacherId(event.target.value)}
                style={field}
                required
              >
                {teachers.length === 0 && <option value="">Belum ada data guru</option>}
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>{teacher.full_name}</option>
                ))}
              </select>
            </div>

            {selectedTeacher && (
              <div style={{ background: '#F4F8F5', borderRadius: 10, padding: 12 }}>
                <div style={{ color: '#718078', fontSize: 10, fontWeight: 800, letterSpacing: '.05em' }}>
                  GURU TERPILIH
                </div>
                <div style={{ color: '#174B35', fontWeight: 800, fontSize: 14, marginTop: 3 }}>
                  {selectedTeacher.full_name}
                </div>
                <div style={{ color: '#64746A', fontSize: 11, marginTop: 4 }}>
                  {activeTeacherRate
                    ? `Tarif khusus aktif: ${money(activeTeacherRate.rate_amount)}`
                    : 'Belum memiliki tarif khusus; menggunakan tarif umum.'}
                </div>
              </div>
            )}

            <form onSubmit={saveSpecialRate} style={{ display: 'grid', gap: 13 }}>
              <div>
                <label style={label}>Nominal tarif khusus per sesi (Rp)</label>
                <input
                  type="number"
                  min="1"
                  step="1000"
                  value={specialAmount}
                  onChange={(event) => setSpecialAmount(event.target.value)}
                  style={field}
                  required
                />
              </div>
              <div>
                <label style={label}>Tanggal mulai berlaku</label>
                <input
                  type="date"
                  value={specialDate}
                  min={nextMonthStart()}
                  onChange={(event) => setSpecialDate(event.target.value)}
                  style={field}
                  required
                />
              </div>
              <div>
                <label style={label}>Catatan perubahan (opsional)</label>
                <textarea
                  rows={2}
                  value={specialNotes}
                  onChange={(event) => setSpecialNotes(event.target.value)}
                  placeholder="Contoh: Tarif khusus berdasarkan keputusan madrasah..."
                  style={{ ...field, resize: 'vertical' }}
                />
              </div>
              <button
                type="submit"
                disabled={saving || !selectedTeacherId}
                style={{ ...primaryButton, opacity: saving || !selectedTeacherId ? 0.65 : 1 }}
              >
                {saving ? 'Menyimpan...' : 'Simpan Tarif Khusus Guru'}
              </button>
            </form>
          </div>

          <div style={{ ...card, marginTop: 14 }}>
            <h3 style={{ color: '#174B35', fontSize: 15, margin: '0 0 5px' }}>
              Riwayat Tarif {selectedTeacher ? `— ${selectedTeacher.full_name}` : ''}
            </h3>
            <p style={{ color: '#718078', fontSize: 11, margin: '0 0 12px' }}>
              Setiap perubahan disimpan sebagai riwayat dan tidak menghapus tarif sebelumnya.
            </p>
            {teacherRates.length === 0 ? (
              <p style={{ color: '#718078', fontSize: 12, margin: 0 }}>
                Guru ini belum memiliki tarif khusus. Sistem menggunakan tarif umum.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 9 }}>
                {teacherRates.map((rate) => (
                  <div
                    key={rate.id}
                    style={{
                      padding: 12,
                      border: '1px solid #E8EFEA',
                      borderRadius: 10,
                      background: '#FCFDFC',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ color: '#075D39', fontSize: 15 }}>{money(rate.rate_amount)}</strong>
                      <span style={statusPill(!rate.effective_until)}>
                        {rate.effective_until ? 'RIWAYAT' : 'BERLAKU'}
                      </span>
                    </div>
                    <div style={{ color: '#64746A', fontSize: 11, marginTop: 5 }}>
                      {formatDate(rate.effective_from)} – {formatDate(rate.effective_until)}
                    </div>
                    {rate.notes && (
                      <div style={{ color: '#718078', fontSize: 11, marginTop: 5 }}>{rate.notes}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <div
        style={{
          marginTop: 14,
          padding: 12,
          borderRadius: 10,
          background: '#F4F8F5',
          border: '1px solid #E3EBE5',
          color: '#64746A',
          fontSize: 11,
          lineHeight: 1.55,
        }}
      >
        <strong style={{ color: '#174B35' }}>Catatan keamanan:</strong> perubahan tarif hanya dapat dilakukan Admin atau Principal.
        Tarif baru berlaku sesuai tanggal yang ditetapkan. Periode honor yang sudah dihitung atau dikunci dilindungi oleh database.
      </div>
    </section>
  );
}
