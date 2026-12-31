/**
 * Se battre depuis une plate-forme : ce qu'elle donne à ses gens, ce qu'elle leur coûte, ce qui la fait perdre. Joué par les
 * gestes du noyau sur deux véhicules de fixture, dont un sous une station d'un autre nom. SWC 05 l.95, l.153-165 ; #7491
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { bibliothequeDe, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as schemaDesStations } from '../data/schemas/defs/voyage/stations';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { fearSourceFor } from '../engine/psychology';
import type { SizeCategory } from '../engine/size';
import type { Combatant, LigneDeModificateur, Weapon } from '../engine/types';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { codexLookupById } from './codex/registry';
import { attackEnv, defenseEnv } from './combat/environnement';
import { previewAttack } from './combat/apercu';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { MELEE } from './combatDeTest.testkit';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { apaiser, bete, corpsDuBanc, lancerLEngin, tourDe, type Mise } from './enginQuiEperonne.testkit';
import { mountUp } from './mount';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const SOURCE = { book: 'livre-de-base', page: 1 };
const ESTRADE: string = 'estrade-de-test', ACROBATE: string = 'acrobate-de-test';
const REGLE = { id: 'plate-forme-de-combat' as const };
poserLeDataset('stations', (l) => [...l, { ...l.find((s) => s.id === 'toit')!, id: ESTRADE as 'toit', label: 'Estrade', rule: REGLE, perdueSous: ['sonne'] }]);
poserLeDataset('talents', (l) => [...l, { id: ACROBATE, type: 'talents', label: 'Acrobate', source: SOURCE, max: 1, test: null, specs: [], combat: { reglesIgnorees: ['esquive-montee'] } }]);
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, ...charrette } = l.find((v) => v.id === 'charrette')!;
  const avec = (id: string, station: string) => ({ ...charrette, id, label: id, chargement: 100, hull: { ...charrette.hull!, size: 'grande' as const },
    stations: [{ station: { id: 'conduite' as const }, count: 1 }, { station: { id: 'attelage' as const } }, { station: { id: station as 'toit' } }] });
  return [...l, avec('char-de-test', 'plate-forme'), avec('chariot-a-estrade', ESTRADE), avec('caisse-de-test', 'passager')];
});
afterEach(() => { vi.restoreAllMocks(); });

const ARC: Weapon = { label: 'Arc', uid: 'arc', type: 'distance', range: 60, damage: { flat: 3, plusBF: false }, qualities: [] };
/** Le char, `h0` aux rênes, `h1` sur sa plate-forme, une bête attelée ; `adversaire`, à pied, à son contact ; chacun `arme`. */
function surLeChar({ arme = MELEE, taille = 'moyenne', ...mise }: Mise & { arme?: Weapon; taille?: SizeCategory } = {}): Banc {
  const banc = lancerLEngin({ type: 'char-de-test', heros: ['conduite', 'plate-forme'], gens: [bete('b1')], allies: ['b1'], ...mise });
  draineCascade(banc.getState);
  apaiser(banc);
  Object.assign(corpsDuBanc(banc, 'adversaire'), { pos: { x: 4, y: 10 }, size: taille });
  for (const c of banc.getState().battle!.combatants) if (['h0', 'h1', 'adversaire'].includes(c.id)) c.weapons = [{ ...arme, hand: 'main' }];
  return banc;
}
const dit = (l: LigneDeModificateur): string => `${l.ref?.id} ${'sens' in l ? l.sens : 'dr' in l ? `DR ${l.dr}` : l.value}`;
/** Les lignes que porter ou être porté donne à l'attaque de `de` sur `a`. */
const lignes = (banc: Banc, de: string, a: string): string[] => attackEnv(banc.getState, corpsDuBanc(banc, de), corpsDuBanc(banc, a), corpsDuBanc(banc, de).weapons[0]).env
  .filter((l) => l.ref?.id === 'plate-forme-de-combat' || l.ref?.id === 'combat-monte').map(dit);
