import { useState, useEffect, useCallback } from 'react'
import { Copy, ExternalLink, CheckCircle2, Clock } from 'lucide-react'
import api from '../../services/api'

/*
 * Panel instruksi bayar Tripay — dipakai SETELAH order dibuat dengan payment_method
 * 'tripay'. `payment` adalah object PaymentTransaction yang dikembalikan backend saat
 * create order (field: merchant_ref, method, amount, pay_code, pay_url, qr_url,
 * checkout_url, instructions, expired_at). Polling status tiap 5 detik sampai 'paid',
 * lalu panggil onPaid() — parent yang urus redirect/refresh order.
 */
export default function TripayPaymentPanel({ payment, onPaid, accentColor = 'var(--k-primary)' }) {
  const [status, setStatus] = useState('unpaid')
  const [copied, setCopied] = useState(false)

  const checkStatus = useCallback(async () => {
    try {
      const r = await api.get(`/payment/tripay/status/${payment.merchant_ref}`)
      setStatus(r.data.status)
      if (r.data.status === 'paid') onPaid?.()
    } catch { /* abaikan, coba lagi di polling berikutnya */ }
  }, [payment.merchant_ref, onPaid])

  useEffect(() => {
    if (!payment?.merchant_ref || status === 'paid') return
    const interval = setInterval(checkStatus, 5000)
    return () => clearInterval(interval)
  }, [payment?.merchant_ref, status, checkStatus])

  if (!payment) return null

  const copyCode = () => {
    navigator.clipboard?.writeText(payment.pay_code || payment.reference || '')
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (status === 'paid') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '20px 16px', borderRadius: 18, background: 'var(--k-card)', border: '1px solid var(--k-border)' }}>
        <CheckCircle2 size={36} color="#16A34A" strokeWidth={2} />
        <span style={{ fontSize: 15, fontWeight: 700 }}>Pembayaran berhasil</span>
      </div>
    )
  }

  const expiredAt = payment.expired_at ? new Date(payment.expired_at) : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 18, background: 'var(--k-card)', border: '1px solid var(--k-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--k-sub)' }}>{payment.method}</span>
        <span style={{ fontSize: 18, fontWeight: 800 }}>Rp {Number(payment.amount).toLocaleString('id-ID')}</span>
      </div>

      {payment.qr_url && (
        <img src={payment.qr_url} alt="QRIS" style={{ width: '100%', maxWidth: 240, margin: '0 auto', borderRadius: 12 }} />
      )}

      {payment.pay_code && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 14px', borderRadius: 12, background: 'var(--k-bg)', border: '1px dashed var(--k-border)' }}>
          <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '0.5px', fontFamily: 'monospace' }}>{payment.pay_code}</span>
          <button type="button" onClick={copyCode} style={{ display: 'flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', color: accentColor, fontWeight: 700, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
            <Copy size={14} /> {copied ? 'Disalin' : 'Salin'}
          </button>
        </div>
      )}

      {(payment.checkout_url || payment.pay_url) && (
        <a href={payment.checkout_url || payment.pay_url} target="_blank" rel="noopener noreferrer" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '12px 0',
          borderRadius: 14, background: accentColor, color: '#fff', fontWeight: 700, fontSize: 14, textDecoration: 'none',
        }}>
          Buka Halaman Pembayaran <ExternalLink size={16} />
        </a>
      )}

      {Array.isArray(payment.instructions) && payment.instructions.length > 0 && (
        <details style={{ fontSize: 13, color: 'var(--k-sub)' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Cara bayar</summary>
          {payment.instructions.map((group, i) => (
            <div key={i} style={{ marginTop: 6 }}>
              {group.title && <div style={{ fontWeight: 700 }}>{group.title}</div>}
              <ol style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {(group.steps || []).map((step, j) => <li key={j}>{step}</li>)}
              </ol>
            </div>
          ))}
        </details>
      )}

      {expiredAt && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--k-sub)' }}>
          <Clock size={14} /> Bayar sebelum {expiredAt.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
        </div>
      )}

      <div style={{ fontSize: 12, color: 'var(--k-sub)', textAlign: 'center' }}>Menunggu pembayaran — halaman ini otomatis update</div>
    </div>
  )
}
