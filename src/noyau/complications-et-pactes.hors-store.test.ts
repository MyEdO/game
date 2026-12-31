/**
 * Ce que Dhar fait au monde et ce qu'un pacte en détourne, par les verbes du jeu : le Sort dissipé à son lancer et plus tard,
 * le Rituel rompu, la marge sur le NI, l'option gratuite d'un pacte et le Point de Corruption racheté. Le Domaine, ses Sorts,
 * le Rituel et le Talent sont des fixtures. TOS 27 l.13, l.19, l.33 ; TOS 28 l.5-15 ; CCF 14 l.29 ; #7492
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { DOMAINE_A, SORT_A, catalogueDesVents } from '../engine/ventsDeTest.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { drFixe } from '../engine/tests.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { applyCounterspellOutcome } from './combat/contreSort';
import { refusDuLancer } from './combat/incantation';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { refusDesOptionsDeSurincantation } from './fenetreDIncantation';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const COMPLICATION = { op: 'incantationImparfaite', gravite: 'complication' };
const auSoi = (trigger: string, flow: object = ops('target', COMPLICATION)) => ({ trigger, on: 'soi', flow });
const DOMAINE = {
  ...DOMAINE_A,
  effects: [auSoi('onSonSortDissipe'), auSoi('onRituelRompu'), auSoi('onCastResolved', { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 5 }, alors: ops('target', COMPLICATION) })],
  contrecoup: { chiffres: [{ resultat: { unites: 8 }, ops: [{ op: 'corruption', amount: 1 }], imparfaite: 'majeure' }] },
};
/** Un Projectile de NI 3, sans effet propre, du Domaine de fixture. */
const TRAIT = { ...SORT_A, id: 'trait-de-fixture', label: 'Trait', cn: 3, missile: true, damage: 6, effects: { kind: 'sequence', etapes: [] } };
/** Le même Sort, qui n'inflige rien. */
const VOILE = { ...SORT_A, id: 'voile-de-fixture', label: 'Voile', cn: 3, effects: ops('target', { op: 'charMod', characteristic: 'force', mod: -10 }), duration: { kind: 'rounds', value: 9 } };
/** Un Sort à Dégâts dont la cible ne perd rien. */
const MORSURE = { ...SORT_A, id: 'morsure-de-fixture', label: 'Morsure', cn: 3, effects: ops('target', { op: 'wounds', amount: 0, ignoreTB: true, ignoreAP: true }) };
const PACTE = 'pacte-de-fixture';
const lie = (spec: string) => ({ kind: 'has', who: 'caster', what: 'talent', ref: { id: PACTE, spec } });
const auPacte = (spec: string, ...options: object[]) => ({ when: lie(spec), marge: 3, siDegats: true, options });
const TALENT = {
  id: PACTE, type: 'talents', label: 'Pacte', max: 4, test: null, specs: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }], source: { book: 'livre-de-base', page: 1 },
  surincantation: { domain: { id: DOMAINE.id }, groupes: [
    { options: [{ id: 'garde', label: 'Garde', dr: 1, epargne: 1 }, { id: 'rempart', label: 'Rempart', dr: 1, epargne: 3 }] },
    auPacte('a',
      { id: 'coup', label: 'Coup', dr: 0, attribut: [{ trigger: 'onHit', on: 'victime', flow: ops('target', { op: 'wounds', amount: { indiceOf: true }, ignoreTB: true, ignoreAP: true, localisation: 'corps' }) }] },
      { id: 'siphon', label: 'Siphon', dr: 0, epargne: 'tout' }),
    auPacte('b', { id: 'forme', label: 'Forme', dr: 0, attribut: [auSoi('onCastResolved', ops('target', { op: 'grantTrait', trait: { id: 'demoniaque', value: 8 }, durationRounds: 1 }))] }),
    auPacte('c', { id: 'torsion', label: 'Torsion', dr: 0, attribut: [auSoi('onCastResolved', { kind: 'pourChaque', who: { auChoix: { count: 1, range: 10 } }, faire: ops('target', { op: 'incantationImparfaite', gravite: 'mineure' }) })] }),
  ] },
};
/** Une rangée qui éprouve les vivants à 10 m du centre, l'échec dur à la place du simple. TOS 27 l.40 */
const RANGEE = {
  id: 'complication-de-fixture', min: 1, max: 100, label: 'Rangée', source: { book: 'livre-de-base', page: 1 }, autour: { radiusM: 10, onlyGroups: ['vivant'] },
  test: {
    test: { skill: { id: 'calme' }, difficulty: 'accessible' }, echec: [{ op: 'condition', id: { id: 'aveugle' } }],
    onFailHard: { dr: -3, ops: [{ op: 'condition', id: { id: 'assourdi' } }], remplace: true },
  },
};
/** Une Majeure qui coûte 2 Points de Corruption. */
const MAJEURE = { id: 'majeure-de-fixture', min: 1, max: 100, label: 'Majeure', source: { book: 'livre-de-base', page: 1 }, ops: [{ op: 'corruption', amount: 2 }] };
/** L'attribut d'un Domaine à la touche. CCF 14 l.29 */
const HERITAGE = { effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'si', condition: { kind: 'all', of: [{ kind: 'woundsDealt', op: '>', value: 0 }, { kind: 'slThreshold', op: '>=', value: 3 }] },
  alors: ops('target', { op: 'wounds', amount: { times: { of: { times: { of: { dr: true }, facteur: 2 } }, facteur: { minimum: 1, of: { sum: [{ indiceOf: true }, { times: { of: { surLaCible: { bonusOf: 'endurance' } }, facteur: -1 } }] } } } }, ignoreTB: true, ignoreAP: true, localisation: 'corps' }) } }] };
