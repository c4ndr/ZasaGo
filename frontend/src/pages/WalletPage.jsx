import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import BottomNav from '../components/BottomNav'
import useAppInfo from '../hooks/useAppInfo'
import api from '../services/api'
import { SVC, svcShadow, Gloss } from '../utils/svcTheme'

const TYPE_LABELS = {
  topup:               'Top Up',
  withdraw:            'Withdraw',
  order_payment:       'Bayar Order',
  order_income:        'Pendapatan',
  commission:          'Komisi',
  platform_commission: 'Komisi Platform',
  refund:              'Withdraw Dibatalkan',
  jastip_discount:     'Diskon JastipQu',
  mart_payment:        'Bayar Mart',
  mart_refund:         'Refund Mart',
  admin_credit:        'Kredit Admin',
  admin_debit:         'Debit Admin',
}
const TYPE_EMOJI = {
  topup:               '⬇️',
  withdraw:            '⬆️',
  order_payment:       '💳',
  order_income:        '💰',
  commission:          '🏷️',
  platform_commission: '🏷️',
  refund:              '↩️',
  jastip_discount:     '⚡',
  mart_payment:        '🛒',
  mart_refund:         '↩️',
  admin_credit:        '🛡️',
  admin_debit:         '🛡️',
}
const isCredit = (t) => ['topup', 'order_income', 'jastip_discount', 'mart_refund', 'admin_credit'].includes(t)
const isInfo   = (t) => t === 'refund'
function fmtRp(v) { return 'Rp ' + Number(v || 0).toLocaleString('id-ID') }
function fmtDate(d) {
  return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

/* Warna disamakan dgn registry status terpusat (statusTones.js);
   'expired' dibiarkan netral (bukan "dibatalkan" secara semantik). */
const TOPUP_STATUS = {
  pending:   { label: 'Menunggu Konfirmasi', color: '#6B3410', bg: '#FBE3C9', icon: '⏳', steps: ['Diajukan','Menunggu Admin','Saldo Ditambahkan'], active: 1 },
  confirmed: { label: 'Dikonfirmasi',        color: '#1F4A36', bg: '#CDEBD7', icon: '✅', steps: ['Diajukan','Dikonfirmasi Admin','Saldo Ditambahkan'], active: 3 },
  rejected:  { label: 'Ditolak',            color: '#8A2A21', bg: '#F9D6D2', icon: '❌', steps: ['Diajukan','Ditolak Admin','—'], active: -1 },
  expired:   { label: 'Kedaluwarsa',        color: '#A0A0BC', bg: 'rgba(160,160,188,0.1)', icon: '⌛', steps: ['Diajukan','Kedaluwarsa','—'], active: -1 },
}
const WD_STATUS = {
  pending:   { label: 'Menunggu Diproses', color: '#6B3410', bg: '#FBE3C9', icon: '⏳', steps: ['Diajukan','Menunggu Admin','Dana Dikirim'], active: 1 },
  processing: { label: 'Sedang Diproses',  color: '#3F2A80', bg: '#E6DCFA', icon: '🔄', steps: ['Diajukan','Sedang Diproses','Dana Dikirim'], active: 2 },
  completed: { label: 'Dana Terkirim',     color: '#1F4A36', bg: '#CDEBD7', icon: '✅', steps: ['Diajukan','Diproses Admin','Dana Terkirim'], active: 3 },
  rejected:  { label: 'Ditolak',           color: '#8A2A21', bg: '#F9D6D2', icon: '❌', steps: ['Diajukan','Ditolak Admin','Saldo Dikembalikan'], active: -1 },
}

function MiniTimeline({ steps, active }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginTop: 8 }}>
      {steps.map((s, i) => {
        const done   = active > i || (active === -1 && i === 1)
        const isFail = active === -1 && i === 1
        const isLast = i === steps.length - 1
        const dotColor = isFail ? 'var(--k-danger)' : done ? 'var(--k-accent)' : 'var(--k-border)'
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', flex: isLast ? 0 : 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: dotColor, border: `1.5px solid ${dotColor}`, flexShrink: 0 }} />
              <span style={{ fontSize: 9, color: isFail ? 'var(--k-danger)' : done ? 'var(--k-accent)' : 'var(--k-muted)', whiteSpace: 'nowrap', fontWeight: done ? 700 : 400 }}>
                {s}
              </span>
            </div>
            {!isLast && <div style={{ flex: 1, height: 1.5, background: done ? 'var(--k-accent)' : 'var(--k-border)', margin: '0 2px', marginBottom: 14 }} />}
          </div>
        )
      })}
    </div>
  )
}

