/**
 * Le négoce d'une cargaison joué comme un hôte le joue (`cargaison.ts`) : l'achat composé par les choix du marché, la
 * vente jusqu'à son étape de conclusion, et les fixtures d'un port et d'une halle.
 */
import type { Jeu } from './etat';
import { journalDepuis } from './banc.testkit';
import { refusDuChoix } from './choixDeFenetre';
import type { FenetreDuMarche } from './cargaison';
import type { ArgumentsDuChoix } from './choixDesFenetres';
import type { CascadeStep } from './pendings/cascade';
import type { LotDeDes } from './pendings/lotDeDes';
import { evaluateTest, cibleDuTest } from '../engine/tests';
import { garanti } from '../lib/garanti';
import { jetsEnVue } from './jetsEnVue';
import { type ConsequenceEnVue } from './detailsDeJet';
import { lesDesA } from './battleRng.testkit';
import { draineCascadeDifferee } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { verserEnBourse } from './bourse.testkit';
import { persistCarriersCargo } from './carriers';
import type { Get, Set } from './flowTypes';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { PortProfile } from '../engine/seaVoyage';
import { moralDeTest } from '../engine/moralDeTest.testkit';

/** Le lot de dés du monde que porte l'étape courante. */
export const lotOuvert = (s: Pick<Jeu, 'pendingCascade'>): LotDeDes | null => s.pendingCascade?.participants[s.pendingCascade.cursor]?.lot ?? null;
/** Valide les dés tombés du lot du marché, si sa fenêtre s'est ouverte, par `valider` (défaut : le verbe du noyau). */
export const validerLeLotDeDes = (get: () => Jeu, valider: () => void = () => get().jetValider('cascade')): void => { if (lotOuvert(get())) valider(); };

/** Achète `enc` de l'offre `offre` sur le porteur `porteur` au marché `fenetre`, chaque choix joué par `jouer` (défaut :
 *  le verbe du noyau), les dés du marchand validés (`validerLeLotDeDes`) ; rend le refus qui l'a arrêté, `null` s'il s'est conclu. */
export function acheterAuMarche(
  get: () => Jeu, fenetre: FenetreDuMarche, porteur: string, offre: string, enc: number,
  jouer: (args: ArgumentsDuChoix) => void = (args) => get().fenetreChoisir(...args),
  valider?: () => void,
): RaisonDuRefus | null {
  const choix: ArgumentsDuChoix[] = [[fenetre, 'offre', offre], [fenetre, 'porteur', porteur], [fenetre, 'encombrement', enc], [fenetre, 'acheter', true]];
  for (const args of choix) {
    const refus = refusDuChoix(get(), args[0], args[1], args[2]);
    jouer(args);
    if (refus) return refus;
  }
  validerLeLotDeDes(get, valider);
  return null;
}

/** L'étape courante de la cascade. */
export const etapeCourante = (get: () => Jeu): CascadeStep => {
  const p = garanti(get().pendingCascade, 'cascade', 'cascade ouverte');
  return garanti(p.participants[p.cursor], p.cursor, 'étape courante');
};

/** L'étape de genre `kind` que la cascade tient ouverte, ou rien. */
export const etapeDuGenre = (get: () => Jeu, kind: string): CascadeStep | undefined => get().pendingCascade?.participants.find((e) => e.kind === kind);

/** Tranche l'étape de choix courante par l'option `cle`, puis la valide. */
export function trancher(get: () => Jeu, cle: string): void {
  get().jetRegler('cascade', 'choix', cle, etapeCourante(get).id);
  get().jetValider('cascade');
}

/** Tranche par « Marchander » l'étape de choix de négoce courante qui le propose (achat, vente) ; rend l'étape courante
 *  qui suit : le Marchandage inséré, ou l'étape telle quelle sans l'option (aucun marchandeur). */
export function marchander(get: () => Jeu): CascadeStep {
  if (etapeCourante(get).options?.some((o) => o.key === 'marchander')) trancher(get, 'marchander');
  return etapeCourante(get);
}

/** Joue la recherche d'acheteur courante, son dé de monde posé à `de`, les dés du marchand tombant à `d10` et `d100`
 *  (`lesDesA`) ; `reprendre` rejoue ce que l'enchaînement a différé. Rend l'étape qui s'ouvre ensuite. */
