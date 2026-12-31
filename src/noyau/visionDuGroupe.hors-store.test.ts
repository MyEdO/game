/**
 * CE QUE LE GROUPE CONNAÎT (#3950, `src/noyau/visionDuGroupe.ts`) : un combattant en vue, une entité connue, un nom, le
 * masque du monde et sa clé, et les effets d'un appel tels que le groupe les voit (`effetsDeLAppel`). Le scénario
 * `siege-enceinte` pose le groupe dans la cour, face au tunnel de la herse.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lancerLeScenario } from './lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios/index';
import { depuisBase64 } from '../lib/base64';
import { t } from '../i18n';
import { combattantEnVue, connaissanceDuGroupe, entiteConnue, nomEnVue, pnjDeSceneEnVue, visionDuMonde } from './visionDuGroupe';
import { effetsDeLAppel, type Effet } from './effetsDeLAppel';
import { lumiereDeLaScene } from './lumiereDeLaScene';
import { computeStateVisible } from './visionState';
import { computeVisible } from './monde/vision';
import { coupApplique, type AttackResult } from '../engine/combat';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { emptyScene, type Scene, type SceneEntity } from './monde/scene';
import { perimeterWallSegs } from './sceneEdit.testkit';
import { casesDuDecor } from './monde/decorIndex';
import { METRES_PER_LEVEL } from './monde/relief';
import { buildRoofs, shelterField } from './monde/volume/toits';
import type { Evenement } from './partie/appels';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Jeu } from './etat';
import { AUCUN_VOYAGE } from './meteoDuLieu.testkit';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  const scen = testScenarios.find((s) => s.id === 'siege-enceinte')!;
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(scen, idsDeTest, banc.getState().catalogue));
});

const etat = (): Jeu => banc.getState() as unknown as Jeu;
const combattants = (): Combatant[] => etat().battle!.combatants;
const parId = (id: string): Combatant => combattants().find((c) => c.id === id)!;
const ennemis = (): Combatant[] => combattants().filter((c) => c.camp === 'ennemis');
const heros = (): Combatant[] => combattants().filter((c) => c.camp === 'groupe');

const SOLDAT = 'soldat-de-test';
const SORCIER = 'sorcier-de-test';
const GOBELIN = 'personnage-5';
const GOBELIN_2 = 'personnage-3';
const GOBELIN_PAR_LA_HERSE = 'personnage-7';
type Case = { x: number; y: number; z: number };
/** Des cases que le groupe voit au départ, libre (`VUE_LIBRE`) ou tenue par le sorcier (`VUE_DU_SORCIER`), une case
 *  que masque la courtine (`NON_VUE`), et une case loin de tout (`LOIN`). */
const VUE_LIBRE: Case = { x: 16, y: 44, z: 0 };
const VUE_DU_SORCIER: Case = { x: 14, y: 44, z: 0 };
const NON_VUE: Case = { x: 13, y: 32, z: 0 };
const LOIN: Case = { x: 0, y: 33, z: 0 };
const cle = (c: Case) => `${c.x},${c.y},${c.z}`;

/** Réécrit les combattants `remplaces` (par id) et ajoute `ajoutes` au combat du banc. */
function poserLesCombattants(remplaces: Record<string, Partial<Combatant>>, ajoutes: Combatant[] = []): void {
  const battle = etat().battle!;
  banc.setState({ battle: { ...battle, combatants: [...battle.combatants.map((c) => (remplaces[c.id] ? { ...c, ...remplaces[c.id] } : c)), ...ajoutes] } });
}

/** Pose `cases` en mémoire de carte de la scène du banc. */
function explorer(cases: Case[]): void {
  banc.setState({ explored: { ...etat().explored, [etat().scene!.id]: cases.map(cle) } });
}

const avecScene = () => ({ ...etat(), scene: etat().scene! });

/** L'octet du masque de la vision à la case `c` de la couche 0. */
function octet(c: { x: number; y: number }): number {
  const { masque, largeur } = visionDuMonde(avecScene());
  return depuisBase64(masque)[c.y * largeur + c.x];
}

