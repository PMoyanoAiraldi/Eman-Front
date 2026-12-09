import { createSlice, createAsyncThunk } from "@reduxjs/toolkit"
import axiosInstance from '../../api/axiosInstance'


export const fetchAllProducts = createAsyncThunk(
    'adminProducts/fetchAll',
    async (_, { rejectWithValue }) => {
        try {
        const res = await axiosInstance.get('/products/all') // ← el interceptor pone el token solo
        return res.data
        } catch (error) {
        return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const createProduct = createAsyncThunk(
    'adminProducts/create',
    async (productData, { rejectWithValue }) => {
        try {
        const res = await axiosInstance.post('/products', productData)
        return res.data
        } catch (error) {
        return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const deleteProductVariant = createAsyncThunk(
    'adminProducts/deleteVariant',
    async (variantId, { rejectWithValue }) => {
        try {
            await axiosInstance.delete(`/product_variants/${variantId}`)
            return variantId
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error al eliminar la variante')
        }
    }
)

export const createProductVariant = createAsyncThunk(
    'adminProducts/createVariant',
    async ({ productId, sizeId, colorId, stock }, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.post('/product_variants', { productId, sizeId, colorId, stock })
            return res.data
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const updateProduct = createAsyncThunk(
    'adminProducts/update',
    async ({ id, data }, { rejectWithValue }) => {
        try {
        const res = await axiosInstance.put(`/products/${id}`, data)
        return res.data
        } catch (error) {
        return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const toggleProductState = createAsyncThunk(
    'adminProducts/toggleState',
    async ({ id, state }, { rejectWithValue }) => {
        try {
        const res = await axiosInstance.patch(`/products/${id}/state`, { state })
        return res.data
        } catch (error) {
        return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const toggleVariantState = createAsyncThunk(
    'adminProducts/toggleVariantState',
    async ({ id, state }, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.patch(`/product_variants/${id}/state`, { state })
            return res.data
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error al cambiar el estado de la variante')
        }
    }
)

export const updateVariantStock = createAsyncThunk(
    'adminProducts/updateVariantStock',
    async ({ id, stock }, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.patch(`/product_variants/${id}/stock`, { stock })
            return res.data
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

// Imágenes
export const addProductImage = createAsyncThunk(
    'adminProducts/addImage',
    async ({ productId, file }, { rejectWithValue }) => {
        try {
            const formData = new FormData()
            formData.append('file', file)
            const res = await axiosInstance.post(`/images/${productId}`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            })
            return res.data
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const replaceProductImage = createAsyncThunk(
    'adminProducts/replaceImage',
    async ({ imageId, file }, { rejectWithValue }) => {
        try {
            const formData = new FormData()
            formData.append('file', file)
            const res = await axiosInstance.patch(`/images/${imageId}/replace`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            })
            return { imageId, imgUrl: res.data.imgUrl }
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const deleteProductImage = createAsyncThunk(
    'adminProducts/deleteImage',
    async (imageId, { rejectWithValue }) => {
        try {
            await axiosInstance.delete(`/images/${imageId}`)
            return imageId
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const setPrimaryImage = createAsyncThunk(
    'adminProducts/setPrimaryImage',
    async (imageId, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.patch(`/images/${imageId}/primary`)
            return res.data
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error')
        }
    }
)

export const publishProduct = createAsyncThunk(
    'adminProducts/publish',
    async (id, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.patch(`/products/${id}/publish`)
            return res.data
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error al publicar')
        }
    }
)

export const deleteDraftProduct = createAsyncThunk(
    'adminProducts/deleteDraft',
    async (id, { rejectWithValue }) => {
        try {
            await axiosInstance.delete(`/products/${id}`)
            return id
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Error al eliminar')
        }
    }
)

const findVariant = (state, id) => {
    for (const p of state.products) {
        const v = p.variants?.find(v => v.id === id)
        if (v) return v
    }
}

const initialState = {
    products: [],
    loading: false,
    error: null
}

const adminProductsSlice = createSlice({
    name: "adminProducts",
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
        .addCase(fetchAllProducts.pending, (state) => { state.loading = true; state.error = null })
        .addCase(fetchAllProducts.fulfilled, (state, action) => { state.loading = false; state.products = action.payload }) //guarda todos los productos
        .addCase(fetchAllProducts.rejected, (state, action) => { state.loading = false; state.error = action.payload }) //muestra el error

        .addCase(createProduct.fulfilled, (state, action) => { state.products.unshift(action.payload) })// agrega al inicio de la lista (más reciente primero)

        .addCase(updateProduct.fulfilled, (state, action) => {
            const index = state.products.findIndex(p => p.id === action.payload.id)
            if (index !== -1) state.products[index] = action.payload // reemplaza el producto modificado
        })

        .addCase(toggleProductState.fulfilled, (state, action) => {
            const index = state.products.findIndex(p => p.id === action.payload.id)
            if (index !== -1) state.products[index] = action.payload // actualiza el estado del producto
        })

        .addCase(publishProduct.fulfilled, (state, action) => {
            const index = state.products.findIndex(p => p.id === action.payload.id)
            if (index !== -1) state.products[index] = action.payload
        })

        .addCase(deleteDraftProduct.fulfilled, (state, action) => {
            state.products = state.products.filter(p => p.id !== action.payload)
        })

        // ── Variantes ──
        .addCase(createProductVariant.fulfilled, (state, action) => {
            const product = state.products.find(p => p.id === action.meta.arg.productId) //encuentro el producto → le agrego la variante
            if (!product) return

            product.variants ??= [] //si no existe la lista, la crea vacía

            const i = product.variants.findIndex(v => v.id === action.payload.id)
            if (i === -1) product.variants.push(action.payload)
            else product.variants[i] = { ...product.variants[i], ...action.payload } // reactivó una oculta
        })

        .addCase(toggleVariantState.fulfilled, (state, action) => {
            const variant = findVariant(state, action.payload.id)
            if (variant) variant.state = action.payload.state
        })

        .addCase(updateVariantStock.fulfilled, (state, action) => {
            const variant = findVariant(state, action.payload.id)
            if (variant) variant.stock = action.payload.stock
        })
    }
})

export default adminProductsSlice.reducer