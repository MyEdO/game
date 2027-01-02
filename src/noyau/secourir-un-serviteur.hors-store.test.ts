/**
 * #7465 — « Secourir un serviteur magique » ne vise qu'une bête possédée du lanceur, familier créé ou Fabriqué, en combat
 * comme hors combat, et lui rend son Bonus d'Endurance, le double à +3 DR. VDM 11 l.69-79
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineEtapes } from './cascade.testkit';
import { buildAiInput } from './combat/vueIA';
import { castSpell } from './combat/incantation';
import { touchActors } from './combatOrParty';
import { inBattleId, porteurParId } from './monde/combatants';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';

const SORT = 'secourir-un-serviteur-magique';
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); g().ensemencerLeTirage(7); });
const g = () => banc.getState();
const lu = (id: string) => porteurParId(g(), id)!;
const mage = (label: string, seed: number): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label, seed, careerTalent: { id: 'magie-mineure' } }, g().catalogue);
  return { ...h, characteristics: { ...h.characteristics, intelligence: 60, 'force-mentale': 50 }, spells: [SORT],
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] as Combatant['skills'], talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] };
};
const bete = (uid: string, ownerId: string, id: string): Possession => ({ uid, nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id } } as Possession);
const poser = (enCombat: boolean) => {
  vi.restoreAllMocks();
  const [maitre, autre] = [mage('Maître', 1), mage('Autre', 2)];
  const possessions = [bete('sien', maitre.id, 'familier-de-combat'), bete('chat', maitre.id, 'chat-familier'), bete('leur', autre.id, 'familier-de-combat')];
  banc.setState({ party: [maitre, autre] });
  if (enCombat) g().lancerLaScene({ ...testScene(), metresPerTile: 1 });
  banc.setState({ possessions });
  if (enCombat) {
    g().lancerLeCombat('enc-mutants'); draineEtapes(g); g().fenetreValider('debutDuRound'); banc.abandonner();
    const battle = g().battle!;
    const { x, y } = inBattleId(battle, maitre.id)!.pos!;
    ['sien', 'chat', 'leur', autre.id].forEach((id, i) => { inBattleId(battle, id)!.pos = { x: x + (i % 2 ? -1 : 1), y: y + (i > 1 ? 1 : 0) }; });
    banc.setState({ pendingCascade: null, pendingRoundStart: null, battle: { ...battle, order: [maitre.id, ...battle.order.filter((id) => id !== maitre.id)], turn: 0, acted: false } });
  }
  const s = lu('sien'); poserLesBlessures(s, { ...s.wounds, current: 1 }); banc.setState(touchActors(g()));
  banc.setState({ possessions: g().possessions.map((p) => (p.uid === 'sien' ? { ...p, blessures: 1 } as Possession : p)) });
  return { maitre, autre };
};
const lancer = (maitre: Combatant, cible: string, enCombat: boolean, de: number, double = false) => {
  if (enCombat) castSpell(g, banc.setState, lu(maitre.id), lu(cible), SORT, null);
  else g().incanterLeSort(maitre.id, SORT, cible);
  if (g().refus) return g().refus!.raison.motif;
  imposerLesD100(de);
  jeterLIncantation(g());
  if (double) g().jetRegler('cascade', 'surincantationOption', 3, idDeLIncantation(g()));
  g().jetValider('cascade');
  draineEtapes(g);
  return lu(cible).wounds.current;
};

describe.each([['hors combat', false], ['en combat', true]] as const)('%s', (_nom, enCombat) => {
  it('rend le Bonus d’Endurance au familier du lanceur, le double quand le lanceur prend l’option à +3 DR', () => {
    poser(enCombat);
    const be = Math.floor(lu('sien').characteristics.endurance / 10);
    expect(lancer(poser(enCombat).maitre, 'sien', enCombat, 57)).toBe(1 + be);
    expect(lancer(poser(enCombat).maitre, 'sien', enCombat, 21, true)).toBe(1 + 2 * be);
  });

  it('ni le familier d’un autre, ni un animal, ni un héros, ni soi', () => {
    for (const vise of ['leur', 'chat', 'autre', 'maitre'] as const) {
      const { maitre, autre } = poser(enCombat);
      expect([vise, lancer(maitre, { leur: 'leur', chat: 'chat', autre: autre.id, maitre: maitre.id }[vise], enCombat, 48)]).toEqual([vise, enCombat || vise === 'autre' || vise === 'maitre' ? 'cibleHorsDesBetes' : 'cibleAbsente']);
      banc.setState({ refus: null });
    }
  });
});

it('hors combat, sans cible nommée, la bête admise ; au loin, aucune', () => {
  const { maitre } = poser(false);
  g().incanterLeSort(maitre.id, SORT);
  expect(incantationEnCours(g())?.targetId).toBe('sien');
  poser(false);
  banc.setState({ pendingCascade: null, possessions: g().possessions.map((p) => ({ ...p, location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } }) as Possession) });
  g().incanterLeSort(g().party[0].id, SORT);
  expect(g().refus?.raison.motif).toBe('cibleHorsDesBetes');
});

it('l’IA ne le lance que sur le familier du lanceur', () => {
  const { maitre, autre } = poser(true);
  for (const id of [maitre.id, autre.id]) poserLesBlessures(inBattleId(g().battle!, id)!, { ...inBattleId(g().battle!, id)!.wounds, current: 1 });
  const vise = buildAiInput(lu(maitre.id), g).spells!.find((s) => s.id === SORT)!.vise!;
  expect(g().battle!.combatants.filter(vise).map((c) => c.id)).toEqual(['sien']);
});
