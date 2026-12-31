/** Un chef de gang à Ubersreik (MyEdO/game#7728) : ses gros bras sont des hommes de son repaire, qui répondent à son appel
 *  moins ceux qui manquent ; ils sévissent en ville par équipes à chaque tour, pour lui et à leurs risques.
 *  DSLF 059 l.23-35 ; DSLF 060 l.49 ; DSLF 084 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { draineCascade, poseSansEffet } from '../../../src/noyau/cascade.testkit';
import { avecLaPosition } from '../../../src/noyau/compagnies';
import { constaterLesMisesHorsDeCombat } from '../../../src/noyau/combat/finDeCombat';
import { clore, confirmerLeTestDuFlow, interludeAuLieu, pratiquer } from '../../../src/noyau/interlude.testkit';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { jouerLaRangee } from '../../../src/noyau/rangeesDeTable';
import { dechoir } from '../../../src/noyau/developpement';
import { partieDeLaRencontre, rapportDeLaRencontre } from '../../../src/noyau/tourDeCampagne/rencontre';
import { rendreLaRencontre } from '../../../src/noyau/tourDeCampagne/rendu';
import { MINUTES_PER_DAY } from '../../../src/engine/clock';
import { equipesEnCampagne, mefaits, ouvrirLeTour, passerLeTour, poserFace } from '../../../src/noyau/equipes.testkit';
import type { Jeu } from '../../../src/noyau/etat';
import { marquer } from '../../../src/noyau/marques';
import { exporterLaSauvegarde, lireSave, snapshotSave } from '../../../src/noyau/persistance/save';
import { manquants, sourdsALAppel } from '../../../src/noyau/personnel';
import { garanti } from '../../../src/lib/garanti';
import { createHero } from '../../../src/engine/character';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { fromBrass, toBrass } from '../../../src/engine/money';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { findEffectTableById } from '../../../src/data/schemas/catalogue/effectTables';
import { testScene } from '../../../src/scenes/scene.testkit';
import { contenu, ubersreik } from '../contenu';

const REPAIRE = lieuDeTest('marchands');

/** Le banc sans ses autres compagnies, dés fixés : un voleur qui vient de fonder un gang aux Marchands, l'interlude ouvert. */
function chef(graine = 7): Banc {
  const banc = ouvrirLeBanc({ graine, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  const voleur = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'voleur', label: 'Chef', seed: 1 });
  banc.actions.fixerLeGroupe([withBourseMoney(voleur, fromBrass(100_000), idsDeTest)]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(ubersreik))).toBeNull();
  banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id === s.compagnieDuGroupe) }));
  interludeAuLieu(banc, REPAIRE, 3);
  pratiquer(banc.getState, lui(banc).id, 'fonder-un-gang', { batiment: 'gang' });
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const repaire = (banc: Banc) => banc.getState().worldMap!.places.find((p) => p.id === REPAIRE)?.services?.find((s) => s.kind.id === 'gang' && s.marques);
/** Les hommes au repaire, présents puis attendus à l'interlude suivant. */
const hommes = (banc: Banc) => [false, true].map((attente) => (repaire(banc)?.marques ?? []).filter((m) => m.id === 'gros-bras' && !!m.attente === attente).reduce((n, m) => n + (m.compte ?? 1), 0));
/** Il organise le crime, pour ses gros bras (`oui`) ou ses ressources (`non`). */
function organiser(banc: Banc, choix = 'oui'): void {
  pratiquer(banc.getState, lui(banc).id, 'organiser-le-crime');
  confirmerLeTestDuFlow(banc, true, 1);
  draineCascade(banc.getState, 50, undefined, () => choix);
}
/** Le repaire à `n` niveaux ; détruit, sans `n`. */
const niveau = (banc: Banc, n?: number) => banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id !== REPAIRE ? p : {
  ...p, services: p.services?.flatMap((x) => (x.kind.id !== 'gang' || !x.marques ? [x] : n === undefined ? [] : [{ ...x, niveau: n }])),
})) } }));
/** Un combat au repaire, les gros bras appelés : ceux qui viennent. */
function appeler(banc: Banc) {
  const { worldMap, tenants } = banc.getState();
  banc.actions.lancerLaScene(testScene());
  banc.setState((s) => ({ worldMap, tenants, ...avecLaPosition(s, { lieu: REPAIRE }) }));
  banc.actions.lancerLeCombat('enc-mutants');
  draineCascade(banc.getState, 50, undefined, (e) => (e.kind === 'choixDeclenche' ? 'oui' : undefined));
  return banc.getState().battle!.combatants.filter((c) => c.summon);
}
/** Le chef défend son territoire : deux gros bras de moins. DSLF 060 l.49 */
function defendreSonTerritoire(banc: Banc): void {
  const rangee = findEffectTableById('evenements-criminels', catalogueDuProcessus()).entries.find((r) => r.id === 'crime-territoire-convoite')!;
  jouerLaRangee(banc.getState, banc.setState, rangee, [lui(banc)], { referent: lui(banc).id });
  draineCascade(banc.getState, 50, poseSansEffet, () => 'oui');
}