const esquive = (banc: Banc, id: string): string[] => defenseEnv(banc.getState(), corpsDuBanc(banc, id), corpsDuBanc(banc, 'adversaire'), undefined).esquive.map(dit);
/** L'attaque de `de` sur `a` par les clics du joueur, tous les d100 à `d100`. */
function attaquer(banc: Banc, de: string, a: string, d100: number): AttackResult | null | undefined {
  let res: AttackResult | null | undefined;
  tourDe(banc, de);
  lesDesA(5, d100, () => {
    for (let i = 0; i < 2; i++) cliquerSurLeCombattant(banc.getState, a);
    lancerLAttaque(banc.getState());
    res = attaqueEnCours(banc.getState())?.result;
  });
  return res;
}
const etatsDe = (c: Combatant): string[] => c.conditions.map((e) => e.id);
/** `h0` manque une manœuvre complexe à −6 DR ou pire, tous les d100 à 95 : le char se renverse. SWC 05 l.95 */
function renverser(banc: Banc): void {
  corpsDuBanc(banc, 'char').conduite = { allure: 4 };
  corpsDuBanc(banc, 'h0').skills = [];
  tourDe(banc, 'h0');
  lesDesA(5, 95, () => { banc.getState().manoeuvrerSurSoi('manoeuvre-complexe'); draineCascade(banc.getState); });
}
const DR = 'plate-forme-de-combat DR 2', MOINS_DIX = 'combat-monte -10', MOINS_VINGT = 'esquive-montee -20';
const COEURS: [string, () => Catalogue | undefined][] = [['4e', () => undefined], ['5e', catalogueDuJeu5e]];

describe('+2 DR contre plus petit que la plate-forme (SWC 05 l.157)', () => {
  it.each(COEURS)('au cœur %s : aux gens, conducteur compris, en mêlée ; ni au tir, ni à la bête, ni contre aussi grand', (_coeur, catalogue) => {
    const de = (id: string, plus: Parameters<typeof surLeChar>[0] = {}) => lignes(surLeChar({ catalogue: catalogue(), ...plus }), id, 'adversaire');
    expect([de('h1', { taille: 'petite' }), de('h1'), de('h0')]).toEqual([[DR], [DR], [DR]]);
    expect([de('h1', { taille: 'grande' }), de('h1', { arme: ARC }), de('b1')]).toEqual([[], [], []]);
  });
  it('le jet le compte, et la fenêtre d’attaque le nomme ; un véhicule sans plate-forme n’en donne pas', () => {
    const jouer = (type: string, station: 'plate-forme' | 'passager') => {
      const banc = surLeChar({ type, heros: ['conduite', station] });
      poserLesBlessures(corpsDuBanc(banc, 'adversaire'), blessuresDeBase(90));
      const dr = attaquer(banc, 'h1', 'adversaire', 12)!.netSL;
      return { dr, dite: JSON.stringify(zonesDeLEtat(banc.getState())).includes('Plate-forme de combat') };
    };
    const [avec, sans] = [jouer('char-de-test', 'plate-forme'), jouer('caisse-de-test', 'passager')];
    expect([avec.dr - sans.dr, avec.dite, sans.dite]).toEqual([2, true, false]);
  });
});

describe('−10 à viser l’un des gens, plus petit que la bête qui tire (SWC 05 l.157)', () => {
  const vise = (plus: Parameters<typeof surLeChar>[0], a = 'h1', avant = (_banc: Banc): void => undefined) => { const banc = surLeChar(plus); avant(banc); return lignes(banc, 'adversaire', a); };
  it('en mêlée, contre chacun des gens ; ni aussi grand qu’elle, ni au tir, ni contre la bête', () => {
    expect([vise({}), vise({}, 'h0')]).toEqual([[MOINS_DIX], [MOINS_DIX]]);
    expect([vise({ taille: 'grande' }), vise({ arme: ARC }), vise({}, 'b1')]).toEqual([[], [], []]);
  });
  it('la bête morte ne le vaut plus ; de deux, celle qui vit le vaut, ou la seule plus grande que l’attaquant', () => {
    const tuer = (banc: Banc): void => { corpsDuBanc(banc, 'b1').dead = true; }, rapetisser = (banc: Banc): void => { corpsDuBanc(banc, 'b1').size = 'moyenne'; };
    const deux = { gens: [bete('b1'), bete('b2')], allies: ['b1', 'b2'] };
    expect([vise({}, 'h1', tuer), vise(deux, 'h1', tuer), vise({}, 'h1', rapetisser), vise(deux, 'h1', rapetisser)]).toEqual([[], [MOINS_DIX], [], [MOINS_DIX]]);
  });
  it('au cœur 5e, le Désavantage du combat monté', () => {
    expect(vise({ catalogue: catalogueDuJeu5e() })).toEqual(['combat-monte desavantage']);
  });
  it('la machine frappe sous cette ligne, et la fenêtre du défenseur dit son Esquive', () => {
    const banc = surLeChar();
    for (const id of ['char', 'b1']) corpsDuBanc(banc, id).characteristics.endurance = 200; // ni la coque ni la bête ne la tentent
    corpsDuBanc(banc, 'h0').dead = true;
    for (const id of ['h1', 'b1']) corpsDuBanc(banc, id).skills.push({ id: 'calme', characteristic: 'force-mentale', advances: 200 }); // rien à intimider
    for (const id of ['h1', 'b1']) corpsDuBanc(banc, id).weapons = [];
    corpsDuBanc(banc, 'h1').characteristics.agilite = 70;
    poserLesBlessures(corpsDuBanc(banc, 'h1'), { ...corpsDuBanc(banc, 'h1').wounds, current: 1 }); // l'IA achève
    lesDesA(5, 30, () => { jouerLeTourDeLIA(banc, 'h1', 'adversaire'); });
    expect(corpsDuBanc(banc, 'adversaire').station, 'du char ouvert, il atteint à pied tout ce qu’il atteindrait à bord').toBeUndefined();
    const defense = defenseEnCours(banc.getState());
    expect([defense?.defenderId, defense?.env?.filter((l) => l.ref?.id === 'combat-monte').map(dit)]).toEqual(['h1', [MOINS_DIX]]);
    expect(JSON.stringify(zonesDeLEtat(banc.getState()))).toContain('Esquive en selle ou à bord d’un char');
  });
});