describe('siege-enceinte — la vue du groupe depuis la cour', () => {
  it('un gobelin est visible par la herse ; la courtine masque les autres témoins et leurs noms', () => {
    const enVue = parId(GOBELIN_PAR_LA_HERSE);
    expect(combattantEnVue(etat(), enVue)).toBe(true);
    expect(nomEnVue(etat(), enVue.id)).toBe(enVue.label);
    expect(octet(enVue.pos!)).toBe(255);

    const caches = ennemis().filter((c) => !combattantEnVue(etat(), c));
    expect(caches.map((c) => c.id)).toContain(GOBELIN);
    expect(caches.map((c) => [c.id, nomEnVue(etat(), c.id)])).toEqual(caches.map((c) => [c.id, t('vision.horsDeVue')]));
    for (const c of caches) expect([0, 128], c.id).toContain(octet(c.pos!));
    expect(heros().map((c) => [combattantEnVue(etat(), c), nomEnVue(etat(), c.id)])).toEqual(heros().map((c) => [true, c.label]));
  });
});

describe('siege-enceinte — le rempart vu de la cour (#6527)', () => {
  it('le rempart dont le pied est vu de la cour est vu au-dessus de tout ce pied, sa face et son chemin de ronde', () => {
    const { w } = etat().scene!.dimensions;
    const connue = connaissanceDuGroupe(etat());
    const piedVu = [...Array(w).keys()].filter((x) => connue(`${x},39,0`) === 'visible');
    expect(piedVu, 'témoin : le pied du rempart est vu, hors du recoin que cache la volée pleine de (3,39)').toEqual([...Array(w).keys()].slice(3));
    expect(piedVu.filter((x) => ['38,0', '38,1', '37,1'].some((yz) => connue(`${x},${yz}`) !== 'visible'))).toEqual([]);
  });

  it('sous la voûte de la porte, la face du mur se voit jusqu’à la voûte, pas le chemin de ronde au-dessus', () => {
    const vus = computeVisible(etat().scene!, [{ pos: { x: 14, y: 38 }, z: 0, radiusTiles: 1, darkTiles: 0 }], { at: () => 1, ambient: 1 }, undefined, banc.getState().catalogue);
    expect([vus.has('13,38,0'), vus.has('13,38,1')]).toEqual([true, false]);
  });

  it('aucun combattant en vue ne se tient sur une case inconnue : la case d’un allié du groupe est vue', () => {
    const archer = combattants().find((c) => c.camp === 'groupe' && c.aiControlled)!;
    expect(connaissanceDuGroupe(etat())(cle(NON_VUE)), 'témoin : la case que masque la courtine').toBe('unknown');
    poserLesCombattants({ [archer.id]: { pos: { x: NON_VUE.x, y: NON_VUE.y } } });
    const connue = connaissanceDuGroupe(etat());
    expect(connue(cle(NON_VUE))).toBe('visible');
    expect(computeStateVisible(etat()).has(cle(NON_VUE)), 'la même vue nourrit la mémoire de carte').toBe(true);
    expect(combattants().filter((c) => c.pos && combattantEnVue(etat(), c) && connue(cle({ x: c.pos.x, y: c.pos.y, z: c.pos.z ?? 0 })) === 'unknown').map((c) => c.id)).toEqual([]);
  });
});

