/**
 * LA CASSE D'UNE ARME PASSE PAR LA PORTE (#1508 T3b-4) — jumeau de `src/noyau/combat/sauvegarde-a-la-porte.hors-store.test.ts`.
 *
 * Solide, `LDB 60 l.30` : « Fabriqué en utilisant des matériaux robustes, l'objet peut encaisser
 * *Indice* Points de Dégâts avant de subir des pénalités […] et gagner un Test de Sauvegarde de 9+ sur
 * un lancer de 1d10 contre une cassure instantanée, issue de sources comme Lame piégée […] Chaque fois
 * qu'il est pris, le Test de Sauvegarde est amélioré de 1 (par exemple de 9+ à 8+). »
 * `LDB 60 l.50` (Bâclé) ; `LDB 62 l.278` (Piège-lame) ; `AA 79 l.38` (Salve : « Si l'arme subit un
 * Incident de tir à n'importe quel moment du processus, déterminez-en les effets puis faites un jet
 * dans le tableau suivant. »).
 *
 * Ce que ces contrats tiennent :
 *  - le dé NAÎT NON RÉSOLU en étape de cascade, AVANT toute mutation de l'arme ;
 *  - l'étape PORTE son seuil : la fenêtre montre « ≥ Solide (9+) » avant le lancer ;
 *  - le dé POSÉ décide : ≥ Indice → l'arme tient ; < Indice → elle casse ;
 *  - UNE Sauvegarde Solide par Maladresse, lue par chacune de ses causes de cassure (#1508, commentaire
 *    du 2026-09-26 ; #1764, commentaire du 2026-09-27) ; la table de Salve est une ÉTAPE À TABLE (la
 *    LIGNE tirée est montrée), servie après elle ; aucun dé de la grappe ne dépend d'un autre ;
 *  - AUCUNE scission par porteur : un ennemi conduit par l'IA suit le MÊME chemin, son dé étant roulé
 *    au socle faute de siège ;
 *  - ce que l'appelant fera APRÈS le coup ne se joue qu'APRÈS le dé.
 */
import { D10_AU_MOINS } from '../engine/traits/dispatch';
import { elanFixe } from '../engine/elan.testkit';
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etat';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { garanti } from '../lib/garanti';
import { applyOups } from './combat/oups';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyBladeTrap } from './combat/piege';
import { firedWeapon } from './combat/arme';
import { resolveAttack } from './combat/resolution';
import { MAIN_RENDUE } from './effets/marche';
import { tablesDuJeu } from './tablesDuJeu';
import { emptyScene } from './monde/scene';
import { applierDe, runCascadeImmediate } from './cascade';
import { stepInteraction } from './interactionDEtape';
import { jetsEnVue, lectureDuTotal } from './jetsEnVue';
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
import type { AttackResult } from '../engine/combat';
import type { OupsResolved } from '../engine/oups';
import { EXPLOSION_DE_TEST, OUPS_DE_TEST, RATE_DE_TEST } from '../engine/oups.testkit';
import { weaponLoaded } from '../engine/weaponLoad';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { makeRNG } from '../engine/dice';
import { applyOps } from '../engine/ops';
import { nomDe } from '../engine/nom';
import { armeDePosteDeTest } from '../engine/objetsDeTest.testkit';
import { oupsMisfire } from '../data/oups';
import { t } from '../i18n';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { faitsDe } from '../engine/faits';
import { texteRedige } from '../hote/journal.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defensePosee } from './defenseReactive.testkit';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { naitreLaTouche } from '../engine/combat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (combattantDeTest({
    id, label: id, camp, characteristics: { ...CHARS },
    wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne',
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }));

function setBattle(combatants: Combatant[], party: Combatant[] = []): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party, journal: [], pendingCascade: null, suspendedCascades: [], pendingFateSave: null, pendingLogQueue: [] });
}

/** L'étape COURANTE de la séquence en vol (celle que la fenêtre servirait). */
const etapeCourante = (): CascadeStep | undefined => {
  const p = banc.getState().pendingCascade;
  return p?.participants[p.cursor];
};

/** Les dés posés, tels que leur rangée les lit. */
let desLus: string[] = [];
beforeEach(() => { desLus = []; });

/** POSE un dé (nu ou de table) sur l'étape courante et la valide — le geste du joueur, jamais un
 *  appel moteur. Rend l'id de l'étape jouée. */
function poser(valeur: number): string {
  const st = etapeCourante();
  expect(st, 'aucune étape à jouer').toBeDefined();
  if (st!.de) banc.getState().jetImposerLeResultat('cascadeTirage', valeur, st!.id);
  if (st!.table) banc.getState().jetImposerLeResultat('cascadeTirage', valeur, st!.id);
  const [rangee] = jetsEnVue(banc.getState()).find((j) => j.flux === 'cascadeTirage')?.lignes ?? [];
  if (rangee?.genre === 'de' && rangee.jet) desLus.push(lectureDuTotal(rangee, rangee.jet.total));
  banc.getState().jetValider('cascade');
  return st!.id;
}

/** Ce que le joueur a lu — conséquences des étapes + journal de combat. */
const entreesLues = (): EntreeDuJournal[] => [
  ...(banc.getState().pendingCascade?.participants ?? []).flatMap((s) => (s.outcome ?? []).map((l) => l.entree)),
  ...(banc.getState().battle?.log ?? []).map((l) => l.entree),
];
/** Les Maladresses au journal de combat, du porteur nommé `nom`. */
const maladresses = (nom: string): number =>
  (banc.getState().battle?.log ?? []).filter(({ entree }) => entree.sorte === 'donnee' && entree.detail?.nature === 'maladresse' && entree.detail.nom === nom).length;
