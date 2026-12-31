/**
 * Ce que les prêtres elfes demandent aux mécanismes du catalogue : option de Surincantation réservée à un sacrifice,
 * Sort sur l'ouvrage en cours, durée à autant de dés que de DR, Statut sous condition, offre d'un Talent ou d'un phénomène,
 * accès à un phénomène, seconde zone d'un Projectile. HEPG 44 ; HEPG 45 ; #7492
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import type { EntreeVivante } from '../data/schemas/datasets';
import { cransDeLIngredient } from '../engine/activities';
import { withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { buildActorView } from '../engine/actorView';
import { isHelplessTarget } from '../engine/modificateursDAttaque';
import { combatTestPenalty } from '../engine/porteeDUnTest';
import { stacks } from '../engine/pionsDEtat';
import { evalCondition } from '../engine/conditionsDuFlux';
import { applyOps } from '../engine/ops';
import { passiveMods } from '../engine/trauma';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { statutTenu } from '../engine/social';
import type { Combatant } from '../engine/types';
import { gestesDExploration } from './gestesDExploration';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaPosition } from './compagnies';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { runSeaDay } from './voyageEnMer/journee';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { runCombatFlow } from './combat/triggeredTest';
import { runFlow } from './effets/effets';
import { castCommitZone } from './combat/lancement';
import { castTargetBlock } from './combat/incantation';
import { checkFocusInterruption } from './combat/focalisation';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { BattleState } from './etatDeBataille';
import { refusDesOptionsDeSurincantation } from './fenetreDIncantation';
import { expertDeTest, outiller, pratiquer, tirerSansEffet, idDeLActivite } from './interlude.testkit';
import { offresDesHeros } from './interactionsDExploration';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { purgeExpiredSummons } from './summonFlow';
import { fireTriggers } from './declenchement';
import { jeterAuRound, testEtendu } from './testEtendu.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const source = { book: 'guide-des-hauts-elfes', page: 100 };
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const surSoi = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', ops: liste } });
const surLeNavire = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: liste } });
const etat = (id: string) => ({ op: 'condition', id: { id }, value: 1 });
const RIEN = { kind: 'sequence', etapes: [] };
const OFFRANDE = 'offrande-de-vaul', OUVERT = 'sanctuaire-ouvert';

const CLARTE = idDeFixture('jauge', 'clarte-du-banc');
poserLeDataset('jauges', (livre) => [...livre, { id: CLARTE, type: 'jauges', label: 'Clarté', porteur: 'personnage', base: 0, source } as unknown as (typeof livre)[number]]);
const TROUBLE = idDeFixture('jauge', 'trouble-du-banc');
poserLeDataset('jauges', (livre) => [...livre, { id: TROUBLE, type: 'jauges', label: 'Trouble', porteur: 'personnage', base: 0, source, paliers: [{ id: 'trouble', label: 'Trouble', min: 1, max: 1, passive: [{ op: 'testMod', amount: -2, unite: 'dr' }], source }] } as unknown as (typeof livre)[number]]);
const FAVEUR = idDeFixture('jauge', 'faveur-du-banc');
poserLeDataset('jauges', (livre) => [...livre, { id: FAVEUR, type: 'jauges', label: 'Faveur', porteur: 'navire', base: 0, once: true, source,
  facteurs: [{ id: 'veilleur', label: 'Un veilleur à bord', effet: { sign: 1, dice: { n: 1, sides: 10, plus: 5 } }, aBord: { when: { kind: 'career', id: 'soldat' }, min: 1 }, source }] } as unknown as (typeof livre)[number]]);
const CLAIR = { kind: 'compare', subject: { who: 'caster', jauge: { id: CLARTE } }, op: '>=', value: 1 };
const SACRIFICE = { kind: 'any', of: [{ kind: 'has', who: 'caster', what: 'effet', effet: OFFRANDE }, { kind: 'has', who: 'caster', what: 'sequelle', ref: { id: 'cecite' } }] };
const portee = { range: { kind: 'distance', value: 40, unite: 'm' } };
const RESERVE = sortDeTest('reserve', { cn: 2, ...portee, target: { kind: 'count', n: 1 }, effects: ops('target', etat('extenue')),
  surincantation: [{ when: { kind: 'all', of: [CLAIR, SACRIFICE] }, options: [{ id: 'percer', label: 'Percer', dr: 2, effects: ops('target', etat('assourdi')) }] }] } as unknown as Partial<SpellData>);
const COURONNES = sortDeTest('couronnes', { cn: 2, ...portee, target: { kind: 'area', span: 'radius', metres: 4, excludesCaster: true }, missile: true, damage: 6, bypass: 'all',
  effects: ops('target', etat('en-flammes'), etat('en-flammes')), voisins: { metres: 8, damage: 3, effects: ops('target', etat('en-flammes')) } } as unknown as Partial<SpellData>);
const court = { duration: { kind: 'rounds', value: 3 } };
const GRELE = { op: 'shipCritical', localisation: { id: 'greement' }, count: 1 };
const SUR_LE_NAVIRE = sortDeTest('sur-le-navire', { cn: 2, ...portee, ...court, target: { kind: 'navire' }, effects: surLeNavire({ op: 'ap', amount: 2 }, { op: 'incomingAttackMod', mode: 'distance', amount: -3, unite: 'dr' }) } as unknown as Partial<SpellData>);
const EN_MER = sortDeTest('en-mer', { cn: 2, ...portee, duration: { kind: 'clock', value: 30, unite: 'minutes' }, target: { kind: 'navire' }, effects: surLeNavire({ op: 'ap', amount: 2 }) } as unknown as Partial<SpellData>);
const VENT = sortDeTest('vent', { cn: 2, ...portee, ...court, target: { kind: 'area', span: 'radius', metres: 4 }, effects: { kind: 'sequence', etapes: [
  { kind: 'si', condition: { kind: 'navire', who: 'target' }, alors: surLeNavire(GRELE) }, ops('caster', { op: 'zone', shape: 'disc', vortex: { mouvements: { id: 'vdm-mouvements-du-vortex' }, auPoint: true } })] } } as unknown as Partial<SpellData>);
const appel = (nom: string, champs: object) => sortDeTest(nom, { cn: 2, ...portee, duration: { kind: 'rounds', value: 1 }, target: { kind: 'self' }, effects: ops('caster', { op: 'summon', creature: { id: 'naiade' }, count: 1, camp: 'neutre', ...champs }) } as unknown as Partial<SpellData>);
const APPEL = appel('appel', {}), DEMEURE = appel('demeure', { demeure: true });
const SORTS = [RESERVE, COURONNES, SUR_LE_NAVIRE, EN_MER, VENT, APPEL, DEMEURE];
poserLesSorts(...SORTS);

const jauge = (score: number) => ({ [CLARTE]: { score } });
const lanceur = (champs: SurchargeDeCombattant = {}) => combattantDeTest({
  id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 6, y: 6 }, wounds: blessuresDeBase(60), characteristics: { intelligence: 50, sociabilite: 50, 'force-mentale': 40 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }, { id: 'priere', characteristic: 'sociabilite', advances: 35 }],
  spells: SORTS.map((s) => s.id), ...champs,
});
const pion = (id: string, x: number) => combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y: 6 }, wounds: blessuresDeBase(60) });

function combattre(...combatants: Combatant[]) {
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('pretres-elfes'), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.camp === 'groupe'), net: { ...banc.getState().net, gmSeat: 0 } });
  return { banc, acteur: (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)! };
}
function viser(banc: Banc, s: EntreeVivante<SpellData>, cible: string) {
  banc.getState().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(banc.getState, cible, { confirm: true });
  jeterLIncantation(banc.getState());
  banc.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(banc.getState()));
}

describe('Option réservée à un sacrifice (HEPG 45 l.55)', () => {
  const cle = `spells:${RESERVE.id}:percer`;
  const poserSurSoi = (op: object) => (banc: Banc, c: Combatant) => runCombatFlow({ get: banc.getState, set: banc.setState, target: c, caster: c, label: 'Fixture' }, ops('target', op) as never);
  const offrir = poserSurSoi({ op: 'effetDurable', effet: OFFRANDE, durationHours: 5 });
  const saveugler = poserSurSoi({ op: 'amputer', sequels: ['oeil-perdu'], unites: 2, localisation: 'tete', cicatrisee: true });

  it.each([
    ['trouble et sans sacrifice', 0, undefined, false], ['clair sans sacrifice', 1, undefined, false], ['trouble, son offrande faite', 0, offrir, false],
    ['clair, son offrande faite', 1, offrir, true], ['clair et aveugle', 1, saveugler, true],
  ] as const)('%s', (_nom, score, sacrifier, ouverte) => {
    const { banc, acteur } = combattre(lanceur({ jauges: jauge(score) }), pion('cible', 9));
    sacrifier?.(banc, acteur('lanceur'));
    viser(banc, RESERVE, 'cible');
    expect(refusDesOptionsDeSurincantation(banc.getState(), [cle]) === null).toBe(ouverte);
    banc.getState().jetRegler('cascade', 'optionsDeSurincantation', [cle], idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState, 40);
    expect([stacks(acteur('cible'), 'extenue'), stacks(acteur('cible'), 'assourdi')]).toEqual([1, ouverte ? 1 : 0]);
  });
});

it('le Projectile frappe sa zone, puis moins fort celle de `voisins.metres`, jamais son lanceur (HEPG 45 l.135)', () => {
  const { banc, acteur } = combattre(lanceur(), pion('pres', 7), pion('loin', 9), pion('hors', 14));
  banc.getState().incanterLeSort('lanceur', COURONNES.id);
  cliquerSurLeCombattant(banc.getState, 'pres', { confirm: true });
  jeterLIncantation(banc.getState());
  banc.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(banc.getState()));
  castCommitZone(banc.getState, banc.setState, { x: 6, y: 6 });
  banc.getState().jetValider('cascade');
  draineEtapes(banc.getState, 60);
  expect(['pres', 'loin', 'hors', 'lanceur'].map((id) => stacks(acteur(id), 'en-flammes'))).toEqual([2, 1, 0, 0]);
  const pertes = ['pres', 'loin'].map((id) => 60 - acteur(id).wounds.current);
  expect(pertes[0] - pertes[1]).toBe(3);
});

it('un ingrédient de sa fiche allège le Savoir (Magie) d’une séance d’artefact, un autre objet non (HEPG 45 l.169)', () => {
  const cat = composer({ ...BIBLIOTHEQUE, 'trappings.json': (BIBLIOTHEQUE['trappings.json'] as { id: string }[]).map((t) => (t.id === 'dague' ? { ...t, ingredientDArtefact: 2 } : t)) } as never, { regles: {}, coeur: '4e' });
  const crans = (id: string, qty?: number) => cransDeLIngredient({ ...itemFromTrappingById(id, idsDeTest)!, ...(qty === undefined ? {} : { qty }) }, cat);
  expect([crans('dague'), crans('dague', 0), crans('epee')]).toEqual([2, undefined, undefined]);
});

describe('Sort sur l’ouvrage en cours (HEPG 45 l.87-215)', () => {
  beforeEach(() => setDesFixes(true));
  afterEach(() => setDesFixes(false));
  const VALEUR = 129;
  function forger(ouvrage: string): Banc {
    const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 738 }), { gold: 5000, silver: 0, brass: 0 }, idsDeTest);
    const artisan = outiller({ ...h, id: 'A', expertConnu: expertDeTest(), items: (h.items ?? []).filter((i) => i.kind !== 'armor'), skills: [...h.skills.filter((s) => s.id !== 'metier'), { id: 'metier', spec: 'forgeron', characteristic: 'dexterite' as const, advances: VALEUR - h.characteristics.dexterite }] });
    const banc = ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party: [artisan] } });
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    if (ouvrage) pratiquer(banc.getState, 'A', 'craft', { ouvrage });
    return banc;
  }
  const heros = (banc: Banc) => banc.getState().party[0];
  const objet = (banc: Banc) => heros(banc).ouvrages?.[0].objet;
  const lancer = (banc: Banc, op: object) => runCombatFlow({ get: banc.getState, set: banc.setState, target: heros(banc), caster: heros(banc), label: 'Fixture' }, ops('caster', { op: 'ouvrageEnCours', ...op }) as never);

  it('les DR exigés, la qualité et l’Encombrement changent, et l’objet naît avec', () => {
    const banc = forger('marteau-de-guerre');
    const { cible } = heros(banc).ouvrages![0];
    lancer(banc, { sur: 'ordinaire', drDivise: 4, qualities: ['raffine'], enc: -1 });
    expect(heros(banc).ouvrages![0]).toMatchObject({ cible: Math.ceil(cible / 4), objet: { atouts: ['raffine'], enc: -1, sort: 'pris' } });
    pratiquer(banc.getState, 'A', 'craft');
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 11, idDeLActivite(banc.getState()));
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState, 50);
    expect(objet(banc)).toBeUndefined();
    const ne = heros(banc).items!.find((i) => i.trappingId === 'marteau-de-guerre')!;
    expect([ne.enc, ne.qualities?.map((q) => q.id)]).toEqual([itemFromTrappingById('marteau-de-guerre', idsDeTest)!.enc! - 1, expect.arrayContaining(['raffine'])]);
  });

  it('un seul Sort par ouvrage, sauf rouvert ; ni un magique, ni une autre catégorie, ni aucun ouvrage', () => {
    const banc = forger('dague');
    lancer(banc, { sur: 'magique', qualities: ['leger'] });
    lancer(banc, { sur: 'ordinaire', categories: ['armor'], qualities: ['leger'] });
    expect(objet(banc)).toMatchObject({ atouts: [] });
    lancer(banc, { sur: 'ordinaire', qualities: ['raffine'] });
    lancer(banc, { sur: 'ordinaire', qualities: ['leger'] });
    expect(objet(banc)!.atouts).toEqual(['raffine']);
    lancer(banc, { rouvre: true });
    lancer(banc, { sur: 'magique', qualities: ['leger'] });
    expect(objet(banc)!.atouts).toEqual(['raffine', 'leger']);
    const vide = forger('');
    lancer(vide, { sur: 'ordinaire', qualities: ['raffine'] });
    expect(objet(vide)).toBeUndefined();
  });

  it('la matière exigée se possède, sinon l’ouvrage reste tel quel (HEPG 45 l.207)', () => {
    const banc = forger('dague');
    const travailler = () => {
      runCombatFlow({ get: banc.getState, set: banc.setState, target: heros(banc), caster: heros(banc), label: 'Fixture' },
        { kind: 'si', condition: { kind: 'has', who: 'caster', what: 'possession', ref: { id: 'plastron' } }, alors: ops('caster', { op: 'ouvrageEnCours', sur: 'ordinaire', enc: -2 }) } as never);
      return objet(banc)!.enc;
    };
    expect(travailler()).toBeUndefined();
    banc.setState({ party: [{ ...heros(banc), items: [...heros(banc).items!, itemFromTrappingById('plastron', idsDeTest)!] }] });
    expect(travailler()).toBe(-2);
  });
});

it('le Statut tombe tant que le porteur sait un Sort du Domaine avant ceux de son culte (HEPG 44 l.211)', () => {
  const cat = composer({ ...BIBLIOTHEQUE, 'careers.json': (BIBLIOTHEQUE['careers.json'] as { id: string }[]).map((c) => (c.id === 'soldat' ? { ...c, statutSous: {
    when: { kind: 'all', of: [{ kind: 'not', of: { kind: 'sorts', spells: ['dard'], min: 1 } }, { kind: 'sorts', domain: { id: 'feu' }, hors: ['dard'], min: 1 }] }, statut: { tier: 'bronze', standing: 0 },
  } } : c)) } as never, { regles: {}, coeur: '4e' });
  const statut = (...spells: string[]) => statutTenu(combattantDeTest({ camp: 'groupe', career: 'soldat', careerLevel: 2, spells }), cat);
  const plein = statut();
  expect(plein).not.toEqual({ tier: 'bronze', standing: 0 });
  expect([statut('mur-de-feu'), statut('mur-de-feu', 'dard'), statut('dard')]).toEqual([{ tier: 'bronze', standing: 0 }, plein, plein]);
});

describe('Offres d’un héros (HEPG 44 l.195 ; HEPG 45 l.55, l.69)', () => {
  const TALENT = idDeFixture('talent', 'meditant');
  const LIEU = 'sanctuaire-du-banc';
  const priere = (reussite: object) => ({ kind: 'test', test: { skill: { id: 'priere' }, difficulty: 'intermediaire' }, reussite, echec: RIEN });
  const offre = (id: string, flow: object, champs: object = {}) => ({ id, label: `Offre ${id}`, flow, ...champs });
  const DUREE = { sum: [{ dice: { n: 1, sides: 10 } }, { dice: { n: { dr: true }, sides: 10 } }] };
  const talent = { id: TALENT, type: 'talents', label: 'Méditant', max: 3, specs: [], source, offres: [
    offre('mediter', priere(surSoi({ op: 'effetDurable', effet: 'esprit-domine-le-corps', durationHours: DUREE })), { temps: { minutes: 20 } }),
    offre('sacrifier', surSoi({ op: 'objetPerdu', tirage: 'moinsPrecieux', valeurMin: 240 }, { op: 'effetDurable', effet: OFFRANDE, durationHours: 3 })),
    offre('rang-deux', surSoi(etat('sonne')), { when: { kind: 'talent', id: TALENT, rang: 2 }, refus: { texte: 'Niveau 2.', adapteDe: source } }),
  ] };
  const PHENOMENES = BIBLIOTHEQUE['arcane-phenomena.json'] as { phenomena: readonly object[] };
  const catalogue = () => composer({ ...BIBLIOTHEQUE, 'talents.json': [...BIBLIOTHEQUE['talents.json'] as object[], talent], 'arcane-phenomena.json': { ...PHENOMENES, phenomena: [
    ...PHENOMENES.phenomena,
    { id: LIEU, label: 'Sanctuaire du banc', kind: 'nexus', source, testMods: [{ tests: ['incantation'], dr: 2, source }],
      acces: { kind: 'has', who: 'target', what: 'effet', effet: OUVERT }, offres: [offre('ouvrir', priere(surSoi({ op: 'effetDurable', effet: OUVERT, finDeScene: true })))] },
  ] } } as never, { regles: {}, coeur: '4e' });
  const scene = (id: string, magie?: object) => ({ ...emptyScene(id, 20, 20), id, label: id, entities: [{ id: `depart-${id}`, kind: 'heroStart', pos: { x: 5, y: 5 } }], ...(magie ? { magie } : {}) });
  function entrer(champs: SurchargeDeCombattant = {}): Banc {
    const banc = ouvrirLeBanc({ desFixes: true, catalogue: catalogue(), etat: { party: [lanceur({ talents: [{ talentId: TALENT, times: 1 }], ...champs })] } });
    banc.getState().chargerLeProjet({ scenes: [scene('temple', { phenomena: [{ id: LIEU }] }), scene('dehors', { phenomena: [{ id: LIEU }] })], entryId: 'temple', projet: null } as never);
    return banc;
  }
  const heros = (banc: Banc) => banc.getState().party[0];
  const effet = (banc: Banc, id: string) => heros(banc).activeEffects?.find((e) => e.effectId === id);
  /** Prend l'offre `id` : son Test tombe sur `d100`, ses dés nus sur ce que pose `poser` ; rend les dés nus demandés. */
  function prendre(banc: Banc, id: string, d100 = 41, poser?: PoseDe) {
    const get = banc.getState;
    get().jouerAction('lanceur', id as never);
    const des: object[] = [];
    for (let i = 0; i < 20 && get().pendingCascade; i++) {
      const { participants, cursor } = get().pendingCascade!;
      const etape = participants[cursor];
      if (etape?.de) des.push(etape.de.spec);
      avanceEtapeCascade(get, etape?.kind === 'testDeScene' ? () => d100 : poser);
    }
    return des;
  }

  it('les gestes d’exploration portent celles que son niveau lui ouvre', () => {
    const vus = (times: number) => offresDesHeros(entrer({ talents: [{ talentId: TALENT, times }] }).getState()).map((o) => o.actionId);
    const communes = [`talents:${TALENT}:mediter`, `talents:${TALENT}:sacrifier`];
    expect([vus(1), vus(2)]).toEqual([[...communes, `phenomena:${LIEU}:ouvrir`], [...communes, `talents:${TALENT}:rang-deux`, `phenomena:${LIEU}:ouvrir`]]);
    expect(gestesDExploration(entrer().getState()).flatMap((g) => g.gestes).filter((g) => g.verbe === 'jouerAction').map((g) => g.args)).toContainEqual(['lanceur', communes[0]]);
  });

  it('la durée lance un d10, et autant de d10 que de DR, avancée des minutes de l’offre', () => {
    const banc = entrer();
    const avant = banc.getState().gameTime;
    const des = prendre(banc, `talents:${TALENT}:mediter`, 41, (e) => (e.de?.spec.n === 1 ? 4 : 17));
    expect(des).toEqual([{ n: 1, sides: 10 }, { n: 4, sides: 10 }]);
    const { duration } = effet(banc, 'esprit-domine-le-corps')!;
    expect([banc.getState().gameTime - avant, duration]).toEqual([20, expect.objectContaining({ scale: 'clock', until: avant + 21 * 60 })]);
  });

  it('le sacrifice prend le moins précieux des objets assez chers, et se refuse sans aucun', () => {
    const [cher, bon, vil] = ['plastron', 'epee', 'dague'].map((id) => itemFromTrappingById(id, idsDeTest)!);
    const banc = entrer({ items: [cher, bon, vil] });
    prendre(banc, `talents:${TALENT}:sacrifier`);
    expect([heros(banc).items?.map((i) => i.trappingId), !!effet(banc, OFFRANDE)]).toEqual([['plastron', 'dague'], true]);
    const pauvre = entrer({ items: [vil] });
    expect(offresDesHeros(pauvre.getState()).find((o) => o.actionId === `talents:${TALENT}:sacrifier`)?.refus).toMatchObject({ motif: 'sansBienDePrix' });
    prendre(pauvre, `talents:${TALENT}:sacrifier`);
    expect([heros(pauvre).items?.length, !!effet(pauvre, OFFRANDE)]).toEqual([1, false]);
  });

  it('le phénomène ne sert que l’accès ouvert par son Test, refermé à la sortie de la scène', () => {
    const dr = (banc: Banc) => { banc.getState().incanterLeSort('lanceur', RESERVE.id, 'lanceur'); jeterLIncantation(banc.getState()); banc.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(banc.getState())); const sl = incantationEnCours(banc.getState())!.result!.sl; banc.setState({ pendingCascade: null }); return sl; };
    const banc = entrer();
    const nu = dr(banc);
    prendre(banc, `phenomena:${LIEU}:ouvrir`, 98);
    expect(dr(banc)).toBe(nu);
    prendre(banc, `phenomena:${LIEU}:ouvrir`, 41);
    expect(dr(banc)).toBe(nu! + 2);
    banc.getState().quitterLaScene('dehors');
    expect([!!effet(banc, OUVERT), dr(banc)]).toEqual([false, nu]);
  });
});

