// Mismo criterio que products.service.ts -> publish()
export function getMissingFields(product) {
    const missing = []

    if (!product.images || product.images.length === 0) missing.push('imagen')

    
    const activeVariants = product.variants?.filter(v => v.state) ?? []
    if (activeVariants.length === 0) {
        missing.push('variantes (talle/color)')
    } else if (!activeVariants.some(v => v.stock > 0)) {
        missing.push('stock')
    }

    if (!product.price || Number(product.price) <= 0) missing.push('precio')

    if (!product.weightGrams || product.weightGrams <= 0) missing.push('peso')

    if (
        product.category?.packaging === 'CAJA' &&
        !(product.heightCm && product.widthCm && product.lengthCm)
    ) {
        missing.push('medidas de la caja')
    }   

    return missing
}