import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memeSpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
import { bonus, caracDeProfil } from './characteristics';
import type { Combatant, TalentInstance } from './types';

type MaxiDeTalent = EntreeDuDataset<'talents'>['max'];

const priseUneFoisParSpec = (max: MaxiDeTalent | undefined): max is Extract<MaxiDeTalent, { parSpecialisation: 1 }> =>
  max != null && typeof max === 'object' && 'parSpecialisation' in max;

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
  if (max.bonusOf) return bonus(caracDeProfil(hero, max.bonusOf, cat));
  return max.parSpecialisation;
}

/** LDB 07 l.105, l.156 ; LDB 10 l.17-18, l.548 ; LDB 46 l.177 ; CRB 021 l.13 */
export function talentAcquisitions(
  hero: Pick<PorteurDeTalents, 'talents'>,
  talentId: string,
  spec: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const entree = entreeDe('talents', talentId, cat);
  const parSpec = entree?.grantsArcaneDomain === true || (priseUneFoisParSpec(entree?.max) && !entree?.max.bonusOf);
  return (hero.talents ?? [])
    .filter((t) => t.talentId === talentId && (!parSpec || memeSpecialisation(t.spec, spec)))
    .reduce((n, t) => n + t.times, 0);
}

/** Le héros a-t-il atteint le Maxi de ce Talent (`talentAcquisitions`), ou déjà pris l'identité d'emprunt `spec` que chaque
 *  Niveau désigne autre (`TalentData.identite`), ou cette spécialisation d'un Maxi par spécialisation. LDB 10 l.570 ;
 *  CRB 021 l.13 ; HEPG 29 l.13-15 */
export function talentMaxReached(
  hero: PorteurDeTalents,
  talentId: string,
  spec: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const talent = entreeDe('talents', talentId, cat);
  if ((talent?.identite || priseUneFoisParSpec(talent?.max)) && hero.talents?.some(estLInstanceDe({ id: talentId, spec }))) return true;
  const max = talentMaxById(hero, talentId, spec, cat);
  return max != null && talentAcquisitions(hero, talentId, spec, cat) >= max;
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