describe('connaissanceDuGroupe, visionDuMonde — vue, explorée, inconnue', () => {
  it('une case vue vaut 255, une case explorée hors de vue 128, une case inconnue 0', () => {
    explorer([NON_VUE]);
    const connue = connaissanceDuGroupe(etat());
    expect([connue(cle(VUE_LIBRE)), connue(cle(NON_VUE)), connue(cle(LOIN))]).toEqual(['visible', 'explored', 'unknown']);
    expect([octet(VUE_LIBRE), octet(NON_VUE), octet(LOIN)]).toEqual([255, 128, 0]);
    const scene = etat().scene!;
    const vision = visionDuMonde(avecScene());
    const { w, h } = scene.dimensions;
    expect([vision.largeur, vision.rangees, vision.rangeesParPlan, depuisBase64(vision.masque).length]).toEqual([w, 2 * h * scene.layers.length, h, 2 * w * h * scene.layers.length]);
  });

  it('la même vue du monde transmet les teintes de brouillard du catalogue reçu', () => {
    const vue = avecScene();
    const cat = banc.getState().catalogue;
    const ambiance = cat['ambiance.json'];
    const fogTint = { visible: 0.9, explored: 0.42, unknown: 0.15 };
    const autre = catalogueDeTest({ ...livreDe(cat), 'ambiance.json': { ...ambiance, fogTint } });
    expect(visionDuMonde({ ...vue, catalogue: cat }).teintes).toEqual(ambiance.fogTint);
    expect(visionDuMonde({ ...vue, catalogue: autre }).teintes).toEqual(fogTint);
  });

  it('hors de la zone jouable, une case de la grille est au moins explorée, vue si la vue l’atteint (#4392)', () => {
    banc.setState({ scene: { ...etat().scene!, zoneJouable: { x: 0, y: 30, w: 15, h: 5 } } });
    const connue = connaissanceDuGroupe(etat());
    const DEHORS: Case = { x: 0, y: 0, z: 0 };
    expect([connue(cle(VUE_LIBRE)), connue(cle(DEHORS)), connue(cle(LOIN)), connue(cle(NON_VUE))]).toEqual(['visible', 'explored', 'unknown', 'unknown']);
    expect(connue(cle({ x: -1, y: 0, z: 0 })), 'hors grille : rien n’est connu').toBe('unknown');
  });

  it('un champ où deux bandes s’affrontent est connu d’avance : toute case de sa grille au moins explorée (#5217)', () => {
    const scene = etat().scene!;
    banc.setState({ scene: { ...scene, encounters: [{ id: 'affrontement', members: [], adversaire: { id: 'adverse' } }] } });
    const connue = connaissanceDuGroupe(etat());
    expect([connue(cle(VUE_LIBRE)), connue(cle(LOIN)), connue(cle(NON_VUE))]).toEqual(['visible', 'explored', 'explored']);
    expect(connue(cle({ x: -1, y: 0, z: 0 })), 'hors grille : rien n’est connu').toBe('unknown');
  });
});

describe('combattantEnVue — le couple monté, la structure de siège', () => {
  it('un ennemi hors de vue que monte un héros est en vue ; monté par un ennemi, non', () => {
    poserLesCombattants({ [GOBELIN]: { riderId: SOLDAT }, [SOLDAT]: { mountId: GOBELIN }, [GOBELIN_2]: { riderId: GOBELIN_PAR_LA_HERSE } });
    expect([combattantEnVue(etat(), parId(GOBELIN)), combattantEnVue(etat(), parId(GOBELIN_2))]).toEqual([true, false]);
  });

  it('une structure ancrée sur une case non vue est en vue par la face vue de son arête', () => {
    const porte = (id: string, x: number, y: number) => ({ ...parId(GOBELIN), id, bodyShape: 'structure', pos: { x: NON_VUE.x, y: NON_VUE.y }, structureEdge: { x, y, side: 'N' } }) as Combatant;
    poserLesCombattants({}, [porte('porte-vue', VUE_DU_SORCIER.x, VUE_DU_SORCIER.y), porte('porte-cachee', LOIN.x, LOIN.y)]);
    expect([combattantEnVue(etat(), parId('porte-vue')), combattantEnVue(etat(), parId('porte-cachee'))]).toEqual([true, false]);
  });
});

describe('combattantEnVue — sans héros au groupe (plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.16)', () => {
  it('le camp du groupe tout hors d’action : avec des héros au groupe, aucun ennemi en vue ; sans héros, tous', () => {
    poserLesCombattants(Object.fromEntries(heros().map((h) => [h.id, { dead: true }])));
    const vus = () => ennemis().map((c) => [c.id, combattantEnVue(etat(), c)]);
    expect(etat().party.length, 'témoin : des héros au groupe').toBeGreaterThan(0);
    expect(vus(), 'le brouillard : nul ne voit pour le groupe').toEqual(ennemis().map((c) => [c.id, false]));
    banc.setState({ party: [] });
    expect(vus(), 'sans héros au groupe, la vision ne cache rien').toEqual(ennemis().map((c) => [c.id, true]));
  });
});

