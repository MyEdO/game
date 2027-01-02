/**
 * LE CATALOGUE QUE L'HÔTE COMPOSE (#5081, `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1, points 1 et 4) : la
 * bibliothèque de l'hôte sous les règles maison d'un jeu, remis à la partie par ses entrées
 * (`EntreesDeLaPartie.catalogue`) ou par `Partie.recomposer`. L'hôte remplace sa bibliothèque à la confirmation disque
 * d'une écriture du Compendium (`confirmerLaTransaction`, `src/hote/compendium.ts`).
 */
import type { z } from 'zod';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bibliothequeAuSeed, versionDeLaBibliotheque } from '../data/versionDataset';
import { coeurDeLaComposition, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import {
  composerLaComposition,
  composerSansJuger,
  texteDuRefus,
  type CompositionAJuger,
  type Livre,
  type Modifications,
} from '../data/schemas/catalogue/composition';
import { rapportDeFautes, validateDocument } from '../data/schemas/validate';
import { direLaVO } from '../noyau/index';
import { memoByDeps, memoParIdentite } from '../lib/memoParIdentite';
import { jugementsPartages } from '../lib/jugementsPartages';

/** La bibliothèque de l'hôte du processus : `BIBLIOTHEQUE` au départ. */
let bibliotheque: Readonly<Record<string, unknown>> = BIBLIOTHEQUE;

/** La bibliothèque de l'hôte. */
export const bibliothequeDeLHote = (): Readonly<Record<string, unknown>> => bibliotheque;

/** Remplace la bibliothèque de l'hôte par `b`. */
export function remplacerLaBibliotheque(b: Readonly<Record<string, unknown>>): void {
  bibliotheque = b;
}

/** Un mémo par cœur (`coeurDeLaComposition`) : alterner les cœurs ne rebâtit pas le catalogue de l'autre. MyEdO/game#7000 */
const retenus = new Map<ReturnType<typeof coeurDeLaComposition>, ReturnType<typeof memoByDeps<Catalogue>>>();

/** L'empreinte d'un jeu de règles et des livres écartés, indépendante de leur ordre. */
const empreinte = ({ regles, livresEcartes = [] }: Pick<Composition, 'regles' | 'livresEcartes'>): string =>
  JSON.stringify([Object.entries(regles).sort(([a], [b]) => (a < b ? -1 : 1)), [...livresEcartes].sort()]);

const AUCUNE_MODIFICATION: Modifications = Object.freeze({});
const AUCUN_LIVRE: Livre = Object.freeze({});

/** La composition d'un jeu se juge en développement et en test. Une construction, dont la composition et la bibliothèque sont
 *  celles que les suites ont jugées, ne la juge que sur une bibliothèque éditée. #7810 */
const aJuger = (): boolean => import.meta.env?.DEV !== false || bibliotheque !== BIBLIOTHEQUE || versionDeLaBibliotheque() > 0;

/** Les compositions jugées sans refus sur la bibliothèque courante à sa version : par leur cœur, l'empreinte de leurs règles et de leurs
 *  livres écartés, et le contenu de leurs modifications et de leur livre (`contenuDe`). Une composition reprise après une autre, ou déclarée une seconde fois, se
 *  rebâtit sans se rejuger. Sur la bibliothèque commitée, celle qu'un autre processus a jugée ne se rejuge pas non plus (`jugementsPartages`). */
const jugeesSurLaBibliotheque = memoByDeps<Set<string>>();
const contenuDe = memoParIdentite((modifications: Modifications) => memoParIdentite((livre: Livre) => JSON.stringify([modifications, livre])));

/** Le catalogue de la bibliothèque de l'hôte (`bibliothequeDeLHote`) sous `composition` (`composerLaComposition`), mémoïsé
 *  par la bibliothèque, la version de la base vivante (#5068), l'identité de ses modifications, celle de son livre,
 *  l'empreinte de ses règles et de ses livres écartés, précédée de ce qui se lit de la VO, un mémo par cœur (`coeurDeLaComposition` : le défaut et le cœur qui le nomme partagent leur
 *  catalogue). Une composition jugée (`aJuger`) et refusée LÈVE en nommant ses refus. */
export function composerLeJeu(composition: CompositionAJuger): Catalogue {
  const coeur = coeurDeLaComposition(composition);
  let retenu = retenus.get(coeur);
  if (!retenu) retenus.set(coeur, (retenu = memoByDeps<Catalogue>()));
  const { modifications = AUCUNE_MODIFICATION, livre = AUCUN_LIVRE } = composition;
  const base = [bibliotheque, versionDeLaBibliotheque()];
  const regles = `${composition.proseVO ?? ''}${empreinte(composition)}`;
  return retenu([...base, modifications, livre, regles], () => {
    if (!aJuger()) return composerSansJuger(bibliotheque, composition, direLaVO);
    const jugees = jugeesSurLaBibliotheque(base, () => new Set());
    const cle = `${coeur}${regles}${contenuDe(modifications)(livre)}`;
    const partages = bibliotheque === BIBLIOTHEQUE && bibliothequeAuSeed() ? jugementsPartages() : null;
    if (jugees.has(cle) || partages?.deja(cle)) return composerSansJuger(bibliotheque, composition, direLaVO);
    const composee = composerLaComposition(bibliotheque, composition, direLaVO);
    if (!composee.ok) throw new Error(`Composition refusée :\n${composee.refus.map(texteDuRefus).join('\n')}`);
    jugees.add(cle);
    partages?.retenir(cle);
    return composee.catalogue;
  });
}

/** Le document `document` d'un jeu, lu dans `fichier`, sous la forme `schema` et le catalogue `cat` ; lève ses fautes. */
export function documentDuJeu<S extends z.ZodType>(schema: S, document: unknown, fichier: string, cat: Catalogue): z.output<S> {
  const fautes = validateDocument(schema, document, cat);
  if (fautes) throw new Error(rapportDeFautes(fichier, fautes));
  return document as z.output<S>;
}
