/**
 * Ce qu'une option de Surincantation et les effets de la Haute Magie font à leur cible : formes exclusives, effets sous un Test,
 * dé commun, suspension, dissipation gratuite, mort relevé, Dégâts croissants, armure et objets détruits. HEPG 42 ; #7492
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { paPortes } from '../engine/armourBypass';
import type { Combatant, Weapon } from '../engine/types';
import { imposerLesD100, jeterLeD100 } from './battleRng.testkit';
import { draineCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { resolveAttack, resolveDualSecond } from './combat/resolution';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { enSequence, feuilleDOps, incanterEnCombat, ouvrirLeCombatDeSorts, sortEnCombat } from './incantationEnCombat.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { franchirLeRound, lancerLeRoundDu, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { poserLesSorts } from './sortDeTest.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

const HAUTE = { id: 'haute-magie' };
const TEST = { characteristic: 'force-mentale', difficulty: 'intermediaire' };
const car = (characteristic: string, mod: number) => ({ op: 'charMod', characteristic, mod });
const etat = (id: string) => ({ op: 'condition', id: { id } });
const option = (id: string, dr: number, champs: object) => ({ id, label: id, dr, ...champs });
const surincantation = (...options: object[]) => ({ surincantation: [{ options }] });
const vol = { kind: 'has', who: 'target', what: 'trait', ref: { id: 'vol' } };
const RONDE = { target: { kind: 'area', span: 'radius', metres: 8 } };

const FORMES = sortEnCombat('formes', feuilleDOps('target', car('force', 10)), surincantation(
  option('agile', 0, { remplace: true, effects: feuilleDOps('target', car('agilite', 10)) }),
  option('tout', 3, { remplace: true, effects: feuilleDOps('target', car('force', 5), car('agilite', 5)) }),
  option('vif', 1, { effects: feuilleDOps('target', car('initiative', 10)) })));
const sousEpreuve = (nom: string, test: object) => sortEnCombat(nom, enSequence({ kind: 'si', condition: { kind: 'effetDurable', id: 'distrait' }, alors: feuilleDOps('target', etat('sonne')), sinon: feuilleDOps('target', etat('aveugle')) }),
  surincantation(option('avant', 2, { epreuve: { test, effects: feuilleDOps('target', { op: 'effetDurable', effet: 'distrait', durationRounds: 1 }) } })));
const SOUS_TEST = sousEpreuve('sous-test', TEST);
const SOUS_COMPETENCE = sousEpreuve('sous-competence', { skill: { id: 'athletisme' }, difficulty: 'intermediaire' });
const COMMUN = sortEnCombat('commun', feuilleDOps('target', { op: 'charMod', characteristic: 'force', mod: { tire: 'don', de: { dice: { n: 3, sides: 10 } } } }), RONDE);
const MALEFICE = sortEnCombat('malefice-gene', feuilleDOps('target', { op: 'grantTrait', trait: { id: 'ethere' } }), { domain: { id: 'dhar' } });
const FAVEUR = sortEnCombat('faveur-genee', feuilleDOps('target', car('force', 10)), { domain: { id: 'feu' } });
const SUSPEND = sortEnCombat('suspend', feuilleDOps('target', { op: 'suspendreLObjet', auChoix: true }), { domain: HAUTE });
const SUSPEND_LE_MAUDIT = sortEnCombat('suspend-le-maudit', feuilleDOps('target', { op: 'suspendreLObjet', magiques: true, qualities: ['maudit'] }));
const ESSAI = sortEnCombat('essai', feuilleDOps('target', { op: 'dissiper', spells: 'tous', domains: ['dhar'], essai: true }), { domain: HAUTE });
const RELEVE = sortEnCombat('releve', feuilleDOps('target', { op: 'heal', amount: 1 }), surincantation(option('mort', 4, {
  valeursDuSort: { target: { kind: 'count', n: 1, morts: true }, duration: { kind: 'clock', value: 4, unite: 'minutes' } },
  effects: enSequence(feuilleDOps('target', { op: 'guerisonComplete', releve: 'releve-des-morts' }), { kind: 'si', condition: { kind: 'effetDurable', id: 'releve-des-morts' },
    alors: feuilleDOps('target', { op: 'atExpiry', flow: feuilleDOps('target', { op: 'kill' }, { op: 'consacrerLeCorps', domain: HAUTE }) }) }),
})));
const braise = (degatsParRound?: number) => feuilleDOps('target', { op: 'effetsDeclenches', ...(degatsParRound ? { degatsParRound } : {}), effects: [{ trigger: 'onRoundStart', on: 'soi',
  flow: feuilleDOps('target', { op: 'wounds', amount: { sum: [5, { bonusOf: 'force-mentale' }] }, parDR: { every: 1, amount: 1, de: 'incantation' }, ignoreTB: true, ignoreAP: true }) }] });
const BRAISE = sortEnCombat('braise', braise(), surincantation(option('croit', 1, { remplace: true, effects: braise(1) })));
const DEMONTE = sortEnCombat('demonte', feuilleDOps('target', { op: 'damageArmour', auHasard: { parTranche: 1, of: { dr: 'option' } } }), { duration: { kind: 'instant' } });
const DETRUIT = sortEnCombat('detruit', feuilleDOps('target', { op: 'objetPerdu', tirage: 'auChoix', magiques: true }), { duration: { kind: 'instant' } });
const TRAIT = sortEnCombat('trait', feuilleDOps('target'), { missile: true, damage: 4, degatsContre: [{ contre: vol, damage: 9 }], duration: { kind: 'instant' },
  ...surincantation(option('fort', 1, { valeursDuSort: { damage: 10, degatsContre: [{ contre: vol, damage: 20 }] } })) });
const AURA = sortEnCombat('aura-a-distance', feuilleDOps('target', car('force', 10)), { range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 2 },
  ...surincantation(option('loin', 2, { valeursDuSort: { range: { kind: 'distance', value: 40, unite: 'm' } } })) });
const PANIQUE = sortEnCombat('panique', feuilleDOps('target', { op: 'effetsDeclenches', sansEcheance: true, effects: [{ trigger: 'onTurnStart', on: 'soi', flow: enSequence(
  feuilleDOps('target', { op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 5, ops: [{ op: 'effetDurable', effet: 'pris-de-panique', durationRounds: 1 }] }, { min: 6, max: 10, ops: [car('agilite', 10)] }] }),
  { kind: 'si', condition: { kind: 'effetDurable', id: 'pris-de-panique' }, alors: feuilleDOps('target', car('initiative', 10)) }) }] }), { duration: { kind: 'instant' } });
const FAILLE = sortEnCombat('faille', feuilleDOps('caster', { op: 'zone', shape: 'disc', radiusM: 4, perRound: feuilleDOps('target', { op: 'phenomene', pose: { id: 'faille-du-warp', dr: 3 }, durationRounds: 1 }) }), { target: { kind: 'self' }, range: { kind: 'self' } });
const PROTECTIONS = ['une', 'deux'].map((n, i) => sortEnCombat(`protection-${n}`, feuilleDOps('target', car('endurance', 10 * (i + 1))), { protection: true }));
const INOFFENSIF = sortEnCombat('inoffensif', feuilleDOps('target', car('force', 1)));
const SORTS = [FORMES, SOUS_TEST, SOUS_COMPETENCE, COMMUN, MALEFICE, FAVEUR, SUSPEND, SUSPEND_LE_MAUDIT, ESSAI, RELEVE, BRAISE, DEMONTE, DETRUIT, TRAIT, AURA, PANIQUE, FAILLE, ...PROTECTIONS];

const combat = (...[cible, autres]: Parameters<typeof ouvrirLeCombatDeSorts> extends [unknown, ...infer R] ? R : never) => ouvrirLeCombatDeSorts(SORTS, cible, autres);
const objet = (id: string) => itemFromTrappingById(id, idsDeTest)!;
const gains = (c: Combatant) => (c.activeEffects ?? []).flatMap((e) => (e.characteristic ? [[e.characteristic, e.bonus]] : []));

describe('Options de Surincantation', () => {
  poserLesSorts(...SORTS);

  it('une forme à 0 DR remplace l’effet, s’ajoute aux options simples et exclut les autres formes (HEPG 42 l.165-169)', () => {
    const jouer = (...options: string[]) => { const { banc, acteur } = combat(); incanterEnCombat(banc, FORMES, { options }); return gains(acteur('cible')); };
    expect(jouer()).toEqual([['force', 10]]);
    expect(jouer('agile')).toEqual([['agilite', 10]]);
    expect(jouer('agile', 'vif')).toEqual([['agilite', 10], ['initiative', 10]]);
    expect(jouer('agile', 'tout')).toEqual([['force', 10]]);
  });

  it.each([[1, 1, 0], [99, 0, 1]])('les effets sous un Test se jouent avant ceux du Sort, à la seule réussite : dé %i', (de, sonne, aveugle) => {
    const { banc, acteur } = combat();
    incanterEnCombat(banc, SOUS_TEST, { options: ['avant'], poser: (e) => (e.kind === 'epreuveDOption' ? de : undefined) });
    expect([stacks(acteur('cible'), 'sonne'), stacks(acteur('cible'), 'aveugle')]).toEqual([sonne, aveugle]);
  });

  /** MUTATION : `epreuveDOption` rendu à son applier nu (`combat/registre.ts`) : rouge. */
  it.each([[5, 1, 0], [97, 0, 1]])('hors combat aux Vapeurs, le Calme de l’option au dé %i : son Test réussi vaut ou non (VDM 75 l.211)', (calme, sonne, aveugle) => {
    const { banc } = combat();
    const jeu = banc.getState;
    const h = { ...jeu().party[0], activeEffects: [{ label: 'Vapeurs', characteristic: 'agilite', bonus: 0, duration: { scale: 'rounds', left: 9 },
      testDAgir: { test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } }] } as unknown as Combatant;
    banc.setState({ battle: null, mode: 'exploration', party: [h] });
    jeu().incanterLeSort(h.id, SOUS_COMPETENCE.id, h.id);
    jeterLIncantation(jeu());
    jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
    jeu().jetRegler('cascade', 'optionsDeSurincantation', [`spells:${SOUS_COMPETENCE.id}:avant`], idDeLIncantation(jeu()));
    let calmes = 0;
    const jouees = draineEtapes(jeu, 20, (e) => (e.teste?.skill?.id === 'calme' && calmes++ ? calme : 1), (e) => (e.meta?.incantation ? undefined : e.options?.[0].key));
    expect(jouees.filter((e) => e.kind === 'epreuveDOption')).toHaveLength(2);
    expect([calmes, stacks(jeu().party[0], 'sonne'), stacks(jeu().party[0], 'aveugle')]).toEqual([2, sonne, aveugle]);
  });

  it('un même dé vaut pour toutes les cibles de la Zone (HEPG 42 l.165)', () => {
    const { banc, acteur } = combat({}, [combattantDeTest({ id: 'autre', camp: 'ennemis', pos: { x: 10, y: 6 }, wounds: blessuresDeBase(20) })]);
    const des: number[] = [];
    incanterEnCombat(banc, COMMUN, { poser: (e) => (e.de ? (des.push(1), 10 + des.length) : undefined) });
    expect([des.length, gains(acteur('cible')), gains(acteur('autre'))]).toEqual([1, [['force', 11]], [['force', 11]]]);
  });

  it('les Dégâts contre certaines cibles, du Sort puis de son option (HEPG 42 l.151-153)', () => {
    const perte = (traits: Combatant['traits'], ...options: string[]) => { const { banc, acteur } = combat({ traits }); incanterEnCombat(banc, TRAIT, { options }); return 60 - acteur('cible').wounds.current; };
    const [nu, enVol] = [perte([]), perte([{ id: 'vol', value: 40 }])];
    expect([enVol - nu, perte([], 'fort') - nu, perte([{ id: 'vol', value: 40 }], 'fort') - nu]).toEqual([5, 6, 16]);
  });

  it('une Zone sur le lanceur se pose à distance par une option (HEPG 42 l.199)', () => {
    const { banc, acteur } = combat();
    incanterEnCombat(banc, AURA, { vise: 'cible' });
    expect([gains(acteur('lanceur')), gains(acteur('cible'))]).toEqual([[['force', 10]], []]);
    const loin = combat();
    incanterEnCombat(loin.banc, AURA, { vise: 'cible', options: ['loin'] });
    expect([gains(loin.acteur('lanceur')), gains(loin.acteur('cible'))]).toEqual([[], [['force', 10]]]);
  });
});

