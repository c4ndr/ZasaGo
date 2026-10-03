export default function BottomSheet({ open, onClose, title, children }) {
  if (!open) return null
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(20,26,36,0.45)', zIndex: 100,
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 480, background: 'var(--k-surface)',
          borderRadius: '28px 28px 0 0', padding: '12px 20px 24px',
          maxHeight: '85vh', overflowY: 'auto',
        }}
      >
        <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--k-border2)', margin: '0 auto 16px' }} />
        {title && (
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--k-text)', marginBottom: 14 }}>{title}</div>
        )}
        {children}
      </div>
    </div>
  )
}
