import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import api from '../../services/api'
import LocationSearch from '../../components/LocationSearch'
import { SVC, svcShadow } from '../../utils/svcTheme'
import useAppInfo from '../../hooks/useAppInfo'
import useTripayChannels from '../../hooks/useTripayChannels'
import TripayPaymentPanel from '../../components/shared/TripayPaymentPanel'

// Backend tidak konsisten nama field pembayaran antar endpoint -- ambil apa pun yang ada.
function extractPayment(resData) {
  return resData?.data?.payment ?? resData?.payment
    ?? resData?.data?.payment_transaction ?? resData?.payment_transaction ?? null
}

// Kartu pilihan metode bayar — gaya konsisten dengan PickupOption di HomeCheckoutPage.
function PayOption({ active, onClick, icon, title, desc }) {
  return (
    <button type="button" onClick={onClick} style={{
      flex: 1, padding: '12px 10px', borderRadius: 14, cursor: 'pointer', textAlign: 'center',
      border: active ? `2px solid ${SVC.zasaserv.fg}` : '1.5px solid var(--k-border)',
      background: active ? `rgba(${SVC.zasaserv.rgb},0.1)` : 'var(--k-input)',
    }}>
      <div style={{ fontSize: 22, marginBottom: 4 }}>{icon}</div>
      <p style={{ fontWeight: 700, fontSize: 13, color: active ? SVC.zasaserv.fg : 'var(--k-text)', marginBottom: 2 }}>{title}</p>
      <p style={{ fontSize: 11, color: 'var(--k-muted)', lineHeight: 1.4 }}>{desc}</p>
    </button>
  )
}

