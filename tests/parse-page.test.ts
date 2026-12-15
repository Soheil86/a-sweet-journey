import { describe, expect, jest, test } from '@jest/globals'

jest.mock('@/i18n/navigation', () => ({ redirect: jest.fn() }))

import { redirect } from '@/i18n/navigation'
import { readListParams, redirectPastLastPage } from '@/lib/list-page'
import { parsePage } from '@/lib/utils'

describe('parsePage', () => {
	test('reads a valid page number', () => {
		expect(parsePage('3')).toBe(3)
		expect(parsePage(1)).toBe(1)
	})

	test('falls back to page 1 for anything else', () => {
		for (const value of [undefined, '', 'abc', '0', '-2', '1.5', NaN, Infinity]) {
			expect(parsePage(value)).toBe(1)
		}
	})

	test('caps huge numbers, which the database would refuse', () => {
		expect(parsePage('99999999999999999999')).toBe(100_000)
	})
})

describe('readListParams', () => {
	test('uses the first value of a parameter that is there twice', async () => {
		const params = Promise.resolve({ page: ['2', '3'], query: [' torte ', 'b'] })
		expect(await readListParams(params)).toEqual({ page: 2, query: 'torte' })
	})
})

test('redirectPastLastPage keeps the place on the page', () => {
	redirectPastLastPage({
		itemCount: 0,
		totalPages: 2,
		pathname: '/products/torte',
		locale: 'de',
		hash: 'reviews',
	})
	expect(redirect).toHaveBeenCalledWith({
		href: '/products/torte?page=2#reviews',
		locale: 'de',
	})
})
