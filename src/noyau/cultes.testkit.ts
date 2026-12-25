/** Les offres d'un lieu de culte et les effets qu'elles laissent, joués par les coutures du jeu, chaque dé posé sur l'issue
 *  voulue. HEPG 48, 49 */
import { ouvrirLeBanc, type Banc, type EntreesDuBanc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant } from '../engine/types';

export const CULTE = etablissementDeTest('culte');

/** Le groupe `party` au lieu d'une carte qui tient l'établissement `kind`. */
export function auLieuDeCulte(kind: string, party: Combatant[], entrees: EntreesDuBanc = {}): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc(entrees);
  const place = emptyScene('place', 6, 6);
  place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.getState().fixerLeGroupe(party);
  banc.getState().chargerLeProjet({ scenes: [place], entryId: 'place', projet: null, worldMap: {
    id: 'carte', label: 'Carte', routes: [],
    places: [{ id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, services: [{ id: CULTE, kind: { id: kind } as never }] }],
  } });
  banc.getState().ouvrirLeLieu();
  return banc;
}

/** Joue tout ce qui attend, chaque Test réussi (d100 à 01) ou raté (d100 à 99) selon `reussi`, chaque « oui ou non » répondu
 *  par `repond`. Rend qui a été interrogé, et les Tests passés dans l'ordre. */
export function toutJouer(
  banc: Banc,
  reussi: (t: { id: string; skill: string | undefined }) => boolean,
  repond: (id: string) => 'oui' | 'non' = () => 'oui',
): { questions: string[]; tests: [string, string | undefined][]; genres: string[] } {
  const questions: string[] = [];
  const tests: [string, string | undefined][] = [];
  const genres: string[] = [];
  for (let i = 0; i < 100; i++) {
    const { pendingTest: pt, pendingCascade: pc } = banc.getState();
    if (!pt && !pc) return { questions, tests, genres };
    const etape = pt ? undefined : pc!.participants[pc!.cursor];
    const sujet = pt?.sujet ?? etape?.teste;
    const id = pt?.actorId ?? etape?.actorId ?? '';
    const skill = sujet && 'skill' in sujet ? (sujet.skill as { id: string }).id : undefined;
    const jette = !!pt || etape?.target != null;
    if (jette) tests.push([id, skill]);
    if (etape) genres.push(etape.kind);
    lesDesA(5, !jette || reussi({ id, skill }) ? 1 : 98, () => {
      if (pt) { banc.actions.jetLancer('test'); banc.actions.jetValider('test'); return; }
      avanceEtapeCascade(banc.getState, undefined, (e) => {
        if (!e.options?.some((o) => o.key === 'oui')) return undefined;
        questions.push(e.actorId ?? '');
        return repond(e.actorId ?? '');
      });
    });
  }
  throw new Error('séquence sans fin');
}

/** Les Cibles des Traits `type` de `c`. */
export const traitsEnvers = (c: Combatant, type: string): unknown[] =>
  (c.psychTraits ?? []).filter((p) => p.type === type).map((p) => p.cible);
/** `c` porte-t-il l'effet durable `effet` ? */
export const aLEffetDurable = (c: Combatant, effet: string): boolean => (c.activeEffects ?? []).some((e) => e.effectId === effet);
