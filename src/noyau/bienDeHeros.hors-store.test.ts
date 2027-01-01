/**
 * LE BIEN D'UN HÉROS, une sorte d'établissement `bienDeHeros` (MyEdO/game#5482, lot A) : le bâtir sans Test dans une ville
 * où il n'en tient pas, le développer contre un Test et le coût du niveau suivant, l'entretenir d'un interlude à l'autre
 * par l'Activité que nomme sa sorte sous peine d'un niveau, le perdre à son premier niveau ; et ce qu'il donne à la
 * prochaine aventure : une somme versée à la clôture, un effet déclenché qui se lève quand il sert. Sorte, Activités,
 * carte et héros DÉCLARÉS par la suite. DSLF 058 l.5-7 ; DSLF 059 l.5-45
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { clore, confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { devisDeCloture } from './verdictsDInterlude/cloture';
import { interludeEnVue } from './interludeEnVue';
import { refusDuChoix } from './choixDeFenetre';
import { placeServices } from './worldMap';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import type { Tenant } from '../data/schemas/grammaire/faction';
import { testScene } from '../scenes/scene.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { testOuvert } from './testDeScene.testkit';

const REPAIRE = 'repaire-de-fixture';
const FONDER = 'fonder-de-fixture';
const AGRANDIR = 'agrandir-de-fixture';
const TENIR = 'tenir-de-fixture';
const BOSS = 'boss';
const AUTRE = 'autre';
const TAUDIS = lieuDeTest('taudis');
const PORT = lieuDeTest('port-de-la-ville');
const CAMPAGNE = lieuDeTest('campagne');
const VILLE = 'ville-de-test';
const BIEN = etablissementDeTest('repaire-du-boss');
const COUTS = [100, 200, 300];
/** La somme que verse le repaire à la prochaine aventure, sous son niveau 2 et à partir de lui. */
const GAINS = [7, 70];
const TEST = { skill: { id: 'commandement' }, difficulty: 'intermediaire' };
const source = { book: 'deft-steps-light-fingers', page: 58 };
const ops = (on: 'heros' | 'target', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const RIEN = { kind: 'sequence', etapes: [] };
const tenu = (niveau?: number) => ({ kind: 'etablissements', sortes: [REPAIRE], min: 1, duHeros: true, ...(niveau ? { niveau } : {}) });
const verse = (brass: number) => ops('heros', { op: 'money', montant: { brass }, pourLaProchaineAventure: 'pendant' });
const activite = (id: string, flow: object, when: object) => ({ type: 'activities', id, label: id, contexts: ['interlude'], source, temps: { activites: 1 }, flow, when, refus: { texte: `Refus ${id}` } });
/** L'appel promis à la prochaine aventure : offert au début d'un combat dans la ville du repaire, il se lève une fois pris. */
const APPEL = { op: 'effetsDeclenches', effet: 'gros-bras', pourLaProchaineAventure: 'pendant', effects: [{ trigger: 'onCombatStart', on: 'soi', flow: { kind: 'si', condition: tenu(), alors: { kind: 'choix', invite: 'Appeler ?', options: [{ id: 'oui', label: 'Oui', flow: ops('target', { op: 'condition', id: { id: 'extenue' } }, { op: 'leverLEffetDurable', effet: 'gros-bras' }) }, { id: 'non', label: 'Non', flow: RIEN }] } } }] };
const CATALOGUE = catalogueAvec({
  'lieux-services.json': [{ id: REPAIRE, type: 'lieux-services', label: 'Repaire de fixture', icon: 'objet/dague', source,
    niveaux: COUTS.map((brass) => ({ price: { montant: { brass }, payeur: 'heros' }, source })), bienDeHeros: true, entretien: [TENIR] } as never],
  'activities.json': [
    activite(FONDER, { kind: 'effet', effet: { type: 'batir', sortes: [REPAIRE] } }, { kind: 'not', of: tenu() }),
    activite(AGRANDIR, { kind: 'test', test: TEST, reussite: { kind: 'effet', effet: { type: 'developper', sorte: { id: REPAIRE } } }, echec: RIEN }, tenu()),
    activite(TENIR, { kind: 'test', test: TEST, echec: ops('heros', { op: 'niveauPerdu', sorte: { id: REPAIRE } }), reussite: { kind: 'choix', invite: 'Appel ou somme ?', options: [{ id: 'oui', label: 'Oui', flow: ops('heros', APPEL) }, { id: 'non', label: 'Non', flow: { kind: 'si', condition: tenu(2), alors: verse(GAINS[1]), sinon: verse(GAINS[0]) } }] } }, tenu()),
  ] as never,
}); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const SORTE = idDeFixtureSousCatalogue('serviceDeLieu', REPAIRE, undefined, CATALOGUE);

const heros = (id: string, brass: number) => withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe' }), fromBrass(brass), idsDeTest);

/** Le Boss et un autre héros au lieu `ici`, trois lieux dont deux quartiers d'une même ville, un repaire de niveau
 *  `niveau` au Boss (aucun à 0) dans les taudis, et un interlude de `semaines` semaines ouvert, ses Événements tirés sans effet. */
function monter({ niveau = 0, ici = TAUDIS, brass = 30000, semaines = 3, tenant = { heros: { id: BOSS } } }: { niveau?: number; ici?: typeof TAUDIS; brass?: number; semaines?: number; tenant?: Tenant } = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 3, desFixes: true, etat: { party: [heros(BOSS, brass), heros(AUTRE, 30000)] } });
  const lieu = (id: typeof TAUDIS, region?: string) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, ...(region ? { region: { id: region } } : {}) });
  banc.setState((s) => ({
    worldMap: {
      id: 'w', label: 'W', routes: [], regions: [{ id: VILLE, label: 'Ville', plan: { pos: { x: 0, y: 0 } } }],
      places: [
        { ...lieu(TAUDIS, VILLE), ...(niveau ? { services: [{ id: BIEN, kind: { id: REPAIRE }, niveau }] } : {}) },
        lieu(PORT, VILLE), lieu(CAMPAGNE),
      ],
    } as never,
    tenants: niveau ? { [cleDuNoeud({ lieu: TAUDIS, etablissement: BIEN })]: tenant } : {},
    ...avecLaPosition(s, { lieu: ici }),
    screen: 'interlude',
  }));
  banc.actions.ouvrirLInterlude(semaines);
  tirerSansEffet(banc.getState);
  return banc;
}
/** Les repaires de la carte : leur lieu et leur niveau. */
const repaires = (banc: Banc) => banc.getState().worldMap!.places.flatMap((p) => (p.services ?? []).filter((sv) => sv.kind.id === SORTE).map((sv) => [p.id, sv.niveau]));
const bourse = (banc: Banc, id = BOSS) => toBrass(bourseOf(banc.getState().party.find((h) => h.id === id)!));
const boss = (banc: Banc) => banc.getState().party.find((h) => h.id === BOSS)!;
const refus = (banc: Banc, activite: string, id = BOSS) => refusDuChoix(banc.getState(), 'interlude', 'activite', activite, id);
const fonder = (banc: Banc) => pratiquer(banc.getState, BOSS, FONDER, { batiment: SORTE });
/** Le Boss prend l'Activité `activite`, son Test réussi ou raté, et tranche les choix qui suivent par `cle`. */
function tenter(banc: Banc, activite: string, reussi: boolean, cle?: string): void {
  pratiquer(banc.getState, BOSS, activite);
  confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
  draineCascade(banc.getState, 50, undefined, () => cle);
}
const tenants = (banc: Banc) => Object.values(banc.getState().tenants);
const devis = (banc: Banc) => devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).entretiensManques.map((r) => r.lieu);
/** L'interlude clos, le groupe en combat au lieu `ici`, tranche l'appel promis par `cle` : le nombre d'appels offerts,
 *  l'effet joué, et l'appel que le Boss garde. */