/** L'attribut d'un Domaine qui ne frappe que les adversaires. LDB 48 l.834 */
const SORCELLERIE = { effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'si', condition: { kind: 'relation', who: 'target', is: 'adversaire' }, alors: ops('target', { op: 'condition', id: { id: 'hemorragique' } }) } }] };
/** Une rangée qui fait haïr le lanceur à qui manque son Test. TOS 27 l.40 */
const HAINEUSE = { ...RANGEE, test: { test: RANGEE.test.test, echec: [{ op: 'grantPsychTrait', psychType: { id: 'haine' }, envers: 'porteur' }] } };
/** Un phénomène qui chasse les Vents que sa pose ne nomme pas. TOS 27 l.44 */
const DOMINANT = { id: 'vent-de-fixture', label: 'Vent dominant', kind: 'site', testMods: [], source: { book: 'livre-de-base', page: 1 }, seulsSesVents: true };
const VENTEUSE = { id: RANGEE.id, min: 1, max: 100, label: 'Rangée', source: RANGEE.source, ops: [{ op: 'phenomene', pose: { id: DOMINANT.id, ventsDeMagie: ['feu'] }, auLieu: true }], duration: { durationRounds: 5 } };
/** L'éclat fiché où se tient le lanceur. TOS 27 l.46 */
const ECLAT = { id: RANGEE.id, min: 1, max: 100, label: 'Rangée', source: RANGEE.source, ops: [{ op: 'zone', shape: 'disc', radiusM: 8, durationRounds: 600, perRound: ops('target', { op: 'corruptionExposure', niveau: 'majeure', nature: 'physique' }) }] };
/** Un Talent qui se déclenche à l'incantation résolue. LDB 46 */
const TEMOIN = { id: 'temoin-de-fixture', type: 'talents', label: 'Témoin', max: 1, test: null, specs: [], source: { book: 'livre-de-base', page: 1 }, effects: [auSoi('onCastResolved', ops('target', { op: 'condition', id: { id: 'aveugle' } }))] };
const cle = (id: string) => `talents:${PACTE}:${id}`;

let banc: Banc;
let fond: Catalogue;
const g = () => banc.getState();

/** Le livre de fixture, son Domaine complété de `domaine` et sa Complication `rangee`. */
function catalogue({ domaine = {}, rangee = RANGEE }: { domaine?: object; rangee?: object } = {}): Catalogue {
  const livre = livreDe(catalogueDesVents(fond, { 'magie-vdm-incantation': false }, TRAIT as never, VOILE as never, MORSURE as never));
  const document = BIBLIOTHEQUE['arcane-phenomena.json'] as { phenomena: readonly unknown[] };
  return catalogueDeTest({
    ...livre,
    'domains.json': livre['domains.json']!.map((d) => (d.id === DOMAINE.id ? { ...DOMAINE, ...domaine } : d)) as never,
    'talents.json': [...livre['talents.json']!, TALENT, TEMOIN] as never,
    'arcane-phenomena.json': { ...document, phenomena: [...document.phenomena, DOMINANT] } as never,
    'miscast.json': livre['miscast.json']!.map((t) => (t.gravite === 'complication' ? { ...t, entries: [rangee] } : t.gravite === 'majeure' ? { ...t, entries: [MAJEURE] } : t)) as never,
  });
}

