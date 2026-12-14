// Jest config, docs: https://jestjs.io/docs/configuration
import type { Config } from 'jest'

const config: Config = {
	// Compile TypeScript test files with ts-jest, and the JavaScript of the packages below
	preset: 'ts-jest',
	testEnvironment: 'node',
	transform: { '^.+\\.(tsx?|jsx?|cjs|mjs)$': 'ts-jest' },
	// The order emails use next-intl, which ships only as ES modules, and React Email,
	// which loads react-dom with import(). Jest can't run either as they are, so these
	// packages are compiled to CommonJS too (import() becomes require()).
	transformIgnorePatterns: [
		'/node_modules/(?!(next-intl|use-intl|intl-messageformat|icu-minify|@formatjs|@schummar|@react-email)/)',
	],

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
