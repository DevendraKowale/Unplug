// Re-export from the module root.
// The NativeModule binding lives in index.ts; this file is kept for
// internal module consumers that import via the src/ path.
export { default } from '../index';
export type { NativeScreenTimeModule, RawUsageRecord } from '../index';