function PendingCard({ icon, label, amount, status, note, color, type = 'topup', confirmedAt, processedAt, method }) {
  const [open, setOpen] = useState(false)
  const meta = type === 'topup' ? (TOPUP_STATUS[status] ?? TOPUP_STATUS.pending) : (WD_STATUS[status] ?? WD_STATUS.pending)

  const METHOD_LABEL = {
    bank_manual:      'Transfer Manual',
    virtual_account:  'Virtual Account',
    qris:             'QRIS',
    ipaymu_va:        'VA iPaymu',
    ipaymu_qris:      'QRIS iPaymu',
    midtrans:         'Midtrans',
  }

  return (
    <div style={{ padding: '12px 0', borderBottom: '1px solid var(--k-border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: 12, background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
          {meta.icon}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--k-text)', marginBottom: 2 }}>{label}</p>
          {note && <p style={{ fontSize: 11, color: 'var(--k-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{note}</p>}
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <p style={{ fontSize: 14, fontWeight: 800, color, marginBottom: 4 }}>{fmtRp(amount)}</p>
          <span style={{ padding: '2px 8px', borderRadius: 100, fontSize: 10, fontWeight: 700, background: meta.bg, color: meta.color }}>
            {meta.label}
          </span>
        </div>
        <button onClick={() => setOpen(v => !v)} style={{ background: 'none', border: 'none', color: 'var(--k-muted)', cursor: 'pointer', fontSize: 14, padding: '0 4px', flexShrink: 0 }}>
          {open ? '▲' : '▼'}
        </button>
      </div>

      {open && (
        <div style={{ marginTop: 10, paddingLeft: 52 }}>
          <MiniTimeline steps={meta.steps} active={meta.active} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10 }}>
            {method && (
              <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>
                Metode: <strong style={{ color: 'var(--k-sub)' }}>{METHOD_LABEL[method] ?? method}</strong>
              </p>
            )}
            {confirmedAt && (
              <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>
                Diproses: <strong style={{ color: 'var(--k-sub)' }}>{fmtDate(confirmedAt)}</strong>
              </p>
            )}
            {processedAt && (
              <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>
                Diproses: <strong style={{ color: 'var(--k-sub)' }}>{fmtDate(processedAt)}</strong>
              </p>
            )}
            {note && status === 'rejected' && (
              <p style={{ fontSize: 11, color: 'var(--k-danger)' }}>
                Alasan: {note}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function WalletPage() {
  const { user }  = useAuth()
  const { wallet_enabled: walletEnabled } = useAppInfo()
  const isMitra   = user?.role?.startsWith('mitra')
  const [summary,      setSummary]      = useState(null)
  const [transactions, setTransactions] = useState([])
  const [pendingTopup,   setPendingTopup]   = useState([])
  const [pendingWithdraw, setPendingWithdraw] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/wallet/summary'),
      api.get('/wallet/transactions'),
      api.get('/topup/history'),
      isMitra ? api.get('/withdraw/history') : Promise.resolve({ data: { data: [] } }),
    ]).then(([s, t, tu, wd]) => {
      setSummary(s.data)
      setTransactions(t.data.data ?? [])
      const topups = (tu.data.data ?? []).filter(r => ['pending', 'processing', 'confirmed', 'rejected'].includes(r.status)).slice(0, 5)
      setPendingTopup(topups)
      const wds = (wd.data.data ?? []).filter(r => ['pending', 'processing', 'rejected'].includes(r.status)).slice(0, 5)
      setPendingWithdraw(wds)
    }).finally(() => setLoading(false))
  }, [isMitra])

  if (loading) return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 28, height: 28, border: '2.5px solid var(--k-accent)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 100 }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div style={{ padding: '52px 20px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <Link to="/dashboard" style={{ width: 40, height: 40, borderRadius: 14, background: 'var(--k-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--k-text)', textDecoration: 'none', fontSize: 18, boxShadow: 'var(--k-shadow), var(--k-inset-hi)' }}>←</Link>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--k-text)' }}>Wallet</h1>
        </div>

        {/* Balance Card */}
        <div style={{ borderRadius: 22, background: 'var(--k-wallet-bg)', padding: '20px 18px', position: 'relative', overflow: 'hidden', boxShadow: svcShadow(SVC.wallet.rgb, true) }}>
          <Gloss />
          <div style={{ position: 'relative' }}>
          <p style={{ color: 'var(--k-wallet-fg)', opacity: 0.8, fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 7 }}>Saldo Tersedia</p>
          <p style={{ color: 'var(--k-wallet-fg)', fontSize: 30, fontWeight: 900, letterSpacing: '-0.02em', marginBottom: 4 }}>
            {fmtRp(summary?.available ?? 0)}
          </p>
          {(summary?.locked_balance ?? 0) > 0 && (
            <p style={{ color: 'var(--k-wallet-fg)', opacity: 0.65, fontSize: 11 }}>🔒 Terkunci: {fmtRp(summary.locked_balance)}</p>
          )}

          {(!walletEnabled && !isMitra) ? (
            <div style={{ marginTop: 14, padding: '9px 13px', borderRadius: 11, background: 'rgba(255,255,255,0.35)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 15 }}>🔒</span>
              <p style={{ fontSize: 11, color: 'var(--k-wallet-fg)', fontWeight: 600 }}>Top up sementara tidak tersedia</p>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 9, marginTop: 18 }}>
              <Link to="/topup" style={{ flex: 1, display: 'block', textDecoration: 'none', padding: '10px 7px', borderRadius: 999, textAlign: 'center', background: 'var(--k-primary)', color: '#fff', fontSize: 12, fontWeight: 700, boxShadow: '0 4px 10px -2px rgba(30,40,55,0.4), inset 0 1px 0 rgba(255,255,255,0.15)' }}>
                ⬇ Top Up
              </Link>
              {isMitra && (
                <Link to="/withdraw" style={{ flex: 1, display: 'block', textDecoration: 'none', padding: '10px 7px', borderRadius: 999, textAlign: 'center', background: 'var(--k-surface)', color: 'var(--k-wallet-fg)', fontSize: 12, fontWeight: 700, boxShadow: '0 3px 8px rgba(122,74,34,0.18), inset 0 1px 0 rgba(255,255,255,0.7)' }}>
                  ⬆ Withdraw
                </Link>
              )}
            </div>
          )}
          </div>
        </div>
      </div>

      <div style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* Pending Requests */}
        {(pendingTopup.length > 0 || pendingWithdraw.length > 0) && (
          <div style={{ background: 'var(--k-card)', border: '1px solid rgba(var(--k-warn-rgb),0.3)', borderRadius: 20, padding: '16px 18px' }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-warn)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              📋 Status Transaksi
            </p>
            {pendingTopup.map(r => {
              const METHOD_ICON = {
                qris: '⚡', ipaymu_qris: '⚡',
                virtual_account: '🏦', ipaymu_va: '🏦',
                midtrans: '💳',
              }
              const METHOD_NAME = {
                bank_manual: 'Transfer Manual', virtual_account: 'Virtual Account',
                qris: 'QRIS', ipaymu_va: 'VA iPaymu', ipaymu_qris: 'QRIS iPaymu',
                midtrans: 'Midtrans',
              }
              return (
              <PendingCard key={r.id}
                icon={METHOD_ICON[r.method] ?? '📋'}
                label={`Top Up ${METHOD_NAME[r.method] ?? r.method}`}
                amount={r.amount} status={r.status} color="#00C896"
                type="topup" method={r.method} confirmedAt={r.confirmed_at} />
              )
            })}
            {pendingWithdraw.map(r => (
              <PendingCard key={r.id} icon="⬆️"
                label={`Withdraw ke ${r.destination_type?.toUpperCase()}`}
                amount={r.amount} status={r.status}
                note={r.status === 'rejected' ? r.notes : `${r.destination_name} · ${r.destination_number}`}
                color="#F6AD55" type="withdraw" processedAt={r.processed_at} />
            ))}
          </div>
        )}

        {/* Riwayat Transaksi */}
        <div>
          <p style={{ color: 'var(--k-muted)', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 14 }}>Riwayat Transaksi</p>

          {transactions.length === 0 ? (
            <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 20, padding: '40px 20px', textAlign: 'center' }}>
              <p style={{ fontSize: 32, marginBottom: 10 }}>📭</p>
              <p style={{ color: 'var(--k-muted)', fontSize: 14 }}>Belum ada transaksi</p>
            </div>
          ) : (
            <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 20, overflow: 'hidden' }}>
              {transactions.map((tx, i) => (
                <div key={tx.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 18px', borderTop: i === 0 ? 'none' : '1px solid var(--k-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 42, height: 42, borderRadius: 13, flexShrink: 0,
                      background: isInfo(tx.type) ? 'rgba(var(--k-warn-rgb),0.1)' : isCredit(tx.type) ? 'rgba(var(--k-accent-rgb),0.1)' : 'rgba(var(--k-danger-rgb),0.1)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
                      {TYPE_EMOJI[tx.type] ?? '💫'}
                    </div>
                    <div>
                      <p style={{ color: 'var(--k-text)', fontSize: 14, fontWeight: 600, marginBottom: 3 }}>{TYPE_LABELS[tx.type] ?? tx.type}</p>
                      <p style={{ color: 'var(--k-muted)', fontSize: 12 }}>{fmtDate(tx.created_at)}</p>
                      {tx.description && isInfo(tx.type) && (
                        <p style={{ color: 'var(--k-muted)', fontSize: 11, marginTop: 1, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tx.description}</p>
                      )}
                    </div>
                  </div>
                  {isInfo(tx.type) ? (
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-warn)' }}>🔓 Dikembalikan</p>
                      <p style={{ fontSize: 13, color: 'var(--k-sub)' }}>{fmtRp(tx.amount)}</p>
                    </div>
                  ) : (
                    <p style={{ fontSize: 14, fontWeight: 700, flexShrink: 0, color: isCredit(tx.type) ? 'var(--k-accent)' : 'var(--k-danger)' }}>
                      {isCredit(tx.type) ? '+' : '−'}{fmtRp(tx.amount)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Link ke riwayat lengkap */}
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/topup" style={{ flex: 1, padding: '12px', borderRadius: 14, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-sub)', textDecoration: 'none', fontSize: 13, fontWeight: 700, textAlign: 'center', display: 'block' }}>
            Riwayat Top Up
          </Link>
          {isMitra && (
            <Link to="/withdraw" style={{ flex: 1, padding: '12px', borderRadius: 14, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-sub)', textDecoration: 'none', fontSize: 13, fontWeight: 700, textAlign: 'center', display: 'block' }}>
              Riwayat Withdraw
            </Link>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  )
}
