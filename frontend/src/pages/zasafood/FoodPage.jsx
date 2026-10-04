import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Search, X, ChevronRight } from 'lucide-react'
import BottomNav from '../../components/BottomNav'
import api, { storageUrl } from '../../services/api'
import { SVC } from '../../utils/svcTheme'

function fmtRating(r) { return r > 0 ? r.toFixed(1) : '—' }

const CAT_TABS = [
  { key: '',             label: 'Semua'          },
  { key: 'makanan_berat',label: 'Makanan'        },
  { key: 'minuman',      label: 'Minuman'        },
  { key: 'snack',        label: 'Snack'          },
]

export default function FoodPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const autoJoinSession = location.state?.autoJoinSession ?? null
  const [merchants,       setMerchants]       = useState([])
  const [loading,         setLoading]         = useState(true)
  const [category,        setCategory]        = useState('')
  const [search,          setSearch]          = useState('')
  const [activeSessions,  setActiveSessions]  = useState([])
  const [userLat,         setUserLat]         = useState(null)
  const [userLng,         setUserLng]         = useState(null)

  // Kumpulkan merchant ID yang ada dalam sesi aktif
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

  // Fetch merchants
  useEffect(() => {
    setLoading(true)
    const controller = new AbortController()
    const params = {}
    if (category) params.category = category
    if (search)   params.search   = search
    if (userLat)  params.lat = userLat
    if (userLng)  params.lng = userLng

    api.get('/food/merchants', { params, signal: controller.signal })
      .then(r => setMerchants(r.data.data))
      .catch(err => { if (err.name !== 'CanceledError' && err.name !== 'AbortError') {} })
      .finally(() => setLoading(false))

    return () => controller.abort()
  }, [category, search, userLat, userLng])

  // Fetch sesi hemat ongkir aktif
  useEffect(() => {
    const params = {}
    if (userLat) params.lat = userLat
    if (userLng) params.lng = userLng
    api.get('/food/jastip/sessions/available', { params })
      .then(r => setActiveSessions(r.data.data || []))
      .catch(() => {})
  }, [userLat, userLng])

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 100 }}>
      {/* Header */}
      <div style={{ background: 'var(--k-surface)', borderBottom: '1px solid var(--k-border)', position: 'sticky', top: 0, zIndex: 10 }}>
        {/* Hero */}
        <div style={{ background: SVC.zasafood.bg, padding: '20px 20px 16px', position: 'relative', overflow: 'hidden', borderRadius: '0 0 24px 24px' }}>
          <div style={{ position: 'absolute', right: -20, top: -30, width: 130, height: 130, borderRadius: '50%', background: SVC.zasafood.decor }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, position: 'relative' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 18, color: SVC.zasafood.fg }}>ZasaFood</div>
              <div style={{ fontSize: 12, color: SVC.zasafood.sub }}>Pesan dari warung lokal favoritmu</div>
            </div>
            <img src="/illustrations/zasafood.svg" alt="" style={{ width: 56, height: 56, flexShrink: 0 }} />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', height: 48, borderRadius: 14, background: 'var(--k-surface)', position: 'relative' }}>
            <Search size={18} strokeWidth={2} color="var(--k-sub)" />
            <input
              type="text" placeholder="Cari nama warung..." value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', color: 'var(--k-text)', fontSize: 14, fontFamily: 'inherit' }}
            />
          </label>
        </div>

        {/* Category tabs */}
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '10px 16px 12px' }}>
          {CAT_TABS.map(t => (
            <button key={t.key} onClick={() => setCategory(t.key)} style={{
              padding: '7px 18px', borderRadius: 20, border: 'none', cursor: 'pointer',
              fontWeight: category === t.key ? 700 : 500, fontSize: 13, whiteSpace: 'nowrap',
              background: category === t.key ? 'var(--k-primary)' : 'var(--k-input)',
              color: category === t.key ? '#fff' : 'var(--k-sub)',
              transition: 'all 0.18s',
            }}>{t.label}</button>
          ))}
        </div>
      </div>

      <div style={{ padding: '16px 16px 0' }}>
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
                  Ongkir akan digabung — tekan warung untuk memesan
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

        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--k-sub)' }}>Memuat merchant...</div>
        ) : merchants.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--k-sub)' }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🍽️</div>
            <div>Tidak ada merchant ditemukan.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {merchants.map(m => (
              <div key={m.id} onClick={() => navigate(`/food/merchants/${m.id}`, { state: autoJoinSession ? { autoJoinSession } : undefined })} style={{
                borderRadius: 18, overflow: 'hidden',
                background: 'var(--k-card)',
                border: merchantsInSession.has(m.id)
                  ? `2px solid ${SVC.jastip.fg}`
                  : '1px solid var(--k-border)',
                cursor: 'pointer',
              }}>
                {/* Banner */}
                <div style={{
                  height: 120, background: 'var(--k-input)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  overflow: 'hidden', position: 'relative',
                }}>
                  {m.banner_path
                    ? <img src={storageUrl(m.banner_path, m.updated_at)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <span style={{ fontSize: 48 }}>🍜</span>
                  }
                  <span style={{
                    position: 'absolute', top: 10, right: 10,
                    padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
                    background: m.is_open ? 'var(--k-accent)' : 'rgba(0,0,0,0.5)',
                    color: '#fff',
                  }}>{m.is_open ? 'Buka' : 'Tutup'}</span>

                  {/* Badge hemat ongkir */}
                  {merchantsInSession.has(m.id) && (
                    <span style={{
                      position: 'absolute', top: 10, left: 10,
                      padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
                      background: SVC.jastip.fg, color: '#fff',
                    }}>Ada di sesi</span>
                  )}
                </div>

                <div style={{ padding: '14px', display: 'flex', gap: 12 }}>
                  {/* Logo */}
                  <div style={{
                    width: 48, height: 48, borderRadius: 10, flexShrink: 0, overflow: 'hidden',
                    background: 'var(--k-input)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 24, marginTop: -28, border: '3px solid var(--k-card)',
                    position: 'relative', zIndex: 1,
                  }}>
                    {m.logo_path
                      ? <img src={storageUrl(m.logo_path, m.updated_at)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : '🏪'
                    }
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{m.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, color: 'var(--k-sub)' }}>
                        ⭐ {fmtRating(m.average_rating)}
                        {m.total_ratings > 0 && ` (${m.total_ratings})`}
                      </span>
                      {m.distance_km !== undefined && (
                        <span style={{ fontSize: 12, color: 'var(--k-sub)' }}>📍 {m.distance_km} km</span>
                      )}
                      <span style={{ fontSize: 12, color: 'var(--k-sub)' }}>🍽️ {m.menu_items_count} menu</span>
                    </div>
                    {merchantsInSession.has(m.id) && (
                      <div style={{ marginTop: 4, fontSize: 11, fontWeight: 700, color: SVC.jastip.fg }}>
                        ✓ Hemat ongkir tersedia — gabung sesi mitra
                      </div>
                    )}
                    {m.description && !merchantsInSession.has(m.id) && (
                      <div style={{
                        fontSize: 12, color: 'var(--k-sub)', marginTop: 4,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>{m.description}</div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  )
}
