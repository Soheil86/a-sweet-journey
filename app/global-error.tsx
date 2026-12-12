'use client'

import { useEffect } from 'react'
import '@/assets/styles/globals.css'

// The last resort: shown only when even the page frame (the layout) fails.
// It replaces the whole page, so there are no translations, fonts or header
// here: a short text in both languages and a "try again" button.
const GlobalError = ({
	error,
	reset,
}: {
	error: Error & { digest?: string }
	reset: () => void
}) => {
	useEffect(() => {
		console.error(error)
	}, [error])

	return (
		<html lang='de'>
			<body className='flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center font-sans antialiased'>
				<h1 className='text-2xl font-bold'>Etwas ist schiefgelaufen · Something went wrong</h1>
				<p className='text-muted-foreground'>
					Bitte versuche es gleich noch einmal. · Please try again in a moment.
				</p>
				<button
					type='button'
					onClick={reset}
					className='rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground'
				>
					Erneut versuchen · Try again
				</button>
			</body>
		</html>
	)
}

export default GlobalError
