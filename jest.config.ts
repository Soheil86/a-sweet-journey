// Jest config, docs: https://jestjs.io/docs/configuration
import type { Config } from 'jest'

const config: Config = {
	// Compile TypeScript test files with ts-jest
	preset: 'ts-jest',
	testEnvironment: 'node',

	// Load .env before every test file
	setupFiles: ['<rootDir>/jest.setup.ts'],

	moduleNameMapper: {
		// 'server-only' throws outside Next.js, so use its empty version in tests
		'^server-only$': '<rootDir>/node_modules/server-only/empty.js',
		// Teach Jest the '@/…' import alias from tsconfig.json
		'^@/(.*)$': '<rootDir>/$1',
	},

	// Undo jest.spyOn / mocks after every test, so tests can't affect each other
	clearMocks: true,
	restoreMocks: true,

	coverageProvider: 'v8',
}

export default config
