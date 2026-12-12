import { useTranslations } from 'next-intl'
import type { ErrorSection } from './action-result'

// Turns an error key from a form or server action into its text, e.g.
//   const errorMessage = useErrorMessage('Account')
//   errorMessage('nameTooShort') → "Name must be at least 3 characters"
// The keys come from zod schemas and actions as plain strings; the message
// files (and the i18n check) make sure every key has a text in both languages.
export function useErrorMessage(section: ErrorSection) {
	const t = useTranslations()
	return (code: string) => t(`${section}.errors.${code}` as Parameters<typeof t>[0])
}