describe('Effets de la Haute Magie', () => {
  poserLesSorts(...SORTS);

  it('suspend un Sort porté, ses Traits rendus à la fin (HEPG 42 l.81)', () => {
    const { banc, acteur } = combat();
    incanterEnCombat(banc, MALEFICE);
    const ethere = () => !!acteur('cible').traits?.some((t) => t.id === 'ethere');
    expect(ethere()).toBe(true);
    const offertes: string[][] = [];
    incanterEnCombat(banc, SUSPEND, { choisir: (e) => { offertes.push((e.options ?? []).map((o) => o.key)); return e.options?.[0]?.key; } });
    expect([offertes.flat().some((k) => k.includes(MALEFICE.id)), ethere()]).toEqual([true, false]);
  });

  it('suspend les seuls objets magiques de la qualité nommée (HEPG 42 l.153)', () => {
    const { banc, acteur } = combat({ items: [objet('dague-voleuse-de-chance'), objet('trident-de-triton')] });
    incanterEnCombat(banc, SUSPEND_LE_MAUDIT);
    expect((acteur('cible').activeEffects ?? []).flatMap((e) => (e.suppressedSource ? [e.suppressedSource.id] : []))).toEqual(['dague-voleuse-de-chance']);
  });

  it.each([[1, true], [99, false]])('une tentative de dissipation gratuite contre les Sorts d’un Domaine : dé %i (HEPG 42 l.151)', (de, dissipe) => {
    const { banc, acteur } = combat();
    incanterEnCombat(banc, MALEFICE);
    incanterEnCombat(banc, FAVEUR);
    const poser: PoseDe = (e) => (e.kind === 'dissipation' ? de : undefined);
    const vues = incanterEnCombat(banc, ESSAI, { poser });
    expect(vues.filter((v) => v.kind === 'dissipation').length).toBeGreaterThan(0);
    const portes = (acteur('cible').activeEffects ?? []).map((e) => e.sourceSpellId);
    expect([portes.includes(MALEFICE.id), portes.includes(FAVEUR.id)]).toEqual([!dissipe, true]);
  });

  it('un allié meilleur lanceur du même Domaine ne jette pas la tentative gratuite, que le lanceur seul fait (HEPG 42 l.151)', () => {
    const ARCANES = [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }];
    const allie = combattantDeTest({ id: 'allie', label: 'Allié', camp: 'groupe', pos: { x: 7, y: 6 }, characteristics: { intelligence: 90 }, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }], talents: ARCANES });
    const { banc } = ouvrirLeCombatDeSorts(SORTS, {}, [allie], { lanceur: { talents: ARCANES } });
    incanterEnCombat(banc, MALEFICE);
    const jeteurs = incanterEnCombat(banc, ESSAI, { poser: (e) => (e.kind === 'dissipation' ? 1 : undefined) }).filter((v) => v.kind === 'dissipation').map((v) => [v.actorId, v.candidats?.length ?? 0]);
    expect(jeteurs).toEqual([['lanceur', 0]]);
  });

  it('relève un mort à toutes ses Blessures, qui meurt au terme et ne se relève plus (HEPG 42 l.19)', () => {
    const { banc, acteur } = combat({ dead: true, wounds: { ...blessuresDeBase(20), current: 0 } as Combatant['wounds'] });
    incanterEnCombat(banc, RELEVE, { options: ['mort'] });
    expect([acteur('cible').dead, acteur('cible').wounds.current]).toEqual([false, 20]);
    banc.getState().avancerLeTemps(5);
    expect([acteur('cible').dead, acteur('cible').corpsConsacre]).toEqual([true, ['haute-magie']]);
  });

  it('un vivant n’est ni relevé ni condamné', () => {
    const { banc, acteur } = combat();
    incanterEnCombat(banc, RELEVE, { options: ['mort'] });
    expect((acteur('cible').activeEffects ?? []).filter((e) => e.flowAtExpiry || e.effectId === 'releve-des-morts')).toEqual([]);
  });

  it('ses Dégâts de Round comptent le DR et le Bonus de Force Mentale du lanceur, et croissent à chaque Round (HEPG 42 l.107-111)', () => {
    const pertes = (...options: string[]) => {
      const { banc, acteur } = combat();
      incanterEnCombat(banc, BRAISE, { options });
      const tours: number[] = [];
      let avant = acteur('cible').wounds.current;
      for (let n = 0; n < 2; n++) {
        franchirLeRound(banc, ['lanceur', 'cible']);
        lancerLeRoundDu(banc);
        tours.push(avant - acteur('cible').wounds.current);
        avant = acteur('cible').wounds.current;
      }
      return tours;
    };
    expect(pertes()).toEqual([16, 16]);
    expect(pertes('croit')).toEqual([17, 18]);
  });

  it('détruit les PA portés tirés un à un, autant que de DR versés (HEPG 42 l.35)', () => {
    const cuirasse = () => ({ items: [{ ...objet('plastron'), worn: true, equipped: true }] });
    const { banc, acteur } = combat(cuirasse());
    recomputeLoadout(acteur('cible'), banc.getState().catalogue);
    const total = () => paPortes(acteur('cible'), banc.getState().catalogue);
    const avant = total();
    incanterEnCombat(banc, DEMONTE, { paliers: 1 });
    expect([avant > 0, total()]).toEqual([true, avant - 1]);
  });

  it('détruit l’objet magique que choisit le lanceur (HEPG 42 l.35)', () => {
    const { banc, acteur } = combat({ items: [objet('dague-voleuse-de-chance'), objet('trident-de-triton'), objet('ration')] });
    const portes = new Map(acteur('cible').items!.map((i) => [i.uid, i.trappingId]));
    let offertes: (string | undefined)[] = [];
    incanterEnCombat(banc, DETRUIT, { choisir: (e) => {
      offertes = (e.options ?? []).map((o) => portes.get(o.key));
      return e.options?.find((o) => portes.get(o.key) === 'trident-de-triton')?.key;
    } });
    expect(offertes).toEqual(['dague-voleuse-de-chance', 'trident-de-triton']);
    expect(acteur('cible').items?.map((i) => i.trappingId)).toEqual(['dague-voleuse-de-chance', 'ration']);
  });
});

