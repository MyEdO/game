/**
 * L'OFFRE DE FRAPPE SUIVANTE (#5636) : un enchaînement ouvert par un coup (balayage `pendingCleave`, LDB 14 l.9,
 * LDB 85 l.362) est UNE étape `attaque` de l'attaquant, poussée derrière ce que le coup a poussé, dans la fenêtre
 * d'insertion de son hôte (`cascade.passerLEtapeCourante`) ; la frappe suivante pose son slot sur elle.
 */
import { avanceEtapeCascade, jouerLaFrappe } from './cascade.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { poserLElan } from '../engine/elan';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import { t } from '../i18n';
import type { AttackResult } from '../engine/modeDeCombat';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { coupFerme, champTenu } from './targetingHolder';
import { pushDisplay } from './rollSeam';
import { openAttackCascade } from './combat/attaque';
import { PASSE } from './laissezPasser.testkit';
import { idDeLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours, reglerLAttaque } from './combat/attaqueEnCours';
import { attaqueOrpheline } from './etapeDAttaque';
import { incantationOrpheline } from './etapeDIncantation';
import { fixtureText } from '../i18n/fixtureText';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = (): JeuDuNoyau => banc.getState();
const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const epee: Weapon = { name: 'Épée', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'ep', qualities: [] } as unknown as Weapon;
const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }): Combatant =>
  (combattantDeTest({ id, label: id, camp, characteristics: { ...chars }, conditions: [], engagedWith: [], skills: [], talents: [],
    weapons: [epee], advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(200),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4 }));
/** Une touche d'un plus grand : elle ouvre le balayage (LDB 85 l.362). */
const touche = (): AttackResult => (naitreLaTouche({ cleave: true, attackerRoll: 10, netSL: 5, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST, damage: 1, woundsLost: 1 }, 'gardee'));

/** Héros Énorme à Assaut féroce (LDB 10 l.72) au contact de trois ennemis ; `gmSeat` : le siège qui tient les ennemis. */
function monte(gmSeat: number | undefined): Combatant {
  seedBattleRng(7);
  const h = mk('h', 'groupe', { x: 1, y: 1 });
  h.size = 'enorme'; h.characteristics['capacite-de-combat'] = 95; poserLElan(h, 3);
  h.talents = [{ talentId: 'assaut-feroce', times: 1 }] as Combatant['talents'];
  const ennemis = [mk('e1', 'ennemis', { x: 2, y: 1 }), mk('e2', 'ennemis', { x: 1, y: 2 }), mk('e3', 'ennemis', { x: 0, y: 1 })];
  for (const e of ennemis) { e.characteristics['capacite-de-combat'] = 5; e.characteristics.agilite = 5; }
  const combatants = [h, ...ennemis];
  const battle = { combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: testScene(), pendingCascade: null, pendingCleave: null, pendingDualStrike: null,
    net: { ...g().net, mode: 'local', mySeat: 0, gmSeat, ownership: {} } });
  return h;
}

