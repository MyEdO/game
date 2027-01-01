import type { Plugin } from 'vite';

export function exportsConstants(programme: { body: readonly unknown[] }): string[];
export function exportsEnValeurs(): Plugin;
