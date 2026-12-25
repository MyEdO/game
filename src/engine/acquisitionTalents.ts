import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memeSpecialisation, type RefDesignee, type RefTypee } from '../data/schemas/grammaire/ref';
import { bonus, caracDeProfil } from './characteristics';
import { sortDeLEdition } from './grimoire';
import type { Combatant, Destinee, TalentInstance } from './types';

/** LDB 05 l.406 ; LDB 07 l.47 ; LDB 10 l.17-18, l.704 ; AA 13 l.55, l.72. */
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
    return (entreeDe('gods', spec, cat)?.chaosSpells ?? []).filter((id) => {
      const sort = entreeDe('spells', id, cat);
      return sort !== undefined && sortDeLEdition(sort, cat);
    }).length;
  }
  return 'bonusOf' in max ? bonus(caracDeProfil(hero, max.bonusOf, cat)) : max.parSpecialisation;
}

/** LDB 07 l.105, l.156 ; LDB 10 l.17-18, l.548 ; LDB 46 l.177 ; CRB 021 l.13 */
export function talentAcquisitions(
  hero: Pick<PorteurDeTalents, 'talents'>,
  talentId: string,
  spec: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const entree = entreeDe('talents', talentId, cat);
  const parSpec = entree?.grantsArcaneDomain === true || (entree?.max != null && typeof entree.max === 'object' && !('bonusOf' in entree.max));
  return (hero.talents ?? [])
    .filter((t) => t.talentId === talentId && (!parSpec || memeSpecialisation(t.spec, spec)))
    .reduce((n, t) => n + t.times, 0);
}

/** Le Talent de `hero` qui prédit sa mort, et ce qu'il en fait ; `undefined` sans lui. LDB 10 l.315 ; CRB 021 l.203 */
export function talentDeDestinee(hero: Pick<PorteurDeTalents, 'talents'>, cat: Catalogue = catalogueDuProcessus()) {
  for (const { talentId, times, spec } of hero.talents ?? []) {
    const destinee = entreeDe('talents', talentId, cat)?.destinee;
    if (destinee && times > 0) return { ...destinee, talentId, spec };
  }
  return undefined;
}

/** La prédiction de la mort de `hero` : la sienne, sinon celle que nomme son Talent. LDB 10 l.315 ; CRB 021 l.203 */
export function destineeDe(hero: Pick<Combatant, 'talents' | 'destinee'>, cat: Catalogue = catalogueDuProcessus()): Destinee | undefined {
  const spec = hero.destinee ? undefined : talentDeDestinee(hero, cat)?.spec;
  return spec ? { nature: 'convenue', texte: spec } : hero.destinee;
}

/** Le héros a-t-il atteint le Maxi de ce Talent (`talentAcquisitions`), ou pris cette spécialisation autant qu'il l'admet
 *  (`parSpecialisation`).
 *  LDB 10 l.570 ; DPG 21 l.49 */
export function talentMaxReached(
  hero: PorteurDeTalents,
  talentId: string,
  spec: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const max = talentMaxById(hero, talentId, spec, cat);
  const borne = entreeDe('talents', talentId, cat)?.max;
  const parSpec = borne && typeof borne === 'object' && 'parSpecialisation' in borne ? borne.parSpecialisation : Infinity;
  const deLaSpec = hero.talents?.find(estLInstanceDe({ id: talentId, spec }))?.times ?? 0;
  return deLaSpec >= parSpec || (max != null && talentAcquisitions(hero, talentId, spec, cat) >= max);
}

/** Ce que l'acquisition d'un Talent lit et écrit sur son porteur. */
export type PorteurDeTalents = Pick<Combatant, 'characteristics'> & { talents?: TalentInstance[] } & Partial<Pick<Combatant, 'skills' | 'traits'>>;

/** Ce que porte un combattant et qui peut lui fermer une acquisition. */
export type TenuParLePorteur = RefTypee<'talent' | 'trait' | 'skill'>;

/** Ce que `r` déclare incompatible (`incompatible`), rien pour une Compétence. */
const exclusDe = (r: TenuParLePorteur, cat: Catalogue): readonly TenuParLePorteur[] =>
  (r.type === 'skill' ? undefined : entreeDe(r.type === 'talent' ? 'talents' : 'traits', r.id, cat)?.incompatible) ?? [];

/** Le Talent, le Trait ou la Compétence que tient `porteur` et qui lui ferme l'acquisition de `vise`, que l'un ou l'autre le
 *  déclare (`incompatible`) ; `null` sans lui. CRB 021 l.394 ; CRB 115 l.174 */
export function incompatibiliteDe(porteur: Pick<PorteurDeTalents, 'talents' | 'skills' | 'traits'>, vise: RefTypee<'talent' | 'skill'>, cat: Catalogue = catalogueDuProcessus()): TenuParLePorteur | null {
  const tenus: TenuParLePorteur[] = [
    ...(porteur.talents ?? []).map((x) => ({ type: 'talent' as const, id: x.talentId })),
    ...(porteur.traits ?? []).map((x) => ({ type: 'trait' as const, id: x.id })),
    ...(porteur.skills ?? []).filter((x) => x.advances > 0).map((x) => ({ type: 'skill' as const, id: x.id })),
  ];
  const meme = (a: TenuParLePorteur) => (b: TenuParLePorteur): boolean => a.type === b.type && a.id === b.id;
  return tenus.find((tenu) => exclusDe(tenu, cat).some(meme(vise)) || exclusDe(vise, cat).some(meme(tenu))) ?? null;
}

/** Ce qui ferme à `porteur` une prise de plus du Talent `ref` : son Maxi (`talentMaxReached`), ou ce qu'il tient
 *  d'incompatible (`incompatibiliteDe`) ; `null` s'il peut la prendre. Verdict unique de l'offre, du refus et de
 *  l'acquisition (`acquerirTalent`). LDB 10 l.18 ; CRB 021 l.394 */
export function refusDeLaPrise(porteur: PorteurDeTalents, ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): { motif: 'talentMax' } | { motif: 'incompatible'; avec: TenuParLePorteur } | null {
  if (talentMaxReached(porteur, ref.id, ref.spec, cat)) return { motif: 'talentMax' };
  const avec = incompatibiliteDe(porteur, { type: 'talent', id: ref.id }, cat);
  return avec && { motif: 'incompatible', avec };
}

/** L'instance `x` est-elle le Talent `ref` (id et spécialisation) ? */
const estLInstanceDe = (ref: RefDesignee) => (x: TalentInstance): boolean => x.talentId === ref.id && memeSpecialisation(x.spec, ref.spec);

/**
 * ACQUISITION d'une instance de Talent — seule couture qui écrit `talents` : le Maxi et les incompatibilités bornent
 * (`refusDeLaPrise`), puis l'instance existante gagne un `times`, ou une instance neuve est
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
