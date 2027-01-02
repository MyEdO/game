/** Ce qui suit une Maladresse : le coup suspendu, l'arme perdue, la pièce abîmée. */
import { fixtureText } from '../i18n/fixtureText';
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { applyOups } from './combat/oups';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyBladeTrap } from './combat/piege';
import { firedWeapon } from './combat/arme';
import { resolveAttack } from './combat/resolution';
import { MAIN_RENDUE } from './effets/marche';
import { tablesDuJeu } from './tablesDuJeu';
import { runCascadeImmediate } from './piloteDeCascade';
import { spyApplier, jouerLaMaladresse } from './cascade.testkit';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { BladeTrapFreeze } from './pendings/gels';
import type { SuiteDeCoup } from './pendings/coup';
import type { Combatant, Weapon } from '../engine/types';
import { hydratePoste } from '../engine/items/postes';
import { isUnarmed } from '../engine/items/arme';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { serveChef } from './monde/shipPostes';
import type { AttackResult } from '../engine/modeDeCombat';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { faitsDe } from '../engine/faits';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defensePosee } from './defenseReactive.testkit';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import {
  banc,
  brisee,
  brisees,
  desLus,
  entreesLues,
  epeeBacleeSolide,
  etapeCourante,
  INCIDENT,
  MALADRESSE,
  mk,
  poser,
  poserLeBanc,
  setBattle,
} from './maladresse.testkit';
import { naitreLaTouche } from '../engine/modeDeCombat';

poserLeBanc();

/** Les Maladresses au journal de combat, du porteur nommé `nom`. */
const maladresses = (nom: string): number =>
  (banc.getState().battle?.log ?? []).filter(({ entree }) => entree.sorte === 'donnee' && entree.detail?.nature === 'maladresse' && entree.detail.nom === nom).length;

/**
 * UNE SEULE REPRISE (#1508, C1) — la casse d'arme est une fenêtre de plus sur `applyAttackResult` :
 * ce que l'appelant fait APRÈS le coup ne doit pas dépendre de la fenêtre qui l'a suspendu. Le TÉMOIN
 * (même coup, arme SANS Solide : rien ne part à la porte) fixe l'attendu ; le CAS (arme Solide : un dé
 * à la porte) doit y revenir une fois le dé posé.
 */
