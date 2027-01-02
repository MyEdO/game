import { imposerAuSoin, lancerLeSoin, reglerLeSoin, validerLeSoin } from '../soin.testkit';
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import type { BattleState } from '../etatDeBataille';
import { applyAttackResult } from './toucheDuCoup';
import { applyOups } from './oups';
import { poserBattleRng, seedBattleRng } from '../battleRng';
import { avanceEtapeCascade, draineCascade } from '../cascade.testkit';
import { applyOps } from '../../engine/ops';
import { cleDeDe } from '../../engine/faitsDOp';
import { suffocationTick } from '../../engine/suffocation';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { deDeLaPartie, deSelonLaPlage } from '../../engine/dice.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import type { AttackResult } from '../../engine/modeDeCombat';
import { hasCondition } from '../../engine/conditions';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { donneeDe, faitDEtat, faitDePerte, TOUCHE_DE_TEST } from '../../engine/journal.testkit';
import { faitsDe } from '../../engine/faits';
import { critEntryCodexCategory } from '../../engine/critical';
import { faitsDuJournal } from '../combatLog.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { emptyScene } from '../monde/sceneNeuve';
import { naitreLaTouche } from '../../engine/modeDeCombat';

/** Une entrée du journal telle que l'hôte la rédige. */

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true }); });

/** #4911 — tout État posé à 0 Blessure a son fait, une fois, après la perte ;
 *  l'État que la prose de son producteur dit déjà (l'Hémorragie d'une passe de Chirurgie) n'a pas de ligne de plus.
 *  LDB 18 l.15 ; LDB 16 l.105 ; LDB 14 l.217 ; LDB 10 l.182. */

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const GRIFFES = { label: 'Griffes', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;
const PISTOLET = { uid: 'pist', label: 'Pistolet', type: 'distance', damage: { flat: 8 }, qualities: [{ id: 'poudre-noire' }] } as unknown as Weapon;

const combattant = (p: Partial<Combatant>): Combatant =>
  (combattantDeTest({
    characteristics: CHARS, wounds: blessuresDeBase(15), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    engagedWith: [], pos: { x: 0, y: 0 }, size: 'moyenne', weapons: [GRIFFES], items: [], fate: 0, traumas: [], critEntriesSuffered: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, bodyShape: 'humanoide',
    ...p,
  }));

/** « Hardi », héros sans État. */
const hardi = (avantage = 0) => combattant({ id: 'h1', label: 'Hardi', camp: 'groupe', advantage: elanFixe(avantage)});
/** « Gobelin saignant », ennemi important (hors Mort subite, LDB 18 l.46) à 3 PB, 1 Hémorragique. */
const gobelinSaignant = () => combattant({ id: 'e1', label: 'Gobelin', camp: 'ennemis', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 1 }], important: true } as Partial<Combatant>);

function combat(combatants: Combatant[]): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 12 * 60, pendingCascade: null, pendingFateSave: null });
}

