import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { storageUrl } from '../../services/api'
import { SVC, svcShadow } from '../../utils/svcTheme'

const CATEGORIES = [
  { value: '',          label: 'Semua',        illustration: '/illustrations/zasaserv.svg',                        grad: 'linear-gradient(135deg,var(--k-accent),#10B981)' },
  { value: 'ac',        label: 'Servis AC',    illustration: '/illustrations/categories/serv_ac.svg',              grad: 'linear-gradient(135deg,var(--k-primary),#06B6D4)' },
  { value: 'elektronik',label: 'Elektronik',   illustration: '/illustrations/categories/serv_elektronik.svg',      grad: 'linear-gradient(135deg,var(--k-primary2),var(--k-primary))' },
  { value: 'listrik',   label: 'Listrik',      illustration: '/illustrations/categories/serv_listrik.svg',         grad: 'linear-gradient(135deg,var(--k-warn),var(--k-danger))' },
  { value: 'air',       label: 'Pipa & Air',   illustration: '/illustrations/categories/serv_air.svg',             grad: 'linear-gradient(135deg,#0EA5E9,var(--k-primary))' },
  { value: 'bangunan',  label: 'Bangunan',     illustration: '/illustrations/categories/serv_bangunan.svg',        grad: 'linear-gradient(135deg,#78716C,#44403C)' },
  { value: 'jahit',     label: 'Jahit/Permak', illustration: '/illustrations/categories/serv_jahit.svg',           grad: 'linear-gradient(135deg,#EC4899,#F43F5E)' },
  { value: 'cctv',      label: 'Pasang CCTV',  illustration: '/illustrations/categories/serv_cctv.svg',            grad: 'linear-gradient(135deg,#374151,#6B7280)' },
  { value: 'lainnya',   label: 'Lainnya',      illustration: '/illustrations/categories/serv_lainnya.svg',         grad: 'linear-gradient(135deg,var(--k-primary),#EC4899)' },
]

const SKILL_LV = {
  pemula:        { label: 'Pemula',        color: '#94A3B8' },
  terlatih:      { label: 'Terlatih',      color: '#22C55E' },
  berpengalaman: { label: 'Berpengalaman', color: 'var(--k-primary)' },
  profesional:   { label: 'Profesional',   color: 'var(--k-primary2)' },
  master:        { label: 'Master',        color: 'var(--k-warn)' },
}

function startingPrice(provider) {
  const services = provider.services ?? []
  if (!services.length) return null
  const min = Math.min(...services.map(s => s.price))
  return min
}

