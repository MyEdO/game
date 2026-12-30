import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { applyOups } from './combat/oups';
import { MAIN_RENDUE } from './effets/marche';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { CascadeStep } from './pendings/cascade';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { hydratePoste } from '../engine/items/postes';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { nomDe } from '../engine/nom';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { tableStepDef } from './cascade';
import { TABLE_SALVE_MISFIRE } from '../engine/artilleryMisfire';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// #450 — branchement de la Table AA « Incidents de Tir d'Artillerie par Salve » (AA 10 l.270-277) :
// une arme dotée de l'Atout *Salve* (id `salve`) qui subit un Incident de tir (`applyOups`,
// cas `misfire`) tire EN PLUS sur ce tableau d10 dédié — AA 10 l.264. DISTINCT de l'Incident de tir
// GÉNÉRIQUE d'Arme d'équipe (MDG 12 l.466) déjà résolu par le même appelant.
//
// Le d10 de cette table PASSE PAR LA PORTE (#1508 T3b-4) : `applyOups` n'applique rien tant qu'il
// n'est pas tombé (elle rend `MAIN_RENDUE`), et c'est le JOUEUR qui le pose — d'où `poserLesDes`.

/** L'étape COURANTE de la séquence en vol (celle que la fenêtre servirait). */
const etapeCourante = (): CascadeStep | undefined => {
  const p = banc.getState().pendingCascade;
  return p?.participants[p.cursor];
};

/** POSE `valeur` sur chaque dé que la porte ouvre, et avance — le geste du joueur, jamais un appel
 *  moteur. Rend les `kind` des étapes jouées, dans l'ordre. */
const poserLesDes = (valeur: number): string[] => draineCascade(banc.getState, 8, poseSurDeNonTombe(valeur));
/** Les dés de la Maladresse parmi les étapes `kinds`, sans celles des Blessures critiques de ses touches. */
const desDeMaladresse = (kinds: string[]): string[] => kinds.filter((k) => k === 'casseDArme' || k === 'toucheDeMaladresse');
const chars = { 'capacite-de-combat': 30, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const mkHero = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, camp: 'groupe', characteristics: { ...chars },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], items: [],
    skills: [], talents: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos: { x: 5, y: 5 }, ...over })) as unknown as Combatant;

const salveGun: Weapon = {
  name: 'Batterie tonnerre de feu', label: 'Batterie tonnerre de feu', type: 'distance', subType: 'ingenierie',
  damage: { flat: 12, plusBF: false },
  qualities: [{ id: 'salve', value: 9 }, { id: 'arme-d-equipe', value: 3 }],
} as unknown as Weapon;

const setup = (chef: Combatant, aide?: Combatant) => {
  banc.setState({
    battle: { combatants: aide ? [chef, aide] : [chef], order: [chef.id], turn: 0, round: 1, acted: false, log: [] } as never,
    party: aide ? [chef, aide] : [chef], facing: {}, scene: null as never,
    pendingCascade: null, suspendedCascades: [],
  });
  return { get: () => banc.getState(), set: ((patch: never) => banc.setState(patch)) as never };
};

