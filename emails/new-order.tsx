// Sent to the shop's admins when there is something to bake: a new cash on delivery
// order, or a PayPal order that was just paid
import OrderEmail, { type OrderEmailProps } from './_components/order-email'
import { previewOrder } from './_components/preview-order'

export default function NewOrderEmail(props: OrderEmailProps) {
	return <OrderEmail kind='newOrder' {...props} />
}

NewOrderEmail.PreviewProps = {
	order: { ...previewOrder, isPaid: true },
	locale: 'en',
} satisfies OrderEmailProps