describe('Ce qui dure après l’incantation', () => {
  poserLesSorts(...SORTS);

  it.each([[10, 'initiative'], [90, 'agilite']])('une table se joue à chaque Tour du porteur, et ce qui la suit lit son effet : dé %i (VDM 66 l.19-25)', (de, gagnee) => {
    const { banc, acteur } = combat();
    incanterEnCombat(banc, PANIQUE);
    expect(gains(acteur('cible'))).toEqual([]);
    imposerLesD100(...Array.from({ length: 40 }, () => de));
    ouvrirLeTourSuivant(banc, 'lanceur', 'cible');
    draineCascade(banc.getState);
    expect(gains(acteur('cible'))).toEqual([[gagnee, 10]]);
  });

  it('un phénomène de Zone ne sert que ceux qui s’y tiennent au début du Round (HEPG 42 l.51-53)', () => {
    const { banc, acteur } = combat();
    incanterEnCombat(banc, FAILLE, { vise: 'lanceur' });
    franchirLeRound(banc, ['lanceur', 'cible']);
    lancerLeRoundDu(banc);
    const phenomenes = (id: string) => (acteur(id).activeEffects ?? []).flatMap((e) => (e.phenomene ? [e.phenomene] : []));
    expect([phenomenes('lanceur'), phenomenes('cible')]).toEqual([[expect.objectContaining({ pose: expect.objectContaining({ id: 'faille-du-warp', dr: 3 }) })], []]);
  });

  it('deux Sorts de Protection se portent ensemble (HEPG 38 l.39)', () => {
    const { banc, acteur } = combat();
    PROTECTIONS.forEach((s) => incanterEnCombat(banc, s));
    expect(gains(acteur('cible'))).toEqual([['endurance', 10], ['endurance', 20]]);
  });
});