describe('Incident de Tir d’Artillerie par Salve (AA 10 l.270-277) — branchement `applyOups`', () => {
  it('la porte, la ligne affichée et la reprise utilisent la table du catalogue de la partie', () => {
    const chef = mkHero('chef');
    const { get, set } = setup(chef);
    const avant = get().catalogue;
    const doc = avant['artillery-misfire.json']!;
    banc.recomposer(catalogueDeTest({
      ...livreDe(avant),
      'artillery-misfire.json': {
        ...doc,
        die: { n: 1, sides: 6 },
        entries: [
          { ...doc.entries[0], max: 5 },
          {
            ...doc.entries[doc.entries.length - 1],
            min: 6, max: 6,
            label: 'Tir perdu du catalogue témoin',
            note: 'Le projectile s’égare près du rempart témoin.',
          },
        ],
      },
    }));
    const arme = { ...salveGun, chambered: 0 };
    expect(applyOups(get, set, chef, arme, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } })).toBe(MAIN_RENDUE);
    expect(tableStepDef(TABLE_SALVE_MISFIRE, get().catalogue)?.die).toEqual({ n: 1, sides: 6 });
    expect(tableStepDef(TABLE_SALVE_MISFIRE, avant)?.die).toEqual({ n: 1, sides: 10 });
    const step = etapeCourante()!;
    get().jetImposerLeResultat('cascadeTirage', 6, step.id);
    expect(etapeCourante()?.table?.result).toMatchObject({ id: 'tir-perdu', lines: ['Tir perdu du catalogue témoin'] });
    get().jetValider('cascade');
    expect(get().battle!.log.map((l) => l.entree)).toContainEqual({ sorte: 'donnee', cible: { category: 'artilleryMisfire', id: 'tir-perdu' }, detail: { nature: 'prose' }, rattache: true, deFixe: true });
  });

  it("arme à Atout Salve : le tireur encaisse ET journalise l'Incident par Salve en plus du misfire générique", () => {
    const chef = mkHero('chef');
    const { get, set } = setup(chef);
    const issue = applyOups(get, set, chef, { ...salveGun, chambered: 5 }, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } });
    expect(issue, 'le d10 de la table part à la porte : rien n’est appliqué avant').toBe(MAIN_RENDUE);
    expect(chef.wounds.current, 'aucune Blessure tant que le dé n’est pas tombé').toBe(20);
    expect(etapeCourante()?.table?.tableId).toBe('artillerie-salve-incident');
    expect(desDeMaladresse(poserLesDes(2)), 'une seule étape : la table (l’arme n’est pas Solide)').toEqual(['casseDArme']);
    expect(chef.wounds.current).toBeLessThan(20);
    // Table (1-4) : Bras principal, les Dégâts de l'arme et un dé des unités (AA 10 l.270-277).
    const [, rangee, , incident, , salve, touche] = get().battle!.log.map((l) => l.entree);
    expect(rangee).toMatchObject({ sorte: 'donnee', cible: { category: 'oups' }, detail: { nature: 'maladresse', jet: 44 } });
    expect(incident).toEqual({
      sorte: 'coup', rattache: true, deFixe: true, issue: { genre: 'touche', attaquant: nomDe(chef), cible: nomDe(chef), forme: undefined, mitigation: { pa: 'touches', be: 'deduit' }, surSoi: true },
      chiffres: { lieu: 'brasD', relance: false, critique: false, degats: 16 },
    });
    expect(salve).toEqual({ sorte: 'donnee', cible: { category: 'artilleryMisfire', id: 'bras-principal' }, detail: { nature: 'prose' }, rattache: true, deFixe: true });
    expect(touche).toMatchObject({ sorte: 'coup', issue: { surSoi: true }, chiffres: { lieu: 'brasD' } });
  });

  it('arme à Salve ET Arme d’équipe : le second servant (aide) encaisse aussi la Table par Salve', () => {
    const chef = mkHero('chef', { mannedPoste: { crewIds: ['chef', 'aide'], item: { uid: 'piece', kind: 'ranged', qualities: [] } } as never });
    const aide = mkHero('aide');
    const { get, set } = setup(chef, aide);
    const issue = applyOups(get, set, chef, { ...salveGun, chambered: 0 }, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } });
    expect(issue).toBe(MAIN_RENDUE);
    expect(aide.wounds.current, 'l’équipage n’encaisse rien avant le dé').toBe(20);
    poserLesDes(2);
    // Générique d'équipe (MDG 12 l.466) ET Table par Salve (AA) frappent tous deux l'aide au moins une fois.
    expect(aide.wounds.current).toBeLessThan(20);
  });

  it('la reprise du dé lit l’ARME, jamais son libellé : une pièce SANS libellé encaisse la même Table', () => {
    const chef = mkHero('chef');
    const { get, set } = setup(chef);
    const sansLibelle = { ...salveGun, chambered: 5, label: undefined } as unknown as Weapon;
    expect(applyOups(get, set, chef, sansLibelle, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } })).toBe(MAIN_RENDUE);
    poserLesDes(2);
    expect(chef.wounds.current, 'le dé tombé est appliqué : l’arme est en jeu, libellé ou non').toBeLessThan(20);
  });

  // UNE sauvegarde Solide par Maladresse : #1508 (commentaire du 2026-09-26), #1764 (commentaire du 2026-09-27) ; `LDB 60 l.30`, `l.50`, `LDB 14 l.34`, `AA 10 l.264`.
  it('pièce à Salve AUSSI Bâclée et Solide : UN dé Solide pour l’Incident, lu par Bâclé, l’Incident et la table', () => {
    const piece = { ...salveGun, chambered: 5, qualities: [...salveGun.qualities, { id: 'bacle' }, { id: 'solide', value: 1 }] } as unknown as Weapon;
    for (const [de, brisee] of [[9, false], [2, true]] as const) {
      const chef = mkHero('chef', { weapons: [piece] });
      const { get, set } = setup(chef);
      expect(applyOups(get, set, chef, piece, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } })).toBe(MAIN_RENDUE);
      expect(etapeCourante()?.de?.seuil?.indice, `dé ${de} : le 1ᵉʳ dé est LA Sauvegarde Solide`).toBe(9);
      expect(desDeMaladresse(poserLesDes(de)), `dé ${de} : la sauvegarde, puis la table — aucun second dé Solide ; 9, une Localisation par charge restante`).toEqual(['casseDArme', 'casseDArme', ...(brisee ? [] : Array(5).fill('toucheDeMaladresse'))]);
      expect(!chef.weapons.includes(piece), `dé ${de} : la pièce brisée quitte les mains`).toBe(brisee);
      const brisees = faitsDe(banc.getState().battle!.log.map((l) => l.entree)).filter((f) => f.genre === 'objet' && f.issue === 'brisee');
      expect(brisees, `dé ${de} : le journal dit une fois la pièce brisée, par son fait`).toHaveLength(brisee ? 1 : 0);
    }
  });

  const EXPLOSION_44 = { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } } as const;
  /** Les touches de la Salve au journal, après sa rangée. */
  const touchesDeSalve = () => {
    const entrees = banc.getState().battle!.log.map((l) => l.entree);
    const rangee = entrees.findIndex((e) => e.sorte === 'donnee' && e.cible.category === 'artilleryMisfire');
    return entrees.slice(rangee + 1).flatMap((e) => (e.sorte === 'coup' && 'chiffres' in e ? [{ cible: e.issue.cible, lieu: e.chiffres.lieu, degats: e.chiffres.degats }] : []));
  };
  const poserEnSuite = (...des: number[]): void => { for (const de of des) avanceEtapeCascade(banc.getState, () => de); };

  it('rangée 5-7 (AA 10 l.275) : chaque servant tire sa Localisation, au DR des unités du Test (44 → 4)', () => {
    const chef = mkHero('chef', { mannedPoste: { crewIds: ['chef', 'aide'], item: { uid: 'piece', kind: 'ranged', qualities: [] } } as never });
    const aide = mkHero('aide');
    const { get, set } = setup(chef, aide);
    applyOups(get, set, chef, { ...salveGun, chambered: 5 }, EXPLOSION_44);
    poserEnSuite(6);
    expect(etapeCourante()?.table?.tableId).toBe('localisation-humanoide');
    expect(aide.wounds.current, 'rien n’est appliqué avant la dernière Localisation').toBe(20);
    poserEnSuite(5, 95);
    expect(touchesDeSalve()).toEqual([
      { cible: nomDe(chef), lieu: 'tete', degats: 16 },
      { cible: nomDe(aide), lieu: 'jambeD', degats: 16 },
    ]);
  });

  it('rangée 8-9 (AA 10 l.276) : une Localisation par servant et par charge restante', () => {
    const chef = mkHero('chef', { mannedPoste: { crewIds: ['chef', 'aide'], item: { uid: 'piece', kind: 'ranged', qualities: [] } } as never });
    const aide = mkHero('aide');
    const { get, set } = setup(chef, aide);
    applyOups(get, set, chef, { ...salveGun, chambered: 2 }, EXPLOSION_44);
    poserEnSuite(8, 5, 95, 95, 5);
    expect(touchesDeSalve().map((x) => [x.cible, x.lieu])).toEqual([[nomDe(chef), 'tete'], [nomDe(aide), 'jambeD'], [nomDe(chef), 'jambeD'], [nomDe(aide), 'tete']]);
  });

  it('5e, Test à 99 (CRB 036 l.102) : le dé de la table de l’Incident n’est pas celui des unités, la Salve touche à DR 9', () => {
    banc.setState({ catalogue: catalogueDuJeu5e() });
    const chef = mkHero('chef');
    const { get, set } = setup(chef);
    applyOups(get, set, chef, { ...salveGun, chambered: 5 }, { tableau: 'incidentDeTir', jetDuTest: 99 });
    poserEnSuite(10, 2);
    expect(touchesDeSalve()).toEqual([{ cible: nomDe(chef), lieu: 'brasD', degats: 21 }]);
  });

  it('arme SANS Atout Salve : aucun jet/branchement sur la Table par Salve (misfire générique inchangé)', () => {
    const gun: Weapon = { name: 'Arbalète', label: 'Arbalète', trappingId: 'arbalete', type: 'distance', damage: { flat: 8, plusBF: false }, qualities: [] } as unknown as Weapon;
    const chef = mkHero('chef');
    const { get, set } = setup(chef);
    const issue = applyOups(get, set, chef, gun, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } });
    expect(issue, 'aucun dé à ouvrir : la Maladresse s’applique sur place, l’arme brisée en fait').toEqual({
      faits: [{ genre: 'objet', cible: 'chef', camp: 'groupe', objet: { id: 'arbalete', nom: 'Arbalète' }, valeur: -1, issue: 'brisee' }],
    });
    expect(banc.getState().pendingCascade, 'aucune étape ouverte').toBeNull();
    expect(get().battle!.log.filter(({ entree }) => entree.sorte === 'donnee' && entree.cible.category === 'artilleryMisfire')).toEqual([]);
  });
});

