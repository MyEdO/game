/**
 * Résistance réservée aux cibles réticentes (#6035) : la garde `relation { who: 'target', is: 'adversaire' }`, posée
 * sur l'opposition de lancement (`SpellData.opposed.garde`) ou sur un nœud `si` des `effects`, sur le chemin produit du
 * lancer (`jetValider('incantation')` → `jouerLeLancer` → `applyCast`). VDM 39 l.55 ; LRCC 23 l.129
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { oppositionEnCours } from './oppositionAuSort.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { castingBaseValue, incantationArcane } from '../engine/canauxDeMagie';
import { effectiveChar } from '../engine/characteristics';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { incantationPosee } from './incantation.testkit';

type Sort = NonNullable<LivreDeTest['spells.json']>[number];

const ADVERSAIRE = { kind: 'relation', who: 'target', is: 'adversaire' } as const;
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const sort = (id: string, champs: Pick<Sort, 'effects' | 'opposed'>): Sort => ({
  id, type: 'spells', label: id, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null,
  cn: 0, range: { kind: 'distance', value: 20, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 },
  desc: 'Sort de test.', source: SOURCE, ...champs,
});
const effetSurLaCible = (ops: NonNullable<Extract<Sort['effects'], { kind: 'effet' }>>['effet']['ops']) =>
  ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } }) as const;

/** Opposition de Force Mentale gardée : seule une cible adversaire s'oppose ; la cible affectée gagne +30 de Force. */
const SORT_OPPOSE_GARDE = 'sort-oppose-garde-de-test';
/** Test de Calme sous `si` adversaire ; toute autre cible reçoit la Frénésie sans Test. */
const SORT_TEST_GARDE = 'sort-test-garde-de-test';
const FRENESIE = effetSurLaCible([{ op: 'grantTrait', trait: { id: 'frenesie' } }]);

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  const livre = livreDe(banc.getState().catalogue);
  banc.recomposer(catalogueDeTest({ ...livre, 'spells.json': [
    ...(livre['spells.json'] ?? []),
    sort(SORT_OPPOSE_GARDE, {
      opposed: { characteristic: 'force-mentale', garde: ADVERSAIRE },
      effects: effetSurLaCible([{ op: 'charMod', characteristic: 'force', mod: 30 }]),
    }),
    sort(SORT_TEST_GARDE, {
      effects: {
        kind: 'si', condition: ADVERSAIRE,
        alors: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, reussite: effetSurLaCible([{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }]), echec: FRENESIE },
        sinon: FRENESIE,
      },
    }),
  ] }));
});

function setup() {
  const heros = (label: string, seed: number) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label, careerTalent: { id: 'magie-mineure' }, seed });
  banc.setState({ party: [heros('Lanceur', 707), heros('Allié', 708)] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const [H, A] = b.combatants.filter((c) => c.camp === 'groupe');
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
  return { H, A, E };
}

/** Lance `spellId` de `caster` sur `target`, incantation réussie figée, puis confirme comme la modale. */
function lancer(caster: Combatant, target: Combatant, spellId: string) {
  banc.setState({
    ...incantationPosee({
      casterId: caster.id, targetId: target.id, spellId, missile: false,
      result: { cast: true, roll: 30, target: 70, sl: drFixe(3), base: castingBaseValue(caster, incantationArcane()), isCritical: false, isFumble: false },
    }),
  });
  banc.getState().jetValider('cascade');
}

const live = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const etapesDeTest = () => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'testDeclenche');

describe('opposition de lancement gardée (`opposed.garde`)', () => {
  it('sur un allié : aucune opposition, le Sort s’applique', () => {
    const { H, A } = setup();
    const force = effectiveChar(A, 'force', banc.getState().catalogue);
    lancer(H, A, SORT_OPPOSE_GARDE);
    expect(oppositionEnCours(banc.getState())).toBeUndefined();
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(effectiveChar(live(A.id), 'force', banc.getState().catalogue)).toBe(force + 30);
  });

  it('sur un ennemi : le Test opposé de Force Mentale s’ouvre pour lui', () => {
    const { H, E } = setup();
    mettreLeMJ(banc);
    lancer(H, E, SORT_OPPOSE_GARDE);
    expect(oppositionEnCours(banc.getState())?.participants?.map((r) => [r.id, r.teste])).toEqual([[E.id, { characteristic: 'force-mentale' }]]);
  });
});

describe('Test de résistance sous garde `relation` des `effects`', () => {
  it('sur un allié : aucun Test de Calme, la Frénésie est posée', () => {
    const { H, A } = setup();
    lancer(H, A, SORT_TEST_GARDE);
    expect(etapesDeTest()).toEqual([]);
    expect(live(A.id).traits?.map((t) => t.id)).toContain('frenesie');
  });

  it('sur un adversaire : le Test de Calme s’ouvre pour la cible', () => {
    const { H, A, E } = setup();
    // Sans Contre-sort : les sorciers ont déjà tenté leur Dissipation ce Round. LDB 46 l.159
    H.dispelledThisRound = true;
    A.dispelledThisRound = true;
    lancer(E, H, SORT_TEST_GARDE);
    expect(etapesDeTest().map((s) => ({ acteur: s.actorId, teste: s.teste }))).toEqual([{ acteur: H.id, teste: { skill: { id: 'calme' } } }]);
  });
});
