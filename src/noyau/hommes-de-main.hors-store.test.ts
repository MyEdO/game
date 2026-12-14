/**
 * Les Hommes de main (LDB 75 l.11, CRB 101 l.17 ; MyEdO/game#4907, lots B et C) : un héros placé se lie à un patron de
 * sa compagnie et de son siège, dont le siège le tient ensuite, réattribution comprise ; le lien se refuse hors de ces
 * cas, tombe quand le patron quitte sa place, survit au remplacement sous le même id, et revient de la sauvegarde.
 * L'Homme de main reçoit la moitié arrondie à l'inférieur de chaque gain de PX de son patron, et aucun gain direct.
 * Après le report d'une victoire, un Effet de scène vise le groupe engagé, jamais la réserve (#5649).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, capterLeJournal, capterLesEntrees, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { emplacementsDuGroupe, refusDAttribuerLeHeros, siegeDe, siegesOfferts } from './sieges';
import { refusDAffecterAuPatron } from './partyFlow';
import { intentAllowedFor, seatSlotsRemaining, siegesRequis } from './netOwnership';
import { chargerLaSave, lireSave, snapshotSave, type SaveGame } from './persistance/save';
import { initialNet } from './etat';
import { t } from '../i18n';
import { applyEffects, effectTargets, messageOpHorsDeSaCible, refusDOuvrirLeFlow, runFlow } from './combatEffects';
import { corruptionTarget } from './corruptionFlow';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { humanizeRefus } from './codex/humanize';
import { checkBattleOver } from './combatFlow';
import { membreParId } from './compagnies';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { flowFromEffects, testFlow } from './monde/flow';
import { lesDesA } from './battleRng.testkit';
import { testScene } from '../scenes/test-fixture';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { EffectOp } from '../engine/flowCore';
import type { Formula, GameOp } from '../engine/ops';
import type { EntreeDuJournal } from '../engine/journal';
import { modeleDe, type AxeDuHerosDeLaSeance } from '../engine/modeleDeProgression';
import { tableTotale } from '../lib/tableTotale';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { tableDIntermede, type evenementDuJet } from './verdictsDInterlude';
import { applyOps } from '../engine/ops';
import { COND, retirerLEtat } from '../engine/conditions';
import { constaterDeces } from '../engine/fortune';
import { battleRng } from './battleRng';
import type { Combatant } from '../engine/types';
import { participantsDuJet } from './rollSeam';

/** Un banc hôte à trois sièges d'un jeu qui tient une réserve, ses deux compagnies : `a`, `b`, `c` engagés au groupe (`a` et `b` au siège 1, `c`
 *  au siège 2), `r` dans la réserve des candidats, au siège 1. */
function table(): Banc {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4, tientUneReserve: true } });
  const { candidats } = deuxCompagnies(banc.getState);
  for (const id of ['a', 'b', 'c']) banc.getState().recruterLeHeros(engage(id));
  banc.getState().recruterLeHeros(engage('r'), candidats);
  banc.setState((s) => ({
    net: { ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Hôte', 1: 'Anna', 2: 'Bruno' }, slots: [1, 1, 2, 0], rangs: s.net.rangs, ownership: { a: 1, b: 1, c: 2, r: 1 } },
  }));
  return banc;
}

const patronDe = (banc: Banc, id: string) => placeDuHeros(banc.getState(), id)?.heros.patron;

