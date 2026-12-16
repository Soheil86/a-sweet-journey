import { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { requireSignedInUser } from '@/lib/auth-guard'
import { shippingAddressSchema } from '@/lib/validators'
import SectionCard from '@/components/shared/section-card'
import ShippingAddressForm from '../../shipping-address/shipping-address-form'
import PaymentMethodForm from '../../payment-method/payment-method-form'
import ProfileForm from './profile-form'
import PasswordForm from './password-form'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('Account')
	return { title: t('profile') }
}

// "Profile": personal details, shipping address, payment method and password.
// Each card saves on its own.
const ProfilePage = async () => {
	const locale = await getLocale()

	// From the database, not the session: the session only has name and email
	const user = await requireSignedInUser(locale, '/user/profile')
	const t = await getTranslations('Account')

	// The address is stored as JSON, so check its shape before using it
	const address = shippingAddressSchema.safeParse(user.address).data ?? null

	return (
		<div className='flex flex-col gap-6'>
			<h1 className='h2-bold'>{t('profile')}</h1>

			<div className='grid max-w-2xl gap-6'>
				<SectionCard title={t('personalDetails')} description={t('personalDetailsDescription')}>
					<ProfileForm name={user.name} email={user.email} />
				</SectionCard>

				<SectionCard title={t('shippingAddress')} description={t('shippingAddressDescription')}>
					<ShippingAddressForm address={address} variant='profile' />
				</SectionCard>

				<SectionCard title={t('paymentMethod')} description={t('paymentMethodDescription')}>
					<PaymentMethodForm preferredPaymentMethod={user.paymentMethod} variant='profile' />
				</SectionCard>

				{/* Only for accounts that sign in with a password */}
				{user.hasPassword && (
					<SectionCard title={t('password')} description={t('passwordDescription')}>
						<PasswordForm />
					</SectionCard>
				)}
			</div>
		</div>
	)
}

export default ProfilePage
