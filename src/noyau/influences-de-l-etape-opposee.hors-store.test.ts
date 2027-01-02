/**
 * Les influences ouvertes après le dé d'une étape OPPOSÉE de la cascade (Au contact, Distraire), aux cœurs 4e et 5e :
 * au 4e, la Chance suit le jet propre, la Résilience la perte de l'opposition (`RollInfluenceView`) ; au 5e, la seule
 * relance de Fortune. LDB 12 l.13, l.160 ; LDB 17 l.23, l.24, l.68 ; LDB 19 l.17 ; CRB 024 l.83 ; CRB 025 l.7-11,
 * l.32 ; LDB 62 l.174 ; LDB 10 l.362
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { engage } from '../engine/engagement';
import type { Weapon } from '../engine/types';
import { ouvrirLeBanc, JEU_DE_TEST_5E, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { FLOWS } from './rollFlowSpecs';
import { VERBES_DE_JET } from './flowVerbs';
import { emptyScene } from './monde/sceneNeuve';

const TALENT = 'distraire-de-la-fixture';
const DISTRAIRE = {
  id: TALENT, type: 'talents', label: 'Distraire de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, max: 1,
  combat: { ruse: { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }], contre: { id: 'calme' } } },
  variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, combat: { ruse: { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }], contre: { id: 'perception' }, range: 2 } } }],
};
const LONGUE: Weapon = { label: 'Pertuisane', type: 'melee', reach: 'Longue', damage: { plusBF: true, flat: 5 }, qualities: [], uid: 'longue' };
const MOYENNE: Weapon = { label: 'Arme simple', type: 'melee', reach: 'Moyenne', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'moyenne' };
const COMPETENCES = [{ id: 'athletisme', characteristic: 'agilite', advances: 0 }, { id: 'calme', characteristic: 'force-mentale', advances: 0 }, { id: 'perception', characteristic: 'initiative', advances: 0 }] as const;

let banc: Banc;
afterEach(() => { vi.restoreAllMocks(); });

/** Le héros `h`, porteur du Talent et d'une arme Longue, Engagé avec `e` ; chaque Test des deux à 40. */
function duel(coeur: '4e' | '5e'): void {
  const composition = { regles: { 'combat-longueur-arme': true }, ...(coeur === '5e' ? { coeur: JEU_DE_TEST_5E.composition.coeur } : {}) };
  banc = ouvrirLeBanc({ catalogue: catalogueAvec({ 'talents.json': [DISTRAIRE] } as never, composition) });
  const profil = { 'capacite-de-combat': 40, agilite: 40, 'force-mentale': 40, initiative: 40 };
  const H = combattantDeTest({ id: 'h', camp: 'groupe', characteristics: profil, pos: { x: 2, y: 2 }, weapons: [LONGUE], skills: [...COMPETENCES], talents: [{ talentId: TALENT, times: 1 }] as never, fortune: 2, resilience: 2 });
  const E = combattantDeTest({ id: 'e', characteristics: profil, pos: { x: 3, y: 2 }, weapons: [MOYENNE], skills: [...COMPETENCES] });
  engage(H, E);
  banc.setState({
    mode: 'battle', party: [H], scene: emptyScene('etape-opposee'), pendingCascade: null,
    battle: { combatants: [H, E], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}

const OUVRIR = {
  auContact: () => banc.getState().ouvrirLAuContact('e'),
  distraire: () => banc.getState().tenterUneRuse('distraire', 'e'),
};

/** Les verbes de jet ouverts sur l'étape opposée, le d100 figé de l'adversaire à `adverse`, celui du héros à `meneur`. */
function verbesApresLeDe(ouvrir: () => void, adverse: number, meneur: number): string[] {
  imposerLesD100(adverse);
  ouvrir();
  const p = banc.getState().pendingCascade!;
  const id = p.participants[p.cursor].id;
  imposerLesD100(meneur);
  banc.getState().jetLancer('cascade', id);
  const f = FLOWS.cascade.fermetures(banc.getState, id);
  return VERBES_DE_JET.filter((v) => f[v] == null);
}

const PERDU = ['ajouterUnDR', 'pactiser', 'forcerLaReussite', 'valider'];
const GAGNE = ['ajouterUnDR', 'pactiser', 'valider'];
const RELANCE_5E = ['relancer', 'valider'];
const CAS = [
  { nom: 'jet propre raté, opposition perdue', adverse: 10, meneur: 90, '4e': ['relancer', ...PERDU], '5e': RELANCE_5E },
  { nom: 'jet propre réussi, opposition perdue', adverse: 10, meneur: 35, '4e': PERDU, '5e': RELANCE_5E },
  { nom: 'même DR, même valeur (statu quo au 4e, l’initiateur l’emporte au 5e)', adverse: 30, meneur: 30, '4e': PERDU, '5e': RELANCE_5E },
  { nom: 'opposition gagnée', adverse: 90, meneur: 10, '4e': GAGNE, '5e': RELANCE_5E },
] as const;

for (const coeur of ['4e', '5e'] as const) {
  describe(`Étape opposée de la cascade, cœur ${coeur}`, () => {
    beforeEach(() => { duel(coeur); });
    // Au Contact n'est que du cœur 4e : CRB 086 l.45-47
    for (const flux of coeur === '4e' ? ['auContact', 'distraire'] as const : ['distraire'] as const) {
      for (const cas of CAS) {
        it(`${flux}, ${cas.nom} : ${cas[coeur].join(', ')}`, () => {
          expect(verbesApresLeDe(OUVRIR[flux], cas.adverse, cas.meneur)).toEqual(cas[coeur]);
        });
      }
    }
  });
}
