import { useEffect, useState, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Moon, Sun, Bell, MapPin, ChevronDown, Search, ChevronRight, Receipt } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import BottomNav from '../components/BottomNav'
import ActiveOrdersCard from '../components/ActiveOrdersCard'
import MitraAvailableOrdersCard from '../components/MitraAvailableOrdersCard'
import api from '../services/api'
import { requestNotifPermission } from '../utils/systemNotif'
import useNotifCount from '../hooks/useNotifCount'
import useActiveOrders from '../hooks/useActiveOrders'
import useMitraAvailableOrders from '../hooks/useMitraAvailableOrders'
import { useTheme } from '../hooks/useTheme'
import useAppInfo from '../hooks/useAppInfo'
import { SVC } from '../utils/svcTheme'
import IconButton from '../components/shared/IconButton'
import BalanceStrip from '../components/shared/BalanceStrip'
import SectionTitle from '../components/shared/SectionTitle'
import BottomSheet from '../components/shared/BottomSheet'
import ListTile from '../components/shared/ListTile'
import { ServiceHeroCard, ServiceCompactCard } from '../components/shared/ServiceHeroCard'
import ServiceIconLink from '../components/shared/ServiceIconLink'
import InterestPollSheet from '../components/shared/InterestPollSheet'

const ROLE_LABELS = {
  pelanggan: 'Pelanggan', mitra_motor: 'Mitra Motor',
  mitra_mobil: 'Mitra Mobil', admin: 'Admin',
  home_provider: 'Home Provider', serv_provider: 'Serv Provider',
  seller: 'Seller', merchant: 'Merchant',
}

const DEFAULT_BANNERS = [
  {
    svc: 'zasago', emoji: '🎉', title: 'Selamat Datang di ZasaQu!',
    subtitle: 'Kirim barang, pesan makanan, semua dalam satu aplikasi.',
  },
  {
    svc: 'jastip', emoji: '🛍️', title: 'Jastip — Titip Beli Barang',
    subtitle: 'Titip belanja ke mitra terpercaya, hemat waktu & tenaga.',
  },
  {
    svc: 'zasafood', emoji: '🍜', title: 'ZasaFood — Pesan Dari Warung Lokal',
    subtitle: 'Hemat ongkir dengan fitur sesi kuliner bersama.',
  },
]

const STORAGE_URL = import.meta.env.VITE_STORAGE_URL || ((import.meta.env.VITE_API_URL || '') + '/storage')

function getGreeting() {
  const h = new Date().getHours()
  if (h < 11) return { text: 'Selamat Pagi' }
  if (h < 15) return { text: 'Selamat Siang' }
  if (h < 18) return { text: 'Selamat Sore' }
  return { text: 'Selamat Malam' }
}

function formatRp(v) {
  return new Intl.NumberFormat('id-ID').format(Number(v || 0))
}

const MODULE_LABELS = {
  zasashop: 'ZasaShop', zasamart: 'ZasaShop', zasaride: 'ZasaRide', zasafood: 'ZasaFood',
  zasago: 'Kirim Barang/Jastip', jastip: 'Jastip', kirim_barang: 'Kirim Barang',
  zasahome: 'ZasaHome', zasaserv: 'ZasaServis',
}

