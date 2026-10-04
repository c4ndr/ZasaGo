import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../services/api'
import { SVC, svcShadow } from '../../utils/svcTheme'

const UNITS = [
  { value: 'item',  label: 'item (per buah)' },
  { value: 'jam',   label: 'jam (per jam)' },
  { value: 'sesi',  label: 'sesi (per sesi)' },
  { value: 'titik', label: 'titik (per titik/unit)' },
  { value: 'meter', label: 'meter (per meter)' },
]

const EMPTY = { name: '', description: '', unit: 'item', price: '', min_order: '1', estimated_hours: '2', is_active: true }

export default function ServProviderServicesPage() {
  const navigate = useNavigate()
  const [services, setServices] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form,     setForm]     = useState(EMPTY)
  const [editId,   setEditId]   = useState(null)
  const [saving,   setSaving]   = useState(false)
  const [toast,    setToast]    = useState(null)

  useEffect(() => {
    api.get('/serv/provider/profile')
      .then(r => setServices(r.data.data?.all_services ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  function openEdit(sv) {
    setForm({ name: sv.name, description: sv.description || '', unit: sv.unit, price: String(sv.price), min_order: String(sv.min_order), estimated_hours: String(sv.estimated_hours), is_active: sv.is_active })
    setEditId(sv.id)
    setShowForm(true)
  }

  function openNew() { setForm(EMPTY); setEditId(null); setShowForm(true) }

  async function handleSave(e) {
    e.preventDefault(); setSaving(true)
    try {
      const payload = { ...form, price: parseInt(form.price), min_order: parseFloat(form.min_order), estimated_hours: parseInt(form.estimated_hours) }
      const res = editId
        ? await api.patch(`/serv/provider/services/${editId}`, payload)
        : await api.post('/serv/provider/services', payload)
      if (editId) {
        setServices(ss => ss.map(s => s.id === editId ? res.data.data : s))
      } else {
        setServices(ss => [...ss, res.data.data])
      }
      setShowForm(false)
      showToast('success', editId ? 'Layanan diperbarui.' : 'Layanan ditambahkan.')
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Gagal menyimpan.')
    } finally { setSaving(false) }
  }

  async function toggleActive(sv) {
    try {
      const res = await api.patch(`/serv/provider/services/${sv.id}`, { is_active: !sv.is_active })
      setServices(ss => ss.map(s => s.id === sv.id ? res.data.data : s))
    } catch {}
  }

  async function handleDelete(sv) {
    if (!confirm(`Hapus layanan "${sv.name}"?`)) return
    try {
      await api.delete(`/serv/provider/services/${sv.id}`)
      setServices(ss => ss.filter(s => s.id !== sv.id))
      showToast('success', 'Layanan dihapus.')
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Gagal menghapus.')
    }
  }

  function showToast(type, msg) { setToast({ type, msg }); setTimeout(() => setToast(null), 3000) }

  const inp = { width: '100%', padding: '10px 14px', borderRadius: 10, fontSize: 14, border: '1.5px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-text)', boxSizing: 'border-box', outline: 'none' }
  const lbl = { display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--k-muted)', marginBottom: 6 }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--k-bg)', paddingBottom: 80 }}>
      {toast && (
        <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, padding: '12px 20px', borderRadius: 12, fontSize: 14, fontWeight: 600, background: toast.type === 'success' ? 'var(--k-accent)' : 'var(--k-danger)', color: '#fff' }}>
          {toast.msg}
        </div>
      )}

      <div style={{ padding: '52px 20px 20px', background: SVC.zasaserv.bg, position: 'relative', overflow: 'hidden', boxShadow: svcShadow(SVC.zasaserv.rgb, true) }}>
        <div style={{ position: 'relative' }}>
          <button onClick={() => navigate('/serv/provider')} style={{ background: 'var(--k-surface)', border: 'none', color: SVC.zasaserv.fg, fontSize: 13, cursor: 'pointer', marginBottom: 12, padding: '6px 14px', borderRadius: 999, boxShadow: `0 3px 8px rgba(${SVC.zasaserv.rgb},0.22), inset 0 1.5px 0 rgba(255,255,255,0.9)` }}>
            ← Dashboard
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: SVC.zasaserv.fg }}>Kelola Layanan</h1>
            <button onClick={openNew} style={{ padding: '8px 16px', borderRadius: 999, border: 'none', cursor: 'pointer', background: 'var(--k-surface)', color: SVC.zasaserv.fg, fontWeight: 700, fontSize: 13, boxShadow: `0 3px 8px rgba(${SVC.zasaserv.rgb},0.22), inset 0 1.5px 0 rgba(255,255,255,0.9)` }}>
              + Tambah
            </button>
          </div>
        </div>
      </div>

      <div style={{ padding: '16px' }}>
        {loading ? (
          [1,2].map(i => <div key={i} style={{ height: 80, borderRadius: 14, background: 'var(--k-card)', marginBottom: 10 }} />)
        ) : services.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px 0', color: 'var(--k-muted)' }}>
            <p style={{ fontSize: 40, marginBottom: 10 }}>🔧</p>
            <p style={{ fontWeight: 600 }}>Belum ada layanan</p>
            <button onClick={openNew} style={{ marginTop: 14, padding: '10px 24px', borderRadius: 999, border: 'none', cursor: 'pointer', background: 'var(--k-primary)', color: '#fff', fontWeight: 700, boxShadow: '0 4px 10px -2px rgba(30,40,55,0.4), inset 0 1px 0 rgba(255,255,255,0.15)' }}>
              Tambah Layanan
            </button>
          </div>
        ) : services.map(sv => (
          <div key={sv.id} style={{ background: 'var(--k-card)', border: '1px solid var(--k-border)', borderRadius: 18, padding: 14, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                <p style={{ fontWeight: 700, fontSize: 14, color: sv.is_active ? 'var(--k-text)' : 'var(--k-muted)' }}>{sv.name}</p>
                {!sv.is_active && <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, background: 'rgba(160,160,188,0.12)', color: 'var(--k-muted)' }}>Nonaktif</span>}
              </div>
              <p style={{ fontSize: 13, color: SVC.zasaserv.fg, fontWeight: 600 }}>Rp {Number(sv.price).toLocaleString('id')}/{sv.unit}</p>
              <p style={{ fontSize: 11, color: 'var(--k-muted)' }}>Min {sv.min_order} {sv.unit} • ~{sv.estimated_hours} jam</p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button onClick={() => toggleActive(sv)} style={{ padding: '6px 8px', borderRadius: 999, border: '1px solid var(--k-border)', background: 'var(--k-input)', color: 'var(--k-muted)', fontSize: 10, cursor: 'pointer' }}>
                {sv.is_active ? 'Nonaktif' : 'Aktifkan'}
              </button>
              <button onClick={() => openEdit(sv)} style={{ padding: '6px 8px', borderRadius: 999, border: 'none', background: `rgba(${SVC.zasaserv.rgb},0.14)`, color: SVC.zasaserv.fg, fontSize: 10, cursor: 'pointer', fontWeight: 700 }}>
                Edit
              </button>
              <button onClick={() => handleDelete(sv)} style={{ padding: '6px 8px', borderRadius: 999, border: 'none', background: 'rgba(var(--k-danger-rgb),0.1)', color: 'var(--k-danger)', fontSize: 10, cursor: 'pointer', fontWeight: 700 }}>
                Hapus
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Form modal */}
      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'flex-end' }}>
          <div style={{ width: '100%', background: 'var(--k-card)', borderRadius: '20px 20px 0 0', padding: '24px 20px', maxHeight: '90vh', overflowY: 'auto', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontWeight: 800, fontSize: 17, color: 'var(--k-text)' }}>{editId ? 'Edit Layanan' : 'Tambah Layanan'}</h2>
              <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', color: 'var(--k-muted)', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>×</button>
            </div>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={lbl}>Nama Layanan *</label>
                <input style={inp} required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Servis AC 1/2 PK" />
              </div>
              <div>
                <label style={lbl}>Satuan *</label>
                <select style={inp} value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}>
                  {UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Harga per {form.unit} (Rp) *</label>
                <input style={inp} type="number" required min={1000} step={1000} value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="50000" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={lbl}>Min. Order</label>
                  <input style={inp} type="number" min={0.1} step={0.1} value={form.min_order} onChange={e => setForm(f => ({ ...f, min_order: e.target.value }))} />
                </div>
                <div>
                  <label style={lbl}>Est. Selesai (jam)</label>
                  <input style={inp} type="number" min={0} step={0.5} value={form.estimated_hours} onChange={e => setForm(f => ({ ...f, estimated_hours: e.target.value }))} />
                </div>
              </div>
              <div>
                <label style={lbl}>Deskripsi</label>
                <textarea style={{ ...inp, resize: 'vertical' }} rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Cuci filter, cek freon, bersihkan evaporator..." />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button type="button" onClick={() => setForm(f => ({ ...f, is_active: !f.is_active }))} style={{ width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer', background: form.is_active ? SVC.zasaserv.bg : 'var(--k-border)', position: 'relative', flexShrink: 0 }}>
                  <span style={{ position: 'absolute', top: 2, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', left: form.is_active ? 22 : 2 }} />
                </button>
                <span style={{ fontSize: 13, color: 'var(--k-text)' }}>Layanan aktif</span>
              </div>
              <button type="submit" disabled={saving} style={{ padding: 13, borderRadius: 999, border: 'none', cursor: saving ? 'default' : 'pointer', background: saving ? 'var(--k-border)' : 'var(--k-primary)', color: '#fff', fontWeight: 700, fontSize: 14, boxShadow: saving ? 'none' : '0 4px 10px -2px rgba(30,40,55,0.4), inset 0 1px 0 rgba(255,255,255,0.15)' }}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Bottom nav */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 100, background: 'var(--k-card)', borderTop: '1px solid var(--k-border)', display: 'flex', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {[
          { illustration: '/illustrations/zasaserv.svg',    label: 'Dashboard', path: '/serv/provider' },
          { illustration: '/illustrations/nav_layanan.svg', label: 'Layanan',   path: null },
          { illustration: '/illustrations/nav_akun.svg',    label: 'Akun',      path: '/serv/provider/settings' },
        ].map(item => (
          <button key={item.label} onClick={() => item.path && navigate(item.path)}
            style={{ flex: 1, padding: '10px 4px 8px', border: 'none', cursor: 'pointer', background: 'transparent', color: !item.path ? SVC.zasaserv.fg : 'var(--k-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <img src={item.illustration} alt="" style={{ width: 22, height: 22, filter: !item.path ? 'none' : 'grayscale(1) opacity(0.5)' }} />
            <span style={{ fontSize: 10, fontWeight: !item.path ? 700 : 400 }}>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
