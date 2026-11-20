/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'app',
      preset: 'jest-expo',
      testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts?(x)'],
      setupFiles: ['<rootDir>/jest.setup.js'],
      resolver: 'react-native-reanimated/jest/resolver',
      moduleNameMapper: { '^@/assets/(.*)$': '<rootDir>/assets/$1', '^@/(.*)$': '<rootDir>/src/$1' },
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|i18next|react-i18next|zustand|@tanstack|standard-navigation)',
      ],
    },
    {
      displayName: 'db',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/supabase/tests/**/*.test.ts'],
      transform: { '^.+\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
      transformIgnorePatterns: ['node_modules/(?!(@electric-sql)/)'],
      // RLS tests exercise SQL, not app code; don't let this project report src/ files as uncovered.
      coveragePathIgnorePatterns: ['/node_modules/', '<rootDir>/src/'],
    },
  ],
  coverageThreshold: { global: { statements: 80, branches: 80, functions: 80, lines: 80 } },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/app/**', '!src/**/locales/**', '!src/**/*.d.ts', '!src/**/__tests__/**'],
};