/** La frappe primaire sur `e1`, ouverte par la porte de l'attaque (`openAttackCascade`) et validée par sa fenêtre, puis la gratuite d'Assaut féroce, jetée dans la sienne ; rend les ids des étapes au curseur publiées en hôte orphelin. */
function frappePrimaire(): string[] {
  const fautes: string[] = [];
  const desabonner = banc.subscribe((s) => {
    const pc = s.pendingCascade;
    const st = pc?.participants[pc.cursor];
    if (attaqueOrpheline(s, st) || incantationOrpheline(s, st)) fautes.push(st!.id);
  });
  openAttackCascade(g, banc.setState, { attackerId: 'h', targetId: 'e1', location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
  reglerLAttaque(banc.getState, banc.setState, { passe: PASSE,  result: touche(), defenseEnv: { parade: [], esquive: [] } });
  g().jetValider('cascade');
  avanceEtapeCascade(g, undefined, () => 'avantage');
  jouerLaFrappe(g, 12);
  desabonner();
  return fautes;
}

const offres = (s: Jeu) => (s.pendingCascade?.participants ?? []).filter((st) => st.kind === 'jetDAttaque' && !st.committed && st.actorId === 'h');

describe('#5636 — l’offre de frappe suivante est une étape de la séquence de combat', () => {
  it('Assaut féroce rouvre le balayage dans le même coup : une seule offre, au curseur, derrière l’hôte validé', () => {
    monte(undefined);
    expect(frappePrimaire(), 'aucun état publié n’a un hôte orphelin au curseur').toEqual([]);
    const s = g();
    expect(s.battle!.combatants.find((c) => c.id === 'h')!.freeAttacksThisRound?.['assaut-feroce'], 'prémisse : la gratuite d’Assaut féroce a frappé').toBe(1);
    expect(s.pendingCleave?.attackerId, 'le balayage est ouvert').toBe('h');
    const seq = s.pendingCascade!;
    expect(offres(s), 'une seule offre').toHaveLength(1);
    expect(seq.participants[seq.cursor].id, 'le curseur est sur l’offre').toBe(offres(s)[0].id);
    expect(seq.participants[0], 'l’hôte primaire est validé').toMatchObject({ kind: 'jetDAttaque', committed: true });
    g().jetValider('cascade');
    expect(g().pendingCascade?.participants[g().pendingCascade!.cursor]?.id, 'un « Suivant » ne franchit pas l’offre tant que le balayage tient la main').toBe(offres(s)[0].id);
  });

  it('siège MJ : la défense de la gratuite précède l’offre, qui reste la dernière étape', () => {
    monte(1);
    expect(frappePrimaire(), 'aucun état publié n’a un hôte orphelin au curseur').toEqual([]);
    const seq = g().pendingCascade!;
    const jets = seq.participants.map((st) => `${st.kind}${st.committed ? '[C]' : ''}`);
    const defense = seq.participants.findIndex((st) => st.kind === 'jetDeDefense');
    const offre = seq.participants.findIndex((st) => st.kind === 'jetDAttaque' && !st.committed);
    expect(defense, `la gratuite ouvre la défense de l’ennemi tenu par le MJ — ${jets.join(', ')}`).toBeGreaterThan(0);
    expect(offre, `l’offre suit la défense de la gratuite — ${jets.join(', ')}`).toBeGreaterThan(defense);
    expect(offre, 'l’offre est la dernière étape').toBe(seq.participants.length - 1);
    expect(seq.cursor, 'le curseur est sur la défense').toBe(defense);
    expect(coupFerme(g()), 'la défense de la gratuite tient le coup ouvert').toBe(false);
    jouerLaDefense(g);
    const apres = g();
    expect(offres(apres), 'la défense jouée, toujours une seule offre').toHaveLength(1);
    expect(apres.pendingCascade!.participants[apres.pendingCascade!.cursor].id, 'le curseur rejoint l’offre').toBe(offres(apres)[0].id);
    expect(coupFerme(apres), 'sur l’offre, le coup est fermé : la frappe suivante est jouable').toBe(true);
  });

  it('siège MJ : un coup joué derrière l’offre qui ferme le balayage la retire de la séquence (plus aucune cible)', () => {
    monte(1);
    frappePrimaire();
    const offre = offres(g())[0];
    expect(offre, 'prémisse : l’offre attend derrière la défense de la gratuite').toBeDefined();
    // Les deux autres ennemis tombent avant la défense : la gratuite jouée ne laisse aucune cible au balayage (LDB 14 l.9).
    const b = g().battle!;
    for (const c of b.combatants) if (c.id === 'e2' || c.id === 'e3') c.dead = true;
    banc.setState({ battle: { ...b } });
    g().jetLancer('cascade', idDeLaDefense(g()));
    const fautes: string[] = [];
    const desabonner = banc.subscribe((s) => {
      const pc = s.pendingCascade;
      const st = pc?.participants[pc.cursor];
      if (attaqueOrpheline(s, st) || incantationOrpheline(s, st)) fautes.push(st!.id);
    });
    g().jetValider('cascade');
    desabonner();
    expect(g().pendingCleave, 'le balayage est fermé').toBeNull();
    expect(fautes, 'aucun état publié n’a un hôte orphelin au curseur').toEqual([]);
    expect((g().pendingCascade?.participants ?? []).some((st) => st.id === offre.id), 'l’offre est sortie de la séquence').toBe(false);
  });

  it('une étape non validée derrière l’offre laisse la frappe suivante jouable', () => {
    monte(undefined);
    frappePrimaire();
    pushDisplay(banc.setState, (index) => ({ id: `fuite-${index}`, kind: 'mouvementDeFuite', label: t('step.fuite'), actorId: 'e2' }));
    const seq = g().pendingCascade!;
    expect(seq.participants[seq.cursor].id, 'prémisse : le curseur reste sur l’offre').toBe(offres(g())[0].id);
    expect(seq.participants[seq.participants.length - 1]?.committed, 'prémisse : une étape non validée suit l’offre').toBeFalsy();
    expect(coupFerme(g())).toBe(true);
    expect(champTenu(g()), 'la carte n’attend aucune fenêtre').toBe(false);
    const cible = g().battle!.combatants.find((c) => c.camp === 'ennemis' && !g().pendingCleave!.hitIds.includes(c.id))!;
    g().frapperEnBalayage(cible.id);
    expect(attaqueEnCours(g()), 'la frappe suivante est posée sur l’offre').toMatchObject({ targetId: cible.id, cleave: true });
  });

  it('renoncer ferme l’enchaînement avec son offre : validée au curseur, dans le même état', () => {
    monte(undefined);
    frappePrimaire();
    const offre = offres(g())[0];
    g().fenetreFermer('frappeMortelle');
    const s = g();
    expect(s.pendingCleave).toBeNull();
    expect(offres(s), 'plus aucune offre').toHaveLength(0);
    expect(s.pendingCascade?.participants.find((st) => st.id === offre.id)?.committed ?? true).toBe(true);
  });
});
