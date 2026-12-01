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
import { refusDOuvrirLeFlow, runFlow } from './combatEffects';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { bibliothequeAvecLesFactions, factionDeTest, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { FlowDeScene as Flow } from '../data/schemas/defs-scenes/effets';
import type { GameOp } from '../engine/ops';
import type { Condition } from '../data/schemas/grammaire/mecanique';
import type { WorldMap } from './worldMap';
import { tenantDe } from '../engine/factions';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { t } from '../i18n';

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
  g().jetLancer('test');
  g().jetValider('test');
}

/** Le refus de l'Effet `ops` qui porte `ops`. */
const refusDe = (...ops: GameOp[]) => refusDOuvrirLeFlow(g(), { kind: 'effet', effet: { type: 'ops', ops } });

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
  const h = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), id: 'h-1' };
  banc.setState({
    screen: 'campaign', battle: null, mode: 'exploration', party: [h], partyPos: { x: 0, y: 0 },
    flags: {}, etats: { elu: 'h-1' }, journal: [], pendingTest: null, pendingCascade: null,
    worldMap: carte(), lieu: BOURG, tenants: {}, attitudes: {},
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

  it('pose le héros d’un état de campagne, un PNJ, la compagnie du groupe', () => {
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { heros: { etat: 'elu' } } });
    expect(tenantDuBourg()).toEqual({ heros: { id: 'h-1' } });
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { pnj: { id: 'garde' } } });
    expect(tenantDuBourg()).toEqual({ pnj: { id: 'garde' } });
    banc.setState({ compagnieDuGroupe: 'compagnie-1' });
    jouer({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { compagnie: 'groupe' } });
    expect(tenantDuBourg()).toEqual({ compagnie: { id: 'compagnie-1' } });
  });

  it('refuse un lieu absent de la carte, une faction inconnue du catalogue, un tenant que l’état ne désigne pas', () => {
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: lieuDeTest('ailleurs') } }, tenant: null })).toBe(t('op.tenue.lieuInconnu', { lieu: 'ailleurs' }));
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: CONFRERIE } } })).toBe(t('op.tenue.factionInconnue', { faction: 'confrerie' }));
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { compagnie: 'groupe' } })).toBe(t('op.tenue.tenantIndesigne'));
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { heros: { etat: 'absent' } } })).toBe(t('op.tenue.tenantIndesigne'));
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: LIGUE } } })).toBeNull();
  });

  it('se joue sans référent : un groupe sans héros vivant la joue, et son refus passe avant le référent', () => {
    banc.setState({ party: [] });
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: LIGUE } } })).toBeNull();
    expect(refusDe({ op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: CONFRERIE } } })).toBe(t('op.tenue.factionInconnue', { faction: 'confrerie' }));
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
      .toBe(t('op.tenue.lieuInconnu', { lieu: 'forge' }));
    expect(refusDe({ op: 'presenceDeFaction', lieu: { lieu: { id: BOURG } }, faction: { id: CONFRERIE }, presente: true }))
      .toBe(t('op.tenue.factionInconnue', { faction: 'confrerie' }));
  });
});

describe('#5473 — `poserAttitude`', () => {
  it('pose une attitude dans l’état, dans un seul sens', () => {
    jouer({ op: 'poserAttitude', faction: { id: LIGUE }, relation: { faction: { id: GUILDE }, attitude: 'allie' } });
    expect(g().attitudes).toEqual({ [LIGUE]: { [GUILDE]: 'allie' } });
  });

  it('refuse une faction inconnue, de part ou d’autre', () => {
    expect(refusDe({ op: 'poserAttitude', faction: { id: CONFRERIE }, relation: { faction: { id: GUILDE }, attitude: 'allie' } })).toBe(t('op.tenue.factionInconnue', { faction: 'confrerie' }));
    expect(refusDe({ op: 'poserAttitude', faction: { id: GUILDE }, relation: { faction: { id: CONFRERIE }, attitude: 'allie' } })).toBe(t('op.tenue.factionInconnue', { faction: 'confrerie' }));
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
