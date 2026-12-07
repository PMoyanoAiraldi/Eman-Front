import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Plus, Pencil, Eye, EyeOff, Star, Upload, Trash2, ChevronDown, X } from 'lucide-react'
import { fetchAllProducts, toggleProductState, updateProduct, updateVariantStock, publishProduct, deleteDraftProduct,  createProductVariant, toggleVariantState } from '../../../redux/admin/adminProductsReducer'
import { useToast } from '../../../hooks/useToast'
import { getMissingFields } from '../../../utils/productValidation'
import ConfirmModal from '../../../components/ConfirmModal/ConfirmModal'
import Toast from '../../../components/Toast/Toast'
import { GENDER_LABELS } from '../../../constants/gender'
import axiosInstance from '../../../api/axiosInstance'
import styles from './Products.module.css'
import { useNavigate } from 'react-router-dom'

const Products = ()=> {
    const dispatch = useDispatch()
    const navigate = useNavigate()
    const { products, loading, error } = useSelector(state => state.adminProducts)

    const [search, setSearch] = useState('')
    const [categoryFilter, setCategoryFilter] = useState('')
    const [genderFilter, setGenderFilter] = useState('')
    const [stateFilter, setStateFilter] = useState('')
    const [variantProduct, setVariantProduct] = useState(null)
    const [stockEdits, setStockEdits] = useState({}) // { variantId: nuevoStock }
    const [savingStock, setSavingStock] = useState(false)
    const [colors, setColors] = useState([])
    const [sizes, setSizes] = useState([])
    const [showAddVariant, setShowAddVariant] = useState(false)
    const [variantForm, setVariantForm] = useState({ colorId: '', sizeId: '', stock: '' })
    const [addingVariant, setAddingVariant] = useState(false)
    const [removingVariantId, setRemovingVariantId] = useState(null)
    const { toast, showToast, hideToast } = useToast()
    
    
    const FEATURED_LIMIT = 4

    useEffect(() => {
        dispatch(fetchAllProducts())
    }, [dispatch])

    const categoryOptions = [...new Set(
        products.map(p => p.subcategory?.name).filter(Boolean)
        )]

    const genderOptions = [...new Set(
        products.map(p => p.gender).filter(Boolean)
    )]

    const filtered = products.filter(p =>{
        const matchesSearch = p.name?.toLowerCase().includes(search.toLowerCase())
        const matchesCategory = !categoryFilter || p.subcategory?.name === categoryFilter
        const matchesGender = !genderFilter || p.gender === genderFilter
        const matchesState =
            !stateFilter ||
            (stateFilter === 'active' && p.state) ||
            (stateFilter === 'inactive' && !p.state)

        return matchesSearch && matchesCategory && matchesGender && matchesState
})

    useEffect(() => {
        axiosInstance.get('/colors/all').then(r => setColors(r.data)).catch(() => {})
        axiosInstance.get('/sizes/all').then(r => setSizes(r.data)).catch(() => {})
    }, [])

    const handleToggleState = (id, currentState) => {
        dispatch(toggleProductState({ id, state: !currentState }))
    }

    const handleToggleFeatured = (product) => {
        // Si ya está destacado, siempre se puede destildar sin restricción
        if (product.isFeatured) {
        dispatch(updateProduct({
            id: product.id,
            data: { isFeatured: false }
        }))
        return
    }

        // Si se quiere marcar como destacado, chequeamos el límite
        const featuredCount = products.filter(p => p.isFeatured && p.state).length

        if (featuredCount >= FEATURED_LIMIT) {
            showToast(`Ya tenés ${FEATURED_LIMIT} productos destacados. Destildá uno para agregar otro.`, 'error')
            return
        }

        dispatch(updateProduct({
            id: product.id,
            data: { isFeatured: true }
        }))
    }

    const handleStockChange = (variantId, value) => {
        if (!/^\d*$/.test(value)) return // bloquea para que no escriban letras en el input de stock !/^\d*$/.test(value)
        setStockEdits(prev => ({ ...prev, [variantId]: value })) // guarda los cambios en un objeto 
    }

    const handleSaveStock = async () => {
        setSavingStock(true)
        try {
            await Promise.all( //El Promise.all los manda todos en paralelo en lugar de uno por uno
                Object.entries(stockEdits).map(([id, stock]) => //convierte el objeto en un array de pares [id, stock]
                    dispatch(updateVariantStock({ id, stock: Number(stock) })).unwrap() // unwrap hace que si alguno falla, caiga en el catch.
                )
            )
            closeVariantModal()
            dispatch(fetchAllProducts()) // refresca la tabla
            showToast('Stock actualizado correctamente') // toast de éxito
        } catch {
            showToast('Error al actualizar el stock', 'error') // toast de error
        } finally {
            setSavingStock(false)
        }
}


const handlePublish = async (product) => {
    const missing = getMissingFields(product)
    if (missing.length > 0) {
        showToast(`Falta: ${missing.join(', ')}`, 'error')
        return
    }
    try {
        await dispatch(publishProduct(product.id)).unwrap()
        showToast('Producto publicado correctamente')
        dispatch(fetchAllProducts())
    } catch (err) {
        showToast(typeof err === 'string' ? err : err?.message || 'Faltan datos para publicar', 'error')
    }
}

    const [productToDelete, setProductToDelete] = useState(null)

    const handleDeleteDraft = (id) => {
        setProductToDelete(id)
    }

    const handleVariantFormChange = (e) => {
    const { name, value } = e.target
    if (name === 'stock' && !/^\d*$/.test(value)) return
    setVariantForm(prev => ({ ...prev, [name]: value }))
}

const handleAddVariant = async () => {
    if (!variantForm.colorId || !variantForm.sizeId || variantForm.stock === '') {
        showToast('Completá color, talle y stock', 'error')
        return
    }
    setAddingVariant(true)
    try {
        const result = await dispatch(createProductVariant({
            productId: variantProduct.id,
            colorId: variantForm.colorId,
            sizeId: variantForm.sizeId,
            stock: Number(variantForm.stock),
        })).unwrap()
        setVariantProduct(prev => ({ ...prev, variants: [...prev.variants, result] }))
        setVariantForm({ colorId: '', sizeId: '', stock: '' })
        setShowAddVariant(false)
        dispatch(fetchAllProducts())
        showToast('Variante agregada')
        } catch (err) {
        showToast(err || 'Error al agregar la variante', 'error')
    } finally {
        setAddingVariant(false)
    }
}

const handleToggleVariant = async (variant) => {
    setRemovingVariantId(variant.id)
    try {
        const updated = await dispatch(toggleVariantState({ id: variant.id, state: !variant.state })).unwrap()
        setVariantProduct(prev => ({
            ...prev,
            variants: prev.variants.map(v => v.id === variant.id ? { ...v, state: updated.state } : v)
        }))
        // si estaba editando el stock de una que se oculta, descartamos ese cambio
        setStockEdits(prev => { const next = { ...prev }
            delete next[variant.id]
            return next})
        dispatch(fetchAllProducts())
        showToast(updated.state ? 'Variante activada' : 'Variante inactiva')
    } catch (err) {
        showToast(typeof err === 'string' ? err : 'Error al cambiar el estado', 'error')
    } finally {
        setRemovingVariantId(null)
    }
}

    const confirmDeleteDraft = async () => {
        const id = productToDelete
        setProductToDelete(null)
        try {
            await dispatch(deleteDraftProduct(id)).unwrap()
            showToast('Borrador eliminado')
            dispatch(fetchAllProducts())
        } catch (err) {
            showToast(typeof err === 'string' ? err : err?.message || 'Error al eliminar', 'error')
        }
    }


    const closeVariantModal = () => {
        setVariantProduct(null)
        setStockEdits({})
        setShowAddVariant(false)
        setVariantForm({ colorId: '', sizeId: '', stock: '' })
    }

    const isBoxProduct = variantProduct?.category?.packaging === 'CAJA'

    const activeVariants = variantProduct?.variants?.filter(v => v.state) ?? []
    const inactiveVariants = variantProduct?.variants?.filter(v => !v.state) ?? []

    return (
        <div className={styles.page}>
            <div className={styles.header}>
                <div>
                    <h1 className={styles.title}>Productos</h1>
                    <p className={styles.subtitle}>{products.length} productos en total</p>
                </div>
                <button className={styles.addBtn} onClick={() => navigate('/admin/products/new')}>
                    <Plus size={16} strokeWidth={2} />
                    Nuevo producto
                </button>
            </div>

            <div className={styles.toolbar}>
                <input
                    className={styles.search}
                    type="text"
                    placeholder="Buscar producto por nombre..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
                <div className={styles.selectWrapper}>
                <select
                    className={styles.filterSelect}
                    value={categoryFilter}
                    onChange={e => setCategoryFilter(e.target.value)}
                >
                    <option value="">Todas las categorías</option>
                    {categoryOptions.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                    ))}
                </select>
                <ChevronDown size={14} strokeWidth={1.5} className={styles.selectIcon} />
                </div>


                <div className={styles.selectWrapper}>
                <select
                    className={styles.filterSelect}
                    value={genderFilter}
                    onChange={e => setGenderFilter(e.target.value)}
                >
                    <option value="">Todos los géneros</option>
                    {genderOptions.map(g => (
                        <option key={g} value={g}>{g}</option>
                    ))}
                </select>
                <ChevronDown size={14} strokeWidth={1.5} className={styles.selectIcon} />
                </div>

                <div className={styles.selectWrapper}>
                <select
                    className={styles.filterSelect}
                    value={stateFilter}
                    onChange={e => setStateFilter(e.target.value)}
                >
                    <option value="">Todos los estados</option>
                    <option value="active">Activos</option>
                    <option value="inactive">Inactivos</option>
                </select>
                <ChevronDown size={14} strokeWidth={1.5} className={styles.selectIcon} />
                </div>

            </div>

            {loading && <p className={styles.loading}>Cargando productos...</p>}
            {error && <p className={styles.error}>{error}</p>}

            {!loading && (
                <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Producto</th>
                                <th>Categoría</th>
                                <th>Género</th>
                                <th>Precio</th>
                                <th>Stock</th>
                                <th>Destacado</th>
                                <th>Estado</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(product => {
                                const primaryImage = product.images?.find(img => img.isPrimary) || product.images?.[0];
                                return (
                                    <tr key={product.id} className={!product.state ? styles.rowInactive : ''}>
                                        <td>
                                            <div className={styles.productCell}>
                                                {primaryImage?.url && (
                                                    <img
                                                        src={primaryImage?.url}
                                                        alt={product.name}
                                                        className={styles.productImg}
                                                    />
                                                )}
                                                <span className={styles.productName}>{product.name}</span>
                                            </div>
                                        </td>

                                    <td className={styles.cell} data-label="Categoría">{product.subcategory?.name || '—'}</td>
                                    <td className={styles.cell} data-label="Género">{GENDER_LABELS[product.gender] || '—'}</td>
                                    <td className={styles.cell} data-label="Precio">
                                        ${Number(product.price).toLocaleString('es-AR')}
                                    </td>
                                    <td className={styles.cell} data-label="Stock">
                                        <button className={styles.stockBtn}
                                                onClick={() => setVariantProduct(product)}>
                                            {product.variants?.filter(v => v.state).reduce((acc, v) => acc + v.stock, 0) ?? 0}
                                        </button>
                                    </td>
                                    <td className={styles.cell} data-label="Destacado">
                                        <button
                                            className={`${styles.iconBtn} ${product.isFeatured ? styles.featuredActive : ''}`}
                                            onClick={() => handleToggleFeatured(product)}
                                            title={product.isFeatured ? 'Quitar destacado' : 'Marcar destacado'}
                                        >
                                            <Star size={16} strokeWidth={1.5} fill={product.isFeatured ? 'currentColor' : 'none'} />
                                        </button>
                                    </td>

                                    {/* Estado */}
                                    <td className={styles.cell} data-label="Estado">
                                        {product.isDraft ? (
                                            <span className={`${styles.badge} ${styles.badgeDraft}`}>Borrador</span>
                                        ) : (
                                            <span className={`${styles.badge} ${product.state ? styles.badgeActive : styles.badgeInactive}`}>
                                                {product.state ? 'Activo' : 'Inactivo'}
                                            </span>
                                        )}
                                    </td>

                                {/* Acciones */}
                                <td className={styles.cell} data-label="Acciones">
                                    <div className={styles.actions}>
                                        <button
                                            className={styles.iconBtn}
                                            onClick={() => navigate(`/admin/products/${product.id}/edit`)}
                                            title="Editar"
                                        >
                                        <Pencil size={15} strokeWidth={1.5} />
                                    </button>

                                        {product.isDraft ? (
                                            <>
                                            <button
                                                    className={styles.iconBtn}
                                                    onClick={() => handlePublish(product)}
                                                    title="Publicar"
                                                >
                                                    <Upload size={15} strokeWidth={1.5} />
                                                </button>
                                                <button
                                                    className={styles.iconBtn}
                                                    onClick={() => handleDeleteDraft(product.id)}
                                                    title="Eliminar borrador"
                                                >
                                                    <Trash2 size={15} strokeWidth={1.5} />
                                                </button>
                                            </>
                                        ) : (
                                            <button
                                                className={styles.iconBtn}
                                                onClick={() => handleToggleState(product.id, product.state)}
                                                title={product.state ? 'Desactivar' : 'Activar'}
                                            >
                                                {product.state ? <EyeOff size={15} strokeWidth={1.5} /> : <Eye size={15} strokeWidth={1.5} />}
                                            </button>
                                        )}
                                    </div>
                                    </td>
                                </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {filtered.length === 0 && !loading && (
                        <p className={styles.empty}>No se encontraron productos</p>
                    )}
                </div>
            )}

            {variantProduct && (
        <div className={styles.modalOverlay} onClick={(closeVariantModal)}>
            <div className={styles.modal} onClick={e => e.stopPropagation()}>
                <div className={styles.modalHeader}>
                    <h2 className={styles.modalTitle}>{variantProduct.name}</h2>
                    <button className={styles.closeBtn} onClick={closeVariantModal}>✕</button>
                </div>
                <p className={styles.modalSub}>Stock por variante</p>
                <p className={styles.modalNote}>
                    Las variantes inactivas no se muestran en la tienda y conservan su stock.
                </p>

                <table className={styles.variantTable}>
                    <thead>
                        <tr>
                            <th>Color</th>
                            <th>Talle</th>
                            <th>Stock</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {activeVariants.map(v => (
                            <tr key={v.id}>
                                <td>
                                    <div className={styles.colorCell}>
                                        <span
                                            className={styles.colorDot}
                                            style={{ background: v.color?.hex || '#ccc' }}
                                        />
                                        {v.color?.name || '—'}
                                    </div>
                                </td>
                                <td>{v.size?.name || '—'}</td>
                                <td>
                                    <input
                                        className={styles.stockInput}
                                        type="text"
                                        value={stockEdits[v.id] !== undefined ? stockEdits[v.id] : v.stock}
                                        onChange={e => handleStockChange(v.id, e.target.value)}
                                    />
                                </td>
                                <td>
                                    <button
                                        className={styles.variantActionBtn}
                                        onClick={() => handleToggleVariant(v)}
                                        disabled={removingVariantId === v.id}
                                        title="Ocultar variante"
                                    >
                                        {removingVariantId === v.id ? '...' : <EyeOff size={13} strokeWidth={1.5} />}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {!showAddVariant ? (
                    <button className={styles.addVariantToggleBtn} onClick={() => setShowAddVariant(true)}>
                        <Plus size={14} strokeWidth={2} /> Agregar variante
                    </button>
                ) : (
                    <div className={styles.addVariantPanel}>
                        <div className={styles.addVariantHeader}>
                            <span>Nueva variante</span>
                            <button className={styles.closeBtn} onClick={() => { setShowAddVariant(false); setVariantForm({ colorId: '', sizeId: '', stock: '' }) }}>
                                <X size={14} strokeWidth={1.5} />
                            </button>
                    </div>
                    <div className={styles.addVariantRow}>
                    <div>
                    <label className={styles.miniLabel}>Color</label>
                        <div className={styles.colorSwatches}>
                            {colors.filter(c => c.state).map(c => (
                                <button
                                    key={c.id}
                                    type="button"
                                    className={`${styles.colorSwatch} ${variantForm.colorId === c.id ? styles.colorSwatchSelected : ''}`}
                                    style={{ background: c.hex || '#ccc' }}
                                    onClick={() => setVariantForm(prev => ({ ...prev, colorId: c.id }))}
                                    title={c.name}
                                />
                            ))}
                        </div>
                        </div>
                        
                        <div>
                            <label className={styles.miniLabel}>Talle</label>
                            <div className={styles.sizeChips}>
                            {sizes
                                .filter(s => s.state && (isBoxProduct ? /^\d+$/.test(s.name) : !/^\d+$/.test(s.name)))
                                .map(s => (
                                <button
                                    key={s.id}
                                    type="button"
                                    className={`${styles.sizeChip} ${variantForm.sizeId === s.id ? styles.sizeChipSelected : ''}`}
                                    onClick={() => setVariantForm(prev => ({ ...prev, sizeId: s.id }))}
                                >
                                    {s.name}
                                </button>
                            ))}
                        </div>    
                        </div>

                <div className={styles.addVariantBottomRow}>
                    <input
                        className={styles.addVariantStockInput}
                        type="text"
                        placeholder="Stock"
                        name="stock"
                        value={variantForm.stock}
                        onChange={handleVariantFormChange}
                    />
                    <button className={styles.addVariantConfirmBtn} onClick={handleAddVariant} disabled={addingVariant}>
                        {addingVariant ? '...' : 'Agregar'}
                    </button>
                </div>
                </div>
                </div>
                )}

                {inactiveVariants.length > 0 && (
                    <div className={styles.inactiveSection}>
                        <p className={styles.modalSub}>Variantes inactivas ({inactiveVariants.length})</p>
                        
                        <table className={styles.variantTable}>
                            <tbody>
                                {inactiveVariants.map(v => (
                                    <tr key={v.id}>
                                        <td className={styles.inactiveCell}>
                                            <div className={styles.colorCell}>
                                                <span className={styles.colorDot} style={{ background: v.color?.hex || '#ccc' }} />
                                                {v.color?.name || '—'}
                                            </div>
                                        </td>
                                        <td className={styles.inactiveCell}>{v.size?.name || '—'}</td>
                                        <td className={styles.inactiveCell}>
                                            <span className={styles.inactiveStock}>{v.stock}
                                            </span>
                                            </td>
                                        <td>
                                            <button
                                                className={styles.variantActionBtn}
                                                onClick={() => handleToggleVariant(v)}
                                                disabled={removingVariantId === v.id}
                                                title="Reactivar variante"
                                            >
                                                {removingVariantId === v.id ? '...' : <Eye size={13} strokeWidth={1.5} />}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className={styles.modalFooter}>
                    <div className={styles.modalTotal}>
                        <span>Stock total</span>
                        <span className={styles.modalTotalValue}>
                            {activeVariants.reduce((acc, v) => {
                                const edited = stockEdits[v.id]
                                return acc + (edited !== undefined && edited !== '' ? Number(edited) : v.stock)
                            }, 0)}
                        </span>
                        <span></span>
                    </div>
                    <button
                        className={styles.saveStockBtn}
                        onClick={handleSaveStock}
                        disabled={savingStock || Object.keys(stockEdits).length === 0}
                    >
                        {savingStock ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                </div>
            </div>
            </div>
        )}
        <ConfirmModal
            isOpen={!!productToDelete}
            title="Eliminar borrador"
            message="¿Eliminar este borrador? Esta acción no se puede deshacer."
            confirmLabel="Eliminar"
            danger
            onConfirm={confirmDeleteDraft}
            onCancel={() => setProductToDelete(null)}
        />
    

        <Toast toast={toast} onHide={hideToast} />

        </div>
    )
}

export default Products;