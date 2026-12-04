import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import useAppInfo from '../../hooks/useAppInfo'
import useTripayChannels from '../../hooks/useTripayChannels'
import api from '../../services/api'
import AddressPicker from '../../components/AddressPicker'
import VoucherInput from '../../components/VoucherInput'
import TripayPaymentPanel from '../../components/shared/TripayPaymentPanel'
import { SVC } from '../../utils/svcTheme'
import PageHeader from '../../components/shared/PageHeader'

const fmtRp = (v) => 'Rp ' + Number(v || 0).toLocaleString('id-ID')
const STORAGE = import.meta.env.VITE_STORAGE_URL || ((import.meta.env.VITE_API_URL || '') + '/storage')

const haversine = (lat1, lng1, lat2, lng2) => {
  const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

const PAYMENT_METHODS = [
  { key: 'cod',    icon: '💵', label: 'Bayar di Tempat', desc: 'Bayar saat barang tiba (COD)' },
  { key: 'tripay', icon: '💳', label: 'Bayar Online', desc: 'VA/QRIS/e-wallet/retail via Tripay' },
]

// Backend tidak konsisten nama field pembayaran antar endpoint -- ambil apa pun yang ada.
function extractPayment(resData) {
  return resData?.data?.payment ?? resData?.payment
    ?? resData?.data?.payment_transaction ?? resData?.payment_transaction ?? null
}

export default function MartCheckoutPage() {
  const navigate     = useNavigate()
  const location     = useLocation()
  const { handling_fee: handlingFee } = useAppInfo()
  const { channels: tripayChannels } = useTripayChannels()
  const seller_id    = location.state?.seller_id
  const cartItemIds  = location.state?.cart_item_ids ?? null

  const [items,        setItems]        = useState([])
  const [seller,       setSeller]       = useState(null)
  const [deliveryInfo, setDeliveryInfo] = useState(null) // { address, lat, lng, recipient_name, recipient_phone, notes }
  const [notes,        setNotes]        = useState('')
  const [placing,      setPlacing]      = useState(false)
  const [err,          setErr]          = useState('')
  const [payMethod,    setPayMethod]    = useState('cod')
  const [channel,      setChannel]      = useState('')
  const [tripayPayment, setTripayPayment] = useState(null)
  const [paidOrderId,  setPaidOrderId]  = useState(null)
  const [promo,        setPromo]        = useState({ promoCode: null, discountAmount: 0 })

  useEffect(() => {
    if (!seller_id) { navigate('/mart/cart'); return }
    api.get('/mart/cart').then(r => {
      let filtered = r.data.filter(i => i.seller_id === seller_id)
      if (cartItemIds?.length) filtered = filtered.filter(i => cartItemIds.includes(i.id))
      setItems(filtered)
      if (filtered.length > 0) setSeller(filtered[0].seller)
    })
  }, [seller_id]) // eslint-disable-line

  const subtotal = items.reduce((s, i) => s + (i.product?.price || 0) * i.quantity, 0)
  const sellerLat = parseFloat(seller?.lat)
  const sellerLng = parseFloat(seller?.lng)
  const hasSellerCoords = seller && !isNaN(sellerLat) && !isNaN(sellerLng) && sellerLat !== 0
  const shippingFee = hasSellerCoords && deliveryInfo?.lat && deliveryInfo?.lng
    ? Math.max(3000, Math.round(haversine(deliveryInfo.lat, deliveryInfo.lng, sellerLat, sellerLng) * 3000 / 1000) * 1000)
    : 5000
  const total = Math.max(0, subtotal + shippingFee - promo.discountAmount) + Number(handlingFee || 0)

  const place = async () => {
    if (!deliveryInfo?.address?.trim()) { setErr('Pilih alamat pengiriman terlebih dahulu.'); return }
    if (payMethod === 'tripay' && !channel) { setErr('Pilih channel pembayaran.'); return }
    setPlacing(true); setErr('')
    try {
      const r = await api.post('/mart/checkout', {
        seller_id,
        delivery_address: deliveryInfo.address,
        delivery_lat: deliveryInfo.lat,
        delivery_lng: deliveryInfo.lng,
        delivery_name: deliveryInfo.recipient_name || undefined,
        delivery_phone: deliveryInfo.recipient_phone || undefined,
        notes: notes || deliveryInfo.notes || undefined,
        shipping_fee: shippingFee,
        payment_method: payMethod,
        ...(payMethod === 'tripay' ? { channel } : {}),
        cart_item_ids: cartItemIds ?? undefined,
        ...(promo.promoCode ? { promo_code: promo.promoCode } : {}),
      })
      window.dispatchEvent(new CustomEvent('mart-cart-updated'))
      const payment = extractPayment(r.data)
      if (payment) {
        setPaidOrderId(r.data.id)
        setTripayPayment(payment)
      } else {
        navigate(`/mart/orders/${r.data.id}`, { replace: true })
      }
    } catch (e) { setErr(e.response?.data?.message || 'Gagal membuat pesanan.') }
    finally { setPlacing(false) }
  }

  const card = { background: 'var(--k-card)', borderRadius: 20, border: '1px solid var(--k-border)', marginBottom: 14, overflow: 'hidden' }

  if (tripayPayment) {
    return (
      <div style={{ background: 'var(--k-bg)', minHeight: '100dvh', paddingBottom: 40 }}>
        <PageHeader title="Pembayaran" />
        <div style={{ padding: '16px' }}>
          <TripayPaymentPanel payment={tripayPayment} accentColor={SVC.zasashop.fg} onPaid={() => navigate(`/mart/orders/${paidOrderId}`, { replace: true })} />
        </div>
      </div>
    )
  }

  return (
    <div style={{ background: 'var(--k-bg)', minHeight: '100dvh', paddingBottom: 110 }}>
      <PageHeader title="Checkout" />

      <div style={{ padding: '16px' }}>

        {/* Seller info */}
        {seller && (
          <div style={{ ...card, padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'center' }}>
            {seller.logo_path
              ? <img src={`${STORAGE}/${seller.logo_path}`} alt="" style={{ width: 40, height: 40, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
              : <span style={{ fontSize: 24, flexShrink: 0 }}>🏪</span>
            }
            <div>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--k-text)' }}>{seller.name}</p>
              <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>{seller.address || 'Toko lokal ZasaShop'}</p>
            </div>
          </div>
        )}

        {/* Items */}
        <div style={card}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-muted)', padding: '12px 14px 0', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            Produk ({items.length})
          </p>
          {items.map((item, i) => (
            <div key={item.id} style={{ padding: '10px 14px', display: 'flex', gap: 10, borderTop: i === 0 ? 'none' : '1px solid var(--k-border)' }}>
              <div style={{ width: 50, height: 50, borderRadius: 8, overflow: 'hidden', background: 'var(--k-input)', flexShrink: 0 }}>
                {item.product?.images?.[0]
                  ? <img src={`${STORAGE}/${item.product.images[0]}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🛍️</div>
                }
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--k-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.product?.name}</p>
                <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>{item.quantity}× · {fmtRp(item.product?.price)}</p>
                {item.notes && <p style={{ fontSize: 11, color: SVC.zasashop.fg, fontStyle: 'italic' }}>📝 {item.notes}</p>}
              </div>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--k-text)', alignSelf: 'center', flexShrink: 0 }}>{fmtRp((item.product?.price || 0) * item.quantity)}</p>
            </div>
          ))}
        </div>

        {/* Delivery address */}
        <div style={{ ...card, padding: '14px' }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>📍 Alamat Pengiriman</p>
          <AddressPicker value={deliveryInfo} onChange={setDeliveryInfo} />
        </div>

        {/* Payment method */}
        <div style={{ ...card, padding: '14px' }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>💳 Metode Pembayaran</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {PAYMENT_METHODS.map(m => (
              <div key={m.key} onClick={() => setPayMethod(m.key)} style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 12, cursor: 'pointer',
                border: `2px solid ${payMethod === m.key ? SVC.zasashop.fg : 'var(--k-border)'}`,
                background: payMethod === m.key ? `rgba(${SVC.zasashop.rgb},0.07)` : 'var(--k-bg)',
              }}>
                <span style={{ fontSize: 22, flexShrink: 0 }}>{m.icon}</span>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--k-text)' }}>{m.label}</p>
                  <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>{m.desc}</p>
                </div>
                <div style={{
                  width: 20, height: 20, borderRadius: '50%', border: `2px solid ${payMethod === m.key ? SVC.zasashop.fg : 'var(--k-border)'}`,
                  background: payMethod === m.key ? SVC.zasashop.fg : 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  {payMethod === m.key && <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />}
                </div>
              </div>
            ))}
          </div>
          {payMethod === 'tripay' && (
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {tripayChannels.length === 0 && (
                <p style={{ fontSize: 12, color: 'var(--k-muted)' }}>Memuat channel pembayaran...</p>
              )}
              {tripayChannels.map(ch => (
                <label key={ch.code} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, cursor: 'pointer', border: `2px solid ${channel === ch.code ? SVC.zasashop.fg : 'var(--k-border)'}`, background: channel === ch.code ? `rgba(${SVC.zasashop.rgb},0.07)` : 'var(--k-bg)' }}>
                  <input type="radio" name="mart_channel" value={ch.code} checked={channel === ch.code} onChange={() => setChannel(ch.code)} style={{ accentColor: SVC.zasashop.fg }} />
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{ch.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Notes */}
        <div style={{ ...card, padding: '14px' }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>📝 Catatan</p>
          <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Catatan tambahan untuk penjual (opsional)"
            style={{ width: '100%', background: 'var(--k-bg)', border: '1.5px solid var(--k-border)', borderRadius: 10, padding: '10px 12px', fontSize: 13, color: 'var(--k-text)', outline: 'none', boxSizing: 'border-box' }} />
        </div>

        {/* Voucher */}
        <div style={{ ...card, padding: '14px' }}>
          <VoucherInput
            orderAmount={subtotal + shippingFee}
            module="zasamart"
            onApply={({ promoCode, discountAmount }) => setPromo({ promoCode, discountAmount })}
            onClear={() => setPromo({ promoCode: null, discountAmount: 0 })}
          />
        </div>

        {/* Summary */}
        <div style={{ ...card, padding: '14px' }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--k-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>Ringkasan Pembayaran</p>
          {[
            { label: 'Subtotal', value: fmtRp(subtotal) },
            { label: deliveryInfo?.lat ? 'Ongkir (estimasi jarak)' : 'Ongkir (estimasi)', value: fmtRp(shippingFee) },
          ].map((row, i) => (
            <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: i === 0 ? '1px solid var(--k-border)' : 'none' }}>
              <p style={{ fontSize: 13, color: 'var(--k-muted)' }}>{row.label}</p>
              <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--k-text)' }}>{row.value}</p>
            </div>
          ))}
          {promo.discountAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid var(--k-border)' }}>
              <p style={{ fontSize: 13, color: 'var(--k-accent)' }}>Diskon Promo 🎟</p>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--k-accent)' }}>-{fmtRp(promo.discountAmount)}</p>
            </div>
          )}
          {handlingFee > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid var(--k-border)' }}>
              <p style={{ fontSize: 13, color: 'var(--k-muted)' }}>Biaya Penanganan</p>
              <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--k-text)' }}>{fmtRp(handlingFee)}</p>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0 0', borderTop: promo.discountAmount > 0 || handlingFee > 0 ? 'none' : '1px solid var(--k-border)' }}>
            <p style={{ fontSize: 14, fontWeight: 800, color: 'var(--k-text)' }}>Total</p>
            <p style={{ fontSize: 18, fontWeight: 900, color: SVC.zasashop.fg, textShadow: '0 1px 0 rgba(255,255,255,0.6), 0 2px 3px rgba(0,0,0,0.12)' }}>{fmtRp(total)}</p>
          </div>
          <p style={{ fontSize: 11, color: 'var(--k-muted)', marginTop: 4 }}>
            Bayar via: {payMethod === 'tripay' ? '💳 Bayar Online (Tripay)' : '💵 Bayar di Tempat'}
          </p>
        </div>

        {err && (
          <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(var(--k-danger-rgb),0.08)', border: '1px solid rgba(var(--k-danger-rgb),0.2)', color: 'var(--k-danger)', fontSize: 13, marginBottom: 12, fontWeight: 600 }}>
            ⚠ {err}
          </div>
        )}
      </div>

      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, background: 'var(--k-surface)', borderTop: '1px solid var(--k-border)', padding: '12px 16px', paddingBottom: 'calc(12px + env(safe-area-inset-bottom,0px))' }}>
        <button onClick={place} disabled={placing || items.length === 0 || (payMethod === 'tripay' && !channel)}
          style={{ width: '100%', padding: '14px', borderRadius: 999, border: 'none', background: placing ? 'var(--k-muted)' : 'var(--k-primary)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: placing ? 'default' : 'pointer', boxShadow: placing ? 'none' : '0 4px 10px -2px rgba(30,40,55,0.4), inset 0 1px 0 rgba(255,255,255,0.15)' }}>
          {placing ? 'Memproses...' : (payMethod === 'tripay' && !channel) ? 'Pilih channel pembayaran' : `Buat Pesanan · ${fmtRp(total)}${promo.discountAmount > 0 ? ' 🎟' : ''}`}
        </button>
      </div>

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
