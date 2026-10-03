import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import api from '../../services/api'
import { SVC } from '../../utils/svcTheme'

// Label & warna display -- key yang tidak terdaftar di sini tetap tampil
// (fallback nama mentah + warna netral), karena service_key di backend
// sengaja string bebas supaya modul baru otomatis ikut tercatat.
const SERVICE_META = {
  zasashop:     { label: 'ZasaShop',     emoji: '🛒', fg: SVC.zasashop.fg,  rgb: SVC.zasashop.rgb },
  zasaride:     { label: 'ZasaRide',     emoji: '🛵', fg: SVC.zasaride.fg,  rgb: SVC.zasaride.rgb },
  zasafood:     { label: 'ZasaFood',     emoji: '🍜', fg: SVC.zasafood.fg,  rgb: SVC.zasafood.rgb },
  jastip:       { label: 'Jastip',       emoji: '🛍️', fg: SVC.jastip.fg,    rgb: SVC.jastip.rgb },
  zasahome:     { label: 'ZasaHome',     emoji: '🏠', fg: SVC.zasahome.fg,  rgb: SVC.zasahome.rgb },
  kirim_barang: { label: 'Kirim Barang', emoji: '🚚', fg: SVC.zasago.fg,    rgb: SVC.zasago.rgb },
  zasaserv:     { label: 'ZasaServis',   emoji: '🔧', fg: SVC.zasaserv.fg,  rgb: SVC.zasaserv.rgb },
}

function metaFor(key) {
  return SERVICE_META[key] ?? { label: key, emoji: '📦', fg: 'var(--k-text)', rgb: '100,100,100' }
}

export default function AdminServiceInterestPage() {
  const [rows,    setRows]    = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/admin/service-interest')
      .then(r => setRows(r.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const totalVotes = rows.reduce((s, r) => s + r.total, 0)

  return (
    <AdminLayout>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--k-text)' }}>Minat Layanan</h2>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--k-muted)' }}>
          Rekap minat pelanggan terhadap layanan yang masih nonaktif — diisi otomatis saat pelanggan
          mengetuk tile layanan nonaktif di Beranda lalu menjawab polling.
        </p>
      </div>

      <div style={{ maxWidth: 680 }}>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2, 3].map(i => (
              <div key={i} style={{ height: 92, borderRadius: 16, background: 'var(--k-card)', border: '1px solid var(--k-border)', animation: 'pulse 1.5s infinite' }} />
            ))}
            <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}`}</style>
          </div>
        ) : rows.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '70px 20px', background: 'var(--k-card)', borderRadius: 20, border: '1px solid var(--k-border)' }}>
            <p style={{ fontSize: 44, marginBottom: 12 }}>📊</p>
            <p style={{ fontSize: 15, fontWeight: 800, color: 'var(--k-text)', marginBottom: 4 }}>Belum ada data</p>
            <p style={{ fontSize: 13, color: 'var(--k-muted)' }}>Data akan muncul begitu ada pelanggan yang mengisi polling minat layanan nonaktif.</p>
          </div>
        ) : (
          <>
            <p style={{ fontSize: 12, color: 'var(--k-muted)', marginBottom: 14 }}>
              Total {totalVotes} respon dari {rows.length} layanan.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {rows.map(r => {
                const meta = metaFor(r.service_key)
                return (
                  <div key={r.service_key} style={{
                    background: 'var(--k-card)', border: `1px solid rgba(${meta.rgb},0.2)`,
                    borderRadius: 16, padding: '16px 18px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                      <div style={{
                        width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                        background: `rgba(${meta.rgb},0.1)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19,
                      }}>
                        {meta.emoji}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 800, fontSize: 15, color: 'var(--k-text)', margin: 0 }}>{meta.label}</p>
                        <p style={{ fontSize: 12, color: 'var(--k-muted)', margin: 0 }}>{r.total} respon</p>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <p style={{ fontWeight: 900, fontSize: 20, color: meta.fg, margin: 0 }}>{r.interested_percent}%</p>
                        <p style={{ fontSize: 10, color: 'var(--k-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>berminat</p>
                      </div>
                    </div>

                    {/* Bar minat vs tidak minat */}
                    <div style={{ height: 8, borderRadius: 4, background: 'var(--k-input)', overflow: 'hidden', display: 'flex' }}>
                      <div style={{ width: `${r.interested_percent}%`, background: meta.fg, transition: 'width 0.3s' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
                      <span style={{ fontSize: 11, color: meta.fg, fontWeight: 700 }}>👍 {r.interested_count} berminat</span>
                      <span style={{ fontSize: 11, color: 'var(--k-muted)', fontWeight: 700 }}>🤷 {r.not_interested_count} tidak</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  )
}