describe('#4911 — les États posés à 0 Blessure sont dits', () => {
  it('coup exact sur un PNJ important porteur d’Hémorragique : la mise hors de combat est dite par À Terre puis Inconscient, au ton grave (LDB 18 l.15 ; LDB 16 l.105)', () => {
    seedBattleRng(1);
    const h = hardi();
    const g = gobelinSaignant();
    combat([h, g]);
    const coup: AttackResult = naitreLaTouche({ attackerRoll: 30, netSL: 3, location: 'corps', damage: 5, woundsLost: 3, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, h, g, GRIFFES, coup, { suite: { passe: PASSE } });
    draineCascade(banc.getState);
    expect(faitsDuJournal(banc.getState().battle!.log, 'etat').filter(({ fait }) => fait.cible === g.id)).toEqual([
      { kind: 'critique', fait: faitDEtat(g.id, 'a-terre') },
      { kind: 'critique', fait: faitDEtat(g.id, 'inconscient') },
    ]);
  });

  it('Critique dont le Test inline pose l’Inconscient avant la clôture du coup : À Terre posé et dit (LDB 18 l.15)', () => {
    seedBattleRng(1);
    const h = hardi();
    const g = gobelinSaignant();
    combat([h, g]);
    // Dé 33 : un double, Critique « Entaille douloureuse » dont le Test de Résistance raté pose l'Inconscient.
    const coup: AttackResult = naitreLaTouche({ attackerRoll: 33, netSL: 3, location: 'corps', damage: 6, woundsLost: 4, critical: true, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, h, g, GRIFFES, coup, { suite: { passe: PASSE } });
    draineCascade(banc.getState);
    const gobelin = banc.getState().battle!.combatants.find((c) => c.id === 'e1')!;
    expect(hasCondition(gobelin, 'inconscient')).toBe(true);
    expect(hasCondition(gobelin, 'a-terre'), 'À Terre posé malgré l’Inconscient').toBe(true);
    expect(faitsDe(banc.getState().battle!.log.map((l) => l.entree)).filter((f) => f.genre === 'etat' && f.id === 'a-terre' && f.cible === gobelin.id && f.valeur === 1), 'À Terre dit une fois').toHaveLength(1);
  });

  it('chute : le fait de la chute, puis la perte réelle, puis les faits de ses États, une fois chacun (LDB 15 l.80, l.84 ; MDG 70 l.33)', () => {
    const g = gobelinSaignant();
    g.station = 'greement' as never;
    const coque = combattantDeTest({ id: 'hull', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', upgrades: [{ id: 'nid-de-pie' }] });
    const des = new Map([[cleDeDe(0, 'hauteur'), 6], [cleDeDe(0, 'degats'), 9]]);
    expect(applyOps(g, [{ op: 'fall', hauteur: { table: { id: 'tomberDuGreement' } } } as never], { auteurId: null, idNeuf: idsDeTest, hull: coque, des }).map(donneeDe))
      .toEqual([
        { genre: 'chute', cible: g.id, camp: 'ennemis', valeur: 6, table: { id: 'tomberDuGreement' } },
        faitDePerte(g.id, 3, { pa: 'ignores', be: 'deduit' }),
        faitDEtat(g.id, 'a-terre'),
        faitDEtat(g.id, 'inconscient'),
      ]);
  });

  it('suffocation : la perte, puis les faits d’État, puis le décompte de BE Rounds (LDB 18 l.344)', () => {
    const h = hardi();
    poserLesBlessures(h, { ...h.wounds, current: 1 });
    h.activeEffects = [{ label: 'Ombres étrangleuses', bonus: 0, duration: { scale: 'rounds', left: 8 }, suffocates: true }];
    expect(suffocationTick(h).map(donneeDe)).toEqual([
      faitDePerte(h.id, 1, 'sans'),
      faitDEtat(h.id, 'a-terre'),
      faitDEtat(h.id, 'inconscient'),
      { genre: 'privation', cible: h.id, camp: 'groupe', besoin: 'air', valeur: 0, roundsAvantMort: 4 },
    ]);
  });

  it('suffocation au-dessus de 0 Blessure : la perte, puis l’Avantage qu’elle emporte (LDB 18 l.344 ; LDB 14 l.217)', () => {
    const h = hardi(3);
    poserLesBlessures(h, { ...h.wounds, current: 5 });
    h.activeEffects = [{ label: 'Ombres étrangleuses', bonus: 0, duration: { scale: 'rounds', left: 8 }, suffocates: true }];
    expect(suffocationTick(h).map(donneeDe)).toEqual([
      { genre: 'blessures', cible: h.id, camp: 'groupe', valeur: -1, mitigation: 'sans' },
      { genre: 'avantage', unite: 'avantage', cible: h.id, camp: 'groupe', valeur: -3, total: 0 },
    ]);
  });

  it('suffocation déjà à 0 Blessure : le fait d’Inconscient, puis le décompte (LDB 18 l.344)', () => {
    const h = hardi();
    poserLesBlessures(h, { ...h.wounds, current: 0 });
    h.activeEffects = [{ label: 'Ombres étrangleuses', bonus: 0, duration: { scale: 'rounds', left: 8 }, suffocates: true }];
    expect(suffocationTick(h).map(donneeDe)).toEqual([faitDEtat(h.id, 'inconscient'), { genre: 'privation', cible: h.id, camp: 'groupe', besoin: 'air', valeur: 0, roundsAvantMort: 4 }]);
  });

  it('Incident de Tir sur un tireur à 2 PB : le fait dit la perte réelle, aucune ligne de l’Oups n’en porte le nombre (LDB 14 l.34)', () => {
    seedBattleRng(1);
    const h = combattant({ id: 'h1', label: 'Hardi', camp: 'groupe', wounds: blessuresDeBase(15, 2), advantage: elanFixe(2), weapons: [PISTOLET] });
    combat([h, combattant({ id: 'e1', label: 'Brigand', camp: 'ennemis', pos: { x: 5, y: 0 } } as Partial<Combatant>)]);
    applyOups(banc.getState, banc.setState, h, PISTOLET, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 88, kind: 'misfire', label: 'Incident de Tir', explosion: { dr: 8 } }, new Map([['sauvegarde', 1], ['casse', 1]]));
    draineCascade(banc.getState);
    const journal = banc.getState().battle!.log.map((l) => l.entree);
    const iPerte = journal.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'blessures');
    expect(faitsDe(journal).filter((f) => f.genre === 'blessures'), 'la perte réelle, une fois').toEqual([{ genre: 'blessures', cible: h.id, camp: 'groupe', valeur: -2 }]);
    expect(journal[iPerte - 1], 'le fait suit le coup qui le cause').toMatchObject({ sorte: 'coup', issue: { surSoi: true }, chiffres: { lieu: 'brasD' } });
  });

  it('Oups ! « se blesse » : la Blessure perdue emporte l’Avantage (LDB 14 l.217)', () => {
    seedBattleRng(1);
    const h = hardi(3);
    combat([h, gobelinSaignant()]);
    applyOups(banc.getState, banc.setState, h, GRIFFES, { id: 'vous-vous-blessez-en-attaquant-perdez-1-blessure-ignore-be-pa', roll: 5, kind: 'selfWound', label: 'Blessé' });
    expect(h.wounds.current).toBe(14);
    expect(h.advantage).toBe(0);
    expect(faitsDe(banc.getState().battle!.log.map((l) => l.entree)).filter((f) => f.genre === 'blessures'), 'LDB 14 l.24').toEqual([faitDePerte(h.id, 1, 'sans')]);
  });
});

describe('#4911 — la passe de Chirurgie dit son Hémorragique une fois, par son fait (LDB 10 l.182)', () => {
  afterEach(() => seedBattleRng(1));
  it('patient à 1 PB porteur d’1 Hémorragique : la passe manquée le met à 0, Hémorragique nommé une fois, À Terre et Inconscient une fois chacun, puis la Blessure critique de l’excédent', () => {
    poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 10 ? 6 : max === 100 ? 50 : min))));
    const docteur = combattant({ id: 'doc', label: 'Doc', camp: 'groupe', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [{ talentId: 'chirurgie', times: 1 }] } as Partial<Combatant>);
    const patient = combattant({ id: 'p', label: 'Patient', camp: 'groupe', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(12, 1), conditions: [{ id: 'hemorragique', value: 1, unlockBy: 'surgery' }] } as Partial<Combatant>);
    banc.setState({ mode: 'exploration', battle: null, party: [docteur, patient], medic: null, journal: [] });
    banc.getState().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'chirurgie');
    lancerLeSoin(banc);
    lancerLeSoin(banc);
    imposerAuSoin(banc, 85); // la cible manquée
    validerLeSoin(banc);
    expect(avanceEtapeCascade(banc.getState)).toBe('blessuresDeChirurgie');
    expect(avanceEtapeCascade(banc.getState), 'la sévérité de la Blessure critique').toBe('deviation');
    expect(banc.getState().party.find((c) => c.id === 'p')!.conditions.find((c) => c.id === 'hemorragique')?.value, '1 porté, 1 de la passe, 2 de la Blessure critique').toBe(4);
    expect(banc.getState().journal.slice(1).map(donneeDe), 'après la ligne du dé imposé : la passe, ses États, la Critique de l’excédent (corps, 50)').toEqual([
      { sorte: 'etendu', test: 'chirurgie', porteur: 'Doc', objet: 'Patient', cumul: 0, cible: 7 },
      faitDEtat('p', 'hemorragique'),
      faitDePerte('p', 1, 'sans'),
      faitDEtat('p', 'a-terre'),
      faitDEtat('p', 'inconscient'),
      { localisation: 'corps', forme: 'humanoide', rangee: { category: critEntryCodexCategory('corps', 'ldb'), id: 'chairs-dechirees' }, mortelle: false },
      faitDEtat('p', 'hemorragique', 2),
    ]);
    const suite = banc.getState().pendingCascade;
    expect(suite?.participants[suite.cursor], 'LDB 16 l.105 : le dé d’agonie attend à la porte').toMatchObject({ kind: 'agonie', actorId: 'p', de: { spec: { n: 1, sides: 100 } }, meta: { seuilDAgonie: 40 } });
  });
});
