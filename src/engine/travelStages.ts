import type { LigneDeDR } from './types';
import { degreDuCiel, refDuDegre } from './ciel';
import type { ModLine } from './combat';
import { t } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { methodeDeFourrageSchema } from '../data/schemas/grammaire/valeurs/enums';
import { saisonSchema } from '../data/schemas/grammaire/valeurs/meteo';
import type { Id } from '../data/schemas/grammaire/ref';
import {
  fromDate,
  periodeALaDate,
  toDate,
  dansLeCreneau,
} from './clock';
import { garanti } from '../lib/garanti';
import { evalCondition, type ConditionCtx } from './flowCore';
import { slBonus, valeurSansActeur } from './formule';
import { issueDeMarge } from './issueDeTest';
import { isDoubleRoll } from './tests';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

/** EDOC 052 l.7-14 */
export type Season = (typeof saisonSchema.options)[number];

/** Une saison de météo (`weather.json › saisons[]`), que tire une Étape ou que nomme le calendrier. */
export type SaisonDeMeteo = EntreeDuDataset<'weather'>;

/** La saison du calendrier à la minute `gameTime` : celle des saisons de `saisonSchema` dont le début (`weather.json`)
 *  est le plus récent (`periodeALaDate`). EDOC 052 l.7-14 */
export function currentSeason(gameTime: number, cat: Catalogue = catalogueDuProcessus()): Season {
  const saisons = saisonSchema.options.map((id) => ({ id, debut: garanti(entreeDe('weather', id, cat)?.debut, id, 'début de la saison du calendrier') }));
  return periodeALaDate(gameTime, saisons, cat).id;
}

/** La minute où finit la `n`-ième saison qui suit celle de `gameTime`, celle-ci à 0. EDOC 052 l.7-14 */
export function finDeSaison(gameTime: number, n: number, cat: Catalogue = catalogueDuProcessus()): number {
  const { annee: year } = toDate(gameTime, cat);
  const annees = Array.from({ length: Math.ceil((n + 1) / saisonSchema.options.length) + 1 }, (_, i) => year + i);
  const debuts = annees.flatMap((an) => saisonSchema.options.map((id) => {
    const { mois: month, jour: day } = garanti(entreeDe('weather', id, cat)?.debut, id, 'début de la saison du calendrier');
    return fromDate({ annee: an, mois: month, jour: day, heure: 0, minute: 0 }, cat);
  }));
  return garanti(debuts.filter((d) => d > gameTime).sort((a, b) => a - b)[n], String(n), 'saison à venir');
}

/** La saison d'Étape à la minute `gameTime` sous le profil `profil` : parmi ses `saisons`, celles d'un lieu où passe la
 *  route, que juge `auLieu`, sinon celles qui n'en nomment aucun ; des datées, celle dont le début est le plus récent
 *  (`periodeALaDate`). EDOC 052 l.5 ; Lustria 83 l.21 ; LSS 35 l.13 */
export function saisonDuProfil(gameTime: number, profil: ProfilDeVoyage, auLieu: (milieu: string) => boolean, cat: Catalogue = catalogueDuProcessus()): SaisonDeMeteo {
  const saisons = profil.saisons.map((id) => garanti(entreeDe('weather', id, cat), id, 'saison du profil de voyage'));
  const duLieu = saisons.filter((s) => s.lieu && auLieu(s.lieu.id));
  const candidates = duLieu.length ? duLieu : saisons.filter((s) => !s.lieu);
  const datees = candidates.flatMap(({ debut, ...s }) => (debut ? [{ ...s, debut }] : []));
  return datees.length ? periodeALaDate(gameTime, datees, cat) : garanti(candidates[0], profil.id, 'saison sans lieu du profil de voyage');
}

/** EDOC 052 l.5-14 */
export type Weather = Id<'weatherCondition'>;

/** Le bateau de voyageurs, en route ou à quai où ils sont : le leur (`possede`) ou celui d'un passeur, sa voile, et ce que le voyage
 *  lui a coûté, des Blessures de coque (`coque`) ou des avaries (`avaries`). Lustria 83 l.15-16, l.96, l.131-146 */
export interface BateauDesVoyageurs {
  possede: boolean;
  voile: boolean;
  coque: boolean;
  avaries: boolean;
}

/** Le Mouvement le plus faible du groupe en route, s'il voyage tout entier en selle, et le bateau qui le porte. EDOC 050 l.7 ; Lustria 83 l.15-16 */
export interface GroupeEnRoute {
  mouvementMin: number;
  enSelle: boolean;
  bateau?: BateauDesVoyageurs;
}

/** Un profil du voyage par Étapes (`profils-de-voyage.json`). MyEdO/game#6498 */
export type ProfilDeVoyage = EntreeDuDataset<'profilsDeVoyage'>;

/** Le nombre d'Étapes du `trajet` : sa base (les siennes, sinon sa longueur à `kmParEtape` du `profil`, `etapesMax` au plus), les Étapes supplémentaires, puis les modificateurs du `profil` dans leur
 *  ordre, chacun quand sa Condition sur le `groupe` en route est vraie ; une division arrondit à l'inférieur (maison).
 *  EDOC 050 l.5, l.7, l.22 ; LSS 34 l.7 */
