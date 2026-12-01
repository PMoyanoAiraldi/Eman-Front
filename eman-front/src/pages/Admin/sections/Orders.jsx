import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { useEffect, useState, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Eye, Package, Check, Clock, Filter, Upload, } from 'lucide-react'
import { fetchAllOrders, updateOrderState, uploadInvoice, sendInvoiceManually, updateWithdrawalStatus } from '../../../redux/admin/adminOrdersReducer'
import InvoicePopover from '../../../components/InvoicePopover/InvoicePopover'
import axiosInstance from '../../../api/axiosInstance'
import ConfirmModal from '../../../components/ConfirmModal/ConfirmModal'
import styles from './Orders.module.css'

const STATE_OPTIONS = ['pendiente', 'confirmado', 'enviado', 'entregado', 'cancelado']

const STATE_LABELS = {
    pendiente:  { label: 'Pendiente',  cls: 'pending' },
    confirmado: { label: 'Confirmado', cls: 'confirmed' },
    enviado:    { label: 'Enviado',    cls: 'shipped' },
    entregado:  { label: 'Entregado',  cls: 'delivered' },
    cancelado:  { label: 'Cancelado',  cls: 'cancelled' },
}

const CANCEL_REASON_LABELS = {
    abandonada:            'No pagó a tiempo',
    rechazada:             'Pago rechazado',
    cancelada_por_cliente: 'Canceló el cliente',
    vencida_en_revision:   'Venció en revisión de MP',
    cancelada_por_admin:   'Cancelada desde el panel',
}

const SHIPPING_OPTIONS = [
    { value: 'correo_argentino', label: 'Correo Arg.' },
    { value: 'coordinado',       label: 'Coordinado' },
    { value: 'retiro_en_local',  label: 'Retiro' },
]

const LABEL_STATUS_OPTIONS = [
    { value: 'generated', label: 'Generada' },
    { value: 'pending',   label: 'Pendiente' },
    { value: 'na',        label: 'No aplica' },
]

const WITHDRAWAL_LABELS = {
    solicitado:  'Pendiente de resolver',
    reembolsado: 'Reembolsado',
    rechazado:   'Rechazado',
}

const EMAN_ADDRESS = 'Entre Ríos 1529, López'

// Dropdown de filtro por columna, tipo Excel
const ColumnFilter = ({ options, selected, onChange }) => {
    const [open, setOpen] = useState(false)
    const [position, setPosition] = useState({ top: 0, left: 0 })
    const btnRef = useRef(null)

    const toggleOpen = () => {
        if (!open && btnRef.current) {
            const rect = btnRef.current.getBoundingClientRect()
            const left = Math.max(8, Math.min(rect.left, window.innerWidth - 220))
            setPosition({ top: rect.bottom + 4, left })
        }
        setOpen(o => !o)
    }

    const toggleValue = (value) => {
        if (selected.includes(value)) {
            onChange(selected.filter(v => v !== value))
        } else {
            onChange([...selected, value])
        }
    }

    return (
        <span className={styles.filterWrapper}>
            <button
                ref={btnRef}
                type="button"
                className={`${styles.filterBtn} ${selected.length ? styles.filterActive : ''}`}
                onClick={toggleOpen}
            >
                <Filter size={12} strokeWidth={2} />
            </button>
            {open && (
                <>
                    <div className={styles.filterBackdrop} onClick={() => setOpen(false)} />
                    <div className={styles.filterDropdown}
                        style={{ position: 'fixed', top: position.top, left: position.left }}
                    >
                        {options.map(opt => (
                            <label key={opt.value} className={styles.filterOption}>
                                <input
                                    type="checkbox"
                                    checked={selected.includes(opt.value)}
                                    onChange={() => toggleValue(opt.value)}
                                />
                                {opt.label}
                            </label>
                        ))}
                        {selected.length > 0 && (
                            <button
                                type="button"
                                className={styles.filterClear}
                                onClick={() => onChange([])}
                            >
                                Limpiar
                            </button>
                        )}
                    </div>
                </>
            )}
        </span>
    )
}

