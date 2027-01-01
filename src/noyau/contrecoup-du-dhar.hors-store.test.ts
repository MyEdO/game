/**
 * Le contrecoup d'un Vent joué par les verbes du jeu : le dé d'une incantation et d'une Focalisation, la zone d'êtres
 * vivants et son tirage unique, le pas de Surincantation, le canal choisi. Dhar et ses Domaines y sont des fixtures.
 * EDOC 100 l.3-7, EDOC 101 l.13, EDOC 104 l.25 ; LDB 46 l.92, l.114 ; CRB 072 l.81 ; TOS 27 l.11-13 ; #7492
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { miscastTableRows } from '../engine/miscast';
import { canauxDeFocalisation } from '../engine/magic';
import { castOvercastBudget, evaluateCasting } from '../engine/testDeMagie';
import { focalisationPour } from '../engine/canauxDeMagie';
import type { Combatant } from '../engine/types';
import { CONTRECOUP_DE_DHAR, DOMAINE_A, DOMAINE_B, SORT_A, SORT_B, SORT_COMMUN, catalogueDesVents } from '../engine/ventsDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import type { Scene } from './monde/scene';
import { corruptionsDues } from './corruptionDue.testkit';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

const DE = { talents: 'talent-du-noir', phenomene: 'lieu-du-neuf' };
/** Le Domaine A est le Vent noir ; le Domaine B se focalise par lui ; le Domaine C n'a rien de lui. */
const DOMAINE_C = { ...DOMAINE_A, id: 'domaine-c-de-test', label: 'Domaine Vent C', ventDeMagie: 'Vent C' };
const SORT_C = { ...SORT_A, id: 'sort-c-de-test', label: 'Sort C', domain: { id: DOMAINE_C.id } as never };
const NOIR_5E = {
  toutesMajeuresSauf: ['diction-instinctive'], composantSansEffet: true,
  chiffres: [{ resultat: { unites: 8 }, ops: [{ op: 'corruption', amount: 1 }], imparfaite: 'majeure' }],
} as const;

let fond: Catalogue;
let banc: Banc;
const g = () => banc.getState();

function catalogue(coeur: '4e' | '5e' = '4e'): Catalogue {
  const livre = livreDe(catalogueDesVents(fond, { 'magie-vdm-incantation': false }, SORT_C));
  return catalogueDeTest({
    ...livre, coeur,
    'domains.json': [...livre['domains.json']!.map((d) => {
      if (d.id === DOMAINE_A.id) return { ...d, contrecoup: CONTRECOUP_DE_DHAR, variants: [{ when: { coeur: '5e' }, contrecoup: NOIR_5E }] } as never;
      return d.id === DOMAINE_B.id ? { ...d, focalisation: [DOMAINE_A.id] } as never : d;
    }), DOMAINE_C],
    'arcane-phenomena.json': {
      ...livre['arcane-phenomena.json']!,
      phenomena: [...livre['arcane-phenomena.json']!.phenomena, {
        id: DE.phenomene, label: 'Lieu du neuf', kind: 'site', source: { book: 'livre-de-base', page: 1 }, desc: 'Lieu de test.',
        chiffres: [{ resultat: { contient: 9 }, imparfaite: 'mineure', ops: [{ op: 'grantTalent', talent: { id: 'empreint-de-magie' }, durationRounds: 1 }] }],
      }],
    } as never,
  });
}

const SCENE = { id: 's', label: 'Plaine', dimensions: { w: 40, h: 3 }, layers: [{ z: 0, tiles: Array(120).fill('sol') }], entities: [], dialogues: [], triggers: [] } as unknown as Scene;
const pion = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, camp, label: id, pos: { x, y: 1 }, wounds: blessuresDeBase(40), ...over });
const focalisation = (spec: string) => ({ id: 'focalisation', spec, characteristic: 'force-mentale', advances: 60 });
const mage = (over: Partial<Combatant> = {}) => pion('w', 'groupe', 1, {
  characteristics: { 'force-mentale': 10, intelligence: 60 } as never,
  skills: [...[DOMAINE_A.id, DOMAINE_C.id].map(focalisation), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }] as never,
  spells: [SORT_A.id, SORT_B.id, SORT_C.id, SORT_COMMUN.id], ...over,
});
const ZOMBIE = { groups: ['mort-vivant'] };

function poser(c: Combatant, { autres = [], enCombat = false, lieu }: { autres?: Combatant[]; enCombat?: boolean; lieu?: string } = {}) {
  const tous = [c, ...autres];
  banc.setState({
    mode: 'exploration', enSceneDepuis: 0, scene: { ...SCENE, ...(lieu ? { magie: { phenomena: [{ id: lieu }] } } : {}) } as never,
    party: tous.filter((x) => x.camp === 'groupe'), pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], journal: [], flags: {},
    battle: enCombat ? { combatants: tous, order: tous.map((x) => x.id), turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never : null,
  });
}