describe('Sort sur un navire (HEPG 46 l.133, l.149, l.187)', () => {
  const coque = (x: number) => combattantDeTest({ id: 'coque', label: 'Coque', camp: 'ennemis', creatureId: 'cogue', bodyShape: 'vehicule', pos: { x, y: 6 }, wounds: blessuresDeBase(60) });

  const juger = (banc: Banc, cible: string) => {
    const [l, c] = ['lanceur', cible].map((id) => banc.getState().battle!.combatants.find((x) => x.id === id)!);
    return castTargetBlock(banc.getState, l, entreeDe('spells', SUR_LE_NAVIRE.id, banc.getState().catalogue)!, c);
  };

  it('la coque visée reçoit son armure et son voile ; un marin, sans navire en bataille, se refuse', () => {
    const { banc, acteur } = combattre(lanceur(), coque(9));
    viser(banc, SUR_LE_NAVIRE, 'coque');
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState, 40);
    expect(acteur('coque').activeEffects?.map((e) => e.duration)).toEqual([expect.objectContaining({ scale: 'rounds' }), expect.objectContaining({ scale: 'rounds' })]);
    expect(acteur('coque').activeEffects?.some((e) => e.apAll === 2)).toBe(true);
    const terre = combattre(lanceur(), pion('marin', 9)).banc;
    expect(juger(terre, 'marin')).toMatchObject({ refus: { motif: 'conditionDeLancement' } });
    expect(juger(banc, 'coque')).toBeNull();
  });

  it('en mer hors bataille, l’effet se pose au navire de campagne jusqu’à son terme ; à terre, le Sort se refuse', () => {
    const banc = ouvrirLeBanc({ desFixes: true, etat: { party: [lanceur()] } });
    const incanter = () => { banc.getState().incanterLeSort('lanceur', EN_MER.id, 'lanceur'); return !!incantationEnCours(banc.getState()); };
    expect(incanter()).toBe(false);
    banc.setState({ worldMap: carteDeMer, vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: {}, daysToEvent: 5 } });
    banc.setState({ travelPlan: planEnMer(banc.getState, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0]) });
    expect(incanter()).toBe(true);
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState, 40);
    const poses = () => [banc.getState().vessel!.effets, banc.getState().travelPlan!.vehicle!.activeEffects].map((l) => l?.map((e) => e.apAll) ?? []);
    expect(poses()).toEqual([[2], [2]]);
    banc.getState().avancerLHorloge(31);
    expect(poses()).toEqual([[], []]);
  });

  it('le vent errant frappe le gréement des navires de sa zone, jamais les autres', () => {
    const { banc, acteur } = combattre(lanceur(), coque(12), pion('marin', 13));
    banc.getState().incanterLeSort('lanceur', VENT.id);
    cliquerSurLeCombattant(banc.getState, 'coque', { confirm: true });
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(banc.getState()));
    castCommitZone(banc.getState, banc.setState, { x: 12, y: 6 });
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState, 60);
    banc.getState().terminerLeTour();
    draineEtapes(banc.getState, 60, (e) => (e.kind === 'vortexDirection' ? 4 : e.kind === 'vortexDistance' ? 10 : undefined));
    expect([acteur('coque').criticalWounds ?? 0, acteur('marin').criticalWounds ?? 0]).toEqual([1, 0]);
    expect(banc.getState().battle!.zones?.some((z) => z.vortex)).toBe(true);
  });
});