/** Le journal de combat, rédigé par l'hôte. */
const journalRedige = (): string[] => (banc.getState().battle?.log ?? []).map((l) => texteRedige(l.entree));
/** Les faits d'objet brisé du journal de combat. */
const brisees = () => faitsDe((banc.getState().battle?.log ?? []).map((l) => l.entree)).filter((f) => f.genre === 'objet' && f.issue === 'brisee');

/** Le héros `bretteur` rate son Test de Projectiles sur `jet` (LDB 14 l.19) contre `cible`, par le site de
 *  production (`applyAttackResult` → `jouerLApresCoup`). Rend le tireur. */
function tirRateSur(jet: number, arme: Weapon): Combatant {
  const hero = mk('groupe', 'bretteur', { pos: { x: 0, y: 0 }, weapons: [arme] });
  const cible = mk('ennemis', 'cible', { pos: { x: 3, y: 0 } });
  setBattle([hero, cible], [hero]);
  const res = {
    hit: false, attackerRoll: jet, netSL: -3, location: null, damage: 0, woundsLost: 0,
    critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST,
    attackerDetail: { roll: jet, success: false, sl: -3 },
  } as unknown as AttackResult;
  applyAttackResult(banc.getState, banc.setState, hero, cible, arme, res, { suite: { passe: PASSE, restitution: { prevActed: false }, manoeuvre: { id: 'frappe-reactive' }, enchainement: { mode: 'aucun' } } });
  return hero;
}
const etapesDeMaladresse = (): CascadeStep[] => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'jetDeMaladresse');

const MALADRESSE: OupsResolved = { id: '10-a-votre-action-au-prochain-round', roll: 33, kind: 'actionPenalty', label: 'Vous perdez pied', ops: [{ op: 'testMod', amount: -10, jusquALaFinDuProchainTour: true }] };
const INCIDENT: OupsResolved = { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } };

/** L'arme est-elle BRISÉE ? Elle a quitté les mains : aucun combattant ne la tient plus (`LDB 60 l.50`). */
const brisee = (arme: Weapon): boolean => !(banc.getState().battle?.combatants ?? []).some((c) => c.weapons.includes(arme));

