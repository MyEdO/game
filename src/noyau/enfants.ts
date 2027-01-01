/**
 * LES ENFANTS — l'op `concevoir` : le consentement de chaque parent, l'enfant qu'ils conçoivent (`Combatant.enfants`) et sa
 * naissance à terme (`ScheduledEffect.naissance`), que la mort du père n'arrête pas, celle de la mère si. LDB 43 l.50 ; CRB 067 l.258
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { sexeDuPorteur } from '../data/schemas/catalogue/libelles';
import { MINUTES_PER_DAY } from '../engine/clock';
import { nomDe } from '../engine/nom';
import type { OpsCtx } from '../engine/ops/contexte';
import type { Enfant } from '../engine/enfant';
import type { ActiveEffect, Combatant } from '../engine/types';
import { facteurDeTemps } from '../engine/suspension';
import { t } from '../i18n';
import { touchActors } from './combatOrParty';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { acteursEnJeu, porteurParId } from './monde/combatants';
import type { ClotureALier } from './pendings/cloture';
import type { NaissanceAVenir } from './pendings/echeances';
import type { FragmentDeTables } from './tablesPosees';

/** La durée d'une grossesse, en minutes : 280 jours (maison, #6255). */
const GROSSESSE = 280 * MINUTES_PER_DAY;

/** Le parent `id`, où qu'il soit : en jeu, placé, ou PNJ gardé d'une scène. */
const parent = (s: Jeu, id: string): Combatant | undefined => porteurParId(s, id) ?? s.fichesDesPnj.find(({ fiche }) => fiche.id === id)?.fiche;

/** La mère `id` ne vit-elle plus ? */
const mereMorte = (s: Jeu, id: string): boolean => !!parent(s, id)?.dead;

/** La race du corps de `c`, celle de son espèce (`refChar`), sinon celle de sa fiche. */
function raceDuCorps(c: Combatant, cat: Catalogue): string | undefined {
  const espece = c.species ?? entreeDe('creatures', c.creatureId, cat)?.appearance?.species;
  return entreeDe('species', espece, cat)?.refChar.id ?? espece;
}

/** L'effet du consentement que porte `c`. */
const consentement = (c: Combatant): ActiveEffect | undefined => c.activeEffects?.find((e) => e.passive?.some((o) => o.op === 'concevoir'));

/** Le couple que forment `a` et `b`, la mère d'abord ; `undefined` s'il ne peut concevoir : un mort, deux races, un même sexe, une mère
 *  dont un terme court. LDB 43 l.50 */
function coupleDe(s: Jeu, a: Combatant, b: Combatant, cat: Catalogue): [mere: Combatant, pere: Combatant] | undefined {
  const race = raceDuCorps(a, cat);
  const couple = ([[a, b], [b, a]] as const).find(([f, m]) => sexeDuPorteur(f, cat) === 'F' && sexeDuPorteur(m, cat) === 'M');
  if (!couple || a.dead || b.dead || race === undefined || race !== raceDuCorps(b, cat)) return undefined;
  return s.scheduledEffects.some(({ naissance }) => naissance?.mere.id === couple[0].id) ? undefined : [couple[0], couple[1]];
}

/** Le crochet d'`applyOps` qui JOUE l'op `concevoir` (`OpsCtx.onConception`). */
export function crochetDeLaConception(get: Get, set: Set): Required<Pick<OpsCtx, 'onConception'>> {
  return {
    onConception: (celui) => {
      const sien = consentement(celui);
      const autre = sien && acteursEnJeu(get()).find((c) => {
        const e = c.id === celui.id ? undefined : consentement(c);
        return e !== undefined && e.lancement === sien.lancement && e.sourceSpellId === sien.sourceSpellId;
      });
      if (!autre) return [];
      const { gameTime: concuLe, catalogue } = get();
      for (const c of [celui, autre]) c.activeEffects = c.activeEffects?.filter((e) => e !== consentement(c));
      const couple = coupleDe(get(), celui, autre, catalogue);
      if (!couple) return [];
      const [mere, pere] = couple.map((c) => ({ id: c.id, nom: nomDe(c) }));
      const terme = concuLe + GROSSESSE;
      for (const [c, avec] of [[couple[0], pere], [couple[1], mere]] as const) c.enfants = [...(c.enfants ?? []), { concuLe, terme, avec, mere: mere.id }];
      set({ scheduledEffects: [...get().scheduledEffects, { executeAt: terme, naissance: { mere, pere } }] });
      return [{ sorte: 'enfant', mere: mere.nom, pere: pere.nom }];
    },
  };
}

/** L'enfant de `naissance` attendu au terme `terme`, chez chacun de ses parents encore en jeu, réécrit par `ecrire` ; `undefined` rendu, il
 *  n'est plus attendu. */
function ecrireLEnfant(get: Get, set: Set, { mere, pere }: NaissanceAVenir, terme: number, ecrire: (e: Enfant) => Enfant | undefined): void {
  for (const id of [mere.id, pere.id]) {
    const c = parent(get(), id);
    if (c?.enfants) c.enfants = c.enfants.flatMap((e) => (e.terme === terme && e.mere === mere.id ? ecrire(e) ?? [] : [e]));
  }
  set(touchActors(get()));
}

/** La naissance `naissance` arrivée à son terme `terme`, sa pièce à lier (`lierLaSuite`) ; `undefined` si la mère n'y vit plus. LDB 43 l.50 */
export function naissanceAuTerme(get: Get, set: Set, naissance: NaissanceAVenir, terme: number): Extract<ClotureALier, { verbe: 'naitre' }> | undefined {
  if (mereMorte(get(), naissance.mere.id)) {
    ecrireLEnfant(get, set, naissance, terme, () => undefined);
    return undefined;
  }
  return { verbe: 'naitre', naissance, terme, sexe: { tire: 'sexe', de: { dice: { n: 1, sides: 2 } } }, label: t('eff.naissance') };
}

/** Les enfants de `c` que sa fiche montre : nés, ou attendus d'une mère qui vit. */
export const enfantsEnVue = (s: Jeu, c: Combatant): Enfant[] => (c.enfants ?? []).filter((e) => e.neLe !== undefined || !mereMorte(s, e.mere));

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    /** L'enfant naît, sa pièce tombée. */
    naitre: (get, set, { naissance, terme, sexe: piece }) => {
      const sexe = piece === 1 ? 'F' : 'M';
      const longevite = facteurDeTemps(parent(get(), naissance.mere.id) ?? {}, 'vie'); // VDM 55 l.20
      ecrireLEnfant(get, set, naissance, terme, (e) => ({ ...e, neLe: terme, sexe, ...(longevite === 1 ? {} : { longevite }) }));
      get().ecrireAuJournal({ sorte: 'enfant', mere: naissance.mere.nom, pere: naissance.pere.nom, sexe });
    },
  },
} satisfies FragmentDeTables;
