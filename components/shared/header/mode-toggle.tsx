'use client'
import { useSyncExternalStore } from 'react'
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useTheme } from 'next-themes'
import { SunIcon, MoonIcon, SunMoon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslations } from 'next-intl'

const subscribeToNothing = () => () => {}
const isBrowser = () => true
const isServer = () => false

const ModeToggle = () => {
	const t = useTranslations('ModeToggle')
	const { theme, setTheme } = useTheme()
	// The theme is only known in the browser: false on the server and during hydration, then true
	const mounted = useSyncExternalStore(subscribeToNothing, isBrowser, isServer)

	// Until then, an invisible button of the same size, so the header doesn't jump
	if (!mounted) {
		return (
			<Button variant='ghost' disabled aria-hidden tabIndex={-1}>
				<SunMoon className='opacity-0' />
			</Button>
		)
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						variant='ghost'
						aria-label={t('appearance')}
						className='focus-visible:ring-0 focus-visible:ring-offset-0'
					/>
				}
			>
				{theme === 'system' ? <SunMoon /> : theme === 'dark' ? <MoonIcon /> : <SunIcon />}
			</DropdownMenuTrigger>
			<DropdownMenuContent>
				<DropdownMenuGroup>
					<DropdownMenuLabel>{t('appearance')}</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuCheckboxItem checked={theme === 'system'} onClick={() => setTheme('system')}>
					{t('system')}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem checked={theme === 'dark'} onClick={() => setTheme('dark')}>
					{t('dark')}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem checked={theme === 'light'} onClick={() => setTheme('light')}>
					{t('light')}
				</DropdownMenuCheckboxItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export default ModeToggle
