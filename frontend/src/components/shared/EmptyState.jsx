export default function EmptyState({ icon, title, description, action }) {
  return (
    <div style={{
      textAlign: 'center', padding: '48px 20px',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
    }}>
      {icon && (
        <div style={{
          width: 64, height: 64, borderRadius: 20, background: 'var(--k-primary-bg)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 4,
        }}>
          {icon}
        </div>
      )}
      <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--k-text)' }}>{title}</div>
      {description && (
        <div style={{ fontSize: 13, color: 'var(--k-sub)', maxWidth: 280, lineHeight: 1.5 }}>{description}</div>
      )}
      {action && <div style={{ marginTop: 8, width: '100%', maxWidth: 240 }}>{action}</div>}
    </div>
  )
}
