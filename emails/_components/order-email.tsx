// The layout shared by the order emails (placed, paid, cancelled for the customer,
// newOrder for the shop's admins): greeting, a short message, a button to the order page, the items and prices, the address
// and payment method. The templates in emails/ only choose the `kind`.
// This folder starts with "_", so the React Email preview doesn't list it as an email.
import {
	Body,
	Button,
	Column,
	Container,
	Head,
	Heading,
	Hr,
	Html,
	Img,
	Link,
	Preview,
	Row,
	Section,
	Text,
} from '@react-email/components'
import { createFormatter, createTranslator } from 'next-intl'
import type { Locale } from '../../i18n/routing'
import de from '../../messages/de.json'
import en from '../../messages/en.json'
import {
	APP_NAME,
	CURRENCY,
	INSTAGRAM_HANDLE,
	INSTAGRAM_URL,
	isPaymentMethodName,
	SERVER_URL,
	TAX_RATE,
	TIME_ZONE,
} from '../../lib/constants'
import { formatOrderNumber } from '../../lib/utils'

export type OrderEmailKind = 'placed' | 'paid' | 'cancelled' | 'newOrder'

// What the emails show of an order (prices as numbers)
export type OrderEmailOrder = {
	id: string
	createdAt: Date
	paymentMethod: string
	isPaid: boolean
	itemsPrice: number
	shippingPrice: number
	taxPrice: number
	totalPrice: number
	shippingAddress: {
		fullName: string
		streetAddress: string
		city: string
		postalCode: string
		country: string
	}
	orderItems: { productId: string; name: string; qty: number; price: number; image: string }[]
	user: { name: string; email: string }
}

export type OrderEmailProps = { order: OrderEmailOrder; locale: Locale }

// Emails are rendered outside a page (in a server action, or in the preview), so
// they use next-intl's plain translator and formatter instead of its hooks
const messages = { de, en }

function emailIntl(locale: Locale) {
	return {
		t: createTranslator({ locale, messages: messages[locale], namespace: 'Email' }),
		methods: createTranslator({
			locale,
			messages: messages[locale],
			namespace: 'PaymentMethod.methods',
		}),
		format: createFormatter({ locale, timeZone: TIME_ZONE }),
	}
}

export function orderEmailSubject(kind: OrderEmailKind, orderId: string, locale: Locale) {
	return emailIntl(locale).t(`${kind}.subject`, { number: formatOrderNumber(orderId) })
}

// Email programs need full addresses for images and links
const absoluteUrl = (path: string) => (path.startsWith('/') ? `${SERVER_URL}${path}` : path)

// The shop's colours (from globals.css, as hex: email programs don't know oklch)
const colors = {
	background: '#fdf9f4',
	text: '#281c17',
	muted: '#705f57',
	primary: '#954c28',
	border: '#e8ded3',
}

