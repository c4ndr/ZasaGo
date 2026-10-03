import { useState, useEffect } from 'react'
import BottomSheet from './BottomSheet'
import api from '../../services/api'

const STORAGE_PREFIX = 'zasaqu-interest-'

/* Sheet polling minat utk layanan yang masih nonaktif (feature flag off).
   Dipicu dari tile layanan nonaktif di Beranda -- hasil (minat/tidak)
   dikirim ke backend sbg data riset utk admin (lihat AdminServiceInterestPage). */
export default function InterestPollSheet({ open, onClose, serviceKey, label }) {
  const [submitting, setSubmitting] = useState(false)
  const [voted,       setVoted]      = useState(null) // null = belum pernah vote (device ini)
  const [changing,    setChanging]   = useState(false) // true = user klik "Ubah pilihan"

  useEffect(() => {
    if (!open || !serviceKey) return
    const stored = localStorage.getItem(STORAGE_PREFIX + serviceKey)
    setVoted(stored === null ? null : stored === '1')
    setChanging(false)
  }, [open, serviceKey])

  async function vote(interested) {
    setSubmitting(true)
    try {
      await api.post('/service-interest', { service_key: serviceKey, interested })
      localStorage.setItem(STORAGE_PREFIX + serviceKey, interested ? '1' : '0')
      setVoted(interested)
      setChanging(false)
    } catch { /* gagal kirim -- biarkan user coba lagi, bukan krusial */ }
    finally { setSubmitting(false) }
  }

  const showAskButtons = voted === null || changing

  return (
    <BottomSheet open={open} onClose={onClose} title={showAskButtons ? `Tertarik dengan ${label}?` : 'Terima kasih!'}>
      {showAskButtons ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ fontSize: 13, color: 'var(--k-muted)', margin: 0, lineHeight: 1.5 }}>
            {label} belum tersedia saat ini. Masukan Anda membantu kami menentukan layanan mana yang kami dahulukan untuk dibuka.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button onClick={() => vote(true)} disabled={submitting} style={{
              height: 52, border: 'none', borderRadius: 16, background: 'var(--k-primary)', color: '#fff',
              fontSize: 15, fontWeight: 700, cursor: submitting ? 'default' : 'pointer', opacity: submitting ? 0.6 : 1,
              fontFamily: 'inherit',
            }}>
              👍 Ya, saya berminat
            </button>
            <button onClick={() => vote(false)} disabled={submitting} style={{
              height: 52, borderRadius: 16, background: 'var(--k-surface)', color: 'var(--k-text)',
              border: '1px solid var(--k-border)', fontSize: 15, fontWeight: 600,
              cursor: submitting ? 'default' : 'pointer', opacity: submitting ? 0.6 : 1, fontFamily: 'inherit',
            }}>
              🤷 Tidak begitu
            </button>
          </div>
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: '8px 0 4px' }}>
          <p style={{ fontSize: 34, marginBottom: 8 }}>{voted ? '🎉' : '🙏'}</p>
          <p style={{ fontSize: 14, color: 'var(--k-text)', fontWeight: 700, marginBottom: 4 }}>
            Masukan Anda sudah tercatat
          </p>
          <p style={{ fontSize: 12, color: 'var(--k-muted)', marginBottom: 16 }}>
            {voted ? `Anda tercatat berminat dengan ${label}.` : `Anda tercatat belum tertarik dengan ${label} saat ini.`}
          </p>
          <button onClick={() => setChanging(true)} style={{
            background: 'none', border: 'none', color: 'var(--k-accent)', fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: 0,
          }}>
            Ubah pilihan
          </button>
        </div>
      )}
    </BottomSheet>
  )
}