describe('les Hommes de main', () => {
  it('le lien pose le patron ; le siège du patron tient l’Homme de main, à chaque lecteur, et le délier lui rend ce siège', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    const s = banc.getState();
    expect(patronDe(banc, 'b')).toBe('a');
    expect(s.net.ownership).not.toHaveProperty('b');
    expect(siegeDe(s, 'b')).toBe(1);
    expect(emplacementsDuGroupe(s).find((e) => e.heroId === 'b')?.proprietaire).toBe(1);
    expect(siegesOfferts(s).map((o) => o.id)).not.toContain('heros/b');
    expect(refusDAttribuerLeHeros(s.net, s.party, 'b', 2)).toBe(t('coop.assign.hommeDeMain'));

    banc.getState().affecterLeHerosAuSiege('a', 2);
    const apres = banc.getState();
    expect([siegeDe(apres, 'a'), siegeDe(apres, 'b')]).toEqual([2, 2]);
    expect(emplacementsDuGroupe(apres).find((e) => e.heroId === 'b')?.proprietaire).toBe(2);
    expect([seatSlotsRemaining(apres, 1), seatSlotsRemaining(apres, 2)]).toEqual([2, -2]);
    banc.setState((s2) => ecrireActeur(s2, ['a', 'c'], (h) => ({ ...h, dead: true })));
    expect(siegesRequis(banc.getState())).toEqual([0, 2]);

    banc.getState().affecterAuPatron('b', null);
    expect(patronDe(banc, 'b')).toBeUndefined();
    expect(banc.getState().net.ownership.b).toBe(2);
  });

  it('un Homme de main dépense au siège de son patron, et son siège d’avant le lien est refusé', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.getState().affecterLeHerosAuSiege('a', 2);
    const s = banc.getState();
    expect(intentAllowedFor(s, 2, 'acheterLaCaracteristique', ['b', 'ws'])).toBe(true);
    expect(intentAllowedFor(s, 1, 'acheterLaCaracteristique', ['b', 'ws'])).toBe(false);
    expect(intentAllowedFor(s, 2, 'affecterAuPatron', ['b', null])).toBe(true);
    expect(intentAllowedFor(s, 1, 'affecterAuPatron', ['b', null])).toBe(false);
  });

  it('le lien se refuse, et le dit : hors des places, soi-même, inchangé, profondeur, autre compagnie, autre siège, héros ou patron mort', () => {
    const banc = table();
    const journal = capterLeJournal(banc);
    banc.getState().affecterAuPatron('b', 'a');
    const refus: [string, string | null, string][] = [
      ['x', 'a', t('pf.hommeDeMain.horsDesPlaces')],
      ['b', 'x', t('pf.hommeDeMain.horsDesPlaces')],
      ['a', 'a', t('pf.hommeDeMain.soiMeme')],
      ['b', 'a', t('pf.hommeDeMain.dejaCePatron')],
      ['a', null, t('pf.hommeDeMain.sansPatron')],
      ['c', 'b', t('pf.hommeDeMain.patronLie')],
      ['a', 'c', t('pf.hommeDeMain.aDesHommesDeMain')],
      ['r', 'a', t('pf.hommeDeMain.autreCompagnie')],
      ['c', 'a', t('pf.hommeDeMain.autreSiege')],
    ];
    const refuser = (cas: [string, string | null, string][]) => {
      for (const [heros, patron, raison] of cas) {
        const avant = banc.getState();
        banc.getState().affecterAuPatron(heros, patron);
        expect([journal.length, banc.getState().refus?.texte], `${heros} → ${patron}`).toEqual([0, raison]);
        expect([banc.getState().party, banc.getState().compagnies, banc.getState().net]).toEqual([avant.party, avant.compagnies, avant.net]);
      }
    };
    refuser(refus);
    banc.getState().affecterAuPatron('b', null);
    banc.setState((s) => ({ ...ecrireActeur(s, 'c', (h) => ({ ...h, dead: true })), net: { ...s.net, ownership: { ...s.net.ownership, c: 1 } } }));
    refuser([
      ['c', 'a', t('pf.hommeDeMain.mort')],
      ['b', 'c', t('pf.hommeDeMain.patronMort')],
    ]);
  });

  it('un Homme de main mort se délie ; un patron mort garde ses Hommes de main', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.setState((s) => ecrireActeur(s, ['a', 'b'], (h) => ({ ...h, dead: true })));
    expect(patronDe(banc, 'b')).toBe('a');
    banc.getState().affecterAuPatron('b', null);
    expect(patronDe(banc, 'b')).toBeUndefined();
    expect(banc.getState().net.ownership.b).toBe(1);
  });

  it('le patron renvoyé laisse son Homme de main sans patron, au siège qu’il tenait', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.getState().affecterLeHerosAuSiege('a', 2);
    banc.setState({ net: { ...banc.getState().net, mySeat: 2 } });
    banc.getState().renvoyerLeHeros('a');
    expect(placeDuHeros(banc.getState(), 'a')).toBeUndefined();
    expect(patronDe(banc, 'b')).toBeUndefined();
    expect(banc.getState().net.ownership.b).toBe(2);
  });

  it('remplacer l’Homme de main sous le même id garde son patron ; remplacer le patron sous un autre id le délie, au siège qu’il tenait', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.setState({ net: { ...banc.getState().net, mySeat: 1 } });
    banc.getState().remplacerLeHeros('b', engage('b', 'Nouveau b'));
    expect(patronDe(banc, 'b')).toBe('a');
    expect(banc.getState().net.ownership).not.toHaveProperty('b');
    banc.getState().remplacerLeHeros('a', engage('z'));
    expect(patronDe(banc, 'b')).toBeUndefined();
    expect(banc.getState().net.ownership.b).toBe(1);
  });

  it('le lien ne se pose ni ne se retire en combat', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.setState({ battle: { over: false, combatants: [] } as never });
    for (const [heros, patron] of [['c', 'a'], ['b', null], ['x', 'a']] as const) {
      expect(refusDAffecterAuPatron(banc.getState(), heros, patron), `${heros} → ${patron}`).toBe(t('pf.partyInCombat'));
    }
    banc.getState().affecterAuPatron('b', null);
    expect(patronDe(banc, 'b')).toBe('a');
  });

  it('un héros lié ne change pas de compagnie, Homme de main ou patron', () => {
    const banc = table();
    const journal = capterLeJournal(banc);
    const { compagnies } = banc.getState();
    const [bande, candidats] = compagnies.map((c) => c.id);
    banc.getState().recruterLeHeros(engage('q'), candidats);
    banc.setState((s) => ({ net: { ...s.net, ownership: { ...s.net.ownership, q: 1 } } }));
    banc.getState().affecterAuPatron('q', 'r');
    expect(patronDe(banc, 'q')).toBe('r');
    const lignes = journal.length;
    for (const id of ['q', 'r']) {
      banc.getState().changerDeCompagnie(id, bande);
      expect([journal.length, banc.getState().refus?.texte], id).toEqual([lignes, t('pf.hommeDeMain.lie')]);
      expect(placeDuHeros(banc.getState(), id)).toMatchObject({ ou: 'reserve', compagnie: candidats });
    }
  });

  it('la sauvegarde garde le lien, et le siège de l’Homme de main y suit celui du patron', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-30T00:00:00Z')), null) as SaveGame;
    const { etat } = chargerLaSave(lue);
    expect(placeDuHeros(etat, 'b')?.heros.patron).toBe('a');
    const assis = { ...etat, net: { ...etat.net, ownership: { a: 2 } } };
    expect(siegeDe(assis, 'b')).toBe(2);
  });
});

