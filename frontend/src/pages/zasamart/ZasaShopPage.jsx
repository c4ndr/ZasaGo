import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ShoppingCart, X, Store, ShoppingBag } from 'lucide-react'
import BottomNav from '../../components/BottomNav'
import api from '../../services/api'
import useMartCartCount from '../../hooks/useMartCartCount'
import { SVC } from '../../utils/svcTheme'
import { ServiceHeader } from '../../components/shared/ServiceHeroCard'

const fmtRp = (v) => 'Rp ' + Number(v || 0).toLocaleString('id-ID')
const STORAGE = import.meta.env.VITE_STORAGE_URL || ((import.meta.env.VITE_API_URL || '') + '/storage')

const BANNERS = [
  { illustration: '/illustrations/categories/shop_umkm.svg', title: 'Produk UMKM Lokal', sub: 'Dukung pengusaha daerahmu', cta: 'Belanja Sekarang' },
  { illustration: '/illustrations/categories/shop_diskon.svg', title: 'Harga Terbaik Hari Ini', sub: 'Diskon hingga 50% untuk produkmu', cta: 'Lihat Promo' },
  { illustration: '/illustrations/categories/shop_ongkir.svg', title: 'Gratis Ongkir Pertama', sub: 'Untuk anggota baru ZasaShop', cta: 'Daftar Sekarang' },
]

const SORT_OPTIONS = [
  { value: '', label: 'Terlaris' },
  { value: 'price_asc', label: 'Harga ↑' },
  { value: 'price_desc', label: 'Harga ↓' },
  { value: 'rating', label: 'Rating' },
]

// Kategori Mart dikelola admin (dinamis dari DB) -- dipetakan ke ilustrasi 3D
// kalau slug-nya dikenal, sisanya tetap jatuh ke emoji c.icon dari backend.
const CATEGORY_ILLUSTRATIONS = {
  sembako:                '/illustrations/categories/shop_sembako.svg',
  'makanan-minuman':      '/illustrations/categories/shop_makanan_minuman.svg',
  'fashion-pakaian':      '/illustrations/categories/shop_fashion.svg',
  'kerajinan-seni':       '/illustrations/categories/shop_kerajinan.svg',
  pertanian:              '/illustrations/categories/shop_pertanian.svg',
  'perawatan-kecantikan': '/illustrations/categories/shop_kecantikan.svg',
  lainnya:                '/illustrations/categories/shop_lainnya.svg',
}

// Kategori yang perlu tampilkan daftar toko dulu sebelum grid produk
// (mis. Sembako -- pembeli biasanya mau pilih toko langganan dulu).
const CATEGORIES_SHOW_SELLERS_FIRST = ['sembako']

// Kategori yang ditonjolkan (ring glow + badge "Baru") di chip/grid kategori --
// dipisah dari CATEGORIES_SHOW_SELLERS_FIRST karena beda konsen (tampilan vs
// alur data), walau kebetulan saat ini sama-sama cuma 'sembako'.
const CATEGORIES_HIGHLIGHTED = ['sembako']

function CategoryIcon({ slug, illustration, fallbackIcon, size, active }) {
  const highlighted = CATEGORIES_HIGHLIGHTED.includes(slug)
  const img = illustration
    ? <img src={illustration} alt="" style={{ width: size, height: size, opacity: active ? 1 : 0.7, transition: 'opacity 0.2s' }} />
    : <span style={{ fontSize: size * 0.75, opacity: active ? 1 : 0.7 }}>{fallbackIcon}</span>

  if (!highlighted) return img

  const ringSize = size + 10
  return (
    <div style={{ position: 'relative' }}>
      <div style={{
        width: ringSize, height: ringSize, borderRadius: '50%',
        background: 'rgba(224,163,90,0.16)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        animation: 'sembakoGlow 2.2s ease-in-out infinite',
      }}>
        {img}
      </div>
      <span style={{
        position: 'absolute', top: -4, right: -8,
        background: 'var(--k-danger)', color: '#fff', fontSize: 7, fontWeight: 800,
        padding: '1.5px 4px', borderRadius: 6, lineHeight: 1.4, whiteSpace: 'nowrap',
      }}>Baru</span>
    </div>
  )
}