describe('Doubles sous un maléfice (HEPG 42 l.123-125)', () => {
  poserLesSorts(...SORTS, INOFFENSIF);
  const penalite = (champs: object): SurchargeDeCombattant => ({ castPenalties: [{ label: 'Fortune', skill: 'all', roundsLeft: 3, ...champs }] } as SurchargeDeCombattant);
  const jouer = (sort: typeof INOFFENSIF, champs: object | undefined, de: number, prealable?: typeof INOFFENSIF) => {
    const { banc, acteur } = ouvrirLeCombatDeSorts([...SORTS, INOFFENSIF], {}, [], { lanceur: champs ? penalite(champs) : {} });
    if (prealable) incanterEnCombat(banc, prealable);
    const vues = incanterEnCombat(banc, sort, { de: prealable ? 13 : de, poser: (e) => (e.kind === 'dissipation' ? de : undefined) });
    return { vues, portes: (acteur('cible').activeEffects ?? []).map((e) => e.sourceSpellId) };
  };
  const imparfaites = (champs: object | undefined, de: number) =>
    jouer(INOFFENSIF, champs, de).vues.flatMap((v) => (v.kind === 'tableDIncantationImparfaite' ? [v] : []));

  it('un double réussi tire l’Incantation Imparfaite de l’effet, un autre dé non', () => {
    const tables = (champs: object | undefined) => imparfaites(champs, 22).map((v) => v.table?.tableId);
    expect([tables({ doublesImparfaits: 'mineure' }), tables({ doublesImparfaits: 'majeure' }), tables(undefined)]).toEqual([['miscast-mineure'], ['miscast-majeure'], []]);
    expect([imparfaites({ doublesImparfaits: 'mineure' }, 23), imparfaites({ doublesImparfaits: 'majeure' }, 23)]).toEqual([[], []]);
  });

  it.each([['dissipation', 22, false], ['dissipation', 23, true], ['horsMagie', 22, true]])('une Dissipation sous %s, au dé %i : dissipe %s', (doublesRates, de, dissipe) => {
    expect(jouer(ESSAI, { doublesRates }, de, MALEFICE).portes.includes(MALEFICE.id)).toBe(!dissipe);
  });
});

