/**
 * Les chances d'un jet en vue (`chancesEnVue`) : au cœur 5e, celles de l'emporter sur l'adversaire, comparées à ce que le flux réel rend
 * pour chacun des cent dés, celles que donnent l'Avantage de la Chance et la relance, et ce que le niveau de la partie en dit.
 * CRB 024 l.50-54, l.81-83 ; CRB 025 l.7-13
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { chancesDuCoupVise, chancesEnVue } from './chancesEnVue';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { MELEE, reluDans } from './combatDeTest.testkit';
import { combatDeLElan, herosDeLElan, DUEL_5E } from './elanDuDuel.testkit';
import type { Jeu } from './etat';
import { setEngaged } from '../engine/engagement';
import { type TestResult } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import type { Combatant } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { projeter } from '../hote/projection';
import { fenetreADessiner } from '../hote/gestes';
import { MINUTES_PER_DAY } from '../engine/clock';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { resolveOpposed } from '../engine/testOppose';
import { testScene } from '../scenes/scene.testkit';

const DES = Array.from({ length: 100 }, (_, i) => i + 1);

/** H, à 1 Point de Chance, son tour venu : E au contact, ou à `cases` de lui. */
function enMain(cases?: number): { b: Banc; vif: (c: 'H' | 'E') => Combatant } {
  const b = ouvrirLeBanc({ catalogue: DUEL_5E });
  b.getState().ensemencerLeTirage(3);
  const { H: [H], E: [E] } = combatDeLElan(b, testScene(), [herosDeLElan()], 1);
  const vif = (c: 'H' | 'E') => reluDans(b.getState, c === 'H' ? H : E);
  const order = [H.id, E.id];
  b.setState({ battle: { ...b.getState().battle!, order, baseOrder: order, turn: 0 } });
  vif('H').fortune = 1;
  vif('H').weapons = [MELEE];
  if (cases === undefined) setEngaged(vif('H'), vif('E'));
  else vif('E').pos = { x: vif('H').pos!.x + cases, y: vif('H').pos!.y };
  return { b, vif };
}

/** H sur le point de frapper E au contact. */
function frappe(achete = false): ReturnType<typeof enMain> {
  const { b, vif } = enMain();
  const { id } = vif('E');
  cliquerSurLeCombattant(b.getState, id, { confirm: true });
  expect(attaqueEnCours(b.getState())?.targetId, 'prémisse : l’attaque de E').toBe(id);
  if (achete) b.getState().jetGagnerUnAvantage('cascade', idDeLAttaque(b.getState()));
  return { b, vif };
}

/** L'attaque jouée aux dés `a` pour H et `d` pour E. */
function jouee(a: number, d: number, achete = false) {
  const f = frappe(achete);
  imposerLesD100(a, d);
  lancerLAttaque(f.b.getState());
  return { ...f, r: attaqueEnCours(f.b.getState())!.result! };
}

/** La part, en pour cent, des dix mille paires de dés que H emporte, chaque camp au Test que le flux réel lui rend pour chaque dé. */
function emporteAuFlux(achete: boolean): number {
  const jets = DES.map((de) => jouee(de, de, achete).r);
  const policy = getTestPolicy(DUEL_5E);
  const lu = (d: object): TestResult => d as TestResult;
  return Math.round(jets.reduce((n, { attackerDetail: a }) => n + jets.filter(({ defenderDetail: d }) => resolveOpposed(lu(a!), lu(d!), policy).attackerWins).length, 0) / 100);
}

const reglage = (chancesAdverses?: 'toujours' | 'dejaVu' | 'jamais') =>
  ({ reglageDuTour: { duree: MINUTES_PER_DAY, rencontre: 'rencontre', rencontres: 'jouees', ...(chancesAdverses ? { chancesAdverses } : {}) } }) as Partial<Jeu>;

describe('les chances de l’emporter (CRB 024 l.81-83)', () => {
  it('avant le dé, ce sont celles que le flux réel rend sur toutes les paires de dés, sans puis avec l’Avantage de la Chance', () => {
    const c = chancesEnVue(frappe().b.getState())!;
    expect([c.jet!.emporter, c.avantage!.emporter, c.relance]).toEqual([emporteAuFlux(false), emporteAuFlux(true), null]);
    expect(c.avantage!.emporter!).toBeGreaterThan(c.jet!.emporter!);
    expect(chancesEnVue(frappe(true).b.getState())!.jet!.emporter, 'l’Avantage acheté compte aussitôt').toBe(c.avantage!.emporter);
  });
  it('le dé tombé, celles de la relance contre le dé adverse tel qu’il est', () => {
    const dit = chancesEnVue(jouee(72, 20).b.getState())!;
    const gagnes = DES.filter((de) => {
      const { b } = jouee(72, 20);
      imposerLesD100(de);
      b.getState().jetRelancer('cascade', idDeLAttaque(b.getState()));
      return attaqueEnCours(b.getState())!.result!.hit;
    }).length;
    expect([dit.jet, dit.relance!.emporter]).toEqual([null, gagnes]);
    expect(gagnes).toBeGreaterThan(0);
  });
});