/** Le banc de `table()`, `b` lié à son patron `a`. */
function lie(): Banc {
  const banc = table();
  banc.getState().affecterAuPatron('b', 'a');
  return banc;
}
/** Le banc de `lie()`, `b` mis en réserve par le siège qui le tient. */
function enReserve(): Banc {
  const banc = lie();
  banc.setState((s) => ({ net: { ...s.net, mySeat: 1 } }));
  banc.getState().mettreEnReserve('b');
  return banc;
}
const HEROS = ['a', 'b', 'c', 'r'];
const xpDe = (banc: Banc, id: string) => membreParId(banc.getState(), id)?.xp ?? 0;
/** Les PX gagnés par chaque héros de `table()` pendant `corps`. */
function gains(banc: Banc, corps: () => void): Record<string, number> {
  const avant = tableTotale(HEROS, (id) => xpDe(banc, id));
  corps();
  return tableTotale(HEROS, (id) => xpDe(banc, id) - avant[id]);
}
const pxA = (amount: Formula, cible: Pick<EffectOp, 'on' | 'heroId'> = { on: 'groupe' }): Effect => ({ type: 'ops', ...cible, ops: [{ op: 'px', amount }] } as Effect);
const gagner = (banc: Banc, ...effets: Effect[]) => applyEffects(banc.getState, banc.setState, effets);
/** Les faits `px` des entrées `e` : cible, valeur, nom, source. */
const faitsDePx = (e: readonly EntreeDuJournal[]) => e.flatMap((x) => (x.sorte === 'fait' && x.fait.genre === 'px' ? [[x.fait.cible, x.fait.valeur, x.nom, x.source]] : []));

