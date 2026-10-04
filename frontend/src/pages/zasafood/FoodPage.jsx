import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Search, X, ChevronRight, Receipt, UtensilsCrossed } from 'lucide-react'
import BottomNav from '../../components/BottomNav'
import api, { storageUrl } from '../../services/api'
import { SVC } from '../../utils/svcTheme'
import { ServiceHeader } from '../../components/shared/ServiceHeroCard'

function fmtRp(v) { return 'Rp ' + Number(v || 0).toLocaleString('id-ID') }

// Kategori di sini = FoodMerchant.category (jenis warung), bukan kategori menu
// per-item -- FoodMenuCategory itu custom per-merchant jadi tidak bisa dipakai
// sebagai filter global yang konsisten (lihat FoodOrderController::indexItems()).
const CAT_TABS = [
  { key: '',              label: 'Semua',   illustration: '/illustrations/zasafood.svg' },
  { key: 'makanan_berat', label: 'Makanan', illustration: '/illustrations/categories/food_berat.svg' },
  { key: 'minuman',       label: 'Minuman', illustration: '/illustrations/categories/food_minuman.svg' },
  { key: 'snack',         label: 'Snack',   illustration: '/illustrations/categories/food_snack.svg' },
]

// Item menu tidak punya hitungan "terjual" sendiri (beda dari MartProduct) --
// default-nya Terbaru, bukan Terlaris seperti ZasaShop.
const SORT_OPTIONS = [
  { value: '', label: 'Terbaru' },
  { value: 'price_asc', label: 'Harga ↑' },
  { value: 'price_desc', label: 'Harga ↓' },
  { value: 'rating', label: 'Rating Warung' },
]

