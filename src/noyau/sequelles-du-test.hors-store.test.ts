/** LDB 18 l.271, l.275 ; CRB 038 l.218-246+254-302. La fiche du banc porte des séquelles de test.
 * Le d100 passe par le même modulateur que celui de la table. */
import { poserLInventaire } from '../engine/items/pose';
import { expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { catalogueDuBanc, ouvrirLeBanc, JEU_DE_TEST_5E } from './banc.testkit';
import { rollLine } from './ligneDeJet';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import {
  avecSequelles,
  cannotWieldTwoHanded,
  grantProsthesisTier,
  handAmputated,
  nextProsthesisTier,
  treatTrauma,
  type SequelleNeuve,
} from '../engine/trauma';
import { consolidateAmputations, permanentAmputations, tickTraumaRecovery } from '../engine/evolutionDesTraumas';
import { verdictNaturel, cibleDe, cibleDuTest, jeterLeDe, type CeQueTeste } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { atteinteDuSens, cibleSansVue, drDePrise } from '../engine/sequellesDuTest';
import type { HitLocation, ItemInstance, Weapon } from '../engine/types';

const cat = catalogueAvec({
  'etats.json': [{ id: 'salissure-du-test', type: 'etats', label: 'Salissure', nonCumulable: true, marqueCouleur: '#6a6a90',
    passive: [{ op: 'testMod', amount: -1, characteristic: 'sociabilite', unite: 'desavantage' }], source: sourceDuCoeur('5e') }],
}, JEU_DE_TEST_5E.composition);
const perception = entreeDe('skills', 'perception', cat);
const policy = getTestPolicy(cat);
const cible = cibleDuTest(50, 'intermediaire', 0, policy);
const lesion = (traumaId: string, location: HitLocation = 'tete', complement: Partial<SequelleNeuve> = {}): SequelleNeuve =>
  ({ traumaId, location, crb: true, atteinte: entreeDe('traumas', traumaId, cat)?.effetCrb?.atteinte, label: 'Séquelle témoin', ...complement });

function bancDe(...traumas: SequelleNeuve[]) {
  const h = combattantDeTest({ id: 'temoin', camp: 'groupe', traumas: avecSequelles([], traumas) });
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ battle: null, party: [h] });
  const jet = (teste: CeQueTeste, de = 42, seuil = cible) => jeterLeDe({ porteur: h.id, teste }, de, seuil, undefined, policy, cat);
  return { h, jet };
}

const prothese = (id: string, prosthesisTraining?: ItemInstance['prosthesisTraining']): ItemInstance =>
  ({ uid: id, trappingId: id, label: id, equipped: true, ...(prosthesisTraining && { prosthesisTraining }) }) as ItemInstance;

it('la déchirure majeure passe à la mi-durée de tous les Tests à ceux de la jambe', () => {
  const { h, jet } = bancDe(lesion('muscle', 'jambeG', { kind: 'dechirure', severity: 'majeur', recoveryTotal: 52, recoveryDays: 52 }));
  const mental = { characteristic: 'intelligence' } as const;
  const mouvement = { skill: { id: 'athletisme' } } as const;
  const sansTest = () => { throw new Error('Résistance imprévue'); };
  treatTrauma(h, 6, true, cat);
  tickTraumaRecovery(h, 25, sansTest, cat);
  expect([jet(mental).sl, jet(mouvement).sl]).toEqual([-1, -1]);
  tickTraumaRecovery(h, 1, sansTest, cat);
  const premier = jet(mouvement);
  expect([jet(mental).sl, premier.sl]).toEqual([1, 0]);
  expect([premier.drDAvantage, premier.drDeSequelle]).toEqual([undefined, -1]);
  expect(jet(mouvement, 42, cibleDe(premier)).sl).toBe(0);
  tickTraumaRecovery(h, 26, sansTest, cat);
  expect(jet(mouvement).sl).toBe(1);
});

