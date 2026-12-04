import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '../../services/api'
import LocationSearch from '../../components/LocationSearch'
import { getCategoryConfig } from '../../utils/homeServiceConfig'
import { isNative, requestGeolocationPermission } from '../../utils/nativePlatform'
import { SVC, svcShadow } from '../../utils/svcTheme'
import useAppInfo from '../../hooks/useAppInfo'
import useTripayChannels from '../../hooks/useTripayChannels'
import TripayPaymentPanel from '../../components/shared/TripayPaymentPanel'

const UNIT_LABEL      = { kg: 'kg', item: 'item', jam: 'jam', sesi: 'sesi' }
const ADDR_STORAGE_KEY = 'zasahome_last_address'

// Backend tidak konsisten nama field pembayaran antar endpoint -- ambil apa pun yang ada.
function extractPayment(resData) {
  return resData?.data?.payment ?? resData?.payment
    ?? resData?.data?.payment_transaction ?? resData?.payment_transaction ?? null
}

function estimatedDate(estimatedHours) {
  if (!estimatedHours) return null
  const d = new Date(Date.now() + estimatedHours * 3600000)
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function loadSavedAddress() {
  try { return JSON.parse(localStorage.getItem(ADDR_STORAGE_KEY)) } catch { return null }
}

function saveAddress(address, lat, lng) {
  try { localStorage.setItem(ADDR_STORAGE_KEY, JSON.stringify({ address, lat, lng })) } catch {}
}

export default function HomeCheckoutPage() {
  const { state } = useLocation()
  const navigate  = useNavigate()
  const { provider, items } = state ?? {}

  const cfg = getCategoryConfig(provider?.category)

  const [pickupAddr,    setPickupAddr]    = useState('')
  const [pickupLat,     setPickupLat]     = useState('')
  const [pickupLng,     setPickupLng]     = useState('')
  const [pickupType,    setPickupType]    = useState('mandiri')
  const [scheduledAt,   setScheduledAt]   = useState('')
  const [notes,         setNotes]         = useState('')
  const [loading,       setLoading]       = useState(false)
  const [error,         setError]         = useState('')
  const [savedAddr,     setSavedAddr]     = useState(null)
  const [addrDismissed, setAddrDismissed] = useState(false)
  const [gpsLoading,    setGpsLoading]    = useState(false)
  const [payMethod,     setPayMethod]     = useState('cod')
  const [channel,       setChannel]       = useState('')
  const [tripayPayment, setTripayPayment] = useState(null)
  const [paidOrderId,   setPaidOrderId]   = useState(null)
  const { handling_fee: handlingFee } = useAppInfo()
  const { channels: tripayChannels } = useTripayChannels()

  useEffect(() => {
    const saved = loadSavedAddress()
    if (saved?.address) setSavedAddr(saved)
  }, [])

  if (!provider || !items) {
    navigate('/home')
    return null
  }

  const isOnSite      = cfg.flow === 'on_site'
  const servicesTotal = items.reduce((s, i) => s + i.service.price * i.quantity, 0)
  const pickupFee     = !isOnSite && pickupType === 'antar_jemput' ? (provider.pickup_fee ?? 0) : 0
  const totalPrice    = servicesTotal + pickupFee + Number(handlingFee || 0)

  const maxHours = items.reduce((m, i) => Math.max(m, i.service.estimated_hours ?? 0), 0)
  const estDone  = estimatedDate(maxHours)

  function applysavedAddress() {
    setPickupAddr(savedAddr.address)
    setPickupLat(savedAddr.lat ?? '')
    setPickupLng(savedAddr.lng ?? '')
    setAddrDismissed(true)
  }

  async function useCurrentLocation() {
    setGpsLoading(true)
    setError('')
    try {
      if (isNative) {
        const granted = await requestGeolocationPermission()
        if (!granted) { setError('Izin GPS ditolak.'); return }
        const { Geolocation } = await import('@capacitor/geolocation')
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 })
        const { latitude: lat, longitude: lng } = pos.coords
        await reverseGeocode(lat, lng)
      } else {
        if (!navigator.geolocation) { setError('GPS tidak didukung browser ini.'); return }
        navigator.geolocation.getCurrentPosition(
          async pos => { await reverseGeocode(pos.coords.latitude, pos.coords.longitude) },
          () => setError('Gagal mendapatkan lokasi. Pastikan GPS aktif.'),
          { enableHighAccuracy: true, timeout: 10000 }
        )
      }
    } catch { setError('Gagal mendapatkan lokasi GPS.') }
    finally { setGpsLoading(false) }
  }

  async function reverseGeocode(lat, lng) {
    setPickupLat(String(lat))
    setPickupLng(String(lng))
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=id`)
      const data = await res.json()
      const addr = data.display_name ?? `${lat.toFixed(6)}, ${lng.toFixed(6)}`
      setPickupAddr(addr)
      setAddrDismissed(true)
    } catch {
      setPickupAddr(`${lat.toFixed(6)}, ${lng.toFixed(6)}`)
    }
    setGpsLoading(false)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!pickupAddr) { setError('Alamat pickup wajib diisi.'); return }
    if (payMethod === 'tripay' && !channel) { setError('Pilih channel pembayaran.'); return }
    setError(''); setLoading(true)
    try {
      const res = await api.post('/home/orders', {
        provider_id:    provider.id,
        pickup_address: pickupAddr,
        pickup_lat:     pickupLat || undefined,
        pickup_lng:     pickupLng || undefined,
        pickup_type:    isOnSite ? undefined : pickupType,
        scheduled_at:   scheduledAt || undefined,
        notes:          notes || undefined,
        items: items.map(i => ({ service_id: i.service_id, quantity: i.quantity })),
        payment_method: payMethod,
        ...(payMethod === 'tripay' ? { channel } : {}),
      })
      saveAddress(pickupAddr, pickupLat, pickupLng)
      const orderId = res.data.data.id
      const payment = extractPayment(res.data)
      if (payment) {
        setPaidOrderId(orderId)
        setTripayPayment(payment)
      } else {
        navigate(`/home/orders/${orderId}`, { replace: true })
      }
    } catch (err) {
      const errs = err.response?.data?.errors
      setError(errs ? Object.values(errs).flat().join(' ') : (err.response?.data?.message || 'Gagal membuat pesanan.'))
    } finally { setLoading(false) }
  }

  const showAddrSuggestion = savedAddr && !addrDismissed && !pickupAddr

  if (tripayPayment) {
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 40 }}>
        <div style={{ padding: '52px 20px 20px', background: SVC.zasahome.bg, position: 'relative', overflow: 'hidden', boxShadow: svcShadow(SVC.zasahome.rgb, true) }}>
          <div style={{ position: 'relative' }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: SVC.zasahome.fg }}>Selesaikan Pembayaran</h1>
            <p style={{ color: SVC.zasahome.fg, opacity: 0.75, fontSize: 13 }}>{provider.name}</p>
          </div>
        </div>
        <div style={{ padding: '16px' }}>
          <TripayPaymentPanel payment={tripayPayment} accentColor={SVC.zasahome.fg} onPaid={() => navigate(`/home/orders/${paidOrderId}`, { replace: true })} />
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 40 }}>
      <div style={{ padding: '52px 20px 20px', background: SVC.zasahome.bg, position: 'relative', overflow: 'hidden', boxShadow: svcShadow(SVC.zasahome.rgb, true) }}>
        <div style={{ position: 'relative' }}>
          <button onClick={() => navigate(-1)} style={{ background: 'var(--k-surface)', border: 'none', color: SVC.zasahome.fg, borderRadius: 999, padding: '6px 14px', fontSize: 13, cursor: 'pointer', marginBottom: 12, boxShadow: `0 3px 8px rgba(${SVC.zasahome.rgb},0.22), inset 0 1.5px 0 rgba(255,255,255,0.9)` }}>
            ← Kembali
          </button>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: SVC.zasahome.fg }}>Konfirmasi Pesanan</h1>
          <p style={{ color: SVC.zasahome.fg, opacity: 0.75, fontSize: 13 }}>{provider.name}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && (
          <div style={{ padding: '12px 16px', borderRadius: 12, background: 'rgba(var(--k-danger-rgb),0.1)', border: '1px solid rgba(var(--k-danger-rgb),0.3)', color: 'var(--k-danger)', fontSize: 13 }}>{error}</div>
        )}

        {/* Pilihan antar jemput — hanya untuk item_based yang offers_pickup */}
        {!isOnSite && provider.offers_pickup && (
          <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 18, padding: 16 }}>
            <p style={{ fontWeight: 700, marginBottom: 12, fontSize: 14 }}>Metode Pengambilan</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <PickupOption
                active={pickupType === 'mandiri'}
                onClick={() => setPickupType('mandiri')}
                icon="🏃"
                title="Antar Sendiri"
                desc="Anda antar & ambil ke toko"
                badge={null}
              />
              <PickupOption
                active={pickupType === 'antar_jemput'}
                onClick={() => setPickupType('antar_jemput')}
                icon="🚚"
                title="Antar Jemput"
                desc="Provider jemput & antar ke Anda"
                badge={provider.pickup_fee > 0 ? `+Rp ${provider.pickup_fee.toLocaleString('id')}` : 'Gratis'}
              />
            </div>
          </div>
        )}

        {/* Waktu kunjungan — hanya untuk on_site */}
        {isOnSite && (
          <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 18, padding: 16 }}>
            <p style={{ fontWeight: 700, marginBottom: 10, fontSize: 14 }}>{cfg.scheduleLabel ?? 'Waktu Kunjungan'}</p>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={e => setScheduledAt(e.target.value)}
              min={new Date(Date.now() + 3600000).toISOString().slice(0,16)}
              style={{ width: '100%', padding: '11px 14px', borderRadius: 10, fontSize: 14, boxSizing: 'border-box',
                background: 'var(--k-input)', border: `1.5px solid ${scheduledAt ? SVC.zasahome.fg : 'var(--k-border)'}`,
                color: 'var(--k-text)', outline: 'none' }}
            />
            {!scheduledAt && (
              <p style={{ fontSize: 11, color: 'var(--k-muted)', marginTop: 6 }}>Opsional — kosongkan jika mau diskusi via chat</p>
            )}
          </div>
        )}

        {/* Alamat — label dari category config */}
        <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 18, padding: 16 }}>
          <p style={{ fontWeight: 700, marginBottom: 12, fontSize: 14 }}>
            {isOnSite ? cfg.addressLabel : (pickupType === 'antar_jemput' ? 'Alamat Penjemputan' : 'Alamat Anda (untuk catatan)')}
          </p>

          {/* Saran alamat sebelumnya */}
          {showAddrSuggestion && (
            <div style={{
              marginBottom: 12, padding: '10px 12px', borderRadius: 12,
              background: `rgba(${SVC.zasahome.rgb},0.08)`, border: `1.5px solid rgba(${SVC.zasahome.rgb},0.28)`,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>📍</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 11, color: SVC.zasahome.fg, fontWeight: 700, marginBottom: 2 }}>Gunakan alamat sebelumnya?</p>
                <p style={{ fontSize: 12, color: 'var(--k-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {savedAddr.address}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button type="button" onClick={applysavedAddress} style={{
                  padding: '5px 12px', borderRadius: 999, border: 'none', cursor: 'pointer',
                  background: SVC.zasahome.bg, color: SVC.zasahome.fg, fontSize: 12, fontWeight: 700,
                }}>Pakai</button>
                <button type="button" onClick={() => setAddrDismissed(true)} style={{
                  padding: '5px 8px', borderRadius: 999, border: 'none', cursor: 'pointer',
                  background: 'var(--k-input)', color: 'var(--k-muted)', fontSize: 12,
                }}>✕</button>
              </div>
            </div>
          )}

          {/* Tombol GPS */}
          <button type="button" onClick={useCurrentLocation} disabled={gpsLoading}
            style={{
              width: '100%', marginBottom: 10, padding: '10px', borderRadius: 999,
              border: `1.5px dashed rgba(${SVC.zasahome.rgb},0.4)`,
              background: gpsLoading ? 'var(--k-input)' : `rgba(${SVC.zasahome.rgb},0.08)`,
              color: gpsLoading ? 'var(--k-muted)' : SVC.zasahome.fg,
              fontWeight: 700, fontSize: 13, cursor: gpsLoading ? 'default' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
            {gpsLoading ? (
              <><span style={{ width: 14, height: 14, border: `2px solid ${SVC.zasahome.fg}`, borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} /> Mendeteksi lokasi...</>
            ) : (
              <><span style={{ fontSize: 16 }}>📍</span> Gunakan Lokasi Saya Sekarang</>
            )}
          </button>

          <LocationSearch
            value={pickupAddr}
            onChange={v => { setPickupAddr(v); setPickupLat(''); setPickupLng('') }}
            onSelect={({ lat, lng, display }) => { setPickupAddr(display); setPickupLat(lat); setPickupLng(lng) }}
            placeholder="Atau ketik alamat..."
            confirmed={!!pickupLat}
          />
          {pickupLat && (
            <p style={{ fontSize: 11, color: 'var(--k-accent)', marginTop: 6 }}>📍 Lokasi dikonfirmasi ({parseFloat(pickupLat).toFixed(5)}, {parseFloat(pickupLng).toFixed(5)})</p>
          )}
        </div>

        {/* Metode Pembayaran */}
        <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 18, padding: 16 }}>
          <p style={{ fontWeight: 700, marginBottom: 12, fontSize: 14 }}>Metode Pembayaran</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <PickupOption
              active={payMethod === 'cod'}
              onClick={() => setPayMethod('cod')}
              icon="💵"
              title="COD"
              desc="Bayar tunai di tempat"
              badge={null}
            />
            <PickupOption
              active={payMethod === 'tripay'}
              onClick={() => setPayMethod('tripay')}
              icon="💳"
              title="Bayar Online"
              desc="VA/QRIS/e-wallet/retail"
              badge={null}
            />
          </div>

          {payMethod === 'tripay' && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ fontSize: 12, color: 'var(--k-muted)', fontWeight: 600 }}>Pilih channel pembayaran</p>
              {tripayChannels.length === 0 && (
                <p style={{ fontSize: 12, color: 'var(--k-muted)' }}>Memuat channel pembayaran...</p>
              )}
              {tripayChannels.map(ch => (
                <label key={ch.code} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, cursor: 'pointer', border: `1.5px solid ${channel === ch.code ? SVC.zasahome.fg : 'var(--k-border)'}`, background: channel === ch.code ? `rgba(${SVC.zasahome.rgb},0.1)` : 'var(--k-input)' }}>
                  <input type="radio" name="home_channel" value={ch.code} checked={channel === ch.code} onChange={() => setChannel(ch.code)} style={{ accentColor: SVC.zasahome.fg }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--k-text)' }}>{ch.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Ringkasan */}
        <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 18, padding: 16 }}>
          <p style={{ fontWeight: 700, marginBottom: 12, fontSize: 14 }}>Ringkasan Pesanan</p>
          {items.map((item, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <div>
                <p style={{ fontSize: 13, color: 'var(--k-text)', fontWeight: 600 }}>{item.service.name}</p>
                <p style={{ fontSize: 12, color: 'var(--k-muted)' }}>
                  {item.quantity} {UNIT_LABEL[item.service.unit]} × Rp {item.service.price.toLocaleString('id')}
                </p>
                {item.service.estimated_hours && (
                  <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>⏱ ~{item.service.estimated_hours} jam</p>
                )}
              </div>
              <p style={{ fontWeight: 700, fontSize: 14, color: 'var(--k-text)' }}>Rp {(item.service.price * item.quantity).toLocaleString('id')}</p>
            </div>
          ))}

          {pickupFee > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, paddingTop: 4 }}>
              <p style={{ fontSize: 13, color: 'var(--k-muted)' }}>🚚 Biaya antar jemput</p>
              <p style={{ fontSize: 13, color: 'var(--k-text)' }}>Rp {pickupFee.toLocaleString('id')}</p>
            </div>
          )}

          {handlingFee > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, paddingTop: 4 }}>
              <p style={{ fontSize: 13, color: 'var(--k-muted)' }}>Biaya Penanganan</p>
              <p style={{ fontSize: 13, color: 'var(--k-text)' }}>Rp {Number(handlingFee).toLocaleString('id')}</p>
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--k-border)', paddingTop: 10, marginTop: 4, display: 'flex', justifyContent: 'space-between' }}>
            <p style={{ fontWeight: 700, fontSize: 15 }}>Total</p>
            <p style={{ fontWeight: 800, fontSize: 16, color: SVC.zasahome.fg }}>Rp {totalPrice.toLocaleString('id')}</p>
          </div>

          {estDone && (
            <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 10, background: `rgba(${SVC.zasahome.rgb},0.1)`, border: `1px solid rgba(${SVC.zasahome.rgb},0.28)` }}>
              <p style={{ fontSize: 12, color: SVC.zasahome.fg, fontWeight: 600 }}>📅 Estimasi selesai: {estDone}</p>
            </div>
          )}
        </div>

        {/* Catatan */}
        <div style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 18, padding: 16 }}>
          <p style={{ fontWeight: 700, marginBottom: 10, fontSize: 14 }}>Catatan (opsional)</p>
          <textarea
            value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Contoh: pakaian warna, instruksi khusus..."
            rows={3}
            style={{ width: '100%', padding: '10px 14px', borderRadius: 10, fontSize: 13, boxSizing: 'border-box',
              background: 'var(--k-input)', border: '1px solid var(--k-border)', color: 'var(--k-text)', resize: 'none', outline: 'none' }}
          />
        </div>

        <button type="submit" disabled={loading || (payMethod === 'tripay' && !channel)} style={{
          padding: '14px', borderRadius: 999, border: 'none', cursor: loading ? 'default' : 'pointer',
          background: loading ? 'var(--k-border)' : 'var(--k-primary)',
          color: '#fff', fontWeight: 700, fontSize: 15,
          boxShadow: loading ? 'none' : '0 4px 10px -2px rgba(30,40,55,0.4), inset 0 1px 0 rgba(255,255,255,0.15)',
        }}>
          {loading ? 'Memproses...' : (payMethod === 'tripay' && !channel) ? 'Pilih channel pembayaran' : `Pesan • Rp ${totalPrice.toLocaleString('id')}`}
        </button>
      </form>
    </div>
  )
}

function PickupOption({ active, onClick, icon, title, desc, badge }) {
  return (
    <button type="button" onClick={onClick} style={{
      flex: 1, padding: '12px 10px', borderRadius: 14, cursor: 'pointer', textAlign: 'center',
      border: active ? `2px solid ${SVC.zasahome.fg}` : '1.5px solid var(--k-border)',
      background: active ? `rgba(${SVC.zasahome.rgb},0.1)` : 'var(--k-input)',
    }}>
      <div style={{ fontSize: 22, marginBottom: 4 }}>{icon}</div>
      <p style={{ fontWeight: 700, fontSize: 13, color: active ? SVC.zasahome.fg : 'var(--k-text)', marginBottom: 2 }}>{title}</p>
      <p style={{ fontSize: 11, color: 'var(--k-muted)', lineHeight: 1.4 }}>{desc}</p>
      {badge && (
        <span style={{ display: 'inline-block', marginTop: 6, fontSize: 11, fontWeight: 700,
          padding: '2px 8px', borderRadius: 999,
          background: active ? `rgba(${SVC.zasahome.rgb},0.18)` : 'rgba(160,160,188,0.12)',
          color: active ? SVC.zasahome.fg : 'var(--k-muted)',
        }}>{badge}</span>
      )}
    </button>
  )
}