describe('entiteConnue — embusqué, personnage, décor', () => {
  it('un embusqué n’est jamais connu ; un personnage l’est sur une case vue, un décor sur une case vue ou explorée', () => {
    explorer([NON_VUE]);
    const ent = (kind: SceneEntity['kind'], c: Case, embusque = false) =>
      ({ id: 'e', kind, pos: { x: c.x, y: c.y }, ...(embusque ? { combat: { hiddenUntilCombat: true } } : {}) }) as SceneEntity;
    expect([
      entiteConnue(etat(), ent('personnage', VUE_LIBRE)),
      entiteConnue(etat(), ent('personnage', VUE_LIBRE, true)),
      entiteConnue(etat(), ent('personnage', NON_VUE)),
      entiteConnue(etat(), ent('prop', NON_VUE)),
      entiteConnue(etat(), ent('prop', LOIN)),
    ]).toEqual([true, false, false, true, false]);
  });

  it('un décor opaque se connaît à son pied : une case voisine de son emprise en vue le montre entier, une case explorée le garde en mémoire, sinon rien', () => {
    const opaque = collectionDuCatalogue('props', banc.getState().catalogue).find((p) => p.opaque)!;
    const maison = { id: 'maison', kind: 'prop', pos: { x: LOIN.x + 4, y: LOIN.y }, decor: { id: opaque.id } } as unknown as SceneEntity;
    const scene = { ...etat().scene!, entities: [maison] };
    const cases = [...casesDuDecor(scene, maison, banc.getState().catalogue)].map((k) => k.split(',').map(Number));
    const etats = () => [entiteConnue(etat(), maison), ...new Set(cases.map(([x, y]) => connaissanceDuGroupe(etat())(`${x},${y},0`)))];
    const pied = { x: Math.max(...cases.map(([x]) => x)) + 1, y: cases[0][1], z: 0 };
    banc.setState({ scene });
    expect(etats(), 'rien de vu alentour').toEqual([false, 'unknown']);
    explorer([pied]);
    expect(etats(), 'son pied exploré').toEqual([true, 'explored']);
  });

  it('hors rencontre, un personnage de la scène a son nom et sa fiche sur une case vue, ni l’un ni l’autre sur une case inconnue', () => {
    const habitue = (id: string, c: Case) => ({ id, kind: 'personnage', label: 'Habitué', pos: { x: c.x, y: c.y }, creature: { id: 'humain' } }) as unknown as SceneEntity;
    const scene = etat().scene!;
    banc.setState({ battle: null, scene: { ...scene, entities: [...scene.entities, habitue('vu', VUE_LIBRE), habitue('cache', LOIN)] } });
    expect([nomEnVue(etat(), 'vu'), pnjDeSceneEnVue(etat(), 'vu')?.id]).toEqual(['Habitué', 'vu']);
    expect([nomEnVue(etat(), 'cache'), pnjDeSceneEnVue(etat(), 'cache')]).toEqual([null, undefined]);
  });
});

const epee = { label: 'épée', type: 'melee', subType: 'base', damage: { flat: 0 }, qualities: [] } as unknown as Weapon;
const touche = { hit: true, critical: false, issue: TOUCHE_DE_TEST } as AttackResult;
const attaque = (from: string, to: string): Evenement => ({ type: 'emis', evt: 'anim_attack', payload: { kind: 'melee', from, to, defense: 'aucune', result: touche, weapon: epee, coup: coupApplique(touche) } });
const sort = (from: string, to: string): Evenement =>
  ({ type: 'emis', evt: 'anim_attack', payload: { kind: 'spell', projectile: false, from, to, defense: 'aucune', result: { cast: true, roll: 10, target: 50, sl: 4, isCritical: false, isFumble: false }, spell: 'drain' } }) as Evenement;
const effets = (...e: Evenement[]): Effet[] => effetsDeLAppel(etat(), e);

