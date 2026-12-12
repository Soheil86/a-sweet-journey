import type { Messages } from 'next-intl'

// The error keys of one message section, e.g. ErrorKeyOf<'AdminOrder'> is
// 'orderNotFound' | 'alreadyPaid' | ... (the keys of AdminOrder.errors)
export type ErrorKeyOf<Section extends keyof Messages> = Messages[Section] extends {
	errors: infer Errors
}
	? keyof Errors & string
	: never

// The message sections that have an `errors` list (e.g. 'Account', 'AdminUser')
export type ErrorSection = {
	[Section in keyof Messages]: Messages[Section] extends { errors: object } ? Section : never
}[keyof Messages]

// What a server action returns when it can fail in an expected way: success,
// or a message key the page translates (e.g. 'orderNotFound' → AdminOrder.errors.orderNotFound).
// Data: extra fields on success (e.g. { orderId: string }).
// ErrorData: extra fields on failure (e.g. { field?: 'slug' }).
export type ActionResult<
	ErrorKey extends string,
	Data extends object = object,
	ErrorData extends object = object,
> = ({ success: true } & Data) | ({ success: false; message: ErrorKey } & ErrorData)
