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
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { mouvementDeCourse } from './coureurs';
import { pursuitOf, TABLES } from './pursuitFlow';
import { REGLE_DE_LA_POURSUITE, REGLES_DE_LA_POURSUITE, mancheCourue, poursuiteEnCours } from './pursuit.testkit';
import { closeSequenceRound } from './sequenceCore';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';

const RULE = 'combat-aa-avantage-groupe';
const COURSE_DE_TEST = 'course-de-test';
const source = { book: 'livre-de-base', page: 166 } as const;
const a = catalogueDeTest({
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'regles.json': [REGLE_DE_LA_POURSUITE],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, ...REGLES_DE_LA_POURSUITE],
  'skills.json': [
    { type: 'skills', id: 'athletisme', label: 'Athlétisme', acces: 'base', characteristic: 'agilite', source },
    { type: 'skills', id: COURSE_DE_TEST, label: 'Course du banc', acces: 'base', characteristic: 'agilite', source },
  ],
  'stakes.json': [{ type: 'stakes', id: 'poursuite-manche', label: 'Manche de poursuite', cascade: 'combat', source }],
  'talents.json': [{
    type: 'talents', id: 'fuite', label: 'Fuite !', max: null, test: null, source,
    combat: { fleeBonus: true },
    variants: [{ when: { rule: RULE }, combat: { fleeBonus: true, poursuite: { role: 'fleeing', mouvement: 1 } } }],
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

/** Distance obtenue au bout d'une manche, groupe POURSUIVI, héros et adversaire à Mouvement 4. */
function distanceAfterRound(h: Combatant, role: RoleDansLaPoursuite): number {
  banc.setState({ sequence: poursuiteEnCours(banc.getState(), { role, distance: 5, foes: [{ label: 'Bandit' }] }) });
  closeSequenceRound(banc.getState, banc.setState, mancheCourue({ [h.id]: 0, 'foe-1': 0 }));
  return pursuitOf(banc.getState())?.distance ?? 0;
}

describe('Fuite ! — Cible d’une Poursuite (variante AA 13 l.68)', () => {
  beforeEach(() => banc.setState({ battle: null, party: [], journal: [], pendingCascade: null, sequence: null }));

  it('mouvementDeCourse : le porteur gagne +1 M comme POURSUIVI sous la règle, jamais comme poursuivant', () => {
    const h = hero(true);
    expect(mouvementDeCourse(banc.getState(), h, 'fleeing', COURSE_DE_TEST)).toBe(4);
    reglerLaPartie(RULE, true);
    expect(mouvementDeCourse(banc.getState(), h, 'fleeing', COURSE_DE_TEST)).toBe(5);
    expect(mouvementDeCourse(banc.getState(), h, 'pursuing', COURSE_DE_TEST)).toBe(4); // la variante ne parle que de la CIBLE d'une Poursuite
  });

  it('mouvementDeCourse : sans le Talent, la règle ne change rien', () => {
    const h = hero(false);
    expect(mouvementDeCourse(banc.getState(), h, 'fleeing', COURSE_DE_TEST)).toBe(4);
    reglerLaPartie(RULE, true);
    expect(mouvementDeCourse(banc.getState(), h, 'fleeing', COURSE_DE_TEST)).toBe(4);
  });

  it('la manche et sa clôture lisent Fuite et les bandes du jet adverse dans la partie, sous une même ambiance', () => {
    const h = hero(true);
    const seq = poursuiteEnCours(banc.getState(), { distance: 7, skill: COURSE_DE_TEST, foes: [{ label: 'Bandit' }] });
    brancherLeCatalogue(() => a);
    try {
      expect([a, b, a].map((catalogue) => {
        const get = () => ({ ...banc.getState(), catalogue });
        banc.getState().ensemencerLeTirage(35);
        const jet = TABLES.sequences.pursuit.manche(get, seq)?.steps[0]?.participants?.find((r) => r.id === 'foe-1')?.result;
        const mancheClose = mancheCourue({ [h.id]: 0, 'foe-1': jet?.sl ?? NaN }, COURSE_DE_TEST);
        const verdict = TABLES.sequences.pursuit.clore({ get, seq, mancheClose, rng: makeRNG(35) });
        return [verdict.chargeUtile?.distance, jet?.success, jet?.roll];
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