/** Un lanceur (Langue 85) lié par les pactes `pactes`, une cible à 6 m, en combat. */
function combat(pactes: string[] = [], groupesDeLaCible: string[] = [], characteristics: SurchargeDeCombattant['characteristics'] = {}): void {
  const lanceur = combattantDeTest({
    id: 'w', label: 'W', camp: 'groupe', pos: { x: 2, y: 4 }, wounds: blessuresDeBase(12), characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }, { id: 'focalisation', spec: DOMAINE.id, characteristic: 'force-mentale', advances: 20 }],
    talents: pactes.map((spec) => ({ talentId: PACTE, spec, times: 1 })), spells: [TRAIT.id, VOILE.id, MORSURE.id],
  });
  const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 5, y: 4 }, wounds: blessuresDeBase(60), groups: groupesDeLaCible, characteristics });
  const combatants = [lanceur, cible];
  const order = combatants.map((c) => c.id);
  banc.setState({
 pendingCascade: null, suspendedCascades: [], pendingLogQueue: [],
    mode: 'battle', scene: { ...emptyScene('dhar'), metresPerTile: 2 }, party: [lanceur], net: { ...g().net, gmSeat: 0 },
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
}
const acteur = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const perdues = (id: string) => 60 - acteur(id).wounds.current;

/** Incante `sort` sur la cible au dé `de` : 45 sous 85 donne 4 DR, 35 en donne 5, 5 en donne 8. */
function jeter(de: number, sort = TRAIT.id): void {
  g().incanterLeSort('w', sort);
  cliquerSurLeCombattant(g, 'cible', { confirm: true });
  jeterLIncantation(g());
  g().jetImposerLeResultat('cascade', de, idDeLIncantation(g()));
  expect(incantationEnCours(g())?.result?.cast, 'prémisse : le Sort part').toBe(true);
}
const prendre = (...ids: string[]) => g().jetRegler('cascade', 'optionsDeSurincantation', ids.map(cle) as never, idDeLIncantation(g()));
const refus = (...ids: string[]) => refusDesOptionsDeSurincantation(g(), ids.map(cle))?.motif ?? null;
/** Les gravités des tables ouvertes. */
const tables = () => (g().pendingCascade?.participants ?? []).flatMap((p) => (p.incantationImparfaite ? [p.incantationImparfaite.severity] : []));

beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  fond = g().catalogue;
  banc.recomposer(catalogue());
});

describe('les déclencheurs de la Complication (TOS 27 l.19)', () => {
  it.each([[45, 1, []], [5, 5, ['complication']], [15, 4, []]] as const)('au dé %s, %s DR au-delà du NI : %j', (de, marge, attendues) => {
    combat();
    jeter(de);
    const { sl, niRequired } = incantationEnCours(g())!.result!;
    expect(sl - niRequired!, 'prémisse : la marge').toBe(marge);
    g().jetValider('cascade');
    expect(tables()).toEqual(attendues);
  });

  it('le Contre-sort qui dissipe le Sort la tire, sans autre Imparfaite', () => {
    combat();
    jeter(45);
    applyCounterspellOutcome(banc.getState, banc.setState, acteur('cible'), { dispelled: true, drDuSort: drFixe(-1), log: 'contre' } as never);
    g().jetValider('cascade');
    expect([tables(), perdues('cible')]).toEqual([['complication'], 0]);
  });

  it('le Sort dissipé plus tard la tire sur son lanceur, une fois le NI atteint seulement', () => {
    combat();
    const porte = { label: 'Voile', characteristic: 'force', bonus: -10, duration: { scale: 'rounds', left: 9 }, spell: { spellId: VOILE.id, ni: 9, casterId: 'w', label: 'Voile' } };
    const dissipeur = combattantDeTest({ id: 'mage', camp: 'groupe', skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }], characteristics: { intelligence: 50 } });
    const lanceur = structuredClone(acteur('w'));
    banc.setState({ battle: null, mode: 'exploration', party: [dissipeur, lanceur, combattantDeTest({ id: 'porteur', camp: 'groupe', activeEffects: [porte] as never })] });
    g().dissiperLeSort('mage', VOILE.id, 'w');
    avanceEtapeCascade(g, () => 45);
    expect(tables(), 'NI 9 non atteint').toEqual([]);
    g().dissiperLeSort('mage', VOILE.id, 'w');
    avanceEtapeCascade(g, () => 5);
    expect(g().pendingCascade!.participants.flatMap((p) => (p.incantationImparfaite ? [[p.incantationImparfaite.severity, p.incantationImparfaite.casterId]] : []))).toEqual([['complication', 'w']]);
  });
});

