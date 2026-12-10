import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import { refusDeSUnir, counterspellSoutenu, counterspellSoutienFor, counterspellDeclarePhase, autoDeclareWitnessRows } from './combatFlow';
import { intentAllowedFor } from './netOwnership';
import { seedBattleRng } from './battleRng';
import { fermeturesDuFlux } from './verbesOuverts';
import { castingValue, incantationArcane } from '../engine/magic';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import type { Combatant } from '../engine/types';
import type { CounterDeclaration, CounterParticipant } from './pendings';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import { catalogueAvec } from '../data/catalogueAvec.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #1042 / #1059 — Contre-sort : PHASE DE DÉCLARATION puis Test SOUTENU des dissipateurs du même Domaine.
 * RAW : `LDB 46 l.162` (« Plusieurs lanceurs de Sorts tentant de dissiper le même Sort effectuent leur
 * lancer séparément. S'ils incantent en utilisant le même Domaine, ils peuvent décider d'effectuer un
 * Test Soutenu à la place. » — § Dissiper des Sorts permanents, TRANSPOSÉ à la fenêtre réactive :
 * transposition maison, tag au site canonique `jetValider('contreSort')`) ; `LDB 12 l.189` (un seul jet, le
 * plus fort lance, +10 par soutien), `l.195` (≥1 Augmentation), `l.198` (plafond = Bonus de Carac).
 * Contrats couverts ici (réfs nues) : phase 1 verrouille les jets, `passer` ne consomme rien, N solos
 * déclarés jettent tous, composition figée après la phase, mix libre, drive de cadence — #1042, #1059.
 */

const NET0 = { mode: 'local' as const, mySeat: 0, gmSeat: undefined, ownership: {} };

/** Trois héros lanceurs (deux du Domaine du Feu, un de la Mort) face à une ennemie qui incante. */
function setup() {
  const mk = (label: string, seed: number, advances: number, domain: string) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label, careerTalent: { id: 'magie-mineure' }, seed });
    h.spells = ['flechette'];
    h.characteristics.intelligence = 40;
    h.characteristics['force-mentale'] = 60;
    poserLElan(h, 0);
    h.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances }];
    h.talents = [{ talentId: 'magie-des-arcanes', spec: domain, times: 1 }];
    return h;
  };
  banc.setState({ party: [mk('W1', 707, 20, 'feu'), mk('W2', 101, 10, 'feu'), mk('W3', 55, 15, 'mort')] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  const b = banc.getState().battle!;
  const heroes = b.combatants.filter((c) => c.kind === 'heros');
  const enemies = b.combatants.filter((c) => c.kind === 'ennemi');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  E.characteristics.intelligence = 48;
  E.characteristics['force-mentale'] = 53;
  poserLElan(E, 0);
  E.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }];
  E.talents = [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }];
  E.spells = ['carreau'];
  heroes.forEach((h, i) => { h.pos = { x: 10, y: 10 + i }; h.dispelledThisRound = undefined; });
  E.pos = { x: 12, y: 10 };
  banc.setState({
    battle: { ...b }, pendingCast: null, pendingCounterspell: null, pendingCascade: null,
    net: { ...banc.getState().net, ...NET0 } as Jeu['net'],
  });
  return { heroes: heroes as Combatant[], E };
}

/** Les candidats de la fenêtre ouverte et leur déclaration. */
const candidats = (s: Jeu) => s.pendingCounterspell!.participants.map((p) => ({ id: p.id, choix: p.declared }));

/** Incantation FIGÉE de `caster` (DR 3, réussie) : seule la Dissipation reste à jouer. */
function freezeCast(caster: Combatant, target: Combatant) {
  banc.setState({
    pendingCast: {
      casterId: caster.id, targetId: target.id, spellId: 'carreau', missile: true,
      counterspellRouted: true, // le MOMENT du Contre-sort est consommé : la fenêtre ci-dessous EST la sienne
      result: { cast: true, roll: 30, target: 60, sl: 3, isCritical: false, isFumble: false },
    },
  } as unknown as Partial<Jeu>);
}