const DateRangeFilter = ({ dateFrom, dateTo, onChange }) => {
    const [open, setOpen] = useState(false)
    const [position, setPosition] = useState({ top: 0, left: 0 })
    const [localFrom, setLocalFrom] = useState(dateFrom ? new Date(dateFrom) : null)
    const [localTo, setLocalTo] = useState(dateTo ? new Date(dateTo) : null)
    const btnRef = useRef(null)
    const dropdownRef = useRef(null)

    const toggleOpen = () => {
        if (!open && btnRef.current) {
            const rect = btnRef.current.getBoundingClientRect()
            const left = Math.max(8, Math.min(rect.left, window.innerWidth - 220))
            setPosition({ top: rect.bottom + 4, left })
        }
        setOpen(o => !o)
    }

    const toYMD = (date) => date ? date.toISOString().split('T')[0] : ''

    const apply = () => {
        onChange({ dateFrom: toYMD(localFrom), dateTo: toYMD(localTo) })
        setOpen(false)
    }

    const clear = () => {
        setLocalFrom(null)
        setLocalTo(null)
        onChange({ dateFrom: '', dateTo: '' })
        setOpen(false)
    }

    // Cierra el dropdown si el click fue afuera de él (backdrop),
    // pero ignora clicks dentro del propio panel o del calendario emergente
    const handleBackdropClick = (e) => {
        if (dropdownRef.current && dropdownRef.current.contains(e.target)) return
        setOpen(false)
    }

    const isActive = dateFrom || dateTo

    return (
        <span className={styles.filterWrapper}>
            <button
                ref={btnRef}
                type="button"
                className={`${styles.filterBtn} ${isActive ? styles.filterActive : ''}`}
                onClick={toggleOpen}
            >
                <Filter size={12} strokeWidth={2} />
            </button>
            {open && (
                <>
                    <div className={styles.filterBackdrop} onClick={handleBackdropClick} />
                    <div
                        ref={dropdownRef}
                        className={styles.filterDropdown}
                        style={{ position: 'fixed', top: position.top, left: position.left }}
                    >
                        <label className={styles.filterDateLabel}>
                            Desde
                            <DatePicker
                                selected={localFrom}
                                onChange={setLocalFrom}
                                dateFormat="dd/MM/yyyy"
                                placeholderText="Seleccioná"
                                locale="es"
                                className={styles.filterDateInput}
                                calendarClassName={styles.emanCalendar}
                                popperClassName={styles.emanPopper}
                                portalId="eman-datepicker-portal"
                            />
                        </label>
                        <label className={styles.filterDateLabel}>
                            Hasta
                            <DatePicker
                                selected={localTo}
                                onChange={setLocalTo}
                                dateFormat="dd/MM/yyyy"
                                placeholderText="Seleccioná"
                                locale="es"
                                className={styles.filterDateInput}
                                calendarClassName={styles.emanCalendar}
                                popperClassName={styles.emanPopper}
                                portalId="eman-datepicker-portal"
                            />
                        </label>
                        <div className={styles.filterDateActions}>
                            <button type="button" className={styles.filterClear} onClick={clear}>
                                Limpiar
                            </button>
                            <button type="button" className={styles.filterApply} onClick={apply}>
                                Aplicar
                            </button>
                        </div>
                    </div>
                </>
            )}
        </span>
    )
}


