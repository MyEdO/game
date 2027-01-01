import { reglerLaPartie } from '../reglesDeLaPartie.testkit';
import { refDeRegle } from '../../engine/reglesChiffrees';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { MELEE, heroDuDuel, ouvrirLeDuel } from '../combatDeTest.testkit';
import { COUR, courDeFerme } from '../../scenes/fixtures/plans.testkit';
import { distanceDeContact } from '../monde/footprint';
import { aretesA } from '../monde/wallIndex';
import { edgeOf, wallBetween, type Scene } from '../monde/scene';
import { lineOfSightCover } from '../monde/lineOfSight';
import { attackEnv } from '../combat/environnement';
import { doAttack } from '../combat/porterLeCoup';
import { previewAttack } from '../combat/apercu';
import { resolveAttack } from '../combat/resolution';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { combatGeomOf } from '../mount';
import { seedBattleRng } from '../battleRng';
import { ligneDe } from '../../engine/modLine.testkit';
import { montantDe, type Combatant, type LigneDeModificateur, type ModLine, type Weapon } from '../../engine/types';
import { jeterLeD100 } from '../battleRng.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { defenseEnCours } from '../combat/oppositionDuCoup';
import { attaqueEnCours } from '../combat/attaqueEnCours';
import { lancerLAttaque } from '../attaque.testkit';
import { poserLEtat } from '../../engine/poseDesEtats';
import { COND } from '../../engine/etatsNommes';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';

/**
 * #4105 lot 2 : le coup par-dessus un obstacle bas prend le couvert de l'arête qui abrite sa cible, celui du tir.
 * Décision du 2026-11-13 (#4105, commentaire 6849608906) ; AA 76 l.39 ; LDB 14 l.72 ; LDB 14 l.86.
 * Plan `courDeFerme`, combattants posés par `placeCombatant`.
 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const MURET = 'mur-en-pierres-seches';
const COUVERT = refDeRegle('cible-sous-couverture');
const ARC = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 48, reload: 0, qualities: [], uid: 'arc', loaded: true } as unknown as Weapon;
const HALLEBARDE: Weapon = { ...MELEE, label: 'Hallebarde', reach: 'Très longue' } as Weapon;

const duel = () => ouvrirLeDuel(banc, { scene: courDeFerme(banc.getState().catalogue), party: [heroDuDuel()] }, COUR.rencontre);
const scene = (): Scene => banc.getState().scene!;
const contact = (A: Combatant, B: Combatant) => distanceDeContact(scene(), A, B);
/** Ce que la ligne du jet NOMME : ses modificateurs et la composition de sa Difficulté. */
const nomme = (d: { mods?: readonly ModLine[]; difficultyParts?: readonly ModLine[] }): ModLine[] => [...(d.mods ?? []), ...(d.difficultyParts ?? [])];
const couvertDe = (lignes: readonly LigneDeModificateur[] | undefined) => { const l = ligneDe(lignes, COUVERT); return l && montantDe(l); };
const couvertMelee = (A: Combatant, B: Combatant) => couvertDe(attackEnv(banc.getState, A, B, MELEE).env);
const surLArete = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const e = edgeOf(a.x, a.y, b.x, b.y)!;
  return aretesA(scene(), e.x, e.y, e.side, 0);
};

/** Le muret de l'enceinte : la case du dedans et celle du dehors, de part et d'autre de son arête. */
const { dedans: DEDANS, dehors: DEHORS } = COUR;
/** La croisée ouverte d'un mur à ossature : la case de la cabane d'un côté, celle du dehors de l'autre. */
const { sousLaCroisee: SOUS_LA_CROISEE, devantLaCroisee: DEVANT_LA_CROISEE } = COUR;
/** Les cases de la même rangée que le muret, à `dx` cases à l'est du dedans. */
const aLEst = (dx: number) => ({ ...DEDANS, x: DEDANS.x + dx });

