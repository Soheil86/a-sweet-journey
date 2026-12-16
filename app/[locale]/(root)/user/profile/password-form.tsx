'use client'

import { useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound, Loader } from 'lucide-react'
import { changePasswordSchema } from '@/lib/validators'
import { changePassword } from '@/lib/actions/user.actions'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'
import { useErrorMessage } from '@/lib/use-error-message'

type PasswordValues = z.infer<typeof changePasswordSchema>

const FIELDS = [
	// autoComplete tells password managers which field is which
	{ name: 'currentPassword', autoComplete: 'current-password' },
	{ name: 'newPassword', autoComplete: 'new-password' },
	{ name: 'confirmPassword', autoComplete: 'new-password' },
] as const

const EMPTY: PasswordValues = { currentPassword: '', newPassword: '', confirmPassword: '' }

// "Password": the current password, then the new one twice
const PasswordForm = () => {
	const t = useTranslations('Account')
	const translateError = useErrorMessage('Account')
	const [isPending, startTransition] = useTransition()

	const form = useForm<PasswordValues>({
		resolver: zodResolver(changePasswordSchema),
		defaultValues: EMPTY,
	})

	const onSubmit = (values: PasswordValues) => {
		startTransition(async () => {
			const res = await changePassword(values)
			if (!res.success) {
				// "Wrong current password" is shown under that field, the rest in a toast
				if (res.field) {
					form.setError(res.field, { message: res.message }, { shouldFocus: true })
				} else {
					toast.add({ type: 'error', description: translateError(res.message) })
				}
				return
			}
			toast.add({ type: 'success', description: t('passwordChanged') })
			form.reset(EMPTY) // Never leave passwords in the fields
		})
	}

	return (
		<Form {...form}>
			{/* method: if it's sent before React has loaded, the passwords must not end up in the URL */}
			<form className='space-y-5' method='post' onSubmit={form.handleSubmit(onSubmit)}>
				{FIELDS.map(({ name, autoComplete }) => (
					<FormField
						key={name}
						control={form.control}
						name={name}
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t(name)}</FormLabel>
								<FormControl>
									<Input type='password' autoComplete={autoComplete} {...field} />
								</FormControl>
								<FormMessage formatMessage={translateError} />
							</FormItem>
						)}
					/>
				))}
				<Button type='submit' disabled={isPending}>
					{isPending ? <Loader className='animate-spin' /> : <KeyRound />}
					{t('changePassword')}
				</Button>
			</form>
		</Form>
	)
}

export default PasswordForm
