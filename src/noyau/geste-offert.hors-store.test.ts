/**
 * LE GESTE OFFERT PAR UN EFFET : ce que le porteur joue à son gré tant que l'effet dure (op `gesteOffert`), offert,
 * refusé et joué par le même verdict, hors combat comme en combat. Produit de fixture. MSRC 10 l.113
 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { testStatePenalty } from '../engine/porteeDUnTest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { testScene } from '../scenes/scene.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { combatReduit, donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { humanizeRefus } from './codex/refus';
import { formatImperial } from '../engine/clock';
import { touchActors } from './combatOrParty';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const feuille = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', ops } });
const DR = (value: number) => ({ kind: 'slThreshold', op: '>=', value }) as const;

const GALE = 'gale-de-test';
const DIFFERE = 'gale-differee-de-test';
const LIBELLE = 'Gale de la fixture';
/** −20 à tous les Tests ; à 2 DR la source se suspend, à 1 DR le malus s'allège de 10, chacun 10 minutes. */
const DEMANGE: GameOp[] = [
  { op: 'testMod', amount: -20 },
  { op: 'gesteOffert', minutes: 10, flow: {
    kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire', label: LIBELLE },
    reussite: { kind: 'si', condition: DR(2), alors: feuille({ op: 'suspendreLObjet', origine: { id: GALE } } as unknown as GameOp),
      sinon: { kind: 'si', condition: DR(1), alors: feuille({ op: 'testMod', amount: 10, effet: 'demangeaison-attenuee' } as GameOp) } },
    echec: { kind: 'sequence', etapes: [] },
  } } as GameOp,
];

const CAT: Catalogue = (() => {
  const livre = livreDe(catalogueDuBanc());
  const objet = (id: string, reste: Partial<Objet>): Objet => ({
    id, type: 'trappings', label: LIBELLE, accord: 'feminin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, ...reste,
  } as Objet);
  return catalogueDeTest({
    ...livre,
    'trappings.json': [...(livre['trappings.json'] ?? []),
      objet(GALE, { consumableDuration: { minutes: 45 }, consumable: feuille(...DEMANGE) as Objet['consumable'] }),
      objet(DIFFERE, { consumable: feuille({ op: 'delayed', afterMinutes: { dice: { n: 1, sides: 10 } }, forMinutes: { dice: { n: 2, sides: 10, plus: 40 } }, ops: DEMANGE } as GameOp) as Objet['consumable'] }),
    ],
  });
})();
const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] };
const SOURCE = `trappings/${GALE}`;
const porte = (id: string, uid: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid });
const bancDe = (): Banc => ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true, etat: { party: [combattantDeTest({
  id: 'h', label: 'H', camp: 'groupe', items: [porte(GALE, 'g'), porte(DIFFERE, 'd')], characteristics: { 'force-mentale': 70 }, // cible 50 sous la gêne, dont le malus pèse sur ce Test aussi
})] } });
const h = (banc: Banc) => banc.getState().party[0];
const malus = (c: Combatant): number => testStatePenalty(c, undefined, {}, CAT);
/** Le Test ouvert de scène tombe à `roll`. */
const jouerLeTest = (banc: Banc, roll: number): void => {
  banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
  banc.getState().jetImposerLeResultat('cascade', roll, idDuTest(banc.getState()));
  banc.getState().jetValider('cascade');
};
const offreDe = (banc: Banc) => offresDesGestesOfferts(banc.getState(), 'h')[0];
const demange = (): Banc => { const banc = bancDe(); banc.actions.utiliserLObjet('g'); return banc; };
const seRemettre = (banc: Banc, roll: number): void => { banc.actions.jouerLeGesteOffert('h', SOURCE); jouerLeTest(banc, roll); };