describe('la casse suspend le coup — mais la reprise rend EXACTEMENT ce que la fenêtre a sauté', () => {
  const EPEE_HERO = (): Weapon => ({ uid: 'def', label: 'Épée du héros', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }) as unknown as Weapon;
  const bacle = (solide: boolean): Weapon => ({
    uid: 'atk', label: 'Épée bâclée', type: 'melee', damage: { plusBF: true, flat: 4 },
    qualities: solide ? [{ id: 'bacle' }, { id: 'solide', value: 1 }] : [{ id: 'bacle' }],
  }) as unknown as Weapon;

  // Le siège MJ tient la brute : son dé de casse est un geste de siège, jamais posé d'office
  // (`cascade.tirageSansSiege`) quand le curseur quitte la défense.
  let net: ReturnType<typeof banc.getState>['net'];
  beforeEach(() => { net = banc.getState().net; banc.setState({ net: { ...net, gmSeat: 0 } }); });

  /** Le chemin JOUEUR d'une fenêtre de défense #1858 mode `machine` : c'est `jetValider('cascade')` qui applique. Les deux
   *  Tests ratés sur un double (LDB 14 l.13). */
  function monteDefense(armeAttaquant: Weapon, coup: SuiteDeCoup): { hero: Combatant; brute: Combatant } {
    const hero = mk('groupe', 'heros', { pos: { x: 0, y: 0 }, weapons: [EPEE_HERO()] });
    const brute = mk('ennemis', 'brute', { pos: { x: 1, y: 0 }, weapons: [armeAttaquant] });
    setBattle([brute, hero], [hero]);
    banc.setState(defensePosee({
      attackerId: brute.id, defenderId: hero.id, weapon: armeAttaquant, location: 'corps', mode: 'parade',
      atk: { roll: 33, success: verdictFixe(false), sl: drFixe(-2), target: 25, base: 25, isDouble: true },
      suite: { mode: 'machine', coup },
    }, { roll: 44, success: verdictFixe(false), sl: drFixe(-3), target: 25 }));
    return { hero, brute };
  }
  const etapes = (): string[] => (banc.getState().pendingCascade?.participants ?? []).map((s) => `${s.kind}:${s.id}`);
  /** La Maladresse de l'attaquant (LDB 14 l.13), geste du siège MJ, au curseur dès que la défense est quittée. */
  const maladresseDeLaBrute = (): void => {
    expect(etapeCourante(), 'la Maladresse de la brute ouvre la queue du coup').toMatchObject({ kind: 'jetDeMaladresse', actorId: 'brute' });
    jouerLaMaladresse(banc.getState);
  };

  it('témoin SANS Solide et cas AVEC Solide : la Maladresse du héros défenseur s’ouvre dans les DEUX', () => {
    monteDefense(bacle(false), { passe: PASSE, enchainement: { mode: 'aucun' } });
    banc.getState().jetValider('cascade');
    maladresseDeLaBrute();
    const temoin = etapes();
    expect(temoin.some((s) => s.startsWith('jetDeMaladresse:') && s.includes('heros')),
      `témoin : ${temoin.join(' | ')}`).toBe(true);

    monteDefense(bacle(true), { passe: PASSE, enchainement: { mode: 'aucun' } });
    banc.getState().jetValider('cascade');
    maladresseDeLaBrute();
    expect(etapeCourante()!.kind, 'le dé de casse part à la porte AVANT la Maladresse du héros').toBe('casseDArme');
    expect(etapes().some((s) => s.startsWith('jetDeMaladresse:') && s.includes('heros')), 'rien de la queue ne joue devant le dé').toBe(false);
    poser(9);
    const maladresses = etapes().filter((s) => s.startsWith('jetDeMaladresse:') && s.includes('heros'));
    expect(maladresses, 'la reprise rend la Maladresse SAUTÉE, une fois').toHaveLength(1);
    expect(maladresses[0], 'id mint au rang de la séquence (#1852)').toMatch(/^jetDeMaladresse:casse-heros-tirage-\d+$/);
  });

  it('la SUITE portée par la fenêtre (Action gratuite) est rendue par la reprise, une seule fois', () => {
    monteDefense(bacle(true), { passe: PASSE, restitution: { prevActed: false }, manoeuvre: { id: 'frappe-reactive' }, enchainement: { mode: 'aucun' } });
    banc.getState().jetValider('cascade');
    maladresseDeLaBrute();
    expect(banc.getState().battle!.acted, 'l’Action du coup est consommée ; la suite n’a PAS joué').toBe(true);
    poser(9);
    // La suite vient APRÈS la Maladresse du héros défenseur (`APRES_COUP`) : elle attend son Oups !.
    expect(banc.getState().battle!.acted, 'la Maladresse du défenseur précède la suite').toBe(true);
    jouerLaMaladresse(banc.getState);
    expect(banc.getState().battle!.acted, 'la reprise rend l’Action gratuite').toBe(false);
    const avant = banc.getState().battle?.log ?? [];
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle?.log ?? [], 'une reprise de plus ne rejoue rien').toEqual(avant);
  });

  it('SANS siège MJ (partie solo) : la Maladresse et le dé de casse de la brute partent d’office, puis la Maladresse du héros, puis la suite, une fois', () => {
    banc.setState({ net });
    expect(banc.getState().net.gmSeat, 'aucun siège MJ ne tient la brute').toBeUndefined();
    monteDefense(bacle(true), { passe: PASSE, restitution: { prevActed: false }, manoeuvre: { id: 'frappe-reactive' }, enchainement: { mode: 'aucun' } });
    banc.getState().jetValider('cascade');
    expect(etapeCourante(), 'les dés de la brute sont tirés d’office : le curseur est au héros').toMatchObject({ kind: 'jetDeMaladresse', actorId: 'heros' });
    expect(etapes().filter((s) => s.startsWith('casseDArme:')), 'le dé de casse est né à la porte, une fois').toHaveLength(1);
    expect(entreesLues(), JSON.stringify(entreesLues())).toContainEqual(expect.objectContaining({ sorte: 'de', nom: 'brute', libelle: 'Sauvegarde Solide — Épée bâclée' }));
    expect(banc.getState().battle!.acted, 'la Maladresse du défenseur précède la suite').toBe(true);
    jouerLaMaladresse(banc.getState);
    expect(banc.getState().pendingCascade, 'plus aucune étape à jouer').toBeNull();
    expect(banc.getState().battle!.acted, 'la reprise rend l’Action gratuite').toBe(false);
  });

  it('le maillon de BALAYAGE porté par la fenêtre (#1858 `ChaineDeBalayage`) voyage jusqu’à la reprise', () => {
    const chaine = { mode: 'chaine' as const, hitIds: ['heros'], n: 1, bcc: 2, fm: true };
    monteDefense(bacle(true), { passe: PASSE, enchainement: chaine });
    banc.getState().jetValider('cascade');
    maladresseDeLaBrute();
    const casse = etapeCourante()!;
    expect(casse.kind).toBe('casseDArme');
    expect(casse.casse?.reprise.mode === 'oups' && casse.casse.reprise.coup?.suite?.enchainement,
      'la charge du dé EMPORTE le maillon déclaré par la fenêtre, sans le recopier').toEqual(chaine);
  });
});

