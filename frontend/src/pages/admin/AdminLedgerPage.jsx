import { useState, useEffect, useCallback } from 'react'
import AdminLayout from '../../components/AdminLayout'
import api from '../../services/api'
import { SVC, svcShadow } from '../../utils/svcTheme'

const fmtRp  = (v) => 'Rp ' + Number(Math.abs(v) || 0).toLocaleString('id-ID')
const fmtDt  = (s) => s ? new Date(s).toLocaleString('id-ID', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '-'

// Warna hex literal (bukan var(--k-*)) di TYPE_LABEL/mode-toggle sengaja
// dipertahankan -- dikonsumsi lewat alpha-blend dinamis `${color}18`/rgba(${rgb},x)
// di atas var(--k-card) yang reaktif tema, butuh medium-brightness dual-mode-safe.
const TYPE_LABEL = {
  order_income:         { label: 'Pendapatan Order',      color: '#10B981', rgb: '16,185,129', sign: '+' },
  platform_commission:  { label: 'Komisi Platform (COD)', color: '#C0435C', rgb: '192,67,92',  sign: '-' },
  payout_settled:        { label: 'Payout Diterima',       color: '#C0435C', rgb: '192,67,92',  sign: '-' },
  commission_collected:  { label: 'Komisi Dilunasi',       color: '#10B981', rgb: '16,185,129', sign: '+' },
  admin_credit:          { label: 'Koreksi Admin (+)',     color: 'var(--k-primary)', rgb: '40,55,75',   sign: '+' },
  admin_debit:           { label: 'Koreksi Admin (−)',     color: 'var(--k-warn)',    rgb: '184,134,11', sign: '-' },
}

const ROLE_LABEL = {
  customer:   'Customer',
  mitra_motor:'Mitra Motor',
  mitra_mobil:'Mitra Mobil',
  seller:     'Pedagang',
  merchant:   'Merchant',
}

// ── Chip warna role ──────────────────────────────────────────────────────────
function RoleChip({ role }) {
  const colors = {
    customer:    { color: 'var(--k-primary)',  rgb: 'var(--k-primary-rgb)' },
    mitra_motor: { color: '#10B981',           rgb: '16,185,129' },
    mitra_mobil: { color: 'var(--k-accent)',   rgb: 'var(--k-accent-rgb)'  },
    seller:      { color: 'var(--k-primary2)', rgb: '26,38,56'   },
    merchant:    { color: 'var(--k-primary)',  rgb: 'var(--k-primary-rgb)' },
  }
  const c = colors[role] || { color: '#6B7280', rgb: '107,114,128' }
  return (
    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: `rgba(${c.rgb},0.13)`, color: c.color }}>
      {ROLE_LABEL[role] || role}
    </span>
  )
}

