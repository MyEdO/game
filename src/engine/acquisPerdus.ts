/** Les Talents et les Compétences qu'un effet ôte à leur porteur (op `perdreUnAcquis`). TOS 28 l.115-117 ; EDOC 103 l.34 */
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel as libelleDeRef } from '../data/schemas/catalogue/libelles';
import { ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import { memeSpecialisation } from '../data/schemas/grammaire/ref';
import { acquerirTalent } from './acquisitionTalents';
import { augmenterLaCompetence } from './character';
import { skillSlots, slotCovers, talentSlotsUpTo } from './careerSlots';
import type { DiceSpec } from './dice';
import type { ChoixDOp } from './opAChoix';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { slBonus } from './formule';
import type { Combatant } from './types';
import { estUnHeros } from './relations';

type Perte = Extract<GameOp, { op: 'perdreUnAcquis' }>;
/** Un Talent ou une Compétence d'un personnage, désigné par sa sorte, son id et sa spécialisation. */
export interface Acquis { sorte: Perte['parmi'][number]; id: string; spec?: string }

const refDe = ({ id, spec }: Acquis) => ({ id, ...(spec ? { spec } : {}) });

/** `a` tel que l'op le désigne, et l'acquis que `o` désigne. */
export const designation = (a: Acquis): Pick<Perte, 'talent' | 'skill'> => ({ [a.sorte]: refDe(a) });
/** L'acquis que désigne l'op `o`, `undefined` quand elle n'en désigne aucun. */
export function acquisDesigne(o: Perte): Acquis | undefined {
  if (o.talent) return { sorte: 'talent', id: o.talent.id, ...(o.talent.spec ? { spec: o.talent.spec } : {}) };
  return o.skill && { sorte: 'skill', id: o.skill.id, ...(o.skill.spec ? { spec: o.skill.spec } : {}) };
}

/** Un Talent qu'une option de création octroie est de la nature du porteur : rien ne l'en défait. DPG 19 ; HEPG 20 */
const estDeNaissance = (talentId: string, cat: Catalogue): boolean =>
  collectionDuCatalogue('optionsDeCreation', cat).some((o) => o.rangees.some((r) => (r.ops ?? []).some((op) => op.op === 'grantTalent' && op.talent.id === talentId)));

/** Ce que `o` peut ôter à `c`, hors de sa Carrière actuelle quand elle le dit : tout ce qu'elle nomme au hasard, sinon la
 *  première sorte qui en a. */
export function acquisAPerdre(c: Combatant, o: Perte, cat: Catalogue): Acquis[] {
  const niveaux = o.horsCarriere && c.career ? ligneDuHeros(c, c.career, cat) : [];
  const emplacements = { talent: talentSlotsUpTo(niveaux, Infinity, cat), skill: skillSlots(niveaux, Infinity, cat) };
  const acquis = ({
    talent: c.talents.filter((t) => t.times > 0 && !estDeNaissance(t.talentId, cat)).map((t) => ({ sorte: 'talent', id: t.talentId, ...(t.spec ? { spec: t.spec } : {}) })),
    skill: c.skills.filter((s) => s.advances > 0).map((s) => ({ sorte: 'skill', id: s.id, ...(s.spec ? { spec: s.spec } : {}) })),
  } satisfies Record<Acquis['sorte'], Acquis[]>);
  const parSorte = o.parmi.map((sorte) => acquis[sorte].filter((a) => !emplacements[sorte].some((slot) => slotCovers(slot, a.id, a.spec, cat))));
  return o.auHasard ? parSorte.flat() : parSorte.find((l) => l.length) ?? [];
}

/** Le nombre d'acquis que `o` ôte sous `ctx`. */
const nombreDAcquis = (o: Perte, ctx: OpsCtx): number => (o.parDR ? Math.max(0, slBonus(ctx, o.parDR)) : 1);

/** Les dés du tirage de `o` sur `c` : un par acquis perdu, ses faces ceux qui restent. */
export function desDesAcquis(c: Combatant, o: Perte, ctx: OpsCtx, cat: Catalogue): DiceSpec[] {
  if (!o.auHasard) return [];
  const { length } = acquisAPerdre(c, o, cat);
  return Array.from({ length: Math.min(length, nombreDAcquis(o, ctx)) }, (_, i) => ({ n: 1, sides: length - i }));
}

/** Les acquis que `lire` tire pour `o`, un dé à la fois ; le dernier restant n'en demande pas. */
export function acquisTires(c: Combatant, o: Perte, ctx: OpsCtx, lire: (rang: number) => number, cat: Catalogue): Acquis[] {
  const restants = acquisAPerdre(c, o, cat);
  return desDesAcquis(c, o, ctx, cat).flatMap(({ sides }, i) => restants.splice(sides > 1 ? lire(i) - 1 : 0, 1));
}

/** Les options du choix de `o`, clées par leur rang. */
export const choixDesAcquis = (acquis: readonly Acquis[], cat: Catalogue): ChoixDOp[] => acquis.map((a) => ({ key: cleDAcquis(a), label: libelleDAcquis(a, cat) }));

/** La clé stable d'un acquis : sa sorte, son id, puis sa spécialisation. */
export const cleDAcquis = (a: Acquis): string => [a.sorte, a.id, ...(a.spec ? [a.spec] : [])].join('/');
/** Le libellé affiché d'un acquis, lu au catalogue `cat`. */
export const libelleDAcquis = (a: Acquis, cat: Catalogue) => libelleDeRef(a.sorte === 'talent' ? 'talents' : 'skills', refDe(a), undefined, cat);

/** L'acquis que désigne `cle` (`cleDAcquis`). */
export function acquisDeLaCle(cle: string): Acquis {
  const [sorte, id, spec] = cle.split('/');
  return { sorte: sorte === 'talent' ? 'talent' : 'skill', id, ...(spec ? { spec } : {}) };
}

/** Ôte `a` à `c` : le Talent entier, une Augmentation de la Compétence, ou, `aNu`, toutes. Rend les Augmentations perdues. */
export function oterLAcquis(c: Combatant, a: Acquis, aNu: boolean): number {
  if (a.sorte === 'talent') {
    c.talents = c.talents.filter((t) => t.talentId !== a.id || !memeSpecialisation(t.spec, a.spec));
    return 0;
  }
  let perdues = 0;
  c.skills = c.skills.map((s) => {
    if (s.id !== a.id || !memeSpecialisation(s.spec, a.spec)) return s;
    perdues = aNu ? s.advances : 1;
    return { ...s, advances: s.advances - perdues };
  });
  return perdues;
}

/** `voleur` reçoit `a` et ses `augmentations` : un héros pourra l'acheter comme s'il était de sa Carrière, un autre l'a
 *  aussitôt. TOS 28 l.117 */
export function recevoirLAcquis(voleur: Combatant, a: Acquis, augmentations: number, label: string, cat: Catalogue): void {
  const ref = refDe(a);
  if (estUnHeros(voleur)) {
    voleur.activeEffects = [...(voleur.activeEffects ?? []), {
      label, bonus: 0, duration: { scale: 'permanent' }, passive: [a.sorte === 'talent' ? { op: 'grantCareerTalent', talent: ref } : { op: 'grantCareerSkill', skill: ref }],
    }];
    return;
  }
  if (a.sorte === 'talent') { acquerirTalent(voleur, ref, cat); return; }
  const tenue = voleur.skills.find((s) => s.id === a.id && memeSpecialisation(s.spec, a.spec));
  voleur.skills = voleur.skills.map((s) => ({ ...s }));
  augmenterLaCompetence(voleur.skills, ref, Math.max(0, augmentations - (tenue?.advances ?? 0)), cat);
}