describe('effetsDeLAppel — ce que le groupe voit, lu sur l’état d’après l’appel', () => {
  it('un coup sur une cible hors de vue ne se rend pas ; d’un auteur hors de vue, il se rend sans auteur, sans départ ni trajet', () => {
    expect(effets(attaque(SOLDAT, GOBELIN))).toEqual([]);
    expect(effets(attaque(GOBELIN, SOLDAT))).toEqual([expect.objectContaining({ quoi: 'coup', de: null, vers: SOLDAT, depart: null, trajet: null })]);
    expect(effets(attaque(SORCIER, SOLDAT))).toEqual([expect.objectContaining({ quoi: 'coup', de: SORCIER, vers: SOLDAT })]);
  });

  it('une incantation sur une cible hors de vue ne se rend pas ; d’un lanceur hors de vue, sans lanceur ni départ', () => {
    expect(effets(sort(SORCIER, GOBELIN))).toEqual([]);
    expect(effets(sort(GOBELIN, SOLDAT))).toEqual([expect.objectContaining({ quoi: 'incantation', de: null, vers: SOLDAT, depart: null })]);
  });

  it('une zone garde ses cases vues ; d’un auteur hors de vue, sans auteur ni départ ni trajet ; sans case vue, rien', () => {
    const zone = (de: string, tiles: Case[]): Evenement => ({ type: 'emis', evt: 'anim_aoe', payload: { de, centre: tiles[0], tiles, rendu: 'souffle-de-feu' } });
    expect(effets(zone(GOBELIN, [VUE_LIBRE, NON_VUE]))).toEqual([expect.objectContaining({ quoi: 'zone', de: null, depart: null, trajet: null, cases: [VUE_LIBRE] })]);
    expect(effets(zone(SORCIER, [VUE_LIBRE, NON_VUE]))).toEqual([expect.objectContaining({ quoi: 'zone', de: SORCIER, cases: [VUE_LIBRE] })]);
    expect(effets(zone(SORCIER, [NON_VUE]))).toEqual([]);
  });

  it('le geste d’un auteur hors de vue ne se rend pas ; d’un auteur en vue, sa vignette (#5876)', () => {
    const entite = { kind: 'action', id: 'action-de-la-fixture-5876' } as const;
    banc.recomposer(catalogueDeTest({ ...livreDe(banc.getState().catalogue), 'actions.json': [{ id: entite.id, type: 'actions', label: 'Geste de la fixture', rendu: null }] as never }));
    const geste = (de: string): Evenement => ({ type: 'geste', de, entite });
    expect(effets(geste(GOBELIN))).toEqual([]);
    expect(effets(geste(SOLDAT))).toEqual([expect.objectContaining({ quoi: 'geste', de: SOLDAT, entite })]);
  });

  it('un flottant sur un combattant hors de vue ou sur une case non vue ne se rend pas', () => {
    const flotte = (payload: { to?: string; pos?: Case }): Evenement => ({ type: 'emis', evt: 'anim_float', payload: { ...payload, text: '+2', kind: 'soin' } });
    expect(effets(flotte({ to: GOBELIN }), flotte({ pos: NON_VUE }))).toEqual([]);
    expect(effets(flotte({ to: SOLDAT }), flotte({ pos: VUE_LIBRE })).map((e) => e.quoi === 'flottant' && [e.sur, e.case])).toEqual([[SOLDAT, null], [null, VUE_LIBRE]]);
  });

  const marche = (id: string, path: Case[]): Evenement => ({ type: 'emis', evt: 'anim_move', payload: { id, path } });

  it('le déplacement d’un ennemi ne garde que la fin de son chemin vue case à case ; fini hors de vue, aucun ; ses pas sonnent', () => {
    poserLesCombattants({ [GOBELIN]: { pos: { x: VUE_LIBRE.x, y: VUE_LIBRE.y } } });
    const [chemin, pas] = effets(marche(GOBELIN, [NON_VUE, { x: 16, y: 43, z: 0 }, VUE_LIBRE]));
    expect(chemin).toMatchObject({ quoi: 'deplacement', qui: GOBELIN, cases: [{ x: 16, y: 43, z: 0, metres: 0 }, { x: VUE_LIBRE.x, y: VUE_LIBRE.y, z: 0 }] });
    expect(pas).toMatchObject({ quoi: 'son' });
    expect(effets(marche(GOBELIN, [NON_VUE, { x: 12, y: 36, z: 0 }, VUE_LIBRE])).map((e) => e.quoi), 'une seule case vue au bout : aucun chemin').toEqual(['son']);
    expect(effets(marche(GOBELIN_2, [VUE_LIBRE, NON_VUE])).map((e) => e.quoi), 'fini hors de vue : aucun chemin').toEqual(['son']);
    expect(effets(marche(SOLDAT, [NON_VUE, VUE_LIBRE, { x: 16, y: 45, z: 0 }]))[0], 'un héros garde tout son chemin').toMatchObject({ cases: [NON_VUE, VUE_LIBRE, { x: 16, y: 45 }] });
  });

  it('sans héros au groupe, un ennemi garde tout son chemin', () => {
    banc.setState({ party: [] });
    expect(effets(marche(GOBELIN, [NON_VUE, VUE_LIBRE]))[0]).toMatchObject({ quoi: 'deplacement', cases: [NON_VUE, VUE_LIBRE] });
  });

  it('le chemin d’une grande créature se juge par son corps à chaque case : un ancrage non vu dont l’empreinte l’est se garde', () => {
    const hors = { x: 21, y: 36, z: 0 };
    const [a, b] = [{ x: 21, y: 37, z: 0 }, { x: 22, y: 37, z: 0 }];
    poserLesCombattants({ [GOBELIN]: { footprint: 2, pos: { x: b.x, y: b.y } } });
    const connue = connaissanceDuGroupe(etat());
    expect([hors, a, b].map((c) => connue(cle(c))), 'témoin : aucun ancrage du chemin n’est vu').not.toContain('visible');
    expect(combattantEnVue(etat(), parId(GOBELIN)), 'témoin : son corps, ancré au bout, est en vue').toBe(true);
    expect(effets(marche(GOBELIN, [hors, a, b]))[0]).toMatchObject({ quoi: 'deplacement', qui: GOBELIN, cases: [{ ...a, metres: 0 }, b] });
  });
});

