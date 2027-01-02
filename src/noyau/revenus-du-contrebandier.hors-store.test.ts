/**
 * LES ÉVÉNEMENTS DE CONTREBANDE (MyEdO/game#7473) : avant ses Revenus, le héros dont la carrière porte `avantLesRevenus`
 * tire d'office la table qu'elle nomme ; la rangée pèse sur ces Revenus-là seuls, et l'interdit de la dernière tient à la
 * ville au-delà de l'intermède. Salzenmund 71 l.69, l.85-96
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, poseSansEffet } from './cascade.testkit';
import { clore, confirmerLeTestDuFlow, pratiquer, activiteOuverte, issueDActivite } from './interlude.testkit';
import { avecLaPosition } from './compagnies';
import { refusDeRevenus, revenusDeLaPeriode } from './verdictsDInterlude/revenus';
import { jouerLOpDIntermede } from './opsDIntermede';
import { seedBattleRng } from './battleRng';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { makeRNG } from '../engine/dice';
import { statusIncome } from '../engine/activities';
import { actorStatus } from '../engine/social';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { texteRedige } from '../hote/journal.testkit';
import { garanti } from '../lib/garanti';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { auxDes } from '../engine/dice.testkit';
import { testOuvert } from './testDeScene.testkit';
import { sourceDeRangee } from '../engine/types';

const VILLE = 'ville-de-fixture';
const [PORT, HALLE, AILLEURS] = [lieuDeTest('port-de-la-ville'), lieuDeTest('halle-de-la-ville'), lieuDeTest('bourg')];
const H = 'h';
const GRAINE = 11;

const ouvrir = (banc: Banc) => { banc.actions.ouvrirLInterlude(3); draineEtapes(banc.getState, 60, poseSansEffet); };
/** Un héros de carrière `careerId` au port d'une carte où le port et la halle font une ville, dans un interlude de trois
 *  semaines aux Événements sans effet. */
function monter({ careerId = 'contrebandier', brass = 1000, talents = [] as string[], evaluation = false } = {}): Banc {
  const heros = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: H, seed: 1, id: H }), fromBrass(brass), idsDeTest);
  heros.talents.push(...talents.map((talentId) => ({ id: talentId, times: 1 })));
  if (evaluation) heros.skills.push({ id: 'evaluation', characteristic: 'intelligence', advances: 5 });
  if (careerId.endsWith('-5e')) heros.progression = '5e';
  const banc = ouvrirLeBanc({ graine: 5, desFixes: true, etat: { party: [heros], screen: 'interlude', bank: [] } });
  const lieu = (id: typeof PORT, region?: string) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, ...(region ? { region: { id: region } } : {}) });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', regions: [{ id: VILLE, label: 'Ville', plan: { pos: { x: 0, y: 0 } } }], routes: [], places: [lieu(PORT, VILLE), lieu(HALLE, VILLE), lieu(AILLEURS)] } as never,
    ...avecLaPosition(s, { lieu: PORT }),
  }));
  ouvrir(banc);
  return banc;
}
const aller = (banc: Banc, lieu: typeof PORT) => banc.setState((s) => avecLaPosition(s, { lieu }));
const st = (banc: Banc) => banc.getState().interlude!.perHero[H];
const heros = (banc: Banc) => banc.getState().party[0];
const bourse = (banc: Banc) => toBrass(bourseOf(heros(banc)));
const pct = (banc: Banc) => revenusDeLaPeriode(banc.getState(), heros(banc)).pct;
const revenusDe = (banc: Banc) => (heros(banc).career?.endsWith('-5e') ? 'revenus-5e' : 'revenus');
const journal = (banc: Banc) => banc.getState().journal.map((e) => texteRedige(e));

/** Prend les Revenus : le d10 de contrebande posé sur `rangee`, tout autre dé sur `de`, le Test de la rangée tenu ou non
 *  (`reussi`), son choix tranché (`paye`). Rend le Test que la rangée a ouvert ; celui des Revenus reste à jouer. */
function tirer(banc: Banc, rangee: number, { reussi = true, paye = false, de = 4 } = {}) {
  pratiquer(banc.getState, H, revenusDe(banc));
  let test: { difficulte?: string } | undefined;
  let des = 0;
  for (let i = 0; i < 60 && !activiteOuverte(banc.getState()) && (banc.getState().pendingCascade || testOuvert(banc.getState())); i++) {
    const enCours = testOuvert(banc.getState());
    if (enCours) {
      test = { difficulte: enCours.difficulty };
      confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
    } else avanceEtapeCascade(banc.getState, (e) => (e.de && !e.de.result ? (des++ ? de : rangee) : undefined), () => (paye ? 'oui' : 'non'));
  }
  return test;
}
/** Confirme le Test de Revenus ouvert, réussi, le gain tiré à `graine` ; rend ce qu'il rapporte. */
function prendre(banc: Banc, graine = GRAINE): number {
  const avant = st(banc).revenueBrass;
  banc.setState((s) => issueDActivite(s, { roll: 5, success: verdictFixe(true), sl: drFixe(1) }));
  seedBattleRng(graine);
  banc.actions.jetValider('cascade');
  draineEtapes(banc.getState);
  return st(banc).revenueBrass - avant;
}
/** Les deux premiers gains du Statut du héros tirés à `graine`, sans modificateur. */
function gains(banc: Banc, graine = GRAINE): [number, number] {
  const { tier, standing } = actorStatus(heros(banc), catalogueDu(banc.getState()));
  const rng = makeRNG(graine);
  return [toBrass(statusIncome(tier, standing, auxDes(rng))), toBrass(statusIncome(tier, standing, auxDes(rng)))];
}