describe('#4105 lot 2 — un muret de l’enceinte', () => {
  it('contact 1 des deux côtés ; l’aperçu et la résolution portent le couvert à −10 ; la vue passe ; le pas reste refusé', () => {
    const { H, E, poser } = duel();
    poser(H, DEDANS);
    poser(E, DEHORS);
    expect(surLArete(DEDANS, DEHORS).map((w) => w.structure), 'le muret sépare les deux cases').toContain(MURET);
    expect(contact(H, E)).toBe(1);
    expect(contact(E, H)).toBe(1);
    expect(couvertDe(nomme(previewAttack(banc.getState, H, E, undefined, { weapon: MELEE })))).toBe(-10);
    expect(couvertMelee(E, H)).toBe(-10);
    seedBattleRng(1);
    const r = resolveAttack(banc.getState, H, E, MELEE, jeterLeD100, undefined, false, false, false);
    expect(couvertDe(nomme(r!.res.attackerDetail!))).toBe(-10);
    expect(lineOfSightCover(scene(), DEDANS, DEHORS, []).blocked).toBe(false);
    expect(wallBetween(scene(), DEDANS.x, DEDANS.y, DEHORS.x, DEHORS.y, 0)).toBe(true);
  });

  it('tir par-dessus le muret : cible non collée, aucun couvert ; cible collée, −10', () => {
    const { H, E, poser } = duel();
    poser(H, DEHORS);
    poser(E, aLEst(1));
    const loin = attackEnv(banc.getState, H, E, ARC);
    expect(loin.blocked).toBeNull();
    expect(couvertDe(loin.env)).toBeUndefined();
    poser(H, aLEst(3));
    poser(E, DEHORS);
    const colle = attackEnv(banc.getState, H, E, ARC);
    expect(colle.blocked).toBeNull();
    expect(couvertDe(colle.env)).toBe(-10);
  });

  it('l’attaque de l’IA (`doAttack`) porte la ligne dans le jet figé de la défense', () => {
    const { H, E, poser } = duel();
    poser(H, DEDANS);
    poser(E, DEHORS);
    seedBattleRng(1);
    doAttack(banc.getState, banc.setState, PASSE, E, H);
    expect(couvertDe(defenseEnCours(banc.getState())?.env)).toBe(-10);
  });

  it('la Charge du joueur par-dessus le muret porte la ligne, mesurée de sa case d’arrivée', () => {
    const { H, E, poser } = duel();
    poser(E, DEHORS);
    poser(H, aLEst(3));
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente();
    expect(attaqueEnCours(banc.getState())?.fromCharge).toBe(true);
    expect(H.pos!.x, 'la case d’arrivée est du dedans, au bord du muret').toBe(DEDANS.x);
    lancerLAttaque(banc.getState());
    banc.reprendreLesEnAttente();
    const detail = attaqueEnCours(banc.getState())?.result?.attackerDetail;
    expect(couvertDe(nomme(detail!))).toBe(-10);
  });

  it('Allonge de deux cases, muret du côté de l’attaquant : à portée, aucune ligne', () => {
    const { H, E, poser } = duel();
    H.weapons = [HALLEBARDE];
    poser(H, DEHORS);
    poser(E, aLEst(1));
    const p = previewAttack(banc.getState, H, E, undefined, { weapon: HALLEBARDE });
    expect(p.inRange).toBe(true);
    expect(couvertDe(nomme(p))).toBeUndefined();
  });

  it('la diagonale au coin du muret : la cible du dedans, abritée de ses deux arêtes, −10 ; la cible du dehors, aucune', () => {
    const { H, E, poser } = duel();
    const { coinDehors, coinDedans } = COUR;
    poser(H, coinDehors);
    poser(E, coinDedans);
    expect(contact(H, E)).toBe(1);
    expect(couvertMelee(H, E)).toBe(-10);
    expect(couvertMelee(E, H)).toBeUndefined();
  });
});