function combattre(banc: Banc, ici: typeof TAUDIS, cle: 'oui' | 'non') {
  const { worldMap, tenants: tenus } = banc.getState();
  banc.actions.lancerLaScene(testScene());
  banc.setState((s) => ({ worldMap, tenants: tenus, ...avecLaPosition(s, { lieu: ici }) }));
  banc.actions.lancerLeCombat('enc-mutants');
  const offert = draineCascade(banc.getState, 50, undefined, (e) => (e.kind === 'choixDeclenche' ? cle : undefined)).filter((k) => k === 'choixDeclenche').length;
  const chef = banc.getState().battle!.combatants.find((c) => c.id === BOSS)!;
  return { offert, joue: hasCondition(chef, 'extenue'), garde: !!chef.activeEffects?.some((e) => e.effectId === 'gros-bras') };
}

beforeEach(() => resetSceneRegistry());

describe('le fonder', () => {
  it('coûte le niveau 1, sans Test : le héros qui le fonde le tient', () => {
    const banc = monter();
    fonder(banc);
    expect([repaires(banc), bourse(banc), tenants(banc)]).toEqual([[[TAUDIS, 1]], 30000 - COUTS[0], [{ heros: { id: BOSS } }]]);
  });

  it('une bourse trop courte le refuse', () => {
    const banc = monter({ brass: COUTS[0] - 1 });
    fonder(banc);
    expect([repaires(banc), bourse(banc)]).toEqual([[], COUTS[0] - 1]);
  });

  it('un seul par ville : refusé dans un autre quartier, ouvert au voisin et dans une autre ville', () => {
    expect([refus(monter({ niveau: 1, ici: PORT }), FONDER), refus(monter({ niveau: 1, ici: PORT }), FONDER, AUTRE), refus(monter({ niveau: 1, ici: CAMPAGNE }), FONDER)])
      .toEqual([{ motif: 'accesReserve', texte: `Refus ${FONDER}` }, null, null]);
  });
});