describe('le Test pour s’en remettre, hors combat (MSRC 10 l.113)', () => {
  it.each([
    ['2 DR : la gêne disparaît', 35, 0],
    ['1 DR : elle s’allège de 10', 45, -10],
    ['0 DR : rien', 50, -20],
    ['échec : rien', 90, -20],
  ])('%s, dix minutes, puis tout revient', (_cas, roll, pendant) => {
    const banc = demange();
    expect(malus(h(banc))).toBe(-20);
    seRemettre(banc, roll);
    expect(malus(h(banc))).toBe(pendant);
    banc.getState().avancerLeTemps(9);
    expect(malus(h(banc)), 'à la neuvième minute').toBe(pendant);
    banc.getState().avancerLeTemps(1);
    expect(malus(h(banc)), 'à la dixième').toBe(-20);
    banc.getState().avancerLeTemps(35);
    expect([malus(h(banc)), h(banc).activeEffects ?? []], 'l’effet fini n’en laisse rien').toEqual([0, []]);
  });

  it('un allègement ne survit pas à l’effet : à quatre minutes de la fin, le bonus tient quatre minutes', () => {
    const banc = demange();
    banc.getState().avancerLeTemps(41);
    seRemettre(banc, 45);
    expect(malus(h(banc))).toBe(-10);
    banc.getState().avancerLeTemps(4);
    expect([malus(h(banc)), h(banc).activeEffects ?? []]).toEqual([0, []]);
  });

  it.each([['2 DR', 35], ['1 DR', 45], ['0 DR', 50], ['échec', 90]])('un Test résolu à %s ferme le geste dix minutes, à la même raison à l’offre et au verbe, puis le rouvre', (_cas, roll) => {
    const banc = demange();
    seRemettre(banc, roll);
    const refus = { motif: 'gesteOffertFerme', rouvre: banc.getState().gameTime + 10 };
    banc.getState().avancerLeTemps(9);
    expect(offreDe(banc)?.refus).toEqual(refus);
    const avant = malus(h(banc));
    expect(ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert('h', SOURCE)).refus).toEqual(refus);
    expect([testOuvert(banc.getState()), malus(h(banc))]).toEqual([null, avant]);
    banc.getState().avancerLeTemps(1);
    expect(offreDe(banc)?.refus).toBeNull();
    seRemettre(banc, 35);
    expect(malus(h(banc))).toBe(0);
  });

  it('un Test ouvert ne ferme rien : seul son résultat le fait', () => {
    const banc = demange();
    banc.actions.jouerLeGesteOffert('h', SOURCE);
    expect(offreDe(banc)?.refus).toBeNull();
    jouerLeTest(banc, 90);
    expect(offreDe(banc)?.refus).toMatchObject({ motif: 'gesteOffertFerme' });
  });

  it('une seconde dose ne rouvre pas le geste, et la fin de l’effet emporte sa fermeture', () => {
    const banc = demange();
    seRemettre(banc, 90);
    applyOps(h(banc), DEMANGE, { idNeuf: idsDeTest, auteurId: null, now: banc.getState().gameTime, defaultUntilTime: banc.getState().gameTime + 60, label: LIBELLE, source: { kind: 'objet', id: GALE }, catalogue: CAT });
    expect(offreDe(banc)?.refus).toMatchObject({ motif: 'gesteOffertFerme' });
    banc.getState().avancerLeTemps(60);
    expect([offresDesGestesOfferts(banc.getState(), 'h'), h(banc).activeEffects ?? []]).toEqual([[], []]);
  });

  it('le refus dit l’heure de réouverture', () => {
    const banc = demange();
    seRemettre(banc, 90);
    const { gameTime } = banc.getState();
    expect(humanizeRefus({ motif: 'gesteOffertFerme', rouvre: gameTime + 10 }, CAT)).toContain(formatImperial(gameTime + 10, CAT));
  });

  it.each([['2 DR', 35, 0], ['échec', 90, -20]])('ouvrir, sauver, charger, jeter à %s : le Test repris pose et ferme', (_cas, roll, attendu) => {
    const banc = demange();
    banc.actions.jouerLeGesteOffert('h', SOURCE);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(offreDe(banc)?.refus).toBeNull();
    jouerLeTest(banc, roll);
    expect(malus(h(banc))).toBe(attendu);
    const fermee = { motif: 'gesteOffertFerme', rouvre: banc.getState().gameTime + 10 };
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(offreDe(banc)?.refus).toEqual(fermee);
    banc.getState().avancerLeTemps(10);
    expect([malus(h(banc)), offreDe(banc)?.refus]).toEqual([-20, null]);
  });

  it('offert tant que la gêne agit, refusé pendant la fenêtre du Test, absent sans effet : l’offre et le verbe disent la même raison', () => {
    const banc = bancDe();
    expect(offresDesGestesOfferts(banc.getState(), 'h')).toEqual([]);
    expect(ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert('h', SOURCE)).refus).toEqual({ motif: 'effetSansGesteOffert' });
    banc.actions.utiliserLObjet('g');
    expect(offresDesGestesOfferts(banc.getState(), 'h')).toEqual([{ id: SOURCE, ref: { category: 'trappings', id: GALE }, libelle: LIBELLE, geste: { verbe: 'jouerLeGesteOffert', args: ['h', SOURCE] }, refus: null }]);
    seRemettre(banc, 35);
    const refus = { motif: 'gesteOffertFerme', rouvre: banc.getState().gameTime + 10 };
    expect(offresDesGestesOfferts(banc.getState(), 'h')[0].refus).toEqual(refus);
    expect(ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert('h', SOURCE)).refus).toEqual(refus);
    expect(testOuvert(banc.getState())).toBeNull();
  });

  it('la suspension et le geste survivent à la sauvegarde, et tombent à leur heure', () => {
    const banc = demange();
    seRemettre(banc, 35);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(malus(h(banc))).toBe(0);
    banc.getState().avancerLeTemps(10);
    expect([malus(h(banc)), offresDesGestesOfferts(banc.getState(), 'h')[0].refus]).toEqual([-20, null]);
  });

  it('le délai et la durée d’un effet différé tombent à la porte, l’un après l’autre', () => {
    const banc = bancDe();
    banc.actions.utiliserLObjet('d');
    const des = [7, 5];
    expect(draineEtapes(banc.getState, 10, () => des.shift()!).map((e) => [e.kind, e.de?.spec])).toEqual([
      ['operationsDe', { n: 1, sides: 10 }], ['operationsDe', { n: 2, sides: 10, plus: 40 }],
    ]);
    banc.getState().avancerLeTemps(6);
    expect(malus(h(banc))).toBe(0);
    banc.getState().avancerLeTemps(1);
    expect(malus(h(banc))).toBe(-20);
    banc.getState().avancerLeTemps(44);
    expect(malus(h(banc))).toBe(-20);
    banc.getState().avancerLeTemps(1);
    expect(malus(h(banc))).toBe(0);
  });
});

