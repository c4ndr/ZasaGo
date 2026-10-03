export default function Skeleton({ width = '100%', height = 16, radius = 8, style }) {
  return (
    <div style={{
      width, height, borderRadius: radius,
      background: 'linear-gradient(90deg, var(--k-border) 25%, var(--k-card2) 50%, var(--k-border) 75%)',
      backgroundSize: '200% 100%',
      animation: 'zqShimmer 1.4s ease-in-out infinite',
      ...style,
    }} />
  )
}
