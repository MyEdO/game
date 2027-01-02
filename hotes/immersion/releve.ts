import type { ReleveServi } from '../../src/noyau/index';
import { deplier } from './depliage';

/** Le fichier `adresse` du relevé, `undefined` quand la ville n'en sert pas. */
async function demanderAuReleve(adresse: string, signal?: AbortSignal) {
  const reponse = await fetch(adresse, { signal, cache: 'no-cache' });
  signal?.throwIfAborted();
  if (reponse.status === 404) return undefined;
  if (!reponse.ok) throw new Error(`Relevé inaccessible (${reponse.status}) : ${adresse}`);
  return reponse;
}

export async function lireAuReleve<T>(adresse: string, signal?: AbortSignal): Promise<T | undefined> {
  return (await demanderAuReleve(adresse, signal))?.json();
}

/** Le fichier compressé `adresse` du relevé, `undefined` quand la ville n'en sert pas. */
export async function lireAuRelevePlie<T>(adresse: string, signal?: AbortSignal): Promise<T | undefined> {
  const reponse = await demanderAuReleve(adresse, signal);
  return reponse && deplier(reponse).json();
}

/** Le bâti servi par `scripts/web/releves-du-bati.mjs`, un morceau par ligne. */
export async function lireLeBatiServi(adresse: string, signal: AbortSignal, respirer: () => Promise<void>): Promise<ReleveServi | undefined> {
  const reponse = await demanderAuReleve(adresse, signal);
  if (!reponse) return undefined;
  const texte = await deplier(reponse).text();
  await respirer();
  const debut = texte.indexOf('\n'), fin = texte.lastIndexOf('\n');
  if (debut < 0 || !texte.slice(0, debut).endsWith('"morceaux":[') || texte[debut + 1] !== '{' || texte.slice(fin) !== '\n]}') return JSON.parse(texte);
  const entete: ReleveServi = JSON.parse(texte.slice(0, debut) + texte.slice(fin));
  const morceaux: ReleveServi['morceaux'][number][] = [];
  for (const ligne of texte.slice(debut + 1, fin).split(',\n')) {
    morceaux.push(JSON.parse(ligne));
    await respirer();
  }
  return { ...entete, morceaux };
}

/** Le fichier `adresse` du relevé, que la ville sert toujours. */
export async function lireLeReleve<T>(adresse: string, signal: AbortSignal): Promise<T> {
  const lu = await lireAuReleve<T>(adresse, signal);
  if (lu === undefined) throw new Error(`Relevé absent : ${adresse}`);
  return lu;
}