/** Un combat réel sur la scène de test, ses ennemis posés morts : `checkBattleOver` le gagne. */
function enCombat(banc: Banc, onVictory?: Effect[]): void {
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants', onVictory ? flowFromEffects(onVictory) : undefined);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.kind === 'ennemi' ? { ...c, dead: true, traits: (c.traits ?? []).filter((x) => x.id !== 'corruption') } : c)) }, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [] }) as never);
}

describe('la moitié des PX du patron (lot C)', () => {
  it('chaque gain de N du patron rapporte ⌊N/2⌋ à son Homme de main ; un fait nommé par héros crédité, le patron puis lui', () => {
    const banc = lie();
    const entrees = capterLesEntrees(banc);
    expect(gains(banc, () => gagner(banc, pxA(25)))).toEqual({ a: 25, b: 12, c: 25, r: 0 });
    expect(faitsDePx(entrees)).toEqual([['a', 25, 'Héros a', undefined], ['b', 12, 'Héros b', undefined], ['c', 25, 'Héros c', undefined]]);
  });

  it('deux gains de 25 : 12 et 12, jamais la moitié du cumul', () => {
    const banc = lie();
    expect(gains(banc, () => { gagner(banc, pxA(25)); gagner(banc, pxA(25)); }).b).toBe(24);
  });

  it('l’Homme de main en réserve reçoit sa part', () => {
    const banc = enReserve();
    expect(placeDuHeros(banc.getState(), 'b')?.ou).toBe('reserve');
    expect(gains(banc, () => gagner(banc, pxA(25)))).toEqual({ a: 25, b: 12, c: 25, r: 0 });
  });

  it('un Homme de main mort ne reçoit rien, au groupe comme dans la file de combat', () => {
    const banc = lie();
    banc.setState((s) => ecrireActeur(s, 'b', (h) => ({ ...h, dead: true })));
    expect(gains(banc, () => gagner(banc, pxA(25)))).toMatchObject({ a: 25, b: 0 });
    const enJeu = lie();
    enCombat(enJeu);
    enJeu.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'b' ? { ...c, dead: true } : c)) } }) as never);
    expect(gains(enJeu, () => gagner(enJeu, pxA(25)))).toMatchObject({ a: 25, b: 0 });
  });

  it('un patron mort, ou hors des cibles, ne rapporte rien ; l’Homme de main visé seul non plus, sans fait', () => {
    const mort = lie();
    mort.setState((s) => ecrireActeur(s, 'a', (h) => ({ ...h, dead: true })));
    expect(gains(mort, () => gagner(mort, pxA(25)))).toEqual({ a: 0, b: 0, c: 25, r: 0 });
    const ailleurs = lie();
    expect(gains(ailleurs, () => gagner(ailleurs, pxA(25, { on: 'heros', heroId: 'c' })))).toEqual({ a: 0, b: 0, c: 25, r: 0 });
    const seul = lie();
    const entrees = capterLesEntrees(seul);
    expect(gains(seul, () => gagner(seul, pxA(25, { on: 'heros', heroId: 'b' })))).toEqual({ a: 0, b: 0, c: 0, r: 0 });
    expect(faitsDePx(entrees)).toEqual([]);
  });

  it('le barème se lit sur le patron : patron 4e, Homme de main 5e, `seance/bonne`', () => {
    const banc = lie();
    banc.setState((s) => ecrireActeur(s, 'b', (h) => ({ ...h, progression: '5e' })));
    expect(gains(banc, () => gagner(banc, pxA({ bareme: 'seance/bonne' }, { on: 'heros', heroId: 'a' })))).toEqual({ a: 100, b: 50, c: 0, r: 0 });
  });

  it('dans la branche d’un Test de scène : ses participants et leurs Hommes de main', () => {
    const banc = lie();
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'charme' } }, flowFromEffects([pxA(20, { on: 'participants' })]), EMPTY_FLOW), 'Test', undefined, { heroId: 'a' });
    // LDB 12 l.189, l.199
    expect(participantsDuJet(banc.getState().pendingTest!)).toEqual(['a', 'b', 'c']);
    expect(gains(banc, () => lesDesA(1, 1, () => { banc.getState().jetLancer('test'); banc.getState().jetValider('test'); }))).toEqual({ a: 20, b: 10, c: 20, r: 0 });
  });

  it('en combat : la part de l’Homme de main de la file survit au report', () => {
    const banc = lie();
    enCombat(banc);
    expect(gains(banc, () => { gagner(banc, pxA(25)); checkBattleOver(banc.getState, banc.setState); })).toEqual({ a: 25, b: 12, c: 25, r: 0 });
    expect(banc.getState().battle?.over).toBe('victoire');
  });

  it('à la victoire, l’écran compte la part de l’Homme de main en réserve', () => {
    const banc = enReserve();
    enCombat(banc, [pxA(30)]);
    checkBattleOver(banc.getState, banc.setState);
    expect(banc.getState().pendingVictory?.xp).toEqual({ a: 30, b: 15, c: 30 });
  });

  it('fin de séance : Ambitions au patron, la moitié à l’Homme de main, ses cases d’Ambition fermées, sa Motivation ouverte', () => {
    const banc = lie();
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 }, finDeSeance: { heros: { a: { ambitionPersonnelleCourte: true } }, groupe: { ambitionCourte: true } } }));
    const refus = (axe: AxeDuHerosDeLaSeance, id: string) =>
      reglageDuChoixDeFenetre(banc.getState(), 'finDeSeance', axe, id).valeurs?.map((v) => v.refus);
    expect(refus('ambitionPersonnelleCourte', 'b')).toEqual([t('finDeSeance.refus.hommeDeMain'), t('finDeSeance.refus.hommeDeMain')]);
    expect(refus('ambitionPersonnelleLongue', 'b')).toEqual([t('finDeSeance.refus.hommeDeMain'), t('finDeSeance.refus.hommeDeMain')]);
    expect(refus('motivation', 'b')).toEqual([null, null]);
    expect(refus('ambitionPersonnelleCourte', 'a')).toEqual([null, null]);
    const entrees = capterLesEntrees(banc);
    expect(gains(banc, () => banc.getState().fenetreValider('finDeSeance'))).toEqual({ a: 100, b: 50, c: 50, r: 0 });
    const groupe = { libelle: t('verbe.finDeSeance.ambitionCourte') };
    const perso = { libelle: t('verbe.finDeSeance.ambitionPersonnelleCourte') };
    expect(faitsDePx(entrees).map(([cible, n, , source]) => [cible, n, source]), 'un crédit et une ligne par case').toEqual([
      ['a', 50, groupe], ['b', 25, groupe], ['c', 50, groupe], ['a', 50, perso], ['b', 25, perso],
    ]);
  });

  it('fin de séance 5e : l’Ambition de groupe accomplie donne +1 Destin à chaque héros, pas à l’Homme de main ; ses cases d’Ambition fermées (CRB 017 l.70 ; CRB 101 l.17)', () => {
    const banc = lie();
    banc.setState((s) => ({ ...ecrireActeur(s, ['a', 'b', 'c'], (h) => ({ ...h, progression: '5e', fate: 2 })), net: { ...s.net, gmSeat: 0 } }));
    banc.setState({ finDeSeance: { heros: { a: { ambitionPersonnelleProgres: true } }, groupe: { ambitionLongue: true } } });
    const refus = (axe: AxeDuHerosDeLaSeance, id: string) =>
      reglageDuChoixDeFenetre(banc.getState(), 'finDeSeance', axe, id).valeurs?.map((v) => v.refus);
    expect(refus('ambitionPersonnelleProgres', 'b')).toEqual([t('finDeSeance.refus.hommeDeMain'), t('finDeSeance.refus.hommeDeMain')]);
    expect(refus('ambitionPersonnelleLongue', 'b')).toEqual([t('finDeSeance.refus.hommeDeMain'), t('finDeSeance.refus.hommeDeMain')]);
    expect(gains(banc, () => banc.getState().fenetreValider('finDeSeance'))).toEqual({ a: 50, b: 25, c: 0, r: 0 });
    expect(['a', 'b', 'c'].map((id) => membreParId(banc.getState(), id)?.fate)).toEqual([3, 2, 3]);
  });

  it('fin de séance : un patron mort ne reçoit rien de l’Ambition du groupe, ni son Homme de main', () => {
    const banc = lie();
    banc.setState((s) => ({ ...ecrireActeur(s, 'a', (h) => ({ ...h, dead: true })), finDeSeance: { heros: {}, groupe: { ambitionCourte: true } } }));
    expect(gains(banc, () => banc.getState().fenetreValider('finDeSeance'))).toEqual({ a: 0, b: 0, c: 50, r: 0 });
  });

  it('intermède : la rangée à PX du patron rapporte la moitié à son Homme de main, la sienne ne lui rapporte rien', () => {
    type Rangee = ReturnType<typeof evenementDuJet> & { min: number };
    const { tableDuPersonnage, tableRegionale } = modeleDe({ progression: '5e' }).intermede;
    const rangees = (tableId: string) => tableDIntermede(tableId).entries as Rangee[];
    const aPx = rangees(tableDuPersonnage).find((r) => !r.consequence && r.ops.length === 1 && r.ops[0].op === 'px')!;
    const calme = rangees(tableRegionale!).find((r) => !r.consequence && r.ops.length === 0)!;
    const n = (aPx.ops[0] as Extract<GameOp, { op: 'px' }>).amount as number;
    const en5e = (id: string) => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 1, id }), progression: '5e' as const });
    const banc = ouvrirLeBanc({ graine: 11, desFixes: true, etat: { party: [en5e('A'), en5e('B')], screen: 'interlude', bank: [] } });
    banc.getState().affecterAuPatron('B', 'A');
    expect(patronDe(banc, 'B')).toBe('A');
    const avant = ['A', 'B'].map((id) => xpDe(banc, id));
    banc.actions.ouvrirLInterlude(1);
    const des: Record<string, number> = { 'interlude-regional': calme.min, 'interlude-event-A': aPx.min, 'interlude-event-B': aPx.min };
    draineEtapes(banc.getState, 60, (e) => (e.table && !e.table.result ? des[e.id] : undefined));
    expect(['A', 'B'].map((id, i) => xpDe(banc, id) - avant[i])).toEqual([n, Math.floor(n / 2)]);
  });

  it('`px` et l’intermède se jouent sur les héros visés : toute autre cible se refuse, à la validation comme à l’application', () => {
    const banc = lie();
    const ops: GameOp[][] = [[{ op: 'px', amount: 25 }], [{ op: 'activitesDIntermede', delta: -1 }]];
    for (const o of ops) {
      for (const on of ['membreAuHasard', 'navire', { role: { id: 'capitaine' } }] as const) {
        const genre = typeof on === 'object' ? 'role' : on;
        const message = t('eff.opDesHerosHorsDesHeros', { on: genre, ops: o[0].op });
        expect(messageOpHorsDeSaCible({ on, ops: o }), genre).toBe(message);
        expect(() => gagner(banc, { type: 'ops', on, ops: o } as Effect), genre).toThrow(message);
      }
      for (const on of [undefined, 'groupe', 'heros', 'participants'] as const) expect(messageOpHorsDeSaCible({ on, ops: o }), String(on)).toBeUndefined();
    }
    expect(refusDOuvrirLeFlow(banc.getState(), { kind: 'effet', effet: pxA(25, { on: 'heros', heroId: 'absent' }) } as never)).toBe(t('eff.aucuneCible'));
  });
});

