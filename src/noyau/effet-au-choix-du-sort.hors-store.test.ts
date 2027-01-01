import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fenetreADessiner } from '../hote/gestes';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const SORT = 'sort-a-effet-au-choix-de-test';
const INVOQUE = 'invoque-du-sort-a-effet-au-choix-de-test';
const INVITE = 'Sonner les cibles de la zone (sinon : invoquer)';
const REGLAGE = 'jetRegler@cascade#effetAuChoix';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;

type Sort = NonNullable<LivreDeTest['spells.json']>[number];
type Creature = NonNullable<LivreDeTest['creatures.json']>[number];

const sort: Sort = {
  id: SORT, type: 'spells', label: 'Sort à effet au choix de test', famille: 'arcane', ecole: 'Magie des Arcanes', subType: null,
  cn: 6, range: { kind: 'self' }, target: { kind: 'area', span: 'diameter', metres: { times: { of: { bonusOf: 'force-mentale' }, facteur: 2 } } }, duration: { kind: 'rounds', value: 3 },
  desc: 'Sort de test.', source: SOURCE,
  effects: { kind: 'choix', invite: INVITE, options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' }, value: 1 }] } } }, { id: 'non', label: 'Non', flow: {
      kind: 'effet',
      effet: { type: 'ops', on: 'caster', ops: [{ op: 'summon', creature: { id: idDeFixture('creature', INVOQUE) }, count: 0, countParDR: { every: 1, amount: 1 }, camp: 'adverse' }] },
    } }] },
};

const invoque: Creature = {
  id: INVOQUE, type: 'creatures', label: 'Invoqué de test', source: SOURCE, titre: null, folder: null,
  char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
};

function ouvrirLeCombat() {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 6, y: 6, z: 0 },
    characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }],
    spells: [SORT],
  });
  const ennemis = [combattantDeTest({ id: 'a', label: 'A', camp: 'ennemis', pos: { x: 7, y: 6, z: 0 } }),
    combattantDeTest({ id: 'b', label: 'B', camp: 'ennemis', pos: { x: 5, y: 6, z: 0 } })];
  const participants = [lanceur, ...ennemis];
  const order = participants.map((c) => c.id);
  const battle: BattleState = {
    combatants: participants, order, baseOrder: order, turn: 0, round: 1,
    action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
    acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('effet-au-choix'), metresPerTile: 2 }, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  return { banc, lanceur, ennemis };
}

const reglage = (banc: Banc) => fenetreADessiner(banc.getState())?.gestes.find((geste) => geste.cle === REGLAGE);

/** Lance le Sort à 7 DR (13 sous 85), l'effet `option` retenu. */
function lancer(banc: Banc, lanceurId: string, option?: string): void {
  const { getState: jeu } = banc;
  jeu().incanterLeSort(lanceurId, SORT);
  if (option !== undefined) jeu().jetRegler('cascade', 'effetAuChoix', option, idDeLIncantation(jeu()));
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true, sl: 7 });
  expect(reglage(banc)?.ouvert).toBe(false);
  jeu().jetValider('cascade');
  expect(incantationEnCours(jeu())).toBeNull();
}

const invoques = (banc: Banc) => banc.getState().battle!.combatants.filter((c) => c.summon?.spellId === SORT);
const sonnes = (banc: Banc) => banc.getState().battle!.combatants.filter((c) => c.conditions?.some((e) => e.id === 'sonne')).map((c) => c.id);

describe('Sort à effet au choix (VDM 57 l.74)', () => {
  poserLeDataset('spells', (livre) => [...livre, sort]);
  poserLeDataset('creatures', (livre) => [...livre, invoque]);

  it('offre le choix avant le jet, nommé par l’invite du Sort, `oui` par défaut', () => {
    const { banc, lanceur } = ouvrirLeCombat();
    banc.getState().incanterLeSort(lanceur.id, SORT);
    expect(reglage(banc)).toMatchObject({ ouvert: true, rendu: 'choix' });
    expect(reglage(banc)?.arguments.find((arg) => arg.nom === 'valeur')).toMatchObject({
      valeur: 'oui',
      valeurs: [{ valeur: 'oui', libelle: 'Oui', refus: null }, { valeur: 'non', libelle: 'Non', refus: null }],
    });
  });

  it('joue l’effet retenu une seule fois pour tout le lancer : l’invocation à 7 DR, sans effet sur les cibles', () => {
    const { banc, lanceur } = ouvrirLeCombat();
    lancer(banc, lanceur.id, 'non');
    expect(invoques(banc)).toHaveLength(7);
    expect(invoques(banc).every((c) => c.camp === 'ennemis')).toBe(true);
    expect(sonnes(banc)).toEqual([]);
  });

  it('joue par défaut l’effet `oui` sur chaque cible de la zone, sans invocation', () => {
    const { banc, lanceur, ennemis } = ouvrirLeCombat();
    lancer(banc, lanceur.id);
    expect(invoques(banc)).toEqual([]);
    expect(sonnes(banc)).toEqual(expect.arrayContaining(ennemis.map((c) => c.id)));
  });
});
