import { STATUS_TONES } from '../../utils/statusTones'

export default function StatusBadge({ tone = 'pending', label, bg, fg }) {
  const t = STATUS_TONES[tone] || STATUS_TONES.pending
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', padding: '4px 12px',
      borderRadius: 999, fontSize: 11, fontWeight: 800, letterSpacing: '0.02em',
      whiteSpace: 'nowrap',
      background: bg || t.bg, color: fg || t.fg,
    }}>
      {label || t.label}
    </span>
  )
}