describe('la rangée d’une Complication (TOS 27 l.39-46)', () => {
  /** La Complication d'un Sort à 5 DR de marge, le Test de Calme de la cible jeté à `calme`. */
  const subir = (calme: number, groupes: string[] = []) => {
    combat([], groupes);
    jeter(5);
    g().jetValider('cascade');
    draineCascade(g, 40, (e) => (e.target != null || e.participants ? calme : undefined));
    return ['aveugle', 'assourdi'].filter((id) => acteur('cible').conditions.some((c) => c.id === id));
  };
  it('l’échec dur vient à la place du simple, sur les seuls Groupes visés', () => {
    expect([subir(65), subir(95), subir(95, ['mort-vivant'])]).toEqual([['aveugle'], ['assourdi'], []]);
  });
});

describe('l’attribut d’un Domaine à la touche (CCF 14 l.29 ; LDB 48 l.834)', () => {
  /** Ce que la cible perd au Sort `sort` jeté à `de`, et ses pions Hémorragique, sous l'attribut `domaine`. */
  const toucher = (domaine: object, de: number, sort = TRAIT.id, endurance = 30) => {
    banc.recomposer(catalogue({ domaine }));
    combat([], [], { endurance });
    jeter(de, sort);
    g().jetValider('cascade');
    draineCascade(g);
    return [perdues('cible'), acteur('cible').conditions.find((c) => c.id === 'hemorragique')?.value ?? 0];
  };
  const surplus = (de: number, sort?: string, endurance?: number) => toucher(HERITAGE, de, sort, endurance)[0]! - toucher({ effects: [] }, de, sort, endurance)[0]!;
  it('à 3 DR au-delà du NI, deux coups par DR au Corps, du NI moins l’Endurance, un au moins', () => {
    expect([surplus(45), surplus(15), surplus(15, TRAIT.id, 10), surplus(15, MORSURE.id)]).toEqual([0, 8, 16, 0]);
  });
  it('un adversaire touché saigne', () => {
    expect([toucher(SORCELLERIE, 45)[1], toucher({ effects: [] }, 45)[1]]).toEqual([1, 0]);
  });
});

describe('les rangées d’une Complication jouées au lancer (TOS 27 l.40-46)', () => {
  /** La Complication `rangee` jouée, tout Test raté. */
  const subirLa = (rangee: object) => {
    banc.recomposer(catalogue({ rangee }));
    combat([], ['vivant']);
    jeter(5);
    g().jetValider('cascade');
    draineCascade(g, 40, (e) => (e.target != null || e.participants ? 95 : undefined));
  };
  it('qui manque son Test hait le lanceur', () => {
    subirLa(HAINEUSE);
    expect((acteur('cible').psychTraits ?? []).map((p) => [p.type, p.cible])).toEqual([['haine', '@w']]);
  });
  it('le Vent dominant chasse ceux qu’il ne nomme pas', () => {
    subirLa(VENTEUSE);
    expect(refusDuLancer(g(), acteur('w'), acteur('cible'), garanti(entreeDe('spells', TRAIT.id, g().catalogue), TRAIT.id, 'Sort'))).toMatchObject({ motif: 'ventAbsent' });
  });
  it('l’éclat laisse au sol une zone qui expose chaque Round', () => {
    subirLa(ECLAT);
    expect(g().battle!.zones).toMatchObject([{ perRound: ops('target', { op: 'corruptionExposure', niveau: 'majeure', nature: 'physique' }) }]);
  });
});

