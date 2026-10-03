export default function SectionTitle({ children, size = 18, actionLabel = 'Lihat semua', onAction }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ fontSize: size, fontWeight: 800, color: 'var(--k-text)', letterSpacing: '-0.3px' }}>
        {children}
      </div>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          style={{
            background: 'none', border: 'none', padding: '10px 0',
            fontSize: 13, fontWeight: 700, color: 'var(--k-primary-accent)', cursor: 'pointer',
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
