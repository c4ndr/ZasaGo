export default function TextField({ label, error, style, inputStyle, ...rest }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, ...style }}>
      {label && (
        <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--k-text)' }}>{label}</label>
      )}
      <input
        {...rest}
        className="zq-input"
        style={{
          height: 52, padding: '0 16px', borderRadius: 16,
          background: 'var(--k-input)',
          border: `1px solid ${error ? 'var(--k-danger)' : 'var(--k-border)'}`,
          color: 'var(--k-text)', fontSize: 15, outline: 'none', fontFamily: 'inherit',
          ...inputStyle,
        }}
      />
      {error && <span style={{ fontSize: 12, color: 'var(--k-danger)' }}>{error}</span>}
    </div>
  )
}