/** Ce que l'étape courante du Test a ouvert : les tirages (gravité, sujets) et les Influences corruptrices par éprouvé. */
function ouvert() {
  const etapes = g().pendingCascade?.participants ?? [];
  return {
    tirages: etapes.flatMap((p) => (p.incantationImparfaite ? [[p.incantationImparfaite.severity, p.incantationImparfaite.sujets ?? null]] : [])),
    influences: corruptionsDues(g()).flatMap((p) => (p && p.kind !== 'seuil' ? [p.heroId] : [])),
  };
}
type Pose = Parameters<typeof poser>[1];
function incanter(de: number, sort: string, c = mage(), pose?: Pose) {
  poser(c, pose);
  if (pose?.enCombat) banc.setState({ ...incantationPosee({ casterId: 'w', targetId: 'w', spellId: sort, missile: false, result: null }) });
  else g().incanterLeSort('w', sort, 'w');
  jeterLIncantation(g());
  g().jetImposerLeResultat('cascade', de, idDeLIncantation(g()));
  if (incantationEnCours(g())?.result?.isCritical) g().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(g()));
  g().jetValider('cascade');
  return ouvert();
}
function focaliser(de: number, sort: string, c = mage(), pose?: Pose) {
  poser(c, pose);
  g().focaliserLeSort('w', sort);
  avanceEtapeCascade(g, () => de);
  return ouvert();
}
const recomposer = (coeur: '4e' | '5e') => { banc = ouvrirLeBanc({ catalogue: catalogue(coeur), cadence: 'manuel', desFixes: true }); };
beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  fond = g().catalogue;
  banc.recomposer(catalogue());
});

const RIEN = { tirages: [], influences: [] };
const DU_LANCEUR = (gravite: string) => ({ tirages: [[gravite, ['w']]], influences: ['w'] });

describe('le dé d’un Test canalisé par le Vent noir (EDOC 100 l.5-7)', () => {
  for (const [nom, jouer] of [['Incantation', incanter], ['Focalisation', focaliser]] as const) {
    it.each([8, 18, 81])(`${nom} à %s : une Influence mineure et une Mineure`, (de) => {
      expect(jouer(de, SORT_A.id)).toEqual(DU_LANCEUR('mineure'));
    });
    it(`${nom} : 27, rien ; le Domaine B qu’il canalise y est, le Domaine C non`, () => {
      expect(jouer(27, SORT_A.id)).toEqual(RIEN);
      expect(jouer(18, SORT_B.id)).toEqual(DU_LANCEUR('mineure'));
      expect(jouer(18, SORT_C.id)).toEqual(RIEN);
    });
  }

  it('88 : Influence et Imparfaite majeures, l’Imparfaite du Critique en sus', () => {
    expect(incanter(88, SORT_A.id)).toEqual({ tirages: [['mineure', null], ['majeure', ['w']]], influences: ['w'] });
  });

  it('33 : le double coûte une Influence mineure au seul lanceur', () => {
    const autres = [pion('ami', 'groupe', 2)];
    expect(incanter(33, SORT_A.id, mage(), { autres })).toEqual({ tirages: [['mineure', null]], influences: ['w'] });
  });
});

describe('la zone (EDOC 100 l.7)', () => {
  /** Trois voisins dans le rayon, un mort-vivant dans le rayon, un vivant hors de lui. */
  const voisins = () => [pion('v1', 'groupe', 2), pion('v2', 'ennemis', 3), pion('v3', 'ennemis', 4), pion('mort', 'ennemis', 2, ZOMBIE), pion('loin', 'ennemis', 30)];

  it('frappe les vivants du rayon, d’un seul tirage, et épargne le mort-vivant', () => {
    const vu = incanter(18, SORT_A.id, mage(), { autres: voisins(), enCombat: true });
    expect(vu.tirages).toEqual([['mineure', ['w', 'v1', 'v2', 'v3']]]);
    // Un ennemi sans Corruption à gagner n'a pas de Test à jouer.
    expect(vu.influences).toEqual(['w', 'v1']);
  });

  it('la rangée tirée se joue une fois sur chacun', () => {
    const rang = miscastTableRows('miscast-mineure', g().catalogue).find((r) => r.ops?.some((o) => o.op === 'condition') && !r.autour && !r.test)!;
    incanter(18, SORT_A.id, mage(), { autres: voisins(), enCombat: true });
    const etat = (rang.ops!.find((o) => o.op === 'condition') as unknown as { id: { id: string } }).id.id;
    draineCascade(g, 200, (etape) => (etape.incantationImparfaite ? rang.min : 1));
    const touches = g().battle!.combatants.filter((c) => c.conditions.some((e) => e.id === etat)).map((c) => c.id);
    expect(touches).toEqual(['w', 'v1', 'v2', 'v3']);
  });

  it('un lanceur mort-vivant n’en subit rien, ses voisins si', () => {
    expect(incanter(18, SORT_A.id, mage(ZOMBIE), { autres: voisins(), enCombat: true }).tirages).toEqual([['mineure', ['v1', 'v2', 'v3']]]);
    expect(incanter(18, SORT_A.id, mage(ZOMBIE)).tirages).toEqual([]);
  });

  it('un composant allège le tirage de toute la zone, l’Influence restant due (LDB 46 l.114)', () => {
    const muni = () => mage({ items: [objetDeTest('composant-d-incantation', { uid: 'c', sortLie: SORT_A.id })] });
    expect(incanter(18, SORT_A.id, muni())).toEqual({ tirages: [], influences: ['w'] });
    expect(incanter(88, SORT_A.id, muni())).toEqual({ tirages: [['mineure', ['w']]], influences: ['w'] });
  });

  it('en lieu corrompu, le 8 aggrave la Mineure de la zone (LDB 46 l.92)', () => {
    poser(mage());
    banc.setState({ flags: { corruption: true } });
    g().incanterLeSort('w', SORT_A.id, 'w');
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 18, idDeLIncantation(g()));
    g().jetValider('cascade');
    expect(ouvert()).toEqual(DU_LANCEUR('majeure'));
  });
});