describe('les événements de contrebande pèsent sur les Revenus de la carrière', () => {
  it('2 : le gain croît de moitié, l’Activité est dépensée, et des Revenus suivants tirent leur propre rangée', () => {
    const banc = monter();
    const reste = st(banc).left;
    tirer(banc, 2);
    expect(activiteOuverte(banc.getState()), 'le Test de Revenus s’ouvre après le tirage').toMatchObject({ heroId: H, activityId: 'revenus' });
    const [base] = gains(banc);
    expect([prendre(banc), st(banc).left, st(banc).didRevenus]).toEqual([Math.floor(base * 1.5), reste - 1, true]);
    tirer(banc, 4);
    expect([pct(banc), prendre(banc)]).toEqual([-50, Math.floor(base * 0.5)]);
  });

  it('6 ratée : le gain doublé moins la part du parrain', () => {
    const banc = monter();
    expect(tirer(banc, 6, { reussi: false })).toMatchObject({ difficulte: 'complexe' });
    const [base] = gains(banc);
    expect(prendre(banc)).toBe(Math.floor(base * 0.8));
  });

  it('9 : le meilleur de deux tirages, dit au journal', () => {
    const banc = monter();
    tirer(banc, 9);
    const auSecond = garanti([1, 2, 3, 4, 5, 6, 7, 8].find((g) => gains(banc, g)[0] < gains(banc, g)[1]), '9', 'graine au second tirage plus haut');
    expect(prendre(banc, auSecond)).toBe(gains(banc, auSecond)[1]);
    expect(journal(banc).filter((l) => /plus haut/.test(l))).toHaveLength(1);
  });

  it('10 refusée : aucun gain ; ses Revenus fermés dans la ville à cet intermède et au suivant, ouverts dans une autre, où les prendre lève l’interdit', () => {
    const banc = monter();
    const avant = bourse(banc);
    tirer(banc, 10);
    expect([prendre(banc), st(banc).didRevenus, bourse(banc)]).toEqual([0, true, avant]);
    expect(refusDeRevenus(banc.getState(), H)).toEqual({ motif: 'revenusInterditsIci', qui: H });
    const sauvee = JSON.parse(sauverLeBanc(banc)) as { data: { party: { revenusInterditsAux?: unknown }[] } };
    const lue = (s: unknown) => lireSave(JSON.stringify(s), null, catalogueDu(banc.getState()));
    expect(typeof lue(sauvee)).toBe('object');
    sauvee.data.party[0].revenusInterditsAux = [3];
    expect(typeof lue(sauvee)).toBe('string');

    clore(banc);
    for (const ici of [PORT, HALLE]) {
      aller(banc, ici);
      if (!banc.getState().interlude) ouvrir(banc);
      pratiquer(banc.getState, H, 'revenus');
      expect([banc.getState().refus?.raison, banc.getState().pendingCascade, activiteOuverte(banc.getState())]).toEqual([{ motif: 'revenusInterditsIci', qui: H }, null, null]);
    }
    aller(banc, AILLEURS);
    tirer(banc, 2);
    expect(prendre(banc)).toBeGreaterThan(0);
    expect(heros(banc).revenusInterditsAux).toEqual([]);
  });

  it('10 payée : aucun gain, le pot-de-vin débité, la ville reste ouverte ; sans de quoi payer, elle se ferme', () => {
    const banc = monter();
    const avant = bourse(banc);
    tirer(banc, 10, { paye: true, de: 7 });
    expect([avant - bourse(banc), prendre(banc), refusDeRevenus(banc.getState(), H)]).toEqual([7 * 12, 0, null]);
    const fauche = monter({ brass: 0 });
    tirer(fauche, 10, { paye: true });
    expect([prendre(fauche), refusDeRevenus(fauche.getState(), H)?.motif]).toEqual([0, 'revenusInterditsIci']);
  });

  const EFFETS: [string, number, { reussi?: boolean; talents?: string[]; careerId?: string; evaluation?: boolean }, number, object | undefined][] = [
    ['1 tenue', 1, {}, 0, { difficulte: 'difficile' }],
    ['1 ratée', 1, { reussi: false }, -100, { difficulte: 'difficile' }],
    ['3 tenue', 3, {}, 0, { difficulte: 'difficile' }],
    ['3 ratée', 3, { reussi: false }, -100, { difficulte: 'difficile' }],
    ['4', 4, {}, -50, undefined],
    ['5', 5, {}, 0, undefined],
    ['6 tenue', 6, {}, 100, { difficulte: 'complexe' }],
    ['7 tenue', 7, {}, 100, { difficulte: 'accessible' }],
    ['7 tenue par un Négociateur', 7, { talents: ['negociateur'] }, 200, { difficulte: 'accessible' }],
    ['7 ratée', 7, { reussi: false }, 0, { difficulte: 'accessible' }],
    ['8 tenue', 8, { evaluation: true }, 0, { difficulte: 'difficile' }],
    ['8 ratée', 8, { evaluation: true, reussi: false }, -100, { difficulte: 'difficile' }],
    ['8 sans la Compétence d’Évaluation, qui ne se tente pas', 8, {}, -100, undefined],
    ['2 en 5e', 2, { careerId: 'contrebandier-5e' }, 50, undefined],
  ];
  it.each(EFFETS)('%s', (_titre, rangee, { reussi, ...m }, attendu, test) => {
    const banc = monter(m);
    const vu = tirer(banc, rangee, { reussi });
    expect(activiteOuverte(banc.getState())?.heroId, 'le Test de Revenus s’ouvre').toBe(H);
    expect(pct(banc)).toBe(attendu);
    if (test) expect(vu).toMatchObject(test);
    else expect(vu).toBeUndefined();
  });

  it('5 : les couronnes trouvées sont versées à la reprise de l’aventure, en plus du gain', () => {
    const [trouve, temoin] = [monter(), monter()];
    tirer(trouve, 5);
    tirer(temoin, 1);
    expect([prendre(trouve), bourse(trouve)]).toEqual([prendre(temoin), bourse(temoin)]);
    for (const banc of [trouve, temoin]) clore(banc);
    const enPlus = (bourse(trouve) - bourse(temoin)) / 240;
    expect([Number.isInteger(enPlus), enPlus >= 1 && enPlus <= 10]).toEqual([true, true]);
  });

  it('1 ratée sous un bonus de la période : rien ne relève un gain annulé, et le journal garde les deux', () => {
    const banc = monter();
    jouerLOpDIntermede(banc.getState, banc.setState, { op: 'revenusDIntermede', pct: 100, classes: ['riverains'] } as never, [H], { source: sourceDeRangee('flowing-profit') });
    expect(pct(banc)).toBe(100);
    tirer(banc, 1, { reussi: false });
    expect(prendre(banc)).toBe(0);
    expect(journal(banc).filter((l) => /Revenus [+−-]\s?100/.test(l))).toHaveLength(2);
    expect(pct(banc), 'le bonus de la période reste').toBe(100);
  });
});