export default function ZasaServPage() {
  const [providers, setProviders] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [search,    setSearch]    = useState('')
  const [category,  setCategory]  = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (search)   params.set('search', search)
    if (category) params.set('category', category)
    api.get('/serv/providers?' + params)
      .then(r => setProviders(r.data.data ?? []))
      .catch(() => setProviders([]))
      .finally(() => setLoading(false))
  }, [search, category])

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 80 }}>
      <style>{`@keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}} @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}`}</style>

      {/* Hero */}
      <div style={{ background: SVC.zasaserv.bg, padding: '52px 20px 28px', position: 'relative', overflow: 'hidden', boxShadow: svcShadow(SVC.zasaserv.rgb, true) }}>
        <div style={{ position: 'relative' }}>
          <button onClick={() => navigate(-1)} style={{ background: 'var(--k-surface)', border: 'none', color: SVC.zasaserv.fg, fontSize: 13, cursor: 'pointer', marginBottom: 20, padding: '6px 14px', borderRadius: 20, boxShadow: `0 3px 8px rgba(${SVC.zasaserv.rgb},0.22), inset 0 1.5px 0 rgba(255,255,255,0.9)` }}>
            ← Kembali
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <img src="/illustrations/zasaserv.svg" alt="" style={{ width: 36, height: 36 }} />
            <span style={{ fontSize: 28, fontWeight: 800, color: SVC.zasaserv.fg }}>ZasaServis</span>
          </div>
          <div style={{ color: SVC.zasaserv.fg, opacity: 0.7, fontSize: 13 }}>Teknisi & servis panggil ke lokasi Anda</div>

          {/* Search */}
          <div style={{ marginTop: 18, position: 'relative' }}>
            <input
              placeholder="Cari teknisi atau servis..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ width: '100%', padding: '12px 16px', borderRadius: 14, border: 'none', fontSize: 14, background: 'var(--k-surface)', color: 'var(--k-text)', boxSizing: 'border-box' }}
            />
          </div>
        </div>
      </div>

      {/* Category chips */}
      <div style={{ display: 'flex', gap: 16, padding: '14px 16px 4px', overflowX: 'auto', scrollbarWidth: 'none' }}>
        {CATEGORIES.map(c => {
          const active = category === c.value
          return (
            <button key={c.value} onClick={() => setCategory(c.value)} style={{
              flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
              background: 'none', border: 'none', padding: '4px 2px', cursor: 'pointer', width: 56,
            }}>
              <img src={c.illustration} alt="" style={{ width: 36, height: 36, opacity: active ? 1 : 0.7, transition: 'opacity 0.2s' }} />
              <span style={{ fontSize: 10, fontWeight: active ? 800 : 600, color: active ? 'var(--k-accent)' : 'var(--k-sub)', textAlign: 'center', lineHeight: 1.2 }}>{c.label}</span>
            </button>
          )
        })}
      </div>

      {/* Provider list */}
      <div style={{ padding: '16px 16px 0' }}>
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ height: 120, borderRadius: 16, marginBottom: 12, background: 'linear-gradient(90deg,var(--k-card) 25%,var(--k-input) 50%,var(--k-card) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
          ))
        ) : providers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--k-muted)', fontSize: 14 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🔧</div>
            Belum ada provider ditemukan
          </div>
        ) : providers.map((p, i) => {
          const skill  = SKILL_LV[p.skill_level] ?? SKILL_LV.terlatih
          const minPrice = startingPrice(p)
          const cat    = CATEGORIES.find(c => c.value === p.category) ?? CATEGORIES[CATEGORIES.length - 1]
          return (
            <div
              key={p.id}
              onClick={() => navigate(`/serv/providers/${p.id}`)}
              style={{ background: 'var(--k-card)', borderRadius: 16, padding: 16, marginBottom: 12, display: 'flex', gap: 14, cursor: 'pointer', animation: `fadeUp 0.3s ${i * 0.05}s both`, boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
            >
              {/* Logo */}
              <div style={{ width: 64, height: 64, borderRadius: 14, flexShrink: 0, overflow: 'hidden', background: cat.grad, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {p.logo_path
                  ? <img src={storageUrl(p.logo_path)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <img src={cat.illustration} alt="" style={{ width: 34, height: 34 }} />}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                <div style={{ fontSize: 11, color: 'var(--k-muted)', marginBottom: 6 }}>{p.address ?? 'Lokasi belum diisi'}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 10, background: 'rgba(var(--k-accent-rgb),0.12)', color: 'var(--k-accent)', fontWeight: 600 }}>{cat.label}</span>
                  <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 10, background: 'rgba(100,100,100,0.1)', color: skill.color, fontWeight: 600 }}>{skill.label}</span>
                  {p.experience_years > 0 && (
                    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 10, background: 'var(--k-input)', color: 'var(--k-muted)', fontWeight: 500 }}>{p.experience_years}th pengalaman</span>
                  )}
                </div>
              </div>

              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 3, justifyContent: 'flex-end', marginBottom: 4 }}>
                  <span style={{ color: 'var(--k-warn)', fontSize: 12 }}>★</span>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{p.average_rating > 0 ? p.average_rating.toFixed(1) : '–'}</span>
                </div>
                {minPrice != null && (
                  <div style={{ fontSize: 11, color: 'var(--k-muted)' }}>
                    Mulai<br/>
                    <span style={{ fontWeight: 700, color: 'var(--k-accent)', fontSize: 13 }}>
                      Rp {minPrice.toLocaleString('id')}
                    </span>
                  </div>
                )}
                <div style={{ fontSize: 10, marginTop: 4, color: p.is_open ? 'var(--k-accent)' : 'var(--k-muted)', fontWeight: 600 }}>
                  {p.is_open ? '● Buka' : '○ Tutup'}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
