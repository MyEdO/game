import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { collectRoundEndPsych, openRoundStartPsych } from './combat/psychologie';
import { delierLeHorsDeCombat } from './combat/coup';
import { cloreLaReprise } from './combat/finDeCombat';
import { runCombatHooks } from './combatHooks';
import { openRoundEndCascade } from './combat/passageDuTour';
import { openScriptedPsych } from './encounterPsychFlow';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { faitsDe } from '../engine/faits';
import { ciblePsy } from '../engine/psych/ciblage';
import { nomDe } from '../engine/nom';
import type { EntreeDuJournal } from '../engine/journal';
import type { BatchParticipant } from './pendings/cascade';
import { drFixe, jete, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { setCadence, type Cadence } from '../engine/cadence';

/**
 * Les Tests de Psychologie disent ce qu'ils ont FAIT (#4574) : la sortie de la branche appliquée, faits typés, sur la
 * rangée et au journal, par les trois chemins (bande de combat, rangée sans pilote, bande de rencontre). Terreur :
 * LDB 21 l.54, l.56 ; Peur : LDB 21 l.25.
 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const g = () => banc.getState();
const lu = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;
const brise = (cible: string, valeur: number) => expect.objectContaining({ genre: 'etat', cible, id: 'brise', valeur });
const psy = (cible: string, id: string, valeur: 1 | -1) => expect.objectContaining({ genre: 'psychologie', cible, id, valeur });

/** Un héros face à un ennemi en vue, tous deux sans Psychologie ; `prep` les règle avant la passe. */
function combat(prep: (H: Combatant, E: Combatant) => void) {
  const party = [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })];
  banc.setState({ party });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  g().ensemencerLeTirage(2);
  const b = g().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  b.combatants.filter((c) => c.camp === 'ennemis' && c.id !== E.id).forEach((e) => (e.dead = true));
  H.pos = { x: 10, y: 10 };
  E.pos = { x: 11, y: 10 };
  for (const c of [H, E]) { c.size = 'moyenne'; c.causesPeur = undefined; c.causesTerreur = undefined; c.psychState = []; c.psychTraits = []; }
  E.characteristics['force-mentale'] = 90;
  prep(H, E);
  banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id) }, pendingCascade: null });
  return { H: H.id, E: E.id };
}

/** Lance la rangée de `id` de la bande courante, y pose le dé `de(cible)` comme le joueur le choisit, valide, et rend la
 *  rangée dénouée avec son jet. */
function jouerLaRangee(id: string, de: (cible: number) => number): { rangee: BatchParticipant; dr: number } {
  g().jetLancer('cascadeEnBande', id);
  const pc = g().pendingCascade!;
  const cible = pc.participants[pc.cursor].participants!.find((p) => p.id === id)!.target!;
  g().jetImposerLeResultat('cascadeEnBande', de(cible), id);
  const posee = g().pendingCascade!;
  const rangee = posee.participants[posee.cursor].participants!.find((p) => p.id === id)!;
  g().jetValider('cascade');
  return { rangee, dr: jete(rangee.result).sl };
}

/** La source d'un fait de Psychologie : la Psychologie `id`, au nom de la créature `E` qui la cause. */
const nommee = (E: string, id: string) => ({ entite: { kind: 'psychologie', id }, libelle: nomDe(lu(E)) });

/** Un échec : le dé 99, sous toute cible de Calme d'un humain. */
const RATE = () => 99;

describe('Terreur ratée : Brisé = Indice + DR inférieurs à 0, puis la Peur héritée (LDB 21 l.54, l.56)', () => {
  it('bande de combat : sur la rangée et au journal, la source nommée', () => {
    const { H, E } = combat((_h, e) => { e.size = 'enorme'; }); // Terreur 2
    openRoundStartPsych(g, banc.setState);
    const l0 = g().battle!.log.length;
    const { rangee, dr } = jouerLaRangee(H, RATE);
    expect(dr).toBeLessThan(0);
    const attendu = [brise(H, 2 - dr), psy(H, 'peur', 1)];
    expect(rangee.faits).toEqual(attendu);
    const entrees = g().battle!.log.slice(l0).map((l) => l.entree).filter((e) => e.sorte === 'fait');
    expect(faitsDe(entrees)).toEqual(attendu);
    expect(entrees.map((e) => e.sorte === 'fait' && e.source)).toEqual([nommee(E, 'terreur'), nommee(E, 'terreur')]);
  });

  it('rangée sans pilote (ennemi) : au journal de combat, Brisé égal à ce que porte la cible', () => {
    const { E } = combat((h, e) => { h.size = 'enorme'; e.characteristics['force-mentale'] = 1; });
    const l0 = g().battle!.log.length;
    openRoundStartPsych(g, banc.setState);
    const faits = faitsDe(g().battle!.log.slice(l0).map((l) => l.entree));
    const pions = lu(E).conditions.find((c) => c.id === 'brise')!.value;
    expect(pions).toBeGreaterThanOrEqual(2);
    expect(faits).toEqual([brise(E, pions), psy(E, 'peur', 1)]);
  });

  it('bande de rencontre : sur la rangée et au journal', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [h], pendingCascade: null, battle: null });
    openScriptedPsych(g, banc.setState, 'terreur', 3, 'Un spectre hurlant', [h]);
    const j0 = g().journal.length;
    const { rangee, dr } = jouerLaRangee(h.id, RATE);
    expect(dr).toBeLessThan(0);
    const attendu = [brise(h.id, 3 - dr), psy(h.id, 'peur', 1)];
    expect(rangee.faits).toEqual(attendu);
    expect(faitsDe(g().journal.slice(j0))).toEqual(attendu);
  });
});