export function trouverLAcheteur(get: () => Jeu, reprendre: () => void, de: number, d10: number, d100: number): CascadeStep | undefined {
  const id = etapeCourante(get).id;
  get().jetLancer('cascade', id);
  get().jetImposerLeResultat('cascade', de, id);
  const valider = () => { get().jetValider('cascade'); reprendre(); };
  lesDesA(d10, d100, valider);
  validerLeLotDeDes(get, valider);
  const p = get().pendingCascade;
  return p?.participants[p.cursor];
}

/** `trouverLAcheteur` au dé 1 (l'acheteur est trouvé), puis « Marchander » (`marchander`) : rend le Marchandage de
 *  vente, ou sans marchandeur la conclusion. */
export function ouvrirLeMarchandageDeVente(get: () => Jeu, reprendre: () => void, d10: number, d100: number): CascadeStep {
  trouverLAcheteur(get, reprendre, 1, d10, d100);
  return marchander(get);
}

/** Pose le d100 `d100` du marchandeur sur l'étape de Marchandage courante, par le geste « Dés fixés », sans la valider :
 *  la fenêtre publie alors ce que sa validation appliquera. Rend l'étape jetée. */
export function poserLeDeDuMarchandeur(get: () => Jeu, d100: number): CascadeStep {
  const id = etapeCourante(get).id;
  get().jetLancer('cascade', id);
  get().jetImposerLeResultat('cascade', d100, id);
  return etapeCourante(get);
}

/** Le d100 du marchandeur dont le DR, `dr.groupe` compris, dépasse de `ecart` celui du jet figé du marchand de l'étape
 *  `etape`, relu nu et `dr.marchand` compris ; à l'écart `0`, le départage se fait sur les Compétences nues.
 *  LDB 12 l.160 */
export function deDuMarchandeur(etape: CascadeStep, ecart = 0, dr: { marchand?: number; groupe?: number } = {}): number {
  const { aT } = garanti(etape.meta?.opposed, etape.id, 'opposition figée');
  const cible = garanti(etape.target, etape.id, 'cible du marchandeur');
  const marchand = evaluateTest(aT.roll, cibleDuTest(aT.target)).sl + (dr.marchand ?? 0);
  const de = Array.from({ length: 100 }, (_, i) => i + 1).find((d) => evaluateTest(d, cibleDuTest(cible)).sl + (dr.groupe ?? 0) - marchand === ecart);
  return garanti(de, etape.id, `dé du marchandeur à ${ecart} DR du marchand`);
}

/** Les faits de prix que publient les jets en vue. */
export const prixEnVue = (get: () => Jeu): ConsequenceEnVue[] =>
  jetsEnVue(get()).flatMap((j) => j.lignes.flatMap((l) => l.consequences ?? [])).filter((c) => c.genre === 'prix');

/** Ouvre le Marchandage `mode` chez le marchand dont la visite est ouverte (`marchand.marchander`), le jet figé de
 *  l'opposant tombant au d100 `marchand` ; rend son étape. LDB 59 l.43 */
export function marchanderChezLeMarchand(get: () => Jeu, mode: 'achat' | 'vente', marchand: number): CascadeStep {
  lesDesA(1, marchand, () => get().fenetreChoisir('marchand', 'marchander', mode));
  return etapeCourante(get);
}

/** L'étape de Marchandage courante jetée, le dé du marchandeur tombant au d100 `d100` ; rend l'étape jetée. */
export function jeterLeMarchandage(get: () => Jeu, d100: number): CascadeStep {
  const id = etapeCourante(get).id;
  lesDesA(1, d100, () => get().jetLancer('cascade', id));
  return etapeCourante(get);
}

/** L'étape de Marchandage courante, jetée au d100 `d100` du marchandeur si elle ne l'est pas, validée et sa suite
 *  drainée (`reprendre`) ; rend ce que le journal a reçu de sa validation. */
export function validerLeMarchandage(get: () => Jeu, reprendre: () => void, d100?: number): EntreeDuJournal[] {
  if (d100 !== undefined) jeterLeMarchandage(get, d100);
  const j0 = get().lignesAuJournal;
  get().jetValider('cascade');
  reprendre();
  draineCascadeDifferee(get, reprendre);
  return journalDepuis(get(), j0);
}

