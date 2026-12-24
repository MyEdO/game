import { SANS_ISSUE } from './journal.testkit';
import { BLESSURES_DU_BANC } from './tailles.testkit';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import {
  COND,
  echoirLesEffets,
  echuAHorloge,
  isConditionLocked,
  nightmareCheck,
  peutEntrerEnFrenesie,
  reposerLesEffetsActifs,
  soinDeDetermination,
  tickDurations,
  poserLEtat,
} from './conditions';
import { deFixe } from './dice.testkit';
import { grantTrait } from './grantedTraits';
import { brancherLeCatalogue, catalogueBranche } from './policy';
import { LIVRE_DE_LA_PSYCHOLOGIE } from './psychologieDeTest.testkit';
import type { TraitInstance } from './statEntry';
import type { TestResult } from './tests';
import type { ActiveEffect, Combatant } from './types';

const groupe = 'groupe-du-verrou';
const etatAvecVerrou = 'verrou-de-type-test';
const etatSansVerrou = 'verrou-d-instance-test';
const traitAccorde = 'trait-accorde-test';
const traitTemoin = 'trait-temoin-test';
const traitDeFrenesie = 'trait-de-frenesie-test';
const source = { book: 'livre-de-base', page: 192 };
type EtatDeTest = NonNullable<LivreDeTest['etats.json']>[number];
type GroupeDeTest = NonNullable<LivreDeTest['groups.json']>[number];
const verrou = { kind: 'has', who: 'target', what: 'group', ref: { id: groupe } } satisfies EtatDeTest['lockedUntil'];
const etat = (id: string) => ({ id, type: 'etats' as const, label: id, marqueCouleur: '#808080', source });

const tailles = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
function livre(membre: NonNullable<GroupeDeTest['inclut']>[number], resolveHeals: number, accorde: 'peur' | 'terreur', temoin: 'peur' | 'terreur', frenzyCapable: boolean): LivreDeTest {
  return {
    ...LIVRE_DE_LA_PSYCHOLOGIE,
    'sizes.json': {
      id: 'sizes', type: 'sizes', label: 'Tailles de test', valeur: {}, provenanceDeLaValeur: { maison: 'fixture' },
      blessures: BLESSURES_DU_BANC, cranCRB: tailles, compteAuSurnombre: tailles, shipboardEnc: tailles, footprintSide: tailles,
    },
    'groups.json': [
      ...LIVRE_DE_LA_PSYCHOLOGIE['groups.json'], { id: groupe, type: 'groups', label: 'Groupe du verrou', inclut: [membre] },
    ],
    'etats.json': [
      ...LIVRE_DE_LA_PSYCHOLOGIE['etats.json'],
      etat(COND.extenue),
      etat(COND.inconscient),
      etat(etatSansVerrou),
      { ...etat(etatAvecVerrou), lockedUntil: verrou },
      { ...etat('munition-logee'), blessureRetenueParPion: true as const },
      { ...etat(COND.aTerre), resolveHeals },
    ],
    'traits.json': [
      ...LIVRE_DE_LA_PSYCHOLOGIE['traits.json'],
      { id: traitAccorde, type: 'traits', label: 'Trait accordé du test', capabilities: { psychType: accorde }, source },
      { id: traitTemoin, type: 'traits', label: 'Trait témoin du test', capabilities: { psychType: temoin }, source },
      { id: traitDeFrenesie, type: 'traits', label: 'Capacité de Frénésie du test', capabilities: { frenzyCapable }, source },
    ],
  };
}

const a = catalogueDeTest(livre('elfe', 2, 'peur', 'terreur', false));
const b = composer(bibliothequeDe(catalogueDeTest(livre('nain', 4, 'terreur', 'peur', true))), { regles: {}, coeur: '5e' });
const c = catalogueDeTest(LIVRE_DE_LA_PSYCHOLOGIE);
const catalogues = [a, b, a];

let ambiantAvant: Catalogue | null;

beforeEach(() => {
  ambiantAvant = catalogueBranche();
  brancherLeCatalogue(() => c);
});

afterEach(() => {
  const precedent = ambiantAvant;
  brancherLeCatalogue(precedent === null ? null : () => precedent);
});

it('évalue le verrou posé sur une instance sous le catalogue de son porteur', () => {
  const verrouille = (cat: Catalogue) => {
    const porteur = combattantDeTest({ groups: ['nain'] });
    poserLEtat(porteur, etatSansVerrou, 1, cat, { pose: { lockedUntil: verrou } });
    return isConditionLocked(porteur.conditions[0], porteur, cat);
  };
  expect(catalogues.map(verrouille)).toEqual([true, false, true]);
  expect(catalogueBranche()).toBe(c);
});