/** Un interlude au repaire, chaque choix de ses Événements refusé. */
function interludeSansEvenement(banc: Banc): void {
  banc.setState((s) => ({ ...avecLaPosition(s, { lieu: REPAIRE }), screen: 'interlude' }));
  banc.actions.ouvrirLInterlude(1);
  draineCascade(banc.getState, 200, poseSansEffet, () => 'non');
  if (banc.getState().interlude!.phase === 'achats') banc.actions.fenetreValider('interlude');
}

describe('les gros bras au repaire', () => {
  it('sont là dès la fondation, et deux répondent à l’appel ; celui qui meurt manque au repaire', () => {
    const banc = chef();
    expect(hommes(banc)).toEqual([4, 0]);
    organiser(banc);
    clore(banc);
    const venus = appeler(banc);
    expect(venus.map((c) => [c.creatureId, c.camp])).toEqual([['racketteur-dslf', 'groupe'], ['racketteur-dslf', 'groupe']]);
    venus[0].dead = true;
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(hommes(banc)).toEqual([3, 0]);
  }, 60_000);

  it('perdus à l’interlude, ils manquent à l’appel qui suit, et à lui seul', () => {
    const banc = chef(4); // aucun rival ne se présente à l’interlude suivant
    defendreSonTerritoire(banc);
    expect(hommes(banc)).toEqual([2, 0]);
    organiser(banc);
    clore(banc);
    expect(hommes(banc), 'les remplaçants viendront à l’interlude suivant').toEqual([2, 2]);
    expect(appeler(banc)).toEqual([]);
    banc.setState({ battle: null });
    interludeAuLieu(banc, REPAIRE, 1);
    expect(hommes(banc)).toEqual([4, 0]);
  }, 60_000);

  it('perdus, ils manquent au prochain appel, si loin qu’il soit, puis tous répondent', () => {
    const banc = chef(); // aucun Événement ne menace le gang à l’interlude suivant
    defendreSonTerritoire(banc);
    organiser(banc, 'non');
    clore(banc);
    interludeSansEvenement(banc);
    organiser(banc);
    clore(banc);
    expect([hommes(banc), appeler(banc)]).toEqual([[4, 0], []]);
    expect(sourdsALAppel(banc.getState(), { lieu: REPAIRE, etablissement: garanti(repaire(banc), REPAIRE, 'repaire').id }, 'gros-bras')).toBe(0);
  }, 60_000);

  it('appelés à une rencontre du tour, ceux qui sont en ville ne manquent pas, et la mort du tué revient au monde', () => {
    const banc = chef();
    organiser(banc);
    clore(banc);
    ouvrirLeTour(banc, contenu.reglageDuTour!);
    passerLeTour(banc);
    expect([equipesEnCampagne(banc).length, hommes(banc)]).toEqual([1, [2, 0]]);
    const face = poserFace(banc, 'patrouille-du-guet', REPAIRE);
    banc.setState((s) => ({ tourDeCampagne: { ...s.tourDeCampagne!, rencontres: [{ lieu: { lieu: REPAIRE }, fait: 0, camps: [[s.compagnieDuGroupe], [face]] }] } }));
    const derivee = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
    derivee.setState(partieDeLaRencontre(snapshotSave(banc.getState(), '')).data as never);
    const venus = appeler(derivee);
    expect(venus.length).toBe(2);
    venus[0].dead = true;
    constaterLesMisesHorsDeCombat(derivee.getState, derivee.setState);
    const rapport = rapportDeLaRencontre({ ...derivee.getState(), tourDeCampagne: banc.getState().tourDeCampagne }, 'victoire');
    expect([rapport.biens.map((b) => b.marques), rendreLaRencontre(banc.getState, banc.setState, rapport), hommes(banc)]).toEqual([[[{ id: 'gros-bras', compte: 1 }]], null, [1, 0]]);
  }, 60_000);

  it('négligés, ils ne sont pas remplacés', () => {
    const banc = chef();
    organiser(banc);
    clore(banc);
    niveau(banc, 2);
    interludeSansEvenement(banc);
    defendreSonTerritoire(banc);
    expect(hommes(banc)).toEqual([2, 0]);
    clore(banc);
    expect([repaire(banc)?.niveau, hommes(banc)]).toEqual([1, [2, 0]]);
  }, 60_000);
});