/** Le banc de `table()` après la victoire d'un combat réel, `onVictory` appliqué : le report est fait. */
function apresLaVictoire(onVictory?: Effect[]): Banc {
  const banc = table();
  enCombat(banc, onVictory);
  checkBattleOver(banc.getState, banc.setState);
  expect(banc.getState().battle?.over).toBe('victoire');
  return banc;
}

describe('#5649 — après le report, un Effet de scène vise le groupe engagé, jamais la réserve', () => {
  it('les PX de victoire vont aux héros du groupe : le héros en réserve ne gagne rien, l’écran ne le compte pas', () => {
    const banc = table();
    expect(placeDuHeros(banc.getState(), 'r')?.ou).toBe('reserve');
    expect(gains(banc, () => { enCombat(banc, [pxA(30)]); checkBattleOver(banc.getState, banc.setState); })).toEqual({ a: 30, b: 30, c: 30, r: 0 });
    expect(banc.getState().pendingVictory?.xp).toEqual({ a: 30, b: 30, c: 30 });
  });

  it('le groupe et les candidats au Test de scène se lisent au groupe engagé', () => {
    const banc = apresLaVictoire();
    expect(effectTargets(banc.getState(), 'groupe').map((h) => h.id)).toEqual(['a', 'b', 'c']);
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'charme' } }, EMPTY_FLOW, EMPTY_FLOW), 'Test');
    const candidats = candidatsDuTest(banc.getState()).map((c) => c.id);
    expect(candidats).toEqual(['a', 'b', 'c']);
  });

  it('le groupe engagé hors de combat, aucun héros de la réserve ne le remplace : ni cible, ni corrompu, ni meneur', () => {
    const banc = apresLaVictoire();
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, dead: true })) }));
    const s = banc.getState();
    expect([effectTargets(s, 'groupe'), effectTargets(s, 'heros'), corruptionTarget(s)]).toEqual([[], [], undefined]);
    const etendu = { type: 'extendedTest', skill: { id: 'charme' }, difficulty: 'intermediaire', label: 'Convaincre', drCible: 5, flag: '' } as Effect;
    expect(refusDOuvrirLeFlow(s, { kind: 'effet', effet: etendu } as never)).toBe(humanizeRefus(refusPersonneNePeutTenter({ skill: { id: 'charme' } })));
  });
});

