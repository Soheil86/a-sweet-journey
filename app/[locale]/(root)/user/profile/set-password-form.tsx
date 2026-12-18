'use client'

import { useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound } from 'lucide-react'
import { setPasswordSchema } from '@/lib/validators'
import { setPassword } from '@/lib/actions/user.actions'
import { useRouter } from '@/i18n/navigation'
import { toast } from '@/components/ui/toast'
import PendingIcon from '@/components/shared/pending-icon'
import TextField from '@/components/shared/text-field'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { useErrorMessage } from '@/lib/use-error-message'

type Values = z.infer<typeof setPasswordSchema>

const FIELDS = [
	{ name: 'newPassword', autoComplete: 'new-password' },
	{ name: 'confirmPassword', autoComplete: 'new-password' },
] as const

const EMPTY: Values = { newPassword: '', confirmPassword: '' }

// "Set a password" for accounts made with Google: the new password twice.
// Shown only shortly after signing in (or confirming) with Google.
const SetPasswordForm = () => {
	const t = useTranslations('Account')
	const translateError = useErrorMessage('Account')
	const router = useRouter()
	const [isPending, startTransition] = useTransition()

	const form = useForm<Values>({
		resolver: zodResolver(setPasswordSchema),
		defaultValues: EMPTY,
	})

	const onSubmit = (values: Values) => {
		startTransition(async () => {
			const res = await setPassword(values)
			form.reset(EMPTY) // Never leave passwords in the fields
			if (!res.success) {
				toast.add({ type: 'error', description: translateError(res.message) })
				// e.g. the 10 minutes are over: the page then shows "Confirm with Google"
				router.refresh()
				return
			}
			toast.add({ type: 'success', description: t('passwordSet') })
			// The card becomes "Password" (change it), and Google can be disconnected
			router.refresh()
		})
	}

	return (
		<Form {...form}>
			{/* method: if it's sent before React has loaded, the passwords must not end up in the URL */}
			<form className='space-y-5' method='post' onSubmit={form.handleSubmit(onSubmit)}>
				{FIELDS.map(({ name, autoComplete }) => (
					<TextField
						key={name}
						control={form.control}
						name={name}
						label={t(name)}
						translateError={translateError}
						type='password'
						autoComplete={autoComplete}
					/>
				))}
				<Button type='submit' disabled={isPending}>
					<PendingIcon pending={isPending}>
						<KeyRound />
					</PendingIcon>
					{t('setPasswordButton')}
				</Button>
			</form>
		</Form>
	)
}

export default SetPasswordForm