describe('le développer', () => {
  it.each([[true, 2], [false, 1]] as const)('Test réussi : %s, le coût du niveau 2 payé, le bien au niveau %i', (reussi, niveau) => {
    const banc = monter({ niveau: 1, ici: PORT });
    tenter(banc, AGRANDIR, reussi);
    expect([repaires(banc), bourse(banc)]).toEqual([[[TAUDIS, niveau]], 30000 - COUTS[1]]);
  });

  it('refusé hors de sa ville, à qui ne le tient pas, et sur une bourse trop courte', () => {
    expect([refus(monter({ niveau: 1, ici: CAMPAGNE }), AGRANDIR), refus(monter({ niveau: 1 }), AGRANDIR, AUTRE)]).toEqual([{ motif: 'accesReserve', texte: `Refus ${AGRANDIR}` }, { motif: 'accesReserve', texte: `Refus ${AGRANDIR}` }]);
    const pauvre = monter({ niveau: 2, brass: COUTS[2] - 1 });
    pratiquer(pauvre.getState, BOSS, AGRANDIR);
    expect([testOuvert(pauvre.getState()), bourse(pauvre)]).toEqual([null, COUTS[2] - 1]);
  });

  it('à son dernier niveau, ne se développe plus', () => {
    const banc = monter({ niveau: COUTS.length });
    pratiquer(banc.getState, BOSS, AGRANDIR);
    expect([testOuvert(banc.getState()), bourse(banc)]).toEqual([null, 30000]);
  });

  it('ne se développe par aucune offre de son lieu', () => {
    const banc = monter({ niveau: 1 });
    const s = banc.getState();
    expect(placeServices(s.worldMap!.places[0], undefined, s.catalogue).find((sv) => sv.id === BIEN)?.offres).toEqual([]);
  });
});

