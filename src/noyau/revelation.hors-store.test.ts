/**
 * Ce qu'un sort révèle (`reveler`), et les objets qu'il altère (`prixFeint`, `horsDuMonde`) ou vise au sol. #6255 ; VDM 33 l.110 ;
 * VDM 27 l.272 ; LDB 50 l.23 ; LDB 43 l.22, l.291 ; ISS 13 l.37-39 ; VDM 51 l.238-246
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { libererLesPnjsHeberges } from './cascade';
import { draineCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock, objetsQueViseLeSort } from './combat/incantation';
import { netDuTest } from './contre-sort.testkit';
import { gesteDIncantation } from './combat/gestes/magie';
import { type Scene, type SceneEntity } from './monde/scene';
import { poserLObjet, ramasserHorsCombat } from './objetsAuSol';
import { presencesRevelees } from './revelation';
import { purgeClockEffects } from './entretien/horloge';
import { entiteConnue } from './visionDuGroupe';
import { sortDeTest, poserLesSorts } from './sortDeTest.testkit';
import type { SpellData } from '../data';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { mecaniqueDe, passifsDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { PROJECTION_SANS_BORNE } from '../hote/formesDeLaProjection';
import { projeter } from '../hote/projection';
import { seLitAuSiege, texteAuJournal } from '../hote/journal';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { rendreLaCarte } from '../../hotes/texte/vue';
import { PASSE } from './laissezPasser.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const surLaCible = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } }) as SpellData['effects'];
const sortQui = (nom: string, op: object, champs: object = {}) =>
  sortDeTest(nom, { range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, effects: surLaCible(op), ...champs } as Partial<SpellData>);
const SUR_UN_OBJET = { cibleObjet: { dans: 'possessions', sol: true } };
const DORER = sortQui('dorer', { op: 'prixFeint', facteur: 5, durationHours: 1 }, SUR_UN_OBJET);
const TERNIR = sortQui('ternir', { op: 'prixFeint', facteur: 0 }, SUR_UN_OBJET);
const RANGER = sortQui('ranger', { op: 'horsDuMonde', durationHours: 2 }, SUR_UN_OBJET);
const SONDER = sortQui('sonder', { op: 'reveler', quoi: 'objet' }, SUR_UN_OBJET);
const TOUT_DIRE = sortQui('tout-dire', { op: 'reveler', quoi: 'personne', champs: ['corruption', 'motivation', 'destinee', 'intention'] });
const PISTER = sortQui('pister', { op: 'reveler', quoi: 'indice' });
const VEILLER = sortQui('veiller', { op: 'reveler', quoi: 'presences', radiusM: 6 }, { duration: { kind: 'rounds', n: 2 } });
const VEILLER_LES_BETES = sortQui('veiller-les-betes', { op: 'reveler', quoi: 'presences', radiusM: 6, parmi: { kind: 'has', who: 'target', what: 'trait', ref: { id: 'bestial' } } });
const GOUTER = sortQui('gouter', { op: 'reveler', quoi: 'mort', champs: ['cause', 'date'] });
const EXHUMER = sortQui('exhumer', { op: 'reveler', quoi: 'mort', champs: ['date', 'espece'], radiusM: 6, count: 1 });
const GIROUETTE = sortQui('girouette-de-test', { op: 'reveler', quoi: 'meteo', count: 2 });
poserLesSorts(GOUTER, EXHUMER, GIROUETTE, DORER, TERNIR, RANGER, SONDER, TOUT_DIRE, PISTER, VEILLER, VEILLER_LES_BETES);

const jet = (over: Partial<CastResult> = {}): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0, ...over });
const objet = (id: string, over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...over });
const pion = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...over });
  if (c.items?.length) recomputeLoadout(c, catalogueDuJeu5e());
  return c;
};
const habitant = (id: string, x: number, over: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id, kind: 'personnage', creature: { id: 'humain' }, label: id, pos: { x, y: 5 }, ...over }) as SceneEntity;

function ouvrir(tous: Combatant[], enCombat = false, scene: Partial<Scene> = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), ...{ jeu: JEU_DE_TEST_5E }, desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], pendingCascade: null, partyPos: { x: 0, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: !enCombat ? null : {
      combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never,
  });
  return banc;
}
const lu = (banc: Banc, id: string): Combatant => {
  const s = banc.getState();
  return (s.battle?.combatants ?? s.party).find((c) => c.id === id)!;
};
const item = (banc: Banc, id: string, uid: string): ItemInstance | undefined => lu(banc, id).items?.find((i) => i.uid === uid);
const sort = (banc: Banc, s: { id: string }): SpellData => banc.getState().catalogue['spells.json']!.find((x) => x.id === s.id) as SpellData;
const lancer = (banc: Banc, cible: Combatant, s: { id: string }, objetVise?: string): void => {
  applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [cible], sort(banc, s), jet(), false, undefined, objetVise === undefined ? {} : { objetsVises: { [cible.id]: objetVise } });
  draineCascade(banc.getState);
};
/** Tout ce que le siège local de `s` lit du journal et du combat. */
const dites = (banc: Banc, siege = 0): string[] => {
  const s = { ...banc.getState(), net: { ...banc.getState().net, mySeat: siege } };
  return [...s.journal, ...(s.battle?.log ?? []).map((e) => e.entree)].flatMap((e) => texteAuJournal(e, s) ?? []);
};
const auSol = (banc: Banc): ItemInstance[] => Object.values(banc.getState().objetsAuSol).flat();

