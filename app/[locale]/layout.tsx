import type { Metadata } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import '@/assets/styles/globals.css'
import { APP_NAME, SERVER_URL } from '@/lib/constants'
import { ThemeProvider } from 'next-themes'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { Toaster } from '@/components/ui/toast'

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] })
// Serif font for headings, matching the logo
const playfair = Playfair_Display({ variable: '--font-playfair', subsets: ['latin'] })

type Props = Readonly<{
	children: React.ReactNode
	params: Promise<{ locale: string }>
}>

export function generateStaticParams() {
	return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({
	params,
}: Omit<Props, 'children'>): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({
		locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
		namespace: 'Metadata',
	})

	return {
		title: {
			template: `%s | ${APP_NAME}`,
			default: APP_NAME,
		},
		description: t('description'),
		metadataBase: new URL(SERVER_URL),
	}
}

export default async function RootLayout({ children, params }: Props) {
	const { locale } = await params
	if (!hasLocale(routing.locales, locale)) notFound()

	// Enables static rendering for this locale
	setRequestLocale(locale)

	return (
		<html lang={locale} suppressHydrationWarning>
			{/* suppressHydrationWarning: browser extensions (e.g. Grammarly) add attributes to <body> */}
			<body
				className={`${inter.variable} ${playfair.variable} font-sans antialiased`}
				suppressHydrationWarning
			>
				<NextIntlClientProvider>
					<ThemeProvider
						attribute='class'
						defaultTheme='light'
						enableSystem
						disableTransitionOnChange
					>
						{children}
						<Toaster />
					</ThemeProvider>
				</NextIntlClientProvider>
			</body>
		</html>
	)
}
