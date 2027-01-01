/** Un contexte de toile qui relève chaque appel de peinture, sans rien peindre : `appels` les dit dans leur ordre. */
export function toileEnregistree() {
  const appels: string[] = [];
  const noter = (nom: string, args: readonly unknown[]) => void appels.push(`${nom}(${args.map((a) => (typeof a === 'number' ? a.toFixed(2) : String(a))).join(',')})`);
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (cible, nom) => (nom in cible ? cible[nom] : (...args: unknown[]) => { noter(String(nom), args); return String(nom).endsWith('Gradient') ? { addColorStop: (...arret: unknown[]) => noter('addColorStop', arret) } : undefined; }),
    set: (cible, nom, valeur) => {
      cible[nom] = valeur;
      appels.push(`${String(nom)}=${String(valeur)}`);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, appels };
}
