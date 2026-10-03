/* Registry warna status terpusat dari kit redesign — dipakai
   StatusBadge. Halaman yang migrasi tinggal map status asli
   (mis. order.status === 'pending') ke salah satu tone di sini. */
export const STATUS_TONES = {
  pending:    { bg: '#FBE3C9', fg: '#6B3410', label: 'Menunggu' },
  processing: { bg: '#D6E8F7', fg: '#1B3F63', label: 'Diproses' },
  shipped:    { bg: '#E6DCFA', fg: '#3F2A80', label: 'Dikirim' },
  done:       { bg: '#CDEBD7', fg: '#1F4A36', label: 'Selesai' },
  cancelled:  { bg: '#F9D6D2', fg: '#8A2A21', label: 'Dibatalkan' },
}