/** Le port de test : Taille 10, Richesse 4, sans production. */
export const PORT_DE_TEST: PortProfile = { taille: 10, richesse: 4, production: [] } as PortProfile;
/** Le convoi qui porte la cargaison de la halle de test. */
export const CONVOI_DE_TEST = 'convoi-test';
/** L'identité du navire de campagne du port de test (`auPortDeTest`), son porteur de cargaison. */
export const NAVIRE_DE_TEST = 'navire-de-test';
const SCENE_DU_MARCHE = { id: 'scene-P', label: 'Port', dimensions: { w: 2, h: 2 }, layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }], entities: [], dialogues: [], triggers: [] };

/** Le groupe `party` à quai au port de test : le lot `lot-1` (20 Enc de bois à 10 CO) en cale, une offre de bois, 5000 CO
 *  à son premier héros. */
export function auPortDeTest(get: Get, set: Set, party: Combatant[]): void {
  seedBattleRng(1);
  set({
    party, battle: null, journal: [], pendingCascade: null, scene: SCENE_DU_MARCHE,
    worldMap: { id: 'm', nom: 'x', places: [{ id: 'P', label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'scene-P' }, port: PORT_DE_TEST }], routes: [] },
    vessel: { uid: NAVIRE_DE_TEST, vehicleId: 'cogue', jauges: moralDeTest(), cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 20, basePriceGold: 10 }], lastVoyageMilles: 0 },
    port: { placeId: 'P', label: 'Port', port: structuredClone(PORT_DE_TEST), offers: [{ cargoId: 'bois-mer', label: 'Bois', enc: 40, basePrice: 10, surplus: false }] },
  } as never);
  verserEnBourse(get, set, party[0].id, { gold: 5000, silver: 0, brass: 0 });
}

/** Le groupe `party` à la halle de test : le lot `lot-2` (20 Enc de vin à 10 CO) sur le convoi, une offre de vin, 5000
 *  CO à son premier héros. */
export function aLaHalleDeTest(get: Get, set: Set, party: Combatant[]): void {
  seedBattleRng(1);
  set({
    party, battle: null, vessel: null, worldMap: null, journal: [], pendingCascade: null, scene: SCENE_DU_MARCHE, rumeurs: [],
    possessions: [{ uid: CONVOI_DE_TEST, ownerId: party[0].id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] }],
    landMarket: { placeId: 'L', label: 'Halle', market: { taille: 10, richesse: 4, produits: [] }, offers: [{ id: 'vin-eau-de-vie', cargoId: 'vin-eau-de-vie', label: 'Vin', enc: 20, basePrice: 10, wine: false }] },
  } as never);
  set(persistCarriersCargo(get(), [{ carrierId: CONVOI_DE_TEST, cargo: [{ uid: 'lot-2', cargoId: 'vin-eau-de-vie', enc: 20, basePriceGold: 10 }] }]));
  verserEnBourse(get, set, party[0].id, { gold: 5000, silver: 0, brass: 0 });
}

/** Tranche l'étape de conclusion de vente courante par `cle` (« Conclure » ou « Refuser le marché »), puis la valide. */
export function trancherLaConclusion(get: () => Jeu, cle: 'conclure' | 'renoncer'): void {
  trancher(get, cle);
}

/** Le Marchandage de cargaison courant joué au dé `d100` du marchandeur et validé, la vente qui suit conclue (« Conclure »,
 *  le défaut de son étape) ; rend la variation du fait de prix que le journal en a reçu, `null` sans fait.
 *  `reprendre` rejoue l'enchaînement différé. */
export function marchanderEtLire(get: () => Jeu, reprendre: () => void, d100: number): number | null {
  poserLeDeDuMarchandeur(get, d100);
  get().jetValider('cascade');
  reprendre();
  draineCascadeDifferee(get, reprendre);
  const prix = get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'prix' ? [e.fait.valeur] : []));
  return prix.length ? garanti(prix.length === 1 ? prix[0] : undefined, prix.length, 'fait de prix unique du Marchandage') : null;
}
