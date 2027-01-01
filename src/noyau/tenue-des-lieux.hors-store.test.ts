/**
 * #5473 — les ops du monde de la tenue (`changerDeTenant`, `presenceDeFaction`, `poserAttitude`), jouées depuis un Flow
 * de scène dans une branche `test` par l'exécuteur unique (`runFlow`) : elles écrivent la carte et les attitudes de
 * l'état seules (le document d'auteur reste intact), se jouent sans référent, et leur refus pur passe par le refus de
 * l'Effet `ops` qui les porte (`refusDOuvrirLeFlow`), avant tout référent. Les Conditions de campagne d'un Flow joué lisent
 * l'état (`conditionCtxDe`).
 *
 * Carte FABRIQUÉE, factions de fixture posées par le seam du catalogue (`factionsDeTest.testkit.ts`).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { refusDOuvrirLeFlow, runFlow } from './effets/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { bibliothequeAvecLesFactions, factionDeTest, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { FlowDeScene as Flow } from '../data/schemas/defs-scenes/effets';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import type { WorldMap } from './worldMap';
import { tenantDe } from '../engine/factions';
import { conditionCtxDe } from './bourseFlow';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { avecLaPosition } from './compagnies';
import { idDuTest } from './testDeScene.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';

const BOURG = lieuDeTest('bourg');
const AUBERGE = etablissementDeTest('auberge');
const CONFRERIE = factionDeTest('confrerie');

const carte = (): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 3,
    tenant: { faction: { id: GUILDE } }, presences: [GUILDE],
    services: [{ id: AUBERGE, kind: { id: 'auberge' }, label: 'L’auberge' }],
  }],
});

let banc: Banc;
const g = () => banc.getState();
const bourg = () => g().worldMap?.places.find((p) => p.id === BOURG);
/** Le tenant du bourg, de son auberge, tel que le lit tout lecteur (`tenantDe`). */
const tenantDuBourg = () => tenantDe(g(), { lieu: BOURG });
const tenantDeLAuberge = () => tenantDe(g(), { lieu: BOURG, etablissement: AUBERGE });

/** Les ops `ops` portées par un Effet `ops` dans les deux branches d'un Test de Force. */
const dansUnTest = (...ops: GameOp[]): Flow => {
  const branche: Flow = { kind: 'effet', effet: { type: 'ops', ops } };
  return { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: branche, echec: branche };
};

/** Joue `ops` dans une branche `test`, Test lancé puis validé. */
function jouer(...ops: GameOp[]): void {
  runFlow(g, banc.setState, dansUnTest(...ops));
  g().jetLancer('cascade', idDuTest(g()));
  g().jetValider('cascade');
}

/** Le refus de l'Effet `ops` qui porte `ops`. */
const refusDe = (...ops: GameOp[]) => refusDOuvrirLeFlow(g(), { kind: 'effet', effet: { type: 'ops', ops } });

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
  const h = combattantDeTest({ id: 'h-1', label: 'H', camp: 'groupe' });
  banc.setState({
    screen: 'campaign', battle: null, mode: 'exploration', party: [h], partyPos: { x: 0, y: 0 },
    flags: {}, etats: { elu: 'h-1' }, journal: [], pendingCascade: null,
    worldMap: carte(), ...avecLaPosition(banc.getState(), { lieu: BOURG }), tenants: {}, ententes: {},
  });
  g().ensemencerLeTirage(7);
});