const Orders = () => {
    const dispatch = useDispatch()
    const { orders, loading, error } = useSelector(state => state.adminOrders)
    const [selectedOrder, setSelectedOrder] = useState(null)
    const [generatingLabelId, setGeneratingLabelId] = useState(false)
    const [labelError, setLabelError] = useState(null)
    const [orderToConfirm, setOrderToConfirm] = useState(null)

    // Estado pendiente para el pedido de tracking
    const [trackingRequest, setTrackingRequest] = useState(null) // { orderId, pendingState }
    const [trackingInput, setTrackingInput] = useState('')

    const [searchInput, setSearchInput] = useState('')

     // Filtros activos
    const [filters, setFilters] = useState({
        states: [],
        shippingTypes: [],
        labelStatuses: [],
        dateFrom: '',
        dateTo: '',
        search: '',
        withdrawal: false,
    })

    const [invoiceWarning, setInvoiceWarning] = useState(null) // { orderId, pendingState }
    const [uploadingInvoiceId, setUploadingInvoiceId] = useState(null)
    const [sendingInvoiceId, setSendingInvoiceId] = useState(null)
    const [confirmResendInvoice, setConfirmResendInvoice] = useState(null)
    const [withdrawalConfirm, setWithdrawalConfirm] = useState(null) // { order, status }
    const [rejectionNote, setRejectionNote] = useState('')

    const [copied, setCopied] = useState(false);

    // Debounce: espera 500ms sin tipear antes de disparar la búsqueda
    useEffect(() => {
        const timer = setTimeout(() => {
            setFilters(prev => ({ ...prev, search: searchInput.trim().replace(/^#/, '') }))
        }, 500)
        return () => clearTimeout(timer)
    }, [searchInput])

    useEffect(() => {
        dispatch(fetchAllOrders(filters))
    }, [dispatch, filters])

    const updateFilter = (key, value) => {
        setFilters(prev => ({ ...prev, [key]: value }))
    }

    const handleStateChange = (order, newState) => {
        // Solo pedimos tracking si pasa a "enviado" y es Correo Argentino
        if (newState === 'enviado' && order.shippingType === 'correo_argentino' && !order.trackingNumber) {
            setTrackingRequest({ orderId: order.id, pendingState: newState })
            setTrackingInput('')
            return
        }

        if (['enviado', 'entregado'].includes(newState) && order.invoiceStatus === 'pendiente') {
            setInvoiceWarning({ orderId: order.id, pendingState: newState })
            return
        }

        dispatch(updateOrderState({ id: order.id, state: newState }))
    }

    const confirmInvoiceWarning = () => {
        if (!invoiceWarning) return
        dispatch(updateOrderState({ id: invoiceWarning.orderId, state: invoiceWarning.pendingState }))
        setInvoiceWarning(null)
    }

    const confirmTrackingSubmit = () => {
        if (!trackingRequest) return
        dispatch(updateOrderState({
            id: trackingRequest.orderId,
            state: trackingRequest.pendingState,
            trackingNumber: trackingInput.trim() || undefined,
        }))
        setTrackingRequest(null)
        setTrackingInput('')
    }

    const requestGenerateLabel = (order) => {
        setOrderToConfirm(order)
    }

    const confirmGenerateLabel = async () => {
        const order = orderToConfirm
        setOrderToConfirm(null)
        if (!order) return

        setGeneratingLabelId(order.id)
        setLabelError(null)
        try {
            const { data } = await axiosInstance.post(`/order/${order.id}/shipping-label`)
            if (selectedOrder?.id === order.id) setSelectedOrder(data)
            dispatch(fetchAllOrders())
        } catch (err) {
            setLabelError(err.response?.data?.message || 'Error al generar la etiqueta')
        } finally {
            setGeneratingLabelId(null)
        }
    }

    const handleInvoiceUpload = async (orderId, file) => {
        if (!file) return
            setUploadingInvoiceId(orderId)
        try {
            const result = await dispatch(uploadInvoice({ id: orderId, file })).unwrap()
            if (selectedOrder?.id === orderId) setSelectedOrder(result)
        } catch (err) {
            setLabelError(err)
        } finally {
            setUploadingInvoiceId(null)
        }
    }

    const handleSendInvoice = async (orderId) => {
        setSendingInvoiceId(orderId)
        try {
            const result = await dispatch(sendInvoiceManually(orderId)).unwrap()
            if (selectedOrder?.id === orderId) setSelectedOrder(result)
        } catch (err) {
            setLabelError(err)
        } finally {
            setSendingInvoiceId(null)
            setConfirmResendInvoice(null)
        }
    }

    // Decide si hace falta confirmar o se aplica directo
const requestWithdrawalChange = (order, status) => {
    if (status === 'solicitado') {
        applyWithdrawalChange(order.id, status)
        return
    }
        setRejectionNote('')
        setWithdrawalConfirm({ order, status })
    }

    const applyWithdrawalChange = async (orderId, status, note) => {
        try {
            const result = await dispatch(updateWithdrawalStatus({ id: orderId, status, note })).unwrap()
            if (selectedOrder?.id === orderId) setSelectedOrder(result)
        } catch (err) {
            setLabelError(err)
        } finally {
            setWithdrawalConfirm(null)
            setRejectionNote('')
        }
    }

    const addressLine = (order) => {
        if (order.shippingType === 'retiro_en_local') {
            return EMAN_ADDRESS
        }
        if (order.deliveryType === 'sucursal') {
            return `${order.agencyName} — ${order.agencyAddress}, ${order.city}`
        }
        return `${order.streetName} ${order.streetNumber}${order.floor ? ` piso ${order.floor}` : ''}${order.apartment ? ` depto ${order.apartment}` : ''}, ${order.city}`
    }

    const REVENUE_STATES = ['confirmado', 'enviado', 'entregado']

    const baseOrders = filters.states.length > 0
        ? orders.filter(o => filters.states.includes(o.state))
        : orders.filter(o => REVENUE_STATES.includes(o.state))

    // el total descuenta solo lo reembolsado (una solicitud pendiente todavía no devolvió plata)
    const ordersForTotal = filters.withdrawal
        ? baseOrders
        : baseOrders.filter(o => o.withdrawalStatus !== 'reembolsado')

    const totalSum = ordersForTotal.reduce((sum, o) => sum + Number(o.total), 0)

    const totalLabel = filters.states.length > 0
        ? `Total (${filters.states.map(s => STATE_LABELS[s]?.label).join(', ')})`
        : 'Total de ventas confirmadas'

    const handleViewOrder = async (order) => {
    try {
        const { data } = await axiosInstance.get(`/order/${order.id}`)
        setSelectedOrder(data)
    } catch (err) {
        console.error('Error al traer el detalle de la orden:', err)
        setSelectedOrder(order) // fallback por si falla
    }
}

    const pendingInvoicesCount = orders.filter(
        o => o.invoiceStatus !== 'enviada' && o.state !== 'cancelado'
    ).length

    const withdrawalCount = orders.filter(
        o => o.withdrawalRequestedAt && (!o.withdrawalStatus || o.withdrawalStatus === 'solicitado')
    ).length

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(selectedOrder.id);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch (err) {
            console.error('No se pudo copiar', err);
        }
    };

    const orderSubtotal = selectedOrder?.orderDetail?.reduce(
        (sum, d) => sum + Number(d.unitPrice) * d.quantity, 0
    ) ?? 0

    return (
        <div className={styles.page}>
            <div className={styles.header}>
                <div>
                    <h1 className={styles.title}>Órdenes</h1>
                    <p className={styles.subtitle}>{orders.length} órdenes en total
                    {withdrawalCount > 0 && (
                        <button
                            type="button"
                            className={styles.withdrawalAlert}
                            onClick={() => updateFilter('withdrawal', true)}
                        > · {withdrawalCount} con arrepentimiento pendiente</button>
                    )}
                    {pendingInvoicesCount > 0 && (
                        <span className={styles.invoiceAlert}> · {pendingInvoicesCount} facturas pendientes de enviar</span>
                    )}
                    </p>

                    <label className={styles.withdrawalToggle}>
                        <input
                            type="checkbox"
                            checked={filters.withdrawal}
                            onChange={e => updateFilter('withdrawal', e.target.checked)}
                        />
                        Solo arrepentimientos
                    </label>
                </div>
                <input
                    type="text"
                    className={styles.searchInput}
                    placeholder="Buscar por nombre, email o N° de orden..."
                    value={searchInput}
                    onChange={e => setSearchInput(e.target.value)}
                />
            </div>

            {loading && <p className={styles.loading}>Cargando órdenes...</p>}
            {error && <p className={styles.error}>{error}</p>}
            {labelError && <p className={styles.error}>{labelError}</p>}

            <div className={styles.mobileFilters}>
                    <div className={styles.mobileFilterItem}>
                        <span>Fecha</span>
                        <DateRangeFilter
                            dateFrom={filters.dateFrom}
                            dateTo={filters.dateTo}
                            onChange={({ dateFrom, dateTo }) => setFilters(prev => ({ ...prev, dateFrom, dateTo }))}
                        />
                    </div>
                    <div className={styles.mobileFilterItem}>
                        <span>Envío</span>
                        <ColumnFilter options={SHIPPING_OPTIONS} selected={filters.shippingTypes} onChange={v => updateFilter('shippingTypes', v)} />
                    </div>
                    <div className={styles.mobileFilterItem}>
                        <span>Etiqueta</span>
                        <ColumnFilter options={LABEL_STATUS_OPTIONS} selected={filters.labelStatuses} onChange={v => updateFilter('labelStatuses', v)} />
                    </div>
                    <div className={styles.mobileFilterItem}>
                        <span>Estado</span>
                        <ColumnFilter
                            options={STATE_OPTIONS.map(s => ({ value: s, label: STATE_LABELS[s].label }))}
                            selected={filters.states}
                            onChange={v => updateFilter('states', v)}
                        />
                        
                    </div>
                </div>

            {!loading && (
                <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Cliente</th>
                                <th>Fecha
                                <DateRangeFilter
                                    dateFrom={filters.dateFrom}
                                    dateTo={filters.dateTo}
                                    onChange={({ dateFrom, dateTo }) => setFilters(prev => ({ ...prev, dateFrom, dateTo }))}
                                />
                                </th>
                                <th>Envío
                                <ColumnFilter
                                        options={SHIPPING_OPTIONS}
                                        selected={filters.shippingTypes}
                                        onChange={v => updateFilter('shippingTypes', v)}
                                    />                                
                                </th>
                                <th>Etiqueta
                                <ColumnFilter
                                        options={LABEL_STATUS_OPTIONS}
                                        selected={filters.labelStatuses}
                                        onChange={v => updateFilter('labelStatuses', v)}
                                    />
                                </th>
                                <th>Total</th>
                                <th>Estado
                                <ColumnFilter
                                        options={STATE_OPTIONS.map(s => ({ value: s, label: STATE_LABELS[s].label }))}
                                        selected={filters.states}
                                        onChange={v => updateFilter('states', v)}
                                    />
                                </th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map(order => {
                                const stateInfo = STATE_LABELS[order.state] || { label: order.state, cls: 'pending' }
                                const isCorreoArgentino = order.shippingType === 'correo_argentino'
                                const isGenerated = !!order.shippingImportedAt
                                const isGenerating = generatingLabelId === order.id
                                const wStatus = order.withdrawalStatus || 'solicitado'

                                return (
                                    <tr key={order.id}>
                                        <td>
                                            <p className={styles.clientName}>{order.guestName}</p>
                                            <p className={styles.clientEmail}>{order.guestEmail}</p>
                                            <p className={styles.orderRef}>#{order.id.slice(0, 8).toUpperCase()}</p>
                                        </td>
                                        <td className={styles.cell} data-label="Fecha">
                                            {new Date(order.createdAt).toLocaleDateString('es-AR')}
                                        </td>
                                        <td className={styles.cell} data-label="Envío">
                                
                                            {order.shippingType === 'correo_argentino' ? 'Correo Arg.' :
                                            order.shippingType === 'coordinado' ? 'Coordinado' : 'Retiro'}
                                        </td>

                                        <td className={styles.cell} data-label="Etiqueta">
                                            {isCorreoArgentino && order.state !== 'cancelado' ? (
                                                isGenerated ? (
                                                    <span className={styles.labelYes} title="Etiqueta generada en MiCorreo">
                                                        <Check size={14} strokeWidth={2.5} /> Generada
                                                    </span>
                                                ) : (
                                                    <span className={styles.labelNo} title="Todavía no se generó la etiqueta">
                                                        <Clock size={14} strokeWidth={1.8} /> Pendiente
                                                    </span>
                                                )
                                            ) : (
                                                <span className={styles.labelNA}>—</span>
                                            )}
                                        </td>

                                        <td className={styles.cell} data-label="Total">
                                            ${Number(order.total).toLocaleString('es-AR')}
                                        </td>
                                        <td className={styles.cell} data-label="Estado">
                                            <select
                                                className={`${styles.stateSelect} ${styles[stateInfo.cls]}`}
                                                value={order.state}
                                                onChange={e => handleStateChange(order, e.target.value)}
                                            >
                                                {STATE_OPTIONS.map(s => (
                                                    <option key={s} value={s}>
                                                        {STATE_LABELS[s]?.label || s}
                                                    </option>
                                                ))}
                                            </select>
                                            {order.withdrawalRequestedAt && (
                                                <select
                                                    className={`${styles.withdrawalSelect} ${
                                                        wStatus === 'reembolsado' ? styles.withdrawalRefunded
                                                        : wStatus === 'rechazado' ? styles.withdrawalRejected
                                                        : order.withdrawalOutOfTerm ? styles.withdrawalLate
                                                        : ''
                                                    }`}
                                                    value={wStatus}
                                                    title={`Código ${order.withdrawalCode}${order.withdrawalOutOfTerm ? ' · Fuera de plazo' : ''}`}
                                                    onChange={e => requestWithdrawalChange(order, e.target.value)}
                                                >
                                                    <option value="solicitado">Devolución pendiente</option>
                                                    <option value="reembolsado">Reembolsado</option>
                                                    <option value="rechazado">Rechazado</option>
                                                </select>
                                            )}
                                        </td>
                                        <td className={styles.cell} data-label="Acciones">
                                        <div className={styles.actions}>
                                            <button
                                                className={styles.iconBtn}
                                                onClick={() => handleViewOrder(order)}
                                                title="Ver detalle"
                                            >
                                                <Eye size={17} strokeWidth={1.5} />
                                            </button>

                                            {isCorreoArgentino && !isGenerated && (
                                            <button
                                                className={styles.iconBtn}
                                                title="Generar etiqueta"
                                                onClick={() => requestGenerateLabel(order)}
                                                disabled={isGenerating}
                                            >
                                                <Package size={17} strokeWidth={1.5} />
                                            </button>
                                        )}

                                        <InvoicePopover
                                            order={order}
                                            onUpload={handleInvoiceUpload}
                                            onRequestSend={setConfirmResendInvoice}
                                            uploading={uploadingInvoiceId === order.id}
                                            sending={sendingInvoiceId === order.id}
                                        />
                                    
                                        </div>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>

                    {orders.length === 0 && !loading && (
                        <p className={styles.empty}>No hay órdenes con esos filtros</p>
                    )}

                    {!loading && orders.length > 0 && (
            <div className={styles.tableFooter}>
                <span>{totalLabel} ({ordersForTotal.length} órdenes)</span>
                <span className={styles.tableFooterTotal}>${totalSum.toLocaleString('es-AR')}</span>
            </div>
        )}
                </div>
            )}

            {/* Modal detalle de orden */}
            {selectedOrder && (
                <div className={styles.modalOverlay} onClick={() => setSelectedOrder(null)}>
                    <div className={styles.modal} onClick={e => e.stopPropagation()}>
                        <div className={styles.modalHeader}>
                        <h2 className={styles.modalTitle}>
                            <span className={styles.modalTitle}>Detalle de orden</span>
                                <button
                                    type="button"
                                    className={styles.orderNumber}
                                    title="Click para copiar el ID completo"
                                    onClick={handleCopy}
                                >
                                    {copied ? 'Copiado' : `#${selectedOrder.id.slice(0, 8).toUpperCase()}`}
                                </button>
                        </h2>
                            <button className={styles.closeBtn} onClick={() => setSelectedOrder(null)}>✕</button>
                        </div>
                        <p className={styles.modalOrderMeta}>
                            {new Date(selectedOrder.createdAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric' })}
                            {' · '}
                            <span className={styles[`state_${STATE_LABELS[selectedOrder.state]?.cls || 'pending'}`]}>
                                {STATE_LABELS[selectedOrder.state]?.label || selectedOrder.state}
                                {selectedOrder.state === 'cancelado' && (
                                    <> · {CANCEL_REASON_LABELS[selectedOrder.cancelReason] || 'Motivo no registrado'}</>
                                )}
                            </span>
                        </p>

                        <div className={styles.modalSection}>
                            <p className={styles.modalLabel}>Cliente</p>
                            <p className={styles.modalValue}>{selectedOrder.guestName}</p>
                            <p className={styles.modalSub}>{selectedOrder.guestEmail} </p>
                            <p className={styles.modalSub}>{selectedOrder.guestPhone}</p>
                        </div>

                        <div className={styles.modalSection}>
                        <p className={styles.modalLabel}>Entrega</p>
                        <p className={styles.modalValue}>{addressLine(selectedOrder)}</p>
                        <p className={styles.modalSub}>
                            {SHIPPING_OPTIONS.find(o => o.value === selectedOrder.shippingType)?.label || selectedOrder.shippingType}
                            {selectedOrder.shippingType === 'correo_argentino' && (
                                selectedOrder.deliveryType === 'sucursal' ? ' · A sucursal' : ' · A domicilio'
                            )}
                            {selectedOrder.trackingNumber && ` · Seguimiento: ${selectedOrder.trackingNumber}`}
                        </p>
                        {selectedOrder.shippingType === 'correo_argentino' && selectedOrder.packageWeight > 0 && (
                            <p className={styles.modalSub}>
                                Paquete a preparar: {selectedOrder.packageWeight} g · alto {selectedOrder.packageHeight} × ancho {selectedOrder.packageWidth} × largo {selectedOrder.packageLength} cm
                            </p>
                        )}
                    </div>

                        <div className={styles.modalSection}>
                        <p className={styles.modalLabel}>Productos</p>
                        <div className={styles.productList}>
                            {selectedOrder.orderDetail?.map((detail, i) => (
                                <div key={i} className={styles.productRow}>
                                    <div>
                                        <p className={styles.productName}>{detail.product?.name}</p>
                                        {(detail.variant?.size || detail.variant?.color) && (
                                            <p className={styles.productVariant}>
                                                {detail.variant?.size?.name}
                                                {detail.variant?.size && detail.variant?.color ? ' · ' : ''}
                                                {detail.variant?.color?.name}
                                            </p>
                                        )}
                                    </div>
                                    <span className={styles.productQty}>x{detail.quantity}</span>
                                <span className={styles.productPrice}>
                                    ${Number(detail.unitPrice * detail.quantity).toLocaleString('es-AR')}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                    {selectedOrder.shippingCost > 0 && (
                        <>
                            <div className={styles.modalSummaryRow}>
                                <span>Subtotal</span>
                                <span>${orderSubtotal.toLocaleString('es-AR')}</span>
                            </div>
                            <div className={styles.modalSummaryRow}>
                                <span>Costo de envío</span>
                                <span>${Number(selectedOrder.shippingCost).toLocaleString('es-AR')}</span>
                            </div>
                        </>
                    )}

                    <div className={styles.modalTotal}>
                            <span>Total</span>
                            <span>${Number(selectedOrder.total).toLocaleString('es-AR')}</span>
                        </div>

                    <div className={styles.modalSection}>
                    <p className={styles.modalLabel}>Factura</p>

                    {selectedOrder.invoiceUrl ? (
                        <a href={selectedOrder.invoiceUrl} target="_blank" rel="noreferrer" className={styles.modalValue}>
                            Ver archivo actual
                        </a>
                    ) : (
                        <p className={styles.modalSub}>Todavía no se subió ningún archivo</p>
                    )}

                    {selectedOrder.invoiceStatus === 'enviada' ? (
                        <p className={styles.modalSub}>✓ Factura enviada al cliente</p>
                    ) : selectedOrder.invoiceUrl ? (
                        <p className={styles.modalSub}>Lista, todavía no se envió</p>
                    ) : null}

                    <label className={styles.uploadInvoiceBtn}>
                        <Upload size={14} />
                        {uploadingInvoiceId === selectedOrder.id
                            ? 'Subiendo...'
                            : selectedOrder.invoiceStatus === 'enviada'
                                ? 'Subir nota de crédito / reemplazo'
                                : 'Subir factura'}
                        <input
                            type="file"
                            accept="application/pdf"
                            style={{ display: 'none' }}
                            onChange={e => handleInvoiceUpload(selectedOrder.id, e.target.files[0])}
                            disabled={uploadingInvoiceId === selectedOrder.id}
                        />
                    </label>

                    {selectedOrder.invoiceUrl && selectedOrder.invoiceStatus !== 'enviada' && (
                    <button
                        className={styles.sendInvoiceBtn}
                        onClick={() => setConfirmResendInvoice(selectedOrder.id)}
                        disabled={sendingInvoiceId === selectedOrder.id}
                    >
                        {sendingInvoiceId === selectedOrder.id ? 'Enviando...' : 'Enviar por mail ahora'}
                    </button>
                )}
                </div>

                {selectedOrder.withdrawalRequestedAt && (
                    <div className={styles.modalSection}>
                        <p className={styles.modalLabel}>Arrepentimiento</p>
                        <p className={styles.modalValue}>{selectedOrder.withdrawalCode}</p>
                        <p className={styles.modalSub}>
                            Solicitado el {new Date(selectedOrder.withdrawalRequestedAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric' })}
                        </p>
                        {selectedOrder.withdrawalOutOfTerm && (
                            <p className={styles.modalSub}>⚠ Fuera del plazo de 10 días</p>
                        )}
                        {selectedOrder.withdrawalNote && (
                            <p className={styles.modalSub}>Nota del cliente: {selectedOrder.withdrawalNote}</p>
                        )}

                        <select
                            className={styles.stateSelect}
                            value={selectedOrder.withdrawalStatus || 'solicitado'}
                            onChange={e => requestWithdrawalChange(selectedOrder, e.target.value)}
                        >
                            {Object.entries(WITHDRAWAL_LABELS).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                            ))}
                        </select>
                        {selectedOrder.withdrawalResolvedAt && (
                            <p className={styles.modalSub}>
                                Resuelto el {new Date(selectedOrder.withdrawalResolvedAt).toLocaleDateString('es-AR')}
                            </p>
                        )}

                        {selectedOrder.withdrawalStatus === 'rechazado' && selectedOrder.withdrawalRejectionNote && (
                                <p className={styles.modalSub}>Motivo del rechazo: {selectedOrder.withdrawalRejectionNote}</p>
                            )}
                    </div>
                )}

                        
                    </div>
                </div>
                
            )}

            <ConfirmModal
                isOpen={!!orderToConfirm}
                title="Generar etiqueta en MiCorreo"
                message={
                    orderToConfirm
                        ? `Se va a importar este envío a MiCorreo a nombre de ${orderToConfirm.guestName} (${orderToConfirm.guestEmail} · ${orderToConfirm.guestPhone}), con destino: ${addressLine(orderToConfirm)}. Esta acción no se puede deshacer desde la app.`
                        : ''
                }
                onConfirm={confirmGenerateLabel}
                onCancel={() => setOrderToConfirm(null)}
                confirmLabel="Generar etiqueta"
                cancelLabel="Cancelar"
                danger
            />

            <ConfirmModal
                isOpen={!!trackingRequest}
                title="Marcar como enviado"
                message={
                    <>
                        <p>Pegá el número de seguimiento que te dio MiCorreo al pagar el envío. Se va a incluir en el email que recibe el cliente.</p>
                        <input
                            className={styles.trackingInput}
                            type="text"
                            placeholder="Ej: 000500076393019A3G0C701"
                            value={trackingInput}
                            onChange={e => setTrackingInput(e.target.value)}
                            autoFocus
                        />
                    </>
                }
                onConfirm={confirmTrackingSubmit}
                onCancel={() => setTrackingRequest(null)}
                confirmLabel="Confirmar envío"
                cancelLabel="Cancelar"
                confirmDisabled={!trackingInput.trim()}
            />
            <ConfirmModal
                isOpen={!!invoiceWarning}
                title="Factura pendiente"
                message="Todavía no subiste la factura de este pedido. ¿Marcar igual el estado? Vas a poder subirla y enviarla después desde el detalle."
                onConfirm={confirmInvoiceWarning}
                onCancel={() => setInvoiceWarning(null)}
                confirmLabel="Marcar igual"
                cancelLabel="Volver"
            />

            <ConfirmModal
                isOpen={!!confirmResendInvoice}
                title="Enviar factura por mail"
                message="Se le va a mandar este archivo al cliente por mail ahora mismo. ¿Confirmás?"
                onConfirm={() => handleSendInvoice(confirmResendInvoice)}
                onCancel={() => setConfirmResendInvoice(null)}
                confirmLabel="Enviar"
                cancelLabel="Cancelar"
            />

            <ConfirmModal
                isOpen={!!withdrawalConfirm}
                title={withdrawalConfirm?.status === 'reembolsado' ? 'Confirmar reembolso' : 'Rechazar arrepentimiento'}
                message={
                    withdrawalConfirm?.status === 'reembolsado'
                        ? `¿Confirmás que ya le devolviste el dinero a ${withdrawalConfirm?.order.guestName}? La orden va a dejar de contar en el total de ventas.`
                        : (
                            <>
                                <p>¿Confirmás que el arrepentimiento de {withdrawalConfirm?.order.guestName} no corresponde? Se va a cerrar el caso sin reembolso. Dejá el motivo para tener registro:</p>
                                <textarea
                                    className={styles.rejectionInput}
                                    rows={3}
                                    maxLength={500}
                                    placeholder="Ej: el producto volvió usado / pasó el plazo de 10 días"
                                    value={rejectionNote}
                                    onChange={e => setRejectionNote(e.target.value)}
                                    autoFocus
                                />
                            </>
                        )
                }
                onConfirm={() => applyWithdrawalChange(
                    withdrawalConfirm.order.id,
                    withdrawalConfirm.status,
                    withdrawalConfirm.status === 'rechazado' ? rejectionNote.trim() : undefined,
                )}
                onCancel={() => { setWithdrawalConfirm(null); setRejectionNote('') }}
                confirmLabel={withdrawalConfirm?.status === 'reembolsado' ? 'Sí, ya reembolsé' : 'Sí, rechazar'}
                cancelLabel="Volver"
                confirmDisabled={withdrawalConfirm?.status === 'rechazado' && !rejectionNote.trim()}
                danger={withdrawalConfirm?.status === 'rechazado'}
            />


        </div>
    )
}

export default Orders;