describe('la SUITE du coup ne se joue qu’APRÈS le dé', () => {
  it('Maladresse du défenseur ENNEMI : `applyAttackResult` rend « suspendu », et l’Action gratuite n’est rendue qu’à la reprise', () => {
    const arme = epeeBacleeSolide();
    const hero = mk('groupe', 'frappeur', { pos: { x: 0, y: 0 }, weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon] });
    const brute = mk('ennemis', 'brute', { pos: { x: 1, y: 0 }, weapons: [arme] });
    setBattle([hero, brute], [hero]);
    banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } }); // le siège MJ tient les dés de la brute
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 30, netSL: 2, location: 'corps', damage: 5, woundsLost: 3,
      critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
      defenderDetail: { roll: 33, success: false, sl: -3 } as never,
    }, 'gardee');
    const suspendu = applyAttackResult(banc.getState, banc.setState, hero, brute, hero.weapons[0], res, { suite: { passe: PASSE, restitution: { prevActed: false }, manoeuvre: { id: 'frappe-reactive' } } });
    expect(suspendu, 'le site rend « suspendu » parce que la Maladresse est partie à la porte').toBe(MAIN_RENDUE);
    jouerLaMaladresse(banc.getState);
    expect(etapeCourante()!.kind).toBe('casseDArme');
    expect(brisee(arme), 'l’arme du défenseur n’a pas encore cassé').toBeFalsy();
    expect(banc.getState().battle!.acted, 'l’Action du coup est consommée ; la suite (Action rendue) n’a PAS joué').toBe(true);
    poser(8);
    expect(brisee(arme), 'le dé raté casse l’arme').toBe(true);
    expect(banc.getState().battle!.acted, 'la suite emportée par la charge est jouée À LA REPRISE, une fois').toBe(false);
  });

  it('les DEUX Maladresses du même coup coexistent : chaque porteur joue la sienne UNE fois, et la suite vient en dernier', () => {
    const armeAttaquant = epeeBacleeSolide();
    const armeDefenseur = epeeBacleeSolide();
    const frappeur = mk('groupe', 'frappeur', { pos: { x: 0, y: 0 }, weapons: [armeAttaquant] });
    const rival = mk('ennemis', 'rival', { pos: { x: 1, y: 0 }, weapons: [armeDefenseur] });
    setBattle([frappeur, rival], [frappeur]);
    // Test opposé raté des DEUX côtés sur un double (LDB 14 l.13) : l'attaquant ET le défenseur
    // ennemi bâclent le MÊME échange, chacun avec une arme Bâclé + Solide (donc un dé à la porte).
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 33, netSL: 1, location: 'corps', damage: 5, woundsLost: 3,
      critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
      attackerDetail: { roll: 33, success: false, sl: -2 } as never,
      defenderDetail: { roll: 44, success: false, sl: -3 } as never,
    }, 'gardee');
    const sauvegardes = (label: string): number =>
      (banc.getState().battle?.log ?? []).filter((l) => l.entree.sorte === 'de' && l.entree.nom === label && !!l.entree.libelle?.startsWith('Sauvegarde Solide')).length;

    const suspendu = applyAttackResult(banc.getState, banc.setState, frappeur, rival, armeAttaquant, res, { suite: { passe: PASSE, restitution: { prevActed: false }, manoeuvre: { id: 'frappe-reactive' }, enchainement: { mode: 'aucun' } } });
    expect(suspendu, 'la Maladresse de l’attaquant est partie à la porte : le coup est suspendu').toBe(MAIN_RENDUE);
    jouerLaMaladresse(banc.getState);
    // Ce que la suspension a figé : rien de la queue n'a joué devant le dé.
    expect(etapeCourante()!.kind).toBe('casseDArme');
    expect(etapeCourante()!.actorId, 'le dé en vol est celui de l’ATTAQUANT').toBe(frappeur.id);
    expect(maladresses(frappeur.label), 'même celle de l’attaquant attend son dé').toBe(0);
    expect(maladresses(rival.label), 'la Maladresse du défenseur attend derrière ce dé').toBe(0);
    expect(banc.getState().battle!.acted, 'l’Action du coup est consommée ; la suite n’a PAS joué').toBe(true);

    // À partir d'ici, chaque écriture de l'état est datée : on mesure l'ORDRE, pas seulement l'état final.
    const journalDesEcritures: { maladressesDuDefenseur: number; acted: boolean }[] = [];
    let suitesJouees = 0; // transitions « Action rendue » : une par exécution de la suite
    const stop = banc.subscribe((s, prev) => {
      journalDesEcritures.push({ maladressesDuDefenseur: maladresses(rival.label), acted: !!s.battle?.acted });
      if (prev.battle?.acted === true && s.battle?.acted === false) suitesJouees += 1;
    });

    poser(9); // le dé de casse de l'attaquant ; celui du défenseur suit, roulé au socle (aucun siège)
    expect(brisee(armeAttaquant), 'l’attaquant sauve son arme (LDB 60 l.30)').toBeFalsy();
    expect(maladresses(frappeur.label), 'la Maladresse de l’attaquant s’applique, une fois').toBe(1);
    expect(maladresses(rival.label), 'celle du défenseur la suit, une fois').toBe(1);
    expect(desLus, 'le dé de casse du frappeur, lu une fois dans sa fenêtre').toEqual(['9 ≥ Solide (9+)']);
    expect(sauvegardes(rival.label), 'celui du rival, tiré d’office, une fois au journal').toBe(1);
    expect(banc.getState().battle!.acted, 'la suite (Action gratuite rendue) joue enfin').toBe(false);
    const premiereSuite = journalDesEcritures.findIndex((e) => !e.acted);
    expect(premiereSuite, 'la suite a bien laissé une trace datée').toBeGreaterThanOrEqual(0);
    expect(journalDesEcritures[premiereSuite].maladressesDuDefenseur, 'la Maladresse du défenseur est écrite AVANT que la suite ne joue').toBe(1);
    expect(suitesJouees, 'la suite du coup s’exécute une seule fois').toBe(1);

    const avant = banc.getState().battle?.log ?? [];
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle?.log ?? [], 'une reprise de plus ne rejoue rien').toEqual(avant);
    expect(maladresses(rival.label)).toBe(1);
    expect(suitesJouees, 'aucune seconde exécution de la suite').toBe(1);
    stop();
  });
});