describe('la Surincantation sous le Vent noir (EDOC 100 l.5)', () => {
  it('un pas par DR au Domaine A et B, par 2 DR au Domaine C', () => {
    const cat = g().catalogue;
    const budget = (sort: { id: string }) => {
      const s = entreeDe('spells', sort.id, cat)!;
      const res = evaluateCasting(mage(), s, { roll: 21, target: 80, success: true, sl: 6 } as never, undefined, {}, undefined, cat);
      return castOvercastBudget(s, res, undefined, mage(), cat);
    };
    expect([SORT_A, SORT_B, SORT_C].map(budget)).toEqual([4, 4, 2]);
  });
});

describe('le canal d’un effet, au choix (EDOC 104 l.25)', () => {
  const OUVERT = { activeEffects: [{ label: 'Don', bonus: 0, duration: { scale: 'permanent' }, sortOuvert: { spell: SORT_C.id, canal: DOMAINE_A.id } }] as never };
  it('le Sort du Domaine C se focalise par le Vent noir s’il est choisi, et en court alors les risques', () => {
    const c = mage(OUVERT);
    expect(canauxDeFocalisation(c, entreeDe('spells', SORT_C.id, g().catalogue)!, g().catalogue)).toEqual([DOMAINE_C.id, DOMAINE_A.id]);
    expect(focaliser(18, SORT_C.id, mage(OUVERT))).toEqual(RIEN);
    poser(mage(OUVERT));
    g().focaliserLeSort('w', SORT_C.id);
    g().jetRegler('cascade', 'domaine', DOMAINE_A.id, g().pendingCascade!.participants[0].id);
    avanceEtapeCascade(g, () => 18);
    expect(ouvert()).toEqual(DU_LANCEUR('mineure'));
    const w = g().party[0];
    expect(w.focus?.canal).toBe(DOMAINE_A.id);
    expect(focalisationPour(w, entreeDe('spells', SORT_C.id, g().catalogue)!, g().catalogue)).toBe(true);
  });
});

describe('les chiffres d’un lieu (EDOC 101 l.13)', () => {
  it('un 9 dans le lieu : une Mineure et le Talent d’un Round, quel que soit le Vent', () => {
    expect(incanter(29, SORT_C.id, mage(), { lieu: DE.phenomene }).tirages).toEqual([['mineure', null]]);
    expect(g().party[0].activeEffects).toEqual([expect.objectContaining({ grantedTalent: { talentId: 'empreint-de-magie' }, duration: { scale: 'rounds', left: 1 } })]);
    expect(incanter(29, SORT_C.id).tirages).toEqual([]);
  });
});

describe('au cœur 5e (TOS 27 l.11-13)', () => {
  beforeEach(() => recomposer('5e'));
  const corruption = () => g().party[0].corruption ?? 0;

  it('28 : une Majeure et 1 Point de Corruption, même avec Diction instinctive', () => {
    for (const talents of [[], [{ talentId: 'diction-instinctive', times: 1 }]]) {
      expect(incanter(28, SORT_A.id, mage({ talents })).tirages).toEqual([['majeure', null]]);
      expect(corruption()).toBe(1);
    }
  });

  it('88 raté : la Maladresse et le 8, deux Majeures ; avec Diction instinctive, la première reste Mineure', () => {
    expect(incanter(99, SORT_A.id).tirages).toEqual([['majeure', null]]);
    const faible = (talents: Combatant['talents']) => mage({ talents, characteristics: { 'force-mentale': 10, intelligence: 20 } as never });
    expect(incanter(88, SORT_A.id, faible([])).tirages).toEqual([['majeure', null], ['majeure', null]]);
    expect(incanter(88, SORT_A.id, faible([{ talentId: 'diction-instinctive', times: 1 }])).tirages).toEqual([['mineure', null], ['majeure', null]]);
  });

  it('un Sort du Domaine B ne le court qu’à la Focalisation', () => {
    expect(incanter(28, SORT_B.id).tirages).toEqual([]);
    expect(focaliser(28, SORT_B.id).tirages).toEqual([['majeure', null]]);
  });

  it('les ingrédients n’y changent rien', () => {
    expect(incanter(28, SORT_A.id, mage({ items: [objetDeTest('composant-d-incantation', { uid: 'c', sortLie: SORT_A.id })] })).tirages).toEqual([['majeure', null]]);
  });
});