it('évalue indépendamment le verrou déclaré par le type d’État', () => {
  const verrouille = (cat: Catalogue) => {
    const porteur = combattantDeTest({ groups: ['nain'] });
    poserLEtat(porteur, etatAvecVerrou, 1, cat);
    return isConditionLocked(porteur.conditions[0], porteur, cat);
  };
  expect(catalogues.map(verrouille)).toEqual([true, false, true]);
});

it('plafonne le soin de Détermination en lisant la munition logée sous le même catalogue', () => {
  const soin = (cat: Catalogue) => {
    const porteur = combattantDeTest({ kind: 'heros' });
    porteur.wounds.current = 8;
    expect(porteur.wounds.max).toBe(12);
    poserLEtat(porteur, 'munition-logee', 1, cat);
    return soinDeDetermination(porteur, COND.aTerre, cat);
  };
  expect(catalogues.map(soin)).toEqual([2, 3, 2]);
});

it('lit la capacité d’entrer en Frénésie dans le catalogue du porteur', () => {
  const porteur = combattantDeTest({ traits: [{ id: traitDeFrenesie }] });
  expect(catalogues.map((cat) => peutEntrerEnFrenesie(porteur, cat))).toEqual([false, true, false]);
});

it('joue le cauchemar avec la politique de jet du catalogue du porteur', () => {
  const jet = (cat: Catalogue) => {
    const porteur = combattantDeTest();
    const sortie: { base: number; result: TestResult }[] = [];
    nightmareCheck(porteur, 35, deFixe(65), SANS_ISSUE, sortie, cat);
    const { base, result } = sortie[0];
    expect([base, result.roll]).toEqual([35, 65]);
    return [result.target, result.drComptes ?? 0, result.success];
  };
  expect(catalogues.map(jet)).toEqual([[75, 0, true], [35, 4, true], [75, 0, true]]);
});

const accorde: TraitInstance = { id: traitAccorde, value: 3, uid: 'trait-sauvegarde' };
const temoin: TraitInstance = { id: traitTemoin, value: 2 };
const effet: ActiveEffect = {
  effectId: 'effet-qui-accorde',
  label: 'Effet de test',
  bonus: 0,
  duration: { scale: 'rounds', left: 1 },
  grantedTrait: accorde,
};
const indices = (porteur: Combatant): [number, number] => [porteur.causesPeur ?? 0, porteur.causesTerreur ?? 0];

it('repose le Trait accordé sérialisé sous le catalogue du porteur et garde son UID', () => {
  const reposer = (cat: Catalogue) => {
    const porteur = combattantDeTest({ traits: [temoin] });
    reposerLesEffetsActifs(porteur, [effet], cat);
    expect(porteur.traits).toEqual([temoin, accorde]);
    expect(porteur.activeEffects?.[0].grantedTrait).toEqual(accorde);
    return indices(porteur);
  };
  expect(catalogues.map(reposer)).toEqual([[3, 2], [2, 3], [3, 2]]);
});

it('ôte seulement le Trait échu et redérive le Trait restant sous le catalogue du porteur', () => {
  const expirer = (cat: Catalogue) => {
    const porteur = combattantDeTest({ traits: [temoin], activeEffects: [structuredClone(effet)] });
    grantTrait(porteur, accorde, undefined, cat);
    expect(porteur.liveTraits).toEqual([accorde]);

    expect(tickDurations(porteur, cat).echus.map((e) => e.grantedTrait)).toEqual([accorde]);

    expect(porteur.activeEffects).toEqual([]);
    expect(porteur.traits).toEqual([temoin]);
    expect(porteur.liveTraits).toEqual([]);
    return indices(porteur);
  };
  expect(catalogues.map(expirer)).toEqual([[0, 2], [2, 0], [0, 2]]);
});

it('retire un ancien Trait sans UID par structure et provenance à l’échéance d’horloge', () => {
  const ancien: TraitInstance = { id: traitAccorde, value: 3, src: { kind: 'sort', id: 'sort-ancien-test' } };
  const autre: TraitInstance = { ...ancien, src: { kind: 'sort', id: 'autre-sort-test' } };
  const porteur = combattantDeTest();
  reposerLesEffetsActifs(porteur, [{ ...effet, duration: { scale: 'clock', until: 5 }, grantedTrait: ancien }], a);
  grantTrait(porteur, autre, undefined, a);

  expect(echoirLesEffets(porteur, echuAHorloge(5), [], a).echus.map((e) => e.grantedTrait)).toEqual([ancien]);

  expect(porteur.traits).toEqual([autre]);
  expect(porteur.liveTraits).toEqual([autre]);
  expect(indices(porteur)).toEqual([3, 0]);
});