describe('Peur de combat : le Test étendu dit sa conséquence, jamais l’issue (LDB 21 l.25)', () => {
  const peurEntamee = (calmeDR: number) => combat((h, e) => {
    e.size = 'grande';
    h.psychState = [{ type: 'peur', sourceId: e.id, indice: 3, calmeDR, lastTestRound: (g().battle?.round ?? 1) - 2 }];
  });
  const fin = () => openRoundEndCascade(g, banc.setState);

  it('surmontée : exactement un fait −1', () => {
    const { H } = peurEntamee(2);
    fin();
    const { rangee, dr } = jouerLaRangee(H, (cible) => cible - 10);
    expect(dr).toBeGreaterThanOrEqual(1);
    expect(rangee.outcome!.map((l) => l.entree)).toEqual([expect.objectContaining({ sorte: 'fait', fait: psy(H, 'peur', -1) })]);
  });

  it('qui tient et progresse : l’entrée `etendu` porte son cumul, sa source et son Indice', () => {
    const { H, E } = peurEntamee(0);
    fin();
    const { rangee, dr } = jouerLaRangee(H, (cible) => cible - 10);
    expect(dr).toBe(1);
    const attendu: EntreeDuJournal = { sorte: 'etendu', test: 'peur', porteur: nomDe(lu(H)), objet: nomDe(lu(E)), cumul: 1, cible: 3 };
    expect(rangee.outcome!.map((l) => l.entree)).toEqual([attendu]);
  });
});

describe('Peur neuve posée sans Test au début du Round : un fait, la source nommée (LDB 21 l.25)', () => {
  it('au journal de combat', () => {
    const { H, E } = combat((_h, e) => { e.size = 'grande'; });
    const l0 = g().battle!.log.length;
    openRoundStartPsych(g, banc.setState);
    expect(g().battle!.log.slice(l0).map((l) => l.entree)).toEqual([expect.objectContaining({ sorte: 'fait', fait: psy(H, 'peur', 1), source: nommee(E, 'peur') })]);
  });
});

describe('rangée qu’aucune fenêtre ne montre : son jet au journal de combat, une fois, avant sa conséquence (#4574)', () => {
  const cas: [string, Cadence | null, (h: Combatant, e: Combatant) => Combatant][] = [
    ['ennemi', null, (h, e) => { h.size = 'enorme'; e.characteristics['force-mentale'] = 1; return e; }],
    ['héros tenu en cadence rapide', 'rapide', (h, e) => { e.size = 'enorme'; h.characteristics['force-mentale'] = 1; return h; }],
    ['héros tenu en cadence auto', 'auto', (h, e) => { e.size = 'enorme'; h.characteristics['force-mentale'] = 1; return h; }],
    ['héros non tenu', null, (h, e) => { e.size = 'enorme'; h.characteristics['force-mentale'] = 1; h.aiControlled = true; return h; }],
  ];
  for (const [nom, cadence, prep] of cas) {
    it(nom, () => {
      if (cadence) setCadence(cadence);
      let porteur = '';
      combat((h, e) => { porteur = prep(h, e).id; });
      const l0 = g().battle!.log.length;
      openRoundStartPsych(g, banc.setState);
      const entrees = g().battle!.log.slice(l0).map((l) => l.entree);
      const [jet, ...suite] = entrees;
      expect(jet).toEqual(expect.objectContaining({ sorte: 'jet', reussi: false, camp: expect.objectContaining({ nom: nomDe(lu(porteur)) }) }));
      const dr = jet.sorte === 'jet' ? jet.camp.dr! : 0;
      expect(suite).toEqual([
        expect.objectContaining({ sorte: 'fait', fait: brise(porteur, 2 + Math.max(0, -dr)) }),
        expect.objectContaining({ sorte: 'fait', fait: psy(porteur, 'peur', 1) }),
      ]);
    });
  }
});