// ── Form aksi generik: amount + note, submit ke endpoint tertentu ──────────────
function ActionForm({ title, hint, amountLabel = 'Jumlah (Rp)', noteLabel = 'Catatan', noteRequired = false,
  allowNegative = false, submitLabel, submitColor, onSubmit, onDone, quickAmounts }) {
  const [amount,  setAmount]  = useState('')
  const [note,    setNote]    = useState('')
  const [msg,     setMsg]     = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    const n = Number(amount)
    if (!amount || n === 0 || (!allowNegative && n < 0)) { setMsg('Jumlah tidak valid'); return }
    if (noteRequired && !note.trim()) { setMsg('Catatan wajib diisi'); return }
    setLoading(true); setMsg('')
    try {
      await onSubmit({ amount: n, note })
      setMsg('✓ Berhasil')
      setAmount(''); setNote('')
      onDone?.()
    } catch (e) {
      setMsg('⚠ ' + (e.response?.data?.message ?? 'Gagal'))
    } finally { setLoading(false) }
  }

  return (
    <div style={{ padding: '14px', background: 'var(--k-card)', borderRadius: 14, border: '1px solid var(--k-border)', marginTop: 10 }}>
      <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--k-text)', marginBottom: 4 }}>{title}</p>
      {hint && <p style={{ fontSize: 11, color: 'var(--k-muted)', marginBottom: 10 }}>{hint}</p>}

      <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--k-muted)', marginBottom: 6 }}>{amountLabel}</p>
      <input value={amount} onChange={e => setAmount(e.target.value)} type="number" placeholder="Contoh: 50000"
        style={{ width: '100%', padding: '11px 13px', borderRadius: 10, border: '1px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-text)', fontSize: 14, fontWeight: 700, boxSizing: 'border-box' }} />
      {quickAmounts && (
        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {quickAmounts.map(n => (
            <button key={n} onClick={() => setAmount(String(n))}
              style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-bg)', color: 'var(--k-text)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
              {fmtRp(n)}
            </button>
          ))}
        </div>
      )}

      <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--k-muted)', margin: '12px 0 6px' }}>{noteLabel}{noteRequired ? ' * (wajib)' : ' (opsional)'}</p>
      <textarea value={note} onChange={e => setNote(e.target.value)} rows={2}
        style={{ width: '100%', padding: '11px 13px', borderRadius: 10, border: '1px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-text)', fontSize: 13, resize: 'vertical', boxSizing: 'border-box' }} />

      {msg && (
        <p style={{ fontSize: 12, fontWeight: 600, marginTop: 10, color: msg.startsWith('✓') ? '#10B981' : 'var(--k-danger)' }}>{msg}</p>
      )}

      <button onClick={submit} disabled={loading}
        style={{ width: '100%', marginTop: 10, padding: '12px', borderRadius: 10, border: 'none', cursor: loading ? 'not-allowed' : 'pointer',
          fontWeight: 800, fontSize: 13, background: submitColor, color: '#fff', opacity: loading ? 0.7 : 1 }}>
        {loading ? 'Memproses...' : submitLabel}
      </button>
    </div>
  )
}