describe('#5473 — `changerDeTenant`', () => {
  it('pose un tenant sur un établissement, pose personne (`null`) sur le lieu : dans l’état, la carte intacte', () => {
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG }, etablissement: { id: AUBERGE } }, tenant: { faction: { id: LIGUE } } });
    expect(tenantDeLAuberge()).toEqual({ faction: { id: LIGUE } });
    expect(tenantDuBourg()).toEqual({ faction: { id: GUILDE } });
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: null });
    expect(tenantDuBourg()).toBeNull();
    expect(g().tenants).toEqual({ [cleDuNoeud({ lieu: BOURG, etablissement: AUBERGE })]: { faction: { id: LIGUE } }, [cleDuNoeud({ lieu: BOURG })]: null });
    expect(bourg()).toMatchObject({ tenant: { faction: { id: GUILDE } }, presences: [GUILDE] });
  });

  it('le lieu emmène les établissements que son tenant tenait en son nom, et laisse les autres à qui ils sont (MyEdO/game#7026)', () => {
    const FORGE = etablissementDeTest('forge');
    const services = [AUBERGE, FORGE].map((id) => ({ id, kind: { id: 'auberge' }, label: 'Fixture' })) as WorldMap['places'][number]['services'];
    banc.setState({ worldMap: { ...carte(), places: [{ ...carte().places[0], services }] } });
    const deLaForge = () => tenantDe(g(), { lieu: BOURG, etablissement: FORGE });
    const tenue = { kind: 'etablissements', lieu: { lieu: { id: BOURG } }, sortes: ['auberge'], min: 1, duGroupe: true } as unknown as Condition;
    const auGroupe = () => evalCondition(tenue, conditionCtxDe(g()));
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { compagnie: 'groupe' } } as GameOp);
    expect(auGroupe(), 'sans tenant à lui, il suit son lieu').toBe(true);
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG }, etablissement: { id: AUBERGE } }, tenant: { compagnie: 'groupe' } } as GameOp,
      { op: 'changerDeTenant', lieu: { lieu: { id: BOURG }, etablissement: { id: FORGE } }, tenant: { faction: { id: GUILDE } } } as GameOp);
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: LIGUE } } } as GameOp);
    expect([tenantDeLAuberge(), deLaForge(), auGroupe()]).toEqual([null, { faction: { id: GUILDE } }, false]);
  });

  it('pose le tenant de ses établissements d’une sorte, et se refuse là où il n’y en a pas (MyEdO/game#7026)', () => {
    banc.setState({ worldMap: { ...carte(), places: [{ ...carte().places[0], services: [{ id: AUBERGE, kind: { id: 'port-de-colonie' }, label: 'Fixture', niveau: 1 }] as never }] } });
    const op = (sorte: string, tenant: object | null) => ({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, sorte: { id: sorte }, tenant }) as unknown as GameOp;
    jouer(op('port-de-colonie', { faction: { id: LIGUE } }));
    expect([tenantDeLAuberge(), tenantDuBourg()]).toEqual([{ faction: { id: LIGUE } }, { faction: { id: GUILDE } }]);
    jouer(op('port-de-colonie', null));
    expect(tenantDeLAuberge()).toBeNull();
    expect(refusDe(op('monument', null))).toEqual({ motif: 'etablissementInconnu', id: 'monument' });
  });

  it('pose le héros d’un état de campagne, un PNJ, la compagnie du groupe', () => {
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { heros: { etat: 'elu' } } });
    expect(tenantDuBourg()).toEqual({ heros: { id: 'h-1' } });
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { pnj: { id: 'garde' } } });
    expect(tenantDuBourg()).toEqual({ pnj: { id: 'garde' } });
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { compagnie: 'groupe' } });
    expect(tenantDuBourg()).toEqual({ compagnie: { id: banc.getState().compagnieDuGroupe } });
  });

  it('refuse un lieu absent de la carte, une faction inconnue du catalogue, un tenant que l’état ne désigne pas', () => {
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: lieuDeTest('ailleurs') } }, tenant: null })).toEqual({ motif: 'lieuInconnu', id: 'ailleurs' });
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: CONFRERIE } } })).toEqual({ motif: 'factionInconnue', id: 'confrerie' });
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { heros: { etat: 'absent' } } })).toEqual({ motif: 'tenantIndesigne' });
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: LIGUE } } })).toBeNull();
  });

  it('se joue sans référent : un groupe sans héros vivant la joue, et son refus passe avant le référent', () => {
    banc.setState({ party: [] });
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: LIGUE } } })).toBeNull();
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: CONFRERIE } } })).toEqual({ motif: 'factionInconnue', id: 'confrerie' });
    runFlow(g, banc.setState, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: LIGUE } } }] } });
    expect(tenantDuBourg()).toEqual({ faction: { id: LIGUE } });
  });
});

describe('#5473 — `presenceDeFaction`', () => {
  it('ajoute puis retire une faction des présences d’un nœud', () => {
    jouer({ op: 'presenceDeFaction', lieu: { lieu: { id: BOURG } }, faction: { id: LIGUE }, presente: true });
    expect(bourg()?.presences).toEqual([GUILDE, LIGUE]);
    jouer({ op: 'presenceDeFaction', lieu: { lieu: { id: BOURG } }, faction: { id: GUILDE }, presente: false });
    expect(bourg()?.presences).toEqual([LIGUE]);
  });

  it('refuse un établissement absent du lieu et une faction inconnue', () => {
    expect(refusDe({ op: 'presenceDeFaction', lieu: { lieu: { id: BOURG }, etablissement: { id: etablissementDeTest('forge') } }, faction: { id: LIGUE }, presente: true }))
      .toEqual({ motif: 'lieuInconnu', id: 'forge' });
    expect(refusDe({ op: 'presenceDeFaction', lieu: { lieu: { id: BOURG } }, faction: { id: CONFRERIE }, presente: true }))
      .toEqual({ motif: 'factionInconnue', id: 'confrerie' });
  });
});

