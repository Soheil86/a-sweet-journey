import { describe, expect, test } from '@jest/globals'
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
})