// ── Modal detail user + aksi ledger ──────────────────────────────────────────
function UserLedgerModal({ user, onClose, onRefresh }) {
  const [tab,       setTab]       = useState('actions') // 'actions' | 'history'
  const [action,    setAction]    = useState(null)      // 'settle' | 'collect' | 'adjust' | null
  const [detail,    setDetail]    = useState(user)
  const [entries,   setEntries]   = useState(null)
  const [entryPage, setEntryPage] = useState(1)

  const balance = detail.partner_ledger?.balance ?? detail.stats?.ledger_balance ?? 0
  const isDebt  = balance < 0

  const refreshDetail = useCallback(async () => {
    try {
      const r = await api.get(`/admin/users/${user.id}`)
      setDetail(r.data)
    } catch {}
  }, [user.id])

  const loadEntries = useCallback(async (page = 1) => {
    try {
      const r = await api.get(`/admin/users/${user.id}/ledger-entries`, { params: { page } })
      setEntries(r.data); setEntryPage(page)
    } catch {}
  }, [user.id])

  useEffect(() => { if (tab === 'history') loadEntries(1) }, [tab, loadEntries])

  const afterAction = async () => {
    setAction(null)
    await refreshDetail()
    onRefresh()
    if (tab === 'history') loadEntries(entryPage)
  }

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)' }} />
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, zIndex: 9001,
        width: '100%', maxWidth: 460, background: 'var(--k-surface)',
        borderLeft: '1px solid var(--k-border)', overflowY: 'auto',
        display: 'flex', flexDirection: 'column',
        animation: 'drawerIn 0.28s cubic-bezier(0.34,1.2,0.64,1)',
      }}>
        <style>{`@keyframes drawerIn { from { transform: translateX(100%); opacity:0 } to { transform: translateX(0); opacity:1 } }`}</style>

        {/* Header */}
        <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--k-border)', background: 'var(--k-card)', position: 'sticky', top: 0, zIndex: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: 9, background: 'var(--k-input)', border: '1px solid var(--k-border)', cursor: 'pointer', fontSize: 16, color: 'var(--k-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 15, fontWeight: 800, color: 'var(--k-text)', margin: 0 }}>{detail.name}</p>
            <p style={{ fontSize: 11, color: 'var(--k-muted)', margin: 0 }}>{detail.email ?? detail.phone}</p>
          </div>
          <RoleChip role={detail.role} />
        </div>

        {/* Ledger card */}
        <div style={{ margin: '16px 16px 0', borderRadius: 16, padding: '16px', position: 'relative', overflow: 'hidden',
          background: isDebt ? 'var(--k-danger)' : SVC.wallet.bg, boxShadow: svcShadow(SVC.wallet.rgb, true) }}>
          <div style={{ position: 'relative' }}>
            <p style={{ color: isDebt ? '#fff' : SVC.wallet.fg, opacity: 0.7, fontSize: 11, fontWeight: 600, marginBottom: 2 }}>
              {isDebt ? '⚠️ Utang Komisi' : '💰 Saldo Ledger'}
            </p>
            <p style={{ color: isDebt ? '#fff' : SVC.wallet.fg, fontSize: 26, fontWeight: 900, margin: 0 }}>{fmtRp(balance)}</p>
          </div>
        </div>

        {/* Tab */}
        <div style={{ display: 'flex', gap: 0, margin: '16px 16px 0', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--k-border)' }}>
          {[['actions','⚙️ Aksi'], ['history','📋 Riwayat']].map(([k,l]) => (
            <button key={k} onClick={() => { setTab(k); setAction(null) }}
              style={{ flex: 1, padding: '10px', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
                background: tab === k ? 'var(--k-accent)' : 'var(--k-card)',
                color: tab === k ? '#0C0C16' : 'var(--k-muted)' }}>
              {l}
            </button>
          ))}
        </div>

        {tab === 'actions' && (
          <div style={{ padding: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button onClick={() => setAction(a => a === 'settle' ? null : 'settle')} disabled={balance <= 0}
                style={{ padding: '12px 14px', borderRadius: 12, border: `2px solid ${action === 'settle' ? '#10B981' : 'var(--k-border)'}`,
                  background: action === 'settle' ? '#10B98118' : 'var(--k-card)', color: balance > 0 ? 'var(--k-text)' : 'var(--k-muted)',
                  fontWeight: 700, fontSize: 13, cursor: balance > 0 ? 'pointer' : 'not-allowed', textAlign: 'left', opacity: balance > 0 ? 1 : 0.5 }}>
                🏦 Settle Payout {balance <= 0 && '(butuh saldo positif)'}
              </button>
              {action === 'settle' && (
                <ActionForm
                  title="Settle Payout"
                  hint="Konfirmasi admin SUDAH transfer manual ke rekening mitra. Saldo ledger mitra akan dikurangi sebesar jumlah ini."
                  submitLabel="Konfirmasi Payout" submitColor="#10B981"
                  quickAmounts={[balance]}
                  onSubmit={({ amount, note }) => api.post(`/admin/users/${user.id}/settle-payout`, { amount, note })}
                  onDone={afterAction}
                />
              )}

              <button onClick={() => setAction(a => a === 'collect' ? null : 'collect')} disabled={balance >= 0}
                style={{ padding: '12px 14px', borderRadius: 12, border: `2px solid ${action === 'collect' ? '#F6AD55' : 'var(--k-border)'}`,
                  background: action === 'collect' ? '#F6AD5518' : 'var(--k-card)', color: balance < 0 ? 'var(--k-text)' : 'var(--k-muted)',
                  fontWeight: 700, fontSize: 13, cursor: balance < 0 ? 'pointer' : 'not-allowed', textAlign: 'left', opacity: balance < 0 ? 1 : 0.5 }}>
                ✅ Collect Commission {balance >= 0 && '(butuh utang komisi)'}
              </button>
              {action === 'collect' && (
                <ActionForm
                  title="Collect Commission"
                  hint="Catat mitra SUDAH membayar/melunasi utang komisi ke admin. Saldo ledger akan bertambah menuju 0."
                  submitLabel="Konfirmasi Pelunasan" submitColor="#F6AD55"
                  quickAmounts={[Math.abs(balance)]}
                  onSubmit={({ amount, note }) => api.post(`/admin/users/${user.id}/collect-commission`, { amount, note })}
                  onDone={afterAction}
                />
              )}

              <button onClick={() => setAction(a => a === 'adjust' ? null : 'adjust')}
                style={{ padding: '12px 14px', borderRadius: 12, border: `2px solid ${action === 'adjust' ? 'var(--k-primary)' : 'var(--k-border)'}`,
                  background: action === 'adjust' ? 'rgba(var(--k-primary-rgb),0.1)' : 'var(--k-card)', color: 'var(--k-text)',
                  fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                🛡️ Koreksi Manual
              </button>
              {action === 'adjust' && (
                <ActionForm
                  title="Koreksi Manual"
                  hint="Jumlah boleh negatif (mengurangi) atau positif (menambah). Dipakai untuk koreksi generik di luar alur payout/komisi normal."
                  amountLabel="Jumlah (Rp, boleh negatif)" noteLabel="Alasan" noteRequired
                  allowNegative
                  submitLabel="Simpan Koreksi" submitColor="var(--k-primary)"
                  onSubmit={({ amount, note }) => api.post(`/admin/users/${user.id}/adjust-balance`, { amount, reason: note })}
                  onDone={afterAction}
                />
              )}
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div style={{ padding: '16px' }}>
            {entries === null ? (
              <p style={{ textAlign: 'center', color: 'var(--k-muted)', padding: 32 }}>Memuat...</p>
            ) : entries.data?.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--k-muted)', padding: 32 }}>Belum ada entri ledger</p>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {entries.data.map(tx => {
                    const meta = TYPE_LABEL[tx.type] ?? { label: tx.type, color: '#6B7280', rgb: '107,114,128', sign: '?' }
                    return (
                      <div key={tx.id} style={{ background: 'var(--k-card)', borderRadius: 12, padding: '12px 14px', border: '1px solid var(--k-border)', display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 36, height: 36, borderRadius: 10, background: `rgba(${meta.rgb},0.10)`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ fontSize: 14 }}>{meta.sign === '+' ? '↑' : '↓'}</span>
                        </div>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-text)', margin: 0 }}>{meta.label}</p>
                          <p style={{ fontSize: 11, color: 'var(--k-muted)', margin: '2px 0 0' }}>{tx.description || '-'}</p>
                          <p style={{ fontSize: 10, color: 'var(--k-muted)', margin: '1px 0 0' }}>{fmtDt(tx.created_at)}</p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ fontSize: 13, fontWeight: 800, color: meta.color, margin: 0 }}>{meta.sign}{fmtRp(tx.amount)}</p>
                          <p style={{ fontSize: 10, color: 'var(--k-muted)', margin: '2px 0 0' }}>→ {fmtRp(tx.balance_after)}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
                {entries.last_page > 1 && (
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 12 }}>
                    <button disabled={entryPage <= 1} onClick={() => loadEntries(entryPage - 1)}
                      style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', cursor: 'pointer', fontSize: 13 }}>← Prev</button>
                    <span style={{ padding: '8px 12px', color: 'var(--k-muted)', fontSize: 12 }}>{entryPage}/{entries.last_page}</span>
                    <button disabled={entryPage >= entries.last_page} onClick={() => loadEntries(entryPage + 1)}
                      style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', cursor: 'pointer', fontSize: 13 }}>Next →</button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function AdminLedgerPage() {
  const [search,     setSearch]     = useState('')
  const [roleFilter,  setRoleFilter] = useState('')
  const [users,      setUsers]      = useState(null)
  const [page,       setPage]       = useState(1)
  const [selected,   setSelected]   = useState(null)
  const [tab,        setTab]        = useState('users') // 'users' | 'log'
  const [log,        setLog]        = useState(null)
  const [logPage,    setLogPage]    = useState(1)

  const loadUsers = useCallback(async (p = 1) => {
    setUsers(null)
    try {
      const r = await api.get('/admin/ledger/search', { params: { search, role: roleFilter, page: p } })
      setUsers(r.data); setPage(p)
    } catch { setUsers({ data: [] }) }
  }, [search, roleFilter])

  const loadLog = useCallback(async (p = 1) => {
    setLog(null)
    try {
      const r = await api.get('/admin/ledger/adjustments', { params: { page: p } })
      setLog(r.data); setLogPage(p)
    } catch { setLog({ data: [] }) }
  }, [])

  useEffect(() => {
    if (tab === 'users') loadUsers(1)
    else loadLog(1)
  }, [tab, loadUsers, loadLog])

  useEffect(() => {
    const t = setTimeout(() => { if (tab === 'users') loadUsers(1) }, 400)
    return () => clearTimeout(t)
  }, [search, roleFilter, loadUsers, tab])

  const refreshSelected = () => {
    loadUsers(page)
    if (tab === 'log') loadLog(logPage)
  }

  return (
    <AdminLayout title="Ledger Mitra">
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>

        {/* Hero */}
        <div style={{ borderRadius: 16, padding: '18px', position: 'relative', overflow: 'hidden', background: SVC.wallet.bg, boxShadow: svcShadow(SVC.wallet.rgb, true) }}>
          <div style={{ position: 'relative' }}>
            <p style={{ color: SVC.wallet.fg, opacity: 0.75, fontSize: 12, fontWeight: 600, marginBottom: 4 }}>🏦 Ledger Komisi Mitra</p>
            <p style={{ color: SVC.wallet.fg, fontSize: 16, fontWeight: 900, margin: 0 }}>Settle Payout, Collect Commission & Koreksi</p>
            <p style={{ color: SVC.wallet.fg, opacity: 0.65, fontSize: 12, marginTop: 4 }}>Payout ke mitra sekarang murni diinisiasi admin (transfer manual bank), tidak ada top up/withdraw self-service lagi</p>
          </div>
        </div>

        {/* Tab */}
        <div style={{ display: 'flex', gap: 0, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--k-border)' }}>
          {[['users','👤 Cari User'],['log','📋 Log Penyesuaian']].map(([k,l]) => (
            <button key={k} onClick={() => setTab(k)}
              style={{ flex: 1, padding: '11px', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
                background: tab === k ? 'var(--k-accent)' : 'var(--k-card)',
                color: tab === k ? '#0C0C16' : 'var(--k-muted)' }}>
              {l}
            </button>
          ))}
        </div>

        {tab === 'users' && (
          <>
            {/* Search + filter */}
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari nama / email / telp..."
                style={{ flex: 1, padding: '11px 14px', borderRadius: 10, border: '1px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-text)', fontSize: 13 }} />
              <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}
                style={{ padding: '11px 10px', borderRadius: 10, border: '1px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-text)', fontSize: 12, fontWeight: 700 }}>
                <option value="">Semua Role</option>
                <option value="customer">Customer</option>
                <option value="mitra_motor">Mitra Motor</option>
                <option value="mitra_mobil">Mitra Mobil</option>
                <option value="seller">Pedagang</option>
                <option value="merchant">Merchant</option>
              </select>
            </div>

            {/* User list */}
            {users === null ? (
              <p style={{ textAlign: 'center', color: 'var(--k-muted)', padding: 32 }}>Memuat...</p>
            ) : users.data?.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, background: 'var(--k-card)', borderRadius: 14, border: '1px solid var(--k-border)' }}>
                <p style={{ fontSize: 28 }}>🔍</p>
                <p style={{ color: 'var(--k-muted)', fontSize: 13 }}>Tidak ada user ditemukan</p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {users.data.map(u => {
                    const bal = u.partner_ledger?.balance ?? null
                    return (
                      <div key={u.id} onClick={() => setSelected(u)}
                        style={{ background: 'var(--k-card)', borderRadius: 14, padding: '14px 16px', border: '1px solid var(--k-border)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(var(--k-primary-rgb),0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>👤</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                            <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--k-text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</p>
                            <RoleChip role={u.role} />
                          </div>
                          <p style={{ fontSize: 11, color: 'var(--k-muted)', margin: 0 }}>{u.email ?? u.phone}</p>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          {bal === null ? (
                            <p style={{ fontSize: 12, color: 'var(--k-muted)', margin: 0 }}>Belum ada ledger</p>
                          ) : (
                            <>
                              <p style={{ fontSize: 14, fontWeight: 900, color: bal < 0 ? 'var(--k-danger)' : '#10B981', margin: 0 }}>{fmtRp(bal)}</p>
                              {bal < 0 && <p style={{ fontSize: 10, color: 'var(--k-danger)', margin: '2px 0 0' }}>⚠️ Utang Komisi</p>}
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
                {/* Pagination */}
                {users.last_page > 1 && (
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                    <button disabled={page <= 1} onClick={() => loadUsers(page - 1)}
                      style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', cursor: 'pointer' }}>← Prev</button>
                    <span style={{ padding: '8px 12px', color: 'var(--k-muted)', fontSize: 12 }}>{page}/{users.last_page}</span>
                    <button disabled={page >= users.last_page} onClick={() => loadUsers(page + 1)}
                      style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', cursor: 'pointer' }}>Next →</button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {tab === 'log' && (
          <>
            {log === null ? (
              <p style={{ textAlign: 'center', color: 'var(--k-muted)', padding: 32 }}>Memuat...</p>
            ) : log.data?.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, background: 'var(--k-card)', borderRadius: 14, border: '1px solid var(--k-border)' }}>
                <p style={{ fontSize: 28 }}>📋</p>
                <p style={{ color: 'var(--k-muted)', fontSize: 13 }}>Belum ada penyesuaian ledger oleh admin</p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {log.data.map(tx => {
                    const meta = TYPE_LABEL[tx.type] ?? { label: tx.type, color: '#6B7280', rgb: '107,114,128', sign: '?' }
                    const isCredit = meta.sign === '+'
                    const user     = tx.partner_ledger?.user
                    return (
                      <div key={tx.id} style={{ background: 'var(--k-card)', borderRadius: 14, padding: '14px 16px', border: `1px solid rgba(${meta.rgb},0.3)`, display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <div style={{ width: 40, height: 40, borderRadius: 12, background: `rgba(${meta.rgb},0.12)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
                          {isCredit ? '⬆️' : '⬇️'}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--k-text)', margin: 0 }}>{user?.name ?? 'User'}</p>
                            {user && <RoleChip role={user.role} />}
                          </div>
                          <p style={{ fontSize: 11, color: 'var(--k-muted)', margin: '3px 0 0' }}>{meta.label}{tx.description ? ` · ${tx.description}` : ''}</p>
                          <p style={{ fontSize: 10, color: 'var(--k-muted)', margin: '2px 0 0' }}>{fmtDt(tx.created_at)}</p>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <p style={{ fontSize: 14, fontWeight: 900, color: meta.color, margin: 0 }}>
                            {meta.sign}{fmtRp(tx.amount)}
                          </p>
                          <p style={{ fontSize: 10, color: 'var(--k-muted)', margin: '2px 0 0' }}>→ {fmtRp(tx.balance_after)}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
                {log.last_page > 1 && (
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                    <button disabled={logPage <= 1} onClick={() => loadLog(logPage - 1)}
                      style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', cursor: 'pointer' }}>← Prev</button>
                    <span style={{ padding: '8px 12px', color: 'var(--k-muted)', fontSize: 12 }}>{logPage}/{log.last_page}</span>
                    <button disabled={logPage >= log.last_page} onClick={() => loadLog(logPage + 1)}
                      style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', cursor: 'pointer' }}>Next →</button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {selected && (
        <UserLedgerModal
          user={selected}
          onClose={() => setSelected(null)}
          onRefresh={refreshSelected}
        />
      )}
    </AdminLayout>
  )
}