it('l’invoquée repart avec le Sort, sauf celle qui demeure (HEPG 46 l.167, l.173)', () => {
  const restantes = (s: typeof APPEL) => {
    const { banc } = combattre(lanceur(), pion('cible', 14));
    viser(banc, s, 'lanceur');
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState, 40);
    const { battle } = banc.getState();
    const venues = battle!.combatants.filter((c) => c.summon).length;
    purgeExpiredSummons(banc.getState, banc.setState, battle!, 9);
    return [venues, battle!.combatants.filter((c) => c.summon).length];
  };
  expect([restantes(APPEL), restantes(DEMEURE)]).toEqual([[1, 0], [1, 1]]);
});

describe('Chant qui envoûte (HEPG 46 l.205-209)', () => {
  const CHANT = idDeFixture('trait', 'chant-du-banc');
  poserLeDataset('traits', (livre) => [...livre, { id: CHANT, type: 'traits', label: 'Chant', source, effects: [{ trigger: 'onRoundStart', on: { near: 'soi', radiusM: 20 }, flow: { kind: 'si',
    condition: { kind: 'not', of: { kind: 'has', who: 'target', what: 'effet', effet: 'sourd-au-chant' } }, alors: ops('target', { op: 'effetDurable', effet: 'envoute', durationRounds: 1, passive: [{ op: 'sansDefense' }] }, { op: 'loseTurn' }, { op: 'push', metres: { surLaCible: { movement: true } }, direction: 'lanceur' }) } }] } as unknown as (typeof livre)[number]]);

  it('l’envoûté avance vers la voix, Sans défense, son tour perdu ; le sourd et le lointain restent', () => {
    const chanteuse = combattantDeTest({ id: 'chanteuse', label: 'Chanteuse', camp: 'ennemis', pos: { x: 2, y: 6 }, wounds: blessuresDeBase(60), traits: [{ id: CHANT }], movement: 1 } as SurchargeDeCombattant);
    const { banc, acteur } = combattre(chanteuse, lanceur({ movement: 4, activeEffects: [] }), { ...pion('sourd', 9), activeEffects: [{ label: 'Sourd', effectId: 'sourd-au-chant', bonus: 0, duration: { scale: 'rounds', left: 3 } }] }, pion('loin', 14));
    fireTriggers(banc.getState, acteur('chanteuse'), 'onRoundStart', { set: banc.setState });
    draineEtapes(banc.getState, 40);
    expect([acteur('lanceur').pos, acteur('sourd').pos, acteur('loin').pos]).toEqual([{ x: 4, y: 6 }, { x: 9, y: 6 }, { x: 14, y: 6 }]);
    expect(isHelplessTarget(acteur('lanceur'))).toBe(true);
    expect([!!acteur('lanceur').loseNextAction, !!acteur('sourd').loseNextAction]).toEqual([true, false]);
  });

  it('tout près, il s’arrête au contact de la voix', () => {
    const chanteuse = combattantDeTest({ id: 'chanteuse', label: 'Chanteuse', camp: 'ennemis', pos: { x: 2, y: 6 }, wounds: blessuresDeBase(60), traits: [{ id: CHANT }], movement: 1 } as SurchargeDeCombattant);
    const { banc, acteur } = combattre(chanteuse, lanceur({ movement: 4, activeEffects: [], pos: { x: 4, y: 6 } }));
    fireTriggers(banc.getState, acteur('chanteuse'), 'onRoundStart', { set: banc.setState });
    draineEtapes(banc.getState, 40);
    expect(acteur('lanceur').pos).toEqual({ x: 3, y: 6 });
  });
});

