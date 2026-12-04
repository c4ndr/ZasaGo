import { useState, useEffect, useCallback } from 'react'
import AdminLayout from '../../components/AdminLayout'
import api from '../../services/api'
import { SVC, svcShadow } from '../../utils/svcTheme'

const fmtRp = (v) => 'Rp ' + Number(v || 0).toLocaleString('id-ID')
const fmtDt = (s) => s ? new Date(s).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'

const MODULE_LABEL = {
  'App\\Models\\RideOrder':  'ZasaGo',
  'App\\Models\\FoodOrder':  'ZasaFood',
  'App\\Models\\HomeOrder':  'ZasaHome',
  'App\\Models\\ServOrder':  'ZasaServis',
  'App\\Models\\MartOrder':  'ZasaShop',
}
function moduleLabel(type) {
  if (!type) return '-'
  return MODULE_LABEL[type] ?? type.split('\\').pop()?.replace('Order', '') ?? type
}

const STATUS_META = {
  pending:   { label: 'Menunggu',  color: 'var(--k-warn)',   bg: 'rgba(246,173,85,0.12)' },
  processed: { label: 'Diproses',  color: '#10B981',          bg: 'rgba(16,185,129,0.12)' },
  rejected:  { label: 'Ditolak',   color: 'var(--k-danger)', bg: 'rgba(var(--k-danger-rgb),0.12)' },
}

