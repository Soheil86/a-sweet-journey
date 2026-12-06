'use client'

import * as React from 'react'
import {
	Controller,
	FormProvider,
	useFormContext,
	useFormState,
	type ControllerProps,
	type FieldPath,
	type FieldValues,
} from 'react-hook-form'
import { cn } from 'cn'
import { Label } from '@/components/ui/label'

// shadcn-style form helpers for react-hook-form (no Radix needed)

const Form = FormProvider

type FormFieldContextValue = { name: string }
const FormFieldContext = React.createContext<FormFieldContextValue | null>(null)

const FormField = <
	TFieldValues extends FieldValues = FieldValues,
	TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>(
	props: ControllerProps<TFieldValues, TName>,
) => (
	<FormFieldContext.Provider value={{ name: props.name }}>
		<Controller {...props} />
	</FormFieldContext.Provider>
)

type FormItemContextValue = { id: string }
const FormItemContext = React.createContext<FormItemContextValue | null>(null)

const useFormField = () => {
	const fieldContext = React.useContext(FormFieldContext)
	const itemContext = React.useContext(FormItemContext)
	const { getFieldState } = useFormContext()
	const formState = useFormState({ name: fieldContext?.name })

	if (!fieldContext) throw new Error('useFormField must be used inside <FormField>')
	if (!itemContext) throw new Error('useFormField must be used inside <FormItem>')

	const fieldState = getFieldState(fieldContext.name, formState)
	const { id } = itemContext

	return {
		formItemId: `${id}-form-item`,
		formMessageId: `${id}-form-item-message`,
		...fieldState,
	}
}

function FormItem({ className, ...props }: React.ComponentProps<'div'>) {
	const id = React.useId()
	return (
		<FormItemContext.Provider value={{ id }}>
			<div data-slot='form-item' className={cn('grid gap-2', className)} {...props} />
		</FormItemContext.Provider>
	)
}

function FormLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
	const { error, formItemId } = useFormField()
	return (
		<Label
			data-slot='form-label'
			data-error={!!error}
			className={cn('data-[error=true]:text-destructive', className)}
			htmlFor={formItemId}
			{...props}
		/>
	)
}

// Passes id / aria props down to its single child (e.g. <Input />)
function FormControl({ children }: { children: React.ReactElement }) {
	const { error, formItemId, formMessageId } = useFormField()
	return React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
		id: formItemId,
		'aria-describedby': error ? formMessageId : undefined,
		'aria-invalid': !!error,
	})
}

// `formatMessage` turns an error message that is a translation key into text
function FormMessage({
	className,
	children,
	formatMessage,
	...props
}: React.ComponentProps<'p'> & { formatMessage?: (key: string) => string }) {
	const { error, formMessageId } = useFormField()
	const message = error?.message ? String(error.message) : ''
	const body = message ? (formatMessage ? formatMessage(message) : message) : children
	if (!body) return null

	return (
		<p
			data-slot='form-message'
			id={formMessageId}
			className={cn('text-sm text-destructive', className)}
			{...props}
		>
			{body}
		</p>
	)
}

export { Form, FormField, FormItem, FormLabel, FormControl, FormMessage }