describe('Magie sans risque et pénalités ignorées (HEPG 46 l.71-72 ; HEPG 47 l.73-75)', () => {
  const sous = (...passive: object[]): SurchargeDeCombattant => ({ activeEffects: [{ label: 'Contemplation', effectId: 'oeil-de-la-tempete', bonus: 0, duration: { scale: 'permanent' }, passive }] } as unknown as SurchargeDeCombattant);

  it('sa Focalisation ne s’interrompt plus', () => {
    const eprouve = (champs: SurchargeDeCombattant) => {
      const { banc, acteur } = combattre(lanceur({ focus: { spell: RESERVE.id, dr: 3 }, ...champs }), pion('cible', 9));
      checkFocusInterruption(banc.getState, banc.setState, acteur('lanceur'));
      return !!banc.getState().pendingCascade;
    };
    expect([eprouve({}), eprouve(sous({ op: 'magieSure', contre: 'corruption' })), eprouve(sous({ op: 'magieSure', contre: 'interruption' }))]).toEqual([true, true, false]);
  });

  it('la Corruption d’un Sort ne l’atteint plus, une autre si', () => {
    const gain = (champs: SurchargeDeCombattant, sourceSpellId?: string) => {
      const c = lanceur(champs);
      applyOps(c, [{ op: 'corruption', amount: 2 }], { auteurId: null, idNeuf: idsDeTest, label: 'Fixture', ...(sourceSpellId ? { sourceSpellId } : {}) });
      return c.corruption ?? 0;
    };
    const abri = sous({ op: 'magieSure', contre: 'corruption' });
    expect([gain({}, RESERVE.id), gain(abri, RESERVE.id), gain(abri)]).toEqual([2, 0, 2]);
  });

  it('l’État ignoré ne pèse plus qu’aux autres Tests, la jauge ignorée à aucun', () => {
    const fatigue = (...passive: object[]) => lanceur({ conditions: [{ id: 'extenue', value: 1 }], ...sous(...passive) });
    const c = fatigue({ op: 'ignoreStatePenalties', etats: ['extenue'], skills: [{ id: 'focalisation' }] }, { op: 'ignoreStatePenalties', etats: ['extenue'], contexte: 'incantation' });
    const poids = [{ skill: { id: 'focalisation' } }, { skill: { id: 'langue' }, contexte: 'incantation' as const }, { skill: { id: 'priere' } }].map((ctx) => combatTestPenalty(c, ctx));
    expect([poids[0], poids[1], poids[2] < 0]).toEqual([0, 0, true]);
    const trouble = (...passive: object[]) => passiveMods(lanceur({ jauges: { [TROUBLE]: { score: 1 } }, ...sous(...passive) }), catalogueDuProcessus()).filter((m) => m.src?.category === 'jauges').length;
    expect([trouble(), trouble({ op: 'ignoreStatePenalties', jauges: [TROUBLE] })]).toEqual([1, 0]);
  });
});

