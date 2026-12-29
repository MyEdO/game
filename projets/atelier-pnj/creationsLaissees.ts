/** Les créations pas à pas laissées en route, une par sorte, au stockage du navigateur : le brouillon d'où chacune est
 *  partie, celui où elle en est et l'étape montrée. Une création illisible (`brouillonALaForme`) ne se reprend pas.
 *  MyEdO/game#7945 */
import type { CreationLaissee, SorteDeCreation } from '../../hotes/pions/pageDAtelier';
import { brouillonALaForme } from '../../src/hote/brouillonEcrit';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { ecrireLeTexte, lireDictionnaire } from '../../src/lib/stockage';
import { pagesDeCreation } from '../../src/noyau';
import { catalogue } from './atelier';

/** La clé des créations laissées au stockage du navigateur. */
export const CLE_DES_CREATIONS = 'atelier-des-pnj-v7-creations';
const SORTES: readonly SorteDeCreation[] = ['pnj', 'pj', 'reprise'];

function lireUneCreation(brut: unknown): CreationLaissee | undefined {
  const { depart, brouillon, page } = (brut ?? {}) as Record<string, unknown>;
  const [de, a] = [[depart, null], [brouillon, page]].map(([b, montree]) => brouillonALaForme(b, catalogue(), { page: montree }));
  if ('ecart' in de || 'ecart' in a) return undefined;
  return { depart: de.brouillon, brouillon: a.brouillon, page: pagesDeCreation(a.brouillon, catalogue()).find((p) => p === page) ?? null };
}

export function lireLesCreations(): Map<SorteDeCreation, CreationLaissee> {
  const gardees = lireDictionnaire(stockageWeb('localStorage'), CLE_DES_CREATIONS) ?? {};
  return new Map(SORTES.flatMap((sorte) => {
    const lue = sorte in gardees && lireUneCreation(gardees[sorte]);
    return lue ? [[sorte, lue] as const] : [];
  }));
}

export const garderLesCreations = (laissees: ReadonlyMap<SorteDeCreation, CreationLaissee>): boolean =>
  ecrireLeTexte(stockageWeb('localStorage'), CLE_DES_CREATIONS, JSON.stringify(Object.fromEntries(laissees)));
