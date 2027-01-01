import { deplier } from './depliage';

/** Le fichier `adresse` du relevé, `undefined` quand la ville n'en sert pas. */
export async function lireAuReleve<T>(adresse: string, signal?: AbortSignal, compresse = false): Promise<T | undefined> {
  const reponse = await fetch(adresse, { signal, cache: 'no-cache' });
  if (reponse.status === 404) return undefined;
  if (!reponse.ok) throw new Error(`Relevé inaccessible (${reponse.status}) : ${adresse}`);
  return (compresse ? deplier(reponse) : reponse).json();
}

/** Le fichier `adresse` du relevé, que la ville sert toujours. */
export async function lireLeReleve<T>(adresse: string, signal: AbortSignal): Promise<T> {
  const lu = await lireAuReleve<T>(adresse, signal);
  if (lu === undefined) throw new Error(`Relevé absent : ${adresse}`);
  return lu;
}
