import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

const config: Config = {
  testEnvironment: "jsdom", // จำลอง DOM ให้ render component ได้ (ไฟล์ไหนต้องการ node ใส่ @jest-environment node ที่หัวไฟล์)
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  testMatch: ["<rootDir>/src/**/__tests__/**/*.test.{ts,tsx}"],
  clearMocks: true,
  // Use Node's file watcher; watchman is not required.
  watchman: false,
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@test/(.*)$": "<rootDir>/test/$1",
    // Swap server-only Next.js APIs for the test doubles in test/.
    "^server-only$": "<rootDir>/test/empty.ts",
    "^next/headers$": "<rootDir>/test/next-headers.ts",
    "^next/navigation$": "<rootDir>/test/next-navigation.ts",
    "^next/cache$": "<rootDir>/test/next-cache.ts",
  },
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/__tests__/**", "!src/**/loading.tsx", "!src/app/layout.tsx"],
};

export default createJestConfig(config);
