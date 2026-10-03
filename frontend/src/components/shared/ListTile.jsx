export default function ListTile({ icon, iconBg, title, subtitle, right, onClick, disabled }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 14, padding: 16,
        borderRadius: 20, background: 'var(--k-card)', border: '1px solid var(--k-border)',
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      {icon && (
        <div style={{
          flex: 'none', width: 48, height: 48, borderRadius: 16,
          background: iconBg || 'var(--k-primary-bg)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          opacity: disabled ? 0.5 : 1,
        }}>
          {icon}
        </div>
      )}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--k-text)' }}>{title}</span>
        {subtitle && <span style={{ fontSize: 12, color: 'var(--k-sub)' }}>{subtitle}</span>}
        {disabled && <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--k-sub)' }}>Segera hadir</span>}
      </div>
      {right}
    </div>
  )
}
