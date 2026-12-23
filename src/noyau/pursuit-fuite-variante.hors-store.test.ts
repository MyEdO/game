/**
 * Câblage de la variante « Fuite ! » d'Aux Armes (AA 13 l.68) dans la POURSUITE terrestre
 * (LDB 15 l.104-108) : la Cible d'une Poursuite qui porte le Talent compte un Mouvement augmenté de 1, ce qui
 * lui donne un DR de vitesse supplémentaire sur le plus lent de la course — donc une Distance qui varie
 * d'autant à la clôture de la manche. La preuve se mesure sur le chemin RÉEL (la clôture de manche du
 * socle de séquence, `closeSequenceRound`, le même que le jeu emprunte), à jets FIGÉS des deux côtés : seule la règle optionnelle change.
 */
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { brancherLeCatalogue } from '../engine/policy';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { pursuedMovement, pursuitOf, PURSUIT_POLICY_DEFAUT, TABLES } from './pursuitFlow';
import { closeSequenceRound } from './sequenceCore';
import type { EtatDeFamille, MancheClose } from './sequenceContract';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import type { RoleDansLaPoursuite } from '../engine/pursuit';
import type { CascadeStep } from './pendings';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';

const RULE = 'combat-aa-avantage-groupe';
const COURSE_DE_TEST = 'course-de-test';
const source = { book: 'livre-de-base', page: 166 } as const;
const a = catalogueDeTest({
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'skills.json': [
    { type: 'skills', id: 'athletisme', label: 'Athlétisme', acces: 'base', characteristic: 'agilite', source },
    { type: 'skills', id: COURSE_DE_TEST, label: 'Course du banc', acces: 'base', characteristic: 'agilite', source },
  ],
  'stakes.json': [{ type: 'stakes', id: 'poursuite-manche', label: 'Manche de poursuite', cascade: 'combat', source }],
  'talents.json': [{
    type: 'talents', id: 'fuite', label: 'Fuite !', max: null, test: null, source,
    combat: { fleeBonus: true },
    variants: [{ when: { rule: RULE }, combat: { fleeBonus: true, pursuitTargetBonus: true } }],
  }],
  regles: { [RULE]: false, 'test-bandes-auto': 'normal' },
});
const b = catalogueDeTest({ ...livreDe(a), regles: { [RULE]: true, 'test-bandes-auto': 'inverted' } });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: a }); });

/** Un héros unique, porteur (ou non) de Fuite !, de Mouvement fixé à 4 comme l'adversaire. */
function hero(withTalent: boolean): Combatant {
  const h = combattantDeTest({
    id: 'alix', label: 'Alix', kind: 'heros', movement: 4,
    talents: withTalent ? [{ talentId: 'fuite', times: 1 }] : [],
  });
  banc.setState({ party: [h] });
  return h;
}

/** Manche FIGÉE (la BANDE de la manche, une rangée) : le héros a roulé `sl`, l'adversaire roulera au
 *  RNG semé (identique d'un run à l'autre). */
function doneRound(h: Combatant, sl: number, skill = 'athletisme'): MancheClose {
  const participants: CascadeStep[] = [{
    id: 'pursuit-1', kind: 'mouvementDePoursuite', label: fixtureText('Manche 1 — Athlétisme'), aggregate: 'none',
    participants: [{
      id: h.id, label: 'Athlétisme', difficulty: 'intermediaire', teste: { skill: { id: skill } }, base: 40, target: 40, interactive: true,
      result: { roll: 40, target: 40, sl: drFixe(sl), success: verdictFixe(sl >= 0) },
    }],
  }];
  return { participants };
}

/** Distance obtenue au bout d'une manche, groupe POURSUIVI, héros et adversaire à Mouvement 4. */
function distanceAfterRound(h: Combatant, partyRole: RoleDansLaPoursuite): number {
  banc.getState().ensemencerLeTirage(7);
  banc.setState({
    sequence: {
      definition: 'pursuit', manche: 1, cumuls: {}, parametres: { score: { fleeing: 'min', pursuers: 'max' } },
      chargeUtile: {
        partyRole, distance: 5, escapeAt: 10, skill: 'athletisme', policy: { ...PURSUIT_POLICY_DEFAUT },
        foes: [{ id: 'foe-1', label: fixtureText('Bandit'), movement: 4, skill: 40 }], manche: 1, phase: 'course', retires: [], coureurs: [h.id],
      },
    },
  });
  closeSequenceRound(banc.getState, banc.setState, doneRound(h, 0));
  return pursuitOf(banc.getState())?.distance ?? 0;
}