describe('le tirage', () => {
  it('un héros d’une autre carrière ne tire rien', () => {
    const banc = monter({ careerId: 'soldat' });
    pratiquer(banc.getState, H, 'revenus');
    expect([banc.getState().pendingCascade?.participants.length, activiteOuverte(banc.getState())?.heroId]).toEqual([1, H]);
  });

  it('ne se rejoue pas : pratiquer de nouveau est refusé tant que le tirage, son Test ou celui des Revenus est ouvert', () => {
    const banc = monter();
    const refuse = (quand: string) => {
      const avant = JSON.stringify([banc.getState().pendingCascade, testOuvert(banc.getState()), activiteOuverte(banc.getState()), st(banc).modificateurs]);
      pratiquer(banc.getState, H, 'revenus');
      expect(JSON.stringify([banc.getState().pendingCascade, testOuvert(banc.getState()), activiteOuverte(banc.getState()), st(banc).modificateurs]), quand).toBe(avant);
    };
    pratiquer(banc.getState, H, 'revenus');
    refuse('le dé ouvert');
    let premier = true;
    while (banc.getState().pendingCascade && !testOuvert(banc.getState())) {
      avanceEtapeCascade(banc.getState, (e) => (e.de && premier ? (premier = false, 6) : undefined));
    }
    expect(testOuvert(banc.getState()), 'témoin : le Test de la rangée est ouvert').toBeTruthy();
    refuse('le Test de la rangée ouvert');
    confirmerLeTestDuFlow(banc, true, 1);
    expect(activiteOuverte(banc.getState())?.heroId).toBe(H);
    refuse('le Test de Revenus ouvert');
    expect(pct(banc)).toBe(100);
  });

  it('refusés, les Revenus ne tirent rien', () => {
    const banc = monter();
    jouerLOpDIntermede(banc.getState, banc.setState, { op: 'revenusInterdits' }, [H]);
    pratiquer(banc.getState, H, 'revenus');
    expect([banc.getState().pendingCascade, activiteOuverte(banc.getState()), banc.getState().refus?.raison.motif]).toEqual([null, null, 'incomeBlocked']);
  });
});
