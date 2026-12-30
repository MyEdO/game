/**
 * Les Elfes noirs au combat (MyEdO/game#7494) : l'équipage corsaire sous le cœur 4e, la troupe de Naggaroth sous le cœur 5e,
 * nés de leurs profils et de leurs gabarits, joués jusqu'à leur issue en cadence `auto`. CCF 05-13 ; TOS 14, TOS 17
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { catalogueDuJeu5e, JEU_DE_TEST, JEU_DE_TEST_5E } from '../noyau/banc.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { spawnEnemy } from '../noyau/monde/spawn';
import { provenanceDesNavires } from '../noyau/planDeNavire';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios/index';
import { jouerLeCombat } from './combat';
import { ouvrirLeLancement, type JeuOuvert } from './partie';
import { sourceDeLaGraine } from '../noyau/rollSeam';

/** Le combat du scénario `id` sous le jeu `jeu`, contre `groupe` s'il remplace celui du scénario : ses combattants nés, puis ses coups. */
function combat(id: string, jeu: JeuOuvert, groupe?: Combatant[]) {
  const scenario = testScenarios.find((s) => s.id === id)!;
  const o = ouvrirLeLancement({ graine: 6, regles: {}, cadence: 'auto', desFixes: false }, jeu, (_idNeuf, cat) => {
    const l = lancementDuScenario(scenario, idsDeTest, cat);
    return groupe ? { ...l, party: groupe } : l;
  }, () => {});
  try {
    const { battle, scene, catalogue } = o.partie.etat();
    const ennemis = new Map(battle!.combatants.filter((c) => c.camp === 'ennemis').map((c) => [c.id, c]));
    const aBord = provenanceDesNavires(scene!, catalogue).cases;
    const pas = jouerLeCombat(o, [o.lancement]).pas;
    const coups = pas.flatMap((p) => p.coups);
    const portes = coups.filter((c) => c.touche && c.blessures > 0);
    return { ennemis, aBord, rounds: pas[pas.length - 1].round, coups, assaillants: new Set(coups.map((c) => c.de)),
      blesses: { parLesElfes: portes.some((c) => ennemis.has(c.de)), parLeGroupe: portes.some((c) => !ennemis.has(c.de)) } };
  } finally {
    o.partie.fermer();
  }
}
const fiche = (c: Combatant) => [c.characteristics['capacite-de-combat'], c.wounds.max, c.spells?.length ?? 0];

describe('les Elfes noirs au combat (#7494)', () => {
  it('l’équipage corsaire, onze marins nés de huit gabarits sur les ponts du navire corbeau, cœur 4e', () => {
    const { ennemis, aBord, rounds, coups, assaillants, blesses } = combat('equipage-corsaire', JEU_DE_TEST);
    expect(Object.fromEntries([...ennemis].map(([id, c]) => [id, fiche(c)]))).toEqual({
      capitaine: [60, 18, 0], second: [55, 17, 0], 'corsaire-1': [50, 13, 0], 'corsaire-2': [50, 13, 0], 'matelot-1': [40, 13, 0], 'matelot-2': [40, 13, 0],
      'rameur-1': [30, 13, 0], 'rameur-2': [30, 13, 0], vigie: [40, 13, 0], dompteur: [45, 13, 0], sorciere: [45, 15, 12],
    });
    expect([...ennemis.values()].every((c) => aBord.get(`${c.pos!.x},${c.pos!.y},${c.pos!.z ?? 0}`) === 'navire-corbeau')).toBe(true);
    expect(rounds).toBeGreaterThanOrEqual(3);
    expect(['capitaine', 'second', 'corsaire-1', 'matelot-1', 'sorciere'].filter((id) => !assaillants.has(id))).toEqual([]);
    expect(coups.some((c) => c.de === 'sorciere' && c.genre === 'spell')).toBe(true);
    expect(blesses).toEqual({ parLesElfes: true, parLeGroupe: true });
  });

  it('la troupe de guerriers, d’élite et d’officier, cœur 5e', () => {
    const groupe = ['h1', 'h2', 'h3', 'h4'].map((id) => heros(id, 60, ['epee-batarde'], { progression: '5e' }));
    const { ennemis, rounds, assaillants, blesses } = combat('troupe-elfe-noire', JEU_DE_TEST_5E, groupe);
    expect(Object.fromEntries([...ennemis].map(([id, c]) => [id, fiche(c)]))).toEqual({
      'guerrier-1': [50, 14, 0], 'guerrier-2': [50, 14, 0], 'guerrier-3': [50, 14, 0], elite: [55, 15, 0], officier: [70, 15, 0],
    });
    expect(rounds).toBeGreaterThanOrEqual(3);
    expect([...assaillants].filter((id) => ennemis.has(id)).length).toBeGreaterThanOrEqual(3);
    expect(blesses).toEqual({ parLesElfes: true, parLeGroupe: true });
  });

  it.each([['legere', 1], ['moyenne', 3], ['lourde', 5], ['bouclier', 0]])('l’Oint, armure %s : %i PA partout (TOS 16 l.27-33 ; CRB 087 l.93-95)', (option, pa) => {
    const oint = spawnEnemy({ ref: 'oint-druchii', gabarits: [{ id: 'armure-d-oint', choix: { options: [option] } }] }, 'oint', undefined, sourceDeLaGraine, undefined, catalogueDuJeu5e());
    const { tete, corps, brasG, jambeD } = oint.armour;
    expect([tete ?? 0, brasG ?? 0, jambeD ?? 0]).toEqual([pa, pa, pa]);
    expect([corps ?? 0, oint.items!.some((i) => i.trappingId === 'bouclier')]).toEqual([pa, option === 'bouclier']);
  });
});
