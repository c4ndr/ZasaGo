import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import useMartCartCount from '../hooks/useMartCartCount'
import useAppInfo from '../hooks/useAppInfo'
import useUnreadNotifCount from '../hooks/useUnreadNotifCount'

function parsePreset(preset) {
  if (!preset) return null
  const [emoji, color] = preset.split('|')
  return emoji && color ? { emoji, color } : null
}

function AvatarIcon({ name, photoUrl, avatarPreset, isActive }) {
  const preset = parsePreset(avatarPreset)
  const hue = [...(name ?? 'U')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
  if (preset) {
    return (
      <div style={{
        width: 26, height: 26, borderRadius: '50%',
        background: preset.color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 15,
        outline: isActive ? `2px solid ${preset.color}` : 'none',
        outlineOffset: 1,
      }}>{preset.emoji}</div>
    )
  }
  if (photoUrl) {
    return (
      <img src={photoUrl} alt={name}
        style={{ width: 26, height: 26, borderRadius: '50%', objectFit: 'cover',
          outline: isActive ? `2px solid hsl(${hue},60%,45%)` : 'none' }} />
    )
  }
  const initial = (name ?? '?')[0].toUpperCase()
  return (
    <div style={{
      width: 26, height: 26, borderRadius: '50%',
      background: isActive ? `hsl(${hue},60%,45%)` : '#D1D5DB',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 11, fontWeight: 800, color: '#fff',
    }}>{initial}</div>
  )
}

// Ikon tab = ilustrasi 3D yang sama dengan tile beranda (bukan garis flat lagi) --
// aktif tampil warna penuh, nonaktif digrayscale+redup supaya tab yang dipilih tetap menonjol.
function NavIllustration({ src, isActive }) {
  return (
    <img src={src} alt="" style={{
      width: 26, height: 26,
      filter: isActive ? 'none' : 'grayscale(1) opacity(0.5)',
      transition: 'filter 0.18s',
    }} />
  )
}

const PELANGGAN_ITEMS = () => [
  { to: '/dashboard', illustration: '/illustrations/nav_beranda.svg',   label: 'Beranda'  , exact: true },
  { to: '/orders',    illustration: '/illustrations/kirim_barang.svg',  label: 'ZasaGo'   },
  { to: '/mart',      illustration: '/illustrations/zasashop.svg',     label: 'ZasaShop' },
  { to: '/food',      illustration: '/illustrations/zasafood.svg',     label: 'ZasaFood' },
  { to: '/profile',   illustration: null,                               label: 'Akun',    avatar: true },
]

const MITRA_ITEMS = () => [
  { to: '/dashboard',       illustration: '/illustrations/nav_beranda.svg',  label: 'Beranda'    , exact: true },
  { to: '/mitra/aktivitas', illustration: '/illustrations/kirim_barang.svg', label: 'Aktivitas' },
  { to: '/mitra/gps',       illustration: '/illustrations/nav_gps.svg',      label: 'GPS' },
  { to: '/partner/earnings', illustration: '/illustrations/nav_wallet.svg',   label: 'Penghasilan' },
  { to: '/profile',         illustration: null,                              label: 'Akun',       avatar: true },
]

export default function BottomNav() {
  const { user } = useAuth()
  const { count: cartCount } = useMartCartCount()
  const { features } = useAppInfo()
  const notifCount = useUnreadNotifCount()
  const feat = features ?? {}

  if (!user || user.role === 'admin' || user.role === 'merchant' || user.role === 'home_provider' || user.role === 'serv_provider' || user.role === 'seller') return null

  const isMitra = user.role?.startsWith('mitra')

  // Filter item berdasarkan feature flags
  const allPelanggan = PELANGGAN_ITEMS()
  const filteredPelanggan = allPelanggan.filter(item => {
    if (item.to === '/orders') return feat.zasago   !== false
    if (item.to === '/mart')   return feat.zasamart !== false
    if (item.to === '/food')   return feat.zasafood !== false
    return true
  })

  const allMitra = MITRA_ITEMS()
  const filteredMitra = allMitra.filter(item => {
    // Mitra nav items are generic (dashboard, aktivitas, GPS, wallet, profile) — no module filtering needed
    return true
  })

  const items = isMitra ? filteredMitra : filteredPelanggan

  return (
    <div style={{
      position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
      width: '100%', maxWidth: 480, zIndex: 50,
      padding: '0 12px calc(16px + env(safe-area-inset-bottom, 0px))',
      pointerEvents: 'none',
    }}>
      <nav style={{
        pointerEvents: 'auto',
        background: 'var(--k-surface)',
        borderRadius: 26,
        boxShadow: 'var(--k-shadow-lg)',
        display: 'flex', alignItems: 'stretch', gap: 4,
        padding: 8,
      }}>
        {items.map(({ to, illustration, label, exact, avatar }) => {
          const badgeNum   = to === '/mart' && cartCount > 0 ? cartCount
            : to === '/dashboard' && notifCount > 0 ? notifCount : 0
          const badgeLabel = badgeNum > 99 ? '99+' : String(badgeNum)
          return (
            <NavLink
              key={to}
              to={to}
              end={exact}
              style={{ flex: 1, textDecoration: 'none' }}
            >
              {({ isActive }) => (
                <div style={{
                  position: 'relative',
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                  justifyContent: 'center', gap: 3, padding: '8px 0',
                  borderRadius: 18,
                  background: isActive ? 'var(--k-primary-bg)' : 'transparent',
                  color: isActive ? 'var(--k-primary-accent)' : 'var(--k-sub)',
                  transition: 'background 0.18s, color 0.18s',
                }}>
                  <span style={{ position: 'relative', width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {avatar
                      ? <AvatarIcon name={user.name} photoUrl={user.photo_url} avatarPreset={user.avatar_preset} isActive={isActive} />
                      : <NavIllustration src={illustration} isActive={isActive} />
                    }
                    {badgeNum > 0 && (
                      <span style={{
                        position: 'absolute', top: -6, right: -8,
                        background: 'var(--k-danger)', color: '#fff',
                        fontSize: 9, fontWeight: 900,
                        minWidth: 16, height: 16, borderRadius: 8,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        border: '1.5px solid var(--k-surface)', padding: '0 2px', lineHeight: 1,
                      }}>{badgeLabel}</span>
                    )}
                  </span>
                  <span style={{
                    fontSize: 11, fontWeight: isActive ? 800 : 600,
                    transition: 'color 0.18s', lineHeight: 1,
                  }}>{label}</span>
                </div>
              )}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