export default function OrderEmail({
	kind,
	order,
	locale,
}: OrderEmailProps & { kind: OrderEmailKind }) {
	const { t, methods, format } = emailIntl(locale)
	const money = (value: number) => format.number(value, { style: 'currency', currency: CURRENCY })
	const number = formatOrderNumber(order.id)
	const orderUrl = `${SERVER_URL}/${locale}/order/${order.id}`
	const method = order.paymentMethod
	const needsPayment = kind === 'placed' && method !== 'CashOnDelivery' && !order.isPaid

	// The line under the intro that says how payment works (new orders only)
	const paymentNote =
		kind !== 'placed' || order.isPaid
			? null
			: method === 'PayPal'
				? t('placed.payPayPal')
				: method === 'Stripe'
					? t('placed.payCard')
					: t('placed.payCash')

	const address = order.shippingAddress
	// Accounts made without a name get "NO_NAME" (schema default): greet them by
	// the name on the delivery address instead
	const name = order.user.name && order.user.name !== 'NO_NAME' ? order.user.name : address.fullName
	// newOrder goes to the admins: what to do now, instead of a greeting
	const forAdmin = kind === 'newOrder'
	const adminIntro = order.isPaid ? 'newOrder.introPaid' : 'newOrder.introCash'
	const total = money(order.totalPrice)
	// Cash is paid to the driver, so the order has already arrived by then
	const paidIntro = method === 'CashOnDelivery' ? 'paid.introCash' : 'paid.intro'

	return (
		<Html lang={locale}>
			<Head />
			{/* The line after the subject in the inbox: admins see there what to bake */}
			<Preview>
				{forAdmin
					? order.orderItems.map((item) => `${item.qty} × ${item.name}`).join(', ')
					: t(`${kind}.subject`, { number })}
			</Preview>
			<Body style={{ backgroundColor: colors.background, color: colors.text, ...font }}>
				<Container style={{ maxWidth: 560, padding: '32px 20px' }}>
					<Img
						src={`${SERVER_URL}/images/logo.png`}
						alt={APP_NAME}
						width={180}
						height={80}
						style={{ margin: '0 auto 24px' }}
					/>

					<Section style={card}>
						<Heading as='h1' style={{ fontSize: 24, margin: '0 0 16px', ...serif }}>
							{t(`${kind}.heading`)}
						</Heading>
						{!forAdmin && <Text style={paragraph}>{t('greeting', { name })}</Text>}
						<Text style={paragraph}>
							{kind === 'newOrder'
								? t(adminIntro, { total })
								: kind === 'paid'
									? t(paidIntro, { total })
									: t(`${kind}.intro`)}
						</Text>
						{forAdmin && <Text style={paragraph}>{t('newOrder.delivered')}</Text>}
						{paymentNote && <Text style={paragraph}>{paymentNote}</Text>}
						{kind === 'cancelled' && (
							<Text style={paragraph}>
								{t.rich('cancelled.help', {
									instagram: (chunks) => (
										<Link href={INSTAGRAM_URL} style={{ color: colors.primary }}>
											{chunks}
										</Link>
									),
								})}
							</Text>
						)}
						<Button href={orderUrl} style={button}>
							{needsPayment ? t('payNow') : t('viewOrder')}
						</Button>
					</Section>

					<Section style={card}>
						<Text style={{ ...paragraph, fontWeight: 600, margin: 0 }}>
							{t('orderNumber', { number })}
						</Text>
						<Text style={{ ...small, margin: '2px 0 0' }}>
							{t('placedAt', { date: format.dateTime(order.createdAt, { dateStyle: 'long' }) })}
						</Text>
						<Hr style={divider} />

						{order.orderItems.map((item) => (
							<Row key={item.productId} style={{ marginBottom: 12 }}>
								<Column style={{ width: 64, verticalAlign: 'top' }}>
									<Img
										src={absoluteUrl(item.image)}
										alt={item.name}
										width={56}
										height={56}
										style={{ borderRadius: 8, objectFit: 'cover' }}
									/>
								</Column>
								<Column style={{ verticalAlign: 'top' }}>
									<Text style={{ ...paragraph, margin: 0 }}>{item.name}</Text>
									<Text style={{ ...small, margin: 0 }}>{t('qty', { qty: item.qty })}</Text>
								</Column>
								<Column align='right' style={{ verticalAlign: 'top', whiteSpace: 'nowrap' }}>
									<Text style={{ ...paragraph, margin: 0 }}>{money(item.price * item.qty)}</Text>
								</Column>
							</Row>
						))}

						<Hr style={divider} />
						<PriceRow label={t('subtotal')} value={money(order.itemsPrice)} />
						<PriceRow
							label={t('shipping')}
							value={order.shippingPrice === 0 ? t('free') : money(order.shippingPrice)}
						/>
						<PriceRow label={t('total')} value={total} bold />
						<PriceRow
							label={t('vatIncluded', { rate: format.number(TAX_RATE, { style: 'percent' }) })}
							value={money(order.taxPrice)}
							muted
						/>
					</Section>

					<Section style={card}>
						<Row>
							<Column style={{ verticalAlign: 'top', paddingRight: 12 }}>
								<Text style={label}>{t('deliveryAddress')}</Text>
								<Text style={{ ...paragraph, margin: 0 }}>
									{address.fullName}
									<br />
									{address.streetAddress}
									<br />
									{address.postalCode} {address.city}
									<br />
									{address.country}
								</Text>
								{forAdmin && (
									<Text style={{ ...small, margin: '8px 0 0' }}>
										<Link href={`mailto:${order.user.email}`} style={{ color: colors.primary }}>
											{order.user.email}
										</Link>
									</Text>
								)}
							</Column>
							<Column style={{ verticalAlign: 'top' }}>
								<Text style={label}>{t('payment')}</Text>
								<Text style={{ ...paragraph, margin: 0 }}>
									{isPaymentMethodName(method) ? methods(method) : method}
								</Text>
							</Column>
						</Row>
					</Section>

					<Text style={{ ...small, textAlign: 'center', marginTop: 24 }}>
						{t(forAdmin ? 'newOrder.footer' : 'footer', { appName: APP_NAME })}
						<br />
						<Link href={INSTAGRAM_URL} style={{ color: colors.muted }}>
							{INSTAGRAM_HANDLE}
						</Link>
					</Text>
				</Container>
			</Body>
		</Html>
	)
}

// One line of the price summary: label on the left, amount on the right
const PriceRow = ({
	label,
	value,
	bold,
	muted,
}: {
	label: string
	value: string
	bold?: boolean
	muted?: boolean
}) => {
	const style = {
		...(muted ? small : paragraph),
		margin: '4px 0',
		fontWeight: bold ? 600 : undefined,
	}
	return (
		<Row>
			<Column>
				<Text style={style}>{label}</Text>
			</Column>
			<Column align='right' style={{ whiteSpace: 'nowrap' }}>
				<Text style={style}>{value}</Text>
			</Column>
		</Row>
	)
}

const font = {
	fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
}
const serif = { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 600 }
const paragraph = { fontSize: 15, lineHeight: '22px', margin: '0 0 12px' }
const small = { fontSize: 13, lineHeight: '20px', color: colors.muted }
const label = { ...small, margin: '0 0 4px', fontWeight: 600 }
const divider = { borderColor: colors.border, margin: '16px 0' }
const card = {
	backgroundColor: '#ffffff',
	border: `1px solid ${colors.border}`,
	borderRadius: 12,
	padding: 24,
	marginBottom: 16,
}
const button = {
	backgroundColor: colors.primary,
	color: '#ffffff',
	borderRadius: 8,
	padding: '12px 20px',
	fontSize: 15,
	fontWeight: 600,
	textDecoration: 'none',
	marginTop: 8,
}
