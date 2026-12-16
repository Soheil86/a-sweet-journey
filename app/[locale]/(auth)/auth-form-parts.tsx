'use client'

import type { ComponentProps } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useErrorMessage } from '@/lib/use-error-message'

// Shared by the sign-in and sign-up forms. They send a plain <form action>, so
// they also work before React has loaded; the other forms use TextField instead.

type Section = 'SignIn' | 'SignUp'

// A required input with its label and first error. The error is linked to the
// input (aria-describedby), so screen readers read it with the field.
export const AuthField = ({
	name,
	label,
	errors,
	section,
	...inputProps
}: {
	name: string
	label: string
	// Error keys of this field ({section}.errors.*)
	errors?: string[]
	section: Section
} & Omit<ComponentProps<typeof Input>, 'name' | 'id'>) => {
	const errorMessage = useErrorMessage(section)
	const error = errors?.[0]
	const errorId = `${name}-error`

	return (
		<div className='space-y-2'>
			<Label htmlFor={name}>{label}</Label>
			<Input
				id={name}
				name={name}
				required
				aria-invalid={!!error}
				aria-describedby={error ? errorId : undefined}
				{...inputProps}
			/>
			{error && (
				<p id={errorId} className='text-sm text-destructive'>
					{errorMessage(error)}
				</p>
			)}
		</div>
	)
}

// The button, and under it what went wrong with the whole form (if anything).
// useFormStatus only works in a component rendered INSIDE the <form>.
export const AuthSubmit = ({ section, error }: { section: Section; error?: string }) => {
	const t = useTranslations(section)
	const errorMessage = useErrorMessage(section)
	const { pending } = useFormStatus()

	return (
		<>
			<Button type='submit' disabled={pending} className='w-full'>
				{pending ? t('submitting') : t('submit')}
			</Button>
			{error && (
				<p role='alert' className='text-center text-sm text-destructive'>
					{errorMessage(error)}
				</p>
			)}
		</>
	)
}