describe('#4105 lot 2 — les corps de part et d’autre d’un muret', () => {
  /** Grande : côté 2 (`sizes.json` `footprintSide`) ; ancrée en `COUR.ancreGrande`, ses deux cases de la colonne est
   *  bordent le muret. `aLEstDeLaGrande(dx, dy)` : la case à (dx, dy) de l'ancre. */
  const ANCRE_GRANDE = COUR.ancreGrande;
  const aLEstDeLaGrande = (dx: number, dy = 0) => ({ x: ANCRE_GRANDE.x + dx, y: ANCRE_GRANDE.y + dy, z: 0 });
  it('cible Grande : frappée de chacune des deux cases que borde le muret, −10', () => {
    const { H, E, poser } = duel();
    expect(surLArete(aLEstDeLaGrande(1, 1), aLEstDeLaGrande(2, 1)).map((w) => w.structure)).toContain(MURET);
    E.size = 'grande';
    poser(E, ANCRE_GRANDE);
    for (const h of [aLEstDeLaGrande(2), aLEstDeLaGrande(2, 1)]) {
      poser(H, h);
      expect(contact(H, E)).toBe(1);
      expect(couvertMelee(H, E), `attaquant en (${h.x},${h.y})`).toBe(-10);
    }
  });

  it('cible Grande, tir à bout portant de la case basse au-delà du muret : −10', () => {
    const { H, E, poser } = duel();
    E.size = 'grande';
    poser(E, ANCRE_GRANDE);
    poser(H, aLEstDeLaGrande(2, 1));
    const tir = attackEnv(banc.getState, H, E, ARC);
    expect(tir.blocked).toBeNull();
    expect(couvertDe(tir.env)).toBe(-10);
  });

  it('attaquant Grand ancré à l’est de sa cible Moyenne, muret sous la cible seule : sa case basse le regarde, −10', () => {
    const { H, E, poser } = duel();
    const s = scene();
    const cible = { x: 20, y: 3, z: 0 };
    banc.setState({ scene: { ...s, walls: [...s.walls!, { x: cible.x, y: cible.y + 1, side: 'N', structure: MURET }] } });
    poser(E, cible);
    H.size = 'grande';
    poser(H, { ...cible, x: cible.x + 1 });
    expect(contact(H, E)).toBe(1);
    expect(couvertMelee(H, E)).toBe(-10);
  });

  it('une seule arête de muret entre deux Grands, l’une ou l’autre : le même −10, en mêlée et au tir', () => {
    const { H, E, poser } = duel();
    const s = scene();
    /** Le relevé quand le muret de la rangée `dy` est retiré. */
    const releve = (dy: number) => {
      const retiree = surLArete(aLEstDeLaGrande(1, dy), aLEstDeLaGrande(2, dy)).find((w) => w.structure === MURET)!;
      banc.setState({ scene: { ...s, walls: s.walls!.filter((w) => w !== retiree) } });
      E.size = 'grande';
      H.size = 'grande';
      poser(E, ANCRE_GRANDE);
      poser(H, aLEstDeLaGrande(2));
      return { contact: contact(H, E), melee: couvertMelee(H, E), tir: couvertDe(attackEnv(banc.getState, H, E, ARC).env) };
    };
    expect(releve(1), 'muret seul à la rangée haute').toEqual({ contact: 1, melee: -10, tir: -10 });
    expect(releve(0), 'muret seul à la rangée basse').toEqual({ contact: 1, melee: -10, tir: -10 });
  });

  it('chef d’un bélier derrière le muret, sa coque 2×2 au loin sur la route : le tir le couvre de −10, sur son propre corps', () => {
    const { H, E, poser } = duel();
    const belier = { uid: 'ram-w', trappingId: 'belier-test', name: 'Bélier', kind: 'melee', damage: { plusBF: true, flat: 10 }, qualities: [{ id: 'equipe', value: 6 }], weaponGroup: 'machine-de-guerre' };
    const poste = { item: belier, crewIds: [E.id] } as unknown as NonNullable<Combatant['mannedPoste']>;
    const coque = combattantDeTest({ ...E, id: 'coque', label: 'Affût', pos: { x: 12, y: 13, z: 0 }, conditions: [], postes: [poste], footprint: 2, size: undefined, bodyShape: 'engin', inert: true });
    poser(E, aLEstDeLaGrande(1));
    poser(H, aLEstDeLaGrande(3));
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, coque] } });
    E.mannedPoste = poste;
    expect(combatGeomOf(banc.getState().battle!, E).id, 'la géométrie de combat du chef est sa coque').toBe('coque');
    expect(couvertDe(attackEnv(banc.getState, H, E, ARC).env)).toBe(-10);
  });
});

describe('#4105 lot 2 — la croisée ouverte en mêlée', () => {
  it('la cible prend la valeur de la règle `combat-croisee-melee-difficulte` : −30 par défaut, −20 au cran Difficile', () => {
    const { H, E, poser } = duel();
    poser(H, SOUS_LA_CROISEE);
    poser(E, DEVANT_LA_CROISEE);
    expect(surLArete(SOUS_LA_CROISEE, DEVANT_LA_CROISEE).some((w) => w.window && !w.shuttered), 'une croisée ouverte sépare les deux cases').toBe(true);
    expect(contact(H, E)).toBe(1);
    expect(couvertMelee(H, E)).toBe(-30);
    expect(couvertMelee(E, H)).toBe(-30);
    reglerLaPartie('combat-croisee-melee-difficulte', 'difficile');
    expect(couvertMelee(H, E)).toBe(-20);
  });

  it('la croisée d’un mur sans Structure prend la même valeur en mêlée, et aucune au tir', () => {
    const { H, E, poser } = duel();
    const s = scene();
    const croisee = surLArete(SOUS_LA_CROISEE, DEVANT_LA_CROISEE).find((w) => w.window)!;
    banc.setState({ scene: { ...s, walls: s.walls!.map((w) => (w === croisee ? { ...w, structure: undefined } : w)) } });
    poser(H, SOUS_LA_CROISEE);
    poser(E, DEVANT_LA_CROISEE);
    expect(couvertMelee(H, E)).toBe(-30);
    poser(H, COUR.dansLaCabane);
    expect(couvertDe(attackEnv(banc.getState, H, E, ARC).env)).toBeUndefined();
  });
});