// ── Modal konfirmasi proses/tolak ────────────────────────────────────────────
function ProcessModal({ refund, status, onClose, onDone }) {
  const [notes,   setNotes]   = useState('')
  const [loading, setLoading] = useState(false)
  const [err,     setErr]     = useState('')
  const isProcess = status === 'processed'

  const submit = async () => {
    setLoading(true); setErr('')
    try {
      await api.post(`/admin/refunds/${refund.id}/process`, { status, notes })
      onDone()
    } catch (e) {
      setErr(e.response?.data?.message ?? 'Gagal memproses refund')
    } finally { setLoading(false) }
  }

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 420, background: 'var(--k-surface)', borderRadius: 18, border: '1px solid var(--k-border)', padding: 20 }}>
          <p style={{ fontSize: 16, fontWeight: 800, color: 'var(--k-text)', marginBottom: 6 }}>
            {isProcess ? '✅ Proses Refund' : '❌ Tolak Refund'}
          </p>
          <p style={{ fontSize: 12, color: 'var(--k-muted)', marginBottom: 14, lineHeight: 1.6 }}>
            {isProcess
              ? 'Pastikan Anda SUDAH mentransfer dana secara manual ke rekening/metode pembayaran customer sebelum menekan konfirmasi. Tindakan ini hanya mencatat status, tidak mengirim uang otomatis.'
              : 'Permintaan refund ini akan ditandai ditolak dan tidak akan diproses.'}
          </p>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-muted)', marginBottom: 4 }}>
            Customer: <span style={{ color: 'var(--k-text)' }}>{refund.user?.name ?? '-'}</span>
          </p>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-muted)', marginBottom: 12 }}>
            Jumlah: <span style={{ color: 'var(--k-text)' }}>{fmtRp(refund.amount)}</span>
          </p>

          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-muted)', marginBottom: 6 }}>Catatan (opsional)</p>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
            placeholder={isProcess ? 'Contoh: Ditransfer via BCA 12 Des 2026' : 'Contoh: Tidak memenuhi syarat refund'}
            style={{ width: '100%', padding: '11px 13px', borderRadius: 10, border: '1px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-text)', fontSize: 13, resize: 'vertical', boxSizing: 'border-box' }} />

          {err && <p style={{ fontSize: 12, color: 'var(--k-danger)', marginTop: 10 }}>⚠ {err}</p>}

          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button onClick={onClose} style={{ flex: 1, padding: '12px', borderRadius: 10, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              Batal
            </button>
            <button onClick={submit} disabled={loading} style={{
              flex: 1, padding: '12px', borderRadius: 10, border: 'none', cursor: loading ? 'not-allowed' : 'pointer',
              fontWeight: 800, fontSize: 13, color: '#fff', opacity: loading ? 0.7 : 1,
              background: isProcess ? '#10B981' : 'var(--k-danger)',
            }}>
              {loading ? 'Memproses...' : isProcess ? 'Konfirmasi Sudah Transfer' : 'Konfirmasi Tolak'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

export default function AdminRefundPage() {
  const [status,  setStatus]  = useState('pending') // 'pending' | 'all'
  const [refunds, setRefunds] = useState(null)
  const [page,    setPage]    = useState(1)
  const [modal,   setModal]   = useState(null) // { refund, status }

  const load = useCallback(async (p = 1) => {
    setRefunds(null)
    try {
      const r = await api.get('/admin/refunds', { params: { status, page: p } })
      setRefunds(r.data); setPage(p)
    } catch { setRefunds({ data: [] }) }
  }, [status])

  useEffect(() => { load(1) }, [load])

  return (
    <AdminLayout title="Refund">
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>

        {/* Hero */}
        <div style={{ borderRadius: 16, padding: '18px', position: 'relative', overflow: 'hidden', background: SVC.wallet.bg, boxShadow: svcShadow(SVC.wallet.rgb, true) }}>
          <div style={{ position: 'relative' }}>
            <p style={{ color: SVC.wallet.fg, opacity: 0.75, fontSize: 12, fontWeight: 600, marginBottom: 4 }}>↩️ Antrean Refund</p>
            <p style={{ color: SVC.wallet.fg, fontSize: 16, fontWeight: 900, margin: 0 }}>Proses Refund Manual Customer</p>
            <p style={{ color: SVC.wallet.fg, opacity: 0.65, fontSize: 12, marginTop: 4 }}>
              Dana customer ada di Tripay/bank, bukan di ledger internal — "Proses" di sini hanya mencatat status setelah admin transfer manual.
            </p>
          </div>
        </div>

        {/* Filter status */}
        <div style={{ display: 'flex', gap: 0, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--k-border)' }}>
          {[['pending','⏳ Menunggu'], ['all','📋 Semua']].map(([k,l]) => (
            <button key={k} onClick={() => setStatus(k)}
              style={{ flex: 1, padding: '11px', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
                background: status === k ? 'var(--k-accent)' : 'var(--k-card)',
                color: status === k ? '#0C0C16' : 'var(--k-muted)' }}>
              {l}
            </button>
          ))}
        </div>

        {/* List */}
        {refunds === null ? (
          <p style={{ textAlign: 'center', color: 'var(--k-muted)', padding: 32 }}>Memuat...</p>
        ) : refunds.data?.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, background: 'var(--k-card)', borderRadius: 14, border: '1px solid var(--k-border)' }}>
            <p style={{ fontSize: 28 }}>📭</p>
            <p style={{ color: 'var(--k-muted)', fontSize: 13 }}>Tidak ada permintaan refund</p>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {refunds.data.map(r => {
                const meta = STATUS_META[r.status] ?? STATUS_META.pending
                return (
                  <div key={r.id} style={{ background: 'var(--k-card)', borderRadius: 14, padding: '14px 16px', border: '1px solid var(--k-border)' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--k-text)', margin: 0 }}>{r.user?.name ?? 'Customer'}</p>
                          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: meta.bg, color: meta.color }}>{meta.label}</span>
                        </div>
                        <p style={{ fontSize: 11, color: 'var(--k-muted)', margin: 0 }}>
                          {moduleLabel(r.payable_type)} #{r.payable_id}
                        </p>
                        <p style={{ fontSize: 12, color: 'var(--k-sub)', margin: '6px 0 0', lineHeight: 1.5 }}>{r.reason || '-'}</p>
                        <p style={{ fontSize: 10, color: 'var(--k-muted)', margin: '6px 0 0' }}>{fmtDt(r.created_at)}</p>
                      </div>
                      <p style={{ fontSize: 15, fontWeight: 900, color: 'var(--k-text)', margin: 0, flexShrink: 0 }}>{fmtRp(r.amount)}</p>
                    </div>

                    {r.status === 'pending' && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                        <button onClick={() => setModal({ refund: r, status: 'processed' })}
                          style={{ flex: 1, padding: '10px', borderRadius: 10, border: 'none', background: '#10B981', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
                          ✅ Proses
                        </button>
                        <button onClick={() => setModal({ refund: r, status: 'rejected' })}
                          style={{ flex: 1, padding: '10px', borderRadius: 10, border: '1px solid var(--k-danger)', background: 'transparent', color: 'var(--k-danger)', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
                          ❌ Tolak
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {refunds.last_page > 1 && (
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                <button disabled={page <= 1} onClick={() => load(page - 1)}
                  style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', cursor: 'pointer' }}>← Prev</button>
                <span style={{ padding: '8px 12px', color: 'var(--k-muted)', fontSize: 12 }}>{page}/{refunds.last_page}</span>
                <button disabled={page >= refunds.last_page} onClick={() => load(page + 1)}
                  style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', cursor: 'pointer' }}>Next →</button>
              </div>
            )}
          </>
        )}
      </div>

      {modal && (
        <ProcessModal
          refund={modal.refund} status={modal.status}
          onClose={() => setModal(null)}
          onDone={() => { setModal(null); load(page) }}
        />
      )}
    </AdminLayout>
  )
}