describe('`prixFeint` et `horsDuMonde`, sur l’objet que vise le sort', () => {
  it.each([true, false])('l’objet paraît valoir cinq fois son prix pour l’heure du sort, ou rien à jamais (combat %s)', (enCombat) => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, { items: [objet('dague'), objet('hallebarde')] })], enCombat);
    lancer(banc, lu(banc, 'a'), DORER, 'dague');
    lancer(banc, lu(banc, 'a'), TERNIR, 'hallebarde');
    expect(lu(banc, 'a').items!.map((i) => [i.uid, i.prixFeint])).toEqual([['dague', { facteur: 5, jusquA: 780 }], ['hallebarde', { facteur: 0 }]]);
  });
  it.each([true, false])('l’objet rangé quitte la main avec son contenu, puis se perd à l’échéance (combat %s)', (enCombat) => {
    const a = pion('a', 'groupe', 1, { items: [objet('epee'), objet('sac-a-dos', { equipped: true }), objet('dague', { inside: 'sac-a-dos' })] });
    a.loadouts = [{ id: 'l', main: 'epee' }] as never;
    a.activeLoadoutId = 'l';
    recomputeLoadout(a, catalogueDuJeu5e());
    const banc = ouvrir([pion('mage', 'groupe', 0), a], enCombat);
    lancer(banc, lu(banc, 'a'), RANGER, 'sac-a-dos');
    lancer(banc, lu(banc, 'a'), RANGER, 'epee');
    expect(lu(banc, 'a').items!.map((i) => [i.uid, i.equipped, i.horsDuMonde])).toEqual(
      ['epee', 'sac-a-dos', 'dague'].map((uid) => [uid, false, { sort: RANGER.id, jusquA: 840 }]));
    expect([lu(banc, 'a').weapons.some((w) => w.uid === 'epee'), lu(banc, 'a').loadouts![0].main]).toEqual([false, undefined]);
    if (enCombat) return;
    banc.setState({ gameTime: 840 });
    purgeClockEffects(banc.getState, banc.setState);
    expect(lu(banc, 'a').items).toEqual([]);
  });
});