describe('ses équipes en ville', () => {
  /** Le chef au premier tour, son interlude clos. */
  function auTour(): Banc {
    const banc = chef();
    organiser(banc);
    clore(banc);
    ouvrirLeTour(banc, contenu.reglageDuTour!);
    return banc;
  }

  it('une par niveau, prise aux hommes du repaire ; elle sévit au tour suivant, et le chef touche sa part', () => {
    const banc = auTour();
    passerLeTour(banc);
    expect([equipesEnCampagne(banc), hommes(banc), mefaits(banc)]).toEqual([[['gangs-des-aventuriers', 2, REPAIRE]], [2, 0], []]);
    const avant = toBrass(bourseOf(lui(banc)));
    for (let i = 0; i < 4; i++) passerLeTour(banc);
    expect(mefaits(banc).length).toBeGreaterThan(0);
    expect(toBrass(bourseOf(lui(banc)))).toBeGreaterThan(avant);
    expect(equipesEnCampagne(banc).length).toBeLessThanOrEqual(1);
  }, 120_000);

  it('en campagne, ses hommes ne sont pas remplacés au repaire ; morts, ils le sont ; la partie sauvée les retrouve', () => {
    const banc = auTour();
    passerLeTour(banc);
    const ref = garanti(banc.getState().compagnies.find((c) => c.pilotage?.equipe)?.pilotage?.equipe, 'équipe', 'repaire');
    expect(manquants(banc.getState(), ref, 'gros-bras')).toBe(0);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), '')), banc.getState().formatDuContenu, banc.getState().catalogue);
    expect(typeof lue === 'string' ? lue : (lue.data as unknown as Jeu).compagnies.flatMap((c) => c.pilotage?.equipe ?? [])).toEqual([ref]);
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.pilotage?.equipe ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, dead: true } })) } : c)) }));
    expect(manquants(banc.getState(), ref, 'gros-bras')).toBe(2);
  }, 120_000);

  it('un homme en geôle n’est pas remplacé, sauf à vie, et l’équipe qu’elle a vidée laisse la place à une autre', () => {
    const banc = auTour();
    passerLeTour(banc);
    const equipe = garanti(banc.getState().compagnies.find((c) => c.pilotage?.equipe), 'équipe', 'compagnie');
    const ref = garanti(equipe.pilotage?.equipe, 'équipe', 'repaire');
    const enGeole = (terme: { terme?: number }) => {
      banc.setState((s) => ({
        compagnies: s.compagnies.map((c) => (c.id === equipe.id ? { ...c, reserve: [] } : c)),
        detenus: equipe.reserve.map((m) => ({ heros: m.heros, compagnie: equipe.id, lieu: { lieu: REPAIRE }, geole: 'prison' as const, gravite: 'grave' as const, depuis: s.gameTime, ...terme })),
      }));
      return manquants(banc.getState(), ref, 'gros-bras', true);
    };
    expect([enGeole({ terme: banc.getState().gameTime + 100 * MINUTES_PER_DAY }), enGeole({})]).toEqual([0, 2]);
    marquer(banc.getState, banc.setState, ref, { marque: 'gros-bras', compte: 2 }, Number, undefined);
    passerLeTour(banc);
    expect([equipesEnCampagne(banc).filter(([, n]) => n), hommes(banc)]).toEqual([[['gangs-des-aventuriers', 2, REPAIRE]], [2, 0]]);
  }, 120_000);

  it('un niveau perdu congédie ceux de trop, équipes comprises', () => {
    const banc = auTour();
    passerLeTour(banc);
    const ref = garanti(banc.getState().compagnies.find((c) => c.pilotage?.equipe)?.pilotage?.equipe, 'équipe', 'repaire');
    niveau(banc, 2);
    marquer(banc.getState, banc.setState, ref, { marque: 'gros-bras', compte: 10 }, Number, undefined);
    passerLeTour(banc);
    expect([equipesEnCampagne(banc).length, hommes(banc)]).toEqual([2, [10, 0]]);
    dechoir(banc.getState, banc.setState, ref);
    passerLeTour(banc);
    const [presents, attendus] = hommes(banc);
    expect([equipesEnCampagne(banc).length, presents + banc.getState().detenus.length, attendus], 'deux hommes, ceux que le Guet tient compris').toEqual([1, 2, 0]);
  }, 120_000);

  it('le repaire perdu, l’équipe se disperse ; tombé d’un niveau, celle de trop rentre', () => {
    const perdu = auTour();
    passerLeTour(perdu);
    niveau(perdu);
    passerLeTour(perdu);
    expect(equipesEnCampagne(perdu)).toEqual([]);
    const dechu = auTour();
    niveau(dechu, 2);
    passerLeTour(dechu);
    expect([equipesEnCampagne(dechu).length, hommes(dechu)]).toEqual([1, [2, 0]]);
    marquer(dechu.getState, dechu.setState, garanti(dechu.getState().compagnies.find((c) => c.pilotage?.equipe)?.pilotage?.equipe, 'équipe', 'repaire'), { marque: 'gros-bras', compte: 10 }, Number, undefined);
    passerLeTour(dechu);
    expect(equipesEnCampagne(dechu).length).toBe(2);
    niveau(dechu, 1);
    passerLeTour(dechu);
    expect(equipesEnCampagne(dechu).length).toBe(1);
    expect(dechu.getState().faitsDuTour.filter(({ fait }) => fait.genre === 'equipe-rentree').length).toBe(1);
  }, 120_000);
});