describe('lumiereDeLaScene — les foyers tels que le groupe les voit', () => {
  const sources = () => lumiereDeLaScene(avecScene(), 'tactique', banc.getState().catalogue).sources;
  const torche = [{ light: { radiusM: 4 } }] as unknown as Combatant['activeEffects'];

  it('la source portée d’un porteur hors de vue n’est pas servie ; celle d’un héros l’est', () => {
    poserLesCombattants({ [GOBELIN]: { activeEffects: torche }, [SOLDAT]: { activeEffects: torche } });
    expect(combattantEnVue(etat(), parId(GOBELIN)), 'témoin : le gobelin éclairé reste hors de vue').toBe(false);
    expect(sources().map((s) => s.cle).filter((c) => c.startsWith('portee/'))).toEqual([`portee/${SOLDAT}`]);
  });

  it('une source posée sur une case non vue garde sa lampe, sans flamme ni son ; sur une case vue, les deux', () => {
    const lampe = (id: string, c: Case): SceneEntity => ({ id, kind: 'prop', pos: { x: c.x, y: c.y }, light: { radiusM: 4 } }) as SceneEntity;
    const scene = etat().scene!;
    banc.setState({ scene: { ...scene, entities: [...scene.entities, lampe('lampe-vue', VUE_LIBRE), lampe('lampe-cachee', NON_VUE)] } });
    const connue = connaissanceDuGroupe(etat());
    expect([connue(cle(VUE_LIBRE)), connue(cle(NON_VUE))], 'témoin : la case de chaque lampe').toEqual(['visible', 'unknown']);
    const [vue, cachee] = ['posee/lampe-vue', 'posee/lampe-cachee'].map((k) => sources().find((s) => s.cle === k));
    expect(vue).toMatchObject({ visuel: 'feu', son: { id: 'crepitement' } });
    expect(cachee, 'sa lampe, sans flamme ni son').toMatchObject({ x: NON_VUE.x, y: NON_VUE.y, energie: vue!.energie, rayonCases: vue!.rayonCases, visuel: null, son: null });
  });
});

/**
 * #4471 — le plan `toit` du masque. Un corps clos de murs au rez et à l'étage (plancher z1) est coiffé d'une masse ; le
 * groupe se tient dans la cour, de jour. La nappe se lit à l'état de son pied, le plancher qu'elle coiffe gardant le sien.
 */
