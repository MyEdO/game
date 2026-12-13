import { expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CORPS_A_CORPS, ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { blesseDeTest, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserEtatAAuteur } from '../engine/conditions';
import { desDuTest } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { ciblePsy } from '../engine/psych/ciblage';
import { opPsy } from '../engine/psych/opsPsy';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etat';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { emptyScene } from './monde/scene';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { hoverTargeting, validTargets } from './targeting';
import { currentTargetingMode } from './targetingModes';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const ETAT = { type: 'etats', marqueCouleur: '#885555', source: SOURCE } as const;
const PULSION = 'pulsion-du-ciblage';
const ARME: Weapon = { label: 'Lame du témoin', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };

function livre(lettre: 'A' | 'B' | 'C'): Catalogue {
  const a = lettre === 'A';
  return catalogueDeTest({
    ...LIVRE_D_AMBIANCE,
    'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
    'reglesOptionnelles.json': [...REGLES_DU_COMBAT, {
      id: 'combat-croisee-melee-difficulte', type: 'reglesOptionnelles', label: 'Couvert du témoin',
      ref: 'LDB 14 l.86', group: 'Combat', kind: 'mode', default: 'tresDifficile', options: ['intermediaire', 'tresDifficile'],
    }],
    'etats.json': [
      ...ETATS_DU_COMBAT,
      { ...ETAT, id: 'munition-logee', label: 'Munition du témoin' },
      { ...ETAT, id: 'hemorragique', label: 'Hémorragie du témoin', retireParSoins: { libelle: 'Arrêter l’Hémorragie du témoin', difficulty: 'intermediaire' },
        ...(a ? {} : { lockedUntil: { kind: 'has', who: 'target', what: 'group', ref: { id: 'nain' } } }) },
    ],
    'skills.json': [CORPS_A_CORPS,
      { id: 'guerison', type: 'skills', label: `Guérison ${lettre}`, characteristic: 'intelligence', acces: a ? 'base' : 'avancee', source: SOURCE },
    ],
    'psychology.json': [{
      id: PULSION, type: 'psychology', label: 'Pulsion du témoin', marqueCouleur: '#885555', rendu: null, source: SOURCE,
      cibles: ['individu'], ...(a ? { attackDR: { vs: 'group', amount: 1 } } : {}),
    }],
  });
}

const A = livre('A');
const B = livre('B');
const C = livre('C');

function combat(banc: Banc, actif: Combatant, allie: Combatant, action: BattleState['action'] = null) {
  const battle: BattleState = {
    combatants: [actif, allie], order: [actif.id, allie.id], turn: 0, round: 1, action,
    selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.setState({ mode: 'battle', scene: emptyScene('ciblage-du-temoin', 8, 8, C), lightLevel: 1, battle, party: [actif, allie] });
}

it('la Pulsion privée ouvre le réticule et l’aperçu du premier clic sur cet allié', () => {
  const banc = ouvrirLeBanc({ catalogue: C });
  const actif = combattantDeTest({ id: 'actif', kind: 'heros', pos: { x: 2, y: 2 }, weapons: [ARME] });
  const allie = combattantDeTest({ id: 'allie', kind: 'heros', pos: { x: 3, y: 2 } });
  const pose = opPsy.pose(PULSION, { active: true, cible: ciblePsy.individu(allie.id) });
  applyOps(actif, [pose], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: A });

  const mesures = [A, B, A].map((catalogue) => {
    combat(banc, actif, allie);
    const get = () => ({ ...banc.getState(), catalogue });
    const reticule = hoverTargeting(get, actif, allie).kind;
    currentTargetingMode(get).commitCombatant!(get, banc.setState, actif, allie.id);
    const etat = get();
    expect(etat.pendingAttack).toBeNull();
    expect(etat.battle?.acted).toBe(false);
    return [reticule, etat.battle?.preview ?? null];
  });

  const apercu = { kind: 'attaque', targetId: allie.id };
  expect(mesures).toEqual([['ok', apercu], ['none', null], ['ok', apercu]]);
  expect(banc.getState().catalogue).toBe(C);
});

it('le réticule et la sélection Tab ouvrent le Soin suivant la Guérison de la partie', () => {
  const banc = ouvrirLeBanc({ catalogue: C });
  const actif = combattantDeTest({ id: 'actif', kind: 'heros', pos: { x: 2, y: 2 } });
  const allie = blesseDeTest(5, { id: 'allie', kind: 'heros', pos: { x: 3, y: 2 } });
  combat(banc, actif, allie, 'soins');

  const mesures = [A, B, A].map((catalogue) => {
    const get = () => ({ ...banc.getState(), catalogue });
    const r = hoverTargeting(get, actif, allie);
    const verdict = r.kind === 'ok' ? r.skill : r.kind === 'invalid' ? r.reason : r.kind;
    return [verdict, validTargets(get).map((c) => c.id)];
  });
  expect(mesures).toEqual([['Guérison A', ['allie']], ['sans-soin-de-combat', []], ['Guérison A', ['allie']]]);
  expect(banc.getState().catalogue).toBe(C);
});

it('le réticule et la sélection Tab ne proposent que l’Hémorragie que la partie permet de retirer', () => {
  const banc = ouvrirLeBanc({ catalogue: C });
  const actif = combattantDeTest({ id: 'actif', kind: 'heros', pos: { x: 2, y: 2 },
    skills: [{ id: 'guerison', characteristic: 'intelligence', advances: 1 }],
  });
  const allie = combattantDeTest({ id: 'allie', kind: 'heros', pos: { x: 3, y: 2 } });
  poserEtatAAuteur(allie, 'hemorragique', 1, null, undefined, undefined, A);
  combat(banc, actif, allie, 'soins');
  const mesures = [A, B, A].map((catalogue) => {
    const get = () => ({ ...banc.getState(), catalogue });
    return [hoverTargeting(get, actif, allie).kind, validTargets(get).map((c) => c.id)];
  });
  expect(mesures).toEqual([['ok', ['allie']], ['none', []], ['ok', ['allie']]]);
  expect(banc.getState().catalogue).toBe(C);
});