/** Fenêtre de Contre-sort POSÉE sur `ids` (rangées interactives, vierges de déclaration ET de jet). */
function openWindow(ids: string[]) {
  banc.setState({
    pendingCounterspell: { participants: ids.map((id) => ({ id, interactive: true, result: null })) },
  } as unknown as Partial<Jeu>);
}

/** Piètre dissipateur : son Contre-sort échoue (un succès fermerait la lice, LDB 46 l.156). */
function affaiblir(id: string) {
  const c = banc.getState().battle!.combatants.find((x) => x.id === id)!;
  c.characteristics.intelligence = 10;
  c.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 1 }];
}

const live = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const row = (id: string) => banc.getState().pendingCounterspell!.participants.find((p) => p.id === id)!;
const declare = (id: string, choice: CounterDeclaration) => banc.getState().jetRegler('contreSort', 'declaration', choice, id);

describe('#1042/#1059 — Contre-sort : phase de déclaration puis Test Soutenu (LDB 46 l.162 / LDB 12 l.189)', () => {
  it('PHASE 1 — tant qu’une rangée n’a pas déclaré, AUCUN jet ne part (ni au clic, ni au drive)', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    expect(counterspellDeclarePhase(banc.getState().pendingCounterspell)).toBe(true);
    declare(h1.id, 'solo');
    banc.getState().jetLancer('contreSort', h1.id);
    expect(row(h1.id).result, 'le jet attend que TOUTE la fenêtre ait déclaré').toBeNull();
    expect(live(h1.id).dispelledThisRound, 'le verrou ne brûle rien').toBeFalsy();
    banc.getState().jetLancer('contreSort');
    expect(banc.getState().pendingCounterspell!.participants.every((p) => !p.result), 'le drive ne force pas la phase').toBe(true);
    declare(h2.id, 'passer'); // dernière déclaration → phase 2
    expect(counterspellDeclarePhase(banc.getState().pendingCounterspell)).toBe(false);
    banc.getState().jetLancer('contreSort', h1.id);
    expect(row(h1.id).result, 'phase 2 : le déclaré solo lance').toBeTruthy();
  });

  it('PASSER ne consomme PAS la Dissipation du Round (passer n’est pas tenter)', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    declare(h1.id, 'solo');
    declare(h2.id, 'passer');
    expect(live(h2.id).dispelledThisRound).toBeFalsy();
    banc.getState().jetLancer('contreSort', h2.id); // une rangée qui passe ne lance jamais
    expect(row(h2.id).result).toBeNull();
    banc.getState().jetLancer('contreSort', h1.id);
    expect(live(h1.id).dispelledThisRound, 'le lanceur, lui, consomme son essai').toBe(true);
    expect(live(h2.id).dispelledThisRound, 'celui qui passe garde le sien').toBeFalsy();
  });

  it('N SOLOS — deux rangées déclarées SOLO jettent toutes les deux, dans n’importe quel ordre', () => {
    const { heroes, E } = setup();
    const [h1, h2, h3] = heroes;
    freezeCast(E, h1);
    affaiblir(h3.id);
    openWindow([h1.id, h2.id, h3.id]);
    declare(h3.id, 'solo');
    declare(h1.id, 'solo');
    declare(h2.id, 'passer');
    seedBattleRng(11);
    banc.getState().jetLancer('contreSort', h3.id);
    expect(row(h3.id).result!.dispelled, 'préparation : son Contre-sort échoue').toBe(false);
    banc.getState().jetLancer('contreSort', h1.id);
    expect(row(h1.id).result, 'un échec ne ferme pas la lice aux autres DÉCLARÉS').toBeTruthy();
    expect(banc.getState().pendingCounterspell!.participants.filter((p) => p.result).length).toBe(2);
    for (const h of [h1, h3]) expect(live(h.id).dispelledThisRound, `${h.label} a tenté`).toBe(true);
    expect(live(h2.id).dispelledThisRound, 'le passant reste intact').toBeFalsy();
  });

  it('COMPOSITION FIGÉE — après la dernière déclaration, plus de ralliement ni de retrait', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    declare(h1.id, 'solo');
    declare(h2.id, 'passer');
    declare(h2.id, 'solo'); // ralliement APRÈS la clôture de la phase
    expect(row(h2.id).declared, 'la composition ne bouge plus').toBe('passer');
    declare(h1.id, 'passer'); // retrait APRÈS la clôture
    expect(row(h1.id).declared).toBe('solo');
  });

  it('ÉLIGIBILITÉ — même Domaine : l’union est offerte ; Domaines différents ou HOSTILES entre eux : refusée, et dite', () => {
    const { heroes, E } = setup();
    const [h1, h2, h3] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    let s = banc.getState();
    expect(refusDeSUnir(s, candidats(s), h1.id)).toBeNull();
    expect(refusDeSUnir(s, candidats(s), h2.id)).toBeNull();
    const sansPartenaire = t('cs.refus.sansPartenaire');
    // Domaines différents (Feu vs Mort) : aucune union possible.
    openWindow([h1.id, h3.id]);
    s = banc.getState();
    expect(refusDeSUnir(s, candidats(s), h1.id)).toBe(sansPartenaire);
    expect(refusDeSUnir(s, candidats(s), h3.id)).toBe(sansPartenaire);
    // Même Domaine « feu » mais camps opposés : on n'unit pas sa voix à celle d'un adversaire.
    openWindow([h1.id, E.id]);
    s = banc.getState();
    expect(refusDeSUnir(s, candidats(s), h1.id)).toBe(sansPartenaire);
    expect(refusDeSUnir(s, candidats(s), E.id)).toBe(sansPartenaire);
    // Et la garde du GESTE refuse « s'unir » sans partenaire, en le disant.
    declare(h1.id, 'soutenu');
    expect(row(h1.id).declared).toBeUndefined();
    expect(banc.getState().refus?.texte).toBe(sansPartenaire);
  });

  it('PLAFOND À LA DÉCLARATION (l.198) — l’uni de trop est refusé, avec le motif du Test de groupe', () => {
    const { heroes, E } = setup();
    const [h1, h2, h3] = heroes;
    h3.talents = [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }]; // 3 du même Domaine
    live(h1.id).characteristics.intelligence = 19; // BInt 1 : un seul soutien compte
    live(h1.id).skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }]; // le plus fort
    freezeCast(E, h1);
    openWindow([h1.id, h2.id, h3.id]);
    declare(h2.id, 'soutenu');
    declare(h1.id, 'soutenu');
    const s = banc.getState();
    const grp = counterspellSoutenu(s, s.pendingCounterspell)!;
    expect(grp.leader.id, 'le plus fort jette (LDB 12 l.189)').toBe(h1.id);
    expect(grp.support?.ids, 'l’autre le soutient').toEqual([h2.id]);
    declare(h3.id, 'soutenu');
    expect(row(h3.id).declared, 'le troisième n’entre pas').toBeUndefined();
    expect(banc.getState().refus?.texte).toBe(t('jet.refus.participants.plafond', { jeteur: nomDe(live(h1.id)), n: 1 }));
  });

  it('MENEUR — classé comme le jet le jette : l’Avantage compte (LDB 46 l.125)', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    poserLElan(live(h2.id), 3); // W2 : 50 + Avantage, au-dessus de W1 (60)
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    declare(h1.id, 'soutenu');
    declare(h2.id, 'soutenu');
    const s = banc.getState();
    expect(castingValue(live(h2.id), incantationArcane())).toBeGreaterThan(castingValue(live(h1.id), incantationArcane()));
    expect(counterspellSoutenu(s, s.pendingCounterspell)!.leader.id).toBe(h2.id);
  });

  it('MENEUR — classé comme le jet le jette : la Caractéristique d’incantation d’un Trait compte (ADE II 2 l.771)', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    const CAT = catalogueAvec({ 'traits.json': [{
      id: 'incantation-par-l-endurance', type: 'traits', label: 'Incantation par l’Endurance',
      source: { book: 'archives-de-l-empire-2', page: 31 }, capabilities: { castingChar: 'endurance' },
    }] });
    const o = live(h2.id);
    o.characteristics.intelligence = 20; // 30 en Intelligence, 80 en Endurance : au-dessus de W1 (60)
    o.characteristics.endurance = 70;
    o.traits = [{ id: 'incantation-par-l-endurance' }];
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    declare(h1.id, 'soutenu');
    declare(h2.id, 'soutenu');
    const s = { ...banc.getState(), catalogue: CAT };
    expect(castingValue(o, incantationArcane(), CAT)).toBeGreaterThan(castingValue(live(h1.id), incantationArcane(), CAT));
    expect(counterspellSoutenu(s, s.pendingCounterspell)!.leader.id).toBe(h2.id);
  });

  it('UN SEUL JET — le MENEUR dérivé lance à sa valeur + 10 par soutien ; le soutien ne roule pas', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    declare(h1.id, 'soutenu');
    declare(h2.id, 'soutenu');
    const s = banc.getState();
    const grp = counterspellSoutenu(s, s.pendingCounterspell)!;
    expect(grp.leader.id, 'la plus forte valeur de Langue (Magick) mène').toBe(h1.id);
    expect(grp.support?.bonus, '+10 par soutien éligible').toBe(10);
    expect(counterspellSoutienFor(s, s.pendingCounterspell, h2.id), 'le Soutien ne s’ajoute qu’au meneur').toBeUndefined();
    const attendu = castingValue(live(h1.id), incantationArcane()) + 10;
    banc.getState().jetLancer('contreSort', h1.id);
    expect(row(h1.id).result!.counter.target, 'la cible du jet PORTE le Soutien').toBe(attendu);
    expect(row(h2.id).result, 'le groupe n’a qu’un jet (LDB 12 l.189)').toBeNull();
    banc.getState().jetLancer('contreSort', h2.id);
    expect(row(h2.id).result, 'un soutien ne peut pas lancer le sien en plus').toBeNull();
  });

  it('PORTE UNIQUE — « Laisser passer » est refusé en phase 1 (effet ET route), et le tout-pass ferme par « Appliquer »', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    // (1) EFFET : en phase 1, un siège ne referme pas la fenêtre des autres — décliner s'y dit `passer`.
    banc.getState().jetAnnuler('contreSort');
    expect(banc.getState().pendingCounterspell, 'la fenêtre reste ouverte').toBeTruthy();
    // (2) FENÊTRE : la fermeture que l'effet applique est celle que la fenêtre montre à chaque siège.
    expect(fermeturesDuFlux(banc.getState(), 'contreSort').annuler, 'aucun siège ne ferme pendant la phase').toBe('declarationsDues');
    // (3) TOUT-PASS : la dernière déclaration ferme la fenêtre par le résolveur canonique, sans jet.
    declare(h1.id, 'passer');
    declare(h2.id, 'passer');
    expect(banc.getState().pendingCounterspell, 'fenêtre close d’office : plus personne ne lance').toBeNull();
    for (const h of [h1, h2]) expect(live(h.id).dispelledThisRound, 'passer ne coûte rien').toBeFalsy();
    expect(banc.getState().battle!.log.some((e) => e.entree.sorte === 'jet' && e.entree.contexte?.id === 'contreSort'),
      'aucun Contre-sort chanté : la fenêtre ne portait aucun repli IA').toBe(false);
  });

  it('SOUTIEN sur TOUS les chemins de dé du meneur — dé FIXÉ et Résilience gardent le +10 dans la cible', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    declare(h1.id, 'soutenu');
    declare(h2.id, 'soutenu');
    const attendu = castingValue(live(h1.id), incantationArcane()) + 10;
    // (1) RÉSILIENCE PRÉ-JET (LDB 17 l.68) : le résolveur forcé lit la valeur SOUTENUE, pas la valeur nue.
    live(h1.id).resilience = 1;
    banc.getState().jetForcerLaReussite('contreSort', h1.id);
    expect(row(h1.id).result!.counter.target, 'la Résilience du meneur porte le Soutien').toBe(attendu);
    // (2) DÉ FIXÉ posé ensuite : la cible reste celle du jet SOUTENU (aucun recalcul nu en chemin).
    banc.getState().jetImposerLeResultat('contreSort', 7, h1.id);
    expect(row(h1.id).result!.counter.roll, 'le dé saisi est bien appliqué').toBe(7);
    expect(row(h1.id).result!.counter.target, 'le dé fixé du meneur garde le Soutien').toBe(attendu);
  });

  it('PLAFOND (l.198) — le Soutien ne dépasse pas le Bonus de Caractéristique du meneur', () => {
    const { heroes, E } = setup();
    const [h1, h2, h3] = heroes;
    h3.talents = [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }]; // 3 unis du même Domaine
    live(h1.id).characteristics.intelligence = 12; // BInt 1 → un seul soutien compterait pour lui
    freezeCast(E, h1);
    openWindow([h1.id, h2.id, h3.id]);
    for (const h of [h1, h2, h3]) declare(h.id, 'soutenu');
    const s = banc.getState();
    const grp = counterspellSoutenu(s, s.pendingCounterspell)!;
    expect(grp.leader.id, 'la valeur abaissée fait passer le meneur au suivant').toBe(h3.id);
    expect(grp.support?.bonus, 'deux soutiens, plafond BInt du meneur').toBe(20);
  });

  it('CONSOMMATION (A4) — meneur ET soutiens brûlent leur Dissipation à l’ENGAGE, jamais à la déclaration', () => {
    const { heroes, E } = setup();
    const [h1, h2, h3] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id, h3.id]);
    declare(h1.id, 'soutenu');
    declare(h2.id, 'soutenu');
    expect(live(h1.id).dispelledThisRound, 'déclarer n’est pas chanter').toBeFalsy();
    expect(live(h2.id).dispelledThisRound).toBeFalsy();
    declare(h3.id, 'passer');
    banc.getState().jetLancer('contreSort', h1.id);
    expect(live(h1.id).dispelledThisRound, 'le meneur a tenté').toBe(true);
    expect(live(h2.id).dispelledThisRound, 's’unir EST tenter').toBe(true);
    expect(live(h3.id).dispelledThisRound, 'passer ne coûte rien').toBeFalsy();
  });

  it('MIX LIBRE (A1) — deux unis + un séparé dans la MÊME fenêtre', () => {
    const { heroes, E } = setup();
    const [h1, h2, h3] = heroes;
    freezeCast(E, h1);
    affaiblir(h3.id);
    openWindow([h1.id, h2.id, h3.id]);
    declare(h1.id, 'soutenu');
    declare(h2.id, 'soutenu');
    declare(h3.id, 'solo');
    seedBattleRng(11);
    banc.getState().jetLancer('contreSort', h3.id);
    expect(row(h3.id).result!.dispelled, 'préparation : le séparé échoue').toBe(false);
    banc.getState().jetLancer('contreSort', h1.id);
    expect(row(h1.id).result, 'le groupe chante aussi').toBeTruthy();
    expect(row(h2.id).result, 'le soutien n’a pas de jet propre').toBeNull();
    // Deux participants ROULÉS entrent dans l'agrégation (le groupe compte pour un).
    expect(banc.getState().pendingCounterspell!.participants.filter((p) => p.result).length).toBe(2);
  });

  it('TÉMOINS — les rangées non surfacées déclarent d’office à l’ouverture (la fenêtre ne les attend pas)', () => {
    const { heroes, E } = setup();
    const parts: CounterParticipant[] = [
      { id: heroes[0].id, interactive: true, result: null },
      { id: E.id, interactive: false, result: null },
      { id: heroes[1].id, interactive: false, result: null },
    ];
    const out = autoDeclareWitnessRows(parts, [live(heroes[0].id), live(E.id), live(heroes[1].id)], banc.getState().catalogue);
    expect(out[0].declared, 'la rangée surfacée déclare depuis son siège').toBeUndefined();
    const witnesses = out.slice(1);
    expect(witnesses.every((p) => !!p.declared), 'les témoins sont déclarés').toBe(true);
    expect(witnesses.filter((p) => p.declared === 'solo').length, 'le meilleur contre-lanceur témoin contrerait, les autres passent').toBe(1);
  });

  it('CADENCE — le drive DÉCLARE d’abord les rangées de ce siège, puis les fait toutes chanter', () => {
    const { heroes, E } = setup();
    const [h1, h2, h3] = heroes;
    freezeCast(E, h1);
    for (const h of heroes) affaiblir(h.id); // chants ratés : la lice reste ouverte du premier au dernier
    openWindow([h1.id, h2.id, h3.id]);
    seedBattleRng(11);
    banc.getState().jetLancer('contreSort');
    expect(banc.getState().pendingCounterspell!.participants.every((p) => !p.result), 'phase 1 : rien ne part').toBe(true);
    banc.getState().jetRegler('contreSort', 'declaration', 'solo');
    expect(banc.getState().pendingCounterspell!.participants.every((p) => p.declared === 'solo')).toBe(true);
    banc.getState().jetLancer('contreSort');
    expect(banc.getState().pendingCounterspell!.participants.filter((p) => p.result).length,
      'phase 2 : chaque rangée du siège chante').toBe(3);
  });

  it('COOP — déclarer est un geste de RANGÉE : son possesseur agit, les autres sont refusés', () => {
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    freezeCast(E, h1);
    openWindow([h1.id, h2.id]);
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { [h1.id]: 1, [h2.id]: 2 }, slots: [0, 1, 2, 0] } as Jeu['net'] });
    const s = banc.getState();
    expect(intentAllowedFor(s, 1, 'jetRegler', ['contreSort', 'declaration', 'solo', h1.id]), 'le siège qui possède la rangée').toBe(true);
    expect(intentAllowedFor(s, 2, 'jetRegler', ['contreSort', 'declaration', 'solo', h1.id]), 'un autre siège ne déclare pas à sa place').toBe(false);
    expect(intentAllowedFor(s, 0, 'jetRegler', ['contreSort', 'declaration', 'solo', h1.id]), 'l’hôte non plus').toBe(false);
    expect(intentAllowedFor(s, 1, 'jetRegler', ['contreSort', 'declaration', 'solo']), '« tout déclarer » : qui tient une rangée vierge').toBe(true);
    expect(intentAllowedFor(s, 0, 'jetRegler', ['contreSort', 'declaration', 'solo']), '« tout déclarer » : pas qui n’en tient aucune').toBe(false);
    // Et le geste a un EFFET chez son possesseur (chemin réel, pas seulement l'autorisation).
    banc.setState({ net: { ...banc.getState().net, mySeat: 1 } as Jeu['net'] });
    declare(h1.id, 'solo');
    expect(row(h1.id).declared, 'le possesseur déclare sa rangée').toBe('solo');
    declare(h2.id, 'passer');
    expect(row(h2.id).declared, 'la rangée d’un autre siège reste inerte ici').toBeUndefined();
    // SOLO : un seul siège, il tient tout.
    banc.setState({ net: { ...banc.getState().net, ...NET0 } as Jeu['net'] });
    declare(h2.id, 'passer');
    expect(row(h2.id).declared, 'en solo le joueur déclare toutes ses rangées').toBe('passer');
  });
});
