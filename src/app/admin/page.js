'use client';

import { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import Link from 'next/link';
import NewClientModal from '@/components/NewClientModal';
import { CalendarIcon, TrashIcon } from '@/components/Icons';
import { getProjects, getStudioSettings, updateStudioSettings } from '@/lib/projectService';
import { MONTH_NAMES_ID, parseIndonesianDateMs, parseShootDateTime } from '@/lib/dateUtils';

export default function AdminDashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showBankSettings, setShowBankSettings] = useState(false);
  const [showPortfolioSettings, setShowPortfolioSettings] = useState(false);
  const [savingPortfolioSettings, setSavingPortfolioSettings] = useState(false);
  const [portfolioForm, setPortfolioForm] = useState({
    heroSlidesFolder: '',
    heroLeftStyle: { fit: 'cover', posY: 50, zoom: 100, time: '06.15', caption: '' },
    heroRightStyle: { fit: 'cover', posY: 50, zoom: 100, time: '06.30', caption: '' },
    worksFolders: { Wedding: '', Prewedding: '', Graduation: '', Studio: '' },
    worksStyle: { aspect: 'auto', focus: 'top' },
    filmRollFolder: '',
    instagramReelsText: '',
  });
  const [bankAccounts, setBankAccounts] = useState([
    {
      id: 'default',
      bankName: 'Bank Syariah Indonesia (BSI)',
      bankAccountNumber: '7198894383',
      bankAccountHolder: 'Farhan Hilmy',
      isDefault: true,
    },
  ]);
  const [savingBankSettings, setSavingBankSettings] = useState(false);

  const sortProjects = (data) => {
    return [...data].sort((a, b) => {
      const timeA = parseShootDateTime(a.shootDate, a.shootTime) || (a.createdAt?.seconds * 1000) || 0;
      const timeB = parseShootDateTime(b.shootDate, b.shootTime) || (b.createdAt?.seconds * 1000) || 0;
      return timeB - timeA;
    });
  };

  const fetchProjects = async () => {
    setLoading(true);
    const data = await getProjects();
    setProjects(sortProjects(data));
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    async function init() {
      const [data, settings] = await Promise.all([getProjects(), getStudioSettings()]);
      if (!active) return;
      setProjects(sortProjects(data));
      if (settings?.bankAccounts && settings.bankAccounts.length > 0) {
        setBankAccounts(settings.bankAccounts);
      } else if (settings) {
        setBankAccounts([{ id: 'default', ...settings, isDefault: true }]);
      }
      if (settings?.portfolio) {
        const pf = settings.portfolio;
        setPortfolioForm({
          heroSlidesFolder: pf.heroSlidesFolder || '',
          heroLeftStyle: {
            fit: pf.heroLeftStyle?.fit || 'cover',
            posY: pf.heroLeftStyle?.posY ?? 50,
            zoom: pf.heroLeftStyle?.zoom ?? 100,
            time: pf.heroLeftStyle?.time ?? '06.15',
            caption: pf.heroLeftStyle?.caption || '',
          },
          heroRightStyle: {
            fit: pf.heroRightStyle?.fit || 'cover',
            posY: pf.heroRightStyle?.posY ?? 50,
            zoom: pf.heroRightStyle?.zoom ?? 100,
            time: pf.heroRightStyle?.time ?? '06.30',
            caption: pf.heroRightStyle?.caption || '',
          },
          worksFolders: {
            Wedding: pf.worksFolders?.Wedding || '',
            Prewedding: pf.worksFolders?.Prewedding || '',
            Graduation: pf.worksFolders?.Graduation || '',
            Studio: pf.worksFolders?.Studio || '',
          },
          worksStyle: {
            aspect: pf.worksStyle?.aspect || 'auto',
            focus: pf.worksStyle?.focus || 'top',
          },
          filmRollFolder: pf.filmRollFolder || '',
          instagramReelsText: Array.isArray(pf.instagramReels) ? pf.instagramReels.join('\n') : '',
        });
      }
      setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const getUpcomingProjects = (projects) => {
    const today = new Date();
    const nowMs = today.getTime();
    today.setHours(0,0,0,0);
    
    const currentMonth = MONTH_NAMES_ID[today.getMonth()];
    const nextMonth = MONTH_NAMES_ID[(today.getMonth() + 1) % 12];

    const isUpcoming = (dateStr, timeStr) => {
      if (!dateStr) return false;
      const t = parseIndonesianDateMs(dateStr);
      if (t !== 9999999999999) {
        const diffDays = Math.ceil((t - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays > 14) return false;

        if (diffDays === 0 && timeStr) {
          const cleanTime = timeStr.replace(/WIB|WITA|WIT/gi, '').trim();
          const parts = cleanTime.split('-').map((s) => s.trim()).filter(Boolean);
          const targetPart = parts.length > 1 ? parts[parts.length - 1] : parts[0];
          const match = targetPart?.match(/(\d{1,2})[:.](\d{2})/);
          if (match) {
            const endDt = new Date(t);
            endDt.setHours(parseInt(match[1], 10), parseInt(match[2], 10), 0, 0);
            if (nowMs > endDt.getTime()) return false;
          }
        }
        return true;
      }
      const text = dateStr.toLowerCase();
      if (text.includes(currentMonth) || text.includes(nextMonth)) {
         return true;
      }
      return false;
    };

    const upcomingList = [];

    projects.forEach(p => {
      const hasLegacyLink = !!p.gdriveLink;
      const hasSessionLink = p.sessions && p.sessions.length > 0 && p.sessions.some(s => s.link);
      if (hasLegacyLink || hasSessionLink) return;

      if (isUpcoming(p.shootDate, p.shootTime)) {
        upcomingList.push({
          ...p,
          scheduleTitle: p.shootTitle || '',
          scheduleDate: p.shootDate,
          scheduleTime: p.shootTime,
          isPrimary: true,
          uniqueKey: `${p.id}-primary`
        });
      }

      if (p.additionalSchedules && p.additionalSchedules.length > 0) {
        p.additionalSchedules.forEach((sch, index) => {
          if (isUpcoming(sch.shootDate, sch.shootTime)) {
            upcomingList.push({
              ...p,
              scheduleTitle: sch.title || `Tambahan #${index + 1}`,
              scheduleDate: sch.shootDate,
              scheduleTime: sch.shootTime,
              isPrimary: false,
              uniqueKey: `${p.id}-sch-${index}`
            });
          }
        });
      }
    });

    upcomingList.sort((a, b) => parseIndonesianDateMs(a.scheduleDate) - parseIndonesianDateMs(b.scheduleDate));
    return upcomingList;
  };


  const upcomingProjects = getUpcomingProjects(projects);

  const handleAddBankAccount = () => {
    setBankAccounts((prev) => [
      ...prev,
      {
        id: `bank-${Date.now()}`,
        bankName: '',
        bankAccountNumber: '',
        bankAccountHolder: prev[0]?.bankAccountHolder || 'Farhan Hilmy',
        isDefault: false,
      },
    ]);
  };

  const handleUpdateBankField = (idx, field, value) => {
    setBankAccounts((prev) => prev.map((acc, i) => (i === idx ? { ...acc, [field]: value } : acc)));
  };

  const handleSetDefaultBank = (idx) => {
    setBankAccounts((prev) => prev.map((acc, i) => ({ ...acc, isDefault: i === idx })));
  };

  const handleRemoveBankAccount = (idx) => {
    setBankAccounts((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((_, i) => i !== idx);
      if (!next.some((acc) => acc.isDefault)) {
        next[0] = { ...next[0], isDefault: true };
      }
      return next;
    });
  };

  const handleSaveBankSettings = async (e) => {
    e.preventDefault();
    setSavingBankSettings(true);
    const res = await updateStudioSettings({ bankAccounts });
    setSavingBankSettings(false);
    if (res?.success) {
      if (res.settings?.bankAccounts) setBankAccounts(res.settings.bankAccounts);
      setShowBankSettings(false);
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'Daftar rekening studio disimpan',
        showConfirmButton: false,
        timer: 2000,
      });
    } else {
      Swal.fire('Gagal', res?.error || 'Tidak dapat menyimpan daftar rekening.', 'error');
    }
  };

  const handleSavePortfolioSettings = async (e) => {
    e.preventDefault();
    setSavingPortfolioSettings(true);
    const res = await updateStudioSettings({
      portfolio: {
        heroSlidesFolder: portfolioForm.heroSlidesFolder,
        heroLeftStyle: portfolioForm.heroLeftStyle,
        heroRightStyle: portfolioForm.heroRightStyle,
        worksFolders: portfolioForm.worksFolders,
        worksStyle: portfolioForm.worksStyle,
        filmRollFolder: portfolioForm.filmRollFolder,
        instagramReels: portfolioForm.instagramReelsText,
      },
    });
    setSavingPortfolioSettings(false);
    if (res?.success) {
      if (res.settings?.portfolio) {
        const pf = res.settings.portfolio;
        setPortfolioForm({
          heroSlidesFolder: pf.heroSlidesFolder || '',
          heroLeftStyle: {
            fit: pf.heroLeftStyle?.fit || 'cover',
            posY: pf.heroLeftStyle?.posY ?? 50,
            zoom: pf.heroLeftStyle?.zoom ?? 100,
            time: pf.heroLeftStyle?.time ?? '06.15',
            caption: pf.heroLeftStyle?.caption || '',
          },
          heroRightStyle: {
            fit: pf.heroRightStyle?.fit || 'cover',
            posY: pf.heroRightStyle?.posY ?? 50,
            zoom: pf.heroRightStyle?.zoom ?? 100,
            time: pf.heroRightStyle?.time ?? '06.30',
            caption: pf.heroRightStyle?.caption || '',
          },
          worksFolders: {
            Wedding: pf.worksFolders?.Wedding || '',
            Prewedding: pf.worksFolders?.Prewedding || '',
            Graduation: pf.worksFolders?.Graduation || '',
            Studio: pf.worksFolders?.Studio || '',
          },
          worksStyle: {
            aspect: pf.worksStyle?.aspect || 'auto',
            focus: pf.worksStyle?.focus || 'top',
          },
          filmRollFolder: pf.filmRollFolder || '',
          instagramReelsText: Array.isArray(pf.instagramReels) ? pf.instagramReels.join('\n') : '',
        });
      }
      setShowPortfolioSettings(false);
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'Setting portofolio disimpan',
        showConfirmButton: false,
        timer: 2000,
      });
    } else {
      Swal.fire('Gagal', res?.error || 'Tidak dapat menyimpan setting portofolio.', 'error');
    }
  };

  return (
    <main style={{ padding: '20px 16px', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontSize: 'clamp(1.5rem, 5vw, 2rem)', fontWeight: '700' }}>Dashboard Admin</h1>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setShowPortfolioSettings((v) => !v);
              setShowBankSettings(false);
            }}
            className="btn-secondary"
            style={{ padding: '10px 16px', fontSize: '0.92rem' }}
          >
            Setting Portofolio
          </button>
          <button
            type="button"
            onClick={() => {
              setShowBankSettings((v) => !v);
              setShowPortfolioSettings(false);
            }}
            className="btn-secondary"
            style={{ padding: '10px 16px', fontSize: '0.92rem' }}
          >
            Daftar Rekening ({bankAccounts.length})
          </button>
          <button onClick={() => setShowModal(true)} className="btn-primary" style={{ padding: '10px 24px', fontSize: '1rem', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>+ Klien Baru</button>
        </div>
      </div>

      {showBankSettings && (
        <form onSubmit={handleSaveBankSettings} className="studio-card" style={{ padding: '18px', marginBottom: '24px', borderColor: 'var(--border-strong)' }}>
          <div style={{ fontWeight: '700', fontSize: '1rem', color: 'var(--primary)', marginBottom: '4px' }}>
            Daftar Rekening Pembayaran Studio
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '14px' }}>
            Simpan beberapa rekening sekaligus agar saat mengedit project cukup klik nama banknya. Rekening bertanda Default dipakai otomatis untuk project baru.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '14px' }}>
            {bankAccounts.map((acc, idx) => (
              <div key={acc.id || idx} style={{ padding: '12px', borderRadius: '8px', border: acc.isDefault ? '1.5px solid #15803d' : '1px solid var(--border-color)', backgroundColor: acc.isDefault ? '#f0fdf4' : '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => handleSetDefaultBank(idx)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '999px',
                      fontSize: '0.76rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      border: acc.isDefault ? '1px solid #15803d' : '1px solid var(--border-strong)',
                      backgroundColor: acc.isDefault ? '#15803d' : '#ffffff',
                      color: acc.isDefault ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    {acc.isDefault ? 'Default Utama' : 'Jadikan Default'}
                  </button>
                  {bankAccounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveBankAccount(idx)}
                      aria-label="Hapus rekening"
                      style={{ minWidth: '36px', minHeight: '36px', padding: '6px 10px', backgroundColor: '#fee2e2', color: '#b91c1c', border: 'none', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', fontWeight: '600' }}
                    >
                      <TrashIcon size={14} /> Hapus
                    </button>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Nama Bank</label>
                    <input
                      type="text"
                      required
                      placeholder="Cth: BCA / BSI / Mandiri"
                      className="input-field"
                      value={acc.bankName}
                      onChange={(e) => handleUpdateBankField(idx, 'bankName', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>No. Rekening</label>
                    <input
                      type="text"
                      required
                      placeholder="Cth: 7198894383"
                      className="input-field"
                      value={acc.bankAccountNumber}
                      onChange={(e) => handleUpdateBankField(idx, 'bankAccountNumber', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Atas Nama (a.n.)</label>
                    <input
                      type="text"
                      required
                      placeholder="Cth: Farhan Hilmy"
                      className="input-field"
                      value={acc.bankAccountHolder}
                      onChange={(e) => handleUpdateBankField(idx, 'bankAccountHolder', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn-secondary" onClick={handleAddBankAccount} style={{ borderStyle: 'dashed' }}>
              + Tambah Rekening
            </button>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn-secondary" onClick={() => setShowBankSettings(false)}>
                Tutup
              </button>
              <button type="submit" className="btn-primary" style={{ backgroundColor: '#15803d', borderColor: '#15803d' }} disabled={savingBankSettings}>
                {savingBankSettings ? 'Menyimpan...' : 'Simpan Daftar Rekening'}
              </button>
            </div>
          </div>
        </form>
      )}

      {showPortfolioSettings && (
        <form onSubmit={handleSavePortfolioSettings} className="studio-card" style={{ padding: '18px', marginBottom: '24px', borderColor: 'var(--border-strong)' }}>
          <div style={{ fontWeight: '700', fontSize: '1rem', color: 'var(--primary)', marginBottom: '4px' }}>
            Pengaturan Portofolio (Google Drive &amp; Instagram Reels)
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Hero &amp; Rol Film 35mm wajib memakai folder Google Drive (set akses &ldquo;Siapa saja yang memiliki link bisa melihat&rdquo;). Bagian Works boleh memakai folder Google Drive, link post Instagram, atau gabungan keduanya (maksimal 6 link Instagram di Works agar halaman tetap ringan).
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label className="form-label" style={{ fontSize: '0.82rem' }}>Folder Hero — Slide Kiri &amp; Kanan (Wajib Google Drive)</label>
              <input
                type="text"
                placeholder="https://drive.google.com/drive/folders/..."
                className="input-field"
                value={portfolioForm.heroSlidesFolder}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, heroSlidesFolder: e.target.value }))}
              />
              <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                Foto ke-1 jadi Slide Kiri, foto ke-2 jadi Slide Kanan (rasio 16:9).
              </div>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '0.82rem' }}>Folder Rol Film 35mm — About (Wajib Google Drive)</label>
              <input
                type="text"
                placeholder="https://drive.google.com/drive/folders/..."
                className="input-field"
                value={portfolioForm.filmRollFolder}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, filmRollFolder: e.target.value }))}
              />
              <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                Menampilkan hingga 10 foto di strip rol film FH 400.
              </div>
            </div>

            {['Wedding', 'Prewedding', 'Graduation', 'Studio'].map((cat) => (
              <div key={cat}>
                <label className="form-label" style={{ fontSize: '0.82rem' }}>Works: {cat} (Google Drive / Instagram)</label>
                <textarea
                  rows={2}
                  placeholder={'https://drive.google.com/drive/folders/...\nhttps://www.instagram.com/p/.../'}
                  className="input-field"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', resize: 'vertical' }}
                  value={portfolioForm.worksFolders[cat]}
                  onChange={(e) =>
                    setPortfolioForm((prev) => ({
                      ...prev,
                      worksFolders: { ...prev.worksFolders, [cat]: e.target.value },
                    }))
                  }
                />
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                  Boleh 1 link per baris (folder Drive dan/atau post IG).
                </div>
              </div>
            ))}
          </div>

          {/* Pengaturan Ukuran, Posisi & Zoom Foto Hero + Works */}
          <div style={{ padding: '14px', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid var(--border-color)', marginBottom: '16px' }}>
            <div style={{ fontWeight: '700', fontSize: '0.88rem', color: 'var(--primary)', marginBottom: '10px' }}>
              Pengaturan Ukuran &amp; Posisi Foto (Portrait / Landscape)
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              {[
                { key: 'heroLeftStyle', title: 'Hero Slide Kiri (Foto ke-1)' },
                { key: 'heroRightStyle', title: 'Hero Slide Kanan (Foto ke-2)' },
              ].map(({ key, title }) => {
                const st = portfolioForm[key];
                const updateHeroSt = (patch) =>
                  setPortfolioForm((prev) => ({
                    ...prev,
                    [key]: { ...prev[key], ...patch },
                  }));
                return (
                  <div key={key} style={{ padding: '12px', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontWeight: '600', fontSize: '0.82rem', color: 'var(--primary)', marginBottom: '8px' }}>
                      {title}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Mode Tampilan</label>
                        <select
                          className="input-field"
                          value={st.fit}
                          onChange={(e) => updateHeroSt({ fit: e.target.value })}
                          style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                        >
                          <option value="cover">Penuh (Full / Cover)</option>
                          <option value="contain">Utuh (Portrait Tidak Terpotong)</option>
                        </select>
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>
                          Posisi Atas-Bawah: {st.posY}% ({st.posY <= 25 ? 'Atas' : st.posY >= 75 ? 'Bawah' : 'Tengah'})
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={st.posY}
                          onChange={(e) => updateHeroSt({ posY: Number(e.target.value) })}
                          style={{ width: '100%' }}
                        />
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>
                          Zoom Foto: {st.zoom}%
                        </label>
                        <input
                          type="range"
                          min={100}
                          max={150}
                          step={5}
                          value={st.zoom}
                          onChange={(e) => updateHeroSt({ zoom: Number(e.target.value) })}
                          style={{ width: '100%' }}
                        />
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Jam / Teks Besar (kosongkan untuk sembunyikan)</label>
                        <input
                          type="text"
                          placeholder="Cth: 06.15 / 16.45 / TOKYO"
                          className="input-field"
                          value={st.time}
                          onChange={(e) => updateHeroSt({ time: e.target.value })}
                          style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                        />
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Caption Pengganti (Opsional)</label>
                        <input
                          type="text"
                          placeholder="Cth: Tokyo Family Session · Japan"
                          className="input-field"
                          value={st.caption}
                          onChange={(e) => updateHeroSt({ caption: e.target.value })}
                          style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px solid var(--border-color)' }}>
              <div style={{ fontWeight: '600', fontSize: '0.82rem', color: 'var(--primary)', marginBottom: '8px' }}>
                Galeri WORKS (Karya)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Rasio Bingkai Foto</label>
                  <select
                    className="input-field"
                    value={portfolioForm.worksStyle.aspect}
                    onChange={(e) =>
                      setPortfolioForm((prev) => ({
                        ...prev,
                        worksStyle: { ...prev.worksStyle, aspect: e.target.value },
                      }))
                    }
                    style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                  >
                    <option value="auto">Otomatis (Ikuti Orientasi Foto)</option>
                    <option value="4:5">Potret 4:5 (Seragam Tegak)</option>
                    <option value="2:3">Potret 2:3 (Rasio Asli Kamera)</option>
                    <option value="original">Utuh (Tanpa Terpotong Sama Sekali)</option>
                  </select>
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Posisi Fokus Potongan</label>
                  <select
                    className="input-field"
                    value={portfolioForm.worksStyle.focus}
                    onChange={(e) =>
                      setPortfolioForm((prev) => ({
                        ...prev,
                        worksStyle: { ...prev.worksStyle, focus: e.target.value },
                      }))
                    }
                    style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                  >
                    <option value="top">Atas (Wajah / Kepala Aman)</option>
                    <option value="center">Tengah</option>
                    <option value="bottom">Bawah</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label className="form-label" style={{ fontSize: '0.82rem' }}>Link Instagram Reels (Format 9:16, 1 link per baris)</label>
            <textarea
              rows={3}
              placeholder={'https://www.instagram.com/reel/XXXXXXXXXXX/\nhttps://www.instagram.com/reel/YYYYYYYYYYY/'}
              className="input-field"
              style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', resize: 'vertical' }}
              value={portfolioForm.instagramReelsText}
              onChange={(e) => setPortfolioForm((prev) => ({ ...prev, instagramReelsText: e.target.value }))}
            />
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
              Pastikan akun Instagram bersifat publik. Maksimal 12 link Reels.
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Link href="/" className="btn-secondary" style={{ fontSize: '0.86rem' }}>
              Lihat Halaman Depan
            </Link>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn-secondary" onClick={() => setShowPortfolioSettings(false)}>
                Tutup
              </button>
              <button type="submit" className="btn-primary" style={{ backgroundColor: '#15803d', borderColor: '#15803d' }} disabled={savingPortfolioSettings}>
                {savingPortfolioSettings ? 'Menyimpan...' : 'Simpan Setting Portofolio'}
              </button>
            </div>
          </div>
        </form>
      )}

      {!loading && upcomingProjects.length > 0 && (
        <div style={{ marginBottom: '32px', backgroundColor: '#fffbeb', border: '1px solid #fef3c7', borderRadius: '12px', padding: '20px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: '700', color: '#92400e', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CalendarIcon size={18} /> Pengingat Jadwal Pemotretan Terdekat
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {upcomingProjects.map(p => (
              <div key={p.uniqueKey} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: '12px 16px', borderRadius: '8px', border: '1px solid #fde68a' }}>
                <div>
                  <div style={{ color: '#92400e', fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px', letterSpacing: '0.05em' }}>
                    {p.scheduleTitle ? <span style={{ color: '#92400e' }}>{p.scheduleTitle}: </span> : ''}{p.scheduleDate} {p.scheduleTime && `• ${p.scheduleTime}`}
                  </div>
                  <strong style={{ display: 'block', color: '#111827', fontSize: '1rem', marginBottom: '2px' }}>{p.clientName}</strong>
                  <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>{p.photoType}</span>
                </div>
                <Link href={`/admin/client/${p.id}`}>
                  <button style={{ backgroundColor: '#f59e0b', color: 'white', padding: '6px 16px', borderRadius: '20px', fontSize: '0.85rem', fontWeight: '600', border: 'none', cursor: 'pointer' }}>
                    Lihat
                  </button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p>Loading projects...</p>
      ) : projects.length === 0 ? (
        <div className="studio-card" style={{ padding: '40px', textAlign: 'center' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem' }}>Belum ada project klien.</p>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '28px' }}>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama klien atau jenis foto..."
              aria-label="Cari project klien"
              className="input-field"
              style={{ maxWidth: '420px' }}
            />
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: 'Semua', count: projects.length },
                {
                  id: 'need_selection',
                  label: 'Belum Pilih Foto',
                  count: projects.filter(p => !(p.gdriveEditedLink && p.gdriveEditedLink.trim() !== '') && !(p.selectedPhotos && p.selectedPhotos.length > 0) && (p.gdriveLink || (p.sessions && p.sessions.length > 0))).length,
                },
                {
                  id: 'need_edit',
                  label: 'Siap Diedit',
                  count: projects.filter(p => !(p.gdriveEditedLink && p.gdriveEditedLink.trim() !== '') && p.selectedPhotos && p.selectedPhotos.length > 0).length,
                },
                {
                  id: 'unpaid',
                  label: 'Belum Lunas',
                  count: projects.filter(p => p.paymentStatus !== 'Lunas').length,
                },
              ].map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      fontWeight: '600',
                      border: active ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                      backgroundColor: active ? 'var(--primary)' : 'var(--surface-color)',
                      color: active ? '#ffffff' : 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span>{tab.label}</span>
                    <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: '0.78rem', opacity: active ? 0.9 : 0.75 }}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {(() => {
            const isFinished = (p) => p.gdriveEditedLink && p.gdriveEditedLink.trim() !== '';

            const normalizedQuery = searchQuery.trim().toLowerCase();
            const filteredProjects = projects.filter((p) => {
              if (normalizedQuery) {
                const nameMatch = (p.clientName || '').toLowerCase().includes(normalizedQuery);
                const typeMatch = (p.photoType || '').toLowerCase().includes(normalizedQuery);
                if (!nameMatch && !typeMatch) return false;
              }
              if (statusFilter === 'need_selection') {
                return !isFinished(p) && !(p.selectedPhotos && p.selectedPhotos.length > 0) && (p.gdriveLink || (p.sessions && p.sessions.length > 0));
              }
              if (statusFilter === 'need_edit') {
                return !isFinished(p) && p.selectedPhotos && p.selectedPhotos.length > 0;
              }
              if (statusFilter === 'unpaid') {
                return p.paymentStatus !== 'Lunas';
              }
              return true;
            });
            
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const parseIndonesianDate = (dateStr) => {
              if (!dateStr) return new Date(0);
              const months = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
              const parts = dateStr.split(' ');
              if (parts.length === 3) {
                const day = parseInt(parts[0]);
                const monthIdx = months.indexOf(parts[1].toUpperCase());
                const year = parseInt(parts[2]);
                if (!isNaN(day) && monthIdx !== -1 && !isNaN(year)) {
                  return new Date(year, monthIdx, day);
                }
              }
              // Fallback for valid non-Indonesian dates or invalid dates
              const fallback = new Date(dateStr);
              return isNaN(fallback.getTime()) ? new Date(0) : fallback;
            };

            const getSortValue = (p) => {
              const d = parseIndonesianDate(p.shootDate);
              if (isNaN(d.getTime())) return 0;
              let timeOffset = 0;
              if (p.shootTime) {
                const timeStr = p.shootTime.split('-')[0].trim().replace(/\./g, ':').replace(/WIB|WITA|WIT/gi, '');
                const [hours, minutes] = timeStr.split(':');
                if (!isNaN(parseInt(hours)) && !isNaN(parseInt(minutes))) {
                  timeOffset = (parseInt(hours) * 60 + parseInt(minutes)) * 60 * 1000;
                }
              }
              return d.getTime() + timeOffset;
            };

            const sortedProjects = [...filteredProjects].sort((a, b) => getSortValue(a) - getSortValue(b));
            const sortedProjectsDesc = [...filteredProjects].sort((a, b) => getSortValue(b) - getSortValue(a));

            const upcomingProjects = sortedProjects.filter(p => !isFinished(p) && parseIndonesianDate(p.shootDate) > today);
            const progressProjects = sortedProjectsDesc.filter(p => !isFinished(p) && parseIndonesianDate(p.shootDate) <= today);
            const completedProjects = sortedProjectsDesc.filter(p => isFinished(p));

            const formatProjectDates = (project) => {
              if (!project.shootDate) return null;
              
              const schedules = [];
              if (project.shootDate) schedules.push(project.shootDate);
              if (project.additionalSchedules && project.additionalSchedules.length > 0) {
                project.additionalSchedules.forEach(s => {
                  if (s.shootDate) schedules.push(s.shootDate);
                });
              }

              if (schedules.length === 1) {
                if (filteredProjects.length === 0) {
              return (
                <div className="studio-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
                    Tidak ada project yang cocok dengan pencarian atau filter ini.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              );
            }

            return (
                  <>
                    {project.shootTitle ? <span style={{ color: '#374151' }}>{project.shootTitle}: </span> : ''}
                    {project.shootDate} {project.shootTime && `• ${project.shootTime}`}
                  </>
                );
              }

              const parsed = schedules.map(d => {
                const parts = d.split(' ');
                if (parts.length === 3) {
                  return { day: parseInt(parts[0]), month: parts[1], year: parseInt(parts[2]), original: d };
                }
                return { original: d };
              });

              if (parsed.some(p => !p.day)) {
                 return <>{schedules.length} Sesi Terjadwal</>;
              }
              
              const grouped = {};
              parsed.forEach(p => {
                const key = `${p.month} ${p.year}`;
                if (!grouped[key]) grouped[key] = [];
                if (!grouped[key].includes(p.day)) grouped[key].push(p.day);
              });
              
              const resultStrs = [];
              for (const key in grouped) {
                 const days = grouped[key].sort((a,b) => a - b);
                 const ranges = [];
                 let currentStart = days[0];
                 let currentEnd = days[0];
                 
                 for (let i = 1; i < days.length; i++) {
                   if (days[i] === currentEnd + 1) {
                     currentEnd = days[i];
                   } else if (days[i] > currentEnd + 1) {
                     if (currentStart === currentEnd) ranges.push(`${currentStart}`);
                     else if (currentEnd === currentStart + 1) ranges.push(`${currentStart}, ${currentEnd}`);
                     else ranges.push(`${currentStart}-${currentEnd}`);
                     
                     currentStart = days[i];
                     currentEnd = days[i];
                   }
                 }
                 if (currentStart === currentEnd) ranges.push(`${currentStart}`);
                 else if (currentEnd === currentStart + 1) ranges.push(`${currentStart}, ${currentEnd}`);
                 else ranges.push(`${currentStart}-${currentEnd}`);
                 
                 resultStrs.push(`${ranges.join(', ')} ${key}`);
              }
              
              if (filteredProjects.length === 0) {
              return (
                <div className="studio-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
                    Tidak ada project yang cocok dengan pencarian atau filter ini.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              );
            }

            return (
                 <>
                   {project.shootTitle ? <span style={{ color: '#374151' }}>{project.shootTitle} (+{schedules.length - 1}): </span> : ''}
                   {resultStrs.join(' & ')}
                 </>
              );
            };

            const renderProjectCard = (project) => {
              const statusColor = project.paymentStatus === 'Lunas' ? '#dcfce3' : project.paymentStatus === 'DP' ? '#fef3c7' : '#fee2e2';
              const statusTextColor = project.paymentStatus === 'Lunas' ? '#166534' : project.paymentStatus === 'DP' ? '#92400e' : '#991b1b';
              if (filteredProjects.length === 0) {
              return (
                <div className="studio-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
                    Tidak ada project yang cocok dengan pencarian atau filter ini.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              );
            }

            return (
                <Link key={project.id} href={`/admin/client/${project.id}`} style={{ display: 'block' }}>
                  <div className="studio-card studio-card-interactive animate-fade-in" style={{ padding: '20px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                      <div>
                        {project.shootDate && (
                          <div style={{ color: 'var(--accent-hover)', fontFamily: 'var(--font-mono), monospace', fontSize: '0.78rem', fontWeight: '600', textTransform: 'uppercase', marginBottom: '6px', letterSpacing: '0.04em' }}>
                            {formatProjectDates(project)}
                          </div>
                        )}
                        <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '6px', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', color: 'var(--text-primary)' }}>
                          {project.clientName}
                        </h3>
                        <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <span>{project.photoType}</span>
                          <div>
                            {(() => {
                              const badgeBase = {
                                fontSize: '0.78rem',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                fontWeight: '600',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                              };
                              if (project.gdriveEditedLink) {
                                if (filteredProjects.length === 0) {
              return (
                <div className="studio-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
                    Tidak ada project yang cocok dengan pencarian atau filter ini.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              );
            }

            return (
                                  <span style={{ ...badgeBase, backgroundColor: '#dcfce3', color: '#166534' }}>
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                                    Selesai (Foto Terkirim)
                                  </span>
                                );
                              }
                              if (project.selectedPhotos && project.selectedPhotos.length > 0) {
                                if (filteredProjects.length === 0) {
              return (
                <div className="studio-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
                    Tidak ada project yang cocok dengan pencarian atau filter ini.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              );
            }

            return (
                                  <span style={{ ...badgeBase, backgroundColor: '#fef3c7', color: '#92400e' }}>
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                                    Belum Upload Edit
                                  </span>
                                );
                              }
                              if (project.gdriveLink || (project.sessions && project.sessions.length > 0)) {
                                if (filteredProjects.length === 0) {
              return (
                <div className="studio-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
                    Tidak ada project yang cocok dengan pencarian atau filter ini.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              );
            }

            return (
                                  <span style={{ ...badgeBase, backgroundColor: '#fee2e2', color: '#991b1b' }}>
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
                                    Belum Pilih Foto
                                  </span>
                                );
                              }
                              if (filteredProjects.length === 0) {
              return (
                <div className="studio-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
                    Tidak ada project yang cocok dengan pencarian atau filter ini.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              );
            }

            return (
                                <span style={{ ...badgeBase, backgroundColor: 'var(--surface-muted)', color: 'var(--text-secondary)' }}>
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
                                  Belum Upload Original
                                </span>
                              );
                            })()}
                          </div>
                          {project.selectedPhotos && project.selectedPhotos.length > 0 && (
                            <span style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--primary)', fontFamily: 'var(--font-mono), monospace' }}>
                              {project.selectedPhotos.length} Foto Terpilih
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', justifyContent: 'space-between', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                        <span style={{ 
                          padding: '6px 12px', 
                          borderRadius: '20px', 
                          fontSize: '0.85rem', 
                          fontWeight: '500',
                          backgroundColor: statusColor,
                          color: statusTextColor
                        }}>
                          {project.paymentStatus}
                        </span>
                        <span style={{ fontWeight: '600', color: '#111827' }}>
                          Rp {project.paymentAmount.toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            };

            if (filteredProjects.length === 0) {
              return (
                <div className="studio-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
                    Tidak ada project yang cocok dengan pencarian atau filter ini.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              );
            }

            return (
              <>
                {upcomingProjects.length > 0 && (
                  <div style={{ marginBottom: '40px' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '16px', color: '#374151' }}>Yang Akan Datang</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
                      {upcomingProjects.map(renderProjectCard)}
                    </div>
                  </div>
                )}

                {progressProjects.length > 0 && (
                  <div style={{ marginBottom: '40px' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '16px', color: '#374151' }}>Sedang Berjalan</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
                      {progressProjects.map(renderProjectCard)}
                    </div>
                  </div>
                )}
                
                {completedProjects.length > 0 && (
                  <div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '16px', color: '#374151' }}>Selesai (Foto Terkirim)</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
                      {completedProjects.map(renderProjectCard)}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </>
      )}

      {showModal && (
        <NewClientModal 
          onClose={() => setShowModal(false)} 
          onSuccess={() => {
            setShowModal(false);
            fetchProjects();
          }} 
        />
      )}
    </main>
  );
}