describe('#4291 — le couvert du coup porte sur son passage, dans les deux sens', () => {
  it('en diagonale par le coin de la croisée, l’arête du côté de l’attaquant couvre la cible comme celle de son côté', () => {
    const { H, E, poser } = duel();
    poser(H, SOUS_LA_CROISEE);
    poser(E, COUR.auBoutDuMur);
    expect(contact(H, E)).toBe(1);
    expect(couvertMelee(H, E), 'la croisée est du côté de l’attaquant').toBe(-30);
    expect(couvertMelee(E, H), 'la croisée est du côté de la cible').toBe(-30);
    reglerLaPartie('combat-croisee-melee-difficulte', 'difficile');
    expect(couvertMelee(H, E)).toBe(-20);
  });
});

describe('#4212 — qui ne se sert pas de sa Structure en perd le couvert (AA 76 l.15)', () => {
  it.each([COND.surpris, COND.inconscient])('%s derrière le muret : aucune ligne, en mêlée comme au tir', (etat) => {
    const { H, E, poser } = duel();
    poser(H, aLEst(3));
    poser(E, DEHORS);
    poserLEtat(E, etat, 1, banc.getState().catalogue, { auteur: null });
    expect(couvertDe(attackEnv(banc.getState, H, E, ARC).env)).toBeUndefined();
    poser(H, DEDANS);
    expect(couvertMelee(H, E)).toBeUndefined();
  });

  it('Sonné ou À Terre derrière le muret, −10', () => {
    for (const etat of [COND.sonne, COND.aTerre]) {
      const { H, E, poser } = duel();
      poser(H, DEDANS);
      poser(E, DEHORS);
      poserLEtat(E, etat, 1, banc.getState().catalogue);
      expect(couvertMelee(H, E), etat).toBe(-10);
    }
  });

  it('Surpris derrière la croisée ouverte, −30 : le coup la traverse', () => {
    const { H, E, poser } = duel();
    poser(H, SOUS_LA_CROISEE);
    poser(E, DEVANT_LA_CROISEE);
    poserLEtat(E, COND.surpris, 1, banc.getState().catalogue);
    expect(couvertMelee(H, E)).toBe(-30);
    poserLEtat(H, COND.surpris, 1, banc.getState().catalogue);
    expect(couvertMelee(E, H)).toBe(-30);
  });
});

describe('#4105 lot 2 — non-régression (verts avant et après le lot)', () => {
  it('le tir par la croisée ouverte garde un cran de moins que son mur : aucune ligne', () => {
    const { H, E, poser } = duel();
    poser(H, COUR.dansLaCabane);
    poser(E, DEVANT_LA_CROISEE);
    const tir = attackEnv(banc.getState, H, E, ARC);
    expect(tir.blocked).toBeNull();
    expect(couvertDe(tir.env)).toBeUndefined();
  });

  it('volets clos : la croisée sépare (`Infinity`)', () => {
    const { H, E, poser } = duel();
    const s = scene();
    const croisee = surLArete(SOUS_LA_CROISEE, DEVANT_LA_CROISEE).find((w) => w.window)!;
    banc.setState({ scene: { ...s, walls: s.walls!.map((w) => (w === croisee ? { ...w, shuttered: true } : w)) } });
    poser(H, SOUS_LA_CROISEE);
    poser(E, DEVANT_LA_CROISEE);
    expect(contact(H, E)).toBe(Infinity);
  });

  it('volets clos, le bout de mur retiré : la croisée couvre comme son mur, en mêlée et au tir', () => {
    const { H, E, poser } = duel();
    const s = scene();
    const croisee = surLArete(SOUS_LA_CROISEE, DEVANT_LA_CROISEE).find((w) => w.window)!;
    const bout = surLArete(COUR.auBoutDuMur, COUR.angleDedans)[0]!;
    const releve = (patch: Partial<typeof croisee>) => {
      banc.setState({ scene: { ...s, walls: s.walls!.filter((w) => w !== bout).map((w) => (w === croisee ? { ...w, ...patch } : w)) } });
      poser(E, SOUS_LA_CROISEE);
      poser(H, COUR.auBoutDuMur);
      const melee = { contact: contact(H, E), couvert: couvertMelee(H, E) };
      poser(H, COUR.coinDedans);
      return { ...melee, tir: couvertDe(attackEnv(banc.getState, H, E, ARC).env) };
    };
    const mur = releve({ window: undefined });
    expect(mur).toEqual({ contact: 1, couvert: -10, tir: -10 });
    expect(releve({ shuttered: true })).toEqual(mur);
  });

  it('la clôture en clayonnage d’une box : contact, aucune ligne', () => {
    const { H, E, poser } = duel();
    const { box, allee } = COUR;
    expect(surLArete(box, allee).map((w) => w.structure)).toContain('cloture-en-clayonnage');
    poser(H, allee);
    poser(E, box);
    expect(contact(H, E)).toBe(1);
    expect(couvertMelee(H, E)).toBeUndefined();
  });
});
