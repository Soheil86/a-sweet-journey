'use client'
import { useTransition } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { usePathname, useRouter } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { LocaleFlag } from './flags'

const LocaleSwitcher = () => {
	const t = useTranslations('LocaleSwitcher')
	const locale = useLocale()
	const router = useRouter()
	const pathname = usePathname()
	const params = useParams()
	const [isPending, startTransition] = useTransition()

	const changeLocale = (next: Locale) => {
		startTransition(() => {
			// Keep the same page, only swap the language prefix
			router.replace(
				// @ts-expect-error -- params always match the current pathname
				{ pathname, params },
				{ locale: next },
			)
		})
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				disabled={isPending}
				render={
					<Button
						variant='ghost'
						aria-label={t('label')}
						className='focus-visible:ring-0 focus-visible:ring-offset-0'
					/>
				}
			>
				<LocaleFlag locale={locale as Locale} />
				{locale.toUpperCase()}
			</DropdownMenuTrigger>
			<DropdownMenuContent>
				<DropdownMenuGroup>
					<DropdownMenuLabel>{t('label')}</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				{routing.locales.map((cur) => (
					<DropdownMenuCheckboxItem
						key={cur}
						checked={locale === cur}
						onClick={() => changeLocale(cur)}
						className='gap-2'
					>
						{/* The flag helps find the language; the name (in its own
						    language: "Deutsch", "English") makes it unambiguous */}
						<LocaleFlag locale={cur} />
						{t('locale', { locale: cur })}
					</DropdownMenuCheckboxItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export default LocaleSwitcher