describe('un objet au sol, à portée du lanceur qui se prend pour cible', () => {
  const pose = (enCombat: boolean): Banc => {
    const banc = ouvrir([pion('mage', 'groupe', 0, { items: [objet('dague')] }), pion('a', 'groupe', 1)], enCombat);
    poserLObjet(banc.getState, banc.setState, 'dague');
    expect(auSol(banc).map((i) => i.uid)).toEqual(['dague']);
    return banc;
  };
  it.each([true, false])('il s’offre, à défaut de toute possession, et le sort le change où il est (combat %s)', (enCombat) => {
    const banc = pose(enCombat);
    expect(objetsQueViseLeSort(banc.getState(), lu(banc, 'mage'), lu(banc, 'mage'), sort(banc, DORER), undefined).map((o) => [o.uid, o.lieu])).toEqual([['dague', 'auSol']]);
    expect(castTargetBlock(banc.getState, lu(banc, 'mage'), sort(banc, DORER), lu(banc, 'mage'))).toBeNull();
    expect(castTargetBlock(banc.getState, lu(banc, 'mage'), sort(banc, DORER), lu(banc, 'a'))).toMatchObject({ refus: { motif: 'sansObjetVise' } });
    lancer(banc, lu(banc, 'mage'), DORER, 'dague');
    expect(auSol(banc).map((i) => i.prixFeint)).toEqual([{ facteur: 5, jusquA: 780 }]);
    expect(lu(banc, 'mage').items).toEqual([]);
  });
  it('hors de portée, ou sans `sol` au filtre du sort, il ne s’offre pas', () => {
    const banc = pose(true);
    const offerts = (s: SpellData) => objetsQueViseLeSort(banc.getState(), lu(banc, 'mage'), lu(banc, 'mage'), s, undefined);
    expect(offerts({ ...sort(banc, DORER), cibleObjet: { dans: 'possessions' } })).toEqual([]);
    lu(banc, 'mage').pos = { x: 9, y: 5 };
    expect(offerts(sort(banc, DORER))).toEqual([]);
  });
  it('rangé hors du monde, il quitte le sol pour les possessions du lanceur', () => {
    const banc = pose(false);
    lancer(banc, lu(banc, 'mage'), RANGER, 'dague');
    expect([auSol(banc), item(banc, 'mage', 'dague')?.horsDuMonde, banc.getState().scene!.entities]).toEqual([[], { sort: RANGER.id, jusquA: 840 }, []]);
  });
  it('ramassé, il garde ce que le sort lui a fait', () => {
    const banc = pose(false);
    lancer(banc, lu(banc, 'mage'), DORER, 'dague');
    const [decor] = Object.keys(banc.getState().objetsAuSol);
    ramasserHorsCombat(banc.getState, banc.setState, decor, 'dague');
    expect(item(banc, 'mage', 'dague')?.prixFeint).toEqual({ facteur: 5, jusquA: 780 });
  });
});

describe('`reveler` un objet', () => {
  it.each([true, false])('l’objet inconnu s’identifie, sa malédiction intacte ; connu, le journal dit qu’il ne cache rien (combat %s)', (enCombat) => {
    const maudit = objet('dague', { identified: false, suspectedQualities: ['x'], qualities: [{ id: 'laid' }] as never });
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, { items: [maudit] })], enCombat);
    lancer(banc, lu(banc, 'a'), SONDER, 'dague');
    const { identified: _, suspectedQualities: __, ...reste } = maudit;
    expect(item(banc, 'a', 'dague')).toEqual(reste);
    expect(dites(banc)).not.toContain(t('journal.revelation.objetSansSecret'));
    lancer(banc, lu(banc, 'a'), SONDER, 'dague');
    expect(dites(banc)).toContain(t('journal.revelation.objetSansSecret'));
  });
});

describe('`reveler` une personne', () => {
  const DITES: readonly string[] = [
    t('journal.revelation.corruption', { nom: fixtureText('b'), points: 3, s: 's' }), t('journal.revelation.motivation.aucune', { nom: fixtureText('b') }),
    t('journal.revelation.destinee', { nom: fixtureText('b'), prediction: fixtureText('Le feu.') }), t('journal.revelation.intention.hostile', { nom: fixtureText('b') }),
  ];
  const cache = () => pion('b', 'ennemis', 1, { corruption: 3, destinee: { nature: 'convenue', texte: 'Le feu.' } });
  it('dit ce que l’état porte au seul siège du lanceur, et ne change pas la cible', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 0), cache()], true);
    banc.setState({ net: { ...netDuTest('hote', 0, 'mage'), gmSeat: undefined } });
    const avant = structuredClone(lu(banc, 'b'));
    lancer(banc, lu(banc, 'b'), TOUT_DIRE);
    expect(dites(banc, 1).filter((l) => DITES.includes(l))).toEqual(DITES);
    expect(dites(banc, 0).filter((l) => DITES.includes(l))).toEqual([]);
    expect(lu(banc, 'b')).toEqual(avant);
  });
  it('en jeu local, tout se lit ; un lanceur ennemi ne dit rien au joueur', () => {
    const banc = ouvrir([pion('mage', 'ennemis', 0), pion('a', 'groupe', 1, { corruption: 2 })], true);
    lancer(banc, lu(banc, 'a'), TOUT_DIRE);
    const s = banc.getState();
    const revelations = [...s.journal, ...s.battle!.log.map((e) => e.entree)].filter((e) => e.sorte === 'revelation');
    expect(revelations).toHaveLength(4);
    expect(revelations.some((e) => seLitAuSiege(e, s))).toBe(false);
  });
  const DIALOGUE = { id: 'd', start: 'n', nodes: { n: { id: 'n', texte: 'Halte.', choix: [{ label: 'Non.', flow: { kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'e' } } } }] } } };
  it.each([[true, 'journal.revelation.intention.attaque'], [false, 'journal.revelation.intention.rien']] as const)('hors combat, un PNJ de la scène dont le dialogue mène au combat (%s) le trahit', (mene, cle) => {
    const banc = ouvrir([pion('mage', 'groupe', 0, { spells: [TOUT_DIRE.id] })], false, { dialogues: [DIALOGUE] as never, entities: [habitant('garde', 1, mene ? { dialogueId: { id: 'd' } } : {})] });
    expect(gesteDIncantation(banc.getState(), 'mage', TOUT_DIRE.id, 'garde')?.refus).toBeNull();
    banc.getState().incanterLeSort('mage' as never, TOUT_DIRE.id as never, 'garde' as never);
    const pc = incantationEnCours(banc.getState())!;
    expect([pc.targetId, banc.getState().pnjsHeberges.map((h) => h.fiche.id)]).toEqual(['garde', ['garde']]);
    libererLesPnjsHeberges(banc.getState, banc.setState);
    expect(banc.getState().pnjsHeberges, 'la cible du lancement en attente reste en jeu').toHaveLength(1);
    reglerLIncantation(banc.setState, { result: jet() });
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState);
    expect(dites(banc)).toContain(t(cle, { nom: fixtureText('garde') }));
    expect([banc.getState().battle, banc.getState().pnjsHeberges]).toEqual([null, []]);
  });
  it('un autre sort ne vise pas le PNJ de la scène', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, { spells: [PISTER.id] })], false, { entities: [habitant('garde', 1)] });
    expect(gesteDIncantation(banc.getState(), 'mage', PISTER.id, 'garde')?.refus).toMatchObject({ motif: 'cibleAbsente' });
  });
});

