/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',

  setupFilesAfterFramework: [],
  setupFiles: ['./jest.setup.js'],

  testMatch: [
    '**/__tests__/**/*.test.{ts,tsx}',
    '**/?(*.)+(spec|test).{ts,tsx}',
  ],

  transformIgnorePatterns: [
    'node_modules/(?!(' +
      '(jest-)?react-native' +
      '|@react-native(-community)?' +
      '|expo(nent)?' +
      '|@expo(nent)?/.*' +
      '|@expo-google-fonts/.*' +
      '|react-navigation' +
      '|@react-navigation/.*' +
      '|nativewind' +
      '|react-native-reanimated' +
      '|react-native-mmkv' +
      '|zustand' +
    '))',
  ],

  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },

  collectCoverageFrom: [
    'src/services/**/*.ts',
    'src/store/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/index.ts',
  ],
};