describe('La Peur entamée à la rencontre se reprend au combat ouvert dans la même scène (LDB 21 l.25)', () => {
  it('au DR cumulé où le Test de rencontre l’a laissée', () => {
    const sc = testScene();
    const source = sc.entities.find((e) => e.kind === 'personnage')!.id;
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    h.psychTraits = [{ type: 'phobie', cible: ciblePsy.individu(source), indice: 3 }];
    banc.setState({ party: [h] });
    g().lancerLaScene(sc);
    const pc = g().pendingCascade!;
    const [bande] = pc.participants;
    expect(bande.psychologieDeRencontre).toMatchObject({ kind: 'peur', sourceId: source, indice: 3 });
    banc.setState({ pendingCascade: { ...pc, participants: [{ ...bande, participants: bande.participants!.map((r) => ({ ...r, result: { roll: 12, target: r.target, sl: drFixe(1), success: verdictFixe(true) } })) }] } });
    g().jetValider('cascade');
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    const H = lu(h.id);
    expect(H.psychState).toEqual([expect.objectContaining({ type: 'peur', sourceId: source, calmeDR: 1, surmontee: false })]);
    expect(collectRoundEndPsych(g, H, 1).filter((d) => d.kind === 'peur' && d.sourceId === source)).toEqual([expect.objectContaining({ indice: 3, prevDR: 1 })]);
  });
});

describe('La source hors de combat : la sortie de la Peur se dit au journal (LDB 21 l.25)', () => {
  const sousLaPeur = () => {
    const ids = combat((h, e) => { h.psychState = [{ type: 'peur', sourceId: e.id, indice: 3, calmeDR: 0 }]; });
    lu(ids.E).dead = true;
    return ids;
  };
  const dits = (l0: number) => faitsDe(g().battle!.log.slice(l0).map((l) => l.entree)).filter((f) => f.genre === 'psychologie');

  it('à la clôture d’une reprise, une seule fois', () => {
    const { H, E } = sousLaPeur();
    const l0 = g().battle!.log.length;
    cloreLaReprise(g, banc.setState, lu(E), [], H);
    expect(dits(l0)).toEqual([psy(H, 'peur', -1)]);
    expect(delierLeHorsDeCombat(g, lu(E))).toEqual([]);
  });

  it('au coup : `delierLeHorsDeCombat` la rend à l’appelant', () => {
    const { H, E } = sousLaPeur();
    expect(faitsDe(delierLeHorsDeCombat(g, lu(E)))).toEqual([psy(H, 'peur', -1)]);
  });

  it('au balayage de fin de Round, rangée à son porteur', () => {
    const { H } = sousLaPeur();
    const versees: [EntreeDuJournal, string | undefined][] = [];
    runCombatHooks('onRoundEnd', { get: g, set: banc.setState, battle: g().battle!, sink: (e: EntreeDuJournal, c?: Combatant) => { versees.push([e, c?.id]); } } as never);
    const psys = versees.filter(([e]) => e.sorte === 'fait' && e.fait.genre === 'psychologie');
    expect(psys).toEqual([[expect.objectContaining({ fait: psy(H, 'peur', -1) }), H]]);
  });
});

describe('le Talent d’un Groupe au Test de Psychologie que ce Groupe impose (LDB 10 l.544 ; ADE II 08 l.162 ; LDB 21 l.9)', () => {
  it.each(['haine', 'vice'])('%s : +1 DR face à ce Groupe, rien face à un autre', (talentId) => {
    const dr = (spec?: string) => {
      const { H } = combat((h, e) => {
        h.talents = spec ? [{ id: talentId, spec, times: 1 }] : [];
        h.psychTraits = [{ type: 'animosite', cible: ciblePsy.groupe('mort-vivant') }];
        e.groups = ['mort-vivant'];
      });
      openRoundStartPsych(g, banc.setState);
      const { rangee, dr: jet } = jouerLaRangee(H, () => 1);
      expect(rangee.psychGroups).toContain('mort-vivant');
      return jet;
    };
    const nu = dr();
    expect([dr('mort-vivant') - nu, dr('bete') - nu]).toEqual([1, 0]);
  });
});