describe('Piège-lame — le désarmement ne dépend pas du dé, la destruction si', () => {
  /** Le DR net d'un Succès Stupéfiant. LDB 62 l.278 */
  const STUPEFIANT = 6;
  const monte = (): { defenseur: Combatant; attaquant: Combatant; bt: BladeTrapFreeze } => {
    const lame = { uid: 'w1', label: 'Rapière', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'solide', value: 1 }] } as unknown as Weapon;
    const attaquant = mk('ennemis', 'mercenaire', { weapons: [lame] });
    const defenseur = mk('groupe', 'piegeur', {});
    setBattle([attaquant, defenseur], [defenseur]);
    return { defenseur, attaquant, bt: { attackerId: 'mercenaire', weaponUid: 'w1', mode: { regime: 'opposeDeForce' } } };
  };
  const tientEncore = (): boolean => banc.getState().battle!.combatants.find((c) => c.id === 'mercenaire')!.weapons.some((w) => w.uid === 'w1');

  it('le dé part à la porte avant toute mutation, puis un 9 laisse la lame INTACTE — mais désarmée', () => {
    const { defenseur, attaquant, bt } = monte();
    const issue = applyBladeTrap(banc.getState, banc.setState, defenseur, bt, STUPEFIANT);
    expect(issue).toBe(MAIN_RENDUE);
    expect(tientEncore(), 'rien n’est joué avant le dé').toBe(true);
    expect(etapeCourante()!.actorId, 'le dé appartient au porteur de la lame').toBe(attaquant.id);
    poser(9);
    expect(attaquant.weapons.some((w) => w.uid === 'w1'), 'la lame est arrachée quoi qu’il arrive (l.278)').toBe(false);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'mercenaire')!.weapons.map(isUnarmed), 'désarmé : les Mains nues, rien d’autre (LDB 62 l.28)').toEqual([true]);
  });

  it('porteur à ItemInstance : la lame brisée est DITE brisée (l’issue fait foi, pas le Weapon dérivé)', () => {
    const lame = { uid: 'w1', label: 'Rapière', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'solide', value: 1 }] } as unknown as Weapon;
    // Un porteur qui tient son arme par un ItemInstance : `recomputeLoadout` RECONSTRUIT `weapons`
    // après la casse, et le `Weapon` capturé avant devient une lecture périmée.
    const attaquant = mk('ennemis', 'mercenaire', { weapons: [lame], items: [{ uid: 'w1', id: 'rapiere', label: 'Rapière', kind: 'weapon', qualities: [], weapon: { label: 'Rapière', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'solide', value: 1 }] } }] as never });
    const defenseur = mk('groupe', 'piegeur', {});
    setBattle([attaquant, defenseur], [defenseur]);
    applyBladeTrap(banc.getState, banc.setState, defenseur, { attackerId: 'mercenaire', weaponUid: 'w1', mode: { regime: 'opposeDeForce' } }, STUPEFIANT);
    poser(8); // < 9+ : la sauvegarde a manqué
    const objets = faitsDe(banc.getState().battle!.log.map((l) => l.entree)).flatMap((f) => (f.genre === 'objet' ? [f.issue] : []));
    expect(objets, 'le journal dit la lame brisée, puis tombée').toEqual(['brisee', 'lachee']);
  });

  it('un 8 (< 9+) : la lame est BRISÉE', () => {
    const { defenseur, bt } = monte();
    const lame = banc.getState().battle!.combatants.find((c) => c.id === 'mercenaire')!.weapons[0];
    applyBladeTrap(banc.getState, banc.setState, defenseur, bt, STUPEFIANT);
    poser(8);
    expect(brisee(lame), 'la sauvegarde a manqué : la lame casse').toBe(true);
    expect(tientEncore()).toBe(false);
  });
});

