import { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { CircleCheck } from 'lucide-react'
import { auth, isGoogleSignInEnabled } from '@/auth'
import { requireSignedInUser } from '@/lib/auth-guard'
import { shippingAddressSchema } from '@/lib/validators'
import { googleConnectError } from '@/lib/google-errors'
import { isRecentSignIn } from '@/lib/recent-sign-in'
import SectionCard from '@/components/shared/section-card'
import ShippingAddressForm from '../../shipping-address/shipping-address-form'
import PaymentMethodForm from '../../payment-method/payment-method-form'
import ProfileForm from './profile-form'
import PasswordForm from './password-form'
import ConnectGoogleForm from './connect-google-form'
import DisconnectGoogleButton from './disconnect-google-button'
import SetPasswordForm from './set-password-form'
import ConfirmGoogleForm from './confirm-google-form'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('Account')
	return { title: t('profile') }
}

type Props = {
	// ?googleError=... when connecting or confirming Google failed (set by app/api/auth-pages)
	searchParams: Promise<{ googleError?: string | string[] }>
}

// "Profile": personal details, shipping address, payment method, password and Google.
// Each card saves on its own.
const ProfilePage = async ({ searchParams }: Props) => {
	const locale = await getLocale()
	const googleError = googleConnectError((await searchParams).googleError)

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

				{/* Accounts with a password change it; accounts made with Google can set one,
				    shortly after signing in (or confirming) with Google */}
				{user.hasPassword ? (
					<SectionCard title={t('password')} description={t('passwordDescription')}>
						<PasswordForm />
					</SectionCard>
				) : (
					isGoogleSignInEnabled && (
						<SectionCard title={t('setPassword')} description={t('setPasswordDescription')}>
							{isRecentSignIn((await auth())?.signedInAt) ? (
								<SetPasswordForm />
							) : (
								<ConfirmGoogleForm
									callbackUrl={`/${locale}/user/profile`}
									error={googleError && t('confirmGoogleFailed')}
								/>
							)}
						</SectionCard>
					)
				)}

				{/* Google: connect it (with the password), or see it's connected.
				    Disconnect only with a password: otherwise Google is the only way in. */}
				{isGoogleSignInEnabled && (user.hasGoogle || user.hasPassword) && (
					<SectionCard title={t('google')} description={t('googleDescription')}>
						{user.hasGoogle ? (
							<div className='flex flex-wrap items-center justify-between gap-3'>
								<p className='flex items-center gap-2 text-sm'>
									<CircleCheck className='size-4 shrink-0 text-success' />
									{t('googleConnected')}
								</p>
								{user.hasPassword && <DisconnectGoogleButton />}
							</div>
						) : (
							<ConnectGoogleForm error={googleError && t(`googleErrors.${googleError}`)} />
						)}
					</SectionCard>
				)}
			</div>
		</div>
	)
}

export default ProfilePage
