'use client'

import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

// A small icon button that copies `value` to the clipboard and shows a
// check mark for 2 seconds. `label` and `copiedLabel` are for screen readers.
const CopyButton = ({
	value,
	label,
	copiedLabel,
}: {
	value: string
	label: string
	copiedLabel: string
}) => {
	const [copied, setCopied] = useState(false)

	// Switch the check mark back to the copy icon after 2 seconds
	useEffect(() => {
		if (!copied) return
		const timer = setTimeout(() => setCopied(false), 2000)
		return () => clearTimeout(timer)
	}, [copied])

	return (
		<Button
			variant='ghost'
			size='icon-sm'
			aria-label={copied ? copiedLabel : label}
			title={copied ? copiedLabel : label}
			onClick={async () => {
				await navigator.clipboard.writeText(value)
				setCopied(true)
			}}
		>
			{copied ? <Check className='text-success' /> : <Copy />}
		</Button>
	)
}

export default CopyButton
