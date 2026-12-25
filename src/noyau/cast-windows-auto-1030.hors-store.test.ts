import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import { castSpell, openCastCascade } from './combatFlow';
import { tickCombatAuto } from './combatAuto';
import { seedBattleRng } from './battleRng';
import { setCadence } from '../engine/cadence';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { reluDans } from './combatDeTest.testkit';
import { draineEtapes } from './cascade.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/**
 * #1030 — la cadence AUTO résout les FENÊTRES RÉACTIVES de l'étape `jet:'incantation'` (Contre-sort #1028,
 * opposition de cible #949) comme elle résout les jets de la cascade. Sans politique, le drive de
 * l'étape (`jetLancer('incantation')`/`jetValider('incantation')`) ne pouvait traverser ni l'une ni l'autre — `jetValider('incantation')`
 * s'abstient sous Contre-sort, `jetValider('opposition')` refuse d'agréger tant qu'une rangée interactive
 * n'a pas jeté — et la chaîne attendait sous Auto-combat + siège MJ un clic qui ne vient jamais.
 * Ici : chaque fenêtre se résout SANS clic, l'issue reste celle des agrégations canoniques, et la
 * cadence MANUELLE ne bouge pas.
 */
const NET0 = { mode: 'local' as const, mySeat: 0, gmSeat: undefined, ownership: {} };

/** Sorcier + `n` ennemis (`magick` = contre-lanceurs), siège MJ posé, aucune incantation en cours. */
function setup(spells: string[], n = 1, magick = true) {
  const hero = createHero({ idNeuf: idsDeTest,
    speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W',
    careerTalent: { id: 'magie-mineure' }, seed: 707,
  });
  hero.spells = spells;
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  const enemies = b.combatants.filter((c) => c.kind === 'ennemi');
  enemies.slice(n).forEach((e) => (e.dead = true));
  const cibles = enemies.slice(0, n);
  cibles.forEach((E, i) => {
    E.characteristics.intelligence = 48; E.characteristics['force-mentale'] = 53;
    if (magick) { E.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }]; E.spells = ['carreau']; }
    E.pos = { x: 12 + i, y: 10 };
    E.dispelledThisRound = undefined;
  });
  H.pos = { x: 10, y: 10 };
  H.wounds = blessuresDeBase(99, 99, H);
  banc.setState({
    battle: { ...b }, pendingCastOpposition: null, pendingCast: null, pendingCascade: null,
    net: { ...banc.getState().net, ...NET0, gmSeat: 0 } as Jeu['net'],
  });
  return { H: reluDans(banc.getState, H), cibles: cibles.map((c) => reluDans(banc.getState, c)) };
}

describe('#1030 — Contre-sort : politique d’auto-résolution de la cadence AUTO', () => {
  /** Le héros incante sur le 1ᵉʳ ennemi, candidat au Contre-sort tenu par le siège MJ. */
  function openWindow(H: Combatant, target: Combatant) {
    castSpell(banc.getState, banc.setState, H, target, 'flechette', null);
    banc.getState().jetLancer('incantation');
  }

  it('a — Auto-combat + siège MJ : le Contre-sort du candidat tenu se joue sans clic, la chaîne va au bout', () => {
    banc.getState().ensemencerLeTirage(3);
    setCadence('auto');
    const { H, cibles } = setup(['flechette']);
    seedBattleRng(11);
    openWindow(H, cibles[0]);
    const declarations: [string | undefined, string][] = [];
    const stop = banc.subscribe((etat) => {
      const decl = etat.pendingCascade?.participants.find((st) => st.kind === 'declaration-de-contre-sort' && st.chosen);
      if (decl && !declarations.length) declarations.push([decl.actorId, decl.chosen!]);
    });

    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);
    stop();

    const s = banc.getState();
    expect(declarations, 'candidat tenu, pas témoin : sa déclaration a pris son défaut sans clic').toEqual([[cibles[0].id, 'solo']]);
    expect(s.pendingCast, 'l’incantation est appliquée, plus rien à cliquer').toBeNull();
    expect(s.pendingCascade, 'la situation d’incantation est refermée').toBeNull();
    expect(cibles[0].dispelledThisRound, 'le contre-lanceur a bien contré (essai consommé, LDB 46 l.156)').toBe(true);
  });

  it('b — cadence MANUELLE : la déclaration du candidat attend le MJ', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H, cibles } = setup(['flechette']); // cadence manuelle (défaut)
    seedBattleRng(11);
    openWindow(H, cibles[0]);
    banc.getState().jetValider('incantation');

    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);

    const s = banc.getState();
    const p = s.pendingCascade!;
    expect(p.participants[p.cursor], 'personne n’a déclaré à la place du MJ').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: cibles[0].id });
    expect(cibles[0].dispelledThisRound).toBeFalsy();
    expect(s.pendingCast, 'l’incantation reste figée').toBeTruthy();
  });

  it('c — le drive ne re-tire plus à vide : plus aucun beat en vol une fois la chaîne close', () => {
    banc.getState().ensemencerLeTirage(3);
    setCadence('auto');
    const { H, cibles } = setup(['flechette']);
    seedBattleRng(11);
    openWindow(H, cibles[0]);
    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);
    expect(banc.enAttente(), 'la boucle de drive s’est ARRÊTÉE (elle re-tirait à vide sans fin)').toBe(0);
  });

  /** POSSESSION (#1005) : le pilote d'un siège en Auto-combat ne tranche pas l'étape d'un candidat qu'un autre siège tient. */
  it('e — Auto-combat au siège 0, candidat tenu par le siège MJ 1 : sa déclaration attend son siège', () => {
    banc.getState().ensemencerLeTirage(3);
    setCadence('auto');
    const { H, cibles } = setup(['flechette']);
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: 1, ownership: {} } as Jeu['net'] });
    seedBattleRng(11);
    openWindow(H, cibles[0]);

    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);

    const s = banc.getState();
    const p = s.pendingCascade!;
    expect(p.participants[p.cursor], 'la déclaration du MJ tient le curseur, non tranchée').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: cibles[0].id });
    expect(p.participants[p.cursor].chosen).toBeUndefined();
    expect(cibles[0].dispelledThisRound, 'son essai du Round n’est pas engagé à sa place').toBeFalsy();
    expect(s.pendingCast, 'le Sort ne s’applique pas par-dessus').toBeTruthy();
  });
});

