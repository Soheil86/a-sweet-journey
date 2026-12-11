'use client'

import { useTransition } from 'react'
import { useTranslations, type Messages } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check, Loader } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { updateProfileSchema } from '@/lib/validators'
import { updateProfile } from '@/lib/actions/user.actions'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'

type ProfileValues = z.infer<typeof updateProfileSchema>
type ErrorCode = keyof Messages['Account']['errors']

// "Personal details": the name can be changed, the email is only shown
const ProfileForm = ({ name, email }: { name: string; email: string }) => {
	const router = useRouter()
	const t = useTranslations('Account')
	const translateError = (code: string) => t(`errors.${code as ErrorCode}`)
	const [isPending, startTransition] = useTransition()

	const form = useForm<ProfileValues>({
		resolver: zodResolver(updateProfileSchema),
		defaultValues: { name },
	})

	const onSubmit = (values: ProfileValues) => {
		startTransition(async () => {
			const res = await updateProfile(values)
			if (!res.success) {
				toast.add({ type: 'error', description: translateError(res.message) })
				return
			}
			toast.add({ type: 'success', description: t('saved') })
			form.reset(values)
			// Re-render the server parts, so the header shows the new name
			router.refresh()
		})
	}

	return (
		<Form {...form}>
			<form className='space-y-5' onSubmit={form.handleSubmit(onSubmit)}>
				<FormField
					control={form.control}
					name='name'
					render={({ field }) => (
						<FormItem>
							<FormLabel>{t('name')}</FormLabel>
							<FormControl>
								<Input autoComplete='name' {...field} />
							</FormControl>
							<FormMessage formatMessage={translateError} />
						</FormItem>
					)}
				/>
				{/* Read-only (not part of the form): changing the sign-in email needs a
				    confirmation email first. Plain Label, because FormLabel needs a FormField. */}
				<div className='grid gap-2'>
					<Label htmlFor='profile-email'>{t('email')}</Label>
					<Input
						id='profile-email'
						value={email}
						readOnly
						disabled
						aria-describedby='profile-email-note'
					/>
					<p id='profile-email-note' className='text-sm text-muted-foreground'>
						{t('emailLocked')}
					</p>
				</div>
				<Button type='submit' disabled={isPending || !form.formState.isDirty}>
					{isPending ? <Loader className='animate-spin' /> : <Check />}
					{t('save')}
				</Button>
			</form>
		</Form>
	)
}

export default ProfileForm
