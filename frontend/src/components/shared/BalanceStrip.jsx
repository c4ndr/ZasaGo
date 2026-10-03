import { Plus, Clock } from 'lucide-react'

export default function BalanceStrip({ balance, onTopUp, onHistory, extra }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
      padding: '16px 16px 16px 18px', borderRadius: 22, background: 'var(--k-primary)', color: '#fff',
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.85, letterSpacing: '0.3px' }}>Saldo ZasaQu</span>
        <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.4px' }}>{balance}</span>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" onClick={onTopUp} style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 64, padding: '8px 0',
          border: 'none', borderRadius: 14, background: '#fff', color: 'var(--k-primary)',
          fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
        }}>
          <Plus size={20} strokeWidth={2.2} />
          Top Up
        </button>
        <button type="button" onClick={onHistory} style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 64, padding: '8px 0',
          border: '1px solid rgba(255,255,255,0.45)', borderRadius: 14, background: 'transparent', color: '#fff',
          fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
        }}>
          <Clock size={20} strokeWidth={2} />
          Riwayat
        </button>
        {extra}
      </div>
    </div>
  )
}
