import * as rootParams from 'next/root-params'
import { notFound, unstable_rethrow } from 'next/navigation'
import { getRequestConfig } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { TIME_ZONE } from '@/lib/constants'
import { routing } from './routing'

// The [locale] segment of the URL. Server actions and route handlers can't read root
// params yet, so there it is undefined.
async function localeFromUrl() {
	try {
		return await rootParams.locale()
	} catch (error) {
		unstable_rethrow(error)
		return undefined
	}
}

// Runs for every server-side next-intl call (getTranslations, getLocale, ...)
export default getRequestConfig(async ({ locale: explicitLocale, requestLocale }) => {
	let locale = explicitLocale
	if (!locale) {
		const fromUrl = await localeFromUrl()
		if (fromUrl !== undefined) {
			// A page or layout under app/[locale]: an unknown locale is a 404
			if (!hasLocale(routing.locales, fromUrl)) notFound()
			locale = fromUrl
		} else {
			// No root params (server action, route handler): the locale proxy.ts found
			const requested = await requestLocale
			locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale
		}
	}

	return {
		locale,
		// Dates in the shop's time (servers run on UTC); client components get it too
		timeZone: TIME_ZONE,
		messages: (await import(`../messages/${locale}.json`)).default,
	}
})