describe('Un tir manqué contre un porteur (HEPG 42 l.65)', () => {
  poserLesSorts(...SORTS);
  const ARC: Weapon = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [], loaded: true, hand: 'main' };
  const offert = { label: 'Malédiction', bonus: 0, relanceContreLui: 'distance', duration: { scale: 'rounds', left: 3 } };
  const lice = (maudit: boolean) => ouvrirLeCombatDeSorts([], { weapons: [ARC], ...(maudit ? { activeEffects: [offert] } : {}) } as SurchargeDeCombattant, [], {
    lanceur: { weapons: [ARC], characteristics: { 'capacite-de-tir': 40 }, fortune: 0, ...(maudit ? { activeEffects: [offert] } : {}) } as SurchargeDeCombattant });
  afterEach(() => { vi.restoreAllMocks(); });

  it.each([[true, 5], [false, 90]])('un siège humain le relance sans Chance : maudit %s', (maudit, du) => {
    const { banc } = lice(maudit);
    const jeu = banc.getState;
    cliquerSurLeCombattant(jeu, 'cible', { confirm: true });
    imposerLesD100(90, 5);
    lancerLAttaque(jeu());
    jeu().jetRelancer('cascade', idDeLAttaque(jeu()));
    expect(attaqueEnCours(jeu())!.result!.attackerRoll).toBe(du);
  });

  it.each([[true, 5], [false, 90]])('la machine le relance d’office : maudit %s', (maudit, du) => {
    const { banc, acteur } = lice(maudit);
    imposerLesD100(90, 5);
    expect(resolveAttack(banc.getState, acteur('cible'), acteur('lanceur'), ARC, jeterLeD100)!.res.attackerRoll).toBe(du);
  });

  it.each([[true, 5], [false, 90]])('à la 2ᵉ frappe de deux armes aussi : maudit %s', (maudit, du) => {
    const { banc, acteur } = lice(maudit);
    banc.setState((e) => ({ net: { ...e.net, gmSeat: undefined } }));
    imposerLesD100(5);
    expect(resolveDualSecond(banc.getState, banc.setState, acteur('cible'), acteur('lanceur'), ARC, 90).res.attackerRoll).toBe(du);
  });

  it.each([[22, false], [23, true]])('hors magie, un double manque : dé %i', (de, touche) => {
    const { banc, acteur } = lice(false);
    acteur('cible').castPenalties = [{ label: 'Fortune', skill: 'all', roundsLeft: 3, doublesRates: 'horsMagie' }];
    imposerLesD100(de);
    expect(resolveAttack(banc.getState, acteur('cible'), acteur('lanceur'), ARC, jeterLeD100)!.res.hit).toBe(touche);
  });
});
