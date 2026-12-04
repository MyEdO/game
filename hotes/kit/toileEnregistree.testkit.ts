/** Un contexte de toile qui relève chaque appel de peinture, sans rien peindre : `appels` les dit dans leur ordre. */
export function toileEnregistree() {
  const appels: string[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (cible, nom) => (nom in cible ? cible[nom] : (...args: unknown[]) => void appels.push(`${String(nom)}(${args.map((a) => (typeof a === 'number' ? a.toFixed(2) : String(a))).join(',')})`)),
    set: (cible, nom, valeur) => {
      cible[nom] = valeur;
      appels.push(`${String(nom)}=${String(valeur)}`);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, appels };
}