export function stageCount(
  trajet: { km: number; etapes?: number },
  groupe: GroupeEnRoute | undefined,
  profil: ProfilDeVoyage,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const base = trajet.etapes ?? Math.min(profil.etapesMax ?? Infinity, Math.max(1, Math.ceil(trajet.km / valeurSansActeur(profil.kmParEtape, cat))));
  const stages = base + (regle('voyage-etapes-supplementaires', cat) ? Math.floor(regle('voyage-etapes-supplementaires-nombre', cat)) : 0);
  const ctx: ConditionCtx = { flags: {}, gameTime: 0, ...(groupe ? { enRoute: { groupe }, bateau: groupe.bateau } : {}) };
  const modifie = profil.modificateurs.reduce((n, { when: quand, effet }) => {
    if (!evalCondition(quand, ctx, cat)) return n;
    return 'ajoute' in effet ? n + Math.floor(valeurSansActeur(effet.ajoute, cat)) : Math.floor(n / effet.divise);
  }, stages);
  return Math.max(1, modifie);
}

/** EDOC 052 l.80 */
export function weatherRangedUseless(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!degreDuCiel('temps', w, cat).rangedUseless;
}

/** EDOC 052 l.35 */
export function weatherPowderUseless(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!degreDuCiel('temps', w, cat).powderUseless;
}

/** EDOC 052 l.31, l.35, l.39, l.80 */
export function weatherVisibiliteM(w: Weather, cat: Catalogue): number | undefined {
  return degreDuCiel('temps', w, cat).visibiliteM;
}

/** EDOC 052 l.39, l.80 */
export function weatherMovementWalkOnly(w: Weather, cat: Catalogue): boolean {
  return !!degreDuCiel('temps', w, cat).movementWalkOnly;
}

/** Les lignes qu'ajoute le temps `w` au Test pour éviter une maladie, sur la cible ou au DR, nommées par lui. Lustria 83 l.52, l.56 */
export function lignesDeContractionDuTemps(w: Weather | undefined, cat: Catalogue): { mods: ModLine[]; modsDR: LigneDeDR[] } {
  if (!w) return { mods: [], modsDR: [] };
  const { label, contraction } = degreDuCiel('temps', w, cat);
  const ligne = { label: t('tp.modWeather', { weather: label }), famille: 'circonstance', ref: refDuDegre('temps', w) } as const;
  return {
    mods: contraction?.target === undefined ? [] : [{ ...ligne, value: contraction.target }],
    modsDR: contraction?.dr === undefined ? [] : [{ ...ligne, dr: contraction.dr }],
  };
}

/** Le temps `w` pénalise-t-il à la minute `gameTime` (`creneau`) ? Lustria 83 l.48 */
export function tempsPenalise(w: Weather, gameTime: number, cat: Catalogue): boolean {
  const { creneau } = degreDuCiel('temps', w, cat);
  return !creneau || dansLeCreneau(gameTime, creneau, cat);
}

/** EDOC 052 l.35 */
export function weatherLightningNervous(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!degreDuCiel('temps', w, cat).lightningNervous;
}

/** LDB 09 l.560-562 */
export type ForageMethod = (typeof methodeDeFourrageSchema.options)[number];

/** Ce qui fourrage : sa méthode, et le rendement qu'il porte en propre (`ActivityDef.rendement`). DSLF 118 l.7, l.15 */
export type Fourrage = { fourrage: ForageMethod } & Pick<EntreeDuDataset<'activities'>, 'rendement' | 'facteurAuCritique'>;

/** Le vivre que rapporte un fourrage. LDB 09 l.556 */
export const vivreDuFourrage = (cat: Catalogue): Id<'trapping'> =>
  garanti(entreeDe('regles', 'trouver-de-la-nourriture', cat)?.vivreDuFourrage, 'trouver-de-la-nourriture', 'vivre du fourrage').id;

/** Le rendement du fourrage `f` : le sien, sinon celui de sa méthode à la fiche `trouver-de-la-nourriture` sous `cat`.
 *  LDB 09 l.560-562 ; CRB 030 l.25, l.27 ; DSLF 118 l.7, l.15 */
const rendementDuFourrage = ({ fourrage: methode, rendement }: Fourrage, cat: Catalogue) =>
  rendement ?? garanti(entreeDe('regles', 'trouver-de-la-nourriture', cat)?.fourrage, 'trouver-de-la-nourriture', 'rendement du fourrage')[methode];

/** Les personnes que nourrit le Test `test` du fourrage `f` (`rendementDuFourrage`), autant de fois à la réussite critique que le dit
 *  `facteurAuCritique`.
 *  LDB 09 l.560-562 ; CRB 030 l.25, l.27 ; DSLF 119 l.47 */
export function forageYield(test: { success: boolean; sl: number; roll?: number }, f: Fourrage, cat: Catalogue): number {
  if (!test.success) return 0;
  const { aLaReussite, parDR } = rendementDuFourrage(f, cat);
  const fois = test.roll !== undefined && isDoubleRoll(test.roll) ? f.facteurAuCritique ?? 1 : 1;
  return fois * (aLaReussite + slBonus({ issue: issueDeMarge(test.sl) }, parDR));
}

/** Ce que rapporte au chasseur un Test réussi du fourrage `f`, au DR du Test : le `gibier` visé, autant de bêtes que
 *  le rendement (`rendementDuFourrage`) nourrit ses jours, une au moins ; sans lui, le rendement en rations.
 *  DSLF 121 l.13-15 ; MyEdO/game#7466 */
export function priseDeChasse(f: Fourrage, gibier: string | undefined, cat: Catalogue): Extract<GameOp, { op: 'giveTrapping' }> {
  const { aLaReussite: count, parDR } = rendementDuFourrage(f, cat);
  if (gibier === undefined) return { op: 'giveTrapping', objet: { id: vivreDuFourrage(cat) }, count, parDR, provenance: 'nature' };
  const { jours } = garanti(entreeDe('trappings', gibier, cat)?.gibier, gibier, 'gibier');
  return { op: 'giveTrapping', objet: { id: gibier }, count, parDR, parTranche: jours };
}