describe('l’entretenir', () => {
  it('sans son Activité, il perd un niveau à la clôture, que l’interlude annonce', () => {
    const banc = monter({ niveau: 2 });
    expect([devis(banc), interludeEnVue(banc.getState())?.entretiensManques.length]).toEqual([[TAUDIS], 1]);
    clore(banc);
    expect(repaires(banc)).toEqual([[TAUDIS, 1]]);
  });

  it('au niveau 1, il disparaît, son tenant avec lui', () => {
    const banc = monter({ niveau: 1 });
    clore(banc);
    expect([repaires(banc), tenants(banc)]).toEqual([[], []]);
  });

  it('son Test réussi, il garde son niveau ; raté, il en perd un seul', () => {
    const [tenu, rate] = [monter({ niveau: 3, ici: PORT }), monter({ niveau: 3 })];
    tenter(tenu, TENIR, true, 'non');
    tenter(rate, TENIR, false);
    expect([repaires(tenu), repaires(rate), devis(tenu), devis(rate)]).toEqual([[[TAUDIS, 3]], [[TAUDIS, 2]], [], []]);
    clore(tenu);
    clore(rate);
    expect([repaires(tenu), repaires(rate)]).toEqual([[[TAUDIS, 3]], [[TAUDIS, 2]]]);
  });

  it('l’interlude de sa fondation ne demande pas d’entretien', () => {
    const banc = monter({ semaines: 1 });
    fonder(banc);
    clore(banc);
    expect(repaires(banc)).toEqual([[TAUDIS, 1]]);
  });

  it('celui d’une autre ville n’est pas entretenu par celui qu’on fonde ici', () => {
    const banc = monter({ niveau: 2, ici: CAMPAGNE });
    fonder(banc);
    clore(banc);
    expect(repaires(banc)).toEqual([[TAUDIS, 1], [CAMPAGNE, 1]]);
  });

  it('un tenant mort ne le tient plus : il perd un niveau', () => {
    const banc = monter({ niveau: 2 });
    banc.setState((s) => ({ party: s.party.map((h) => (h.id === BOSS ? { ...h, dead: true } : h)) }));
    expect(devis(banc)).toEqual([TAUDIS]);
  });

  it('celui d’un autre tenant ne dépend pas de l’interlude du groupe', () => {
    expect(devis(monter({ niveau: 2, tenant: { pnj: { id: 'rival' } } as never }))).toEqual([]);
  });
});

describe('ce qu’il donne à la prochaine aventure', () => {
  it.each([[1, GAINS[0]], [2, GAINS[1]]])('au niveau %i, %i sous entrent en bourse après la clôture', (niveau, gain) => {
    const [sans, avec] = [monter({ niveau }), monter({ niveau })];
    tenter(sans, TENIR, true, 'oui');
    tenter(avec, TENIR, true, 'non');
    expect(bourse(avec)).toBe(bourse(sans));
    clore(sans);
    clore(avec);
    expect(bourse(avec) - bourse(sans)).toBe(gain);
  });

  it('son appel s’offre au début d’un combat dans sa ville, et se lève une fois pris', () => {
    const banc = monter({ niveau: 1 });
    tenter(banc, TENIR, true, 'oui');
    expect(boss(banc).activeEffects ?? []).toEqual([]);
    clore(banc);
    expect(boss(banc).activeEffects?.map((e) => [e.effectId, e.duration])).toEqual([['gros-bras', { scale: 'adventure' }]]);
    expect(combattre(banc, PORT, 'oui')).toEqual({ offert: 1, joue: true, garde: false });
  });

  it.each([['refusé, il reste à prendre', TAUDIS, 1], ['hors de la ville, rien ne s’offre', CAMPAGNE, 0]] as const)('%s', (_, ici, offert) => {
    const banc = monter({ niveau: 1 });
    tenter(banc, TENIR, true, 'oui');
    clore(banc);
    expect(combattre(banc, ici, 'non')).toEqual({ offert, joue: false, garde: true });
  });

  it('tenu deux fois, il ne donne qu’un appel', () => {
    const banc = monter({ niveau: 1 });
    tenter(banc, TENIR, true, 'oui');
    tenter(banc, TENIR, true, 'oui');
    clore(banc);
    expect(boss(banc).activeEffects?.filter((e) => e.effectId === 'gros-bras')).toHaveLength(1);
  });
});
