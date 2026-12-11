import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import { requireUser } from '@/lib/auth-guard'
import { getUserById } from '@/lib/actions/user.actions'
import { shippingAddressSchema } from '@/lib/validators'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import ShippingAddressForm from '../../shipping-address/shipping-address-form'
import PaymentMethodForm from '../../payment-method/payment-method-form'
import ProfileForm from './profile-form'
import PasswordForm from './password-form'

type Props = {
	params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Account' })
	return { title: t('profile') }
}

// "Profile": personal details, shipping address, payment method and password.
// Each card saves on its own.
const ProfilePage = async ({ params }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	const sessionUser = await requireUser(locale as Locale, '/user/profile')
	const t = await getTranslations('Account')

	// Read from the database, not the session: the session only has name and email
	const user = await getUserById(sessionUser.id)
	// The address is stored as JSON, so check its shape before using it
	const address = shippingAddressSchema.safeParse(user.address).data ?? null

	return (
		<div className='flex flex-col gap-6'>
			<h1 className='h2-bold'>{t('profile')}</h1>

			<div className='grid max-w-2xl gap-6'>
				<ProfileCard title={t('personalDetails')} description={t('personalDetailsDescription')}>
					<ProfileForm name={user.name} email={user.email} />
				</ProfileCard>

				<ProfileCard title={t('shippingAddress')} description={t('shippingAddressDescription')}>
					<ShippingAddressForm address={address} variant='profile' />
				</ProfileCard>

				<ProfileCard title={t('paymentMethod')} description={t('paymentMethodDescription')}>
					<PaymentMethodForm preferredPaymentMethod={user.paymentMethod} variant='profile' />
				</ProfileCard>

				{/* Only for accounts that sign in with a password */}
				{user.password && (
					<ProfileCard title={t('password')} description={t('passwordDescription')}>
						<PasswordForm />
					</ProfileCard>
				)}
			</div>
		</div>
	)
}

const ProfileCard = ({
	title,
	description,
	children,
}: {
	title: string
	description: string
	children: React.ReactNode
}) => (
	<Card>
		<CardHeader>
			<CardTitle className='text-lg font-semibold'>{title}</CardTitle>
			<CardDescription>{description}</CardDescription>
		</CardHeader>
		<CardContent>{children}</CardContent>
	</Card>
)

export default ProfilePage