/** Le combat de `enCombat`, son premier ennemi `E` seul debout : `coups` le frappe, puis les autres tombent et la
 *  victoire joue au groupe 15 PX par combattant `E` que le groupe engagé a mis hors de combat. CRB 076 l.127, l.132 */
function victoireSurE(banc: Banc, coups: (E: Combatant) => void): Record<string, number> {
  enCombat(banc);
  const ennemis = () => banc.getState().battle!.combatants.filter((c) => c.kind === 'ennemi');
  const E = ennemis()[0]!;
  banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.kind === 'ennemi' && c.id !== E.id ? { ...c, dead: false } : c.id === E.id ? { ...c, dead: false, deces: undefined } : c)) } }) as never);
  const quinze = flowFromEffects([pxA({ times: { of: 15, factor: { misHorsDeCombat: true, victime: E.id } } })]);
  banc.setState((s) => ({ battle: { ...s.battle!, onVictory: quinze } }) as never);
  return gains(banc, () => {
    coups(ennemis()[0]!);
    for (const c of ennemis().slice(1)) c.dead = true;
    constater(banc);
    expect(banc.getState().battle?.over).toBe('victoire');
  });
}
/** Le balayage de la rencontre après la résolution, sa cascade drainée. */
const constater = (banc: Banc) => {
  draineCascade(banc.getState, 20);
  checkBattleOver(banc.getState, banc.setState);
};
/** `auteur` met `E` Inconscient, puis le balayage le constate. */
const assomme = (banc: Banc, auteur: string, E: Combatant) => {
  applyOps(E, [{ op: 'condition', id: { id: 'inconscient' } } as GameOp], { rng: battleRng(), idNeuf: banc.getState().forgerUnId, auteurId: auteur });
  constater(banc);
};

