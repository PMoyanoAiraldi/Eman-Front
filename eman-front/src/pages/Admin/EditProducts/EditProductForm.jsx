import { useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Trash2, Star, Upload } from 'lucide-react'
import {
    updateProduct,
    addProductImage,
    replaceProductImage,
    deleteProductImage,
    setPrimaryImage,
    fetchAllProducts,
    publishProduct
} from '../../../redux/admin/adminProductsReducer'
import { validateProductField, validateProductForm, isFormValid, REQUIRED_PRODUCT_FIELDS } from '../../../utils/productValidators'
import { getMissingFields } from '../../../utils/productValidation'
import { useToast } from '../../../hooks/useToast'
import Toast from '../../../components/Toast/Toast'
import axiosInstance from '../../../api/axiosInstance'
import ConfirmModal from '../../../components/ConfirmModal/ConfirmModal'
import { GENDER_OPTIONS } from '../../../constants/gender'; 
import VariantsCard from './VariantsCard'
import styles from './EditProducts.module.css'


const BOX_FIELDS = ['heightCm', 'widthCm', 'lengthCm']

const boxFieldError = (value) => {
    if (value === '' || value == null) return 'Obligatorio para calzado'
    const n = Number(value)
    if (!Number.isInteger(n) || n < 1 || n > 150) return 'Entero entre 1 y 150'
    return ''
}

