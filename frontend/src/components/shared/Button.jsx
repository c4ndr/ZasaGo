export function PrimaryButton({ children, type = 'button', disabled, style, ...rest }) {
  return (
    <button type={type} disabled={disabled} style={{
      width: '100%', height: 52, border: 'none', borderRadius: 16,
      background: 'var(--k-primary)', color: '#fff', fontSize: 15, fontWeight: 700,
      cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1,
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      fontFamily: 'inherit',
      ...style,
    }} {...rest}>{children}</button>
  )
}

export function SecondaryButton({ children, type = 'button', disabled, style, ...rest }) {
  return (
    <button type={type} disabled={disabled} style={{
      width: '100%', height: 52, borderRadius: 16,
      background: 'var(--k-surface)', color: 'var(--k-text)', border: '1px solid var(--k-border)',
      fontSize: 15, fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1,
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      fontFamily: 'inherit',
      ...style,
    }} {...rest}>{children}</button>
  )
}