describe('−20 à l’Esquive des gens (SWC 05 l.157)', () => {
  it('debout, À Terre ou renversé ; levé par qui ignore la règle ; rien sur un véhicule sans plate-forme', () => {
    const banc = surLeChar(), catalogue = banc.getState().catalogue;
    expect([esquive(banc, 'h0'), esquive(banc, 'h1'), esquive(banc, 'b1')]).toEqual([[MOINS_VINGT], [MOINS_VINGT], []]);
    poserLEtat(corpsDuBanc(banc, 'h1'), 'a-terre', 1, catalogue);
    renverser(banc);
    expect(esquive(banc, 'h1')).toEqual([MOINS_VINGT]);
    corpsDuBanc(banc, 'h1').talents = [{ talentId: ACROBATE, times: 1 }];
    expect(esquive(banc, 'h1')).toEqual([]);
    expect(esquive(surLeChar({ type: 'caisse-de-test', heros: ['conduite', 'passager'] }), 'h1')).toEqual([]);
    expect(esquive(surLeChar({ catalogue: catalogueDuJeu5e() }), 'h1')).toEqual(['esquive-montee desavantage']);
  });
});

describe('la plate-forme perdue (SWC 05 l.95, l.165)', () => {
  const siennes = (banc: Banc): string[][] => ['h0', 'h1'].flatMap((id) => [lignes(banc, id, 'adversaire'), lignes(banc, 'adversaire', id)]);
  it('À Terre, pour lui seul', () => {
    const banc = surLeChar();
    poserLEtat(corpsDuBanc(banc, 'h1'), 'a-terre', 1, banc.getState().catalogue);
    expect(siennes(banc)).toEqual([[DR], [MOINS_DIX], [], []]);
  });
  it('renversée, pour tous, debout ou non ; de même relue d’une sauvegarde', () => {
    const banc = surLeChar();
    renverser(banc);
    apaiserLesGens(banc);
    expect(etatsDe(corpsDuBanc(banc, 'char'))).toContain('vehicule-renverse');
    expect(siennes(banc)).toEqual([[], [], [], []]);
    const relu = ouvrirLeBanc({ catalogue: banc.getState().catalogue });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect([etatsDe(corpsDuBanc(relu, 'char')), siennes(relu)]).toEqual([etatsDe(corpsDuBanc(banc, 'char')), [[], [], [], []]]);
  });
  it.each(['chargement', 'roues'] as const)('le Critique « %s » subi à l’arrêt la laisse intacte à qui est debout', (lieu) => {
    const banc = surLeChar();
    lesDesA(1, 1, () => { ouvrirLesCritiques(banc.getState, banc.setState, { coqueId: 'char', file: [{ id: lieu }] }); draineCascade(banc.getState); });
    apaiserLesGens(banc);
    expect([etatsDe(corpsDuBanc(banc, 'char')).includes('vehicule-renverse'), siennes(banc)]).toEqual([false, [[DR], [MOINS_DIX], [DR], [MOINS_DIX]]]);
  });
  it('un véhicule sans plate-forme se renverse aussi', () => {
    const banc = surLeChar({ type: 'caisse-de-test', heros: ['conduite', 'passager'] });
    renverser(banc);
    expect(etatsDe(corpsDuBanc(banc, 'char'))).toEqual(['vehicule-hors-d-usage', 'vehicule-renverse']);
  });
  /** Les États des gens retirés, ceux de la coque gardés. */
  function apaiserLesGens(banc: Banc): void {
    for (const id of ['h0', 'h1', 'b1']) Object.assign(corpsDuBanc(banc, id), { conditions: [] });
  }
});

