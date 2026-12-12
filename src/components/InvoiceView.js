'use client';

import Swal from 'sweetalert2';
import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { getProjectById } from '@/lib/projectService';
import { formatInvoiceNumber } from '@/lib/studioDefaults';

export default function InvoiceView({ id }) {
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [customFileName, setCustomFileName] = useState('');

  const searchParams = useSearchParams();
  const type = searchParams.get('type') || 'invoice'; // 'invoice', 'receipt_dp', 'receipt'

  useEffect(() => {
    let active = true;
    async function load() {
      const data = await getProjectById(id);
      if (!active) return;
      setProject(data);
      if (data) {
        const invNum = formatInvoiceNumber(data);
        const safeClient = (data.clientName || 'Client')
          .replace(/[\\/:*?"<>|]+/g, '-')
          .replace(/\s+/g, '_');
        setCustomFileName(data.invoiceFileName || `${invNum}_${safeClient}`);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Memuat Invoice...</div>;
  if (!project) return <div style={{ padding: '40px', textAlign: 'center' }}>Data tidak ditemukan.</div>;

  const total = project.paymentAmount || 0;
  const dp = project.dpAmount || 0;
  let lunas = project.lunasAmount || 0;

  if (type === 'receipt' && lunas === 0) {
    lunas = total - dp;
  }

  const sisa = total - dp - lunas;

  let invoiceTitle = 'INVOICE';
  let invoiceSubtitle = 'Tagihan Pembayaran';
  let invoiceStatus = 'BELUM LUNAS';
  let statusColor = '#991b1b';

  if (type === 'receipt_dp') {
    invoiceTitle = 'TANDA TERIMA';
    invoiceSubtitle = 'Uang Muka (DP)';
    invoiceStatus = 'DP DITERIMA';
    statusColor = '#9a3412';
  } else if (type === 'receipt') {
    invoiceTitle = 'TANDA TERIMA';
    invoiceSubtitle = 'Pelunasan';
    invoiceStatus = 'LUNAS';
    statusColor = '#166534';
  }

  const formatRp = (angka) => 'Rp ' + angka.toLocaleString('id-ID');

  const formatDateStr = (dateStr) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).split('/').join('-');
  };

  let printDateLabel = 'Tanggal Terbit';
  let printDateValue = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).split('/').join('-');

  if (type === 'receipt_dp') {
    printDateLabel = 'Tanggal Pembayaran DP';
    if (project.dpDate) {
      printDateValue = formatDateStr(project.dpDate) || printDateValue;
    }
  } else if (type === 'receipt') {
    printDateLabel = 'Tanggal Pelunasan';
    if (project.lunasDate) {
      printDateValue = formatDateStr(project.lunasDate) || printDateValue;
    }
  }

  const invoiceNumber = formatInvoiceNumber(project);

  const printInvoice = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    const btn = document.getElementById('btn-download-pdf');
    try {
      if (btn) btn.innerHTML = 'Memproses...';

      const html2pdf = (await import('html2pdf.js')).default;
      const element = document.getElementById('invoice-content');
      const fallbackName = `${invoiceNumber}_${(project.clientName || 'Client').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_')}`;
      const rawBase = (customFileName || fallbackName)
        .trim()
        .replace(/\.pdf$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '-');
      const fileName = `${rawBase || fallbackName}.pdf`;

      const opt = {
        margin: 10,
        filename: fileName,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      html2pdf().set(opt).from(element).outputPdf('blob').then(async (pdfBlob) => {
        const file = new File([pdfBlob], fileName, { type: 'application/pdf' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: fileName
            });
          } catch (err) {
            console.log('Share dibatalkan atau gagal', err);
          }
        } else {
          const url = URL.createObjectURL(pdfBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }

        if (btn) btn.innerHTML = 'Unduh / Bagikan PDF';
      });
    } catch (error) {
      console.error('Error generating PDF:', error);
      Swal.fire('Gagal membuat PDF.');
      if (btn) btn.innerHTML = 'Unduh / Bagikan PDF';
    }
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{
        __html: `
        @media print {
          .no-print { display: none !important; }
          body { background: white; margin: 0; padding: 0; }
          .invoice-container { box-shadow: none !important; border: none !important; margin: 0 !important; width: 100% !important; max-width: 100% !important; padding: 20px !important; }
        }
        body { background: #f3f4f6; }
      `}} />

      <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '12px', margin: '24px auto 0', maxWidth: '800px', padding: '0 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <label htmlFor="invoice-filename-input" style={{ fontSize: '0.85rem', fontWeight: '600', color: '#374151' }}>
            Nama File PDF:
          </label>
          <div style={{ display: 'flex', alignItems: 'center', flex: '1 1 260px', maxWidth: '420px', gap: '6px' }}>
            <input
              id="invoice-filename-input"
              type="text"
              className="input-field"
              value={customFileName}
              onChange={(e) => setCustomFileName(e.target.value)}
              placeholder="Nama file PDF"
              style={{ flex: 1, minWidth: 0, backgroundColor: '#ffffff' }}
            />
            <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', fontWeight: '600' }}>.pdf</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button onClick={printInvoice} className="btn-secondary" style={{ padding: '12px 24px', flex: 1, maxWidth: '200px' }}>
            Cetak
          </button>
          <button id="btn-download-pdf" onClick={handleDownloadPDF} className="btn-primary" style={{ padding: '12px 24px', flex: 1, maxWidth: '200px' }}>
            Unduh / Bagikan PDF
          </button>
        </div>
      </div>

      <div style={{ overflowX: 'auto', padding: '0 10px', width: '100%' }}>
        <main id="invoice-content" className="invoice-container" style={{
          minWidth: '700px',
          maxWidth: '800px',
          margin: '20px auto',
          background: 'white',
          padding: '40px',
          borderRadius: '8px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
          color: '#111827',
          fontFamily: 'system-ui, -apple-system, sans-serif'
        }}>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #e5e7eb', paddingBottom: '24px', marginBottom: '32px' }}>
            <div style={{ textAlign: 'left' }}>
              <h2 style={{ fontSize: '1.8rem', fontWeight: '700', margin: 0, letterSpacing: '1px' }}>FARHAAANHILMY</h2>
              <p style={{ color: '#6b7280', fontSize: '0.9rem', margin: '6px 0 0 0', lineHeight: '1.5' }}>
                Jl. Utama no. 45, Pugeran, Maguwoharjo,<br />
                Depok, Sleman, Daerah Istimewa Yogyakarta<br />
                WA: +62 813-2731-9118<br />
                IG: @farhaaanhilmy
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <h1 style={{ fontSize: '2.5rem', fontWeight: '800', letterSpacing: '-1px', color: 'var(--primary)', margin: 0 }}>
                {invoiceTitle}
              </h1>
              <p style={{ fontSize: '1.1rem', fontWeight: '600', color: '#4b5563', margin: '4px 0 0 0', textTransform: 'uppercase' }}>
                {invoiceSubtitle}
              </p>
            </div>
          </div>

          <div style={{ marginBottom: '24px' }}>
            <table style={{ borderCollapse: 'collapse' }}>
              <tbody>
                <tr>
                  <td style={{ padding: '4px 0', width: '200px', color: '#4b5563', fontSize: '1rem' }}>{printDateLabel}</td>
                  <td style={{ padding: '4px 16px 4px 8px', color: '#111827', fontSize: '1rem' }}>:</td>
                  <td style={{ padding: '4px 0', fontWeight: '600', fontSize: '1rem' }}>{printDateValue}</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 0', color: '#4b5563', fontSize: '1rem' }}>Nomor Invoice</td>
                  <td style={{ padding: '4px 16px 4px 8px', color: '#111827', fontSize: '1rem' }}>:</td>
                  <td style={{ padding: '4px 0', fontWeight: '600', fontSize: '1rem' }}>{invoiceNumber}</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 0', color: '#4b5563', fontSize: '1rem' }}>Kepada</td>
                  <td style={{ padding: '4px 16px 4px 8px', color: '#111827', fontSize: '1rem' }}>:</td>
                  <td style={{ padding: '4px 0', fontWeight: '600', fontSize: '1rem' }}>{project.clientName}</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 0', color: '#4b5563', fontSize: '1rem' }}>Layanan / Kegiatan</td>
                  <td style={{ padding: '4px 16px 4px 8px', color: '#111827', fontSize: '1rem' }}>:</td>
                  <td style={{ padding: '4px 0', fontWeight: '600', fontSize: '1rem' }}>{project.photoType}</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 0', color: '#4b5563', fontSize: '1rem' }}>Tanggal Pemotretan</td>
                  <td style={{ padding: '4px 16px 4px 8px', color: '#111827', fontSize: '1rem' }}>:</td>
                  <td style={{ padding: '4px 0', fontWeight: '600', fontSize: '1rem' }}>
                    {project.shootDate ? project.shootDate : '-'}
                    {project.shootTime ? ` (${project.shootTime})` : ''}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ background: '#f9fafb', borderRadius: '12px', padding: '24px', marginBottom: '24px', border: '1px solid #e5e7eb' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: '700', margin: '0 0 20px 0', color: '#111827', borderBottom: '2px solid #e5e7eb', paddingBottom: '12px' }}>
              Detail Layanan
            </h3>

            <div style={{ marginBottom: '24px' }}>
              {project.items && project.items.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {project.items.map((item, index) => (
                    <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1, paddingRight: '20px' }}>
                        <p style={{ fontSize: '1.05rem', fontWeight: '700', color: '#111827', margin: '0 0 4px 0' }}>{item.name}</p>
                        <p style={{ fontSize: '0.9rem', color: '#6b7280', margin: 0 }}>
                          {item.qty} x {formatRp(item.price)}
                        </p>
                      </div>
                      <div style={{ fontSize: '1.05rem', fontWeight: '600', color: '#111827', whiteSpace: 'nowrap' }}>
                        {formatRp(Number(item.qty) * Number(item.price))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, paddingRight: '20px' }}>
                    <p style={{ fontSize: '1.1rem', fontWeight: '700', color: '#111827', margin: '0 0 6px 0' }}>{project.photoType}</p>
                    <p style={{ fontSize: '0.95rem', color: '#4b5563', margin: 0, lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                      {project.description || 'Paket Jasa Fotografi'}
                    </p>
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '600', color: '#111827', whiteSpace: 'nowrap' }}>
                    {formatRp(total)}
                  </div>
                </div>
              )}
            </div>

            <hr style={{ border: 'none', borderTop: '1px dashed #cbd5e1', margin: '0 0 24px 0' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ width: '45%' }}>
                <p style={{ fontWeight: '700', marginBottom: '8px', fontSize: '0.95rem', color: '#111827' }}>Metode Pembayaran:</p>
                <div style={{ background: 'white', padding: '16px', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                  <p style={{ margin: 0, color: '#4b5563', fontSize: '0.9rem', lineHeight: '1.6' }}>
                    {project.bankName || 'Bank Syariah Indonesia (BSI)'}<br />
                    <strong style={{ fontSize: '1.1rem', color: '#111827' }}>{project.bankAccountNumber || '7198894383'}</strong><br />
                    a.n. {project.bankAccountHolder || 'Farhan Hilmy'}
                  </p>
                </div>
              </div>

              <div style={{ width: '45%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ color: '#6b7280' }}>Total Harga:</span>
                  <span style={{ fontWeight: '600' }}>{formatRp(total)}</span>
                </div>

                {dp > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <span style={{ color: '#6b7280' }}>
                      Uang Muka (DP) {project.dpDate ? `(${formatDateStr(project.dpDate) || ''})` : ''}:
                    </span>
                    <span style={{ fontWeight: '600', color: '#166534', whiteSpace: 'nowrap' }}>({formatRp(dp)})</span>
                  </div>
                )}

                {lunas > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <span style={{ color: '#6b7280' }}>
                      Pelunasan {project.lunasDate ? `(${formatDateStr(project.lunasDate) || ''})` : ''}:
                    </span>
                    <span style={{ fontWeight: '600', color: '#166534', whiteSpace: 'nowrap' }}>({formatRp(lunas)})</span>
                  </div>
                )}

                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '16px',
                  paddingTop: '16px',
                  borderTop: '2px solid #111827',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <span style={{ fontWeight: '700', fontSize: '0.95rem', color: '#111827', whiteSpace: 'nowrap' }}>
                    {type === 'receipt_dp' || type === 'receipt' ? 'SISA TAGIHAN:' : 'TOTAL TAGIHAN:'}
                  </span>
                  <span style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--primary)', whiteSpace: 'nowrap', textAlign: 'right' }}>
                    {type === 'receipt' ? formatRp(0) : formatRp(sisa)}
                  </span>
                </div>

                <div style={{ marginTop: '24px', textAlign: 'right' }}>
                  <span style={{
                    display: 'inline-block',
                    padding: '8px 24px',
                    border: `3px solid ${statusColor}`,
                    color: statusColor,
                    fontWeight: '800',
                    fontSize: '1.3rem',
                    letterSpacing: '2px',
                    borderRadius: '4px',
                    transform: 'rotate(-3deg)'
                  }}>
                    {invoiceStatus}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '32px', textAlign: 'center', color: '#6b7280', fontSize: '0.9rem', borderTop: '1px solid #e5e7eb', paddingTop: '16px' }}>
            Terima kasih atas kepercayaan Anda menggunakan jasa kami. <br />
            Semoga hasil foto kami memberikan kenangan yang indah untuk Anda.
          </div>

        </main>
      </div>
    </>
  );
}