function ProductCard({ product, onClick }) {
  const img = product.images?.[0]
  const disc = product.compare_price > product.price
    ? Math.round((1 - product.price / product.compare_price) * 100) : 0

  return (
    <div onClick={onClick} style={{
      background: 'var(--k-card)', borderRadius: 14,
      border: '1px solid var(--k-border)', overflow: 'hidden', cursor: 'pointer',
    }}>
      <div style={{ position: 'relative', paddingBottom: '100%', background: 'var(--k-input)' }}>
        {img
          ? <img src={`${STORAGE}/${img}`} alt={product.name}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          : <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShoppingBag size={32} color="var(--k-muted)" strokeWidth={1.6} />
            </div>
        }
        {disc > 0 && (
          <span style={{ position: 'absolute', top: 8, left: 8, background: 'var(--k-danger)', color: '#fff', fontSize: 10, fontWeight: 800, padding: '2px 6px', borderRadius: 6 }}>
            -{disc}%
          </span>
        )}
        {product.stock === 0 && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 12, background: 'rgba(0,0,0,0.6)', padding: '4px 10px', borderRadius: 8 }}>Habis</span>
          </div>
        )}
      </div>
      <div style={{ padding: '10px 12px 12px' }}>
        <p style={{ fontSize: 12, color: 'var(--k-text)', fontWeight: 600, marginBottom: 4, lineHeight: 1.4,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {product.name}
        </p>
        <p style={{ fontSize: 14, fontWeight: 800, color: SVC.zasashop.fg, marginBottom: 2 }}>{fmtRp(product.price)}</p>
        {product.compare_price > product.price && (
          <p style={{ fontSize: 10, color: 'var(--k-muted)', textDecoration: 'line-through', marginBottom: 2 }}>{fmtRp(product.compare_price)}</p>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, flexWrap: 'wrap', gap: 2 }}>
          {product.average_rating > 0 && (
            <span style={{ fontSize: 10, color: 'var(--k-warn)', fontWeight: 600 }}>
              ★ {product.average_rating.toFixed(1)}
            </span>
          )}
          {product.total_sold > 0 && (
            <span style={{ fontSize: 10, color: 'var(--k-muted)' }}>
              Terjual {product.total_sold >= 1000 ? (product.total_sold / 1000).toFixed(1) + 'rb' : product.total_sold}
            </span>
          )}
        </div>
        <p style={{ fontSize: 10, color: 'var(--k-muted)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 3 }}>
          <Store size={11} strokeWidth={1.8} />{product.seller?.name}
        </p>
      </div>
    </div>
  )
}

export default function ZasaShopPage() {
  const navigate = useNavigate()
  const { count: cartCount } = useMartCartCount()
  const [categories, setCategories] = useState([])
  const [products, setProducts]     = useState([])
  const [activecat, setActiveCat]   = useState('')
  const [search, setSearch]         = useState('')
  const [sort, setSort]             = useState('')
  const [page, setPage]             = useState(1)
  const [meta, setMeta]             = useState(null)
  const [loading, setLoading]       = useState(false)
  const [bannerIdx, setBannerIdx]   = useState(0)
  const [showSearch, setShowSearch] = useState(false)
  const [sellers, setSellers]       = useState([])
  const [sellersLoading, setSellersLoading] = useState(false)
  const searchRef = useRef(null)
  const loaderRef = useRef(null)

  const showSellersFirst = CATEGORIES_SHOW_SELLERS_FIRST.includes(activecat) && !search

  useEffect(() => {
    api.get('/mart/categories').then(r => setCategories(r.data))
  }, [])

  // Kategori seperti Sembako: tampilkan daftar toko dulu sebelum grid produk.
  useEffect(() => {
    if (!showSellersFirst) { setSellers([]); return }
    setSellersLoading(true)
    api.get('/mart/sellers', { params: { category: activecat } })
      .then(r => setSellers(r.data.data))
      .finally(() => setSellersLoading(false))
  }, [showSellersFirst, activecat])

  // Auto-rotate banner
  useEffect(() => {
    const t = setInterval(() => setBannerIdx(i => (i + 1) % BANNERS.length), 4000)
    return () => clearInterval(t)
  }, [])

  const loadProducts = useCallback(async (reset = false) => {
    setLoading(true)
    const p = reset ? 1 : page
    try {
      const r = await api.get('/mart/products', {
        params: {
          category: activecat || undefined,
          search: search || undefined,
          sort: sort || undefined,
          page: p,
        },
      })
      setProducts(prev => reset ? r.data.data : [...prev, ...r.data.data])
      setMeta(r.data)
      // Selalu naikkan ke halaman berikutnya (termasuk saat reset) -- page
      // dipakai observer sebagai "halaman SELANJUTNYA yang belum diambil".
      // Kalau cuma di-naikkan pas !reset, setelah reset page tetap 1 padahal
      // halaman 1 sudah diambil; observer lihat page(1) <= last_page(1) masih
      // true dan fetch ulang halaman 1 yang sama -> produk dobel di state.
      setPage(p + 1)
    } finally { setLoading(false) }
  }, [activecat, search, sort, page])

  useEffect(() => {
    setPage(1)
    setProducts([])
    loadProducts(true)
  }, [activecat, search, sort]) // eslint-disable-line

  // Ref ke state/fungsi terbaru, dibaca di dalam observer supaya observer
  // TIDAK perlu di-recreate tiap page/loading berubah.
  const latestRef = useRef({ page, meta, loading, loadProducts })
  useEffect(() => { latestRef.current = { page, meta, loading, loadProducts } }, [page, meta, loading, loadProducts])

  // Infinite scroll — observer dibuat SEKALI saja saat mount. Kalau observer
  // di-recreate tiap render (versi sebelumnya), observe() pada elemen yang
  // sudah terlihat (grid produk pendek, tidak perlu scroll) langsung memicu
  // callback lagi untuk page yang sama -> produk ter-fetch & ter-append dobel.
  useEffect(() => {
    if (!loaderRef.current) return
    const obs = new IntersectionObserver(entries => {
      const { page, meta, loading, loadProducts } = latestRef.current
      if (entries[0].isIntersecting && meta && page <= meta.last_page && !loading) {
        loadProducts(false)
      }
    }, { threshold: 0.1 })
    obs.observe(loaderRef.current)
    return () => obs.disconnect()
  }, [])

  const banner = BANNERS[bannerIdx]

  return (
    <div style={{ background: 'var(--k-bg)', minHeight: '100dvh', paddingBottom: 100 }}>

      <ServiceHeader
        illustration="/illustrations/zasashop.svg"
        title="ZasaShop" description="Belanja produk lokal"
        bg={SVC.zasashop.bg} fg={SVC.zasashop.fg} decor={SVC.zasashop.decor}
        onBack={() => navigate('/')}
      />

      {/* ── Sticky header ── */}
      <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--k-surface)', borderBottom: '1px solid var(--k-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px' }}>
          {!showSearch ? (
            <>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 11, color: 'var(--k-muted)', fontWeight: 600 }}>Belanja produk lokal</p>
                <p style={{ fontSize: 18, fontWeight: 900, color: 'var(--k-text)', letterSpacing: '-0.3px' }}>ZasaShop</p>
              </div>
              <button onClick={() => { setShowSearch(true); setTimeout(() => searchRef.current?.focus(), 50) }}
                style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 10, width: 38, height: 38, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Search size={17} color="var(--k-text)" strokeWidth={1.9} />
              </button>
              <button onClick={() => navigate('/mart/cart')} style={{ position: 'relative', background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 10, width: 38, height: 38, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShoppingCart size={18} color="var(--k-text)" strokeWidth={1.9} />
                {cartCount > 0 && (
                  <span style={{ position: 'absolute', top: -5, right: -5, background: 'var(--k-danger)', color: '#fff', fontSize: 9, fontWeight: 900, minWidth: 16, height: 16, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--k-surface)', padding: '0 3px' }}>
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </button>
            </>
          ) : (
            <>
              <div style={{ flex: 1, background: 'var(--k-card)', border: `1.5px solid ${SVC.zasashop.fg}`, borderRadius: 12, display: 'flex', alignItems: 'center', padding: '0 12px', gap: 8 }}>
                <Search size={15} color="var(--k-muted)" strokeWidth={1.9} />
                <input ref={searchRef} value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Cari produk atau toko..."
                  style={{ flex: 1, background: 'none', border: 'none', outline: 'none', color: 'var(--k-text)', fontSize: 13, padding: '10px 0' }} />
                {search && <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', color: 'var(--k-muted)', cursor: 'pointer', padding: 0, display: 'flex' }}><X size={15} strokeWidth={2} /></button>}
              </div>
              <button onClick={() => { setShowSearch(false); setSearch('') }}
                style={{ background: 'none', border: 'none', color: SVC.zasashop.fg, fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: '0 4px', whiteSpace: 'nowrap' }}>
                Batal
              </button>
            </>
          )}
        </div>

        {/* Category chips */}
        <div style={{ display: 'flex', gap: 16, overflowX: 'auto', padding: '0 16px 12px', scrollbarWidth: 'none' }}>
          <button onClick={() => setActiveCat('')} style={{
            flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            background: 'none', border: 'none', padding: '4px 2px', cursor: 'pointer', width: 52,
          }}>
            <img src="/illustrations/zasashop.svg" alt="" style={{ width: 32, height: 32, opacity: !activecat ? 1 : 0.7, transition: 'opacity 0.2s' }} />
            <span style={{ fontSize: 10, fontWeight: !activecat ? 800 : 600, color: !activecat ? SVC.zasashop.fg : 'var(--k-sub)', textAlign: 'center', lineHeight: 1.2 }}>Semua</span>
          </button>
          {categories.map(c => (
            <button key={c.id} onClick={() => setActiveCat(c.slug)} style={{
              flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
              background: 'none', border: 'none', padding: '4px 2px', cursor: 'pointer', width: 52,
            }}>
              <CategoryIcon slug={c.slug} illustration={CATEGORY_ILLUSTRATIONS[c.slug]} fallbackIcon={c.icon} size={32} active={activecat === c.slug} />
              <span style={{ fontSize: 10, fontWeight: activecat === c.slug ? 800 : 600, color: activecat === c.slug ? SVC.zasashop.fg : 'var(--k-sub)', textAlign: 'center', lineHeight: 1.2 }}>{c.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: '14px 16px 0' }}>

        {/* ── Hero Banner ── */}
        {!search && !activecat && (
          <div style={{ marginBottom: 18 }}>
            <div style={{
              borderRadius: 22, overflow: 'hidden', position: 'relative', cursor: 'pointer',
              background: SVC.zasashop.bg, minHeight: 110, border: '1px solid var(--k-border)',
            }}>
              <div style={{
                position: 'absolute', right: -20, bottom: -30, width: 130, height: 130,
                borderRadius: '50%', background: SVC.zasashop.decor,
              }} />
              <div style={{
                position: 'relative', padding: '20px 20px', minHeight: 110,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <div>
                  <p style={{ fontSize: 20, fontWeight: 900, color: SVC.zasashop.fg, marginBottom: 4, lineHeight: 1.2 }}>{banner.title}</p>
                  <p style={{ fontSize: 12, color: SVC.zasashop.sub, marginBottom: 12 }}>{banner.sub}</p>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    background: SVC.zasashop.fg, color: '#fff',
                    fontSize: 12, fontWeight: 700, padding: '8px 14px', borderRadius: 999,
                  }}>
                    {banner.cta} →
                  </span>
                </div>
                <img src={banner.illustration} alt="" style={{ width: 72, height: 72, flexShrink: 0 }} />
              </div>

              {/* Dot indicator */}
              <div style={{ position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 5, zIndex: 2 }}>
                {BANNERS.map((_, i) => (
                  <div key={i} onClick={e => { e.stopPropagation(); setBannerIdx(i) }}
                    style={{
                      width: bannerIdx === i ? 20 : 6, height: 6, borderRadius: 3,
                      background: bannerIdx === i ? SVC.zasashop.fg : SVC.zasashop.decor,
                      transition: 'width 0.25s', cursor: 'pointer',
                    }} />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Category icon grid (hanya tampil di "Semua" tanpa search) ── */}
        {!search && !activecat && categories.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <p style={{ fontSize: 14, fontWeight: 800, color: 'var(--k-text)' }}>Kategori</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
              {categories.slice(0, 8).map(c => (
                <button key={c.id} onClick={() => setActiveCat(c.slug)} style={{
                  background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                }}>
                  <CategoryIcon slug={c.slug} illustration={CATEGORY_ILLUSTRATIONS[c.slug]} fallbackIcon={c.icon} size={44} active={activecat === c.slug} />
                  <span style={{ fontSize: 11, fontWeight: activecat === c.slug ? 800 : 600, color: activecat === c.slug ? SVC.zasashop.fg : 'var(--k-sub)', textAlign: 'center', lineHeight: 1.2 }}>{c.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Product list header ── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <p style={{ fontSize: 14, fontWeight: 800, color: 'var(--k-text)' }}>
            {search ? `Hasil: "${search}"` : activecat ? categories.find(c => c.slug === activecat)?.name ?? 'Produk' : 'Produk Pilihan'}
          </p>
          <select value={sort} onChange={e => setSort(e.target.value)}
            style={{ padding: '5px 10px', borderRadius: 10, border: '1px solid var(--k-border)', background: 'var(--k-card)', color: 'var(--k-text)', fontSize: 12, cursor: 'pointer' }}>
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* ── Daftar toko (khusus kategori seperti Sembako) -- tampil dulu,
            baru produk di bawahnya setelah semua toko selesai di-list ── */}
        {showSellersFirst && (
          <div style={{ marginBottom: 20 }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-sub)', marginBottom: 10 }}>Toko</p>
            {sellersLoading ? (
              <div style={{ color: 'var(--k-muted)', fontSize: 13, padding: '8px 0' }}>Memuat toko...</div>
            ) : sellers.length === 0 ? (
              <div style={{ color: 'var(--k-muted)', fontSize: 13, padding: '8px 0' }}>Belum ada toko di kategori ini.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sellers.map(s => (
                  <button key={s.id} onClick={() => navigate(`/mart/sellers/${s.id}`)} style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
                    background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 12,
                    cursor: 'pointer', textAlign: 'left',
                  }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, overflow: 'hidden', flexShrink: 0, background: 'var(--k-input)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {s.logo_path
                        ? <img src={`${STORAGE}/${s.logo_path}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : <Store size={16} color="var(--k-muted)" strokeWidth={1.8} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--k-text)' }}>{s.name}</p>
                      <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>{s.products_count} produk</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
            <div style={{ height: 1, background: 'var(--k-border)', marginTop: 18 }} />
          </div>
        )}

        {/* ── Product grid ── */}
        {products.length === 0 && !loading ? (
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <ShoppingBag size={44} color="var(--k-muted)" strokeWidth={1.4} style={{ marginBottom: 12 }} />
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--k-text)' }}>Belum ada produk</p>
            <p style={{ fontSize: 12, marginTop: 4, color: 'var(--k-muted)' }}>Coba ubah filter atau kata kunci pencarian</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 12 }}>
            {products.map(p => (
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/mart/products/${p.id}`)} />
            ))}
          </div>
        )}

        {/* Infinite scroll trigger */}
        <div ref={loaderRef} style={{ height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
          {loading && (
            <div style={{ width: 22, height: 22, border: '2.5px solid var(--k-primary-accent)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          )}
          {!loading && meta && page > meta.last_page && products.length > 0 && (
            <p style={{ fontSize: 12, color: 'var(--k-muted)' }}>Semua produk telah ditampilkan</p>
          )}
        </div>
      </div>

      <BottomNav />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes sembakoGlow{0%,100%{box-shadow:0 0 0 0 rgba(224,163,90,0.4)}50%{box-shadow:0 0 0 7px rgba(224,163,90,0.12)}}`}</style>
    </div>
  )
}