function ItemCard({ item, onClick, inSession }) {
  return (
    <div onClick={onClick} style={{
      background: 'var(--k-card)', borderRadius: 14,
      border: inSession ? `2px solid ${SVC.jastip.fg}` : '1px solid var(--k-border)', overflow: 'hidden', cursor: 'pointer',
    }}>
      <div style={{ position: 'relative', paddingBottom: '100%', background: 'var(--k-input)' }}>
        {item.photo_path
          ? <img src={storageUrl(item.photo_path, item.updated_at)} alt={item.name} loading="lazy"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          : <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <UtensilsCrossed size={32} color="var(--k-muted)" strokeWidth={1.6} />
            </div>
        }
        {!item.merchant?.is_open && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 12, background: 'rgba(0,0,0,0.6)', padding: '4px 10px', borderRadius: 8 }}>Tutup</span>
          </div>
        )}
        {inSession && (
          <span style={{ position: 'absolute', top: 8, left: 8, background: SVC.jastip.fg, color: '#fff', fontSize: 9, fontWeight: 800, padding: '2px 7px', borderRadius: 6 }}>
            Hemat Ongkir
          </span>
        )}
      </div>
      <div style={{ padding: '10px 12px 12px' }}>
        <p style={{ fontSize: 12, color: 'var(--k-text)', fontWeight: 600, marginBottom: 4, lineHeight: 1.4,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {item.name}
        </p>
        <p style={{ fontSize: 14, fontWeight: 800, color: SVC.zasafood.fg, marginBottom: 2 }}>{fmtRp(item.price)}</p>
        {item.merchant?.average_rating > 0 && (
          <span style={{ fontSize: 10, color: 'var(--k-warn)', fontWeight: 600 }}>★ {item.merchant.average_rating.toFixed(1)}</span>
        )}
        <p style={{ fontSize: 10, color: 'var(--k-muted)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {item.merchant?.name}
        </p>
      </div>
    </div>
  )
}

export default function FoodPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const autoJoinSession = location.state?.autoJoinSession ?? null

  const [items,          setItems]          = useState([])
  const [loading,        setLoading]        = useState(false)
  const [category,       setCategory]       = useState('')
  const [search,         setSearch]         = useState('')
  const [sort,           setSort]           = useState('')
  const [showSearch,     setShowSearch]     = useState(false)
  const [page,           setPage]           = useState(1)
  const [meta,           setMeta]           = useState(null)
  const [activeSessions, setActiveSessions] = useState([])
  const [userLat,        setUserLat]        = useState(null)
  const [userLng,        setUserLng]        = useState(null)
  const searchRef = useRef(null)
  const loaderRef = useRef(null)

  // Kumpulkan merchant ID yang ada dalam sesi hemat ongkir aktif
  const merchantsInSession = new Set(
    activeSessions.flatMap(s => (s.food_orders || []).map(o => o.merchant_id))
  )

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { setUserLat(pos.coords.latitude); setUserLng(pos.coords.longitude) },
        () => {}
      )
    }
  }, [])

  const loadItems = useCallback(async (reset = false) => {
    setLoading(true)
    const p = reset ? 1 : page
    try {
      const r = await api.get('/food/items', {
        params: { category: category || undefined, search: search || undefined, sort: sort || undefined, page: p },
      })
      setItems(prev => reset ? r.data.data : [...prev, ...r.data.data])
      setMeta(r.data)
      // Selalu naikkan page (termasuk saat reset) -- lihat catatan yang sama di ZasaShopPage.
      setPage(p + 1)
    } finally { setLoading(false) }
  }, [category, search, sort, page])

  useEffect(() => {
    setPage(1)
    setItems([])
    loadItems(true)
  }, [category, search, sort]) // eslint-disable-line

  const latestRef = useRef({ page, meta, loading, loadItems })
  useEffect(() => { latestRef.current = { page, meta, loading, loadItems } }, [page, meta, loading, loadItems])

  useEffect(() => {
    if (!loaderRef.current) return
    const obs = new IntersectionObserver(entries => {
      const { page, meta, loading, loadItems } = latestRef.current
      if (entries[0].isIntersecting && meta && page <= meta.last_page && !loading) {
        loadItems(false)
      }
    }, { threshold: 0.1 })
    obs.observe(loaderRef.current)
    return () => obs.disconnect()
  }, [])

  // Fetch sesi hemat ongkir aktif
  useEffect(() => {
    const params = {}
    if (userLat) params.lat = userLat
    if (userLng) params.lng = userLng
    api.get('/food/jastip/sessions/available', { params })
      .then(r => setActiveSessions(r.data.data || []))
      .catch(() => {})
  }, [userLat, userLng])

  const goToItem = (item) => navigate(`/food/merchants/${item.merchant_id}`, {
    state: autoJoinSession ? { autoJoinSession } : undefined,
  })

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 100 }}>

      <ServiceHeader
        illustration="/illustrations/zasafood.svg"
        title="ZasaFood" description="Pesan dari warung lokal favoritmu"
        bg={SVC.zasafood.bg} fg={SVC.zasafood.fg} decor={SVC.zasafood.decor}
        onBack={() => navigate('/')}
      />

      {/* ── Sticky header ── */}
      <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--k-surface)', borderBottom: '1px solid var(--k-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px' }}>
          {!showSearch ? (
            <>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 11, color: 'var(--k-muted)', fontWeight: 600 }}>Pesan dari warung lokal</p>
                <p style={{ fontSize: 18, fontWeight: 900, color: 'var(--k-text)', letterSpacing: '-0.3px' }}>ZasaFood</p>
              </div>
              <button onClick={() => { setShowSearch(true); setTimeout(() => searchRef.current?.focus(), 50) }}
                style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 10, width: 38, height: 38, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Search size={17} color="var(--k-text)" strokeWidth={1.9} />
              </button>
              <button onClick={() => navigate('/food/orders')} style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 10, width: 38, height: 38, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Receipt size={18} color="var(--k-text)" strokeWidth={1.9} />
              </button>
            </>
          ) : (
            <>
              <div style={{ flex: 1, background: 'var(--k-card)', border: `1.5px solid ${SVC.zasafood.fg}`, borderRadius: 12, display: 'flex', alignItems: 'center', padding: '0 12px', gap: 8 }}>
                <Search size={15} color="var(--k-muted)" strokeWidth={1.9} />
                <input ref={searchRef} value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Cari menu atau warung..."
                  style={{ flex: 1, background: 'none', border: 'none', outline: 'none', color: 'var(--k-text)', fontSize: 13, padding: '10px 0' }} />
                {search && <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', color: 'var(--k-muted)', cursor: 'pointer', padding: 0, display: 'flex' }}><X size={15} strokeWidth={2} /></button>}
              </div>
              <button onClick={() => { setShowSearch(false); setSearch('') }}
                style={{ background: 'none', border: 'none', color: SVC.zasafood.fg, fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: '0 4px', whiteSpace: 'nowrap' }}>
                Batal
              </button>
            </>
          )}
        </div>

        {/* Category tabs — ikon polos, tanpa cardview */}
        <div style={{ display: 'flex', gap: 16, padding: '0 16px 12px', overflowX: 'auto', scrollbarWidth: 'none' }}>
          {CAT_TABS.map(t => {
            const active = category === t.key
            return (
              <button key={t.key} onClick={() => setCategory(t.key)} style={{
                flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                background: 'none', border: 'none', padding: '4px 2px', cursor: 'pointer', width: 52,
              }}>
                <img src={t.illustration} alt="" style={{ width: 32, height: 32, opacity: active ? 1 : 0.7, transition: 'opacity 0.2s' }} />
                <span style={{ fontSize: 10, fontWeight: active ? 800 : 600, color: active ? SVC.zasafood.fg : 'var(--k-sub)', textAlign: 'center', lineHeight: 1.2 }}>{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div style={{ padding: '14px 16px 0' }}>
        {/* Banner: sedang dalam mode pilih warung untuk sesi tertentu */}
        {autoJoinSession && (
          <div style={{
            marginBottom: 16, padding: '14px 16px', borderRadius: 16,
            background: SVC.jastip.bg, position: 'relative', overflow: 'hidden',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 14, color: SVC.jastip.fg }}>
                  Pilih warung untuk sesi {autoJoinSession.mitra?.name ?? 'mitra'}
                </div>
                <div style={{ fontSize: 12, color: SVC.jastip.sub }}>
                  Ongkir akan digabung — pilih menu untuk memesan
                </div>
              </div>
            </div>
            <button onClick={() => navigate('/food', { replace: true })}
              style={{ background: 'none', border: 'none', color: SVC.jastip.fg, cursor: 'pointer', padding: 4, display: 'flex' }}>
              <X size={20} strokeWidth={2} />
            </button>
          </div>
        )}

        {/* Banner Sesi Hemat Ongkir */}
        {!autoJoinSession && activeSessions.length > 0 && (
          <div
            onClick={() => navigate('/food/jastip/sessions')}
            style={{
              marginBottom: 16, padding: '14px 16px', borderRadius: 16, cursor: 'pointer',
              background: SVC.jastip.bg, position: 'relative', overflow: 'hidden',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 14, color: SVC.jastip.fg }}>
                  Sesi Hemat Ongkir Tersedia!
                </div>
                <div style={{ fontSize: 12, color: SVC.jastip.sub }}>
                  {activeSessions.length} mitra siap, bayar 1 ongkir untuk multi warung
                </div>
              </div>
            </div>
            <ChevronRight size={20} color={SVC.jastip.fg} />
          </div>
        )}

        {/* ── Menu list header ── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <p style={{ fontSize: 14, fontWeight: 800, color: 'var(--k-text)' }}>
            {search ? `Hasil: "${search}"` : category ? CAT_TABS.find(t => t.key === category)?.label ?? 'Menu' : 'Menu Pilihan'}
          </p>
          <select value={sort} onChange={e => setSort(e.target.value)}
            style={{ padding: '5px 10px', borderRadius: 10, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', fontSize: 12, cursor: 'pointer' }}>
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* Grid menu */}
        {items.length === 0 && !loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--k-sub)' }}>
            <UtensilsCrossed size={48} color="var(--k-muted)" strokeWidth={1.4} style={{ marginBottom: 12 }} />
            <div>Menu tidak ditemukan.</div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {items.map(item => (
              <ItemCard key={item.id} item={item} onClick={() => goToItem(item)} inSession={merchantsInSession.has(item.merchant_id)} />
            ))}
          </div>
        )}

        <div ref={loaderRef} style={{ height: 1 }} />
        {loading && (
          <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--k-muted)', fontSize: 12 }}>Memuat...</div>
        )}
      </div>

      <BottomNav />
    </div>
  )
}