describe('le Test pour s’en remettre, en combat', () => {
  const enCombat = () => {
    const banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true });
    const { H: [H] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
    applyOps(H, DEMANGE, { idNeuf: idsDeTest, auteurId: null, now: banc.getState().gameTime, defaultUntilTime: banc.getState().gameTime + 45, label: LIBELLE, source: { kind: 'objet', id: GALE }, catalogue: CAT });
    H.characteristics['force-mentale'] = 80;
    banc.setState(touchActors(banc.getState()));
    const vif = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    const offre = () => {
      const s = banc.getState();
      return offresDeLActif({ active: vif(), battle: s.battle!, scene: s.scene, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'geste-offert');
    };
    return { banc, id: H.id, vif, offre };
  };

  it('l’offre porte la source, le geste prend l’Action, la réussite suspend, et l’heure rend la gêne', () => {
    const { banc, id, vif, offre } = enCombat();
    expect(offre()).toMatchObject({ geste: { verbe: 'jouerLeGesteOffert', args: [id, SOURCE] }, gate: { ok: true } });
    const avant = malus(vif());
    banc.actions.jouerLeGesteOffert(id, SOURCE);
    expect(banc.getState().battle!.acted, 'l’Action est prise').toBe(true);
    draineEtapes(banc.getState, 5, () => 11);
    expect(malus(vif()) - avant).toBe(20);
    donnerUnTourNeuf(banc, id);
    expect(offre()!.gate).toMatchObject({ ok: false, reason: { motif: 'gesteOffertFerme' } });
    banc.getState().avancerLeTemps(10);
    expect(malus(vif())).toBe(avant);
    expect(offre()!.gate.ok).toBe(true);
  });

  it('l’Action dépensée ferme l’offre et le verbe à la même raison', () => {
    const { banc, id, offre } = enCombat();
    banc.setState({ battle: { ...banc.getState().battle!, acted: true } });
    const refus = offre()!.gate.reason;
    expect(refus).toBeDefined();
    expect(ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert(id, SOURCE)).refus).toEqual(refus);
  });

  it('ouvrir, sauver, charger, jeter : le Test repris suspend et ferme le geste', () => {
    const { banc, id, vif, offre } = enCombat();
    const avant = malus(vif());
    banc.actions.jouerLeGesteOffert(id, SOURCE);
    const rouvre = banc.getState().gameTime + 10;
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    draineEtapes(banc.getState, 5, () => 11);
    expect(malus(vif()) - avant).toBe(20);
    donnerUnTourNeuf(banc, id);
    expect(offre()!.gate.reason).toEqual({ motif: 'gesteOffertFerme', rouvre });
  });

  it('la visée tombe avec l’Action prise pour s’en remettre, comme avec toute autre, et tient après Viser (LDB 14 l.61)', () => {
    const { banc, id, vif } = enCombat();
    const viser = () => { donnerUnTourNeuf(banc, id); vif().weapons = [ARC]; banc.actions.prendreLaVisee(); };
    viser();
    donnerUnTourNeuf(banc, id);
    expect(vif().aiming, 'la visée passe au tour suivant').toBe(true);
    banc.actions.jouerLeGesteOffert(id, SOURCE);
    expect(vif().aiming).toBe(false);
    draineEtapes(banc.getState, 5, () => 90);
    viser();
    donnerUnTourNeuf(banc, id);
    banc.actions.prendreLaDefensive();
    expect(vif().aiming).toBe(false);
  });
});