// Este componente recibe el producto garantizado como prop
// No tiene que lidiar con loading ni con producto null
const EditProductForm = ({ product }) => {
    const dispatch = useDispatch()
    const navigate = useNavigate()
    const { toast, showToast, hideToast } = useToast()
    const { products: allProducts } = useSelector(state => state.adminProducts)
    

    useEffect(() => {
        if (allProducts.length === 0) {
            dispatch(fetchAllProducts())
        }
    }, [dispatch, allProducts.length])


    // El form se inicializa directamente con el producto — sin useEffect
    const [form, setForm] = useState({
        name: product.name || '',
        description: product.description || '',
        price: product.price || '',
        gender: product.gender || '',
        weightGrams: product.weightGrams || '', 
        heightCm: product.heightCm ?? '',
        widthCm: product.widthCm ?? '',
        lengthCm: product.lengthCm ?? '',
        isFeatured: product.isFeatured || false,
        brandId: product.brand?.id || '',
        categoryId: product.category?.id || '',
        subcategoryId: product.subcategory?.id || '',
        productTypeId: product.productType?.id || '',
    })

    const [images, setImages] = useState(product.images || [])
    const [brands, setBrands] = useState([])
    const [categories, setCategories] = useState([])
    const [subCategories, setSubCategories] = useState([])
    const [productTypes, setProductTypes] = useState([])
    const [savingData, setSavingData] = useState(false)
    const [uploadingImage, setUploadingImage] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(null) // guarda el imageId a eliminar
    const [errors, setErrors] = useState({})
    const [touched, setTouched] = useState({})
    const variants = useSelector(state =>
        state.adminProducts.products.find(p => p.id === product.id)?.variants ?? []
    )

    const selectedCategory = categories.find(c => c.id === form.categoryId)
    const isBox = selectedCategory?.packaging === 'CAJA'

    const missing = product.isDraft
    ? getMissingFields({
        images, variants,
        price: form.price,
        weightGrams: form.weightGrams,
        category: selectedCategory,
        heightCm: form.heightCm, widthCm: form.widthCm, lengthCm: form.lengthCm,
    })
    : []

    const fieldError = (name, value) =>
    BOX_FIELDS.includes(name)
        ? (isBox ? boxFieldError(value) : '')
        : validateProductField(name, value)

    // Cargar selects — estos sí van en useEffect porque son datos externos
    useEffect(() => {
        axiosInstance.get('/categories').then(r => setCategories(r.data)).catch(() => {})
        axiosInstance.get('/sub_categories').then(r => setSubCategories(r.data)).catch(() => {})
        axiosInstance.get('/product_types').then(r => setProductTypes(r.data)).catch(() => {})
        axiosInstance.get('/brands').then(r => setBrands(r.data)).catch(() => {})
    }, [])

    const FEATURED_LIMIT = 4

    const featuredCount = allProducts.filter(
        p => p.isFeatured && p.state && !p.isDraft && p.id !== product.id
    ).length

    const handleFeaturedChange = (e) => {
        const checked = e.target.checked

        if (checked && featuredCount >= FEATURED_LIMIT) {
            showToast(`Ya tenés ${FEATURED_LIMIT} productos destacados. Destildá uno para agregar este.`, 'error')
            return
        }

        setForm(prev => ({ ...prev, isFeatured: checked }))
    }

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target
        const newValue = type === 'checkbox' ? checked : value
        setForm(prev => ({ ...prev, [name]: newValue }))

        if (touched[name]) {
            setErrors(prev => ({ ...prev, [name]: fieldError(name, newValue) }))
        }
    }

    const handleBlur = (e) => {
        const { name, value } = e.target
        setTouched(prev => ({ ...prev, [name]: true }))
        setErrors(prev => ({ ...prev, [name]: fieldError(name, value) }))
    }

    const handleCategoryChange = (e) => {
        const value = e.target.value
        setForm(prev => ({ ...prev, categoryId: value, subcategoryId: '' }))
        setTouched(prev => ({ ...prev, categoryId: true }))
        setErrors(prev => ({ 
            ...prev, 
            categoryId: validateProductField('categoryId', value),
            heightCm: '',
            widthCm: '',
            lengthCm: '',
        }))
    }

    // Valida y guarda. Devuelve el producto guardado, o null si hubo error
    const saveData = async () => {
        const boxErrors = isBox
        ? Object.fromEntries(
            BOX_FIELDS
                .map(k => [k, boxFieldError(form[k])])
                .filter(([, err]) => err)
        )
        : {}
        const validationErrors = { ...validateProductForm(form), ...boxErrors }

        setErrors(validationErrors)
        setTouched(prev => ({
        ...prev,
        ...REQUIRED_PRODUCT_FIELDS.reduce((acc, f) => ({ ...acc, [f]: true }), {}),
        ...Object.keys(validationErrors).reduce((acc, f) => ({ ...acc, [f]: true }), {}),
    }))

        if (!isFormValid(validationErrors)) {
            showToast('Hay campos con errores. Revisalos para continuar', 'error')

            // Llevar al usuario al primer campo con error
            const firstErrorField = Object.keys(validationErrors)[0]
            document.querySelector(`[name="${firstErrorField}"]`)?.focus()
            return null
        }

            const payload = {
                ...form,
                price: Number(form.price),
                weightGrams: Number(form.weightGrams),
                heightCm: isBox ? Number(form.heightCm) : null,
                widthCm:  isBox ? Number(form.widthCm)  : null,
                lengthCm: isBox ? Number(form.lengthCm) : null,
                brandId: form.brandId || null,
                productTypeId: form.productTypeId || null,
            }

            try {
                return await dispatch(updateProduct({ id: product.id, data: payload })).unwrap()
        } catch (err) {
            showToast(typeof err === 'string' ? err : 'Error al actualizar el producto', 'error')
            return null
        }
    }

    // Botón "Guardar cambios" (producto publicado) y "Guardar borrador"
    const handleSaveData = async () => {
        setSavingData(true)
        const saved = await saveData()
        setSavingData(false)
        if (saved) showToast(product.isDraft ? 'Borrador guardado' : 'Producto actualizado correctamente')
    }

    // Botón "Guardar y publicar"
    const handleSaveAndPublish = async () => {
        setSavingData(true)
        try {
            const saved = await saveData()
            if (!saved) return

            const missing = getMissingFields(saved)
            if (missing.length > 0) {
                showToast(`Guardamos los cambios, pero para publicar falta: ${missing.join(', ')}`, 'error')
                return
            }

            await dispatch(publishProduct(product.id)).unwrap()
            showToast('Producto publicado correctamente')
            setTimeout(() => navigate('/admin/products'), 900) // deja ver el toast antes de salir
        } catch (err) {
            showToast(typeof err === 'string' ? err : err?.message || 'No se pudo publicar', 'error')
        } finally {
            setSavingData(false)
        }
    }

    const handleAddImage = async (e) => {
        const file = e.target.files[0]
        if (!file) return
        setUploadingImage(true)
        try {
            const result = await dispatch(addProductImage({ productId: product.id, file })).unwrap()
            setImages(prev => [...prev, result])
            showToast('Imagen agregada correctamente')
        } catch (err) {
            showToast(err || 'Error al agregar la imagen', 'error')
        } finally {
            setUploadingImage(false)
            e.target.value = ''
        }
    }

    const handleReplaceImage = async (imageId, e) => {
        const file = e.target.files[0]
        if (!file) return
        try {
            const result = await dispatch(replaceProductImage({ imageId, file })).unwrap()
            setImages(prev => prev.map(img =>
                img.id === imageId ? { ...img, url: result.imgUrl } : img
            ))
            showToast('Imagen reemplazada correctamente')
        } catch (err) {
            showToast(err || 'Error al reemplazar la imagen', 'error')
        } finally {
            e.target.value = ''
        }
    }

    const handleDeleteImage = async () => {
        if (!confirmDelete) return
        try {
            await dispatch(deleteProductImage(confirmDelete)).unwrap()
            setImages(prev => prev.filter(img => img.id !== confirmDelete))
            showToast('Imagen eliminada')
        } catch (err) {
            showToast(err || 'Error al eliminar la imagen', 'error')
        } finally {
        setConfirmDelete(null)
        }
    }

    const handleSetPrimary = async (imageId) => {
        try {
            await dispatch(setPrimaryImage(imageId)).unwrap()
            setImages(prev => prev.map(img => ({
                ...img,
                isPrimary: img.id === imageId
            })))
            showToast('Imagen principal actualizada')
        } catch (err) {
            showToast(err || 'Error al actualizar imagen principal', 'error')
        }
    }

    

    return (
        <div className={styles.page}>
            <div className={styles.topBar}>
                <button className={styles.backBtn} onClick={() => navigate('/admin/products')}>
                    <ArrowLeft size={16} strokeWidth={1.5} />
                    Volver a productos
                </button>
            </div>

            <div className={styles.header}>
                <h1 className={styles.title}>Editar producto</h1>
                <p className={styles.subtitle}>{product.name}</p>
            </div>

            <div className={styles.grid}>
                {/* SECCIÓN: Datos del producto */}
                <section className={styles.card}>
                    <p className={styles.sectionLabel}>Datos del producto</p>

                    <div className={styles.field}>
                        <label className={styles.label}>NOMBRE</label>
                        <input className={`${styles.input} ${touched.name && errors.name ? styles.inputError : ''}`} name="name" value={form.name} onChange={handleChange} onBlur={handleBlur}/>
                        {touched.name && errors.name && <span className={styles.fieldError}>{errors.name}</span>}
                    </div>

                    <div className={styles.field}>
                        <label className={styles.label}>DESCRIPCIÓN</label>
                        <textarea className={`${styles.textarea} ${touched.description && errors.description ? styles.inputError : ''}`} name="description" value={form.description} onChange={handleChange} onBlur={handleBlur} rows={3} />
                    {touched.description && errors.description && <span className={styles.fieldError}>{errors.description}</span>}
                    </div>

                    <div className={styles.row}>
                        <div className={styles.field}>
                            <label className={styles.label}>CATEGORÍA</label>
                            <select
                                className={`${styles.input} ${touched.categoryId && errors.categoryId ? styles.inputError : ''}`}
                                name="categoryId"
                                value={form.categoryId}
                                onChange={handleCategoryChange}
                                onBlur={handleBlur}
                            >
                                <option value="">Seleccioná</option>
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            {touched.categoryId && errors.categoryId && <span className={styles.fieldError}>{errors.categoryId}</span>}
                        </div>

                        <div className={styles.field}>
                            <label className={styles.label}>SUBCATEGORÍA</label>
                            <select
                                className={`${styles.input} ${touched.subcategoryId && errors.subcategoryId ? styles.inputError : ''}`}
                                name="subcategoryId"
                                value={form.subcategoryId}
                                onChange={handleChange}
                                onBlur={handleBlur}
                            >
                                <option value="">Seleccioná</option>
                                {subCategories.filter(s => s.state && s.category?.id === form.categoryId).map(s => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                ))}
                            </select>
                                {!form.categoryId && (
                                <span className={styles.hintText}>Elegí una categoría primero</span>
                            )}
                            {touched.subcategoryId && errors.subcategoryId && <span className={styles.fieldError}>{errors.subcategoryId}</span>}
                        </div>
                    </div>


                    <div className={`${styles.row} ${styles.rowThree}`}>
                        <div className={styles.field}>
                            <label className={styles.label}>PRECIO</label>
                            <input 
                            className={`${styles.input} ${touched.price && errors.price ? styles.inputError : ''}`} 
                                name="price" 
                                type="number" 
                                value={form.price} 
                                onChange={handleChange} 
                                onBlur={handleBlur} 
                                onWheel={e => e.currentTarget.blur()}   
                            />
                        {touched.price && errors.price && <span className={styles.fieldError}>{errors.price}</span>}
                        </div>

                        <div className={styles.field}>
                            <label className={styles.label}>{isBox ? 'PESO CON CAJA (g)' : 'PESO (g)'}</label>
                            <input
                                className={`${styles.input} ${touched.weightGrams && errors.weightGrams ? styles.inputError : ''}`}
                                name="weightGrams"
                                type="number"
                                min="1"
                                max="25000"
                                value={form.weightGrams}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                onWheel={e => e.currentTarget.blur()}
                            />
                            {touched.weightGrams && errors.weightGrams && <span className={styles.fieldError}>{errors.weightGrams}</span>}
                        <span className={styles.hintText}>
                            {isBox ? 'Pesá el par adentro de su caja, tal como se envía.'
                                : 'Peso de la prenda, sin bolsa.'}
                        </span>
                        </div>

                        <div className={styles.field}>
                            <label className={styles.label}>GÉNERO</label>
                            <select className={`${styles.input} ${touched.gender && errors.gender ? styles.inputError : ''}`}
                                    name="gender"
                                    value={form.gender}
                                    onChange={handleChange}
                                    onBlur={handleBlur}>
                                <option value="">Seleccioná</option>
                                {GENDER_OPTIONS.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                            {touched.gender && errors.gender && <span className={styles.fieldError}>{errors.gender}</span>}
                        </div>
                    </div>

                    
                    {isBox && (
                        <div className={`${styles.row} ${styles.rowThree}`}>
                            {[
                                ['heightCm', 'ALTO (cm)'],
                                ['widthCm', 'ANCHO (cm)'],
                                ['lengthCm', 'LARGO (cm)'],
                            ].map(([name, label]) => (
                                <div className={styles.field} key={name}>
                                    <label className={styles.label}>{label}</label>
                                    <input
                                        className={`${styles.input} ${touched[name] && errors[name] ? styles.inputError : ''}`}
                                        name={name}
                                        type="number"
                                        min="1"
                                        max="150"
                                        value={form[name]}
                                        onChange={handleChange}
                                        onBlur={handleBlur}
                                        onWheel={e => e.currentTarget.blur()}
                                    />
                                    {touched[name] && errors[name] && <span className={styles.fieldError}>{errors[name]}</span>}
                                </div>
                            ))}
                            <span className={styles.hintText}>Medidas de la caja con la que se envía.</span>
                        </div>
                    )}




                    <div className={styles.row}>
                        <div className={styles.field}>
                            <label className={styles.label}>MARCA</label>
                                <select className={`${styles.input} ${touched.brandId && errors.brandId ? styles.inputError : ''}`}
                                    name="brandId"
                                    value={form.brandId}
                                    onChange={handleChange}
                                    onBlur={handleBlur}>
                                    <option value="">Sin marca</option>
                                    {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                </select>
                                {touched.brandId && errors.brandId && <span className={styles.fieldError}>{errors.brandId}</span>}
                            </div>

                        <div className={styles.field}>
                            <label className={styles.label}>TIPO DE PRODUCTO</label>
                            <select className={`${styles.input} ${touched.productTypeId && errors.productTypeId ? styles.inputError : ''}`}
                                    name="productTypeId" 
                                    value={form.productTypeId} 
                                    onChange={handleChange}
                                    onBlur={handleBlur}
                                    >
                                <option value="">Sin tipo</option>
                                {productTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                            </select>
                            {touched.productTypeId && errors.productTypeId && <span className={styles.fieldError}>{errors.productTypeId}</span>}
                            </div>
                        </div>

                        <div className={styles.field}>
                            <label className={styles.label}>DESTACADO</label>
                            <div className={styles.featuredRow}>
                            <label className={styles.checkboxLabel}>
                                <input
                                    type="checkbox"
                                    name="isFeatured"
                                    checked={form.isFeatured}
                                    onChange={handleFeaturedChange}
                                    className={styles.checkbox}
                                />
                                Mostrar en destacados
                            </label>
                            <span className={styles.featuredCount}>
                                {featuredCount + (form.isFeatured ? 1 : 0)}/{FEATURED_LIMIT} destacados en uso
                            </span>
                        </div>
                    </div>

                    {product.isDraft ? (
                        <>
                            <p className={missing.length ? styles.missingNote : styles.readyNote}>
                                {missing.length ? `Para publicar falta: ${missing.join(', ')}` : 'Todo listo para publicar'}
                            </p>
                    
                        <div className={styles.saveRow}>
                            <button
                                className={styles.saveBtnSecondary}
                                onClick={handleSaveData}
                                disabled={savingData || categories.length === 0}
                            >
                                {savingData ? 'Guardando...' : 'Guardar borrador'}
                            </button>
                            <button
                                className={styles.saveBtn}
                                onClick={handleSaveAndPublish}
                                disabled={savingData || categories.length === 0}
                            >
                                {savingData ? 'Guardando...' : 'Guardar y publicar'}
                            </button>
                        </div>
                        </>
                    ) : (

                    <button className={styles.saveBtn} onClick={handleSaveData} disabled={savingData || categories.length === 0}>
                        {savingData ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                    
                    )}
                    
                </section>

                {/* SECCIÓN: Imágenes + variantes */}
                <div className={styles.column}>
                <section className={styles.card}>
                    <p className={styles.sectionLabel}>Imágenes del producto</p>

                    <div className={styles.imagesGrid}>
                        {images.map(img => (
                            <div key={img.id} className={`${styles.imageCard} ${img.isPrimary ? styles.imageCardPrimary : ''}`}>
                                <img src={img.url} alt="producto" className={styles.image} />

                                {img.isPrimary && <span className={styles.primaryBadge}>Principal</span>}

                                <div className={styles.imageActions}>
                                    {!img.isPrimary && (
                                        <button className={styles.imageBtn} onClick={() => handleSetPrimary(img.id)} aria-label="Marcar como principal">
                                            <Star size={14} strokeWidth={1.5} />
                                        </button>
                                    )}
                                    <label className={styles.imageBtn} aria-label="Reemplazar imagen">
                                        <Upload size={14} strokeWidth={1.5} />
                                        <input type="file" accept="image/*" className={styles.fileInputHidden} onChange={e => handleReplaceImage(img.id, e)} />
                                    </label>
                                    <button className={`${styles.imageBtn} ${styles.imageBtnDelete}`} onClick={() => setConfirmDelete(img.id)} aria-label="Eliminar imagen">
                                        <Trash2 size={14} strokeWidth={1.5} />
                                    </button>
                                </div>
                            </div>
                        ))}

                        <label className={`${styles.imageCard} ${styles.addImageCard}`}>
                            {uploadingImage ? (
                                <p className={styles.uploadingText}>Subiendo...</p>
                            ) : (
                                <>
                                    <Upload size={20} strokeWidth={1.5} color="#aaa" />
                                    <span className={styles.addImageText}>Agregar imagen</span>
                                </>
                            )}
                            <input type="file" accept="image/*" className={styles.fileInputHidden} onChange={handleAddImage} disabled={uploadingImage} />
                        </label>
                    </div>
                </section>

                <VariantsCard
                    productId={product.id}
                    isBox={isBox}
                />
                </div>
            </div>
            <ConfirmModal
                isOpen={!!confirmDelete}
                title="Eliminar imagen"
                message="¿Estás segura que querés eliminar esta imagen? Esta acción no se puede deshacer."
                confirmLabel="Eliminar"
                cancelLabel="Cancelar"
                danger
                onConfirm={handleDeleteImage}
                onCancel={() => setConfirmDelete(null)}
            />              

            <Toast toast={toast} onHide={hideToast} />
        </div>
    )
}

export default EditProductForm;