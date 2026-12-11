import { useTranslations, type Messages } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Logo from '@/components/shared/logo'
import InstagramIcon from '@/components/shared/instagram-icon'
import {
	APP_NAME,
	HELP_PAGES,
	INSTAGRAM_HANDLE,
	INSTAGRAM_URL,
	LEGAL_PAGES,
	PAYMENT_METHODS,
} from '@/lib/constants'

type MethodName = keyof Messages['PaymentMethod']['methods']

// One column of links with a small heading
const FooterColumn = ({
	title,
	links,
}: {
	title: string
	links: { href: string; label: string }[]
}) => (
	<div className='flex flex-col gap-3'>
		<h2 className='font-sans text-sm font-semibold'>{title}</h2>
		<ul className='flex flex-col gap-2 text-sm text-muted-foreground'>
			{links.map((link) => (
				<li key={link.href}>
					<Link href={link.href} className='transition-colors hover:text-foreground'>
						{link.label}
					</Link>
				</li>
			))}
		</ul>
	</div>
)

const Footer = () => {
	const t = useTranslations('Footer')
	const tInfo = useTranslations('Info.pages')
	const tMethods = useTranslations('PaymentMethod.methods')
	const currentYear = new Date().getFullYear()

	return (
		<footer className='mt-12 border-t bg-muted/50 dark:bg-card'>
			<div className='wrapper grid grid-cols-2 gap-x-6 gap-y-10 py-10 lg:grid-cols-[2fr_1fr_1fr_1fr]'>
				{/* Brand: logo, one sentence, Instagram (full width until the 4-column layout) */}
				<div className='col-span-2 flex flex-col gap-4 lg:col-span-1'>
					<Link href='/' className='self-start'>
						<Logo className='h-14' />
					</Link>
					<p className='max-w-xs text-sm text-muted-foreground'>{t('tagline')}</p>
					<a
						href={INSTAGRAM_URL}
						target='_blank'
						rel='noopener noreferrer'
						aria-label={t('instagram')}
						className='inline-flex items-center gap-2 self-start text-sm font-medium transition-colors hover:text-primary'
					>
						<InstagramIcon className='size-5' />
						{INSTAGRAM_HANDLE}
					</a>
				</div>

				<FooterColumn
					title={t('shop')}
					links={[
						{ href: '/', label: t('allProducts') },
						{ href: '/cart', label: t('cart') },
						{ href: '/user/orders', label: t('myOrders') },
					]}
				/>
				<FooterColumn
					title={t('help')}
					links={HELP_PAGES.map((page) => ({ href: `/info/${page}`, label: tInfo(page) }))}
				/>
				<FooterColumn
					title={t('legal')}
					links={LEGAL_PAGES.map((page) => ({ href: `/info/${page}`, label: tInfo(page) }))}
				/>
			</div>

			{/* Bottom line: copyright and the payment methods we accept */}
			<div className='border-t'>
				<div className='wrapper flex flex-col items-center justify-between gap-3 py-5 text-sm text-muted-foreground sm:flex-row'>
					<div className='flex flex-col items-center gap-1 sm:items-start'>
						<p>{t('rights', { year: currentYear, appName: APP_NAME })}</p>
						{/* German price rules: say once for the whole shop that prices include
						    VAT and that shipping comes on top (covers the product cards too) */}
						<p className='text-xs'>
							{t.rich('prices', {
								shipping: (chunks) => (
									<Link href='/info/shipping' className='underline hover:text-foreground'>
										{chunks}
									</Link>
								),
							})}
						</p>
					</div>
					<div className='flex flex-wrap items-center justify-center gap-2'>
						<span>{t('weAccept')}</span>
						{PAYMENT_METHODS.map((method) => (
							<span
								key={method}
								className='rounded-md border bg-background px-2 py-0.5 text-xs font-medium text-foreground'
							>
								{tMethods(method as MethodName)}
							</span>
						))}
					</div>
				</div>
			</div>
		</footer>
	)
}

export default Footer
