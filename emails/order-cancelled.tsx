// Sent when an admin cancels an order
import OrderEmail, { type OrderEmailProps } from './_components/order-email'
import { previewOrder } from './_components/preview-order'

export default function OrderCancelledEmail(props: OrderEmailProps) {
	return <OrderEmail kind='cancelled' {...props} />
}

OrderCancelledEmail.PreviewProps = {
	order: previewOrder,
	locale: 'de',
} satisfies OrderEmailProps