const epeeBacleeSolide = (): Weapon =>
  ({ label: 'Épée bâclée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] }) as unknown as Weapon;

/**
 * L'INCIDENT DE TIR se lit sur le jet du Test qui a produit la Maladresse (`LDB 14 l.34` : « une
 * Maladresse qui est aussi un nombre pair […] en utilisant le dé des unités comme DR pour toucher ») :
 * aucun dé du Tableau des Oups ! n'est tiré, aucune étape ne s'ouvre.
 */
describe('Incident de tir : le jet de la Maladresse décide, sans Tableau des Oups !', () => {
  /** Une arme à feu dont la Qualité n'ouvre aucun Test chez la cible. */
  const A_FEU = 'a-feu-de-fixture';
  const pistolet = (): Weapon =>
    ({ uid: 'pistolet', label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 20, qualities: [{ id: A_FEU }] }) as unknown as Weapon;
  beforeEach(() => {
    const livre = livreDe(banc.getState().catalogue);
    banc = ouvrirLeBanc({ catalogue: catalogueDeTest({ ...livre, 'qualities.json': [...livre['qualities.json'] ?? [], {
      id: A_FEU, type: 'qualities', label: 'À feu', polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: { book: 'livre-de-base', page: 1 }, capabilities: { firearm: true },
    }] }) });
  });

  it('jet 44 : Dégâts de l’arme + 4 au Bras principal, arme détruite, aucun dé consommé, aucune étape', () => {
    seedBattleRng(7);
    const arme = pistolet();
    const hero = tirRateSur(44, arme);
    expect(etapesDeMaladresse(), 'aucune étape de Maladresse').toEqual([]);
    expect(banc.getState().pendingCascade?.participants.some((st) => st.kind === 'casseDArme') ?? false, 'aucun dé de casse : arme non Solide').toBe(false);
    // 8 (arme) + 4 (unités de 44) − BE 4, Bras principal sans PA (LDB 14 l.34).
    expect(hero.wounds.max - hero.wounds.current).toBe(8);
    expect(brisee(arme), 'l’arme est détruite').toBe(true);
    expect(battleRng().int(1, 1000), 'aucun tirage du RNG de combat').toBe(makeRNG(7).int(1, 1000));
  });

  it('jet 98, pistolet Dangereux : Maladresse hors double (LDB 62 l.313), paire → Dégâts de l’arme + 8 (unités, pas dizaines)', () => {
    const arme = { ...pistolet(), qualities: [{ id: A_FEU }, { id: 'dangereuse' }] } as unknown as Weapon;
    const hero = tirRateSur(98, arme);
    expect(etapesDeMaladresse(), 'aucune étape de Maladresse').toEqual([]);
    // 8 (arme) + 8 (unités de 98) − BE 4, Bras principal sans PA (LDB 14 l.34).
    expect(hero.wounds.max - hero.wounds.current).toBe(12);
    expect(brisee(arme), 'l’arme est détruite').toBe(true);
  });

  it('jet 33 : la Maladresse impaire va au Tableau des Oups !, par l’étape du joueur', () => {
    const arme = pistolet();
    const hero = tirRateSur(33, arme);
    expect(etapesDeMaladresse().map((st) => st.actorId)).toEqual([hero.id]);
    expect(brisee(arme)).toBe(false);
  });

  it.each([
    [65, 'vous-trebuchez-vous-perdez-votre-prochain-mouvement', 'movement'],
    [75, 'vous-lachez-ou-ratez-vous-perdez-votre-prochaine-action', 'action'],
  ] as const)('Oups ! %i : la rangée %s, puis le seul fait du tour perdu (LDB 14 l.27-28)', (de, id, what) => {
    const hero = tirRateSur(33, pistolet());
    poser(de);
    const entrees = (banc.getState().battle?.log ?? []).map((l) => l.entree);
    const rangee = entrees.findIndex((e) => e.sorte === 'donnee' && e.cible.category === 'oups');
    expect(entrees.slice(rangee, rangee + 2)).toEqual([
      { sorte: 'donnee', cible: { category: 'oups', id }, detail: { nature: 'maladresse', nom: 'bretteur', jet: de, libelle: expect.any(String) }, deFixe: true },
      { sorte: 'fait', nom: 'bretteur', source: { entite: { kind: 'regle', id: 'maladresse-tableau-des-oups' } }, fait: { genre: 'effet', cible: hero.id, camp: 'groupe', op: { op: 'loseTurn', what }, valeur: 1 }, deFixe: true },
    ]);
  });

  it('l’étape de la Maladresse rend les faits que son application a écrits au journal', () => {
    const hero = tirRateSur(33, pistolet());
    banc.getState().jetImposerLeResultat('cascadeTirage', 30, etapeCourante()!.id);
    const etape = etapeCourante()!;
    const rendu = applierDe(etape.kind)!(banc.getState, banc.setState, etape, hero, { steps: [etape], index: 0 });
    expect(rendu).toMatchObject({ applique: [{ fait: { genre: 'objet', cible: hero.id } }], dejaDites: true });
    expect(faitsDe(rendu?.applique ?? [])).toEqual(faitsDe(banc.getState().battle!.log.map((l) => l.entree)).filter((f) => f.genre === 'objet'));
  });

  it.each([[1, 'jambeG'], [2, 'jambeD']] as const)('Oups ! 85 (LDB 14 l.29) : le côté de la cheville tordue se tire à son étape, %i → %s', (cote, lieu) => {
    const hero = tirRateSur(33, pistolet());
    poser(85);
    expect(etapeCourante()?.table?.tableId).toBe('localisation-jambe');
    expect(hero.traumas, 'rien n’est appliqué avant le dé').toEqual([]);
    poser(cote);
    expect(hero.traumas?.map((x) => x.location)).toEqual([lieu]);
    expect(hero.criticalWounds).toBe(1);
  });

  it('Oups ! 95 (LDB 14 l.30) : plusieurs alliés à portée, le dé désigne le touché ; un seul, aucun dé', () => {
    const allie = (id: string, x: number) => mk('groupe', id, { pos: { x, y: 1 } });
    const arme = pistolet();
    const maladresseDe = (allies: Combatant[]) => {
      const tireur = mk('groupe', 'bretteur', { weapons: [arme] });
      setBattle([tireur, ...allies], [tireur, ...allies]);
      applyOups(banc.getState, banc.setState, tireur, arme, { tableau: 'oups', jetDuTest: 33 });
      poser(95);
    };
    const blessesDe = (allies: Combatant[]) => allies.filter((c) => c.wounds.current < c.wounds.max).map((c) => c.id);
    const deux = [allie('a', 1), allie('b', 2)];
    maladresseDe(deux);
    expect(etapeCourante()?.de?.spec).toEqual({ n: 1, sides: 2 });
    expect(blessesDe(deux), 'rien n’est appliqué avant le dé').toEqual([]);
    poser(2);
    expect(blessesDe(deux)).toEqual(['b']);
    const seul = [allie('a', 1)];
    maladresseDe(seul);
    expect(blessesDe(seul)).toEqual(['a']);
  });

  it('un canon de siège (Groupe poudre-noire, AA 78 l.17) : jet pair → raté', () => {
    const canon = { ...armeDePosteDeTest('canon-petit'), uid: 'canon' };
    tirRateSur(66, canon);
    expect(etapesDeMaladresse()).toEqual([]);
    expect((banc.getState().battle?.log ?? []).map((l) => l.entree), 'la rangée de l’Incident').toContainEqual({
      sorte: 'donnee', cible: { category: 'oups', id: oupsMisfire().id }, detail: { nature: 'maladresse', nom: 'bretteur', jet: 66, libelle: oupsMisfire().label },
    });
    expect(brisee(canon), 'la pièce est détruite').toBe(true);
  });

  /** Le héros `tireur`, `arme` en main principale, rate sa défense `mode` sur `jet` contre une attaque de
   *  mêlée, par le site de production (`applyAttackResult` → `jouerLApresCoup`). */
  function defenseRateeSur(jet: number, mode: 'esquive' | 'parade', arme: Weapon): Combatant {
    const hero = mk('groupe', 'tireur', { pos: { x: 0, y: 0 }, weapons: [arme] });
    const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
    const brute = mk('ennemis', 'brute', { pos: { x: 1, y: 0 }, weapons: [epee] });
    setBattle([brute, hero], [hero]);
    const res = {
      hit: false, attackerRoll: 30, netSL: 0, location: null, damage: 0, woundsLost: 0,
      critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST,
      defenderDetail: { roll: jet, success: false, sl: -3, mode },
      ...(mode === 'parade' ? { parryWeapon: arme } : {}),
    } as unknown as AttackResult;
    applyAttackResult(banc.getState, banc.setState, brute, hero, epee, res, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
    return hero;
  }

  for (const mode of ['esquive', 'parade'] as const) {
    it(`${mode} ratée sur 44, pistolet en main : aucun Incident de Tir, le Tableau des Oups ! s’ouvre (LDB 14 l.34)`, () => {
      const arme = pistolet();
      const hero = defenseRateeSur(44, mode, arme);
      expect(etapesDeMaladresse().map((st) => st.actorId), 'la Maladresse du défenseur va au Tableau des Oups !').toEqual([hero.id]);
      expect(hero.wounds.max - hero.wounds.current, 'aucune Blessure au Bras principal').toBe(0);
      expect(brisee(arme), 'le pistolet n’explose pas').toBe(false);
    });
  }

  const fleau = (): Weapon =>
    ({ uid: 'fleau', label: 'Fléau', type: 'melee', damage: { plusBF: true, flat: 5 }, qualities: [{ id: 'dangereuse' }] }) as unknown as Weapon;

  it('esquive ratée sur 39, arme Dangereuse en main : le jet n’emploie pas l’arme, aucune Maladresse (LDB 62 l.313)', () => {
    defenseRateeSur(39, 'esquive', fleau());
    expect(etapesDeMaladresse()).toEqual([]);
  });

  it('parade ratée sur 39 avec l’arme Dangereuse : Maladresse (LDB 62 l.313)', () => {
    const hero = defenseRateeSur(39, 'parade', fleau());
    expect(etapesDeMaladresse().map((st) => st.actorId)).toEqual([hero.id]);
  });
});

describe('Incident de Tir au cœur 4e : l’explosif éclate dans la main (LDB 14 l.34)', () => {
  const bombe = (over: Partial<Weapon> = {}): Weapon =>
    ({ uid: 'bombe', label: 'Bombe', type: 'distance', subType: 'explosifs', damage: { plusBF: false, flat: 8 }, range: 20, reload: 0, loaded: true, qualities: [], ...over }) as unknown as Weapon;
  const dispersions = () => (banc.getState().pendingCascade?.participants ?? []).filter((st) => st.kind === 'dispersionDe').length;

  it('raté sur 44 : les Dégâts de l’arme au lanceur, arme détruite, aucune Dispersion, rien au sol', () => {
    const arme = bombe();
    const tireur = tirRateSur(44, arme);
    expect(tireur.wounds.max - tireur.wounds.current, '8 (arme) + DR 4 − BE 4').toBe(8);
    expect(brisee(arme)).toBe(true);
    expect([dispersions(), banc.getState().objetsAuSol]).toEqual([0, {}]);
  });

  it.each([
    ['explosif, Maladresse impaire', 77, bombe()],
    ['explosif, raté sans Maladresse', 78, bombe()],
    ['arme de lancer, Maladresse paire', 44, bombe({ uid: 'hachette', label: 'Hachette', subType: 'lancer' })],
  ])('%s : la Dispersion s’ouvre', (_cas, jet, arme) => {
    tirRateSur(jet, arme);
    expect(dispersions()).toBe(1);
  });
});

/** CRB 036 l.102-113 */
describe('Incident de Tir au cœur 5e : 99 ou 00, sur sa table', () => {
  const pistolet = (over: Partial<Weapon> = {}): Weapon =>
    ({ uid: 'pistolet', label: 'Pistolet', type: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, range: 20, reload: 2, loaded: true, qualities: [], ...over }) as unknown as Weapon;
  beforeEach(() => {
    banc.setState({ catalogue: composer({ ...bibliothequeDe(catalogueDuJeu5e()), 'oups.json': OUPS_DE_TEST }, { coeur: '5e', regles: {} }) });
  });
  const tireur = (): Combatant => banc.getState().battle!.combatants.find((c) => c.id === 'bretteur')!;
  /** Pose `die` sur la table de l'Incident ouvert, y lit l'issue `label`, puis la valide. */
  function tirerLIncident(die: number, label: string): void {
    const etape = etapesDeMaladresse()[0];
    expect(etape?.table?.tableId, 'l’étape tire la table de l’Incident').toBe('incidentDeTir');
    banc.getState().jetImposerLeResultat('cascadeTirage', die, etape.id);
    expect(etapesDeMaladresse()[0].table?.result).toMatchObject({ die, lines: [label] });
    banc.getState().jetValider('cascade');
  }

  it('raté : aucune Blessure, l’arme entière et vide, chargeur compris', () => {
    const arme = pistolet({ qualities: [{ id: 'a-repetition', value: 4 }], chambered: 4 });
    tirRateSur(99, arme);
    expect(tireur().weapons[0].chambered, 'le coup est parti du chargeur').toBe(3);
    tirerLIncident(8, RATE_DE_TEST);
    expect(tireur().wounds.max - tireur().wounds.current).toBe(0);
    expect(brisee(arme)).toBe(false);
    expect(weaponLoaded(tireur(), tireur().weapons[0]), 'à recharger').toBe(false);
  });

  it('explosion : les Dégâts de l’arme au Bras principal, DR 0, arme détruite', () => {
    const arme = pistolet();
    tirRateSur(100, arme);
    tirerLIncident(9, EXPLOSION_DE_TEST);
    const dit = banc.getState().battle!.log.map((l) => l.entree).find((e) => e.sorte === 'donnee' && e.detail?.nature === 'maladresse');
    const { category, id } = garanti(dit?.sorte === 'donnee' ? dit.cible : undefined, 'maladresse', 'entrée du journal');
    expect([category, refLabel(category, { id }, undefined, banc.getState().catalogue)], 'le journal renvoie à la rangée de sa table').toEqual(['issuesDIncidentDeTir', EXPLOSION_DE_TEST]);
    expect(tireur().wounds.max - tireur().wounds.current, '8 (arme) − BE 4').toBe(4);
    expect(brisee(arme)).toBe(true);
  });

  it('un double pair autre que 00 va au Tableau des Oups !', () => {
    tirRateSur(44, pistolet());
    expect(etapesDeMaladresse().map((st) => st.table?.tableId)).toEqual(['oups']);
  });

  it.each([[99, 0], [77, 1]])('un explosif lancé sur %i : %i Dispersion, un explosif raté n’atterrit nulle part', (jet, dispersions) => {
    tirRateSur(jet, pistolet({ uid: 'bombe', label: 'Bombe', subType: 'explosifs', reload: 0 }));
    expect((banc.getState().pendingCascade?.participants ?? []).filter((st) => st.kind === 'dispersionDe')).toHaveLength(dispersions);
  });
});

describe('Bâclé + Solide — le dé naît à la porte, AVANT toute mutation de l’arme', () => {
  const monte = (): { hero: Combatant; arme: Weapon } => {
    const arme = epeeBacleeSolide();
    const hero = mk('groupe', 'bretteur', { weapons: [arme] });
    setBattle([hero], [hero]);
    return { hero, arme };
  };

  it('l’étape de Sauvegarde Solide est OUVERTE, portant son seuil, et l’arme n’a pas bougé', () => {
    const { hero, arme } = monte();
    const issue = applyOups(banc.getState, banc.setState, hero, arme, MALADRESSE);
    expect(issue, 'rien n’est appliqué tant que le dé n’est pas tombé').toBe(MAIN_RENDUE);
    const st = etapeCourante()!;
    expect(st.kind).toBe('casseDArme');
    expect(stepInteraction(st), 'le dé reste à jeter').toBe('de');
    expect(st.de?.spec, 'un 1d10, celui du RAW').toEqual({ n: 1, sides: 10 });
    expect(st.de?.seuil, 'l’étape PORTE son seuil — la fenêtre peut le montrer').toEqual({ ...D10_AU_MOINS, indice: 9, source: { kind: 'qualite', id: 'solide' }, dome: false });
    expect(st.actorId, 'le porteur du dé est celui qui tient l’arme').toBe(hero.id);
    expect(brisee(arme), 'aucune casse avant le dé').toBeFalsy();
    expect(hero.malusDeLAction, 'la Maladresse elle-même attend son dé').toBeUndefined();
  });

  it('l’étape NOMME l’arme misée — un porteur à deux armes sait laquelle son dé décide', () => {
    const arme = epeeBacleeSolide();
    const dague = { label: 'Dague', type: 'melee', damage: { plusBF: true, flat: 2 }, qualities: [] } as unknown as Weapon;
    const hero = mk('groupe', 'bretteur', { weapons: [arme, dague] });
    setBattle([hero], [hero]);
    applyOups(banc.getState, banc.setState, hero, arme, MALADRESSE);
    const label = etapeCourante()!.label ?? '';
    expect(label, `l’étape dit l’arme en jeu (${label})`).toContain(arme.label);
    expect(label, 'et seulement celle-là').not.toContain(dague.label);
  });

  it('dé POSÉ à 9 (= Indice) : l’arme tient, et la rangée du dé le lit', () => {
    const { hero, arme } = monte();
    applyOups(banc.getState, banc.setState, hero, arme, MALADRESSE);
    poser(9);
    expect(brisee(arme), 'LDB 60 l.30 : « 9+ » sauve').toBeFalsy();
    expect(hero.malusDeLAction?.bande, 'la Maladresse, elle, s’applique bien').toBe(MALADRESSE.id); // LDB 14 l.26
    expect(desLus).toEqual(['9 ≥ Solide (9+)']);
  });

  it('dé POSÉ à 8 (< Indice) : l’arme casse, et la rangée du dé lit la ratée', () => {
    const { hero, arme } = monte();
    applyOups(banc.getState, banc.setState, hero, arme, MALADRESSE);
    poser(8);
    expect(brisee(arme), 'la sauvegarde a manqué : l’arme est brisée (LDB 60 l.50)').toBe(true);
    expect(desLus).toEqual(['8 < Solide (9+)']);
  });
});

/**
 * LE CHEMIN DU JOUEUR (#1508 T3b-4) : la Maladresse est le premier dé de sa grappe, une étape à table jouée
 * par les verbes du noyau (« Lancer sur le Tableau des Oups ! » puis « Appliquer »). Une casse partie à
 * la porte s'appende DERRIÈRE cette étape : le curseur enchaine dessus, il ne reste pas sur la
 * Maladresse — sinon chaque « Appliquer » repousse un doublon de la même sauvegarde.
 */
describe('Bâclé — le joueur applique sa Maladresse par le STORE (étape à table + curseur)', () => {
  const monteHote = (arme: Weapon): Combatant => {
    const hero = mk('groupe', 'bretteur', { weapons: [arme] });
    setBattle([hero], [hero]);
    applyOups(banc.getState, banc.setState, hero, arme, { tableau: 'oups', jetDuTest: 33 });
    return hero;
  };
  const etapesDeCasse = (): CascadeStep[] =>
    (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'casseDArme');

  it('Bâclé + Solide : « Appliquer » pose le curseur SUR le dé de Sauvegarde, et un 2ᵉ « Appliquer » ne repousse rien', () => {
    const arme = epeeBacleeSolide();
    monteHote(arme);
    jouerLaMaladresse(banc.getState);
    const st = etapeCourante()!;
    expect(st.kind, 'le curseur est SUR la casse, pas resté sur la Maladresse').toBe('casseDArme');
    expect(st.de?.seuil?.indice, 'la fenêtre montre « ≥ Solide (9+) »').toBe(9);
    expect(brisee(arme), 'aucune casse avant le dé').toBeFalsy();
    expect(etapesDeCasse().length, 'une seule sauvegarde poussée').toBe(1);

    const avant = { etapes: banc.getState().pendingCascade!.participants.length, seq: banc.getState().pendingCascade!.seq, log: entreesLues() };
    banc.getState().jetValider('cascade'); // le joueur re-clique « Appliquer »
    expect(banc.getState().pendingCascade!.participants.length, 'aucun doublon d’étape').toBe(avant.etapes);
    expect(banc.getState().pendingCascade!.seq, 'le compteur d’identité n’a pas bougé').toBe(avant.seq);
    expect(entreesLues(), 'rien n’a été rejoué').toEqual(avant.log);

    poser(8);
    expect(brisee(arme), 'la sauvegarde manquée brise l’arme (LDB 60 l.50)').toBe(true);
    expect(desLus).toEqual(['8 < Solide (9+)']);
    // Le JOURNAL de combat, dans son ordre : la Maladresse, PUIS l'arme qu'elle brise.
    const journal = journalRedige();
    const iMaladresse = journal.findIndex((l) => /^bretteur — Maladresse !/.test(l));
    const iBrisee = journal.findIndex((l) => /^bretteur : Épée bâclée se brise\./.test(l));
    expect(iMaladresse, journal.join(' | ')).toBeGreaterThanOrEqual(0);
    expect(iBrisee, journal.join(' | ')).toBeGreaterThan(iMaladresse);
  });

  it('la fenêtre a montré le dé : le journal n’en redit rien, et dit la Maladresse puis la brisure', () => {
    const arme = epeeBacleeSolide();
    monteHote(arme);
    jouerLaMaladresse(banc.getState);
    poser(8);
    const journal = (banc.getState().battle?.log ?? []).map((l) => l.entree);
    expect(journal.filter((e) => e.sorte === 'de')).toEqual([]);
    expect(journal[1]).toMatchObject({ sorte: 'donnee', cible: { category: 'oups' }, detail: { nature: 'maladresse', nom: 'bretteur' } });
    expect(journal[2]).toMatchObject({ sorte: 'fait', fait: { genre: 'objet', issue: 'brisee' } });
  });

  // UNE sauvegarde Solide par Maladresse : #1508 (commentaire du 2026-09-26), #1764 (commentaire du 2026-09-27) ; `LDB 60 l.30`, `l.50`, `LDB 14 l.34`.
  describe('Bâclé + Poudre noire + Solide(1), Incident de tir : UN dé pour l’événement', () => {
    const pistolet = (): Weapon =>
      ({ label: 'Pistolet bâclé', type: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] }) as unknown as Weapon;
    /** Toute étape de Sauvegarde Solide ENTRÉE dans la séquence, fût-elle ensuite refermée. */
    const vues = new Map<string, boolean>();
    let stop = (): void => {};
    afterEach(() => stop());
    /** Le joueur rate son tir sur un 44 : Maladresse paire, l'Incident de tir s'applique sans étape (`LDB 14 l.34`). */
    const incident = (arme: Weapon): void => {
      vues.clear();
      stop = banc.subscribe((st) => {
        for (const e of st.pendingCascade?.participants ?? []) if (e.kind === 'casseDArme' && !vues.has(e.id)) vues.set(e.id, brisee(arme));
      });
      tirRateSur(44, arme);
      expect(etapesDeMaladresse(), 'aucune étape de Maladresse : le jet du tir décide').toEqual([]);
    };

    it('dé RÉUSSI : l’arme tient contre les deux causes — un dé, aucune destruction', () => {
      const arme = pistolet();
      incident(arme);
      expect(etapesDeCasse().map((st) => st.kind), 'UNE étape de Sauvegarde Solide').toEqual(['casseDArme']);
      poser(9);
      expect(etapeCourante(), 'la grappe est servie').toBeUndefined();
      expect(vues.size, 'aucun second dé').toBe(1);
      expect(brisee(arme), 'LDB 60 l.30 : « 9+ » sauve').toBeFalsy();
      expect(desLus).toEqual(['9 ≥ Solide (9+)']);
      expect(brisees()).toEqual([]);
    });

    it('dé RATÉ : l’arme est détruite UNE fois — aucun dé sur une arme brisée, une ligne de destruction', () => {
      const arme = pistolet();
      incident(arme);
      poser(1);
      expect(etapeCourante(), 'la grappe est servie').toBeUndefined();
      expect([...vues.values()], 'UN dé, ouvert sur une arme encore entière — aucun sur une arme brisée').toEqual([false]);
      expect(brisee(arme)).toBe(true);
      expect(desLus).toEqual(['1 < Solide (9+)']);
      expect(brisees(), 'le journal dit une fois l’arme brisée, par son fait').toMatchObject([{ genre: 'objet', cible: 'bretteur', objet: { nom: 'Pistolet bâclé' }, issue: 'brisee' }]);
    });
  });

  it('arme dont l’objet SOURCE est DÉJÀ détruit (Bâclé + Solide) : aucun dé ne s’ouvre', () => {
    const arme = { ...epeeBacleeSolide(), uid: 'epee-1' } as Weapon;
    const hero = monteHote(arme);
    hero.items = [{ uid: 'epee-1', label: arme.label, kind: 'melee', qualities: arme.qualities, destroyed: true }] as never;
    jouerLaMaladresse(banc.getState);
    expect(etapesDeCasse(), 'la cassure a eu lieu : rien à sauver (`LDB 60 l.30`)').toEqual([]);
  });

  it('Bâclé + Solide, dé posé à 9 : l’arme tient, et RIEN ne parle d’arme brisée', () => {
    const arme = epeeBacleeSolide();
    monteHote(arme);
    jouerLaMaladresse(banc.getState);
    poser(9);
    expect(brisee(arme), 'LDB 60 l.30 : « 9+ » sauve').toBeFalsy();
    expect(desLus).toEqual(['9 ≥ Solide (9+)']);
    expect(brisees(), 'une arme sauvée n’est pas brisée').toEqual([]);
  });

  it('Bâclé SANS Solide : aucune étape de casse, l’arme est brisée, le journal le dit, et le curseur a quitté la Maladresse', () => {
    const arme = { label: 'Épée bâclée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'bacle' }] } as unknown as Weapon;
    monteHote(arme);
    jouerLaMaladresse(banc.getState);
    expect(etapesDeCasse().length, 'sans Solide, aucun dé à la porte').toBe(0);
    expect(brisee(arme), 'Bâclé casse sur toute Maladresse (LDB 60 l.50)').toBe(true);
    expect(brisees(), 'le journal dit l’arme brisée, par son fait').toMatchObject([{ cible: 'bretteur', objet: { nom: 'Épée bâclée' } }]);
    expect(banc.getState().pendingCascade, 'la Maladresse étant la seule étape, le curseur la referme').toBeNull();
  });
});

describe('Maladresse ignorée pendant la prochaine aventure (CRB 047 l.21)', () => {
  it('la première Maladresse est ignorée et l’effet consommé ; la suivante va au Tableau des Oups !', () => {
    const arme = ({ uid: 'pistolet', label: 'Pistolet', type: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, range: 20, qualities: [] }) as unknown as Weapon;
    const hero = mk('groupe', 'calme', { pos: { x: 0, y: 0 }, weapons: [arme] });
    applyOps(hero, [{ op: 'maladresseIgnoree', pourLaProchaineAventure: 'pendant' }], { auteurId: null, idNeuf: idsDeTest, label: 'Semaine calme' });
    const cible = mk('ennemis', 'cible', { pos: { x: 3, y: 0 } });
    setBattle([hero, cible], [hero]);
    const rate = (): void => {
      const res = {
        hit: false, attackerRoll: 33, netSL: -3, location: null, damage: 0, woundsLost: 0,
        critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST,
        attackerDetail: { roll: 33, success: false, sl: -3 },
      } as unknown as AttackResult;
      applyAttackResult(banc.getState, banc.setState, hero, cible, arme, res, { suite: { passe: PASSE, restitution: { prevActed: false }, manoeuvre: { id: 'frappe-reactive' }, enchainement: { mode: 'aucun' } } });
    };
    rate();
    expect(etapesDeMaladresse(), 'la Maladresse ignorée n’ouvre aucune étape').toEqual([]);
    expect((hero.activeEffects ?? []).filter((e) => e.maladresseIgnoree), 'l’effet est consommé').toEqual([]);
    expect((banc.getState().battle?.log ?? []).map((l) => l.entree)).toContainEqual({
      sorte: 'fait',
      fait: { genre: 'effet', cible: hero.id, camp: 'groupe', op: { op: 'maladresseIgnoree' }, valeur: -1 },
      nom: nomDe(hero),
      source: { libelle: 'Semaine calme' },
    });
    rate();
    expect(etapesDeMaladresse().map((st) => st.actorId)).toEqual([hero.id]);
  });
});

describe('Incident de tir + Salve — la table est une ÉTAPE, servie après LA sauvegarde', () => {
  const piece = (): Weapon =>
    ({ label: 'Batterie', type: 'distance', damage: { plusBF: false, flat: 12 }, chambered: 3, qualities: [{ id: 'salve', value: 9 }, { id: 'solide', value: 1 }] }) as unknown as Weapon;

  // UNE sauvegarde Solide par Incident de tir : #1508 (commentaire du 2026-09-26) ; `AA 79 l.38`, `l.48-50`, `LDB 14 l.34`, `LDB 60 l.30`.
  it('deux dés dans l’ordre : Sauvegarde Solide de l’Incident, puis TABLE de Salve — la sauvegarde réussie COUVRE la destruction du tableau', () => {
    const arme = piece();
    const hero = mk('groupe', 'canonnier', { weapons: [arme] });
    setBattle([hero], [hero]);
    expect(applyOups(banc.getState, banc.setState, hero, arme, INCIDENT)).toBe(MAIN_RENDUE);
    expect(etapeCourante()!.id, 'le 1ᵉʳ dé est la Sauvegarde Solide de l’Incident').toContain('-solide-');
    expect(hero.wounds.current, 'aucune Blessure avant les dés').toBe(30);
    poser(9); // l'arme tient l'Incident de tir
    const table = etapeCourante()!;
    expect(table.table?.tableId, 'le 2ᵉ dé est la TABLE (AA 79 l.38), pas un dé nu').toBe('artillerie-salve-incident');
    expect(stepInteraction(table)).toBe('table');
    poser(2); // ligne 1-4 « Bras principal » : « La pièce d’artillerie est détruite »
    expect(etapeCourante(), 'aucune 2ᵉ sauvegarde : UNE par Incident').toBeUndefined();
    expect(brisee(arme), 'la sauvegarde de l’Incident couvre la destruction du tableau').toBeFalsy();
    expect(hero.wounds.current, 'les Dégâts du tableau s’appliquent quand même').toBeLessThan(30);
    const journal = (banc.getState().battle?.log ?? []).map((l) => l.entree);
    expect(journal, 'la ligne TIRÉE est celle du dé posé').toContainEqual({ sorte: 'donnee', cible: { category: 'artilleryMisfire', id: 'bras-principal' }, detail: { nature: 'prose' }, rattache: true, deFixe: true });
    expect(faitsDe(journal).filter((f) => f.genre === 'objet'), 'une pièce, une issue : sauvée').toMatchObject([{ issue: 'sauvee' }]);
  });

  it('sauvegarde de l’Incident MANQUÉE : la pièce brisée ne rejoue pas un dé pour la ligne de Salve', () => {
    const arme = piece();
    const hero = mk('groupe', 'canonnier', { weapons: [arme] });
    setBattle([hero], [hero]);
    applyOups(banc.getState, banc.setState, hero, arme, INCIDENT);
    poser(1); // 1 < 9 : la Sauvegarde Solide de l’Incident a MANQUÉ — la pièce est brisée
    expect(etapeCourante()!.id, 'la table de Salve se tire quand même (AA 79 l.38)').toContain('salve-table');
    poser(2); // ligne 1-4 : « La pièce d’artillerie est détruite » — une pièce DÉJÀ détruite
    expect(etapeCourante(), 'aucune 2ᵉ Sauvegarde Solide : `LDB 60 l.30` n’en accorde qu’une par cassure').toBeUndefined();
    expect(brisee(arme), 'la pièce est bien brisée').toBe(true);
    expect(desLus, 'UNE seule Sauvegarde Solide').toEqual(['1 < Solide (9+)']);
  });

  it('ligne 10 (tir perdu), aucun point de Salve restant : la pièce n’est pas détruite → AUCUNE sauvegarde de plus', () => {
    const arme = { ...piece(), chambered: 0 };
    const hero = mk('groupe', 'canonnier', { weapons: [arme] });
    setBattle([hero], [hero]);
    applyOups(banc.getState, banc.setState, hero, arme, INCIDENT);
    poser(9);
    poser(10); // « Tir perdu » : pièce intacte
    expect(etapeCourante(), 'la grappe s’arrête : rien à sauver').toBeUndefined();
    expect(brisee(arme)).toBeFalsy();
  });
});

describe('Solide imperdable — aucun dé, mais la sauvegarde se DIT par son fait (LDB 60 l.30)', () => {
  it('Bâclé + Solide(9) : la Maladresse s’applique sur place, l’arme tient, et le journal le dit une fois', () => {
    const arme = { label: 'Épée bâclée', trappingId: 'epee', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'bacle' }, { id: 'solide', value: 9 }] } as unknown as Weapon;
    const hero = mk('groupe', 'bretteur', { weapons: [arme] });
    setBattle([hero], [hero]);
    expect(applyOups(banc.getState, banc.setState, hero, arme, MALADRESSE), 'aucun dé à ouvrir, l’arme sauvée sans dé en fait').toEqual({
      faits: [{ genre: 'objet', cible: 'bretteur', camp: 'groupe', objet: { id: 'epee', nom: 'Épée bâclée' }, valeur: 0, issue: 'imperdable' }],
    });
    expect(brisee(arme), 'l’arme tient').toBeFalsy();
    const redige = journalRedige();
    expect(redige.filter((l) => /résiste|Sauvegarde/.test(l)), redige.join(' | ')).toEqual([t('journal.objet.imperdable', { name: 'bretteur', objet: 'Épée bâclée' })]);
  });
});

describe('aucune scission par PORTEUR — un ennemi conduit par l’IA suit le MÊME chemin', () => {
  it('le dé est roulé AU SOCLE (aucun siège ne le tient), et l’arme en subit l’issue', () => {
    const arme = epeeBacleeSolide();
    const brute = mk('ennemis', 'brute', { weapons: [arme] });
    setBattle([brute]);
    const issue = applyOups(banc.getState, banc.setState, brute, arme, MALADRESSE);
    expect(issue, 'la casse part à la porte pour un ennemi aussi').toBe(MAIN_RENDUE);
    const st = etapeCourante()!;
    expect(st.kind).toBe('casseDArme');
    expect(st.actorId).toBe(brute.id);
    expect(st.de?.result, 'aucun siège ne tient ce dé : le socle l’a roulé d’office').toBeTruthy();
    const total = st.de!.result!.total;
    banc.getState().jetValider('cascade');
    expect(brisee(arme), `dé ${total} : l’arme casse si et seulement si le dé rate le 9+`).toBe(total < 9);
    expect(brute.malusDeLAction?.bande, 'la Maladresse s’applique à la reprise').toBe(MALADRESSE.id); // LDB 14 l.26
  });
});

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