// `LDB 60 l.50`, `LDB 14 l.34` ; repli : `engine/items.mainsNuesSiDesarme` (`LDB 62 l.28`).
describe('l’arme BRISÉE quitte les mains — un ennemi à arme de statbloc, sans ItemInstance', () => {
  const monte = (arme: Weapon): { brute: Combatant; cible: Combatant } => {
    const brute = mk('ennemis', 'brute', { weapons: [arme], pos: { x: 1, y: 0 } });
    const cible = mk('groupe', 'cible', { pos: { x: 0, y: 0 } });
    setBattle([brute, cible], [cible]);
    return { brute, cible };
  };

  it('Bâclée : l’attaque suivante passe aux Mains nues, et une seconde Maladresse ne brise plus rien', () => {
    const gourdin = ({ label: 'Gourdin bâclé', type: 'melee', damage: { plusBF: true, flat: 3 }, qualities: [{ id: 'bacle' }] }) as unknown as Weapon;
    const { brute, cible } = monte(gourdin);
    applyOups(banc.getState, banc.setState, brute, gourdin, MALADRESSE);
    expect(brisees()).toHaveLength(1);
    expect(brisee(gourdin), 'le gourdin brisé a quitté les mains').toBe(true);
    const coup = resolveAttack(banc.getState, brute, cible, firedWeapon(findTrappingById, banc.getState().scene, brute, cible, undefined, banc.getState().battle?.combatants), jeterLeD100);
    expect(coup, 'l’attaque n’est pas refusée').not.toBeNull();
    expect(isUnarmed(coup!.weapon), `arme de l’attaque : ${coup!.weapon.label}`).toBe(true);
    applyOups(banc.getState, banc.setState, brute, coup!.weapon, MALADRESSE);
    expect(brisees(), 'aucune seconde casse : les Mains nues ne sont pas Bâclées').toHaveLength(1);
  });

  it('Incident de tir : l’arme à feu détruite quitte les mains, les Mains nues la remplacent', () => {
    const pistolet = ({ label: 'Pistolet', type: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, range: 20, qualities: [] }) as unknown as Weapon;
    const { brute, cible } = monte(pistolet);
    applyOups(banc.getState, banc.setState, brute, pistolet, INCIDENT);
    expect(brisees()).toHaveLength(1);
    expect(brisee(pistolet), 'le pistolet détruit a quitté les mains').toBe(true);
    const coup = resolveAttack(banc.getState, brute, cible, firedWeapon(findTrappingById, banc.getState().scene, brute, cible, undefined, banc.getState().battle?.combatants), jeterLeD100);
    expect(coup && isUnarmed(coup.weapon), `arme de l’attaque : ${coup?.weapon.label}`).toBe(true);
  });
});