/**
 * MÊME CLASSE, MÊME PATRON — l'opposition de cible (`SpellSpec.opposed`) s'ouvre DANS la même étape
 * `cast`, APRÈS le Contre-sort (joué à la cession de l'hôte, puis `jetValider('incantation')`, puis
 * `jetValider('opposition')`, `cast-chain-order.hors-store.test.ts`) — POUR UNE MÊME INCANTATION, les deux ne sont jamais dues ensemble. Son
 * blocage était PIRE qu'une attente —
 * `jetValider('opposition')` refusant d'agréger, le drive repassait par `jetValider('incantation')`, qui RÉOUVRAIT la
 * fenêtre (`openCastOppositionStep`) et jetait les jets déjà faits.
 */
describe('#1030 — opposition de cible : même politique d’auto-résolution', () => {
  /** Incantation OPPOSÉE figée DANS sa cascade — mêmes coutures que `cast-opposition.hors-store.test.ts` (jet
   *  contrôlé posé sur `pendingCast`, situation hébergée par `openCastCascade`) : le drive d'auto-cadence
   *  y trouve l'étape `jet:'incantation'` réelle. Aucun contre-lanceur en lice (cible sans Langue (Magick)). */
  function frozenOpposedCast(H: Combatant, target: Combatant) {
    banc.setState({
      pendingCastOpposition: null,
      pendingCast: {
        casterId: H.id, targetId: target.id, spellId: 'parole-de-tzeentch', missile: false,
        counterspellRouted: true, // le moment de la Dissipation est passé (aucun candidat)
        result: { cast: true, roll: 30, target: 70, sl: 4, isCritical: false, isFumble: false },
      },
    } as unknown as Partial<Jeu>);
    openCastCascade(banc.getState, banc.setState, H);
    expect(banc.getState().pendingCascade?.participants[0].jet).toBe('incantation');
  }
  /** Dernier `opposedOutcome` posé par `jetValider('opposition')` (le Sort s'applique dans la foulée). */
  function captureOutcome() {
    let last: unknown = null;
    const stop = banc.subscribe((s) => { if (s.pendingCast?.opposedOutcome) last = s.pendingCast.opposedOutcome; });
    return { read: () => last, stop };
  }

  it('a — Auto-combat + siège MJ : la fenêtre d’opposition se résout SANS clic, la chaîne va au bout', () => {
    banc.getState().ensemencerLeTirage(11);
    setCadence('auto');
    const { H, cibles } = setup(['parole-de-tzeentch'], 1, false);
    seedBattleRng(11);
    frozenOpposedCast(H, cibles[0]);
    // TÉMOIN : la fenêtre passe VRAIMENT par l'opposition (sinon un « rien ne s'ouvre » serait vert).
    const vu = { ouverte: false, jetee: false };
    const stop = banc.subscribe((s) => {
      if (!s.pendingCastOpposition) return;
      vu.ouverte = true;
      if (s.pendingCastOpposition.participants.some((p) => p.result)) vu.jetee = true;
    });

    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);
    stop();

    expect(vu.ouverte, 'la chaîne a bien OUVERT la fenêtre d’opposition').toBe(true);
    expect(vu.jetee, 'sa rangée surfacée a été JETÉE par le drive, pas contournée').toBe(true);
    const s = banc.getState();
    expect(s.pendingCastOpposition, 'la fenêtre d’opposition s’est résolue seule').toBeNull();
    expect(s.pendingCast, 'le Sort est appliqué, plus rien à cliquer').toBeNull();
    expect(s.pendingCascade, 'la situation d’incantation est refermée').toBeNull();
  });

  it('b — cadence MANUELLE : la rangée surfacée attend son joueur (inchangé)', () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, cibles } = setup(['parole-de-tzeentch'], 1, false); // cadence manuelle (défaut)
    seedBattleRng(11);
    frozenOpposedCast(H, cibles[0]);
    banc.getState().jetValider('incantation'); // le lanceur applique : l'opposition s'ouvre
    const part = banc.getState().pendingCastOpposition!.participants[0];
    expect(part.interactive, 'cible ENNEMIE sous siège MJ : rangée jouée').toBe(true);
    expect(part.result).toBeNull();

    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);

    const s = banc.getState();
    expect(s.pendingCastOpposition, 'personne n’a opposé à la place du MJ').toBeTruthy();
    expect(s.pendingCastOpposition!.participants[0].result).toBeNull();
    expect(s.pendingCast, 'le Sort ne s’applique pas sans son Test opposé').toBeTruthy();
  });

  it('c — le drive ne re-tire plus à vide : plus aucun beat en vol une fois la chaîne close', () => {
    banc.getState().ensemencerLeTirage(11);
    setCadence('auto');
    const { H, cibles } = setup(['parole-de-tzeentch'], 1, false);
    seedBattleRng(11);
    frozenOpposedCast(H, cibles[0]);
    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);
    expect(banc.enAttente(), 'la boucle de drive s’est ARRÊTÉE (elle réouvrait la fenêtre sans fin)').toBe(0);
  });

  it('d — l’issue auto est celle de l’agrégation d’`jetValider(\'opposition\')` (référence manuelle, même dé)', () => {
    // (1) référence MANUELLE : la rangée du MJ oppose son Test, « Appliquer » agrège.
    banc.getState().ensemencerLeTirage(11);
    const manual = setup(['parole-de-tzeentch'], 1, false);
    seedBattleRng(23);
    frozenOpposedCast(manual.H, manual.cibles[0]);
    banc.getState().jetValider('incantation');
    const capM = captureOutcome();
    banc.getState().jetLancer('opposition', manual.cibles[0].id);
    const rowRef = banc.getState().pendingCastOpposition!.participants[0].result;
    banc.getState().jetValider('opposition');
    capM.stop();
    const ref = capM.read();
    expect(rowRef, 'référence non vide : la rangée a bien opposé').toBeTruthy();
    expect(ref, 'l’agrégation a bien déposé son `opposedOutcome`').toBeTruthy();

    // (2) MÊME dé, résolu par la CADENCE AUTO.
    banc.getState().ensemencerLeTirage(11);
    setCadence('auto');
    const auto = setup(['parole-de-tzeentch'], 1, false);
    seedBattleRng(23);
    frozenOpposedCast(auto.H, auto.cibles[0]);
    const capA = captureOutcome();
    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);
    capA.stop();
    expect(capA.read()).toEqual(ref);
  });

  /** PORTÉE DU SLOT — la fenêtre d'opposition ne survit pas à l'incantation qu'elle oppose : elle est
   *  purgée à l'ouverture d'un combat, comme `pendingCast` (`stateFields`).
   *  Contrôle de causalité du juge de #1030 (P-B2) : une fenêtre ORPHELINE d'un combat précédent
   *  bloquait, via la garde d'idempotence, l'application d'une incantation NON opposée du suivant. */
  it('e — une fenêtre d’opposition ne SURVIT PAS à son combat (aucun orphelin ne bloque le combat suivant)', () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, cibles } = setup(['parole-de-tzeentch', 'flechette'], 1, false);
    seedBattleRng(11);
    frozenOpposedCast(H, cibles[0]);
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCastOpposition, 'une fenêtre d’opposition est ouverte').toBeTruthy();

    banc.getState().lancerLeCombat('enc-mutants'); // combat SUIVANT
    draineEtapes(banc.getState);
    expect(banc.getState().pendingCastOpposition, 'le slot est PURGÉ avec l’incantation qu’il opposait').toBeNull();

    // …et une incantation NON opposée du nouveau combat s'applique normalement.
    const b = banc.getState().battle!;
    const H2 = b.combatants.find((c) => c.kind === 'heros')!;
    const E2 = b.combatants.find((c) => c.kind === 'ennemi')!;
    banc.setState({
      pendingCast: {
        casterId: H2.id, targetId: E2.id, spellId: 'flechette', missile: true, counterspellRouted: true,
        result: { cast: true, roll: 30, target: 70, sl: 4, isCritical: false, isFumble: false },
      },
    } as unknown as Partial<Jeu>);
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCast, 'le Sort s’applique — plus rien ne le bloque').toBeNull();
  });
});
