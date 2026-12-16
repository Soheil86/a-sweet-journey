'use client'

import type { ComponentProps } from 'react'
import type { Control, FieldPath, FieldValues } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'

// One text input of a react-hook-form form: label, input, optional hint, error.
// Other props (autoComplete, placeholder, type, ...) go to the input.
// For anything else (radio buttons, photos, ...) use FormField directly.
const TextField = <Values extends FieldValues>({
	control,
	name,
	label,
	hint,
	translateError,
	className,
	...inputProps
}: {
	control: Control<Values>
	name: FieldPath<Values>
	label: string
	// A grey line under the input
	hint?: string
	// Turns the error's key into text, see useErrorMessage
	translateError: (key: string) => string
	// For the whole field, not only the input
	className?: string
} & Omit<ComponentProps<typeof Input>, 'name' | 'className'>) => (
	<FormField
		control={control}
		name={name}
		render={({ field }) => (
			<FormItem className={className}>
				<FormLabel>{label}</FormLabel>
				<FormControl>
					<Input {...inputProps} {...field} />
				</FormControl>
				{hint && <p className='text-sm text-muted-foreground'>{hint}</p>}
				<FormMessage formatMessage={translateError} />
			</FormItem>
		)}
	/>
)

export default TextField
