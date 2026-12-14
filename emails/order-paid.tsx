// Sent when the payment arrived (PayPal, or an admin marked a cash order paid)
import OrderEmail, { type OrderEmailProps } from './_components/order-email'
import { previewOrder } from './_components/preview-order'

export default function OrderPaidEmail(props: OrderEmailProps) {
	return <OrderEmail kind='paid' {...props} />
}

OrderPaidEmail.PreviewProps = {
	order: { ...previewOrder, isPaid: true },
	locale: 'de',
} satisfies OrderEmailProps
