import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memeSpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
import { bonus, caracDeProfil } from './characteristics';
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
  if (max === 'sortsDuDomaine') return spec ? (entreeDe('gods', spec, cat)?.chaosSpells?.length ?? 0) : null;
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
export type PorteurDeTalents = Pick<Combatant, 'characteristics'> & { talents?: TalentInstance[] };

/** L'instance `x` est-elle le Talent `ref` (id et spécialisation) ? */
const estLInstanceDe = (ref: RefDesignee) => (x: TalentInstance): boolean => x.talentId === ref.id && memeSpecialisation(x.spec, ref.spec);

/**
 * ACQUISITION d'une instance de Talent — seule couture qui écrit `talents` : le Maxi borne
 * (`LDB 10 l.18`, `talentMaxReached`), puis l'instance existante gagne un `times`, ou une instance neuve est
 * posée. Rend `false`, sans rien écrire, quand le Maxi est atteint.
 */
export function acquerirTalent(porteur: PorteurDeTalents, ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (talentMaxReached(porteur, ref.id, ref.spec, cat)) return false;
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
