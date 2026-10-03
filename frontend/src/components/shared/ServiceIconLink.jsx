import { Link } from 'react-router-dom'

/* Ikon 3D + label TANPA kartu — grid "Layanan Lainnya" di Beranda. */
export default function ServiceIconLink({ to, illustration, label, onClick }) {
  const content = (
    <>
      <img src={illustration} alt="" style={{ width: 60, height: 60 }} />
      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-text)' }}>{label}</span>
    </>
  )
  const style = {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
    padding: '4px 0', textDecoration: 'none',
  }
  return to
    ? <Link to={to} style={style}>{content}</Link>
    : <button type="button" onClick={onClick} style={{ ...style, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>{content}</button>
}
