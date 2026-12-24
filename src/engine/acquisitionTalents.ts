import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { fermeeALaRace } from '../data/schemas/catalogue/carrieresAleatoires';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { bonus, caracDeProfil } from './characteristics';
import type { CharKey, Combatant, TalentInstance } from './types';

const sommeDesBonus = (hero: PorteurDeTalents, termes: readonly { bonusOf: CharKey }[], cat: Catalogue): number =>
  termes.reduce((n, { bonusOf }) => n + bonus(caracDeProfil(hero, bonusOf, cat)), 0);

/** Le nombre de prises que permet le Maxi : du Talent, ou de sa spécialisation `spec` quand il se prend une fois par
 *  spécialisation, celles des autres déduites de la somme qui les borne. LDB 05 l.406 ; LDB 07 l.47 ; LDB 10 l.17-18, l.704 ; AA 13 l.55, l.72 ;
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
  if (max === 'sortsDuDomaine') return spec ? (entreeDe('gods', spec, cat)?.chaosSpells?.length ?? 0) : null;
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
 *  sinon toutes. LDB 07 l.105, l.156 ; LDB 10 l.17-18, l.548 ; LDB 46 l.177 ; CRB 021 l.13 */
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

/** La Compétence ou le Talent `ref` est-il interdit à l'espèce de `porteur` : lui ou sa Spécialisation réservé à d'autres races (`fermeeALaRace`), ou
 *  de ceux qu'elle s'interdit (`SpeciesData.interdits`) ? DPG 21 l.5, l.37 ; VDM 13 l.440, l.532 ; VDM 02 l.788 */
export function interditALEspece(porteur: Pick<Combatant, 'species'>, quoi: 'skill' | 'talent', ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  const dataset = quoi === 'skill' ? 'skills' : 'talents';
  const entree = entreeDe(dataset, ref.id, cat);
  return fermeeALaRace(entree, porteur.species, cat) || fermeeALaRace(entree?.specs?.find((s) => s.id === ref.spec), porteur.species, cat)
    || (entreeDe('species', porteur.species, cat)?.interdits?.[dataset].some((r) => refCouvre(r, ref)) ?? false);
}

/** Ce qui ferme au porteur l'offre et l'achat du Talent, ou `null` : son espèce (`interditALEspece`), l'identité d'emprunt `spec` déjà prise, que
 *  chaque Niveau désigne autre (`TalentData.identite`), puis le Maxi atteint (`talentMaxById`). Ce qu'il tient déjà lui reste. LDB 10 l.18, l.570 ; DPG 21 l.37 */
export function talentFerme(
  hero: PorteurDeTalents,
  talentId: string,
  spec: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): 'interditALEspece' | 'talentMax' | null {
  const entree = entreeDe('talents', talentId, cat);
  if (interditALEspece(hero, 'talent', { id: talentId, spec }, cat)) return 'interditALEspece';
  if (entree?.identite && hero.talents?.some(estLInstanceDe({ id: talentId, spec }))) return 'talentMax';
  const max = talentMaxById(hero, talentId, spec, cat);
  const tenues = parSpecialisation(entree?.max) && spec !== undefined
    ? prises(hero, talentId, (t) => memeSpecialisation(t.spec, spec))
    : talentAcquisitions(hero, talentId, spec, cat);
  return max != null && tenues >= max ? 'talentMax' : null;
}

/** Ce que l'acquisition d'un Talent lit et écrit sur son porteur. */
export type PorteurDeTalents = Pick<Combatant, 'characteristics' | 'species'> & { talents?: TalentInstance[] };

/** L'instance `x` est-elle le Talent `ref` (id et spécialisation) ? */
const estLInstanceDe = (ref: RefDesignee) => (x: TalentInstance): boolean => x.talentId === ref.id && memeSpecialisation(x.spec, ref.spec);

/**
 * ACQUISITION d'une instance de Talent — seule couture qui écrit `talents` : l'espèce et le Maxi la bornent
 * (`LDB 10 l.18`, `talentFerme`), puis l'instance existante gagne un `times`, ou une instance neuve est
 * posée. Rend `false`, sans rien écrire, quand le Talent est fermé.
 */
export function acquerirTalent(porteur: PorteurDeTalents, ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (talentFerme(porteur, ref.id, ref.spec, cat)) return false;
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
