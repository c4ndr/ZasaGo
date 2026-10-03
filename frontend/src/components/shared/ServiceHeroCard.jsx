import { Link } from 'react-router-dom'

const SOON_BADGE = {
  position: 'absolute', top: 12, right: 12, zIndex: 1,
  fontSize: 10, fontWeight: 800, padding: '3px 9px', borderRadius: 999,
  background: 'rgba(255,255,255,0.55)',
}

/* Kartu besar "hero" di grid Layanan Utama Beranda (ZasaShop) —
   gridRow: span 2 supaya mengisi 2 baris di grid 2 kolom.
   `disabled` (feature flag off): tetap tampil (kit: "jangan
   disembunyikan") tapi jadi <div> + badge "Segera hadir" + callback
   `onDisabledClick`, bukan navigasi. */
export function ServiceHeroCard({ to, illustration, title, description, ctaLabel = 'Buka', bg, fg, decor, disabled, onDisabledClick }) {
  const style = {
    position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column',
    justifyContent: 'space-between', padding: '14px 16px 18px', borderRadius: 26,
    background: bg, color: fg, textDecoration: 'none', gridRow: 'span 2',
    cursor: disabled ? 'pointer' : undefined,
  }
  const inner = (
    <>
      {disabled && <span style={SOON_BADGE}>Segera hadir</span>}
      <div style={{
        position: 'absolute', left: '50%', top: 22, marginLeft: -80,
        width: 160, height: 160, borderRadius: '50%', background: decor,
      }} />
      <img src={illustration} alt="" style={{ position: 'relative', width: '100%', height: 190, objectFit: 'contain' }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.5px' }}>{title}</span>
        <span style={{ fontSize: 13, lineHeight: 1.4 }}>{description}</span>
        {!disabled && (
          <span style={{
            marginTop: 8, alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6,
            padding: '8px 14px', borderRadius: 999, background: fg, color: '#fff', fontSize: 13, fontWeight: 700,
          }}>
            {ctaLabel} →
          </span>
        )}
      </div>
    </>
  )
  if (disabled) return <div onClick={onDisabledClick} style={style}>{inner}</div>
  return <Link to={to} style={style}>{inner}</Link>
}

/* Kartu kompak di sisi kanan grid (ZasaRide/ZasaFood) — ilustrasi
   di pojok kanan-bawah, judul+sub di kiri-atas. */
export function ServiceCompactCard({ to, illustration, title, description, bg, fg, decor, disabled, onDisabledClick }) {
  const style = {
    position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column',
    padding: 16, borderRadius: 26, background: bg, color: fg, textDecoration: 'none',
    cursor: disabled ? 'pointer' : undefined,
  }
  const inner = (
    <>
      {disabled && <span style={SOON_BADGE}>Segera hadir</span>}
      <div style={{
        position: 'absolute', right: -20, bottom: -30, width: 130, height: 130,
        borderRadius: '50%', background: decor,
      }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.3px' }}>{title}</span>
        <span style={{ fontSize: 12 }}>{description}</span>
      </div>
      <img src={illustration} alt="" style={{ position: 'absolute', right: 2, bottom: 2, width: 120, height: 'auto' }} />
    </>
  )
  if (disabled) return <div onClick={onDisabledClick} style={style}>{inner}</div>
  return <Link to={to} style={style}>{inner}</Link>
}

/* Hero header warna-per-layanan di ATAS halaman modul (bukan di
   grid Beranda) — radius bawah 28, ilustrasi di kanan, dipakai
   oleh semua halaman modul layanan (ZasaShop/Ride/Food/Home/Serv). */
export function ServiceHeader({ illustration, title, description, bg, fg, decor, onBack, right }) {
  return (
    <div style={{
      position: 'relative', overflow: 'hidden', padding: '16px 20px 28px',
      background: bg, color: fg, borderRadius: '0 0 28px 28px',
    }}>
      <div style={{
        position: 'absolute', right: -30, top: -30, width: 160, height: 160,
        borderRadius: '50%', background: decor,
      }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12 }}>
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Kembali" style={{
            flex: 'none', width: 40, height: 40, borderRadius: 14,
            border: '1px solid rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.35)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: fg,
          }}>←</button>
        )}
        <div style={{ flex: 1, minWidth: 0 }} />
        {right}
      </div>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.4px' }}>{title}</span>
          {description && <span style={{ fontSize: 13, lineHeight: 1.4 }}>{description}</span>}
        </div>
        {illustration && (
          <img src={illustration} alt="" style={{ flex: 'none', width: 110, height: 'auto' }} />
        )}
      </div>
    </div>
  )
}