describe('Étude d’un Sort (HEPG 47 l.61-63)', () => {
  const etudie = (sort: string) => ({ op: 'effetDurable', effet: 'etude-de-hoeth', surLeSort: { id: sort } });
  const effets = (banc: Banc) => banc.getState().party.map((h) => h.activeEffects?.map((e) => e.surLeSort) ?? []);

  it('son porteur seul la mène, et la réussite lui en donne l’effet, propre à chaque Sort', () => {
    const banc = ouvrirLeBanc({ desFixes: true, etat: { party: [lanceur({ id: 'rival', label: 'Rival', characteristics: { intelligence: 90 } }), lanceur()] } });
    const etudier = (sort: string) => {
      const flow = { kind: 'effet', effet: { type: 'extendedTest', characteristic: 'intelligence', difficulty: 'intermediaire', label: 'Étude', drCible: 1, reussite: [etudie(sort)] } };
      runFlow(banc.getState, banc.setState, flow as never, 'Étude', { heroId: 'lanceur' });
      expect(testEtendu(banc.getState())!.actorId).toBe('lanceur');
      jeterAuRound(banc, 11);
      banc.getState().jetValider('cascade');
      draineEtapes(banc.getState, 20);
    };
    etudier(RESERVE.id); etudier(COURONNES.id); etudier(RESERVE.id);
    expect(effets(banc)).toEqual([[], [RESERVE.id, COURONNES.id]]);
    const h = structuredClone(banc.getState().party[1]);
    const sait = (id: string) => evalCondition({ kind: 'has', who: 'caster', what: 'effet', effet: 'etude-de-hoeth', surLeSort: { id } } as never, { caster: buildActorView(h, catalogueDuProcessus()) } as never, catalogueDuProcessus());
    expect([sait(RESERVE.id), sait(VENT.id)]).toEqual([true, false]);
    applyOps(h, [{ op: 'leverLEffetDurable', effet: 'etude-de-hoeth', surLeSort: { id: RESERVE.id } } as never], { auteurId: null, idNeuf: idsDeTest, label: 'Oubli' });
    expect([sait(RESERVE.id), sait(COURONNES.id)]).toEqual([false, true]);
  });
});