describe('Fuite ! — Cible d’une Poursuite (variante AA 13 l.68)', () => {
  beforeEach(() => banc.setState({ battle: null, party: [], journal: [], pendingCascade: null, sequence: null }));

  it('pursuedMovement : le porteur gagne +1 M comme POURSUIVI sous la règle, jamais comme poursuivant', () => {
    const h = hero(true);
    expect(pursuedMovement(h, 'fleeing', banc.getState().catalogue)).toBe(4);
    reglerLaPartie(RULE, true);
    expect(pursuedMovement(h, 'fleeing', banc.getState().catalogue)).toBe(5);
    expect(pursuedMovement(h, 'pursuing', banc.getState().catalogue)).toBe(4); // la variante ne parle que de la CIBLE d'une Poursuite
  });

  it('pursuedMovement : sans le Talent, la règle ne change rien', () => {
    const h = hero(false);
    expect(pursuedMovement(h, 'fleeing', banc.getState().catalogue)).toBe(4);
    reglerLaPartie(RULE, true);
    expect(pursuedMovement(h, 'fleeing', banc.getState().catalogue)).toBe(4);
  });

  it('la clôture lit Fuite et les bandes du jet adverse dans la partie sous une même ambiance', () => {
    const h = hero(true);
    const seq: EtatDeFamille<'pursuit'> = {
      definition: 'pursuit', manche: 1, cumuls: {}, parametres: { score: { fleeing: 'min', pursuers: 'max' } },
      chargeUtile: {
        partyRole: 'fleeing', distance: 7, escapeAt: 10, skill: COURSE_DE_TEST, policy: { ...PURSUIT_POLICY_DEFAUT },
        foes: [{ id: 'foe-1', label: fixtureText('Bandit'), movement: 4, skill: 40 }], manche: 1, phase: 'course', retires: [], coureurs: [h.id],
      },
    };
    const mancheClose = doneRound(h, 0, COURSE_DE_TEST);
    brancherLeCatalogue(() => a);
    try {
      expect([a, b, a].map((catalogue) => {
        const get = () => ({ ...banc.getState(), catalogue });
        const verdict = TABLES.sequences.pursuit.clore({ get, seq, mancheClose, rng: makeRNG(35) });
        const jet = verdict.log?.find((ligne) => ligne.sorte === 'jet');
        return [verdict.chargeUtile?.distance, jet?.reussi, jet?.camp.roll];
      })).toEqual([[3, true, 1], [9, false, 1], [3, true, 1]]);
    } finally {
      brancherLeCatalogue(() => banc.getState().catalogue);
    }
  });

  it('MANCHE RÉELLE : à jets identiques, le porteur poursuivi creuse d’exactement 1 de plus sous la règle', () => {
    const h = hero(true);
    const off = distanceAfterRound(h, 'fleeing');
    reglerLaPartie(RULE, true);
    expect(distanceAfterRound(h, 'fleeing')).toBe(off + 1); // le DR de vitesse de la Cible (LDB 15 l.104-108)
  });

  it('MANCHE RÉELLE : sans le Talent, la même manche donne la même Distance dans les deux modes', () => {
    const h = hero(false);
    const off = distanceAfterRound(h, 'fleeing');
    reglerLaPartie(RULE, true);
    expect(distanceAfterRound(h, 'fleeing')).toBe(off);
  });

  it('MANCHE RÉELLE : le groupe POURSUIVANT ne tire aucun bonus de la variante', () => {
    const h = hero(true);
    const off = distanceAfterRound(h, 'pursuing');
    reglerLaPartie(RULE, true);
    expect(distanceAfterRound(h, 'pursuing')).toBe(off);
  });
});