it('une fracture du torse inverse le dé de Force et d’Agilité, aucune autre Caractéristique', () => {
  const { jet } = bancDe(lesion('os', 'corps', { kind: 'fracture' }));
  expect([jet({ characteristic: 'force' }, 16).roll, jet({ characteristic: 'agilite' }, 16).roll,
    jet({ characteristic: 'intelligence' }, 16).roll]).toEqual([61, 61, 16]);
});

it('le DR de Langue distingue une fracture au crâne d’une séquelle mal ressoudée', () => {
  const { jet } = bancDe(lesion('os', 'tete', { kind: 'fracture' }), lesion('mal', 'tete', { fractureMalRessoudee: 'mineur' }));
  expect(jet({ skill: { id: 'langue' } }).sl).toBe(-3);
});

it('la perte de la langue empêche même une réussite automatique en Langue parlée', () => {
  const { jet } = bancDe(lesion('langue-amputee'));
  const echec = jet({ skill: { id: 'langue' } }, 1);
  expect(echec.success).toBe(false);
  expect(verdictNaturel(echec, policy)).toBe(false);
  expect(verdictNaturel({ ...echec, echecImpose: undefined }, policy)).toBe(true);
  expect(jet({ skill: { id: 'signes-secrets' } }, 1).success).toBe(true);
});

it('les deux oreilles, les deux yeux et le nez portent chacun sur leur sens', () => {
  const { h, jet } = bancDe(lesion('oeil-perdu', 'tete', { count: 2 }), lesion('nez-ampute'), lesion('oreille-perdue'), lesion('surdite'));
  expect(atteinteDuSens(h, perception, 'ouie', cat)).toHaveLength(0);
  expect(atteinteDuSens(h, perception, 'vue', cat)).toHaveLength(1);
  expect(atteinteDuSens(h, perception, 'odorat', cat)).toHaveLength(1);
  expect(cibleSansVue(h)[0].sens).toBe('avantage');
  expect(jet({ skill: { id: 'esquive' } }, 16).roll).toBe(61);
  h.traumas = avecSequelles([], [lesion('oreille-perdue', 'tete', { count: 2 })]);
  expect(atteinteDuSens(h, perception, 'ouie', cat)).toHaveLength(1);
  expect(atteinteDuSens(h, perception, 'vue', cat)).toHaveLength(0);
});

it('un cache-œil porté ne rend pas la vue à qui a perdu les deux yeux (CRB 098 l.18)', () => {
  const { h } = bancDe(lesion('oeil-perdu', 'tete', { count: 2, prosthesis: [{ id: 'cache-oeil', cancels: 'all' }] }));
  poserLInventaire(h, [{ uid: 'cache', trappingId: 'cache-oeil', label: 'Cache-œil', equipped: true } as never]);
  expect([atteinteDuSens(h, perception, 'vue', cat).length, cibleSansVue(h).length]).toEqual([1, 1]);
});

it('le nez l’emporte sur le bonus de cicatrice, sans double compte', () => {
  const { jet } = bancDe(lesion('nez-ampute'), lesion('cicatrice-spectaculaire'));
  expect([jet({ skill: { id: 'intimidation' } }).sl, jet({ skill: { id: 'charme' } }).sl]).toEqual([3, -1]);
});

it('le faux nez ne rend que la Sociabilité : l’odorat et la mine restent ceux d’un visage sans nez (CRB 098 l.24)', () => {
  const { h, jet } = bancDe(lesion('nez-ampute', 'tete', { prosthesis: [{ id: 'nez-du-temoin', cancels: 'all' }] }));
  poserLInventaire(h, [prothese('nez-du-temoin')]);
  expect([jet({ skill: { id: 'intimidation' } }).sl, jet({ skill: { id: 'charme' } }).sl]).toEqual([3, 1]);
  expect(atteinteDuSens(h, perception, 'odorat', cat)).toHaveLength(1);
});

