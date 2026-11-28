export default {
  testEnvironment: "node",
  transform: {}, // the project uses native ES modules, no Babel
  roots: ["<rootDir>/src/tests"],
  testMatch: ["**/*.test.js"],
  setupFiles: ["<rootDir>/src/tests/helpers/env.js"],
  collectCoverageFrom: [
    "src/**/*.js",
    "!src/tests/**",
    "!src/server.js",
    "!src/scripts/**",
  ],
  coverageThreshold: {
    global: { lines: 70, statements: 70, functions: 70, branches: 50 },
  },
  testTimeout: 30000,
};