describe('avant la fenêtre, la cible visée', () => {
  it('au contact, dit les chances que dira sa fenêtre', () => {
    const { b, vif } = enMain();
    expect(chancesDuCoupVise(b.getState(), vif('E').id)).toEqual(chancesEnVue(frappe().b.getState())!.jet);
  });
  it('au bout d’une Charge, celles de sa fenêtre, l’élan gagné compris (LDB 15 l.35-37)', () => {
    const { b, vif } = enMain(2), { id } = vif('E');
    cliquerSurLeCombattant(b.getState, id, { intentionId: 'charge' });
    expect(b.getState().battle!.preview, 'prémisse : l’aperçu d’une Charge').toMatchObject({ kind: 'charge', adv: 1 });
    const vise = chancesDuCoupVise(b.getState(), id)!;
    cliquerSurLeCombattant(b.getState, id, { intentionId: 'charge' });
    b.reprendreLesEnAttente();
    expect(vise).toEqual(chancesEnVue(b.getState())!.jet);
    expect(vise.siennes).toBeGreaterThan(chancesEnVue(frappe().b.getState())!.jet!.siennes);
  });
});

describe('ce que le niveau de la partie en dit (`ReglageDuTour.chancesAdverses`)', () => {
  it.each([[undefined, true], ['toujours', true], ['dejaVu', false], ['jamais', false]] as const)('%s : les chances de l’emporter dites (%s), celles de son jet toujours', (regle, dites) => {
    const { b } = frappe();
    const { siennes } = chancesEnVue(b.getState())!.jet!;
    b.setState(reglage(regle));
    const { jet } = chancesEnVue(b.getState())!;
    expect([jet!.siennes, jet!.oppose, jet!.emporter !== null]).toEqual([siennes, true, dites]);
  });
  it('un adversaire que la bande a déjà vu se battre se compte, un autre non', () => {
    const { b, vif } = frappe();
    const s = b.getState(), groupe = s.compagnieDuGroupe, autre = { ...s.compagnies[0], id: 'rivale', label: 'Rivale', reserve: [{ heros: vif('E'), lieu: null }] };
    b.setState({ ...reglage('dejaVu'), compagnies: [...s.compagnies, autre] } as Partial<Jeu>);
    const camps = (...ids: string[]) => ids.map((id) => [{ id, label: id }]);
    const faits = (...ids: string[]) => ({ faitsDuTour: [
      { rang: 1, fait: { numero: 1, genre: 'rencontre', minute: 0, lieu: { id: 'l', label: 'L' }, camps: camps(...ids) } },
      { rang: 2, fait: { numero: 1, genre: 'issue', vainqueurs: null, origine: 1, lieu: { id: 'l', label: 'L' } } },
    ] }) as unknown as Partial<Jeu>;
    const dite = (...ids: string[]) => { b.setState(faits(...ids)); return chancesEnVue(b.getState())!.jet!.emporter !== null; };
    expect([dite(groupe, 'tierce'), dite('rivale', 'tierce'), dite(groupe, 'rivale')]).toEqual([false, false, true]);
  });
});

describe('ce que l’écran en écrit', () => {
  const ecran = (s: Jeu) => zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), null, null, []);
  const boutons = (s: Jeu) => ecran(s)['fenetre.gestes'].flatMap((e) => (e.type === 'bouton' ? [e.libelle] : []));
  const chances = (s: Jeu) => ecran(s)['fenetre.corps'].flatMap((e) => (e.type === 'jet' && e.chances ? [[e.chances.pourcent, e.chances.oppose]] : []));
  it('chaque dépense dit ce qu’elle donne et ce qu’elle coûte', () => {
    const avant = frappe().b.getState(), apres = jouee(72, 20).b.getState(), c = chancesEnVue(avant)!;
    expect(boutons(avant)).toContain(`Avantage · ${c.jet!.emporter} → ${c.avantage!.emporter} % · 1 Chance`);
    expect(boutons(apres)).toContain(`Relancer · ${chancesEnVue(apres)!.relance!.emporter} % · 1 Chance`);
  });
  it('face à un inconnu, les chances et les boutons sont ceux de son seul jet', () => {
    const { b } = frappe();
    const connu = chances(b.getState());
    b.setState(reglage('jamais'));
    const c = chancesEnVue(b.getState())!;
    expect([connu, chances(b.getState())]).toEqual([[[chancesEnVue(frappe().b.getState())!.jet!.emporter, 'connu']], [[c.jet!.siennes, 'inconnu']]]);
    expect(boutons(b.getState())).toContain(`Avantage · ${c.jet!.siennes} → ${c.avantage!.siennes} % · 1 Chance`);
  });
  it('chaque localisation dit les chances que son choix donne, celles de l’emporter ou, face à un inconnu, celles de son jet', () => {
    const { b } = frappe();
    const lieux = () => ecran(b.getState())['fenetre.reglages'].flatMap((e) => ((e.type === 'choix' || e.type === 'liste') && e.id.endsWith('#localisation') ? e.valeurs : []));
    const dits = () => lieux().map((x) => x.detail);
    const connus = dits();
    const poses = lieux().map(({ jeu }) => {
      const f = frappe().b;
      f.getState().jetRegler('cascade', 'localisation', ('args' in jeu ? jeu.args[2] : null) as string | null, idDeLAttaque(f.getState()));
      return chancesEnVue(f.getState())!.jet!;
    });
    expect(connus.length).toBeGreaterThan(1);
    expect(connus).toEqual(poses.map((c) => `${c.emporter} %`));
    b.setState(reglage('jamais'));
    expect(dits()).toEqual(poses.map((c) => `${c.siennes} %`));
    b.getState().jetGagnerUnAvantage('cascade', idDeLAttaque(b.getState()));
    expect(dits()[0], 'l’Avantage compte aux valeurs comme au jet').toBe(`${chancesEnVue(b.getState())!.jet!.siennes} %`);
  });
});