describe('#7026 — `peuplerLeLieu`', () => {
  const colons: GameOp = { op: 'peuplerLeLieu', lieu: { id: BOURG }, poste: 'milice', profil: { id: 'soldat' }, count: 12 };

  it('installe ses hommes au lieu, et en ajoute à ceux qui y sont', () => {
    jouer(colons);
    const premiers = bourg()?.effectif;
    jouer(colons);
    expect([premiers, bourg()?.effectif]).toEqual([{ milice: [{ id: 'soldat', count: 12 }] }, { milice: [{ id: 'soldat', count: 24 }] }]);
  });

  it('pose la scène du lieu peuplé, là où il en a une pour chaque état', () => {
    const scenesSelonSesHabitants = { peuple: { id: 'le-village' }, desert: { id: 'la-friche' } };
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === BOURG ? { ...p, scene: { id: 'la-friche' }, scenesSelonSesHabitants } : p)) } }));
    jouer(colons);
    expect(bourg()?.scene).toEqual({ id: 'le-village' });
  });

  it('met ses hommes au travail nommé, que le lieu une fois peuplé accueille ; ailleurs, l’op se refuse', () => {
    const auBois: GameOp = { ...colons, travail: { id: 'abattage' as never } };
    expect(refusDe(auBois)).toEqual({ motif: 'horsDeLaColonie' });
    const scenesSelonSesHabitants = { peuple: { id: 'le-village' }, desert: { id: 'la-friche' } };
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === BOURG ? { ...p, croissance: { id: 'colonie' as never }, scene: { id: 'la-friche' }, scenesSelonSesHabitants } : p)) } }));
    expect(refusDe(auBois)).toBeNull();
    jouer(auBois);
    expect([bourg()?.effectif?.milice ?? [], g().postesDesLieux[BOURG]?.travaux]).toEqual([[], { abattage: { journees: 0, equipe: { milice: [{ id: 'soldat', count: 12 }] } } }]);
  });

  it('refuse un lieu absent de la carte', () => {
    expect([refusDe(colons), refusDe({ ...colons, lieu: { id: 'nulle-part' as never } })]).toEqual([null, expect.objectContaining({})]);
  });
});

describe('#5473 — `poserAttitude`', () => {
  it('pose une attitude dans l’état, dans un seul sens', () => {
    jouer({ op: 'poserAttitude', faction: { id: LIGUE }, relation: { faction: { id: GUILDE }, attitude: 'allie' } });
    expect(g().ententes).toMatchObject({ [LIGUE]: { [GUILDE]: { score: 88 } } });
  });

  it('refuse une faction inconnue, de part ou d’autre', () => {
    expect(refusDe({ op: 'poserAttitude', faction: { id: CONFRERIE }, relation: { faction: { id: GUILDE }, attitude: 'allie' } })).toEqual({ motif: 'factionInconnue', id: 'confrerie' });
    expect(refusDe({ op: 'poserAttitude', faction: { id: GUILDE }, relation: { faction: { id: CONFRERIE }, attitude: 'allie' } })).toEqual({ motif: 'factionInconnue', id: 'confrerie' });
  });
});

describe('#5473 — un Flow joué lit la carte et les attitudes de l’état (`conditionCtxDe`)', () => {
  /** Joue `si condition alors drapeau` et rend le drapeau. */
  const vraie = (condition: Condition): boolean => {
    banc.setState({ flags: {} });
    runFlow(g, banc.setState, { kind: 'si', condition, alors: { kind: 'effet', effet: { type: 'setFlag', flag: 'vu' } } });
    return !!g().flags.vu;
  };

  it('`tenant` lit le tenant d’auteur ; `presente` lit la carte de l’état, après l’op qui l’a changée', () => {
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: GUILDE } } })).toBe(true);
    expect(vraie({ kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: LIGUE } })).toBe(false);
    jouer({ op: 'presenceDeFaction', lieu: { lieu: { id: BOURG } }, faction: { id: LIGUE }, presente: true });
    expect(vraie({ kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: LIGUE } })).toBe(true);
  });

  it('`tenant` lit le tenant posé par l’op, qui prime sur le tenant d’auteur', () => {
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { heros: { etat: 'elu' } } });
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: { heros: { etat: 'elu' } } })).toBe(true);
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: GUILDE } } })).toBe(false);
  });

  it('`attitude` : la relation du catalogue, puis l’attitude posée qui prime', () => {
    expect(vraie({ kind: 'attitude', faction: { id: GUILDE }, relation: { faction: { id: LIGUE }, attitude: 'hostile' } })).toBe(true);
    jouer({ op: 'poserAttitude', faction: { id: GUILDE }, relation: { faction: { id: LIGUE }, attitude: 'allie' } });
    expect(vraie({ kind: 'attitude', faction: { id: GUILDE }, relation: { faction: { id: LIGUE }, attitude: 'allie' } })).toBe(true);
    expect(vraie({ kind: 'attitude', faction: { id: LIGUE }, relation: { faction: { id: GUILDE }, attitude: 'neutre' } })).toBe(true);
  });
});
