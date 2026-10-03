import { ArrowRight } from 'lucide-react'

export default function PromoBanner({ badge = 'PROMO', title, description, onClick }) {
  return (
    <div style={{
      position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 14,
      padding: 18, borderRadius: 24, background: 'var(--k-text)', color: '#fff',
    }}>
      <div style={{
        position: 'absolute', right: -40, top: -40, width: 140, height: 140,
        borderRadius: '50%', background: 'rgba(255,255,255,0.08)',
      }} />
      <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        <span style={{
          alignSelf: 'flex-start', padding: '4px 10px', borderRadius: 999,
          background: 'var(--k-zasashop-bg)', color: 'var(--k-zasashop-fg)',
          fontSize: 11, fontWeight: 800, letterSpacing: '0.4px',
        }}>{badge}</span>
        <span style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.25 }}>{title}</span>
        {description && (
          <span style={{ fontSize: 13, lineHeight: 1.4, color: 'rgba(255,255,255,0.85)' }}>{description}</span>
        )}
      </div>
      <button type="button" onClick={onClick} aria-label="Lihat promo" style={{
        position: 'relative', flex: 'none', width: 44, height: 44, borderRadius: '50%',
        background: '#fff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
      }}>
        <ArrowRight size={18} strokeWidth={2.4} color="var(--k-text)" />
      </button>
    </div>
  )
}
