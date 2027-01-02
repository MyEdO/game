/**
 * La Maladresse d'un Sort lu au grimoire : le tirage qui s'ajoute à l'Incantation Imparfaite, ce que chaque rangée fait au lanceur et au
 * livre, et l'Oubli qui brûle la page. Le Sort, le Domaine et les rangées sont des fixtures. VDM 76 l.36-44 ; VDM 10 l.262
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { canCastFromGrimoire, carriedGrimoire } from '../engine/grimoire';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { DOMAINE_A, SORT_A, SORT_A_BIS, catalogueDesVents } from '../engine/ventsDeTest.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { poserLInventaire } from '../engine/items/pose';

const SOURCE = { book: 'livre-de-base', page: 1 };
const rangee = (id: string, min: number, max: number, ...ops: object[]) => ({ id: `fixture-${id}`, min, max, label: id, source: SOURCE, ...(ops.length ? { ops } : {}) });
const degats = (plus: number) => ({ op: 'wounds', amount: plus, ignoreTB: true, ignoreAP: true });
const TABLES: Record<string, object[]> = {
  'miscast-grimoire': [
    rangee('marque', 1, 2, degats(2), { op: 'retenirLeSort' }), rangee('douleur', 3, 10, degats(5)), rangee('rien', 11, 90),
    rangee('page', 91, 95, { op: 'oublierLeSort', page: true }), rangee('livre', 96, 100, { op: 'detruireLObjet', vise: 'grimoire' }),
  ],
  'miscast-mineure-vdm': [rangee('majeure', 1, 50, { op: 'condition', id: { id: 'aveugle' } }), rangee('oubli', 51, 100, { op: 'oublierLeSort', page: true })],
};
const LIVRE = 'livre-de-test';
const AUTRE = 'autre-livre';
/** Un parchemin que lit tout lanceur d'Arcane. ADE II 21 l.418 */
const PARCHEMIN = {
  id: 'parchemin-de-fixture', type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Parchemin', categorie: 'trapping', subType: null, specsSource: 'sorts', qualities: [], source: SOURCE,
  lecture: { talent: { id: 'magie-des-arcanes' }, langue: 'magick', difficulty: 'intermediaire', difficulteDesAutresLangues: 'difficile' },
};
/** Un double raté sous Langue 85, et un raté sans double. */
const MALADRESSE = 99;
const RATE = 97;

let banc: Banc;
let fond: Catalogue;
const g = () => banc.getState();
const acteur = (): Combatant => g().battle!.combatants.find((c) => c.id === 'w')!;
const livre = (uid = LIVRE) => acteur().items!.find((i) => i.uid === uid)!;
const lisible = (): boolean => canCastFromGrimoire(acteur(), entreeDe('spells', SORT_A.id, g().catalogue)!, g().catalogue);

function composer(vdm = true): void {
  const base = livreDe(catalogueDesVents(fond, { 'magie-vdm-incantation': vdm }));
  banc.recomposer(catalogueDeTest({ ...base, 'miscast.json': base['miscast.json']!.map((t) => (TABLES[t.id] ? { ...t, entries: TABLES[t.id] } : t)) as never, 'trappings.json': [...base['trappings.json']!, PARCHEMIN] as never }));
}
/** Un sorcier de Langue 85 en combat, `LIVRE` et `AUTRE` au sac, qui sait les Sorts `spells`. */
function combat({ spells = [], camp = 'groupe' }: { spells?: string[]; camp?: 'groupe' | 'ennemis' } = {}): void {
  const lanceur = combattantDeTest({
    id: 'w', label: 'W', camp, pos: { x: 2, y: 4 }, wounds: blessuresDeBase(40), characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], talents: [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id, times: 1 }], spells,
    items: [LIVRE, AUTRE].map((uid) => objetDeTest('grimoire', { uid, sortsEcrits: [SORT_A.id, SORT_A_BIS.id] })),
  });
  const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: camp === 'groupe' ? 'ennemis' : 'groupe', pos: { x: 5, y: 4 }, wounds: blessuresDeBase(60) });
  const combatants = [lanceur, cible];
  const order = combatants.map((c) => c.id);
  banc.setState({
    pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], mode: 'battle', scene: { ...emptyScene('bibliotheque'), metresPerTile: 2 },
    party: combatants.filter((c) => c.camp === 'groupe'), net: { ...g().net, gmSeat: 0 },
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
}
/** Incante le Sort au d100 `de`, la table normale au dé `normale` et celle du grimoire au dé `auLivre` ; rend les tables tirées, dans l'ordre. */
function lancer({ de = MALADRESSE, normale = 1, auLivre = 50, support }: { de?: number; normale?: number; auLivre?: number; support?: string } = {}): string[] {
  g().incanterLeSort('w', SORT_A.id, undefined, support as never);
  cliquerSurLeCombattant(g, 'cible', { confirm: true });
  jeterLIncantation(g());
  g().jetImposerLeResultat('cascade', de, idDeLIncantation(g()));
  const tirees: string[] = [];
  draineEtapes(g, 200, (e) => {
    if (!e.table || e.table.result) return undefined;
    tirees.push(e.table.tableId);
    return e.table.tableId === 'miscast-grimoire' ? auLivre : normale;
  });
  return tirees;
}

beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  fond = g().catalogue;
  composer();
});

describe('quand le livre se tire (VDM 76 l.36)', () => {
  it.each(['groupe', 'ennemis'] as const)('le sorcier du camp %s, maladroit au grimoire, tire l’Imparfaite normale puis celle du livre', (camp) => {
    combat({ camp });
    expect(lancer()).toEqual(['miscast-mineure-vdm', 'miscast-grimoire']);
    expect(acteur().conditions.some((c) => c.id === 'aveugle'), 'l’Imparfaite normale tombe').toBe(true);
  });
  it('un Sort su ne tire que l’Imparfaite normale', () => {
    combat({ spells: [SORT_A.id] });
    expect(lancer()).toEqual(['miscast-mineure-vdm']);
  });
  it('un Sort lu sur un parchemin non plus, le grimoire au sac', () => {
    combat();
    poserLInventaire(acteur(), [...acteur().items!, { ...itemFromTrappingById(PARCHEMIN.id, idsDeTest, undefined, undefined, g().catalogue)!, uid: 'parchemin', spec: SORT_A.id }]);
    expect(lancer({ support: 'parchemin' })).toEqual([]);
    expect(JSON.stringify(g().battle!.log), 'prémisse : sa Maladresse vaut une Imparfaite, que le parchemin absorbe').toContain('imparfaiteAbsorbee');
  });
  it('raté sans Maladresse, rien ne se tire', () => {
    combat();
    expect(lancer({ de: RATE })).toEqual([]);
  });
  it('sans les règles des Vents de Magie, le livre ne risque rien', () => {
    composer(false);
    combat();
    expect(lancer()).not.toContain('miscast-grimoire');
  });
  it('au cœur 5e non plus', () => {
    banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: catalogueDuJeu5e() });
    fond = g().catalogue;
    banc.recomposer(catalogueDesVents(fond, {}));
    combat();
    expect(carriedGrimoire(acteur(), SORT_A.id), 'prémisse : il tient le livre').toBeDefined();
    const tirees = lancer();
    expect(tirees.length, 'prémisse : l’Imparfaite normale se tire').toBeGreaterThan(0);
    expect(tirees).not.toContain('miscast-grimoire');
  });
});

describe('ce que la table du grimoire fait (VDM 76 l.40-44)', () => {
  const etat = () => ({ perdues: 40 - acteur().wounds.current, sait: acteur().spells ?? [], page: livre().sortsEcrits, detruit: !!livre().destroyed });
  const INTACT = { perdues: 0, sait: [], page: [SORT_A.id, SORT_A_BIS.id], detruit: false };
  it.each<[number, object]>([
    [2, { ...INTACT, perdues: 2, sait: [SORT_A.id] }],
    [10, { ...INTACT, perdues: 5 }],
    [50, INTACT],
    [93, { ...INTACT, page: [SORT_A_BIS.id] }],
    [100, { ...INTACT, detruit: true }],
  ])('au dé %i', (auLivre, attendu) => {
    combat();
    lancer({ auLivre });
    expect(etat()).toEqual(attendu);
    expect(livre(AUTRE), 'l’autre livre reste').toMatchObject({ sortsEcrits: INTACT.page });
    expect(livre(AUTRE).destroyed ?? false).toBe(false);
  });
  it.each([93, 100])('au dé %i, le seul livre perdu n’offre plus le Sort aussitôt', (auLivre) => {
    combat();
    poserLInventaire(acteur(), acteur().items!.filter((i) => i.uid === LIVRE));
    expect(lisible()).toBe(true);
    lancer({ auLivre });
    expect(lisible()).toBe(false);
  });
});

describe('l’Oubli (VDM 10 l.262)', () => {
  it('lu au grimoire, la page du livre brûle ; le livre reste', () => {
    combat();
    lancer({ normale: 60 });
    expect([livre().sortsEcrits, !!livre().destroyed, livre(AUTRE).sortsEcrits]).toEqual([[SORT_A_BIS.id], false, [SORT_A.id, SORT_A_BIS.id]]);
  });
  it('su, il est oublié et les livres restent entiers', () => {
    combat({ spells: [SORT_A.id, SORT_A_BIS.id] });
    lancer({ normale: 60 });
    expect([acteur().spells, livre().sortsEcrits]).toEqual([[SORT_A_BIS.id], [SORT_A.id, SORT_A_BIS.id]]);
  });
});
