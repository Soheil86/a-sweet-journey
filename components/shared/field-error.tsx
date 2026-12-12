'use client'

import type { ErrorSection } from '@/lib/action-result'
import { useErrorMessage } from '@/lib/use-error-message'

// The first error of a form field (if any), translated. `id` links it to its
// input (aria-describedby), so screen readers read it with the field.
const FieldError = ({
	id,
	codes,
	section,
}: {
	id: string
	codes?: string[]
	section: ErrorSection
}) => {
	const errorMessage = useErrorMessage(section)
	if (!codes?.length) return null

	return (
		<p id={id} className='text-sm text-destructive'>
			{errorMessage(codes[0])}
		</p>
	)
}

export default FieldError
