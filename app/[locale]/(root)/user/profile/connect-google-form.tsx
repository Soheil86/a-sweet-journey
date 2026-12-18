'use client'

import { useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { connectGoogleSchema } from '@/lib/validators'
import { connectGoogle } from '@/lib/actions/user.actions'
import { toast } from '@/components/ui/toast'
import GoogleButton from '@/components/shared/google-button'
import TextField from '@/components/shared/text-field'
import { Form } from '@/components/ui/form'
import { useErrorMessage } from '@/lib/use-error-message'

type Values = z.infer<typeof connectGoogleSchema>

// "Connect Google": the current password first, so only the owner can add a
// Google account to sign in with. Then the browser goes to Google and back here.
const ConnectGoogleForm = ({ error }: { error?: string }) => {
	const t = useTranslations('Account')
	const tGoogle = useTranslations('GoogleSignIn')
	const translateError = useErrorMessage('Account')
	const [isPending, startTransition] = useTransition()

	const form = useForm<Values>({
		resolver: zodResolver(connectGoogleSchema),
		defaultValues: { currentPassword: '' },
	})

	const onSubmit = (values: Values) => {
		startTransition(async () => {
			// On success this goes to Google and never returns
			const res = await connectGoogle(values)
			if (res.success) return
			if (res.field) {
				form.setError(res.field, { message: res.message }, { shouldFocus: true })
			} else {
				toast.add({ type: 'error', description: translateError(res.message) })
			}
		})
	}

	return (
		<Form {...form}>
			{/* method: if it's sent before React has loaded, the password must not end up in the URL */}
			<form className='space-y-5' method='post' onSubmit={form.handleSubmit(onSubmit)}>
				<p className='text-sm text-muted-foreground'>{t('connectGoogleHint')}</p>
				<TextField
					control={form.control}
					name='currentPassword'
					label={t('currentPassword')}
					translateError={translateError}
					type='password'
					autoComplete='current-password'
				/>
				<GoogleButton pending={isPending}>
					{isPending ? tGoogle('redirecting') : t('connectGoogle')}
				</GoogleButton>
				{/* Why the last attempt failed (passed on by the sign-in page) */}
				{error && (
					<p role='alert' className='text-sm text-destructive'>
						{error}
					</p>
				)}
			</form>
		</Form>
	)
}

export default ConnectGoogleForm
