// Tests for isRecentSignIn: "signed in (or confirmed with Google) in the last 10 minutes"
import { describe, expect, test } from '@jest/globals'
import { isRecentSignIn } from '@/lib/recent-sign-in'

const NOW = 1_800_000_000 // seconds
const at = (secondsAgo: number) => NOW - secondsAgo

describe('isRecentSignIn', () => {
	test.each([
		['just now', at(0), true],
		['9 minutes ago', at(9 * 60), true],
		['exactly 10 minutes ago', at(10 * 60), true],
		['10 minutes and 1 second ago', at(10 * 60 + 1), false],
		['yesterday', at(24 * 3600), false],
		['1 second ahead (a slightly different clock)', at(-1), true],
		['a minute ahead', at(-60), true],
		['more than a minute ahead (a wrong clock)', at(-61), false],
		['never (an old login cookie)', undefined, false],
	])('%s: %p', (_, signedInAt, expected) => {
		expect(isRecentSignIn(signedInAt, NOW * 1000)).toBe(expected)
	})
})
