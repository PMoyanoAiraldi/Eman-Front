import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import Breadcrumb from '../../components/Breadcrumb/Breadcrumb'
import Stepper from '../../components/Stepper/Stepper'
import OrderDetailCard from '../../components/OrderDetailCard/OrderDetailCard'
import RegisterFromOrderCard from '../../components/RegisterFromOrderCard/RegisterFromOrderCard'
import { Link } from 'react-router-dom'
import styles from './OrderConfirm.module.css'
import axiosInstance from '../../api/axiosInstance'

const getView = (order) => {
    switch (order.phase) {
        case 'in_review':
            return {
                title: 'Estamos revisando tu pago',
                text: 'Mercado Pago está revisando tu pago. No vamos a preparar tu pedido hasta que se confirme. Te avisamos por email apenas tengamos una respuesta. Si en 72 hs no se confirma, el pedido se cancela automáticamente.',
            }
        case 'cancelled':
            return {
                title: 'Tu pedido fue cancelado',
                text: order.cancelMessage ?? 'Este pedido fue cancelado.',
            }
        case 'awaiting_payment':
            return {
                title: 'Tu pedido está pendiente de pago',
                text: 'Todavía no recibimos el pago de este pedido.',
            }
        default: // paid
            return {
                title: '¡Gracias por tu compra!',
                text: 'Tu pago fue aprobado y ya estamos preparando tu pedido.',
            }
    }
}


const OrderConfirm = () => {
    const [searchParams] = useSearchParams()
    const orderId = searchParams.get('orderId')
    const navigate = useNavigate()
    
    const [order, setOrder] = useState(null)
    const [loading, setLoading] = useState(!!orderId)// si no hay orderId, ni arrancamos loading
    const [error, setError] = useState(orderId ? null : 'No se encontró el número de orden')

    useEffect(() => {
        if (!orderId) return 

        axiosInstance.get(`/order/${orderId}/summary`)
            .then(({ data }) => setOrder(data))
            .catch(() => setError('No pudimos encontrar los datos de tu orden'))
            .finally(() => setLoading(false))
    }, [orderId])

    if (loading) {
        return <div className={styles.page}><p className={styles.text}>Cargando...</p></div>
    }

    if (error || !order) {
        return (
            <div className={styles.page}>
                <div className={styles.content}>
                    <h1 className={styles.title}>Ups</h1>
                    <p className={styles.text}>{error}</p>
                    <button className={styles.btn} onClick={() => navigate('/')}>Volver a la tienda</button>
                </div>
            </div>
        )
    }

    const view = getView(order)

    return (
        <div className={styles.page}>
            <Breadcrumb items={[
                { label: 'Inicio', path: '/' },
                { label: 'Checkout' },
            ]} />

            <Stepper currentStep={5} />

            <div className={styles.content}>
                <h1 className={styles.title}>{view.title}</h1>
                <p className={styles.text}>{view.text}</p>
                {orderId && <p className={styles.orderId}>Número de orden: #{orderId.slice(0, 8)}</p>}

                <OrderDetailCard order={order} orderId={orderId} showWhatsApp={order.phase === 'paid'} />

                    {!order.hasAccount && order.state === 'confirmado' && (
                        order.guestEmailHasAccount ? (
                        <div className={styles.loginPrompt}>
                            <p>Ya tenés una cuenta con {order.guestEmail} — iniciá sesión para ver esta compra en tu panel.</p>
                            <Link to={`/login?email=${encodeURIComponent(order.guestEmail)}&orderId=${orderId}`} className={styles.loginLink}>
                                Iniciar sesión
                            </Link>
                        </div>
                    ) : (
                    <RegisterFromOrderCard
                        orderId={orderId}
                        order={order}
                        onRegistered={() => navigate('/mis-compras')}
                    />
                    )
                )}

                <button className={styles.btn} onClick={() => navigate('/')}>
                    Volver a la tienda
                </button>
            </div>
        </div>
    )
}

export default OrderConfirm