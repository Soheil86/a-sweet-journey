import type { Metadata } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import '@/assets/styles/globals.css'
import { APP_NAME, SERVER_URL } from '@/lib/constants'
import { ThemeProvider } from 'next-themes'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { Toaster } from '@/components/ui/toast'

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] })
// Serif font for headings, matching the logo
const playfair = Playfair_Display({ variable: '--font-playfair', subsets: ['latin'] })

// The [locale] values, for static rendering
export function generateStaticParams() {
	return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('Metadata')

	return {
		title: {
			template: `%s | ${APP_NAME}`,
			default: APP_NAME,
		},
		description: t('description'),
		metadataBase: new URL(SERVER_URL),
	}
}

// An unknown [locale] (e.g. /xx) is a 404: i18n/request.ts checks it
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
	const locale = await getLocale()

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