describe('visionDuMonde — le plan `toit` porte l’état du pied de chaque nappe (#4471)', () => {
  const W = 20, H = 8;
  const CORPS = { x: 3, y: 3, w: 4, h: 3 };
  const dans = (x: number, y: number) => x >= CORPS.x && x < CORPS.x + CORPS.w && y >= CORPS.y && y < CORPS.y + CORPS.h;
  const scene = (): Scene => {
    const t1 = [...Array(W * H).keys()].map((i) => (dans(i % W, Math.floor(i / W)) ? 'plancher' : 'vide'));
    const h1 = t1.map((t) => (t === 'plancher' ? METRES_PER_LEVEL : 0));
    return {
      ...emptyScene('toit-du-pied', W, H, banc.getState().catalogue),
      layers: [{ z: 0, tiles: new Array(W * H).fill('herbe') }, { z: 1, tiles: t1, height: h1 }],
      walls: [...perimeterWallSegs([CORPS]), ...perimeterWallSegs([CORPS], 1)],
      architecture: [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [
        { id: 'logis', z: 1, footprint: [CORPS], niveaux: 2, profilDuToit: 'hip', pitchDeg: 30, material: { id: 'tuile' } },
      ] }],
    } as unknown as Scene;
  };
  /** Les octets du masque, vu depuis `pos` (couche 0), de jour, avec `explored` en mémoire de carte. */
  const octets = (pos: { x: number; y: number }, explored: string[] = []) => {
    const sc = scene();
    const vision = visionDuMonde({ catalogue: banc.getState().catalogue, scene: sc, battle: null, party: [], partyPos: pos, gameTime: 12 * 60, lightLevel: null, explored: { [sc.id]: explored } } as never);
    const o = depuisBase64(vision.masque);
    return { o, plan: (rang: number, x: number, y: number) => o[(rang * H + y) * W + x] };
  };
  const SOL_Z1 = 1, TOIT_Z0 = 2, TOIT_Z1 = 3;

  it('depuis la cour, la nappe est vue sur toute son emprise ; le plancher qu’elle coiffe reste inconnu', () => {
    const { plan } = octets({ x: 1, y: 1 });
    for (let y = CORPS.y; y < CORPS.y + CORPS.h; y++)
      for (let x = CORPS.x; x < CORPS.x + CORPS.w; x++) {
        expect(plan(TOIT_Z1, x, y), `toit (${x},${y})`).toBe(255);
        expect(plan(SOL_Z1, x, y), `plancher (${x},${y})`).toBe(0);
      }
  });

  it('le plan du toit suit la nappe dérivée du même plancher sous deux catalogues', () => {
    const base = scene();
    const corps = base.architecture![0];
    const sc: Scene = {
      ...base,
      layers: [base.layers[0], { ...base.layers[1], tiles: new Array(W * H).fill('plancher') }],
      architecture: [{ ...corps, masses: [], storeys: [{ id: 'rez', z: 0, parts: [{ id: 'logis', foot: CORPS }], roomZoneIds: [] }] }],
    };
    const cat = banc.getState().catalogue;
    const sansEtage = catalogueDeTest({
      ...livreDe(cat),
      'terrains.json': cat['terrains.json'].map((t) => ({ ...t, absence: t.id === 'plancher' ? true : undefined })),
    });
    const vue = { scene: sc, battle: null, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 1, y: 1 }, gameTime: 12 * 60, lightLevel: null, explored: {} };
    const auToit = (catalogue: typeof cat, plan: number) =>
      depuisBase64(visionDuMonde({ ...vue, catalogue }).masque)[(plan * H + CORPS.y) * W + CORPS.x];
    expect(auToit(cat, TOIT_Z1)).toBe(255);
    expect(auToit(sansEtage, TOIT_Z1)).toBe(0);
    expect(auToit(sansEtage, TOIT_Z0)).toBe(255);
    expect(auToit(cat, TOIT_Z1)).toBe(255);
    expect(buildRoofs(sc, undefined, cat)[0]?.cell.z).toBe(1);
    expect(buildRoofs(sc, undefined, sansEtage)[0]?.cell.z).toBe(0);
    const colonne = `${CORPS.x},${CORPS.y}`;
    expect(shelterField(sc, cat).get(colonne)?.topZ).toBe(1);
    expect(shelterField(sc, sansEtage).get(colonne)?.topZ).toBe(0);
  });

  it('hors d’une nappe, le plan `toit` porte l’état du plan `sol`', () => {
    const { plan } = octets({ x: 1, y: 1 });
    for (const [x, y] of [[1, 1], [0, 7], [9, 0]]) {
      expect(plan(TOIT_Z0, x, y), `(${x},${y}) z0`).toBe(plan(0, x, y));
      expect(plan(TOIT_Z1, x, y), `(${x},${y}) z1`).toBe(plan(SOL_Z1, x, y));
    }
  });

  it('un pied seulement exploré rend la nappe explorée ; aucun pied connu, inconnue', () => {
    const loin = { x: W - 1, y: 0 };
    const sc = scene();
    const nuit = (explored: string[]) => {
      const vision = visionDuMonde({ scene: sc, battle: null, party: [], partyPos: loin, gameTime: 0, lightLevel: null, explored: { [sc.id]: explored } } as never);
      return depuisBase64(vision.masque)[(TOIT_Z1 * H + CORPS.y) * W + CORPS.x];
    };
    expect(nuit(['2,4,0'])).toBe(128);
    expect(nuit(['0,7,0'])).toBe(0);
  });
});
