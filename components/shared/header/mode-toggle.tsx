'use client'
import { useEffect, useState } from 'react'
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

const ModeToggle = () => {
	const t = useTranslations('ModeToggle')
	const { theme, setTheme } = useTheme()
	const [mounted, setMounted] = useState(false)

	// The theme is only known in the browser, so wait until mounted
	useEffect(() => setMounted(true), [])

	if (!mounted) return null

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						variant='ghost'
						className='focus-visible:ring-0 focus-visible:ring-offset-0'
					/>
				}
			>
				{theme === 'system' ? (
					<SunMoon />
				) : theme === 'dark' ? (
					<MoonIcon />
				) : (
					<SunIcon />
				)}
			</DropdownMenuTrigger>
			<DropdownMenuContent>
				<DropdownMenuGroup>
					<DropdownMenuLabel>{t('appearance')}</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuCheckboxItem
					checked={theme === 'system'}
					onClick={() => setTheme('system')}
				>
					{t('system')}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem
					checked={theme === 'dark'}
					onClick={() => setTheme('dark')}
				>
					{t('dark')}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem
					checked={theme === 'light'}
					onClick={() => setTheme('light')}
				>
					{t('light')}
				</DropdownMenuCheckboxItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export default ModeToggle