// SOP/aturan main promo -- dirangkai otomatis dari field asli (bukan teks manual admin)
// supaya selalu sinkron dengan aturan yang benar-benar berlaku di backend (PromoService).
function promoTerms(b) {
  const terms = []
  if (b.audience === 'new_user') {
    terms.push(`Khusus pengguna baru (daftar dalam ${b.new_user_window_days ?? 30} hari terakhir)`)
  }
  if (b.auto_apply) {
    terms.push('Terpasang otomatis saat checkout, tanpa kode promo')
  } else if (b.code) {
    terms.push(`Pakai kode: ${b.code}`)
  }
  if (b.discount_type === 'free_shipping') {
    terms.push(b.max_discount ? `Gratis ongkir hingga Rp ${formatRp(b.max_discount)}` : 'Gratis ongkir tanpa batas')
  } else if (b.discount_type === 'percent') {
    terms.push(`Diskon ${b.discount_value}%` + (b.max_discount ? ` (maks. Rp ${formatRp(b.max_discount)})` : ''))
  } else if (b.discount_type === 'fixed') {
    terms.push(`Potongan Rp ${formatRp(b.discount_value)}`)
  }
  if (b.min_order_amount > 0) {
    terms.push(`Minimum transaksi Rp ${formatRp(b.min_order_amount)}`)
  }
  if (b.max_uses_per_user) {
    terms.push(`Maksimal ${b.max_uses_per_user}x pemakaian per pengguna`)
  }
  if (Array.isArray(b.applicable_modules) && b.applicable_modules.length > 0) {
    terms.push('Berlaku untuk: ' + b.applicable_modules.map(m => MODULE_LABELS[m] ?? m).join(', '))
  }
  if (b.expires_at) {
    terms.push('Berlaku sampai ' + new Date(b.expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }))
  }
  return terms
}

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isMitra = user?.role?.startsWith('mitra')

  const [walletData, setWalletData] = useState(null)
  const [locationName, setLocationName] = useState(null)
  const [bannerIdx, setBannerIdx] = useState(0)
  const [promos, setPromos] = useState(DEFAULT_BANNERS)
  const [showAllSheet, setShowAllSheet] = useState(false)
  const [pollService, setPollService] = useState(null) // { key, label } | null -- sheet minat layanan nonaktif
  const [promoDetail, setPromoDetail] = useState(null) // banner promo tanpa link_url -- tap buka sheet detail + SOP
  const [searchQuery, setSearchQuery] = useState('')
  const touchStartX = useRef(null)
  const { count: notifCount } = useNotifCount()
  const { isDark, toggle: toggleTheme } = useTheme()
  const { app_logo_url, app_name, features } = useAppInfo()
  const feat = features ?? {}
  const greeting = getGreeting()
  const { orders: activeOrders } = useActiveOrders(!isMitra, feat)
  const { orders: availableOrders } = useMitraAvailableOrders(isMitra, feat)

  useEffect(() => {
    if (user?.role === 'admin') return
    api.get('/wallet/summary').then(r => setWalletData(r.data)).catch(() => {})
  }, [user])

  useEffect(() => {
    if (user?.role === 'admin') navigate('/admin', { replace: true })
  }, [user, navigate])

  useEffect(() => { requestNotifPermission() }, [])

  // Fetch promo banners dari API (public endpoint, no auth)
  useEffect(() => {
    const base = (import.meta.env.VITE_API_URL || '') + '/api'
    fetch(`${base}/promos`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (Array.isArray(data) && data.length > 0) setPromos(data) })
      .catch(() => {})
  }, [])

  // Reverse geocode lokasi user
  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude: lat, longitude: lon } = pos.coords
      fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`)
        .then(r => r.json())
        .then(d => {
          const a = d.address || {}
          const name = a.suburb || a.village || a.town || a.city_district || a.city || a.county || null
          if (name) setLocationName(name)
        })
        .catch(() => {})
    }, () => {})
  }, [])

  // Auto-slide banner setiap 4 detik
  useEffect(() => {
    if (promos.length <= 1) return
    const t = setInterval(() => setBannerIdx(i => (i + 1) % promos.length), 4000)
    return () => clearInterval(t)
  }, [promos.length])

  if (user?.role === 'admin') return null

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    navigate(feat.zasamart !== false ? '/mart' : '/food')
  }

  const lockedBalance = walletData?.locked_balance ?? user?.wallet?.locked_balance

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 120, position: 'relative', overflow: 'hidden' }}>
      {/* Blob dekor */}
      <div style={{ position: 'absolute', top: -120, right: -90, width: 300, height: 300, borderRadius: '50%', background: 'var(--k-zasaride-decor)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', top: 40, right: 70, width: 90, height: 90, borderRadius: '50%', background: 'var(--k-zasashop-decor)', pointerEvents: 'none' }} />

      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 22, padding: '20px 20px 0' }}>

        {/* ── Header: logo + aksi ─────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <img src={app_logo_url || '/logo-zasaqu.png'} alt={app_name || 'ZasaQu'}
            onError={e => { e.currentTarget.src = '/logo-zasaqu.png' }}
            style={{ height: 34, display: 'block' }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <IconButton aria-label="Ganti tema" onClick={toggleTheme}>
              {isDark
                ? <Sun size={20} color="var(--k-text)" strokeWidth={1.8} />
                : <Moon size={20} color="var(--k-text)" strokeWidth={1.8} />}
            </IconButton>
            <IconButton aria-label="Notifikasi" onClick={() => navigate('/notifications')} badge={notifCount > 0}>
              <Bell size={20} color="var(--k-text)" strokeWidth={1.8} />
            </IconButton>
          </div>
        </div>

        {/* ── Sapaan + role + chip alamat ─────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.6px', lineHeight: 1.15, color: 'var(--k-text)' }}>
            Halo, {user?.name?.split(' ')[0]}!
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, color: 'var(--k-sub)' }}>{greeting.text}</span>
            <span style={{
              display: 'inline-block', padding: '3px 10px', borderRadius: 100,
              background: 'var(--k-zasago-bg)', color: 'var(--k-zasago-fg)',
              fontSize: 10, fontWeight: 700, letterSpacing: '0.04em',
            }}>{ROLE_LABELS[user?.role]}</span>
          </div>
          <button type="button" onClick={() => navigate('/addresses')} style={{
            alignSelf: 'flex-start', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6,
            padding: '8px 12px', minHeight: 36, borderRadius: 999, border: 'none',
            background: 'var(--k-surface)', boxShadow: 'var(--k-shadow)', fontSize: 13, fontWeight: 600,
            color: 'var(--k-text)', cursor: 'pointer', fontFamily: 'inherit',
          }}>
            <MapPin size={16} strokeWidth={2} color="var(--k-primary-accent)" />
            {locationName || 'Pilih alamat'}
            <ChevronDown size={14} strokeWidth={2} color="var(--k-sub)" />
          </button>
        </div>

        {/* ── Pencarian ────────────────────────────── */}
        <form onSubmit={handleSearchSubmit} style={{
          display: 'flex', alignItems: 'center', gap: 10, height: 52, padding: '0 16px',
          borderRadius: 18, background: 'var(--k-surface)', border: '1px solid var(--k-border)',
        }}>
          <Search size={20} strokeWidth={2} color="var(--k-sub)" />
          <input
            type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cari produk, makanan, atau tujuan"
            style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 15, color: 'var(--k-text)' }}
          />
        </form>

        {/* ── Strip Saldo ──────────────────────────── */}
        <div>
          <BalanceStrip
            balance={`Rp ${formatRp(walletData?.available ?? user?.wallet?.balance)}`}
            onTopUp={() => navigate('/topup')}
            onHistory={() => navigate('/wallet')}
            extra={isMitra && (
              <Link to="/withdraw" style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 64, padding: '8px 0',
                border: '1px solid rgba(255,255,255,0.45)', borderRadius: 14, background: 'transparent', color: '#fff',
                fontSize: 12, fontWeight: 700, textDecoration: 'none',
              }}>Withdraw</Link>
            )}
          />
          {lockedBalance > 0 && (
            <p style={{ fontSize: 11, color: 'var(--k-sub)', marginTop: 8, paddingLeft: 4 }}>
              🔒 Terkunci: Rp {formatRp(lockedBalance)}
            </p>
          )}
        </div>

        {isMitra ? (
          <>
            {/* ── Menu Utama Mitra ─────────────────── */}
            <SectionTitle>Menu Utama</SectionTitle>
            <MitraAvailableOrdersCard orders={availableOrders} />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/mitra/orders" style={{ flex: 1, minWidth: 80, textDecoration: 'none' }}>
                <div style={{ background: 'var(--k-zasago-bg)', borderRadius: 16, padding: '11px 9px', textAlign: 'center', border: '1px solid var(--k-border)' }}>
                  <img src="/illustrations/kirim_barang.svg" alt="" style={{ width: 28, height: 28, marginBottom: 4 }} />
                  <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--k-zasago-fg)' }}>ZasaGo</p>
                </div>
              </Link>
              {feat.zasafood !== false && (
                <Link to="/mitra/food/orders" style={{ flex: 1, minWidth: 80, textDecoration: 'none' }}>
                  <div style={{ background: 'var(--k-zasafood-bg)', borderRadius: 16, padding: '11px 9px', textAlign: 'center', border: '1px solid var(--k-border)' }}>
                    <img src="/illustrations/zasafood.svg" alt="" style={{ width: 28, height: 28, marginBottom: 4 }} />
                    <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--k-zasafood-fg)' }}>ZasaFood</p>
                  </div>
                </Link>
              )}
              {feat.zasamart !== false && (
                <Link to="/mitra/mart/orders" style={{ flex: 1, minWidth: 80, textDecoration: 'none' }}>
                  <div style={{ background: 'var(--k-zasashop-bg)', borderRadius: 16, padding: '11px 9px', textAlign: 'center', border: '1px solid var(--k-border)' }}>
                    <img src="/illustrations/zasashop.svg" alt="" style={{ width: 28, height: 28, marginBottom: 4 }} />
                    <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--k-zasashop-fg)' }}>ZasaShop</p>
                  </div>
                </Link>
              )}
              {feat.zasaride === true && (
                <Link to="/mitra/ride" style={{ flex: 1, minWidth: 80, textDecoration: 'none' }}>
                  <div style={{ background: 'var(--k-zasaride-bg)', borderRadius: 16, padding: '11px 9px', textAlign: 'center', border: '1px solid var(--k-border)' }}>
                    <img src="/illustrations/zasaride.svg" alt="" style={{ width: 28, height: 28, marginBottom: 4 }} />
                    <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--k-zasaride-fg)' }}>ZasaRide</p>
                  </div>
                </Link>
              )}
              <Link to="/mitra/gps" style={{ flex: 1, minWidth: 80, textDecoration: 'none' }}>
                <div style={{ background: 'var(--k-zasago-bg)', borderRadius: 16, padding: '11px 9px', textAlign: 'center', border: '1px solid var(--k-border)' }}>
                  <img src="/illustrations/nav_gps.svg" alt="" style={{ width: 28, height: 28, marginBottom: 4 }} />
                  <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--k-zasago-fg)' }}>GPS</p>
                </div>
              </Link>
            </div>
          </>
        ) : (
          <>
            {/* ── Pesanan Aktif ────────────────────── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <SectionTitle size={16} actionLabel="Lihat semua" onAction={() => navigate('/orders')}>Pesanan Aktif</SectionTitle>
              {activeOrders && activeOrders.length > 0 ? (
                <ActiveOrdersCard orders={activeOrders} />
              ) : (
                <ListTile
                  icon={<Receipt size={22} color="var(--k-primary-accent)" strokeWidth={1.9} />}
                  iconBg="var(--k-primary-bg)"
                  title="Belum ada pesanan"
                  subtitle="Pesanan yang sedang berjalan akan muncul di sini."
                />
              )}
            </div>

            {/* ── Layanan Utama ────────────────────── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <SectionTitle size={18}>Layanan Utama</SectionTitle>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '172px 172px', gap: 12 }}>
                <ServiceHeroCard
                  to="/mart" illustration="/illustrations/zasashop.svg" ctaLabel="Belanja"
                  title="ZasaShop" description="Belanja kebutuhan harian, diantar ke rumah"
                  bg={SVC.zasashop.bg} fg={SVC.zasashop.fg} decor={SVC.zasashop.decor}
                  disabled={feat.zasamart === false} onDisabledClick={() => setPollService({ key: 'zasashop', label: 'ZasaShop' })}
                />
                <ServiceCompactCard
                  to="/ride" illustration="/illustrations/zasaride.svg"
                  title="ZasaRide" description="Antar jemput aman"
                  bg={SVC.zasaride.bg} fg={SVC.zasaride.fg} decor={SVC.zasaride.decor}
                  disabled={feat.zasaride !== true} onDisabledClick={() => setPollService({ key: 'zasaride', label: 'ZasaRide' })}
                />
                <ServiceCompactCard
                  to="/food" illustration="/illustrations/zasafood.svg"
                  title="ZasaFood" description="Makanan & minuman"
                  bg={SVC.zasafood.bg} fg={SVC.zasafood.fg} decor={SVC.zasafood.decor}
                  disabled={feat.zasafood === false} onDisabledClick={() => setPollService({ key: 'zasafood', label: 'ZasaFood' })}
                />
              </div>
            </div>

            {/* ── Layanan Lainnya ──────────────────── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <SectionTitle size={16}>Layanan Lainnya</SectionTitle>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
                <ServiceIconLink
                  to={feat.kirim_barang !== false ? '/orders/create' : null} illustration="/illustrations/kirim_barang.svg" label="Kirim Barang"
                  disabled={feat.kirim_barang === false} onClick={() => setPollService({ key: 'kirim_barang', label: 'Kirim Barang' })}
                />
                <ServiceIconLink
                  to={feat.jastip !== false ? '/jastip' : null} illustration="/illustrations/jastip.svg" label="Jastip"
                  disabled={feat.jastip === false} onClick={() => setPollService({ key: 'jastip', label: 'Jastip' })}
                />
                <ServiceIconLink
                  to={feat.zasahome !== false ? '/home' : null} illustration="/illustrations/zasahome.svg" label="ZasaHome"
                  disabled={feat.zasahome === false} onClick={() => setPollService({ key: 'zasahome', label: 'ZasaHome' })}
                />
                <ServiceIconLink illustration="/illustrations/semua.svg" label="Semua" onClick={() => setShowAllSheet(true)} />
              </div>
            </div>

            {/* ── Banner Promo ─────────────────────── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{ borderRadius: 24, overflow: 'hidden', position: 'relative', cursor: 'pointer' }}
                onTouchStart={e => { touchStartX.current = e.touches[0].clientX }}
                onTouchEnd={e => {
                  if (touchStartX.current === null) return
                  const dx = e.changedTouches[0].clientX - touchStartX.current
                  if (dx < -40) setBannerIdx(i => (i + 1) % promos.length)
                  else if (dx > 40) setBannerIdx(i => (i - 1 + promos.length) % promos.length)
                  touchStartX.current = null
                }}
              >
                {promos.map((b, i) => {
                  const svc = b.svc ? SVC[b.svc] : null
                  const isCustom = !!b.gradient
                  const bgStyle = b.gradient || svc?.bg || 'var(--k-text)'
                  const fgColor = isCustom ? '#fff' : (svc?.fg || '#fff')
                  const badgeBg = isCustom ? 'rgba(255,255,255,0.25)' : (svc?.decor || 'var(--k-zasashop-bg)')
                  const badgeFg = isCustom ? '#fff' : (svc?.fg || 'var(--k-zasashop-fg)')
                  const slideContent = (
                    <div style={{
                      display: i === bannerIdx ? 'flex' : 'none',
                      position: 'relative', overflow: 'hidden',
                      background: bgStyle, color: fgColor,
                      padding: 18, alignItems: 'center', gap: 14, minHeight: 88,
                    }}>
                      <div style={{ position: 'absolute', right: -40, top: -40, width: 140, height: 140, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
                      {(b.image_data_url || b.image_path) ? (
                        <img src={b.image_data_url || `${STORAGE_URL}/${b.image_path}`} alt="" style={{ position: 'relative', width: 52, height: 52, borderRadius: 14, objectFit: 'cover', flexShrink: 0 }} />
                      ) : (
                        <div style={{
                          position: 'relative', width: 52, height: 52, borderRadius: 16, flexShrink: 0,
                          background: 'rgba(255,255,255,0.18)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26,
                        }}>{b.emoji ?? '🎉'}</div>
                      )}
                      <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                        <span style={{ alignSelf: 'flex-start', padding: '4px 10px', borderRadius: 999, background: badgeBg, color: badgeFg, fontSize: 11, fontWeight: 800 }}>PROMO</span>
                        <span style={{ fontWeight: 800, fontSize: 15 }}>{b.title}</span>
                        <span style={{ fontSize: 12, opacity: 0.85, lineHeight: 1.4 }}>{b.subtitle ?? b.description ?? b.desc}</span>
                      </div>
                    </div>
                  )
                  if (b.link_url) {
                    return <a key={b.id ?? i} href={b.link_url} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', display: 'block' }}>{slideContent}</a>
                  }
                  return (
                    <div key={b.id ?? i} onClick={() => setPromoDetail(b)} style={{ display: 'block' }}>
                      {slideContent}
                    </div>
                  )
                })}
              </div>
              {promos.length > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                  {promos.map((_, i) => (
                    <span key={i} onClick={() => setBannerIdx(i)} style={{
                      width: i === bannerIdx ? 20 : 6, height: 6, borderRadius: 3,
                      background: i === bannerIdx ? 'var(--k-text)' : 'var(--k-border2)',
                      transition: 'width 0.25s ease, background 0.25s', cursor: 'pointer',
                    }} />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Sheet "Semua Layanan" ──────────────────── */}
      <BottomSheet open={showAllSheet} onClose={() => setShowAllSheet(false)} title="Semua Layanan">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <ListTile
            icon={<span style={{ fontSize: 20 }}>📋</span>} iconBg="var(--k-zasago-bg)"
            title="Order Saya" subtitle="Lacak status pengiriman"
            onClick={() => { setShowAllSheet(false); navigate('/orders') }}
            right={<ChevronRight size={18} color="var(--k-sub)" />}
          />
          <ListTile
            icon={<img src="/illustrations/zasaserv.svg" alt="" style={{ width: 26, height: 26 }} />} iconBg="var(--k-zasaserv-bg)"
            title="ZasaServis" subtitle="Servis & perbaikan"
            disabled={feat.zasaserv !== true}
            onClick={() => {
              setShowAllSheet(false)
              if (feat.zasaserv === true) navigate('/serv')
              else setPollService({ key: 'zasaserv', label: 'ZasaServis' })
            }}
            right={<ChevronRight size={18} color="var(--k-sub)" />}
          />
        </div>
      </BottomSheet>

      <InterestPollSheet
        open={!!pollService}
        onClose={() => setPollService(null)}
        serviceKey={pollService?.key}
        label={pollService?.label}
      />

      {/* ── Sheet detail promo (banner tanpa link_url) ── */}
      <BottomSheet open={!!promoDetail} onClose={() => setPromoDetail(null)} title={promoDetail?.title}>
        {promoDetail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {(promoDetail.image_data_url || promoDetail.image_path) ? (
              <img
                src={promoDetail.image_data_url || `${STORAGE_URL}/${promoDetail.image_path}`}
                alt="" style={{ width: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 16 }}
              />
            ) : (
              <div style={{ fontSize: 40, textAlign: 'center' }}>{promoDetail.emoji ?? '🎉'}</div>
            )}
            {promoDetail.subtitle && (
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--k-text)' }}>{promoDetail.subtitle}</span>
            )}
            {promoDetail.description && (
              <span style={{ fontSize: 13, color: 'var(--k-sub)', lineHeight: 1.5 }}>{promoDetail.description}</span>
            )}
            {promoTerms(promoDetail).length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--k-sub)', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                  Syarat &amp; Ketentuan
                </span>
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {promoTerms(promoDetail).map((t, idx) => (
                    <li key={idx} style={{ fontSize: 13, color: 'var(--k-text)', lineHeight: 1.4 }}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      <BottomNav />
    </div>
  )
}
