import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import BottomNav from '../components/BottomNav'
import api from '../services/api'
import { SVC, svcShadow, Gloss } from '../utils/svcTheme'

const TYPE_LABELS = {
  order_income:        'Pendapatan Order',
  platform_commission: 'Komisi Platform (COD)',
  payout_settled:      'Payout Diterima',
  commission_collected:'Komisi Dilunasi',
  admin_credit:        'Koreksi Admin (+)',
  admin_debit:         'Koreksi Admin (−)',
}
const TYPE_EMOJI = {
  order_income:        '💰',
  platform_commission: '🏷️',
  payout_settled:       '🏦',
  commission_collected: '✅',
  admin_credit:        '🛡️',
  admin_debit:         '🛡️',
}
// Entri yang MENAMBAH ledger (balance_after > balance_before secara semantik)
const isCredit = (t) => ['order_income', 'payout_settled', 'admin_credit'].includes(t)

function fmtRp(v) { return 'Rp ' + Number(Math.abs(v) || 0).toLocaleString('id-ID') }
function fmtDate(d) {
  return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export default function PartnerEarningsPage() {
  const [summary,  setSummary]  = useState(null)
  const [entries,  setEntries]  = useState([])
  const [page,     setPage]     = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [loading,  setLoading]  = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  const loadEntries = useCallback(async (p = 1) => {
    const r = await api.get('/partner/entries', { params: { page: p } })
    setEntries(prev => p === 1 ? (r.data.data ?? []) : [...prev, ...(r.data.data ?? [])])
    setPage(r.data.current_page ?? p)
    setLastPage(r.data.last_page ?? 1)
  }, [])

  useEffect(() => {
    Promise.all([
      api.get('/partner/summary'),
      loadEntries(1),
    ]).then(([s]) => {
      setSummary(s.data)
    }).finally(() => setLoading(false))
  }, [loadEntries])

  const loadMore = async () => {
    if (page >= lastPage) return
    setLoadingMore(true)
    try { await loadEntries(page + 1) } finally { setLoadingMore(false) }
  }

  if (loading) return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 28, height: 28, border: '2.5px solid var(--k-accent)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )

  const balance = summary?.balance ?? 0
  const isDebt  = balance < 0

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 100 }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div style={{ padding: '52px 20px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <Link to="/dashboard" style={{ width: 40, height: 40, borderRadius: 14, background: 'var(--k-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--k-text)', textDecoration: 'none', fontSize: 18, boxShadow: 'var(--k-shadow), var(--k-inset-hi)' }}>←</Link>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--k-text)' }}>Pendapatan</h1>
        </div>

        {/* Ledger Card */}
        <div style={{
          borderRadius: 22,
          background: isDebt ? 'var(--k-danger)' : 'var(--k-wallet-bg)',
          padding: '20px 18px', position: 'relative', overflow: 'hidden',
          boxShadow: isDebt ? '0 10px 24px -8px rgba(192,67,92,0.45)' : svcShadow(SVC.wallet.rgb, true),
        }}>
          <Gloss />
          <div style={{ position: 'relative' }}>
            <p style={{ color: isDebt ? '#fff' : 'var(--k-wallet-fg)', opacity: 0.8, fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 7 }}>
              {isDebt ? 'Utang Komisi' : 'Ledger Komisi'}
            </p>
            <p style={{ color: isDebt ? '#fff' : 'var(--k-wallet-fg)', fontSize: 30, fontWeight: 900, letterSpacing: '-0.02em', marginBottom: 4 }}>
              {fmtRp(balance)}
            </p>
            {isDebt && (
              <div style={{ marginTop: 14, padding: '9px 13px', borderRadius: 11, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 15 }}>⚠️</span>
                <p style={{ fontSize: 11, color: '#fff', fontWeight: 600 }}>
                  Utang komisi COD. Hubungi admin untuk melunasi.
                </p>
              </div>
            )}
            {!isDebt && (
              <div style={{ marginTop: 14, padding: '9px 13px', borderRadius: 11, background: 'rgba(255,255,255,0.35)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 15 }}>ℹ️</span>
                <p style={{ fontSize: 11, color: 'var(--k-wallet-fg)', fontWeight: 600 }}>
                  Halaman ini bersifat ringkasan saja. Pembayaran ke rekening Anda diproses manual oleh admin.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* Riwayat Ledger */}
        <div>
          <p style={{ color: 'var(--k-muted)', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 14 }}>Riwayat Ledger</p>

          {entries.length === 0 ? (
            <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 20, padding: '40px 20px', textAlign: 'center' }}>
              <p style={{ fontSize: 32, marginBottom: 10 }}>📭</p>
              <p style={{ color: 'var(--k-muted)', fontSize: 14 }}>Belum ada riwayat</p>
            </div>
          ) : (
            <>
              <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 20, overflow: 'hidden' }}>
                {entries.map((tx, i) => (
                  <div key={tx.id ?? i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 18px', borderTop: i === 0 ? 'none' : '1px solid var(--k-border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 42, height: 42, borderRadius: 13, flexShrink: 0,
                        background: isCredit(tx.type) ? 'rgba(var(--k-accent-rgb),0.1)' : 'rgba(var(--k-danger-rgb),0.1)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
                        {TYPE_EMOJI[tx.type] ?? '💫'}
                      </div>
                      <div>
                        <p style={{ color: 'var(--k-text)', fontSize: 14, fontWeight: 600, marginBottom: 3 }}>{TYPE_LABELS[tx.type] ?? tx.type}</p>
                        <p style={{ color: 'var(--k-muted)', fontSize: 12 }}>{fmtDate(tx.created_at)}</p>
                        {tx.description && (
                          <p style={{ color: 'var(--k-muted)', fontSize: 11, marginTop: 1, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tx.description}</p>
                        )}
                      </div>
                    </div>
                    <p style={{ fontSize: 14, fontWeight: 700, flexShrink: 0, color: isCredit(tx.type) ? 'var(--k-accent)' : 'var(--k-danger)' }}>
                      {isCredit(tx.type) ? '+' : '−'}{fmtRp(tx.amount)}
                    </p>
                  </div>
                ))}
              </div>
              {page < lastPage && (
                <button onClick={loadMore} disabled={loadingMore} style={{
                  width: '100%', marginTop: 12, padding: '12px', borderRadius: 14, border: '1px solid var(--k-border)',
                  background: 'var(--k-card)', color: 'var(--k-sub)', fontSize: 13, fontWeight: 700,
                  cursor: loadingMore ? 'not-allowed' : 'pointer', opacity: loadingMore ? 0.6 : 1,
                }}>
                  {loadingMore ? 'Memuat...' : 'Muat Lebih Banyak'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  )
}
