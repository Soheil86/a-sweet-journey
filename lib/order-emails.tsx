import 'server-only'
import { render } from '@react-email/components'
import { Resend } from 'resend'
import { hasLocale } from 'next-intl'
import { prisma } from '@/db/prisma'
import { routing } from '@/i18n/routing'
import { APP_NAME, SENDER_EMAIL } from '@/lib/constants'
import { shippingAddressSchema } from '@/lib/validators'
import { orderEmailSubject, type OrderEmailKind } from '@/emails/_components/order-email'
import OrderPlacedEmail from '@/emails/order-placed'
import OrderPaidEmail from '@/emails/order-paid'
import OrderCancelledEmail from '@/emails/order-cancelled'
import NewOrderEmail from '@/emails/new-order'

export type { OrderEmailKind }

const templates = {
	placed: OrderPlacedEmail,
	paid: OrderPaidEmail,
	cancelled: OrderCancelledEmail,
	newOrder: NewOrderEmail,
} satisfies Record<OrderEmailKind, unknown>

// Email the customer about their order, in the language they ordered in. Or, with
// 'newOrder', the shop's admins (everyone with the admin role), in the shop's default language.
// Never throws: the order itself already succeeded, so a failed email (Resend
// down, no API key) is only logged. Call it after the database change, inside
// after() so the customer doesn't wait for it.
// No permission checks: only call it from actions that already did them.
export async function sendOrderEmail(orderId: string, kind: OrderEmailKind): Promise<void> {
	const apiKey = process.env.RESEND_API_KEY
	if (!apiKey) {
		console.warn(
			`RESEND_API_KEY is not set, so the "${kind}" email for order ${orderId} was not sent`,
		)
		return
	}
	// Without it, the email's links and images point to http://localhost:3000
	if (process.env.NODE_ENV === 'production' && !process.env.NEXT_PUBLIC_SERVER_URL) {
		console.warn(
			`NEXT_PUBLIC_SERVER_URL is not set, so the links in the "${kind}" email for order ${orderId} point to localhost`,
		)
	}

	try {
		const order = await prisma.order.findUnique({
			where: { id: orderId },
			include: { orderItems: true, user: { select: { name: true, email: true } } },
		})
		if (!order) {
			console.error(`Order ${orderId} not found, so its "${kind}" email was not sent`)
			return
		}

		const forAdmins = kind === 'newOrder'
		// Each gets an email of their own. The key makes Resend send it only once,
		// even if this runs twice (a retry).
		const recipients = forAdmins
			? (await getAdmins()).map(({ id, email }) => ({
					to: email,
					idempotencyKey: `order-${kind}/${order.id}/${id}`,
				}))
			: [{ to: order.user.email, idempotencyKey: `order-${kind}/${order.id}` }]
		if (recipients.length === 0) {
			console.warn(`There is no admin account, so nobody was told about order ${orderId}`)
			return
		}

		const locale =
			!forAdmins && hasLocale(routing.locales, order.locale) ? order.locale : routing.defaultLocale
		const Template = templates[kind]
		const email = (
			<Template
				locale={locale}
				order={{
					...order,
					shippingAddress: shippingAddressSchema.parse(order.shippingAddress),
					itemsPrice: order.itemsPrice.toNumber(),
					shippingPrice: order.shippingPrice.toNumber(),
					taxPrice: order.taxPrice.toNumber(),
					totalPrice: order.totalPrice.toNumber(),
					orderItems: order.orderItems.map((item) => ({ ...item, price: item.price.toNumber() })),
				}}
			/>
		)
		// An HTML and a plain text version: some email programs show only text
		const [html, text] = await Promise.all([render(email), render(email, { plainText: true })])

		const resend = new Resend(apiKey)
		// One after the other, each with its own error: a bad address doesn't stop the rest
		for (const { to, idempotencyKey } of recipients) {
			try {
				const { error } = await resend.emails.send(
					{
						from: `${APP_NAME} <${SENDER_EMAIL}>`,
						to,
						// Admins can answer the customer with "Reply"
						replyTo: forAdmins ? order.user.email : undefined,
						subject: orderEmailSubject(kind, order.id, locale),
						html,
						text,
					},
					{ idempotencyKey },
				)
				if (error) throw error
			} catch (error) {
				console.error(`Sending the "${kind}" email for order ${orderId} failed:`, error)
			}
		}
	} catch (error) {
		console.error(`Sending the "${kind}" email for order ${orderId} failed:`, error)
	}
}

async function getAdmins() {
	return prisma.user.findMany({
		where: { roles: { has: 'ADMIN' } },
		select: { id: true, email: true },
	})
}