describe('`reveler` les présences', () => {
  const embusque = () => ({ entities: [habitant('embusque', 4, { combat: { hiddenUntilCombat: true } }), habitant('loin', 20), habitant('tapi', 5)] });
  it.each([true, false])('l’embusqué se dit et se montre au plateau sans que l’embuscade se déclenche, le temps du sort (combat %s)', (enCombat) => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1), pion('e', 'ennemis', 38)], enCombat, embusque());
    const scene = structuredClone(banc.getState().scene);
    lancer(banc, lu(banc, 'mage'), VEILLER);
    const vues = () => presencesRevelees(banc.getState()).map((p) => p.id).sort();
    expect(vues()).toEqual(['a', 'embusque', 'tapi']);
    const s = banc.getState();
    expect([s.scene, s.battle?.combatants.length ?? 0, entiteConnue(s, s.scene!.entities[0])]).toEqual([scene, enCombat ? 3 : 0, false]);
    const p = projeter(s, 0, 0, PROJECTION_SANS_BORNE);
    expect(p.presences.map((x) => x.id).sort()).toEqual(['a', 'embusque', 'tapi']);
    expect(rendreLaCarte(s, p).filter((l) => l.startsWith('présence révélée'))).toHaveLength(3);
    lu(banc, 'mage').activeEffects = [];
    expect(vues()).toEqual([]);
  });
  it('la marque suit le lanceur, et ne se montre qu’à son siège', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1), pion('e', 'ennemis', 38)], true, embusque());
    banc.setState({ net: { ...netDuTest('hote', 0, 'mage'), gmSeat: undefined } });
    lancer(banc, lu(banc, 'mage'), VEILLER);
    const auSiege = (mySeat: number) => presencesRevelees({ ...banc.getState(), net: { ...banc.getState().net, mySeat } }).map((p) => p.id).sort();
    expect([auSiege(0), auSiege(1)]).toEqual([[], ['a', 'embusque', 'tapi']]);
    lu(banc, 'mage').pos = { x: 16, y: 5 };
    expect(auSiege(1)).toEqual(['loin']);
  });
  it('`parmi` ne retient que les siens ; aucun : le journal le dit', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('bete', 'ennemis', 3, { traits: [{ id: 'bestial' }] as never }), pion('b', 'ennemis', 4)], true);
    lancer(banc, lu(banc, 'mage'), VEILLER_LES_BETES);
    const s = banc.getState();
    const noms = () => [...s.journal, ...s.battle!.log.map((e) => e.entree)].flatMap((e) => (e.sorte === 'revelation' && e.revele.quoi === 'presences' ? [e.revele.noms.length] : []));
    expect(noms()).toEqual([1]);
    expect(presencesRevelees(s), 'sort instantané : rien ne dure').toEqual([]);
    lu(banc, 'bete').dead = true;
    lancer(banc, lu(banc, 'mage'), VEILLER_LES_BETES);
    expect(dites(banc)).toContain(t('journal.revelation.presences.aucune', { n: 6 }));
  });
});