describe('l’antagoniste mis hors de combat par le groupe, crédité à chaque patron (MyEdO/game#5204)', () => {
  it('le patron met E hors de combat : 15 à chaque patron, 7 à son Homme de main', () => {
    const banc = lie();
    expect(victoireSurE(banc, (E) => assomme(banc, 'a', E))).toEqual({ a: 15, b: 7, c: 15, r: 0 });
  });

  it('l’Homme de main met E hors de combat : le même crédit', () => {
    const banc = lie();
    expect(victoireSurE(banc, (E) => assomme(banc, 'b', E))).toEqual({ a: 15, b: 7, c: 15, r: 0 });
  });

  it('E relevé puis remis hors de combat par l’Homme de main, ou achevé par lui : une fois', () => {
    const remis = lie();
    expect(victoireSurE(remis, (E) => {
      assomme(remis, 'a', E);
      retirerLEtat(E, COND.inconscient, 1, catalogueDuProcessus());
      constater(remis);
      assomme(remis, 'b', E);
    })).toEqual({ a: 15, b: 7, c: 15, r: 0 });
    const acheve = lie();
    expect(victoireSurE(acheve, (E) => {
      assomme(acheve, 'a', E);
      constaterDeces(E, { genre: 'coup', assaillantId: 'b' }, 'b', []);
      constater(acheve);
    })).toEqual({ a: 15, b: 7, c: 15, r: 0 });
  });

  it('E mis hors de combat par un autre patron : 15 à chaque patron, 7 à l’Homme de main', () => {
    const banc = lie();
    expect(victoireSurE(banc, (E) => assomme(banc, 'c', E))).toEqual({ a: 15, b: 7, c: 15, r: 0 });
  });

  it('un Homme de main en réserve, sa liste portant E, ne rapporte rien : E mis hors de combat hors du groupe', () => {
    const banc = enReserve();
    expect(victoireSurE(banc, (E) => {
      banc.setState((s) => ({ compagnies: s.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'b' ? { ...m, heros: { ...m.heros, misHorsDeCombat: [E.id] } } : m)) })) }));
      assomme(banc, 'x', E);
    })).toEqual({ a: 0, b: 0, c: 0, r: 0 });
  });

  /** La rencontre de `banc` fermée, sans solde. */
  const clore = (banc: Banc) => banc.setState({ battle: null, pendingVictory: null, pendingCascade: null } as never);

  it('c met E hors de combat, survit et entre dans la rencontre suivante, où un tiers met E hors de combat : rien', () => {
    const banc = lie();
    expect(victoireSurE(banc, (E) => assomme(banc, 'c', E))).toEqual({ a: 15, b: 7, c: 15, r: 0 });
    clore(banc);
    expect(victoireSurE(banc, (E) => {
      expect(banc.getState().battle!.combatants.find((x) => x.id === 'c')!.misHorsDeCombat).toEqual([]);
      assomme(banc, 'x', E);
    })).toEqual({ a: 0, b: 0, c: 0, r: 0 });
  });

  it('c met E hors de combat puis meurt ; à la rencontre suivante, où il n’entre pas, un tiers met E hors de combat : rien', () => {
    const banc = lie();
    expect(victoireSurE(banc, (E) => {
      assomme(banc, 'c', E);
      banc.getState().battle!.combatants.find((x) => x.id === 'c')!.dead = true;
    })).toEqual({ a: 15, b: 7, c: 0, r: 0 });
    clore(banc);
    expect(victoireSurE(banc, (E) => {
      expect(banc.getState().battle!.combatants.some((x) => x.id === 'c')).toBe(false);
      assomme(banc, 'x', E);
    })).toEqual({ a: 0, b: 0, c: 0, r: 0 });
  });
});