// `AA 10 l.274-276` : « La pièce d'artillerie est détruite » — l'objet SOURCE est celui du poste servi
// (`engine/weaponLoad.objetSourceDeLArme`) : la destruction y persiste, et la pièce n'est plus dérivée.
describe('pièce SERVIE en poste, détruite par l’Incident de tir par Salve', () => {
  it('`poste.item.destroyed` est posé, et `recomputeLoadout` ne dérive plus la pièce', () => {
    const poste = hydratePoste({ engin: { id: 'canon-a-repetition' } } as never, 'poste-de-test');
    const chef = mkHero('chef', { mannedPoste: poste });
    poste.crewIds = ['chef'];
    recomputeLoadout(chef);
    const piece = chef.weapons.find((w) => w.uid === poste.item.uid)!;
    expect(piece, 'le chef sert la pièce').toBeDefined();
    const { get, set } = setup(chef);
    expect(applyOups(get, set, chef, piece, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } })).toBe(MAIN_RENDUE);
    poserLesDes(2);
    expect(poste.item.destroyed, 'la destruction persiste sur l’objet du poste').toBe(true);
    recomputeLoadout(chef);
    expect(chef.weapons.some((w) => w.uid === poste.item.uid), 'la pièce détruite n’est plus dérivée').toBe(false);
  });
});