// `LDB 62 l.28` : ce que TIENT un combattant une fois l'arme sortie de ses mains — même réponse quel que
// soit le porteur (`engine/items.tientUneArme`).
describe('Épée + Cornes : l’épée casse → Mains nues, pour un statbloc comme pour un héros', () => {
  const cornes = (): Weapon => ({ label: 'Cornes', type: 'melee', natural: true, damage: { plusBF: true, flat: 1 }, qualities: [] }) as unknown as Weapon;
  const mainsNuesEtCornes = (c: Combatant): boolean[] => [c.weapons.some(isUnarmed), c.weapons.some((w) => w.label === 'Cornes')];

  it('statbloc (armes sans objet)', () => {
    const epee = ({ uid: 'epee-e', label: 'Épée bâclée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'bacle' }] }) as unknown as Weapon;
    const brute = mk('ennemis', 'brute', { weapons: [epee, cornes()] });
    setBattle([brute]);
    applyOups(banc.getState, banc.setState, brute, epee, MALADRESSE);
    expect(brisee(epee)).toBe(true);
    expect(mainsNuesEtCornes(brute)).toEqual([true, true]);
  });

  it('héros (arme dérivée de son objet)', () => {
    const base = itemFromTrappingById('arme-simple', idsDeTest)!;
    const objet = { ...base, uid: 'epee-h', equipped: true, qualities: [...(base.qualities ?? []), { id: 'bacle' }] };
    const hero = mk('groupe', 'bretteur', { items: [objet], activeEffects: [{ id: 'fx-cornes', naturalWeapon: cornes() }] } as never);
    recomputeLoadout(hero);
    setBattle([hero, mk('ennemis', 'adversaire')], [hero]);
    const epee = hero.weapons.find((w) => w.uid === 'epee-h')!;
    expect(epee, 'l’épée est tenue au départ').toBeDefined();
    applyOups(banc.getState, banc.setState, hero, epee, MALADRESSE);
    expect(objet.destroyed).toBe(true);
    expect(mainsNuesEtCornes(hero)).toEqual([true, true]);
  });
});

// `LDB 62 l.278` (Piège-lame, « Si vous l'emportez ») : l'arme arrachée quitte les mains (`engine/items.lacherLArme`).
describe('désarmé de sa SEULE arme : l’ennemi frappe ensuite aux Mains nues', () => {
  it('le Piège-lame arrache la lame, l’attaque suivante ne lève pas', () => {
    const lame = ({ uid: 'lame-e', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }) as unknown as Weapon;
    const brute = mk('ennemis', 'brute', { weapons: [lame], pos: { x: 1, y: 0 } });
    const cible = mk('groupe', 'cible', { pos: { x: 0, y: 0 } });
    setBattle([brute, cible], [cible]);
    applyBladeTrap(banc.getState, banc.setState, cible, { attackerId: 'brute', weaponUid: 'lame-e', mode: { regime: 'opposeDeForce' } }, 2);
    expect(faitsDe(entreesLues()).filter((f) => f.genre === 'objet').map((f) => f.issue), 'l’étape et le journal disent la lame lâchée').toEqual(['lachee', 'lachee']);
    expect(brisee(lame), 'la lame a quitté les mains').toBe(true);
    const coup = resolveAttack(banc.getState, brute, cible, firedWeapon(findTrappingById, banc.getState().scene, brute, cible, undefined, banc.getState().battle?.combatants), jeterLeD100);
    expect(coup && isUnarmed(coup.weapon), `arme de l’attaque : ${coup?.weapon.label}`).toBe(true);
  });
});

// `LDB 62 l.133` (Dégât d'arme) : l'arme TENUE se re-dérive de son objet source (`engine/items.rederiverLArmeTenue`),
// la pièce du poste par `mannedPosteWeapon` — les armes du statbloc restent en main.
describe('pièce SERVIE abîmée d’un Dégât : le chef de statbloc tient la pièce abîmée', () => {
  it('l’arme de la pièce porte le Dégât, et l’épée du statbloc est toujours là', () => {
    const epee = ({ uid: 'epee-s', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }) as unknown as Weapon;
    const chef = mk('ennemis', 'canonnier', { weapons: [epee] });
    const poste = hydratePoste({ engin: { id: 'canon-a-repetition' } } as never, 'poste-de-test');
    poste.crewIds = ['canonnier'];
    serveChef(chef, poste);
    setBattle([chef, mk('groupe', 'cible')]);
    const piece = chef.weapons.find((w) => w.uid === poste.item.uid)!;
    expect(piece.damageTaken ?? 0).toBe(0);
    applyOups(banc.getState, banc.setState, chef, piece, { id: 'arme-abimee-1-degat-vous-agirez-en-dernier-au-prochain-round', roll: 55, kind: 'weaponDamageActLast', label: 'Arme abîmée' });
    expect(poste.item.damageTaken, 'le Dégât persiste sur l’objet du poste').toBe(1);
    expect(chef.weapons.find((w) => w.uid === poste.item.uid)?.damageTaken, 'l’arme TENUE le reflète').toBe(1);
    expect(chef.weapons.includes(epee), 'l’épée du statbloc n’est pas écrasée').toBe(true);
  });
});

// `LDB 62 l.278` (Piège-lame), CRB 036 l.80 : la lame arrachée d'un HÉROS quitte TOUS ses sets et tombe au sol (`engine/items.laisserTomber`).
describe('héros désarmé par Piège-lame : la lame quitte tous les sets et tombe à sa case', () => {
  it('aucun set ne la référence, recomputeLoadout ne la rend pas, l’objet gît au sol', () => {
    const objet = { ...itemFromTrappingById('arme-simple', idsDeTest)!, uid: 'lame-h', equipped: true };
    const heros = mk('groupe', 'bretteur', { items: [objet], pos: { x: 1, y: 0 } });
    heros.loadouts = [{ id: 'l1', main: 'lame-h' }, { id: 'l2', main: 'lame-h' }];
    heros.activeLoadoutId = 'l1';
    recomputeLoadout(heros);
    const piegeur = mk('ennemis', 'piegeur', { pos: { x: 0, y: 0 } });
    setBattle([heros, piegeur], [heros]);
    applyBladeTrap(banc.getState, banc.setState, piegeur, { attackerId: 'bretteur', weaponUid: 'lame-h', mode: { regime: 'opposeDeForce' } }, 2);
    expect(faitsDe(entreesLues()).filter((f) => f.genre === 'objet').map((f) => f.issue), 'l’étape et le journal disent la lame lâchée').toEqual(['lachee', 'lachee']);
    expect(heros.loadouts!.map((lo) => lo.main)).toEqual([undefined, undefined]);
    heros.activeLoadoutId = 'l2';
    recomputeLoadout(heros);
    expect(heros.weapons.some((w) => w.uid === 'lame-h'), 'la lame reste lâchée').toBe(false);
    expect(heros.items!.some((i) => i.uid === 'lame-h'), 'elle quitte son porteur').toBe(false);
    const sol = banc.getState().scene!.entities.find((e) => e.id in banc.getState().objetsAuSol);
    expect([sol?.pos, banc.getState().objetsAuSol[sol!.id].map((i) => i.uid)], 'et gît à sa case').toEqual([{ x: 1, y: 0 }, ['lame-h']]);
  });
});

/**
 * LA MALADRESSE QU'UN COUP POUSSE SOUS LE PILOTE IMMÉDIAT (#3982) — `LDB 14 l.19`. La poussée du producteur
 * (`applyOups`) faite PENDANT l'application d'une étape est collectée et fusionnée derrière elle sur le tableau
 * du pilote (`cascade.pushStep`) : le pilote y arrive et tire son dé, comme tout dé
 * d'étape (`cascade.runCascadeImmediate`), que le héros soit tenu ou non.
 */
describe('Maladresse poussée sous le pilote immédiat : jamais validée sans son tirage d’Oups ! (#3982)', () => {
  const epee = (): Weapon => ({ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }) as unknown as Weapon;
  const applied: string[] = [];
  /** Un coup dont l'applier écrit la Maladresse de son porteur par le producteur du jeu, puis une étape qui suit. */
  const monte = (aiControlled: boolean): Combatant => {
    applied.length = 0;
    const arme = epee();
    const hero = mk('groupe', 'bretteur', { weapons: [arme], aiControlled });
    setBattle([hero], [hero]);
    avecLesTables({ appliers: {
      ...tablesDuJeu().appliers,
      coup: (get, set, st) => {
        applied.push(st.id);
        applyOups(get, set, hero, arme, { tableau: 'oups', jetDuTest: 33 });
        return undefined;
      },
      suite: spyApplier(applied, (st) => st.id),
    } });
    return hero;
  };
  const sequence = (heroId: string): CascadeStep[] => [
    { id: 'coup', kind: cleDeFixture('coup'), actorId: heroId },
    { id: 'suite', kind: cleDeFixture('suite'), actorId: heroId },
  ];

  it.each([['tenu', false], ['non tenu', true]])('héros %s : la Maladresse se tire, tirage au journal, et la séquence va au bout', (_, aiControlled) => {
    banc.getState().ensemencerLeTirage(7);
    const hero = monte(aiControlled);
    runCascadeImmediate(banc.getState, banc.setState, sequence(hero.id), { title: fixtureText('Coup'), purpose: 'combat' });
    expect(maladresses('bretteur'), 'les Oups ! tirés d’office sont au journal, une fois').toBe(1);
    expect(applied, 'la suite a joué après la Maladresse').toEqual(['coup', 'suite']);
  });
});
