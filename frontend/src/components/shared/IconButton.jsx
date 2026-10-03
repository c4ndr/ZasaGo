export default function IconButton({ children, onClick, badge, style, ...rest }) {
  return (
    <button onClick={onClick} type="button" style={{
      position: 'relative', flex: 'none', width: 44, height: 44, borderRadius: 14,
      border: '1px solid var(--k-border)', background: 'var(--k-surface)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
      ...style,
    }} {...rest}>
      {children}
      {badge && (
        <span style={{
          position: 'absolute', top: 10, right: 11, width: 8, height: 8, borderRadius: '50%',
          background: 'var(--k-danger)', border: '2px solid var(--k-surface)',
        }} />
      )}
    </button>
  )
}
