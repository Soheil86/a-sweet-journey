// Sent when the customer places an order
import OrderEmail, { type OrderEmailProps } from './_components/order-email'
import { previewOrder } from './_components/preview-order'

export default function OrderPlacedEmail(props: OrderEmailProps) {
	return <OrderEmail kind='placed' {...props} />
}

OrderPlacedEmail.PreviewProps = {
	order: previewOrder,
	locale: 'de',
} satisfies OrderEmailProps
