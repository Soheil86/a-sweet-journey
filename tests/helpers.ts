// Helpers shared by the tests. Not a test file itself (no .test.ts), so Jest
// doesn't run it.
import type { jest } from '@jest/globals'

// A Jest fake of any async function, so tests can call mockResolvedValue etc.
export type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>

// The fake behind a jest.mock()-ed function, e.g. asMock(auth).mockResolvedValue(session)
export const asMock = (fn: unknown) => fn as AnyMock

// An error like the one Prisma throws, e.g. prismaError('P2003') for
// "this row is still used by another one"
export const prismaError = (code: 'P2002' | 'P2003' | 'P2034') =>
	Object.assign(new Error(`Prisma error ${code}`), { code })