describe('`reveler` un indice', () => {
  const INDICES = ['un', 'deux'].map((id) => ({ id, titre: `Indice ${id}`, stades: [{ id: 's', prose: 'Texte.' }] }));
  const parle = (indiceId: string) => ({ id: `t-${indiceId}`, flow: { kind: 'effet', effet: { type: 'revealClue', indiceId } } });
  it('le premier inconnu de la scène, puis le suivant, puis plus rien', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0)], false, { triggers: [parle('un'), parle('deux')] as never });
    banc.setState({ campaignNarratif: { ...banc.getState().campaignNarratif, indices: INDICES } as never, clues: {} });
    lancer(banc, lu(banc, 'mage'), PISTER);
    expect(Object.keys(banc.getState().clues)).toEqual(['un']);
    lancer(banc, lu(banc, 'mage'), PISTER);
    expect(Object.keys(banc.getState().clues)).toEqual(['un', 'deux']);
    const clues = banc.getState().clues;
    lancer(banc, lu(banc, 'mage'), PISTER);
    expect(banc.getState().clues).toBe(clues);
    expect(dites(banc)).toContain(t('journal.revelation.aucunIndice'));
  });
});

describe('`mort` et `meteo` : ADE II 13 l.73 ; VDM 57 l.228 ; ISS 12 l.33-35', () => {
  const MOIS = 40 * 24 * 60;
  const defunt = (id: string, x: number, a: number, over: Partial<Combatant> = {}) =>
    pion(id, 'ennemis', x, { dead: true, deces: { genre: 'coup', assaillantId: 'tueur', a }, species: 'nain', ...over });
  it('la cause et la date du mort touché ; un vivant n’en a pas', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), defunt('feu', 1, 600), pion('tueur', 'ennemis', 3)], true);
    banc.setState({ net: { ...netDuTest('hote', 1, 'mage'), gmSeat: undefined } });
    lancer(banc, lu(banc, 'feu'), GOUTER);
    lancer(banc, lu(banc, 'tueur'), GOUTER);
    const cause = t('instructionDestinee.coupAuteur', { auteur: 'tueur' });
    expect([dites(banc, 1).filter((l) => l.includes(cause)).length, dites(banc, 1).includes(t('journal.revelation.mort.vivant', { nom: 'tueur' }))]).toEqual([1, true]);
    expect(dites(banc, 0).some((l) => l.includes(cause))).toBe(false);
  });
  it('les morts du rayon, tombés dans le mois, à leur espèce et leur date, sans leur nom', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), defunt('proche', 3, 10 * MOIS), defunt('ancien', 4, 7 * MOIS), defunt('loin', 20, 10 * MOIS)], true);
    banc.setState({ gameTime: 10 * MOIS + 60 });
    lancer(banc, lu(banc, 'mage'), EXHUMER);
    const dit = dites(banc).find((l) => l.toLowerCase().includes('nain')) ?? '';
    expect([dit.includes('(1)'), dit.toLowerCase().includes('nain'), dit.includes('proche')]).toEqual([true, true, false]);
  });
  it('sans trajet par Étapes, aucun temps à prévoir', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0)]);
    lancer(banc, lu(banc, 'mage'), GIROUETTE);
    expect(dites(banc)).toContain(t('journal.revelation.aucuneMeteo'));
  });
  it('le schéma tient chaque champ à ce qu’il révèle ; un passif ne révèle que les présences', () => {
    const lu5 = (op: object) => jugerSousCatalogue(catalogueDuJeu5e(), () => effetsDeSortSchema.safeParse(surLaCible(op)).success);
    const passifsLus = (op: object) => jugerSousCatalogue(catalogueDuJeu5e(), () => passifsDe(mecaniqueDe({ opsDuWalkerDeCombat: 'admis' }).gameOp).safeParse([op]).success);
    const mort = { op: 'reveler', quoi: 'mort', champs: ['cause'] }, presences = { op: 'reveler', quoi: 'presences', radiusM: 6 };
    expect([lu5(mort), lu5({ ...mort, champs: ['corruption'] }), lu5({ ...mort, count: 1 }), lu5({ op: 'reveler', quoi: 'meteo' }), lu5({ op: 'reveler', quoi: 'personne', champs: ['date'] })]).toEqual([true, false, false, false, false]);
    const passifs = [presences, { op: 'reveler', quoi: 'indice' }, mort].map((op) => passifsLus(op));
    expect(passifs).toEqual([true, false, false]);
  });
});
