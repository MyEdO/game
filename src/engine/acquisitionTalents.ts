import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { fermeeALaRace } from '../data/schemas/catalogue/carrieresAleatoires';
import { memeSpecialisation, refCouvre, type RefDesignee, type RefTypee } from '../data/schemas/grammaire/ref';
import { entreesDeSpecs } from '../data/schemas/catalogue/ids';
import { bonus, caracDeProfil } from './characteristics';
import { isPrayerFamily } from './combatFeatures/types';
import { specsBornees } from '../data/schemas/catalogue/ids';
import { estArcaneDuChaos, sortDeLEdition } from './grimoire';
import type {
  CharKey,
  Combatant,
  TalentInstance,
} from './types';

const sommeDesBonus = (hero: PorteurDeTalents, termes: readonly { bonusOf: CharKey }[], cat: Catalogue): number =>
  termes.reduce((n, { bonusOf }) => n + bonus(caracDeProfil(hero, bonusOf, cat)), 0);

/** Le nombre de prises que permet le Maxi : du Talent, ou de sa spécialisation `spec` quand il se prend une fois par
 *  spécialisation, celles des autres déduites de la somme qui les borne. LDB 06 l.90 ; LDB 07 l.47 ; LDB 10 l.17-18, l.701 ; AA 86 l.55, l.69 ;
 *  CRB 021 l.13 ; DPG 21 l.165-173. */
