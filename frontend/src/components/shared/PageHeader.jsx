import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import IconButton from './IconButton'

export default function PageHeader({ title, onBack, right, sticky = true }) {
  const navigate = useNavigate()
  const handleBack = onBack || (() => navigate(-1))
  return (
    <div style={{
      position: sticky ? 'sticky' : 'static', top: 0, zIndex: 20,
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '16px 20px', background: 'var(--k-bg)',
    }}>
      <IconButton aria-label="Kembali" onClick={handleBack}>
        <ArrowLeft size={20} color="var(--k-text)" strokeWidth={1.8} />
      </IconButton>
      <div style={{ flex: 1, fontSize: 20, fontWeight: 800, color: 'var(--k-text)', letterSpacing: '-0.3px', minWidth: 0 }}>
        {title}
      </div>
      {right}
    </div>
  )
}
