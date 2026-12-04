import { useState, useEffect } from 'react'
import MartSellerLayout from '../../components/MartSellerLayout'
import api from '../../services/api'
import { SVC, svcShadow } from '../../utils/svcTheme'

const fmtRp   = (v) => 'Rp ' + Number(Math.abs(v) || 0).toLocaleString('id-ID')
const fmtDate = (d) => new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const TYPE_META = {
  order_income:         { label: 'Pendapatan Order',       icon: '💰', color: 'var(--k-accent)', rgb: 'var(--k-accent-rgb)' },
  platform_commission:  { label: 'Komisi Platform (COD)',  icon: '🏷️', color: 'var(--k-danger)', rgb: '192,67,92' },
  payout_settled:        { label: 'Payout Diterima',        icon: '🏦', color: 'var(--k-primary)', rgb: '40,55,75' },
  commission_collected:  { label: 'Komisi Dilunasi',        icon: '✅', color: 'var(--k-accent)', rgb: 'var(--k-accent-rgb)' },
  admin_credit:          { label: 'Koreksi Admin (+)',      icon: '🛡️', color: 'var(--k-accent)', rgb: 'var(--k-accent-rgb)' },
  admin_debit:           { label: 'Koreksi Admin (−)',      icon: '🛡️', color: 'var(--k-danger)', rgb: '192,67,92' },
}
const isCredit = (t) => ['order_income', 'payout_settled', 'admin_credit'].includes(t)

function TxRow({ tx }) {
  const meta = TYPE_META[tx.type] ?? { label: tx.type, icon: '💼', color: 'var(--k-primary2)', rgb: '29,41,57' }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--k-border)' }}>
      <div style={{ width: 38, height: 38, borderRadius: 12, background: `rgba(${meta.rgb},0.10)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
        {meta.icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--k-text)', marginBottom: 2 }}>{meta.label}</p>
        <p style={{ fontSize: 11, color: 'var(--k-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tx.description}</p>
        <p style={{ fontSize: 10, color: 'var(--k-muted)', marginTop: 2 }}>{fmtDate(tx.created_at)}</p>
      </div>
      <p style={{ fontSize: 14, fontWeight: 800, color: isCredit(tx.type) ? 'var(--k-accent)' : 'var(--k-danger)', flexShrink: 0 }}>
        {isCredit(tx.type) ? '+' : '-'}{fmtRp(tx.amount)}
      </p>
    </div>
  )
}

export default function SellerEarningsPage() {
  const [summary, setSummary] = useState(null)
  const [txs,     setTxs]     = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/partner/summary'),
      api.get('/partner/entries'),
    ]).then(([s, t]) => {
      setSummary(s.data)
      setTxs(Array.isArray(t.data) ? t.data : (t.data?.data ?? []))
    }).catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  // Pisahkan entri ledger ZasaShop dari lainnya
  const martTxs  = txs.filter(t => t.service_module === 'zasamart')
  const totalIncome = martTxs
    .filter(t => t.type === 'order_income')
    .reduce((s, t) => s + Number(t.amount), 0)

  if (loading) return (
    <MartSellerLayout title="Pendapatan Saya">
      <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
        <div style={{ width: 24, height: 24, border: `3px solid ${SVC.zasashop.fg}`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    </MartSellerLayout>
  )

  const balance = summary?.balance ?? 0
  const isDebt  = balance < 0

  return (
    <MartSellerLayout title="Pendapatan Saya">
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>

        {/* Ledger card */}
        <div style={{
          background: isDebt ? 'var(--k-danger)' : 'var(--k-wallet-bg)',
          borderRadius: 20, padding: '24px 22px', position: 'relative', overflow: 'hidden',
          boxShadow: isDebt ? '0 10px 24px -8px rgba(192,67,92,0.45)' : svcShadow(SVC.wallet.rgb, true),
        }}>
          <div style={{ position: 'absolute', right: -20, top: -20, width: 110, height: 110, borderRadius: '50%', background: 'rgba(255,255,255,0.08)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', right: 40, bottom: -30, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative' }}>
            <p style={{ color: isDebt ? '#fff' : 'var(--k-wallet-fg)', opacity: 0.75, fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 }}>
              {isDebt ? 'Utang Komisi' : 'Ledger Komisi'}
            </p>
            <p style={{ color: isDebt ? '#fff' : 'var(--k-wallet-fg)', fontSize: 34, fontWeight: 900, letterSpacing: '-0.5px', marginBottom: 4, textShadow: '0 1px 0 rgba(255,255,255,0.4)' }}>
              {fmtRp(balance)}
            </p>
            {isDebt && (
              <p style={{ color: '#fff', opacity: 0.85, fontSize: 12 }}>⚠️ Hubungi admin untuk melunasi utang komisi</p>
            )}
            {!isDebt && (
              <p style={{ color: 'var(--k-wallet-fg)', opacity: 0.65, fontSize: 12 }}>Payout ke rekening diproses manual oleh admin</p>
            )}
          </div>
        </div>

        {/* Ringkasan pendapatan ZasaShop */}
        <div style={{ background: 'var(--k-card)', borderRadius: 16, border: '1px solid var(--k-border)', padding: '16px' }}>
          <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--k-text)', marginBottom: 12 }}>Ringkasan ZasaShop</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { label: 'Total Pendapatan', value: fmtRp(totalIncome), icon: '💰', color: 'var(--k-accent)' },
              { label: 'Transaksi Mart',   value: martTxs.length,     icon: '📊', color: SVC.zasashop.fg },
            ].map(s => (
              <div key={s.label} style={{ background: 'var(--k-bg)', borderRadius: 12, padding: '12px', border: '1px solid var(--k-border)' }}>
                <p style={{ fontSize: 10, color: 'var(--k-muted)', marginBottom: 4 }}>{s.icon} {s.label}</p>
                <p style={{ fontSize: 16, fontWeight: 900, color: s.color }}>{s.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Riwayat ledger */}
        <div style={{ background: 'var(--k-card)', borderRadius: 16, border: '1px solid var(--k-border)', padding: '16px' }}>
          <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--k-text)', marginBottom: 4 }}>Riwayat Ledger</p>
          <p style={{ fontSize: 11, color: 'var(--k-muted)', marginBottom: 12 }}>Semua aktivitas pendapatan & komisi Anda</p>
          {txs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--k-muted)' }}>
              <p style={{ fontSize: 32, marginBottom: 8 }}>💳</p>
              <p style={{ fontSize: 13, fontWeight: 600 }}>Belum ada transaksi</p>
            </div>
          ) : (
            txs.map(tx => <TxRow key={tx.id} tx={tx} />)
          )}
        </div>

      </div>
    </MartSellerLayout>
  )
}