describe('l’incantation résolue hors combat (LDB 46)', () => {
  it('joue les effets de Talent et l’attribut du Domaine du lanceur', () => {
    combat();
    const lanceur = { ...structuredClone(acteur('w')), talents: [{ talentId: TEMOIN.id, times: 1 }] };
    banc.setState({ battle: null, mode: 'exploration', enSceneDepuis: 0, party: [lanceur, combattantDeTest({ id: 'ami', camp: 'groupe', pos: { x: 3, y: 4 }, wounds: blessuresDeBase(20) })] });
    g().incanterLeSort('w', VOILE.id, 'ami');
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 5, idDeLIncantation(g()));
    g().jetValider('cascade');
    expect(tables()).toEqual(['complication']);
    expect(g().party[0]!.conditions.map((c) => c.id)).toEqual(['aveugle']);
  });
});

describe('l’option gratuite d’un pacte (TOS 28 l.5-15)', () => {
  it('s’ouvre à 3 DR au-delà du NI, une seule par lancer, à qui tient le pacte', () => {
    combat(['a']);
    jeter(45);
    expect(refus('coup'), '1 DR au-delà').toBe('surincantationEpuisee');
    combat(['a']);
    jeter(15);
    expect([refus('coup'), refus('siphon'), refus('coup', 'siphon'), refus('forme'), refus('garde', 'coup')]).toEqual([null, null, 'choixHorsBornes', 'conditionDOptionNonTenue', null]);
  });

  it('ne s’offre pas sur un Sort sans Dégâts', () => {
    combat(['a']);
    jeter(15, VOILE.id);
    expect(refus('coup')).toBe('choixHorsBornes');
  });

  it('le coup de plus frappe au NI, sans Bonus ni Armure', () => {
    combat(['a']);
    jeter(15);
    g().jetValider('cascade');
    draineCascade(g);
    const seul = perdues('cible');
    combat(['a']);
    jeter(15);
    prendre('coup');
    g().jetValider('cascade');
    draineCascade(g);
    expect(perdues('cible') - seul).toBe(TRAIT.cn);
  });

  it('la forme ne vient que si le Sort a blessé', () => {
    const forme = (sort: string) => {
      combat(['b']);
      jeter(15, sort);
      prendre('forme');
      expect(incantationEnCours(g())!.optionsDeSurincantation, 'prémisse : l’option est prise').toEqual([cle('forme')]);
      g().jetValider('cascade');
      draineCascade(g);
      return [perdues('cible') > 0, (acteur('w').activeEffects ?? []).some((e) => e.grantedTrait?.id === 'demoniaque')];
    };
    expect([forme(TRAIT.id), forme(MORSURE.id)]).toEqual([[true, true], [false, false]]);
  });
});

describe('la Torsion d’un pacte (TOS 28 l.14)', () => {
  it('inflige une Mineure à l’adversaire que le lanceur désigne', () => {
    combat(['c']);
    jeter(15);
    prendre('torsion');
    g().jetValider('cascade');
    const vues = draineEtapes(g, 40, undefined, (e) => (e.options?.some((o) => o.key === 'cible') ? 'cible' : undefined));
    expect(vues.flatMap((e) => (e.incantationImparfaite ? [[e.incantationImparfaite.severity, e.incantationImparfaite.casterId]] : []))).toEqual([['mineure', 'cible']]);
  });
});

describe('ce que le pacte épargne au lanceur (TOS 27 l.13, l.33 ; TOS 28 l.12)', () => {
  /** Le 8 des unités : 1 Point, puis une Majeure à 2 Points. */
  const auHuit = (sort: string, ...options: string[]) => {
    combat(['a']);
    jeter(8, sort);
    prendre(...options);
    g().jetValider('cascade');
    const majeures = tables().filter((x) => x === 'majeure').length;
    draineCascade(g);
    return [majeures, acteur('w').corruption ?? 0];
  };
  it('rien sans option ; ses Points sur le dé d’abord, la rangée ensuite ; tout par le Siphon', () => {
    expect([auHuit(TRAIT.id), auHuit(TRAIT.id, 'garde'), auHuit(TRAIT.id, 'rempart'), auHuit(TRAIT.id, 'siphon')]).toEqual([[1, 3], [1, 2], [1, 0], [0, 0]]);
  });
  it('le Siphon d’un Sort qui n’a pas blessé n’épargne rien : il se juge après la touche', () => {
    expect(auHuit(MORSURE.id, 'siphon')).toEqual([1, 3]);
  });
});