it('une main perdue désavantage le Test des deux mains ; le crochet porté en fait −2 DR, rachetés DR par DR (CRB 038 l.280 ; CRB 098 l.26)', () => {
  const { h, jet } = bancDe(lesion('main-bras-ampute', 'brasG', { ops: [{ op: 'maxWeaponHands', hands: 1 }], prosthesis: [{ id: 'crochet-du-temoin', cancels: 'deuxMains' }] }));
  const escalade = () => { const r = jet({ skill: { id: 'escalade' } }, 16); return [r.roll, r.drDeSequelle]; };
  expect(escalade()).toEqual([61, undefined]);
  const crochet = prothese('crochet-du-temoin', [{ px: 100, label: 'Premier', reduitDR: 1 }, { px: 100, label: 'Second', reduitDR: 1, grants: 'all' }]);
  poserLInventaire(h, [crochet]);
  const releves = [escalade()];
  for (let palier = nextProsthesisTier(crochet); palier; palier = nextProsthesisTier(crochet)) {
    grantProsthesisTier(crochet, palier);
    releves.push(escalade());
  }
  expect(releves).toEqual([[16, -2], [16, -1], [16, undefined]]);
  expect(cannotWieldTwoHanded(h, cat)).toBe(false);
  expect(handAmputated(h, 'secondaire', cat)).toBe(true);
});

it('les doigts ne grèvent que la prise qui les sollicite', () => {
  const { h } = bancDe(lesion('doigt-ampute', 'brasG', { count: 2 }));
  const arme: Weapon = { label: 'Témoin', type: 'melee', qualities: [], damage: { plusBF: true, flat: 1 } };
  expect(drDePrise(h, arme)).toEqual([]);
  expect(drDePrise(h, { ...arme, hand: 'secondaire' }).map((l) => l.dr)).toEqual([-2]);
  expect(drDePrise(h, { ...arme, hands: 2 }).map((l) => l.dr)).toEqual([-2]);
});

it('cumule les causes une seule fois, la salissure grève la Sociabilité, Compétences comprises', () => {
  const { h, jet } = bancDe(lesion('os', 'corps', { kind: 'fracture' }), lesion('nez-ampute'));
  h.thirst = { days: 2, tests: 1, failures: 1 };
  h.hunger = { days: 2, tests: 1, failures: 1 };
  poserLEtat(h, 'salissure-du-test', 1, cat);
  const social = jet({ characteristic: 'sociabilite' }, 16);
  const charme = jet({ skill: { id: 'charme' } }, 16);
  const force = jet({ characteristic: 'force' }, 16);
  expect([social.soldeDAvantage, social.roll, social.sl]).toEqual([-2, 61, -2]);
  expect([charme.soldeDAvantage, charme.roll, charme.sl]).toEqual([-2, 61, -4]);
  expect([force.soldeDAvantage, force.roll, force.sl]).toEqual([-2, 61, -2]);
});

it.each([['oeil-perdu', 1, -5], ['oeil-perdu', 2, -10], ['oreille-perdue', 1, -5], ['oreille-perdue', 2, -10]] as const)(
  '%s ×%i : %i à tout Test de Sociabilité sous le LDB, la règle du CRB sous la 5e', (id, nombre, malus) => {
    const ecartDeLaCible = (catalogue: typeof cat, test: CeQueTeste) => {
      const cibleDe = (perdus: number) => {
        const h = combattantDeTest({ id: 'temoin', camp: 'groupe', traumas: avecSequelles([], Array.from({ length: perdus }, () => permanentAmputations([id], 'tete', 1, catalogue)).flat()) });
        consolidateAmputations(h, catalogue);
        return rollLine({ actor: h, test, difficulty: 'intermediaire' }, catalogue).target;
      };
      return cibleDe(nombre) - cibleDe(0);
    };
    const tests: CeQueTeste[] = [{ characteristic: 'sociabilite' }, { skill: { id: 'charme' } }, { skill: { id: 'ragot' } }, { characteristic: 'intelligence' }];
    expect(tests.map((test) => ecartDeLaCible(catalogueDuBanc(), test))).toEqual([malus, malus, malus, 0]);
    expect(tests.map((test) => ecartDeLaCible(cat, test))).toEqual([0, 0, 0, 0]);
  });