it('un facteur compte au navire tant que son héros est à bord, et tombe avec lui (HEPG 46 l.83)', () => {
  const banc = ouvrirLeBanc({ desFixes: true });
  const veilleur = lanceur({ id: 'veilleur', career: 'soldat', careerLevel: 1 }), autre = lanceur({ id: 'autre', career: 'apothicaire', careerLevel: 1 });
  banc.setState({ party: [autre], worldMap: carteDeMer, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }), vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: {}, daysToEvent: 5 } });
  const jour = (...party: Combatant[]) => {
    banc.setState({ party, pendingCascade: null, suspendedCascades: [] });
    banc.setState({ travelPlan: planEnMer(banc.getState, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0]) });
    runSeaDay(banc.getState, banc.setState);
    const de = banc.getState().pendingCascade?.participants.some((e) => e.kind === 'mer-facteur-du-bord') ?? false;
    if (de) avanceEtapeCascade(banc.getState);
    return [de, banc.getState().vessel!.jauges[FAVEUR]?.score ?? 0];
  };
  expect(jour(autre)).toEqual([false, 0]);
  const [ouvert, score] = jour(autre, veilleur);
  expect([ouvert, Number(score) >= 6 && Number(score) <= 15]).toEqual([true, true]);
  expect(jour(autre, veilleur)).toEqual([false, score]);
  expect(jour(autre)).toEqual([false, 0]);
});
