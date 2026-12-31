/**
 * #5927 manque 5 — LES VALEURS LIÉES D'UN FLOW DE COMBAT. `runCombatFlow` lie ses `{tire, de}` par la même primitive que
 * le Flow de scène (`lierLaSuite`) : le dé d'une définition s'ouvre à la porte des dés de monde, le reste de la
 * pile attend sa chute (clôture `reprendreFlowDeCombat`), et la valeur se relit dans une Condition `compare`.
 * Forme de Torpeur soporifique (AU2 24 l.102) sur un Flow de fixture.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { runCombatFlow } from './triggeredTest';
import './registre'; // effet de bord : enregistre la clôture `reprendreFlowDeCombat`
import { createHero } from '../../engine/character';
import { testScene } from '../../scenes/scene.testkit';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { bonus, effectiveChar, poserLesBlessures } from '../../engine/characteristics';
import { chargerLaSave, snapshotSave } from '../persistance/save';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Combatant } from '../../engine/types';
import type { CascadeStep } from '../pendings/cascade';
import { dropBattleSequences } from '../cascade';

let banc: Banc;
const get = () => banc.getState();
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

function duel(): { H: Combatant; E: Combatant } {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  get().lancerLaScene(testScene());
  get().lancerLeCombat('enc-mutants');
  get().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = get().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  poserLesBlessures(E, blessuresDeBase(200, 200, E));
  banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
  return { H, E };
}

/** `n` = d10 − Bonus de FM de la cible États Exténué ; si BFM < n, la cible tombe À Terre. */
const TORPEUR: Flow = {
  kind: 'sequence',
  etapes: [
    { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'extenue' }, value: { tire: 'n', de: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { surLaCible: { bonusOf: 'force-mentale' } }, facteur: -1 } }] } } }] } },
    { kind: 'si', condition: { kind: 'compare', subject: { who: 'target', characteristic: 'force-mentale', bonus: true }, op: '<', value: { tire: 'n' } }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } } },
  ],
};

const courante = (): CascadeStep => { const p = get().pendingCascade!; return p.participants[p.cursor]; };
const pose = (valeur: number): void => {
  get().jetImposerLeResultat('cascadeTirage', valeur, courante().id);
  get().jetValider('cascade');
};
const relu = (id: string): Combatant => get().battle!.combatants.find((c) => c.id === id)!;
const pions = (id: string, etat: string) => relu(id).conditions.find((x) => x.id === etat)?.value ?? 0;

function lancer(): { E: Combatant; bfm: number } {
  const { H, E } = duel();
  runCombatFlow({ get, set: banc.setState, target: E, caster: H, label: 'Torpeur de fixture', opsCtx: { source: { kind: 'sort', id: 'torpeur-de-fixture' } } }, TORPEUR);
  return { E, bfm: bonus(effectiveChar(E, 'force-mentale')) };
}

describe('valeur liée d’un Flow de combat — dé de monde, puis le Flow lié', () => {
  it('le dé d10 de la définition s’ouvre à la porte du monde ; rien ne s’applique avant sa chute', () => {
    const { E } = lancer();
    const st = courante();
    expect([st.kind, st.de?.spec, st.worldOwner]).toEqual(['valeurLieeDe', { n: 1, sides: 10 }, true]);
    expect([pions(E.id, 'extenue'), pions(E.id, 'a-terre')]).toEqual([0, 0]);
  });

  it('dé égal au BFM (n = 0) : aucun Exténué, branche fausse', () => {
    const { E, bfm } = lancer();
    pose(bfm);
    expect([pions(E.id, 'extenue'), pions(E.id, 'a-terre')]).toEqual([0, 0]);
  });

  it('dé à 10 (n = 10 − BFM > BFM) : n Exténué, branche vraie', () => {
    const { E, bfm } = lancer();
    expect(10 - bfm, 'fixture : n dépasse le BFM').toBeGreaterThan(bfm);
    pose(10);
    expect([pions(E.id, 'extenue'), pions(E.id, 'a-terre')]).toEqual([10 - bfm, 1]);
  });

  it('sauvegardée pendant que le dé attend, la partie reprend le Flow de combat lié', () => {
    const { E, bfm } = lancer();
    banc.setState(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(get(), 'x')))).etat);
    expect(courante().kind).toBe('valeurLieeDe');
    pose(10);
    expect([pions(E.id, 'extenue'), pions(E.id, 'a-terre')]).toEqual([10 - bfm, 1]);
  });
});

describe('valeur liée d’un Flow de combat — séquence de l’arène (MyEdO/game#7138)', () => {
  it('en bataille sans cascade, le dé s’ouvre dans la séquence `combat` et quitter la scène le retire', () => {
    lancer();
    expect([get().pendingCascade?.purpose, courante().kind]).toEqual(['combat', 'valeurLieeDe']);
    dropBattleSequences(get, banc.setState);
    expect(get().pendingCascade).toBeNull();
  });
});
