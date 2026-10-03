export default function Card({ children, style, ...rest }) {
  return (
    <div
      style={{
        background: 'var(--k-card)',
        border: '1px solid var(--k-border)',
        borderRadius: 20,
        padding: 16,
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  )
}
