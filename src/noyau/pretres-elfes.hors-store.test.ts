/**
 * Ce que les prêtres elfes demandent aux mécanismes du catalogue : option de Surincantation réservée à un sacrifice,
 * Sort sur l'ouvrage en cours, durée à autant de dés que de DR, Statut sous condition, offre d'un Talent ou d'un phénomène,
 * accès à un phénomène, seconde zone d'un Projectile. HEPG 44 ; HEPG 45 ; #7492
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import type { EntreeVivante } from '../data/schemas/datasets';
import { cransDeLIngredient } from '../engine/activities';
import { withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/conditions';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import { statutTenu } from '../engine/social';
import type { Combatant } from '../engine/types';
import { gestesDExploration } from './gestesDExploration';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { runCombatFlow } from './combat/triggeredTest';
import { castCommitZone } from './combatFlow';
import { cliquerSurLeCombattant } from './combatOrParty';
import type { BattleState } from './etat';
import { refusDesOptionsDeSurincantation } from './fenetreDIncantation';
import { expertDeTest, outiller, pratiquer, tirerSansEffet } from './interlude.testkit';
import { offresDesHeros } from './interactionsDExploration';
import { emptyScene } from './monde/scene';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';

const source = { book: 'guide-des-hauts-elfes', page: 100 };
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const surSoi = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', ops: liste } });
const etat = (id: string) => ({ op: 'condition', id: { id }, value: 1 });
const RIEN = { kind: 'sequence', etapes: [] };
const OFFRANDE = 'offrande-de-vaul', OUVERT = 'sanctuaire-ouvert';

const CLARTE = idDeFixture('jauge', 'clarte-du-banc');
poserLeDataset('jauges', (livre) => [...livre, { id: CLARTE, type: 'jauges', label: 'Clarté', porteur: 'personnage', base: 0, source } as unknown as (typeof livre)[number]]);
const CLAIR = { kind: 'compare', subject: { who: 'caster', jauge: { id: CLARTE } }, op: '>=', value: 1 };
const SACRIFICE = { kind: 'any', of: [{ kind: 'has', who: 'caster', what: 'effet', effet: OFFRANDE }, { kind: 'has', who: 'caster', what: 'sequelle', ref: { id: 'cecite' } }] };
const portee = { range: { kind: 'distance', value: 40, unit: 'm' } };
const RESERVE = sortDeTest('reserve', { cn: 2, ...portee, target: { kind: 'count', n: 1 }, effects: ops('target', etat('extenue')),
  surincantation: [{ condition: { kind: 'all', of: [CLAIR, SACRIFICE] }, options: [{ id: 'percer', label: 'Percer', dr: 2, effects: ops('target', etat('assourdi')) }] }] } as unknown as Partial<SpellData>);
const COURONNES = sortDeTest('couronnes', { cn: 2, ...portee, target: { kind: 'area', span: 'radius', meters: 4, excludesCaster: true }, missile: true, damage: 6, bypass: 'all',
  effects: ops('target', etat('en-flammes'), etat('en-flammes')), voisins: { metres: 8, damage: 3, effects: ops('target', etat('en-flammes')) } } as unknown as Partial<SpellData>);
const SORTS = [RESERVE, COURONNES];
poserLesSorts(...SORTS);

const jauge = (score: number) => ({ [CLARTE]: { score } });
const lanceur = (champs: SurchargeDeCombattant = {}) => combattantDeTest({
  id: 'lanceur', label: 'Lanceur', kind: 'heros', pos: { x: 6, y: 6 }, wounds: blessuresDeBase(60), characteristics: { intelligence: 50, sociabilite: 50, 'force-mentale': 40 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }, { id: 'priere', characteristic: 'sociabilite', advances: 35 }],
  spells: SORTS.map((s) => s.id), ...champs,
});
const pion = (id: string, x: number) => combattantDeTest({ id, label: id, kind: 'ennemi', pos: { x, y: 6 }, wounds: blessuresDeBase(60) });

function combattre(...combatants: Combatant[]) {
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('pretres-elfes'), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.kind === 'heros'), net: { ...banc.getState().net, gmSeat: 0 } });
  return { banc, acteur: (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)! };
}
function viser(banc: Banc, s: EntreeVivante<SpellData>, cible: string) {
  banc.getState().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(banc.getState, cible, { confirm: true });
  banc.getState().jetLancer('incantation');
  banc.getState().jetImposerLeResultat('incantation', 13);
}

describe('Option réservée à un sacrifice (HEPG 45 l.55)', () => {
  const cle = `spells:${RESERVE.id}:percer`;
  const poserSurSoi = (op: object) => (banc: Banc, c: Combatant) => runCombatFlow({ get: banc.getState, set: banc.setState, target: c, caster: c, label: 'Fixture' }, ops('target', op) as never);
  const offrir = poserSurSoi({ op: 'effetDurable', effet: OFFRANDE, durationHours: 5 });
  const saveugler = poserSurSoi({ op: 'poserLaSequelle', trauma: { id: 'cecite' } });

  it.each([
    ['trouble et sans sacrifice', 0, undefined, false], ['clair sans sacrifice', 1, undefined, false], ['trouble, son offrande faite', 0, offrir, false],
    ['clair, son offrande faite', 1, offrir, true], ['clair et aveugle', 1, saveugler, true],
  ] as const)('%s', (_nom, score, sacrifier, ouverte) => {
    const { banc, acteur } = combattre(lanceur({ jauges: jauge(score) }), pion('cible', 9));
    sacrifier?.(banc, acteur('lanceur'));
    viser(banc, RESERVE, 'cible');
    expect(refusDesOptionsDeSurincantation(banc.getState(), [cle]) === null).toBe(ouverte);
    banc.getState().jetRegler('incantation', 'optionsDeSurincantation', [cle]);
    banc.getState().jetValider('incantation');
    draineEtapes(banc.getState, 40);
    expect([stacks(acteur('cible'), 'extenue'), stacks(acteur('cible'), 'assourdi')]).toEqual([1, ouverte ? 1 : 0]);
  });
});

it('le Projectile frappe sa zone, puis moins fort celle de `voisins.metres`, jamais son lanceur (HEPG 45 l.135)', () => {
  const { banc, acteur } = combattre(lanceur(), pion('pres', 7), pion('loin', 9), pion('hors', 14));
  banc.getState().incanterLeSort('lanceur', COURONNES.id);
  cliquerSurLeCombattant(banc.getState, 'pres', { confirm: true });
  banc.getState().jetLancer('incantation');
  banc.getState().jetImposerLeResultat('incantation', 13);
  castCommitZone(banc.getState, banc.setState, { x: 6, y: 6 });
  banc.getState().jetValider('incantation');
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
  const lancer = (banc: Banc, op: object) => runCombatFlow({ get: banc.getState, set: banc.setState, target: heros(banc), caster: heros(banc), label: 'Fixture' }, ops('caster', { op: 'ouvrageEnCours', ...op }) as never);

  it('les DR exigés, la qualité et l’Encombrement changent, et l’objet naît avec', () => {
    const banc = forger('marteau-de-guerre');
    const { drTarget } = heros(banc).craft!;
    lancer(banc, { sur: 'ordinaire', drDivise: 4, qualites: ['raffine'], enc: -1 });
    expect(heros(banc).craft).toMatchObject({ drTarget: Math.ceil(drTarget / 4), atouts: ['raffine'], enc: -1, sort: 'pris' });
    pratiquer(banc.getState, 'A', 'craft');
    banc.getState().jetLancer('activite');
    banc.getState().jetImposerLeResultat('activite', 11);
    banc.getState().jetValider('activite');
    draineEtapes(banc.getState, 50);
    expect(heros(banc).craft).toBeUndefined();
    const ne = heros(banc).items!.find((i) => i.trappingId === 'marteau-de-guerre')!;
    expect([ne.enc, ne.qualities?.map((q) => q.id)]).toEqual([itemFromTrappingById('marteau-de-guerre', idsDeTest)!.enc! - 1, expect.arrayContaining(['raffine'])]);
  });

  it('un seul Sort par ouvrage, sauf rouvert ; ni un magique, ni une autre catégorie, ni aucun ouvrage', () => {
    const banc = forger('dague');
    lancer(banc, { sur: 'magique', qualites: ['leger'] });
    lancer(banc, { sur: 'ordinaire', categories: ['armor'], qualites: ['leger'] });
    expect(heros(banc).craft).toMatchObject({ atouts: [] });
    lancer(banc, { sur: 'ordinaire', qualites: ['raffine'] });
    lancer(banc, { sur: 'ordinaire', qualites: ['leger'] });
    expect(heros(banc).craft!.atouts).toEqual(['raffine']);
    lancer(banc, { rouvre: true });
    lancer(banc, { sur: 'magique', qualites: ['leger'] });
    expect(heros(banc).craft!.atouts).toEqual(['raffine', 'leger']);
    const vide = forger('');
    lancer(vide, { sur: 'ordinaire', qualites: ['raffine'] });
    expect(heros(vide).craft).toBeUndefined();
  });
});

it('le Statut tombe tant que le porteur sait un Sort du Domaine avant ceux de son culte (HEPG 44 l.211)', () => {
  const cat = composer({ ...BIBLIOTHEQUE, 'careers.json': (BIBLIOTHEQUE['careers.json'] as { id: string }[]).map((c) => (c.id === 'soldat' ? { ...c, statutSous: {
    when: { kind: 'all', of: [{ kind: 'not', of: { kind: 'sorts', sorts: ['dard'], min: 1 } }, { kind: 'sorts', domaine: { id: 'feu' }, hors: ['dard'], min: 1 }] }, statut: { tier: 'bronze', standing: 0 },
  } } : c)) } as never, { regles: {}, coeur: '4e' });
  const statut = (...spells: string[]) => statutTenu(combattantDeTest({ kind: 'heros', career: 'soldat', careerLevel: 2, spells }), cat);
  const plein = statut();
  expect(plein).not.toEqual({ tier: 'bronze', standing: 0 });
  expect([statut('mur-de-feu'), statut('mur-de-feu', 'dard'), statut('dard')]).toEqual([{ tier: 'bronze', standing: 0 }, plein, plein]);
});

describe('Offres d’un héros (HEPG 44 l.195 ; HEPG 45 l.55, l.69)', () => {
  const TALENT = idDeFixture('talent', 'meditant');
  const LIEU = 'sanctuaire-du-banc';
  const priere = (reussite: object) => ({ kind: 'test', test: { skill: { id: 'priere' }, difficulty: 'intermediaire' }, reussite, echec: RIEN });
  const offre = (id: string, flow: object, champs: object = {}) => ({ id, label: `Offre ${id}`, flow, ...champs });
  const DUREE = { sum: [{ dice: { n: 1, sides: 10 } }, { dice: { n: { sl: true }, sides: 10 } }] };
  const talent = { id: TALENT, type: 'talents', label: 'Méditant', max: 3, specs: [], source, offres: [
    offre('mediter', priere(surSoi({ op: 'effetDurable', effet: 'esprit-domine-le-corps', durationHours: DUREE })), { temps: { minutes: 20 } }),
    offre('sacrifier', surSoi({ op: 'objetPerdu', tirage: 'moinsPrecieux', valeurMin: 240 }, { op: 'effetDurable', effet: OFFRANDE, durationHours: 3 })),
    offre('rang-deux', surSoi(etat('sonne')), { when: { kind: 'talent', id: TALENT, niveau: 2 }, refus: { texte: 'Niveau 2.', adapteDe: source } }),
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
      if (etape?.jet !== 'test') { avanceEtapeCascade(get, poser); continue; }
      get().jetLancer('test');
      get().jetImposerLeResultat('test', d100);
      get().jetValider('test');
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
    const dr = (banc: Banc) => { banc.getState().incanterLeSort('lanceur', RESERVE.id, 'lanceur'); banc.getState().jetLancer('incantation'); banc.getState().jetImposerLeResultat('incantation', 13); const sl = banc.getState().pendingCast!.result!.sl; banc.setState({ pendingCast: null, pendingCascade: null }); return sl; };
    const banc = entrer();
    const nu = dr(banc);
    prendre(banc, `phenomena:${LIEU}:ouvrir`, 99);
    expect(dr(banc)).toBe(nu);
    prendre(banc, `phenomena:${LIEU}:ouvrir`, 41);
    expect(dr(banc)).toBe(nu! + 2);
    banc.getState().quitterLaScene('dehors');
    expect([!!effet(banc, OUVERT), dr(banc)]).toEqual([false, nu]);
  });
});
