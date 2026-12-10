import { useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Plus, Eye, EyeOff } from 'lucide-react'
import { createProductVariant, toggleVariantState, updateVariantStock } from '../../../redux/admin/adminProductsReducer'
import { useToast } from '../../../hooks/useToast'
import Toast from '../../../components/Toast/Toast'
import axiosInstance from '../../../api/axiosInstance'
import styles from './EditProducts.module.css'

const EMPTY = { colorId: '', sizeId: '', stock: '' }

const VariantsCard = ({ productId }) => {
    const dispatch = useDispatch()
    const { toast, showToast, hideToast } = useToast()
    const variants = useSelector(state =>
        state.adminProducts.products.find(p => p.id === productId)?.variants ?? []
    )
    const [colors, setColors] = useState([])
    const [sizes, setSizes] = useState([])
    const [showForm, setShowForm] = useState(false)
    const [form, setForm] = useState(EMPTY)
    const [adding, setAdding] = useState(false)
    const [busyId, setBusyId] = useState(null)
    const [edits, setEdits] = useState({})

    useEffect(() => {
        axiosInstance.get('/colors/all').then(r => setColors(r.data)).catch(() => {})
        axiosInstance.get('/sizes/all').then(r => setSizes(r.data)).catch(() => {})
    }, [])

    const active = variants.filter(v => v.state)
    const hidden = variants.filter(v => !v.state)
    const errMsg = (err, fallback) => (typeof err === 'string' ? err : fallback)

    const clearEdit = (id) => setEdits(prev => { const next = { ...prev }; delete next[id]; return next })

    // El stock se guarda al salir del campo, sin botón extra
    const saveStock = async (v) => {
        const raw = edits[v.id]
        clearEdit(v.id)
        if (raw === undefined || raw === '' || Number(raw) === v.stock) return
        try {
            await dispatch(updateVariantStock({ id: v.id, stock: Number(raw) })).unwrap()
            
        } catch (err) {
            showToast(errMsg(err, 'Error al guardar el stock'), 'error')
        }
    }

    const toggle = async (v) => {
        setBusyId(v.id)
        try {
            await dispatch(toggleVariantState({ id: v.id, state: !v.state })).unwrap()
            
        } catch (err) {
            showToast(errMsg(err, 'Error al cambiar el estado'), 'error')
        } finally {
            setBusyId(null)
        }
    }

    const add = async () => {
        if (!form.colorId || !form.sizeId || form.stock === '') {
            showToast('Completá color, talle y stock', 'error')
            return
        }
        setAdding(true)
        try {
            await dispatch(createProductVariant({
                productId, colorId: form.colorId, sizeId: form.sizeId, stock: Number(form.stock),
            })).unwrap()
            
            setForm(EMPTY)
            setShowForm(false)
        } catch (err) {
            showToast(errMsg(err, 'Error al agregar la variante'), 'error')
        } finally {
            setAdding(false)
        }
    }

    const label = (v) => `${v.color?.name || '—'} · ${v.size?.name || '—'}`

    return (
        <section className={styles.card}>
            <p className={styles.sectionLabel}>Variantes y stock</p>

            {active.length === 0 && <p className={styles.hintText}>Todavía no hay variantes activas.</p>}

            {active.map(v => (
                <div key={v.id} className={styles.variantRow}>
                    <span className={styles.variantName}>
                        <span className={styles.dot} style={{ background: v.color?.hex || '#ccc' }} />
                        {label(v)}
                    </span>
                    <input
                        className={styles.variantStock}
                        inputMode="numeric"
                        value={edits[v.id] ?? v.stock}
                        onChange={e => /^\d*$/.test(e.target.value) && setEdits(p => ({ ...p, [v.id]: e.target.value }))}
                        onBlur={() => saveStock(v)}
                        aria-label={`Stock de ${label(v)}`}
                    />
                    <button className={styles.variantIconBtn} onClick={() => toggle(v)} disabled={busyId === v.id} title="Ocultar de la tienda">
                        <EyeOff size={15} strokeWidth={1.5} />
                    </button>
                </div>
            ))}

            {!showForm ? (
                <button className={styles.addToggle} onClick={() => setShowForm(true)}>
                    <Plus size={14} strokeWidth={2} /> Agregar variante
                </button>
            ) : (
                <div className={styles.addPanel}>
                    <label className={styles.label}>COLOR</label>
                    <div className={styles.chips}>
                        {colors.filter(c => c.state).map(c => (
                            <button
                                key={c.id} type="button" title={c.name}
                                className={`${styles.swatch} ${form.colorId === c.id ? styles.chipSelected : ''}`}
                                style={{ background: c.hex || '#ccc' }}
                                onClick={() => setForm(p => ({ ...p, colorId: c.id }))}
                            />
                        ))}
                    </div>

                    <label className={styles.label}>TALLE</label>
                    <div className={styles.chips}>
                        {sizes
                            .filter(s => s.state)
                            .map(s => (
                                <button
                                    key={s.id} type="button"
                                    className={`${styles.chip} ${form.sizeId === s.id ? styles.chipSelected : ''}`}
                                    onClick={() => setForm(p => ({ ...p, sizeId: s.id }))}
                                >
                                    {s.name}
                                </button>
                            ))}
                    </div>

                    
                        <label className={styles.label}>STOCK</label>
                        <input
                            className={`${styles.variantStock} ${styles.stockInput}`}
                            placeholder="Cantidad disponible"
                            inputMode="numeric"
                            value={form.stock}
                            onChange={e => /^\d*$/.test(e.target.value) && setForm(p => ({ ...p, stock: e.target.value }))}
                        />
                    <div className={styles.addBottom}>
                        <button className={styles.saveBtnSecondary} onClick={() => { setShowForm(false); setForm(EMPTY) }}>Cancelar</button>
                        <button className={styles.saveBtn} onClick={add} disabled={adding}>{adding ? '...' : 'Agregar'}</button>
                    </div>
                </div>
            )}

            {hidden.length > 0 && (
                <div>
                    <p className={styles.hiddenTitle}>Ocultas en la tienda ({hidden.length})</p>
                    {hidden.map(v => (
                        <div key={v.id} className={`${styles.variantRow} ${styles.variantRowHidden}`}>
                            <span className={styles.variantName}>
                                <span className={styles.dot} style={{ background: v.color?.hex || '#ccc' }} />
                                {label(v)}
                            </span>
                            <span className={styles.hiddenStock}>{v.stock}</span>
                            <button className={styles.variantIconBtn} onClick={() => toggle(v)} disabled={busyId === v.id} title="Volver a mostrar en la tienda">
                                <Eye size={15} strokeWidth={1.5} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
            <Toast toast={toast} onHide={hideToast} />
        </section>
    )
}

export default VariantsCard