export default function ServCheckoutPage() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const { provider, items, totalPrice } = location.state ?? {}
  const { handling_fee: handlingFee } = useAppInfo()
  const { channels: tripayChannels } = useTripayChannels()

  const [address,     setAddress]     = useState('')
  const [lat,         setLat]         = useState(null)
  const [lng,         setLng]         = useState(null)
  const [locationQuery, setLocationQuery] = useState('')
  const [notes,       setNotes]       = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [payMethod,   setPayMethod]   = useState('cod')
  const [channel,     setChannel]     = useState('')
  const [tripayPayment, setTripayPayment] = useState(null)
  const [paidOrderId, setPaidOrderId] = useState(null)
  const [loading,     setLoading]     = useState(false)
  const [error,       setError]       = useState('')

  if (!provider || !items) {
    navigate('/serv', { replace: true })
    return null
  }

  const grandTotal = totalPrice + Number(handlingFee || 0)

  async function submit() {
    if (!address.trim()) { setError('Alamat harus diisi.'); return }
    if (payMethod === 'tripay' && !channel) { setError('Pilih channel pembayaran.'); return }
    setError('')
    setLoading(true)
    try {
      const payload = {
        provider_id:  provider.id,
        address:      address.trim(),
        lat:          lat ? parseFloat(lat) : undefined,
        lng:          lng ? parseFloat(lng) : undefined,
        notes:        notes || undefined,
        scheduled_at: scheduledAt || undefined,
        items,
        payment_method: payMethod,
        ...(payMethod === 'tripay' ? { channel } : {}),
      }
      const res = await api.post('/serv/orders', payload)
      const orderId = res.data.data.id
      const payment = extractPayment(res.data)
      if (payment) {
        setPaidOrderId(orderId)
        setTripayPayment(payment)
      } else {
        navigate(`/serv/orders/${orderId}`, { replace: true })
      }
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal membuat pesanan.')
    } finally {
      setLoading(false)
    }
  }

  if (tripayPayment) {
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 40 }}>
        <div style={{ background: SVC.zasaserv.bg, padding: '52px 16px 20px', position: 'relative', overflow: 'hidden', boxShadow: svcShadow(SVC.zasaserv.rgb, true) }}>
          <div style={{ position: 'relative' }}>
            <div style={{ fontWeight: 800, fontSize: 20, color: SVC.zasaserv.fg }}>Selesaikan Pembayaran</div>
            <div style={{ color: SVC.zasaserv.fg, opacity: 0.7, fontSize: 13, marginTop: 2 }}>{provider.name}</div>
          </div>
        </div>
        <div style={{ padding: 16 }}>
          <TripayPaymentPanel payment={tripayPayment} accentColor={SVC.zasaserv.fg} onPaid={() => navigate(`/serv/orders/${paidOrderId}`, { replace: true })} />
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 100 }}>
      {/* Header */}
      <div style={{ background: SVC.zasaserv.bg, padding: '52px 16px 20px', position: 'relative', overflow: 'hidden', boxShadow: svcShadow(SVC.zasaserv.rgb, true) }}>
        <div style={{ position: 'relative' }}>
          <button onClick={() => navigate(-1)} style={{ background: 'var(--k-surface)', border: 'none', color: SVC.zasaserv.fg, borderRadius: 999, padding: '6px 14px', fontSize: 13, cursor: 'pointer', marginBottom: 12, boxShadow: `0 3px 8px rgba(${SVC.zasaserv.rgb},0.22), inset 0 1.5px 0 rgba(255,255,255,0.9)` }}>
            ← Kembali
          </button>
          <div style={{ fontWeight: 800, fontSize: 20, color: SVC.zasaserv.fg }}>Konfirmasi Pesanan</div>
          <div style={{ color: SVC.zasaserv.fg, opacity: 0.7, fontSize: 13, marginTop: 2 }}>{provider.name}</div>
        </div>
      </div>

      <div style={{ padding: 16 }}>
        {/* Order summary */}
        <div style={{ background: 'var(--k-card)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Ringkasan Layanan</div>
          {items.map(item => {
            const svc = provider.services?.find(s => s.id === item.service_id)
            return (
              <div key={item.service_id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13 }}>{svc?.name ?? 'Layanan'} ×{item.quantity}</span>
                <span style={{ fontWeight: 600, fontSize: 13 }}>Rp {((svc?.price ?? 0) * item.quantity).toLocaleString('id')}</span>
              </div>
            )
          })}
          {handlingFee > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
              <span style={{ fontSize: 13, color: 'var(--k-sub)' }}>Biaya Penanganan</span>
              <span style={{ fontWeight: 600, fontSize: 13 }}>Rp {Number(handlingFee).toLocaleString('id')}</span>
            </div>
          )}
          <div style={{ borderTop: '1px solid var(--k-border)', marginTop: 10, paddingTop: 10, display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700 }}>Total</span>
            <span style={{ fontWeight: 800, color: 'var(--k-accent)', fontSize: 16 }}>Rp {grandTotal.toLocaleString('id')}</span>
          </div>
        </div>

        {/* Address form */}
        <div style={{ background: 'var(--k-card)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 12 }}>Alamat Lokasi</div>

          <LocationSearch
            value={locationQuery}
            onChange={val => { setLocationQuery(val); if (!val) { setAddress(''); setLat(null); setLng(null) } }}
            onSelect={({ lat: selLat, lng: selLng, display }) => {
              setLat(selLat); setLng(selLng); setAddress(display); setLocationQuery(display)
            }}
            placeholder="Cari alamat lokasi servis..."
            confirmed={!!lat && !!lng}
          />

          <button
            type="button"
            onClick={() => {
              if (!navigator.geolocation) return alert('Browser tidak mendukung GPS.')
              navigator.geolocation.getCurrentPosition(
                pos => {
                  const { latitude, longitude } = pos.coords
                  setLat(latitude); setLng(longitude)
                  setAddress(`Koordinat: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`)
                  setLocationQuery('Lokasi saya saat ini')
                  if (window.google?.maps) {
                    const geocoder = new window.google.maps.Geocoder()
                    geocoder.geocode({ location: { lat: latitude, lng: longitude }, language: 'id' }, (results, status) => {
                      if (status === 'OK' && results?.[0]) {
                        const addr = results[0].formatted_address
                        setAddress(addr); setLocationQuery(addr)
                      }
                    })
                  }
                },
                () => alert('Gagal mendapatkan lokasi. Pastikan GPS aktif.'),
                { enableHighAccuracy: true, timeout: 10000 }
              )
            }}
            style={{ marginTop: 10, background: 'rgba(var(--k-accent-rgb),0.08)', border: '1px solid rgba(var(--k-accent-rgb),0.3)', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontSize: 12, color: 'var(--k-accent)', fontWeight: 700 }}
          >
            📍 Gunakan lokasi saya sekarang
          </button>

          {lat && lng && (
            <p style={{ fontSize: 11, color: 'var(--k-muted)', marginTop: 8 }}>
              ✓ Koordinat: {Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}
            </p>
          )}
        </div>

        {/* Schedule & notes */}
        <div style={{ background: 'var(--k-card)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 12 }}>Detail Tambahan</div>

          <label style={{ fontSize: 12, color: 'var(--k-muted)', fontWeight: 600 }}>Jadwal (opsional)</label>
          <input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)}
            min={new Date(Date.now() + 30 * 60000).toISOString().slice(0, 16)}
            style={{ width: '100%', marginTop: 6, padding: '8px 12px', borderRadius: 10, border: '1.5px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-text)', fontSize: 13, boxSizing: 'border-box' }} />

          <label style={{ fontSize: 12, color: 'var(--k-muted)', fontWeight: 600, marginTop: 12, display: 'block' }}>Catatan untuk teknisi</label>
          <textarea
            value={notes} onChange={e => setNotes(e.target.value)} rows={2}
            placeholder="Tambahkan catatan jika perlu..."
            style={{ width: '100%', marginTop: 6, padding: '8px 12px', borderRadius: 10, border: '1.5px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-text)', fontSize: 13, boxSizing: 'border-box', resize: 'none' }}
          />
        </div>

        {/* Payment method */}
        <div style={{ background: 'var(--k-card)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 12 }}>Metode Pembayaran</div>
          <div style={{ display: 'flex', gap: 10 }}>
            <PayOption active={payMethod === 'cod'} onClick={() => setPayMethod('cod')} icon="💵" title="COD" desc="Bayar tunai di tempat" />
            <PayOption active={payMethod === 'tripay'} onClick={() => setPayMethod('tripay')} icon="💳" title="Bayar Online" desc="VA/QRIS/e-wallet/retail" />
          </div>

          {payMethod === 'tripay' && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ fontSize: 12, color: 'var(--k-muted)', fontWeight: 600 }}>Pilih channel pembayaran</p>
              {tripayChannels.length === 0 && (
                <p style={{ fontSize: 12, color: 'var(--k-muted)' }}>Memuat channel pembayaran...</p>
              )}
              {tripayChannels.map(ch => (
                <label key={ch.code} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, cursor: 'pointer', border: `1.5px solid ${channel === ch.code ? SVC.zasaserv.fg : 'var(--k-border)'}`, background: channel === ch.code ? `rgba(${SVC.zasaserv.rgb},0.1)` : 'var(--k-input)' }}>
                  <input type="radio" name="serv_channel" value={ch.code} checked={channel === ch.code} onChange={() => setChannel(ch.code)} style={{ accentColor: SVC.zasaserv.fg }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--k-text)' }}>{ch.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {error && <div style={{ background: 'rgba(var(--k-danger-rgb),0.1)', border: '1px solid rgba(var(--k-danger-rgb),0.3)', borderRadius: 12, padding: '10px 14px', color: 'var(--k-danger)', fontSize: 13, marginBottom: 14 }}>{error}</div>}
      </div>

      {/* Bottom bar */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, padding: '12px 16px', background: 'var(--k-card)', borderTop: '1px solid var(--k-border)' }}>
        <button onClick={submit} disabled={loading || (payMethod === 'tripay' && !channel)} style={{ width: '100%', padding: '14px', background: loading ? 'var(--k-muted)' : 'var(--k-accent)', color: '#fff', border: 'none', borderRadius: 14, fontWeight: 700, fontSize: 15, cursor: loading ? 'not-allowed' : 'pointer' }}>
          {loading ? 'Memproses...' : (payMethod === 'tripay' && !channel) ? 'Pilih channel pembayaran' : `Pesan — Rp ${grandTotal.toLocaleString('id')}`}
        </button>
      </div>
    </div>
  )
}
