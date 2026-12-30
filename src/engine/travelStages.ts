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
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { fromBrass, toBrass, toMoney } from './money';

/** EDOC 08 l.52-59 */
export type Season = (typeof saisonSchema.options)[number];

/** Une saison de météo (`weather.json › saisons[]`), que tire une Étape ou que nomme le calendrier. */
export type SaisonDeMeteo = EntreeDuDataset<'weather'>;

/** La saison du calendrier à la minute `gameTime` : celle des saisons de `saisonSchema` dont le début (`weather.json`)
 *  est le plus récent (`periodeALaDate`). EDOC 08 l.52-59 */
export function currentSeason(gameTime: number, cat: Catalogue = catalogueDuProcessus()): Season {
  const saisons = saisonSchema.options.map((id) => ({ id, debut: garanti(entreeDe('weather', id, cat)?.debut, id, 'début de la saison du calendrier') }));
  return periodeALaDate(gameTime, saisons, cat).id;
}

/** La minute où finit la `n`-ième saison qui suit celle de `gameTime`, celle-ci à 0. EDOC 08 l.52-59 */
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
 *  (`periodeALaDate`). EDOC 08 l.50 ; Lustria 83 l.21 ; LSS 35 l.13 */
export function saisonDuProfil(gameTime: number, profil: ProfilDeVoyage, auLieu: (milieu: string) => boolean, cat: Catalogue = catalogueDuProcessus()): SaisonDeMeteo {
  const saisons = profil.saisons.map((id) => garanti(entreeDe('weather', id, cat), id, 'saison du profil de voyage'));
  const duLieu = saisons.filter((s) => s.lieu && auLieu(s.lieu.id));
  const candidates = duLieu.length ? duLieu : saisons.filter((s) => !s.lieu);
  const datees = candidates.flatMap(({ debut, ...s }) => (debut ? [{ ...s, debut }] : []));
  return datees.length ? periodeALaDate(gameTime, datees, cat) : garanti(candidates[0], profil.id, 'saison sans lieu du profil de voyage');
}

/** EDOC 08 l.50-59 */
export type Weather = Id<'weatherCondition'>;

/** Le Mouvement le plus faible du groupe en route, et s'il voyage tout entier en selle. EDOC 08 l.25 */
export interface GroupeEnRoute {
  mouvementMin: number;
  enSelle: boolean;
}

/** Un profil du voyage par Étapes (`profils-de-voyage.json`). MyEdO/game#6498 */
export type ProfilDeVoyage = EntreeDuDataset<'profilsDeVoyage'>;

/** Le nombre d'Étapes du `trajet` : sa base (les siennes, sinon sa longueur à `kmParEtape` du `profil`, `etapesMax` au plus), les Étapes supplémentaires, puis les modificateurs du `profil` dans leur
 *  ordre, chacun quand sa Condition sur le `groupe` en route est vraie ; une division arrondit à l'inférieur (maison).
 *  EDOC 08 l.23, l.25, l.40 ; LSS 34 l.7 */
export function stageCount(
  trajet: { km: number; etapes?: number },
  groupe: GroupeEnRoute | undefined,
  profil: ProfilDeVoyage,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const base = trajet.etapes ?? Math.min(profil.etapesMax ?? Infinity, Math.max(1, Math.ceil(trajet.km / valeurSansActeur(profil.kmParEtape, cat))));
  const stages = base + (regle('voyage-etapes-supplementaires', cat) ? Math.floor(regle('voyage-etapes-supplementaires-nombre', cat)) : 0);
  const ctx: ConditionCtx = { flags: {}, gameTime: 0, ...(groupe ? { enRoute: { groupe } } : {}) };
  const modifie = profil.modificateurs.reduce((n, { when: quand, effet }) => {
    if (!evalCondition(quand, ctx, cat)) return n;
    return 'ajoute' in effet ? n + Math.floor(valeurSansActeur(effet.ajoute, cat)) : Math.floor(n / effet.divise);
  }, stages);
  return Math.max(1, modifie);
}

/** EDOC 08 l.127 */
export function weatherRangedUseless(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!degreDuCiel('temps', w, cat).rangedUseless;
}

/** EDOC 08 l.82 */
export function weatherPowderUseless(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!degreDuCiel('temps', w, cat).powderUseless;
}

/** EDOC 08 l.76, l.82, l.86, l.127 */
export function weatherVisibiliteM(w: Weather, cat: Catalogue): number | undefined {
  return degreDuCiel('temps', w, cat).visibiliteM;
}

/** EDOC 08 l.86, l.127 */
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
  return !creneau || dansLeCreneau(gameTime, creneau);
}

/** EDOC 08 l.82 */
export function weatherLightningNervous(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!degreDuCiel('temps', w, cat).lightningNervous;
}

/** LDB 09 l.562-564 */
export type ForageMethod = (typeof methodeDeFourrageSchema.options)[number];

/** Le rendement de la méthode `methode`, à la fiche de règle `regle` sous `cat`. LDB 09 l.562-564 ; CRB 030 l.25, l.27 ; DSLF 118 l.7, l.15 */
const rendementDuFourrage = (methode: ForageMethod, cat: Catalogue, regle = 'trouver-de-la-nourriture') =>
  garanti(entreeDe('regles', regle, cat)?.fourrage, regle, 'rendement du fourrage')[methode];

/** Les personnes que nourrit le Test `test` par la méthode `methode`, à la règle `regle` de l'Activité (`rendementDuFourrage`).
 *  LDB 09 l.562-564 ; CRB 030 l.25, l.27 */
export function forageYield(test: { success: boolean; sl: number }, methode: ForageMethod, cat: Catalogue, regle?: string): number {
  if (!test.success) return 0;
  const { aLaReussite, parDR } = rendementDuFourrage(methode, cat, regle);
  return aLaReussite + slBonus({ issue: issueDeMarge(test.sl) }, parDR);
}

/** Ce que rapporte au chasseur un Test réussi de la méthode `methode`, au DR du Test : le `gibier` visé, autant de bêtes que
 *  le rendement (`rendementDuFourrage`) nourrit ses jours, une au moins ; sans lui, le rendement en rations.
 *  DSLF 121 l.13-15 ; MyEdO/game#7466 */
export function priseDeChasse(methode: ForageMethod, gibier: string | undefined, cat: Catalogue, regle?: string): Extract<GameOp, { op: 'giveTrapping' }> {
  const { aLaReussite: count, parDR } = rendementDuFourrage(methode, cat, regle);
  if (gibier === undefined) return { op: 'giveTrapping', objet: { id: 'ration' }, count, parDR, provenance: 'nature' };
  const { jours } = garanti(entreeDe('trappings', gibier, cat)?.gibier, gibier, 'gibier');
  return { op: 'giveTrapping', objet: { id: gibier }, count, parDR, parTranche: jours };
}

/** Les ops que l'Activité `def` déclare à l'achèvement de son Test étendu (`extended.acheve`), l'objet donné au prix de ses
 *  `etapes` (`extended.prixParEtape`), doublé au dernier DR `sl` positif. PUR. EDOC 8 l.161 ; DSLF 118 l.57 */
export function opsDeLAchevement(def: Pick<EntreeDuDataset<'activities'>, 'extended'>, etapes: number, sl: number): readonly GameOp[] | undefined {
  const { acheve, prixParEtape } = def.extended ?? {};
  if (!prixParEtape) return acheve;
  const price = fromBrass(toBrass(toMoney(prixParEtape)) * etapes * (sl > 0 ? 2 : 1));
  return acheve?.map((o) => (o.op === 'giveTrapping' ? { ...o, price } : o));
}
