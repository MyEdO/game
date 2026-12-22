export interface Espion {
  mock: { readonly calls: readonly { arguments: unknown[]; result: unknown; error: unknown }[]; callCount(): number; restore(): void }
}
export function espionner<P extends object>(
  prototype: P,
  nom: keyof P & string,
  jouer?: (this: P, natif: (...args: unknown[]) => unknown, ...args: unknown[]) => unknown,
): Espion