export function talentMaxById(
  hero: PorteurDeTalents,
  talentId: string,
  spec: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number | null {
  const max = entreeDe('talents', talentId, cat)?.max;
  if (max == null) return null;
  if (typeof max === 'number') return max;
  if (max === 'sortsDuDomaine') {
    if (!spec) return null;
    const { chaosSpells = [], arcanesDuChaos } = entreeDe('gods', spec, cat) ?? {};
    const sorts = arcanesDuChaos ? collectionDuCatalogue('spells', cat).filter((sort) => estArcaneDuChaos(sort, cat)) : chaosSpells.flatMap((id) => entreeDe('spells', id, cat) ?? []);
    return sorts.filter((sort) => sortDeLEdition(sort, cat)).length;
  }
  if (!('parSpecialisation' in max)) return sommeDesBonus(hero, [max], cat);
  if (!max.sum) return max.parSpecialisation;
  const somme = sommeDesBonus(hero, max.sum, cat);
  if (spec === undefined) return somme;
  return Math.max(0, Math.min(max.parSpecialisation, somme - prises(hero, talentId, (t) => !memeSpecialisation(t.spec, spec))));
}

/** Les prises du Talent `talentId` dont l'instance passe `filtre`. */
const prises = (hero: Pick<PorteurDeTalents, 'talents'>, talentId: string, filtre: (t: TalentInstance) => boolean): number =>
  (hero.talents ?? []).filter((t) => t.talentId === talentId && filtre(t)).reduce((n, t) => n + t.times, 0);

/** Le Maxi de `max` se compte-t-il par spécialisation ? CRB 021 l.13 */
const parSpecialisation = (max: EntreeDuDataset<'talents'>['max'] | undefined) =>
  (max != null && typeof max === 'object' && 'parSpecialisation' in max ? max : undefined);

/** Les prises que compte le prix de la suivante : celles de la spécialisation `spec` quand elle seule borne le Talent,
 *  sinon toutes. LDB 07 l.105, l.156 ; LDB 10 l.17-18, l.546 ; LDB 46 l.180 ; CRB 021 l.13 */
export function talentAcquisitions(
  hero: Pick<PorteurDeTalents, 'talents'>,
  talentId: string,
  spec: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const entree = entreeDe('talents', talentId, cat);
  const maxi = parSpecialisation(entree?.max);
  const parSpec = entree?.grantsArcaneDomain === true || (maxi !== undefined && !maxi.sum);
  return prises(hero, talentId, (t) => !parSpec || memeSpecialisation(t.spec, spec));
}

/** Le dieu que sert le Talent de Prière `ref` ; aucun pour un autre Talent. LDB 10 l.105, l.619 */
const dieuDuTalent = (ref: RefDesignee, cat: Catalogue): EntreeDuDataset<'gods'> | undefined =>
  (isPrayerFamily(entreeDe('talents', ref.id, cat)?.combat?.castingKind) ? entreeDe('gods', ref.spec, cat) : undefined);

/** La Compétence ou le Talent `ref` est-il interdit à l'espèce de `porteur` : lui, sa Spécialisation ou le dieu qu'il sert (`dieuDuTalent`) réservé à d'autres races (`fermeeALaRace`), ou
 *  de ceux qu'elle s'interdit (`SpeciesData.interdits`), sans Trait qui le lève ? DPG 21 l.5, l.37 ; VDM 83 l.81, l.173 ; VDM 13 l.24 ;
 *  LDB 37 l.17 ; NADJ 52 l.19 ; Lustria 67 l.117 */
export function interditALEspece(porteur: Pick<Combatant, 'species'> & { traits?: Combatant['traits'] }, quoi: 'skill' | 'talent', ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  const dataset = quoi === 'skill' ? 'skills' : 'talents';
  const entree = entreeDe(dataset, ref.id, cat);
  const interdits = entreeDe('species', porteur.species, cat)?.interdits;
  const leveParUnTrait = interdits?.leves?.some((l) => l.skills.some((r) => refCouvre(r, ref)) && porteur.traits?.some((t) => t.id === l.trait.id));
  return fermeeALaRace(entree, porteur.species, cat) || (quoi === 'talent' && fermeeALaRace(dieuDuTalent(ref, cat), porteur.species, cat))
    || fermeeALaRace(entree && entreesDeSpecs(entree, cat).find((s) => s.id === ref.spec), porteur.species, cat)
    || (!!interdits?.[dataset].some((r) => refCouvre(r, ref)) && !(quoi === 'skill' && leveParUnTrait));
}

/** Le Talent de Prière `ref` est-il d'un autre culte que ceux qui bornent `porteur` (`culteBorne`) ? AA 24 l.25 */
export function horsDuCulte(porteur: Pick<Combatant, 'culteBorne'>, ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  const borne = entreeDe('careers', porteur.culteBorne, cat)?.talentALaPlaceDe;
  return !!borne && ref.spec !== undefined && isPrayerFamily(entreeDe('talents', ref.id, cat)?.combat?.castingKind)
    && specsBornees('talents', borne, cat)?.includes(ref.spec) === false;
}

/** Le Talent de `hero` qui prédit sa mort, et ce qu'il en fait ; `undefined` sans lui. LDB 10 l.313 ; CRB 021 l.203 */
export function talentDeDestinee(hero: Pick<PorteurDeTalents, 'talents'>, cat: Catalogue = catalogueDuProcessus()) {
  for (const { talentId, times } of hero.talents ?? []) {
    const destinee = entreeDe('talents', talentId, cat)?.destinee;
    if (destinee && times > 0) return { ...destinee, talentId };
  }
  return undefined;
}

/** La mort que le Talent `talentId` de `hero` lui prédit en toutes lettres. LDB 10 l.313 ; CRB 021 l.203 */
export const predictionDuTalent = ({ destinee }: Pick<Combatant, 'destinee'>, talentId: string, cat: Catalogue): string | undefined =>
  (destinee?.nature === 'convenue' && entreeDe('talents', talentId, cat)?.destinee ? destinee.texte : undefined);

/** La prédiction qu'écrivent les Talents `ecrits` d'un profil ou d'une fiche, au porteur qui en naît. LDB 10 l.313 ; CRB 021 l.203 */
export function predictionEcrite(ecrits: readonly { prediction?: string }[]): Pick<Combatant, 'destinee'> {
  const texte = ecrits.find((t) => t.prediction !== undefined)?.prediction;
  return texte === undefined ? {} : { destinee: { nature: 'convenue', texte } };
}

/** Le porteur a-t-il atteint le Maxi du Talent, ou celui de sa spécialisation `spec` (`talentMaxById`) ? LDB 10 l.18, l.568 ; DPG 21 l.49 */
export function talentMaxReached(
  hero: PorteurDeTalents,
  talentId: string,
  spec: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const max = talentMaxById(hero, talentId, spec, cat);
  const tenues = parSpecialisation(entreeDe('talents', talentId, cat)?.max) && spec !== undefined
    ? prises(hero, talentId, (t) => memeSpecialisation(t.spec, spec))
    : talentAcquisitions(hero, talentId, spec, cat);
  return max != null && tenues >= max;
}

/** Ce que l'acquisition d'un Talent lit et écrit sur son porteur. */
export type PorteurDeTalents = Pick<Combatant, 'characteristics' | 'species'> & { talents?: TalentInstance[] } & Partial<Pick<Combatant, 'skills' | 'traits' | 'culteBorne'>>;

/** Ce que porte un combattant et qui peut lui fermer une acquisition. */
export type TenuParLePorteur = RefTypee<'talent' | 'trait' | 'skill'>;

/** Le catalogue de chaque sorte d'acquisition. */
export const DATASET_DU_TENU = { talent: 'talents', trait: 'traits', skill: 'skills' } as const satisfies Record<TenuParLePorteur['type'], string>;

/** Ce que `r` déclare incompatible (`incompatible`). */
const exclusDe = (r: TenuParLePorteur, cat: Catalogue): readonly TenuParLePorteur[] => entreeDe(DATASET_DU_TENU[r.type], r.id, cat)?.incompatible ?? [];

/** Le Talent, le Trait ou la Compétence que tient `porteur` et qui lui ferme l'acquisition de `vise`, que l'un ou l'autre le
 *  déclare (`incompatible`) ; `null` sans lui. CRB 021 l.394 ; CRB 115 l.174 ; VDM 19 l.59 */
export function incompatibiliteDe(porteur: Pick<PorteurDeTalents, 'talents' | 'skills' | 'traits'>, vise: RefTypee<'talent' | 'skill'>, cat: Catalogue = catalogueDuProcessus()): TenuParLePorteur | null {
  const tenus: TenuParLePorteur[] = [
    ...(porteur.talents ?? []).map((x) => ({ type: 'talent' as const, id: x.talentId })),
    ...(porteur.traits ?? []).map((x) => ({ type: 'trait' as const, id: x.id })),
    ...(porteur.skills ?? []).filter((x) => x.advances > 0).map((x) => ({ type: 'skill' as const, id: x.id })),
  ];
  const meme = (a: TenuParLePorteur) => (b: TenuParLePorteur): boolean => a.type === b.type && a.id === b.id;
  return tenus.find((tenu) => exclusDe(tenu, cat).some(meme(vise)) || exclusDe(vise, cat).some(meme(tenu))) ?? null;
}

/** Ce qui ferme à `porteur` une prise de plus du Talent `ref` : son espèce (`interditALEspece`), son culte
 *  (`horsDuCulte`), son Maxi (`talentMaxReached`), ou ce qu'il tient d'incompatible (`incompatibiliteDe`) ; `null` s'il peut la prendre. Verdict
 *  unique de l'offre, du refus et de l'acquisition (`acquerirTalent`). LDB 10 l.18 ; CRB 021 l.394 ; DPG 21 l.37 */
export function refusDeLaPrise(porteur: PorteurDeTalents, ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): { motif: 'interditALEspece' | 'horsDuCulte' | 'talentMax' } | { motif: 'incompatible'; avec: TenuParLePorteur } | null {
  if (interditALEspece(porteur, 'talent', ref, cat)) return { motif: 'interditALEspece' };
  if (horsDuCulte(porteur, ref, cat)) return { motif: 'horsDuCulte' };
  if (talentMaxReached(porteur, ref.id, ref.spec, cat)) return { motif: 'talentMax' };
  const avec = incompatibiliteDe(porteur, { type: 'talent', id: ref.id }, cat);
  return avec && { motif: 'incompatible', avec };
}

/** L'instance `x` est-elle le Talent `ref` (id et spécialisation) ? */
const estLInstanceDe = (ref: RefDesignee) => (x: TalentInstance): boolean => x.talentId === ref.id && memeSpecialisation(x.spec, ref.spec);

/**
 * ACQUISITION d'une instance de Talent — seule couture qui écrit `talents` : l'espèce, le Maxi et les incompatibilités
 * bornent (`refusDeLaPrise`), puis l'instance existante gagne un `times`, ou une instance neuve est
 * posée. Rend `false`, sans rien écrire, quand la prise est refusée.
 */
export function acquerirTalent(porteur: PorteurDeTalents, ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (refusDeLaPrise(porteur, ref, cat)) return false;
  const talents = porteur.talents ?? [];
  const meme = estLInstanceDe(ref);
  porteur.talents = talents.some(meme)
    ? talents.map((x) => (meme(x) ? { ...x, times: x.times + 1 } : x))
    : [...talents, { talentId: ref.id, ...(ref.spec ? { spec: ref.spec } : {}), times: 1 }];
  return true;
}

/** INVERSE d'`acquerirTalent` : l'instance perd un `times`, et disparaît au dernier. */
export function retirerTalent(porteur: PorteurDeTalents, ref: RefDesignee): void {
  const talents = porteur.talents ?? [];
  const meme = estLInstanceDe(ref);
  const instance = talents.find(meme);
  if (!instance) return;
  porteur.talents = instance.times > 1
    ? talents.map((x) => (meme(x) ? { ...x, times: x.times - 1 } : x))
    : talents.filter((x) => !meme(x));
}
