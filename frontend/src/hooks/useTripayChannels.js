import { useState, useEffect } from 'react'
import api from '../services/api'

// Daftar channel aktif Tripay (VA/QRIS/e-wallet/retail) buat picker di checkout.
// Dipakai sama di semua modul (ZasaGo/Ride/Food/Mart/Home/Serv).
export default function useTripayChannels() {
  const [channels, setChannels] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    api.get('/payment/tripay/channels')
      .then(r => { if (mounted) setChannels(r.data.data || []) })
      .catch(() => { if (mounted) setChannels([]) })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [])

  return { channels, loading }
}
