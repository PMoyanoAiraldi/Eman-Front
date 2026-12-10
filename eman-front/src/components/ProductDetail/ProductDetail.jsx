import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { fetchProductById, clearSelectedProduct } from "../../redux/slices/productsReducer";
import { addItem, openCart } from "../../redux/slices/cartReducer";
import axiosInstance from "../../api/axiosInstance";
import { useToast } from "../../hooks/useToast"; 
import Toast from "../Toast/Toast"; 
import Breadcrumb from "../Breadcrumb/Breadcrumb";
import styles from "./ProductDetail.module.css";


export default function ProductDetail() {
    const { id } = useParams();
    const dispatch = useDispatch();
    
    const { selectedProduct: product, loadingProduct: loading, error } = useSelector(
        (state) => state.products
    );
    
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [selectedColor, setSelectedColor] = useState(null);
    const [selectedSize, setSelectedSize]   = useState(null);
    const [quantity, setQuantity]           = useState(1);
    const [added, setAdded]                 = useState(false);
    const { items } = useSelector(state => state.cart)

    const { toast, showToast, hideToast } = useToast();
    
    useEffect(() => {
        dispatch(fetchProductById(id));
        return () => dispatch(clearSelectedProduct());
    }, [id, dispatch]);



    if (loading) return <div className={styles.status}>Cargando producto...</div>;
    if (error)   return <div className={`${styles.status} ${styles.error}`}>{error}</div>;
    if (!product) return null;

    const sinVariantes = !product.variants || product.variants.length === 0;
    const sinStockTotal = sinVariantes || product.variants.every(v => v.stock <= 0);
    
    const discount =
        product.originalPrice && product.originalPrice > product.price
        ? Math.round((1 - product.price / product.originalPrice) * 100)
        : null;

    // Deriva colores únicos de las variantes
    const colors = product.variants
        ? [...new Map(product.variants.map(v => [v.color.id, v.color])).values()]
        : [];

        
    // Deriva talles únicos de las variantes
    const sizes = product.variants
        ? [...new Map(product.variants.map(v => [v.size.id, v.size])).values()]
        : [];

        
    const activeColor = selectedColor ?? colors[0] ?? null;

    
    // Devuelve el stock para la variante seleccionada (color + talle)
    // Estructura esperada: product.variants = [{ colorName, size, stock }]
    const getStock = (size) => {
        if (!activeColor || !product.variants) return 0;
        const variant = product.variants.find(
        (v) => v.color.id === activeColor.id && v.size.id === size.id
        );
        return variant?.stock ?? 0;
    };

    const selectedStock = selectedSize ? getStock(selectedSize) : null;

    const enCarrito = items.find(
        i => i.id === product.id && 
        i.size === selectedSize?.name && 
        i.color?.id === activeColor?.id
    )?.quantity ?? 0

    const stockDisponible = (selectedStock ?? 0) - enCarrito
    const todoEnCarrito = !!selectedSize && selectedStock > 0 && stockDisponible <= 0;

    const colorSinStock = sizes.length > 0 && sizes.every((size) => getStock(size) === 0);
    
    const colorTieneStock = (color) =>
        product.variants.some((v) => v.color.id === color.id && v.stock > 0);
    
    const stockLabel = () => {
        if (!selectedSize) return { text: "Seleccioná un talle", cls: styles.stockNeutral };
        if (selectedStock === 0)  return { text: "Sin stock", cls: styles.stockOut  };
        if (stockDisponible <= 0) return { text: "Ya tenés todas las unidades disponibles en tu carrito", cls: styles.stockLow };
        if (stockDisponible === 1) return { text: "Última unidad", cls: styles.stockLow };
        if (stockDisponible <= 3)   return { text: `Últimas ${stockDisponible} unidades`, cls: styles.stockLow  };
        return { text: `${stockDisponible} disponibles`, cls: styles.stockHigh };
    };
    
    const handleColorSelect = (color) => {
        setSelectedColor(color);
        setSelectedSize(null); // resetea talle al cambiar color
        setQuantity(1);
    };

    

    const handleAddToCart = async () => {
    if (!selectedSize) return;

    const selectedVariant = product.variants?.find(
        v => v.color.id === activeColor?.id && v.size.id === selectedSize?.id
    )

    // Revalidamos el stock real antes de agregar — el que tenemos en pantalla
    // puede estar desactualizado si pasó tiempo desde que se cargó la página
    let stockReal = stockDisponible;
    try {
        const res = await axiosInstance.get(`/product_variants/${product.id}`);
        const variantActual = res.data.find(v => v.id === selectedVariant?.id);

        if (!variantActual) {
            showToast("Esta variante ya no está disponible", "error");
            dispatch(fetchProductById(id)); // refresca la pantalla con los datos nuevos
            return;
        }

        stockReal = variantActual.stock - enCarrito;
    } catch (error) {
        console.error("No se pudo revalidar el stock, se usa el valor en pantalla", error);
    }
    
    if (quantity > stockReal) {
        showToast("No hay stock suficiente para esa cantidad", "error");
        return;
    }

    dispatch(
        addItem({
            product: {
            id:    product.id,
            variantId: selectedVariant?.id ?? null,
            name:  product.name,
            price: product.price,
            image: product.images?.[0]?.url ?? null,
            color: activeColor,
            stock: stockDisponible,
            },
            size:     selectedSize.name,
            quantity,
        })
    );
    dispatch(openCart());
    setQuantity(1) // ← resetear a 1 después de agregar
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
};
    const { text: stockText, cls: stockCls } = stockLabel();



return (
    <div className={styles.page}>

    <Toast toast={toast} onHide={hideToast} />
    <Breadcrumb items={[
            { label: 'Inicio', path: '/' },
            { label: product.category?.name, path: `/${product.category?.name?.toLowerCase()}` },
            { label: product.subcategory?.name, path: `/${product.category?.name?.toLowerCase()}?sub=${product.subcategory?.id}` },
            { label: product.name }, // sin path = último, no clickeable
        ]} />
    <div className={styles.wrapper}>
      {/* ── Galería ── */}
        <div className={styles.gallery}>
            <div className={styles.thumbs}>
            {product.images?.map((img, i) => (
                <button
                key={i}
                className={`${styles.thumb} ${i === activeImageIndex ? styles.thumbActive : ""}`}
                onClick={() => setActiveImageIndex(i)}
                aria-label={`Ver imagen ${i + 1}`}
                >
                <img src={img.url} alt={`${product.name} vista ${i + 1}`} />
                </button>
            ))}
            </div>
    
            <div className={styles.mainImageWrap}>
            {discount && <span className={styles.badge}>−{discount}%</span>}
            <img
                className={styles.mainImage}
                src={product.images?.[activeImageIndex]?.url}
                alt={product.name}
            />
            </div>
        </div>

        {/* ── Info ── */}
        <div className={styles.info}>
        {product.brand && <p className={styles.brand}>{product.brand?.name ?? product.brand}</p>}
        <h1 className={styles.name}>{product.name}</h1>

        {/* Descripción */}
            {product.description && (
            <div className={styles.section}>
                <p className={styles.sectionLabel}>Descripción</p>
                <p className={styles.description}>{product.description}</p>
            </div>
            )}


        {/* Precio */}
        <div className={styles.priceRow}>
            <span className={styles.price}>
                ${Number(product.price).toLocaleString("es-AR")}
            </span>
            {discount && (
                <>
                <span className={styles.priceOld}>
                    ${Number(product.originalPrice).toLocaleString("es-AR")}
                </span>
                <span className={styles.discountBadge}>−{discount}%</span>
                </>
            )}
            </div>

        <hr className={styles.divider} />

        {/* Colores */}
        {colors?.length > 0 && (
            <div className={styles.section}>
                <p className={styles.sectionLabel}>
                Color — <span className={styles.sectionValue}>{activeColor?.name}</span>
                </p>
                <div className={styles.colors}>
                {colors.map((color) => {
                        const sinStock = !colorTieneStock(color);
                        return (
                            <button
                                key={color.id}
                                className={`${styles.colorBtn} ${
                                    activeColor?.id === color.id ? styles.colorActive : ""
                                }`}
                                style={{ backgroundColor: color.hex }}
                                onClick={() => handleColorSelect(color)}
                                aria-label={`${color.name}${sinStock ? " sin stock" : ""}`}
                                title={sinStock ? `${color.name} (sin stock)` : color.name}
                            />
                        );
                    })}
                </div>

                {colorSinStock && !sinStockTotal && (
                    <div className={`${styles.stock} ${styles.stockOut}`}>
                        <span className={styles.stockDot} />
                        <span>Sin stock en este color</span>
                    </div>
                )}
            </div>
        )}

        {/* Talles */}
        {sizes?.length > 0 && (
            <div className={styles.section}>
                <p className={styles.sectionLabel}>Talle</p>
                <div className={styles.sizes}>
                {sizes.map((size) => {
                    const stock = getStock(size);
                    const isOut = stock === 0;
                    return (
                    <button
                        key={size.id}
                        className={`${styles.sizeBtn} ${
                        selectedSize?.id === size.id ? styles.sizeBtnActive : ""
                        } ${isOut ? styles.sizeBtnOut : ""}`}
                            onClick={() =>{
                            if (!isOut) {
                                setSelectedSize(size);
                                setQuantity(1);
                            }
                        }}
                        disabled={isOut}
                        aria-label={`Talle ${size.name}${isOut ? " sin stock" : ""}`}
                    >
                        {size.name}
                    </button>
                    );
                })}
                </div>
                {!colorSinStock && (
                <div className={`${styles.stock} ${stockCls}`}>
                    <span className={styles.stockDot} />
                    <span>{stockText}</span>
                </div>
                )}
            </div>
        )}

        {sinStockTotal && (
            <div className={`${styles.stock} ${styles.stockOut}`}>
                <span className={styles.stockDot} />
                <span>Sin stock</span>
            </div>
        )}

        <hr className={styles.divider} />

        {/* Cantidad */}
        <div className={styles.qtyRow}>
            <p className={styles.sectionLabel}>Cantidad</p>
            <div className={styles.qty}>
                <button
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={sinStockTotal}
                aria-label="Restar cantidad"
                >
                −
                </button>
                <span>{quantity}</span>
                <button
                    onClick={() =>
                        setQuantity((q) => Math.min(stockDisponible, q + 1))
                    }
                    disabled={sinStockTotal || quantity >= stockDisponible}
                    aria-label="Sumar cantidad"
                    >
                +
                </button>
            </div>
            </div>

        {/* Botón agregar */}
        <button
            className={`${styles.addBtn} ${added ? styles.addBtnAdded : ""}`}
            onClick={handleAddToCart}
            disabled={sinStockTotal || !selectedSize || stockDisponible <= 0}
            >
            {added 
                ? "✓ Agregado al carrito" 
                : sinStockTotal || colorSinStock
                    ? "Sin stock"
                    : todoEnCarrito
                    ? "Ya está en tu carrito"
                    : "Agregar al carrito"}
            </button>
            {!sinStockTotal && !selectedSize && !colorSinStock &&(
                <p className={styles.helperText}>Elegí un talle para continuar</p>
            )}
    
            <hr className={styles.divider} />
    
            
        </div>
        </div>

        </div>
    );
}