describe('la monture passe avant la plate-forme', () => {
  it.each(COEURS)('au cœur %s, le cavalier d’une bête attelée, station tenue, n’a que les lignes de sa selle', (coeur, catalogue) => {
    const banc = surLeChar({ catalogue: catalogue() });
    mountUp(corpsDuBanc(banc, 'h1'), corpsDuBanc(banc, 'b1'), []); // sa station gardée, comme à l'ouverture du combat
    const [plus, moins, de] = coeur === '4e' ? [['combat-monte 20'], [MOINS_DIX], [MOINS_VINGT]] : [[], ['combat-monte desavantage'], ['esquive-montee desavantage']];
    expect([lignes(banc, 'h1', 'adversaire'), lignes(banc, 'adversaire', 'h1'), esquive(banc, 'h1')]).toEqual([plus, moins, de]);
  });
});

describe('une plate-forme d’un autre nom, sans code', () => {
  const sur = (): Banc => surLeChar({ type: 'chariot-a-estrade', heros: ['conduite', ESTRADE as 'toit'] });
  it('donne la même règle, et se perd sous l’État que sa station nomme, non sous un autre', () => {
    const banc = sur(), poser = (etat: string): void => { poserLEtat(corpsDuBanc(banc, 'h1'), etat, 1, banc.getState().catalogue, { auteur: null }); };
    expect([lignes(banc, 'h1', 'adversaire'), lignes(banc, 'adversaire', 'h1'), esquive(banc, 'h1')]).toEqual([[DR], [MOINS_DIX], [MOINS_VINGT]]);
    poser('a-terre');
    expect(lignes(banc, 'h1', 'adversaire')).toEqual([DR]);
    poser('sonne');
    expect(lignes(banc, 'h1', 'adversaire')).toEqual([]);
  });
  it('le Codex dit la règle et ce qui la fait perdre, et les stations et le Chargement du véhicule', () => {
    const { catalogue } = sur().getState();
    const rangees = (categorie: string, id: string) => codexLookupById(categorie, id, bibliothequeDe(catalogue), catalogue)?.sections?.map((s) => [s.title, s.rows?.map((r) => 'label' in r && r.label)]);
    expect(rangees('stations', ESTRADE)).toEqual(expect.arrayContaining([['Règle', ['Plate-forme de combat']], ['Perdue sous', ['Sonné']]]));
    expect(rangees('vehicles', 'chariot-a-estrade')).toEqual(expect.arrayContaining([['Stations à bord', ['Conduite', 'Attelage', 'Estrade']]]));
    expect(JSON.stringify(codexLookupById('vehicles', 'chariot-a-estrade', bibliothequeDe(catalogue), catalogue)?.meta)).toContain('"Chargement"');
  });
  it('le schéma refuse une règle à plusieurs rangées, et une perte sans règle', () => {
    const { desc: _desc, ...nue } = entreeDe('stations', 'toit', surLeChar().getState().catalogue)!;
    const lue = (plus: object) => parserSousCatalogue(schemaDesStations, [{ ...nue, ...plus }], surLeChar().getState().catalogue).error?.issues.map((i) => i.path.join('.')) ?? [];
    expect([lue({ rule: REGLE, perdueSous: ['sonne'] }), lue({ rule: { id: 'combat-monte' } }), lue({ perdueSous: ['sonne'] })]).toEqual([[], ['0.rule'], ['0.perdueSous']]);
  });
});

describe('la coque Grande (EDOC 047 l.23)', () => {
  it('+20 au tir, +10 en mêlée, et n’inspire aucune Peur', () => {
    expect([attaqueDuChar(ARC), attaqueDuChar(MELEE)]).toEqual([20, 10]);
    const banc = surLeChar({ camp: 'ennemis', heros: [undefined], gens: [bete('b1')], allies: [] });
    expect(fearSourceFor(corpsDuBanc(banc, 'h0'), { genre: 'combattant', c: corpsDuBanc(banc, 'char') }, undefined, banc.getState().catalogue)).toBeNull();
  });
  /** Le modificateur de Taille de l'attaque de `h0`, à pied, sur la coque ennemie. */
  function attaqueDuChar(arme: Weapon): number {
    const banc = surLeChar({ camp: 'ennemis', heros: [undefined], gens: [bete('b1')], allies: [] });
    Object.assign(corpsDuBanc(banc, 'h0'), { pos: { x: 4, y: 11 }, weapons: [{ ...arme, hand: 'main' }] });
    const { difficultyParts = [], mods } = previewAttack(banc.getState, corpsDuBanc(banc, 'h0'), corpsDuBanc(banc, 'char'));
    return [...difficultyParts, ...mods].filter((m) => m.ref?.id.startsWith('taille')).reduce((n, m) => n + m.value, 0);
  }
});
