import { Link } from 'react-router-dom'

/* Ikon 3D + label TANPA kartu — grid "Layanan Lainnya" di Beranda.
   `disabled` (feature flag off): tetap tampil + label "Segera
   hadir" kecil, tap jalankan onClick (biasanya tampilkan toast)
   bukan navigasi — kit: "jangan disembunyikan". */
export default function ServiceIconLink({ to, illustration, label, onClick, disabled }) {
  const content = (
    <>
      <img src={illustration} alt="" style={{ width: 60, height: 60, opacity: disabled ? 0.5 : 1 }} />
      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-text)' }}>{label}</span>
      {disabled && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--k-sub)' }}>Segera hadir</span>}
    </>
  )
  const style = {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
    padding: '4px 0', textDecoration: 'none',
  }
  if (disabled || !to) {
    return <button type="button" onClick={onClick} style={{ ...style, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>{content}</button>
  }
  return <Link to={to} style={style}>{content}</Link>
}
