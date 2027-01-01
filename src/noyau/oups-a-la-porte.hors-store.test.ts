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
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { oupsMisfire } from '../data/schemas/catalogue/oups';
import { D10_AU_MOINS } from '../engine/traits/dispatch';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { catalogueDuJeu5e} from './banc.testkit';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { garanti } from '../lib/garanti';
import { applyOups } from './combat/oups';
import { applyAttackResult } from './combat/toucheDuCoup';
import { MAIN_RENDUE } from './effets/marche';
import { applierDe } from './cascade';
import { stepInteraction } from './interactionDEtape';
import { jouerLaMaladresse } from './cascade.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { Combatant, Weapon } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import { EXPLOSION_DE_TEST, OUPS_DE_TEST, RATE_DE_TEST } from '../engine/oups.testkit';
import { weaponLoaded } from '../engine/weaponLoad';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { battleRng, seedBattleRng } from './battleRng';
import { makeRNG } from '../engine/dice';
import { applyOps } from '../engine/ops';
import { nomDe } from '../engine/nom';
import { armeDePosteDeTest } from '../engine/objetsDeTest.testkit';
import { t } from '../i18n';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { faitsDe } from '../engine/faits';
import { texteRedige } from '../hote/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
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
  rouvrirSous,
} from './maladresse.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';

poserLeBanc();

/** Le journal de combat, rédigé par l'hôte. */
const journalRedige = (): string[] => (banc.getState().battle?.log ?? []).map((l) => texteRedige(l.entree));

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
    rouvrirSous(catalogueDeTest({ ...livre, 'qualities.json': [...livre['qualities.json'] ?? [], {
      id: A_FEU, type: 'qualities', label: 'À feu', polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: { book: 'livre-de-base', page: 1 }, capabilities: { firearm: true },
    }] }));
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
      sorte: 'donnee', cible: { category: 'oups', id: oupsMisfire(catalogueDuProcessus()).id }, detail: { nature: 'maladresse', nom: 'bretteur', jet: 66, libelle: oupsMisfire(catalogueDuProcessus()).label },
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
    poserLInventaire(hero, [{ uid: 'epee-1', label: arme.label, kind: 'melee', qualities: arme.qualities, destroyed: true }] as never);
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
