import type { PoolRunnerInitializer } from 'vitest/node';

export function forksRenouveles(tasMo: number, prendre?: (cheminAbsolu: string) => Promise<boolean>): PoolRunnerInitializer;
