import { HORS_PROJET } from './idsDEntites';
import { describe, it, expect } from 'vitest';
import { creatureToCombatant, projeterLaBete, statblockToCombatant, skillsFromBook, spawnEnemy, type SpawnExtras } from './spawn';
import { profilDeLaBete, type Possession } from '../../engine/possession';
import { isTerritorial } from '../../engine/traits/dispatch';
import { entiteFootTiles, entitySize, footprintN, footprintTiles } from './footprint';
import { interditALEspece } from '../../engine/careerSlots';
import { weaponFromTrait, weaponsFromTraits } from '../../engine/creatureEquip';
import type { CustomStatblock } from '../../engine/statblock';
import { attacherLaMutation } from '../../engine/items/usure';
import { buildWeapon } from '../../engine/items/arme';
import { laisserTomber } from '../../engine/items/lacher';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { weaponFromItem } from '../../engine/items/lots';
import { piecesPorteesA } from '../../engine/pieceDArmure';
import { harnacher } from '../mount';
import { careerLabelFor, refLabel } from '../../data/schemas/catalogue/libelles';
import type { CreatureData } from '../../data/schemas/creatures.types';
import { porteeDuCombattant } from '../apparence/combattant';
import { bonus, caracDeProfil } from '../../engine/characteristics';
import { CHAR_KEYS, LOCALISATIONS_DE_COUP, type CharKey, type Combatant } from '../../engine/types';
import { armourCastDRPenalty, knowsCastingSkill, castingValue, incantationArcane } from '../../engine/magic';
import { armourPhysiqueAt, sourcesDArmureA } from '../../engine/armourBypass';
import { effectiveArmourAt, effectiveChar } from '../../engine/characteristics';
import { domainMissileMods } from '../../engine/domainAttributes';
import { deFixe } from '../../engine/dice.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { tickDurations } from '../../engine/conditions';
import { mutationById } from '../../data/schemas/catalogue/mutations';
import { woundsFromHit } from '../../engine/woundsCalc';
import { ficheDEntite, nomDEntite } from './sceneNpc';
import { actorStatus } from '../../engine/social';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { sceneEntitySchema, type InventaireDAuteur } from '../../data/schemas/defs-scenes/scene';
import type { PresetPnj } from '../../data/schemas/defs-scenes/narratif';
import { emptyScene, type SceneEntity } from './scene';
import { poserUneTroupe } from '../sceneEdit/copies';
import { bourseOf } from '../../engine/bourse';
import { toBrass } from '../../engine/money';
import { tableTotale } from '../../lib/tableTotale';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { FICHE_DE_HEROS_DE_TEST } from '../../data/schemas/grammaire/ficheDeHeros.testkit';
import { heroDeFiche } from '../../engine/heroDeFiche';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { estUnHeros } from '../../engine/relations';
import { listesDeSorts } from '../../engine/sortsDuPnj';
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { porteLesDetails } from '../../data/schemas/catalogue/creation';
import { sourceAuxFaces, sourceDeLaGraine } from '../rollSeam';
import { cleDeDe } from '../../engine/faitsDOp';
import { opsAuxDes } from '../../engine/opsAuxDes.testkit';

const documents = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(documents);

const paDuCombattant = (c: Combatant) => tableTotale(LOCALISATIONS_DE_COUP, (loc) => armourPhysiqueAt(c, loc, cat));


/** Traits d'arme FR vérifiés dans L'ennemi dans l'Ombre ch.2 (Knud Cratinx & co). */
describe('weaponFromTrait — armement des monstres dans les Traits (FR)', () => {
  it('Arme +7 (sans type) → mêlée générique', () => {
    expect(weaponFromTrait({ id: 'arme', value: 7 }, undefined, undefined, cat)).toMatchObject({ label: 'Arme', type: 'melee', damage: { plusBF: false, flat: 7 } });
  });
  it('Arme (Épée) +7 → arme tenue « Épée »', () => {
    const w = weaponFromTrait({ id: 'arme', value: 7, arg: 'Épée' }, undefined, undefined, cat)!;
    expect(w).toMatchObject({ label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 7 } });
  });
  it('Arme (Dague) +4 → dague', () => {
    expect(weaponFromTrait({ id: 'arme', value: 4, arg: 'dague' }, undefined, undefined, cat)).toMatchObject({ trappingId: 'dague', label: 'Dague', type: 'melee', damage: { plusBF: false, flat: 4 } });
  });
  it('À distance (Arbalète) +9 (60) → arbalète à distance, portée 60', () => {
    const w = weaponFromTrait({ id: 'a-distance', value: 9, arg: 'arbalete', range: 60 }, undefined, undefined, cat)!;
    expect(w).toMatchObject({ label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60 });
  });
  it('À distance +8 (50) (sans type) → distance générique', () => {
    expect(weaponFromTrait({ id: 'a-distance', value: 8, range: 50 }, undefined, undefined, cat)).toMatchObject({ type: 'distance', damage: { plusBF: false, flat: 8 }, range: 50 });
  });
  it('Arme (griffes) marquée natural (donnée) → attaque NATURELLE, aucune arme dessinée', () => {
    // La détection naturelle vit dans la DONNÉE (flag `natural`), pas dans une regex au runtime →
    // le trait porte `natural: true`.
    const w = weaponFromTrait({ id: 'arme', arg: 'griffes', natural: true }, undefined, undefined, cat)!;
    expect(w.type).toBe('melee');
    expect(w.natural).toBe(true);
  });
  it('Morsure +9 → attaque naturelle (pas d’arme tenue)', () => {
    const w = weaponFromTrait({ id: 'morsure', value: 9 }, undefined, undefined, cat)!;
    expect(w).toMatchObject({ label: 'Morsure', type: 'melee', damage: { plusBF: false, flat: 9 } });
  });
  it('un trait non-arme → null', () => {
    expect(weaponFromTrait({ id: 'corruption', arg: 'mineure' }, undefined, undefined, cat)).toBeNull();
    expect(weaponFromTrait({ id: 'mutation', arg: 'Écailles épineuses' }, undefined, undefined, cat)).toBeNull();
  });
  it('« 8 Tentacules +9 » (Pieuvre) → UNE arme naturelle Tentacules +9 (pas d’« Arme +BF »)', () => {
    const w = weaponFromTrait({ id: 'tentacules', count: 8, value: 9 }, undefined, undefined, cat)!;
    expect(w).toMatchObject({ label: 'Tentacules', type: 'melee', damage: { plusBF: false, flat: 9 } });
  });
});

describe('spawnEnemy — l’objet réel fait céder le Trait qui le résumait (LDB 85 ; #773, #3684)', () => {
  const tireur: CustomStatblock = { type: 'statblock', label: 'Tireur', char: { M: 4, 'capacite-de-combat': 36, 'capacite-de-tir': 43, force: 39, endurance: 32, B: 12 }, traits: [
    { id: 'a-distance', value: 9, arg: 'arbalete', range: 60 }, { id: 'arme', value: 7, arg: 'arme-simple' }, { id: 'armure', value: 2 },
  ] };

  it('une cotte de mailles portée donne ses PA, et le Trait Armure cède là où elle couvre (#7798)', () => {
    const c = spawnEnemy({ ref: 'gobelin' }, 'g-maille', { x: 0, y: 0 }, sourceDeLaGraine, { inventaire: { 'cotte-de-mailles': true } }, cat);
    expect(paDuCombattant(c)).toEqual({ tete: 1, brasG: 2, brasD: 2, corps: 2, jambeG: 1, jambeD: 1 });
  });

  it('une cotte de mailles NON portée ne fait pas céder le Trait Armure', () => {
    const c = spawnEnemy({ ref: 'gobelin' }, 'g-sac', { x: 0, y: 0 }, sourceDeLaGraine, { inventaire: { 'cotte-de-mailles': false } }, cat);
    expect(paDuCombattant(c)).toEqual(paDuCombattant(spawnEnemy({ ref: 'gobelin' }, 'g-nu', { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat)));
  });

  it('une arme simple tenue remplace l’arme du Trait Arme', () => {
    const c = spawnEnemy({ ref: 'gobelin' }, 'g-arme', { x: 0, y: 0 }, sourceDeLaGraine, { inventaire: { 'arme-simple': false } }, cat);
    expect(c.weapons.map((w) => w.uid)).toEqual(['g-arme-objet-arme-simple']);
    expect(c.traits?.some((t) => t.id === 'arme')).toBe(false);
  });

  it('il garde l’arme naturelle de ses Traits et ce que lui donnent ses mutations', () => {
    const sb: CustomStatblock = { type: 'statblock', label: 'Homme-bête', char: { B: 12, force: 40 }, traits: [{ id: 'arme', value: 7 }, { id: 'morsure', value: 6 }, { id: 'mutation', arg: 'cornes-asymetriques' }] };
    const c = spawnEnemy({ statblock: sb }, 'hb', { x: 0, y: 0 }, sourceDeLaGraine, { inventaire: { 'arme-simple': false } }, cat);
    expect(c.weapons.map((w) => w.label)).toEqual(['Arme simple', 'Morsure', 'Cornes']);
    expect(armourPhysiqueAt(c, 'tete', cat)).toBe(1);
  });

  it('un Trait Arme naturel (Crocs) reste devant une arme tenue', () => {
    const sb: CustomStatblock = { type: 'statblock', label: 'Bête', char: { B: 12, force: 40 }, traits: [{ id: 'arme', value: 7, arg: 'Crocs', natural: true }] };
    const c = spawnEnemy({ statblock: sb }, 'bete', { x: 0, y: 0 }, sourceDeLaGraine, { inventaire: { 'arme-simple': false } }, cat);
    expect(c.weapons.map((w) => w.label)).toEqual(['Arme simple', 'Crocs']);
    expect(c.traits?.map((t) => t.id)).toEqual(['arme']);
  });

  it('recomposé (`recomputeLoadout`), un PNJ sans inventaire garde les armes et l’armure de ses Traits', () => {
    const c = spawnEnemy({ ref: 'gobelin' }, 'g-recompose', { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat);
    const { weapons } = structuredClone(c);
    const armour = paDuCombattant(c);
    recomputeLoadout(c, cat);
    expect(c.weapons).toEqual(weapons);
    expect(paDuCombattant(c)).toEqual(armour);
  });

  it('un PNJ sans inventaire garde les armes et l’armure de ses Traits, sans objet', () => {
    const c = spawnEnemy({ statblock: tireur }, 'e-nu', { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat);
    expect(c.items).toBeUndefined();
    expect(c.weapons).toEqual(weaponsFromTraits(c.traits ?? [], undefined, cat).map((w) => expect.objectContaining({ uid: w.uid, label: w.label })));
    expect(paDuCombattant(c)).toEqual({ tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 });
  });

  it('une arbalète d’inventaire fait céder le Trait À distance : UNE arme à distance, l’objet, avec Recharge', () => {
    const c = spawnEnemy({ statblock: tireur }, 'e-tireur', { x: 0, y: 0 }, sourceDeLaGraine, { inventaire: { arbalete: false } }, cat);
    const ranged = c.weapons.filter((w) => w.type === 'distance');
    expect(ranged.map((w) => w.uid)).toEqual(['e-tireur-objet-arbalete']);
    expect(ranged[0].reload).toBeGreaterThan(0);
    expect(c.traits?.map((t) => t.id)).toEqual(['arme', 'armure']);
  });

  it('une barde portée s’ajoute au Trait Armure du demigriffon : l’armure du demigriffon monté (AA 09 l.184 ; #4135)', () => {
    const c = spawnEnemy({ ref: 'demigriffon' }, 'dg-barde', { x: 0, y: 0 }, sourceDeLaGraine, { inventaire: { barde: true } }, cat);
    expect(paDuCombattant(c)).toEqual({ tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 1, jambeD: 1 });
    expect(paDuCombattant(c)).toEqual(paDuCombattant(spawnEnemy({ ref: 'demigriffon-adulte' }, 'dg-adulte', { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat)));
    expect(c.traits?.some((t) => t.id === 'armure')).toBe(true);
  });

  it('un caparaçon porté s’ajoute au Trait Armure du blaireau, sur la tête et le torse (ADE I 07 l.66 ; #4135)', () => {
    const c = spawnEnemy({ ref: 'blaireau' }, 'bl-caparacon', { x: 0, y: 0 }, sourceDeLaGraine, { inventaire: { 'caparacon-pour-blaireau': true } }, cat);
    expect(paDuCombattant(c)).toEqual({ tete: 3, brasG: 1, brasD: 1, corps: 3, jambeG: 1, jambeD: 1 });
  });
});

it('le Trait que l’auteur précise prend la place du choix imprimé, et de lui seul (#7800)', () => {
  const base = entreeDe('creatures', 'humain', cat)!;
  const ne = (optionals?: SpawnExtras['optionals'], arg = 'un au choix') => spawnEnemy({
    presetCreature: { ...base, traits: [{ id: 'prejuge', arg }, { id: 'peur', value: 1 }], trappings: [] } as CreatureData, presetId: 'pnj',
  }, 'pnj', undefined, sourceDeLaGraine, { optionals }, cat);
  const traits = (...args: Parameters<typeof ne>) => ne(...args).traits?.map((t) => [t.id, t.arg]);
  expect(traits()).toEqual([['prejuge', 'un au choix'], ['peur', undefined]]);
  expect(traits([{ id: 'prejuge' }])).toEqual([['prejuge', 'un au choix'], ['peur', undefined], ['prejuge', undefined]]);
  expect(traits([{ id: 'prejuge', arg: 'elfes' }])).toEqual([['peur', undefined], ['prejuge', 'elfes']]);
  const [elfes, nains] = ['elfes', 'nains'].map((arg) => ({ id: 'prejuge' as const, arg }));
  expect(traits([elfes], 'deux au choix')).toEqual([['prejuge', 'deux au choix'], ['peur', undefined], ['prejuge', 'elfes']]);
  expect(traits([elfes, nains], 'deux au choix')).toEqual([['peur', undefined], ['prejuge', 'elfes'], ['prejuge', 'nains']]);
  const seul = ne([{ id: 'elite' }]);
  const avec = ne([{ id: 'elite' }, elfes]);
  expect([effectiveChar(avec, 'capacite-de-combat'), avec.wounds]).toEqual([effectiveChar(seul, 'capacite-de-combat'), seul.wounds]);
  const sb: CustomStatblock = { type: 'statblock', label: 'Copie', char: { B: 12 }, traits: [{ id: 'prejuge', arg: 'un au choix' }] };
  expect(spawnEnemy({ statblock: sb }, 'copie', undefined, sourceDeLaGraine, { optionals: [elfes] }, cat).traits?.map((t) => t.arg)).toEqual(['elfes']);
});

describe('le PNJ joue l’Armure que son livre imprime, pièces comprises (LDB 85 l.39 ; #7798)', () => {
  const base = entreeDe('creatures', 'humain', cat)!;
  const ne = (pieces: readonly string[], value: number, inventaire?: InventaireDAuteur, matiere?: 'peau') => spawnEnemy({
    presetCreature: { ...base, traits: [{ id: 'armure', value, ...(matiere ? { matiere } : {}) }], trappings: pieces.map((id) => ({ id })) } as CreatureData, presetId: 'pnj',
  }, 'pnj', undefined, sourceDeLaGraine, inventaire && { inventaire }, cat);
  const partout = (pa: number) => tableTotale(LOCALISATIONS_DE_COUP, () => pa);

  it('ses pièces sont portées, et le Trait garde ce qui leur manque à chaque Localisation', () => {
    const c = ne(['cotte-de-mailles', 'heaume'], 4);
    expect(c.items?.map((i) => [i.trappingId, i.equipped])).toEqual([['cotte-de-mailles', true], ['heaume', true]]);
    expect(paDuCombattant(c)).toEqual(partout(4));
    expect(c.traits?.filter((t) => t.id === 'armure')).toEqual([
      { id: 'armure', parLocalisation: { tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 4, jambeD: 4 } },
    ]);
  });

  it('deux pièces de même épaisseur au même endroit ne se comptent qu’une fois', () => {
    expect(paDuCombattant(ne(['cotte-de-mailles', 'chemise-de-mailles'], 4))).toEqual(partout(4));
  });

  it('des pièces qui valent l’Indice ou plus ne laissent rien au Trait', () => {
    const c = ne(['cotte-de-mailles', 'chausses-de-mailles', 'coiffe-de-mailles', 'plastron'], 2);
    expect(paDuCombattant(c)).toEqual({ ...partout(2), corps: 4 });
    expect(c.traits?.some((t) => t.id === 'armure')).toBe(false);
  });

  it('une pièce que l’auteur ajoute remplace le reste du Trait là où elle couvre', () => {
    expect(paDuCombattant(ne(['cotte-de-mailles'], 4, { heaume: true }))).toEqual({ ...partout(4), tete: 2 });
  });

  it('une pièce que l’auteur retire emporte ses PA, et une arme retirée son Trait (#7800)', () => {
    expect(paDuCombattant(ne(['cotte-de-mailles'], 4, { 'cotte-de-mailles': { nombre: 0 } }))).toEqual({ tete: 4, brasG: 2, brasD: 2, corps: 2, jambeG: 4, jambeD: 4 });
    const arme = (inventaire?: Record<string, { nombre: number }>) => spawnEnemy({
      presetCreature: { ...base, traits: [{ id: 'arme', arg: 'epee', value: 7 }], trappings: [{ id: 'epee' }] } as CreatureData, presetId: 'pnj',
    }, 'pnj', undefined, sourceDeLaGraine, inventaire && { inventaire }, cat);
    expect(arme().weapons.map((w) => w.trappingId)).toEqual(['epee']);
    const desarme = arme({ epee: { nombre: 0 } });
    expect([desarme.items, desarme.traits, desarme.weapons.map((w) => w.trappingId)]).toEqual([[], [], [undefined]]);
  });

  it('une armure de peau s’ajoute entière aux pièces', () => {
    expect(paDuCombattant(ne(['cotte-de-mailles'], 1, undefined, 'peau'))).toEqual({ tete: 1, brasG: 3, brasD: 3, corps: 3, jambeG: 1, jambeD: 1 });
  });
});

describe('possessions de fiche à l’apparition (#4348)', () => {
  const armePerforante = buildWeapon({
    uid: 'perforante', label: 'Perforante', damage: { plusBF: false, flat: 0 }, qualities: [{ id: 'perforante' }],
  });

  it('HCVM p.265 : le chef de guerre a une armure du Chaos à 6 PA à chaque Localisation', () => {
    const c = spawnEnemy({ ref: 'guerrier-du-chaos-chef-de-guerre' }, 'chef', undefined, sourceDeLaGraine, undefined, cat);
    expect(c.items?.map((item) => item.trappingId)).toEqual(['grande-hache']);
    expect(c.traits?.find((trait) => trait.id === 'armure')).toEqual({ id: 'armure', value: 6, matiere: 'chaos' });
    for (const loc of LOCALISATIONS_DE_COUP) {
      expect(effectiveArmourAt(c, loc, cat)).toBe(6);
      expect(sourcesDArmureA(c, loc, cat)).toEqual([{ pa: 6, matiere: 'chaos', portee: true }]);
    }
  });

  it('LDB 84 l.7 : une pièce d’auteur distincte s’ajoute, une pièce déjà décrite n’est pas comptée deux fois', () => {
    const c = spawnEnemy({ ref: 'guerrier-du-chaos-chef-de-guerre' }, 'chef', undefined, sourceDeLaGraine, {
      inventaire: { 'coiffe-de-mailles': true, plastron: true },
    }, cat);
    expect(c.items?.filter((item) => item.kind === 'armor').map((item) => item.trappingId)).toEqual(['coiffe-de-mailles']);
    expect(sourcesDArmureA(c, 'tete', cat)).toEqual([
      { pa: 2, matiere: 'metal', portee: true },
      { pa: 6, matiere: 'chaos', portee: true },
    ]);
    expect(effectiveArmourAt(c, 'tete', cat)).toBe(8);
    expect(effectiveArmourAt(c, 'corps', cat)).toBe(6);
  });

  it('LDB 62 l.270 et LDB 48 l.106/399 : Perforante ignore les 6 PA du Chaos', () => {
    const c = spawnEnemy({ ref: 'guerrier-du-chaos-chef-de-guerre' }, 'chef', undefined, sourceDeLaGraine, undefined, cat);
    const loc = 'corps';
    const blessures = (perfore: boolean) => woundsFromHit(perfore ? armePerforante : undefined, c, loc, 30, 0, 1, undefined, cat);
    expect(blessures(true) - blessures(false)).toBe(6);
    const pa = effectiveArmourAt(c, loc, cat);
    for (const id of ['cieux', 'metal']) {
      expect(domainMissileMods(c, { domainId: { id } }, loc, pa, cat)).toEqual({ apIgnored: 0, bonusDamage: 0 });
    }
  });

  it('VDM 02 l.169 : les 6 PA du Chaos pénalisent l’incantation sauf avec Magie du Chaos', () => {
    const c = spawnEnemy({ ref: 'guerrier-du-chaos-chef-de-guerre' }, 'chef', undefined, sourceDeLaGraine, undefined, cat);
    expect(armourCastDRPenalty(c, undefined, undefined, cat)).toBe(6);
    c.talents.push({ talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 });
    expect(armourCastDRPenalty(c, undefined, undefined, cat)).toBe(0);
  });

  it.each([
    { loc: 'tete', pieces: ['heaume'], pa: 2, reste: 2 },
    { loc: 'corps', pieces: ['cotte-de-mailles', 'plastron'], pa: 4, reste: 0 },
  ] as const)('MDG 16 l.499/501/508 : les pièces de Vrisk donnent $pa PA métalliques à la Localisation $loc, le Trait le reste', ({
    loc, pieces, pa, reste,
  }) => {
    const vrisk = spawnEnemy({ ref: 'vrisk-gratte-le-fer' }, 'vrisk', undefined, sourceDeLaGraine, undefined, cat);
    expect(piecesPorteesA(vrisk, loc).map((item) => item.trappingId)).toEqual(pieces);
    expect(sourcesDArmureA(vrisk, loc, cat)).toEqual([
      ...pieces.map(() => ({ pa: 2, matiere: 'metal', portee: true })),
      ...(reste ? [{ pa: reste, matiere: undefined, portee: false }] : []),
    ]);
    expect(effectiveArmourAt(vrisk, loc, cat)).toBe(4);

    const sansPerforante = woundsFromHit(undefined, vrisk, loc, 30, 0, 1, undefined, cat);
    const avecPerforante = woundsFromHit(armePerforante, vrisk, loc, 30, 0, 1, undefined, cat);
    expect(avecPerforante - sansPerforante).toBe(1);
    expect(domainMissileMods(vrisk, { domainId: { id: 'cieux' } }, loc, 4, cat)).toEqual({ apIgnored: pa, bonusDamage: 0 });
    expect(domainMissileMods(vrisk, { domainId: { id: 'metal' } }, loc, 4, cat)).toEqual({ apIgnored: pa, bonusDamage: pa });
  });

  it('MDG 16 l.466 : Wulfrik joue 4 PA partout, plates et mailles sur les zones qu’elles couvrent', () => {
    const wulfrik = spawnEnemy({ ref: 'wulfrik' }, 'wulfrik', undefined, sourceDeLaGraine, undefined, cat);
    expect(sourcesDArmureA(wulfrik, 'tete', cat)).toEqual([{ pa: 4, matiere: 'metal', portee: true }]);
    for (const loc of LOCALISATIONS_DE_COUP.filter((loc) => loc !== 'tete')) {
      expect(effectiveArmourAt(wulfrik, loc, cat)).toBe(4);
      expect(sourcesDArmureA(wulfrik, loc, cat)).toEqual([
        { pa: 2, matiere: 'metal', portee: true },
        { pa: 2, matiere: 'metal', portee: true },
      ]);
    }
  });

  it('Middenheim 02 l.1326-1328 : Marta porte sa massue et sa veste sans cumuler le Trait Armure', () => {
    const c = spawnEnemy({ ref: 'marta-gerbenshreiber' }, 'marta', undefined, sourceDeLaGraine, undefined, cat);
    const veste = c.items?.find((it) => it.trappingId === 'veste-de-cuir');
    const massue = c.items?.find((it) => it.trappingId === 'massue');
    expect(c.items).toHaveLength(2);
    expect(veste?.equipped).toBe(true);
    expect(paDuCombattant(c)).toEqual({ tete: 0, brasG: 1, brasD: 1, corps: 1, jambeG: 0, jambeD: 0 });
    const armes = c.weapons.filter((w) => w.trappingId === 'massue');
    expect(armes).toHaveLength(1);
    expect(armes[0]).toMatchObject({ uid: massue?.uid, damage: { flat: 7 } });
    expect(c.mentions).toEqual([{ label: 'Grandes ambitions', nature: 'intangible', nombre: 1 }]);
  });

  it.each([false, true])('Middenheim 02 l.85-89 : Wolfgard conserve 2 PA à la tête et au torse (heaume d’auteur %s)', (heaume) => {
    const opts = heaume ? { inventaire: { heaume: true } } : undefined;
    const c = spawnEnemy({ ref: 'wolfgard-hohmann' }, 'wolfgard', undefined, sourceDeLaGraine, opts, cat);
    expect(c.items?.filter((it) => it.equipped).map((it) => it.trappingId)).toEqual(
      heaume ? expect.arrayContaining(['plastron', 'heaume']) : expect.arrayContaining(['plastron']),
    );
    expect(paDuCombattant(c)).toEqual({ tete: 2, brasG: 0, brasD: 0, corps: 2, jambeG: 0, jambeD: 0 });
  });

  it('ZI 13 l.193 : le Technomage tient son jezaïl à l’apparition et garde la Malelame dans une autre panoplie', () => {
    const c = spawnEnemy({ ref: 'technomage' }, 'technomage', undefined, sourceDeLaGraine, undefined, cat);
    const jezail = c.items?.find((it) => it.trappingId === 'jezail-a-malepierre');
    const malelame = c.items?.find((it) => it.trappingId === 'malelame-a-une-main');
    expect(c.weapons).toEqual([
      expect.objectContaining({ uid: jezail?.uid, trappingId: 'jezail-a-malepierre', bouclierDEquipe: { id: 'bouclier-de-jezail' } }),
    ]);
    expect(c.loadouts).toContainEqual(expect.objectContaining({ main: malelame?.uid }));
  });

  it('MDG 16 l.407-409 : le pistolet de Long Drong est chargé dans son set et son crochet n’arme qu’une fois', () => {
    const c = spawnEnemy({ ref: 'long-drong-silver' }, 'drong', undefined, sourceDeLaGraine, undefined, cat);
    const pistolet = c.items?.find((it) => it.trappingId === 'pistolet');
    const munitions = c.items?.find((it) => it.trappingId === 'balle-et-poudre');
    expect(pistolet).toMatchObject({ loaded: true, loadedAmmoUid: munitions?.uid });
    expect(c.weapons.filter((w) => w.label === 'Crochet')).toEqual([
      expect.objectContaining({ damage: expect.objectContaining({ flat: 8 }), derivedFromItem: expect.any(String) }),
    ]);
  });

  it('MDG 16 l.307-309/327 : le Triton a +16 avec son trident, le trident lâché garde la valeur catalogue', () => {
    const c = spawnEnemy({ ref: 'triton' }, 'triton', undefined, sourceDeLaGraine, undefined, cat);
    const trident = c.weapons.find((w) => w.trappingId === 'trident-de-triton')!;
    expect(trident.damage).toMatchObject({ plusBF: false, flat: 16 });
    const armeLachee = laisserTomber(c, trident, () => 'aucun-nouvel-objet', [], cat)!;
    expect(armeLachee.uid).toBe(trident.uid);
    expect(weaponFromItem(armeLachee, undefined, undefined, undefined, cat).damage).toMatchObject({ plusBF: true, flat: 6 });
    expect(c.weapons.some((w) => w.trappingId === 'trident-de-triton')).toBe(false);
    expect(c.traits?.some((t) => t.arg === 'trident-de-triton')).toBe(false);
  });

  it('Middenheim 02 l.2568 : une béquille d’auteur remplace une occurrence sans effacer la seconde', () => {
    const c = spawnEnemy({ ref: 'kanker-flett' }, 'kanker', undefined, sourceDeLaGraine, { inventaire: { bequille: false, 'arme-simple': true } }, cat);
    expect(c.items?.filter((it) => it.trappingId === 'bequille')).toHaveLength(2);
    expect(c.items?.filter((it) => it.trappingId === 'arme-simple')).toHaveLength(1);
    expect(c.weapons).toEqual([expect.objectContaining({ uid: 'kanker-objet-arme-simple', damage: expect.objectContaining({ flat: 7 }) })]);
  });

  it('la veste que l’auteur place au sac ne laisse pas de PA de Trait', () => {
    const c = spawnEnemy({ ref: 'marta-gerbenshreiber' }, 'marta', undefined, sourceDeLaGraine, { inventaire: { 'veste-de-cuir': false } }, cat);
    expect(c.items?.filter((it) => it.trappingId === 'veste-de-cuir')).toEqual([
      expect.objectContaining({ uid: 'marta-objet-veste-de-cuir', equipped: false }),
    ]);
    expect(armourPhysiqueAt(c, 'corps', cat)).toBe(0);
  });

  it('d’une fiche préréglée, les possessions de catalogue deviennent des objets, et l’argent sa bourse', () => {
    const base = entreeDe('creatures', 'kanker-flett', cat)!;
    const presetCreature: CreatureData = { ...base, trappings: [
      { id: 'bequille' },
      { text: 'Une poignée de souvenirs' },
      { monnaie: 'gold', count: { fixed: 1 } },
      { id: 'cheval-de-monte', type: 'creature' },
      { id: 'diligence', type: 'vehicle' },
    ] };
    const c = spawnEnemy({ presetCreature, presetId: 'alter-ego' }, 'alter-ego', undefined, sourceDeLaGraine, undefined, cat);
    expect(c.items?.map((it) => it.trappingId)).toEqual(['bequille', 'bourse']);
    expect(bourseOf(c).gold).toBe(1);
    expect(presetCreature.trappings[1]).toEqual({ text: 'Une poignée de souvenirs' });
  });

  it('AA 09 l.184-188 : le demigriffon porte sa barde, même si le cavalier en apporte une autre', () => {
    const c = spawnEnemy({ ref: 'demigriffon-adulte' }, 'monture', undefined, sourceDeLaGraine, undefined, cat);
    const rider = spawnEnemy({ ref: 'humain' }, 'cavalier', undefined, sourceDeLaGraine, { inventaire: { barde: false } }, cat);
    expect(c.items).toEqual([expect.objectContaining({ trappingId: 'barde', equipped: true })]);
    harnacher(rider, c);
    expect(c.items?.filter((i) => i.trappingId === 'barde').map((i) => i.equipped)).toEqual([true, false]);
    expect(paDuCombattant(c)).toEqual({ tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 1, jambeD: 1 });

    const avecHeaume = spawnEnemy({ ref: 'demigriffon-adulte' }, 'monture', undefined, sourceDeLaGraine, { inventaire: { heaume: true } }, cat);
    expect(avecHeaume.items?.find((i) => i.trappingId === 'barde')?.equipped).toBe(false);
    expect(paDuCombattant(avecHeaume)).toEqual({ tete: 3, brasG: 1, brasD: 1, corps: 1, jambeG: 1, jambeD: 1 });
  });
});

describe('creatureToCombatant — fidélité du profil du bestiaire (LDB 76/78)', () => {
  const at = { x: 0, y: 0 };

  it('« – » imprimé → 0, pas 30 (Loup : CT –) — #2304', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'loup', cat)!, 'e1', sourceDeLaGraine, at, undefined, cat);
    expect(c.characteristics['capacite-de-tir']).toBe(0);
  });

  it('Pieuvre des tourbières : arme Tentacules +9 dérivée du trait compté', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'pieuvre-des-tourbieres', cat)!, 'e1', sourceDeLaGraine, at, undefined, cat);
    expect(c.weapons[0]).toMatchObject({ label: 'Tentacules', damage: { plusBF: false, flat: 9 } });
  });

  it('traits FACULTATIFS (LDB 76) fusionnés : Armure, psychologie ciblée, arme à distance', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'loup', cat)!, 'e1', sourceDeLaGraine, at, {
      optionals: [{ id: 'haine', arg: 'Sigmarites' }, { id: 'a-distance', value: 8, range: 50 }],
    }, cat);
    expect(c.traits).toContainEqual({ id: 'haine', arg: 'Sigmarites' }); // traits STRUCTURÉS au spawn (de-POC)
    expect(c.weapons.some((w) => w.type === 'distance' && w.damage && 'flat' in w.damage && !w.damage.plusBF && w.damage.flat === 8)).toBe(true);
    expect(c.psychTraits?.some((p) => p.type === 'haine')).toBe(true);
  });

  it('Taille facultative PRIME et applique « Utiliser les Tailles » (±10 F/E, ∓5 Ag) + PB par formule', () => {
    const wolf = entreeDe('creatures', 'loup', cat)!; // Taille de base : Moyenne (aucun trait), F 35 E 35
    const base = creatureToCombatant(wolf, 'e1', sourceDeLaGraine, at, undefined, cat);
    const big = creatureToCombatant(wolf, 'e1', sourceDeLaGraine, at, { optionals: [{ id: 'taille', arg: 'Grande' }] }, cat);
    expect(big.size).toBe('grande');
    expect(big.characteristics.force).toBe(base.characteristics.force + 10);
    expect(big.characteristics.endurance).toBe(base.characteristics.endurance + 10);
    expect(big.characteristics.agilite).toBe(base.characteristics.agilite - 5);
    // Blessures recalculées par la formule de Taille (le B imprimé valait pour la taille de base)
    const bf = Math.floor(big.characteristics.force / 10), be = Math.floor(big.characteristics.endurance / 10), bfm = Math.floor(big.characteristics['force-mentale'] / 10);
    expect(big.wounds.max).toBe((bf + 2 * be + bfm) * 2); // Grande = ×2 (LDB 85)
  });

  describe('Caractéristiques aléatoires (LDB 77 l.109 : « soustrayez -10 et ajoutez 2d10 »)', () => {
    const mutant = entreeDe('creatures', 'mutant', cat)!;
    it('chaque caractéristique tirée reste dans [v−8, v+10] ; déterministe par id ; ids ≠ → profils ≠', () => {
      const a = creatureToCombatant(mutant, 'enemy-0', sourceDeLaGraine, at, { randomChars: true }, cat);
      const b = creatureToCombatant(mutant, 'enemy-0', sourceDeLaGraine, at, { randomChars: true }, cat);
      const c = creatureToCombatant(mutant, 'enemy-1', sourceDeLaGraine, at, { randomChars: true }, cat);
      for (const k of CHAR_KEYS) {
        const v = mutant.char[k];
        if (typeof v !== 'number' || v === 0) continue;
        expect(a.characteristics[k]).toBeGreaterThanOrEqual(v - 8); // −10 + 2×1
        expect(a.characteristics[k]).toBeLessThanOrEqual(v + 10); // −10 + 2×10
      }
      expect(a.characteristics).toEqual(b.characteristics); // graine stable par id (rejouable)
      expect(CHAR_KEYS.some((k) => a.characteristics[k] !== c.characteristics[k])).toBe(true);
    });
    it('« Si une Caractéristique vaut 5, lancez juste 1d10 » (Pieuvre : Int 5) ; « – » reste 0', () => {
      const p = creatureToCombatant(entreeDe('creatures', 'pieuvre-des-tourbieres', cat)!, 'enemy-0', sourceDeLaGraine, at, { randomChars: true }, cat);
      expect(p.characteristics.intelligence).toBeGreaterThanOrEqual(1);
      expect(p.characteristics.intelligence).toBeLessThanOrEqual(10);
      expect(p.characteristics['capacite-de-tir']).toBe(0); // inexistante : pas tirée
    });
    it('le tirage demandé par l’entité vaut aussi pour son statbloc d’auteur, seedé sur son id (#3704)', () => {
      const sb = { type: 'statblock' as const, label: 'Garde', char: { M: 4, 'capacite-de-combat': 40, 'capacite-de-tir': 35, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, B: 12 } };
      const rond = statblockToCombatant(sb, 'garde-0', sourceDeLaGraine, at, undefined, undefined, cat);
      const [a, b] = ['garde-0', 'garde-1'].map((id) => statblockToCombatant(sb, id, sourceDeLaGraine, at, undefined, { randomChars: true }, cat));
      expect(CHAR_KEYS.some((k) => a.characteristics[k] !== rond.characteristics[k]), 'tiré, le profil quitte le rond').toBe(true);
      expect(CHAR_KEYS.some((k) => a.characteristics[k] !== b.characteristics[k]), 'deux ids, deux profils').toBe(true);
    });
    it('un individu nommé n’est pas varié : son profil et ses Blessures imprimés ; le même profil non nommé l’est (LDB 77 l.85, MyEdO/game#5883)', () => {
      const nomme: CreatureData = { ...mutant, named: true };
      const imprime = creatureToCombatant(nomme, 'enemy-0', sourceDeLaGraine, at, undefined, cat);
      const tire = creatureToCombatant(nomme, 'enemy-0', sourceDeLaGraine, at, { randomChars: true }, cat);
      expect([tire.characteristics, tire.wounds.max]).toEqual([imprime.characteristics, imprime.wounds.max]);
      const anonyme = creatureToCombatant({ ...nomme, named: false }, 'enemy-0', sourceDeLaGraine, at, { randomChars: true }, cat);
      expect(CHAR_KEYS.some((k) => anonyme.characteristics[k] !== imprime.characteristics[k]), 'non nommé, le profil quitte le rond').toBe(true);
    });
    it('Blessures recalculées par la formule (le B imprimé valait pour le profil rond)', () => {
      const c = creatureToCombatant(mutant, 'enemy-0', sourceDeLaGraine, at, { randomChars: true }, cat);
      const bf = Math.floor(c.characteristics.force / 10), be = Math.floor(c.characteristics.endurance / 10), bfm = Math.floor(c.characteristics['force-mentale'] / 10);
      expect(c.wounds.max).toBe(bf + 2 * be + bfm); // Mutant : Taille Moyenne
    });
  });

  describe('SpawnExtras.learnedTraits — dresse-* appris unis aux traits de base (LDB 23 l.130 → LDB 85)', () => {
    it('un trait appris (id seul) rejoint les traits du Combatant', () => {
      const c = creatureToCombatant(entreeDe('creatures', 'loup', cat)!, 'e1', sourceDeLaGraine, at, { learnedTraits: ['dresse-monture'] }, cat);
      expect(c.traits?.some((t) => t.id === 'dresse-monture')).toBe(true);
    });
  });
});

describe('Trait conféré (`confereTrait`) — LDB 85 l.108 ; CRB 115 l.346 ; DSLF 126 l.59', () => {
  const at = { x: 0, y: 0 };
  const source = { book: 'livre-de-base', page: 1 } as const;
  const TERRITOIRE = { id: 'territoire-de-test' };
  const GARDE = { id: 'garde-de-test' };
  const trait = (id: string, champs: object = {}) => ({ id, type: 'traits', label: id, desc: 'Un Trait.', source, ...champs });
  const livre = catalogueDeTest({
    ...documents,
    'traits.json': [...documents['traits.json'] ?? [], trait(TERRITOIRE.id, { capabilities: { territorial: true } }), trait(GARDE.id, { confereTrait: TERRITOIRE })],
  } as LivreDeTest);
  const bete = (...traits: { id: string }[]): CreatureData => ({
    id: 'bete-de-test', type: 'creatures', label: 'Bête de test', title: null, folder: null, char: { force: 30, endurance: 30 },
    traits, optionals: [], skills: [], talents: [], trappings: [], spells: [], source,
  } as unknown as CreatureData);
  const swap = (...remove: string[]): SpawnExtras => ({ optionals: [{ note: 'swap', label: 'Variante', remove, grant: [] }] } as unknown as SpawnExtras);
  const naitre: [string, (traits: { id: string }[], extras?: SpawnExtras) => Combatant][] = [
    ['créature', (traits, extras) => creatureToCombatant(bete(...traits), 'e1', sourceDeLaGraine, at, extras, livre)],
    ['statbloc', (traits, extras) => statblockToCombatant({ type: 'statblock', label: 'Bête', char: {}, traits }, 'e1', sourceDeLaGraine, at, undefined, extras, livre)],
  ];
  const portes = (c: Combatant) => c.traits?.map((t) => t.id);

  describe.each(naitre)('%s', (_voie, ne) => {
    it.each<[string, { id: string }[], SpawnExtras | undefined]>([
      ['inné', [GARDE], undefined],
      ['facultatif retenu', [], { optionals: [GARDE] }],
      ['appris', [], { learnedTraits: [GARDE.id] }],
    ])('un Trait %s confère le sien', (_cas, traits, extras) => {
      const c = ne(traits, extras);
      expect(portes(c)).toEqual([GARDE.id, TERRITOIRE.id]);
      expect(isTerritorial(c.traits, livre)).toBe(true);
    });

    it('un Trait déjà porté, ou conféré par deux voies, ne se double pas', () => {
      expect(portes(ne([TERRITOIRE, GARDE]))).toEqual([TERRITOIRE.id, GARDE.id]);
      expect(portes(ne([GARDE], { learnedTraits: [GARDE.id, TERRITOIRE.id] }))).toEqual([GARDE.id, TERRITOIRE.id]);
    });

    it('un Trait retiré par une variante ne confère plus rien, et un Trait conféré se retire aussi (ZI 02 l.140-142)', () => {
      expect(portes(ne([GARDE], swap(GARDE.id)))).toEqual([]);
      expect(portes(ne([], { ...swap(GARDE.id), learnedTraits: [GARDE.id] }))).toEqual([]);
      expect(portes(ne([GARDE], swap(TERRITOIRE.id)))).toEqual([GARDE.id]);
    });
  });

  it('la fiche d’une bête possédée porte les mêmes Traits que son spawn', () => {
    const p = { uid: 'pos', ownerId: 'h', nature: 'bete', ref: { custom: { type: 'statblock', label: 'Bête', char: {}, traits: [GARDE] } }, location: { kind: 'avec-son-proprietaire' }, items: [] } as const satisfies Possession;
    expect(profilDeLaBete(p, livre).traits.map((t) => t.id)).toEqual(portes(projeterLaBete(p, at, livre)));
    expect(profilDeLaBete(p, livre).traits).toContainEqual(TERRITOIRE);
  });
});

// #152 (suite #143) : `CreatureData.followsCharacterRules` — bestiaire humain rétro-flagué (Cultiste,
// Brigand, Voleur…) — un ennemi spawné depuis une réf (`creatureToCombatant`, pas un statbloc d'éditeur)
// doit porter le MÊME flag que `statblockToCombatant` (#143) pour suivre les règles de Personnage
// (Corruption LDB 19, composant LDB 46, maladie/Corruption de fin de combat LDB 18/20).
describe('creatureToCombatant — #152 : CreatureData.followsCharacterRules propagé au Combatant', () => {
  const at = { x: 0, y: 0 };
  it('créature du bestiaire FLAGUÉE (Cultiste, humain) → Combatant.followsCharacterRules', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'cultiste', cat)!, 'e1', sourceDeLaGraine, at, undefined, cat);
    expect(c.followsCharacterRules).toBe(true);
  });
  it('créature GÉNÉRIQUE du bestiaire non flaguée (Orc) → pas de followsCharacterRules', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'orc', cat)!, 'e1', sourceDeLaGraine, at, undefined, cat);
    expect(c.followsCharacterRules).toBeUndefined();
  });
});

// EDO 01 l.504 ; LDB 19.
describe('creatureToCombatant — CreatureData.corruption projeté au Combatant', () => {
  const at = { x: 0, y: 0 };
  it('entrée portant `corruption: 6` → Combatant.corruption === 6', () => {
    const c = creatureToCombatant({ ...entreeDe('creatures', 'cultiste', cat)!, corruption: 6 }, 'e1', sourceDeLaGraine, at, undefined, cat);
    expect(c.corruption).toBe(6);
  });
  it('entrée sans `corruption` → aucune clé `corruption` sur le Combatant', () => {
    const creature = entreeDe('creatures', 'cultiste', cat)!;
    expect('corruption' in creature).toBe(false);
    const c = creatureToCombatant(creature, 'e1', sourceDeLaGraine, at, undefined, cat);
    expect('corruption' in c).toBe(false);
  });
});

// LDB 10 l.943 ; LDB 85 l.344.
describe('spawn — Taille d’un profil : Trait Taille, sinon Talent de Taille, sinon Moyenne', () => {
  const at = { x: 0, y: 0 };
  const base = entreeDe('creatures', 'cultiste', cat)!;
  const petit = [{ id: 'petit' }];
  const grande = [{ id: 'taille', arg: 'Grande' }];
  it('créature : Talent Petit sans Trait Taille → petite', () => {
    expect(creatureToCombatant({ ...base, traits: [], talents: petit }, 'e1', sourceDeLaGraine, at, undefined, cat).size).toBe('petite');
  });
  it('créature : un Trait Taille explicite prime sur le Talent', () => {
    expect(creatureToCombatant({ ...base, traits: grande, talents: petit }, 'e1', sourceDeLaGraine, at, undefined, cat).size).toBe('grande');
  });
  it('créature : ni Trait ni Talent de Taille → moyenne', () => {
    expect(creatureToCombatant({ ...base, traits: [], talents: [] }, 'e1', sourceDeLaGraine, at, undefined, cat).size).toBe('moyenne');
  });
  it('statbloc : Talent Petit sans Trait Taille → petite ; Trait Taille prime ; ni l’un ni l’autre → moyenne', () => {
    const sb = { type: 'statblock' as const, label: 'X', char: {} };
    expect(statblockToCombatant({ ...sb, talents: petit }, 'e1', sourceDeLaGraine, at, undefined, undefined, cat).size).toBe('petite');
    expect(statblockToCombatant({ ...sb, talents: petit, traits: grande }, 'e1', sourceDeLaGraine, at, undefined, undefined, cat).size).toBe('grande');
    expect(statblockToCombatant(sb, 'e1', sourceDeLaGraine, at, undefined, undefined, cat).size).toBe('moyenne');
  });
  it('entité posée : la même Taille que le combattant (`entitySize`)', () => {
    expect(entitySize({ statblock: { type: 'statblock', label: 'X', char: {}, talents: petit } }, cat)).toBe('petite');
    expect(entitySize({ statblock: { type: 'statblock', label: 'X', char: {}, talents: petit, traits: grande } }, cat)).toBe('grande');
  });
});

// LDB 85 l.37-39 (#1463).
describe('statbloc d’éditeur — l’Armure du Trait fait les PA du combattant, comme une créature', () => {
  it('Trait Armure 5 → 5 PA à chaque localisation', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'Dragon des ténèbres', char: {}, traits: [{ id: 'armure', value: 5 }] }, 'e1', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(Object.values(paDuCombattant(c))).toEqual([5, 5, 5, 5, 5, 5]);
  });
});

// LDB 10 l.109.
describe('spawn — Béni : les Bénédictions du culte au spawn, comme à la création d’un héros', () => {
  const at = { x: 0, y: 0 };
  const base = entreeDe('creatures', 'cultiste', cat)!;
  it('créature et statbloc portant Béni (Ulric) → les Bénédictions d’Ulric', () => {
    const attendues = entreeDe('gods', 'ulric', cat)!.blessings;
    expect(attendues.length).toBeGreaterThan(0);
    expect(creatureToCombatant({ ...base, talents: [{ id: 'beni', spec: 'ulric' }], spells: [] }, 'e1', sourceDeLaGraine, at, undefined, cat).spells).toEqual(expect.arrayContaining(attendues));
    expect(statblockToCombatant({ type: 'statblock', label: 'X', char: {}, talents: [{ id: 'beni', spec: 'ulric' }] }, 'e1', sourceDeLaGraine, at, undefined, undefined, cat).spells).toEqual(expect.arrayContaining(attendues));
  });
  it('opposé : sans Béni, aucune Bénédiction octroyée', () => {
    expect(creatureToCombatant({ ...base, talents: [], spells: [] }, 'e1', sourceDeLaGraine, at, undefined, cat).spells).toBeUndefined();
    expect(statblockToCombatant({ type: 'statblock', label: 'X', char: {} }, 'e1', sourceDeLaGraine, at, undefined, undefined, cat).spells).toBeUndefined();
  });
});

describe('PNJ de campagne — compétences/talents/sorts de la donnée (Eusapia Balacañon, MSR Compagnon p.48)', () => {
  const at = { x: 0, y: 0 };
  const eusapia = entreeDe('creatures', 'eusapia-balacanon', cat)!;

  it('est dans creatures.json (livres de campagne admis au bestiaire)', () => {
    expect(eusapia).toBeTruthy();
    expect(eusapia.source.book).toBe('mort-sur-le-reik-compagnon');
  });

  it('compétences au format livre → avances dérivées (Test FINAL = Caractéristique + avances, LDB 09)', () => {
    const c = creatureToCombatant(eusapia, 'e1', sourceDeLaGraine, at, undefined, cat);
    const langue = c.skills.find((s) => s.id === 'langue' && s.spec === 'magick')!;
    expect(langue.advances).toBe(63 - 48); // « Langue (Magick) 63 », Int 48
    expect(c.characteristics.intelligence + langue.advances).toBe(63);
    const foc = c.skills.find((s) => s.id === 'focalisation' && s.spec === 'bete')!; // id domaine, AFFICHE « Ghur »
    expect(c.characteristics['force-mentale'] + foc.advances).toBe(68); // « Focalisation (Ghur) 68 », FM 53
  });

  it('talents portés (Magie des Arcanes (Bête), Magie mineure…) et 12 sorts de la donnée', () => {
    const c = creatureToCombatant(eusapia, 'e1', sourceDeLaGraine, at, undefined, cat);
    // spec = id domaine `bete` ; Magie des Arcanes AFFICHE le Lore (« Bête ») — la donnée « Ghur » (un Vent,
    // pas un Lore d'Arcane) était une faute d'auteur, résolue en `bete` par le résolveur Vent→id.
    expect(c.talents.map((t) => refLabel('talents', { id: t.talentId, spec: t.spec }, undefined, cat))).toContain('Magie des Arcanes (Bête)');
    expect(c.talents.map((t) => refLabel('talents', { id: t.talentId, spec: t.spec }, undefined, cat))).toContain('Magie mineure');
    expect(c.spells).toHaveLength(12);
    expect(c.spells).toContain('flechette'); // runtime = id de sort
  });

  it('incante par la voie NORMALE (Langue (Magick) 63, sans le Trait Lanceur de Sorts)', () => {
    const c = creatureToCombatant(eusapia, 'e1', sourceDeLaGraine, at, undefined, cat);
    expect(knowsCastingSkill(c, { id: 'langue', spec: 'magick' })).toBe(true);
    expect(castingValue(c, incantationArcane(), cat)).toBe(63);
  });

  it('arme du trait : « Arme (Bâton de combat) +7 » → arme tenue', () => {
    const c = creatureToCombatant(eusapia, 'e1', sourceDeLaGraine, at, undefined, cat);
    expect(c.weapons[0]).toMatchObject({ label: 'Bâton de combat', damage: { plusBF: false, flat: 7 } });
  });

  it('statbloc personnalisé : skills/talents portés par CustomStatblock (mêmes règles)', () => {
    const c = statblockToCombatant(
      { type: 'statblock', label: 'Sorcier custom', char: { intelligence: 48, 'force-mentale': 53 }, skills: [{ id: 'langue', spec: 'magick', value: 63 }, { id: 'esquive', value: 48 }], talents: [{ id: 'menacant' }] },
      'e1', sourceDeLaGraine, at, undefined, undefined, cat,
    );
    expect(c.skills.find((s) => s.id === 'langue')!.advances).toBe(15);
    expect(c.talents[0]).toEqual({ talentId: 'menacant', times: 1 });
  });

  /** Le livre des Compétences, Talents et Augmentations d'auteur (MyEdO/game#5815) : deux Compétences, un Talent à rangs,
   *  un Talent de Taille, un Talent au Maxi chiffré, et une créature de test qui imprime ses Blessures. */
  const SOURCE_5815 = { book: 'livre-de-base', page: 1 } as const;
  const A_RANGS = 'talent-a-rangs-du-livre-de-test';
  const AUTRE = 'talent-ajoute-du-livre-de-test';
  const DE_TAILLE = 'talent-de-taille-du-livre-de-test';
  const PLAFONNE = 'talent-plafonne-a-un-du-livre-de-test';
  const CREATURE = 'creature-a-blessures-imprimees-du-livre-de-test';
  const D_AGILITE = 'competence-d-agilite-du-livre-de-test';
  const D_INITIATIVE = 'competence-d-initiative-du-livre-de-test';
  const cat5815 = catalogueDeTest({
    ...documents,
    'talents.json': [
      ...(documents['talents.json'] ?? []),
      { id: A_RANGS, type: 'talents', label: 'Talent à rangs', source: SOURCE_5815, max: 4, test: null },
      { id: AUTRE, type: 'talents', label: 'Talent ajouté', source: SOURCE_5815, max: 1, test: null },
      { id: DE_TAILLE, type: 'talents', label: 'Talent de Taille', source: SOURCE_5815, max: 1, test: null, size: 'petite' },
      { id: PLAFONNE, type: 'talents', label: 'Talent plafonné', source: SOURCE_5815, max: 1, test: null },
    ],
    'skills.json': [
      ...(documents['skills.json'] ?? []),
      { id: D_AGILITE, type: 'skills', label: 'Compétence d’Agilité', characteristic: 'agilite', acces: 'base', specs: [], source: SOURCE_5815 },
      { id: D_INITIATIVE, type: 'skills', label: 'Compétence d’Initiative', characteristic: 'initiative', acces: 'base', specs: [], source: SOURCE_5815 },
    ],
    'creatures.json': [
      ...(documents['creatures.json'] ?? []),
      {
        id: CREATURE, type: 'creatures', label: 'Créature de test', title: null, folder: null,
        char: { M: 4, ...tableTotale(CHAR_KEYS, () => 30), B: 99 }, appearance: { species: 'humain' },
        traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], source: SOURCE_5815,
      },
    ],
  });
  const creature5815 = entreeDe('creatures', CREATURE, cat5815)!;
  const garde5815: CustomStatblock = { type: 'statblock', label: 'Garde', char: { force: 30, endurance: 30, 'force-mentale': 30 } };

  it('une Compétence d’auteur (`combat.skills`) remplace celle du profil de même id et Spécialisation, les autres s’ajoutent (MyEdO/game#5815)', () => {
    const sb: CustomStatblock = { type: 'statblock', label: 'Garde', char: { agilite: 30, initiative: 30 }, skills: [{ id: D_AGILITE, value: 40 }] };
    const c = statblockToCombatant(sb, 'e1', sourceDeLaGraine, at, undefined, { skills: [{ id: D_AGILITE, value: 55 }, { id: D_INITIATIVE, value: 35 }] }, cat5815);
    expect(c.skills.filter((s) => s.id === D_AGILITE).map((s) => s.advances)).toEqual([25]);
    expect(c.skills.find((s) => s.id === D_INITIATIVE)!.advances).toBe(5);
  });

  it('un Talent d’auteur (`combat.talents`) remplace celui du profil de même id et Spécialisation (`memeSpecialisation`), à son rang ; les autres s’ajoutent (MyEdO/game#5815)', () => {
    const c = statblockToCombatant({ ...garde5815, talents: [{ id: A_RANGS }] }, 'e1', sourceDeLaGraine, at, undefined, { talents: [{ id: A_RANGS, spec: '', times: 2 }, { id: AUTRE }] }, cat5815);
    expect(c.talents.filter((t) => t.talentId === A_RANGS).map((t) => t.times)).toEqual([2]);
    expect(c.talents.some((t) => t.talentId === AUTRE)).toBe(true);
  });

  it('un Talent d’auteur à Spécialisation remplace celui que le profil imprime sans elle, sans doublon (LDB 10 l.17, MyEdO/game#5817)', () => {
    const c = statblockToCombatant({ ...garde5815, talents: [{ id: A_RANGS }] }, 'e1', sourceDeLaGraine, at, undefined, { talents: [{ id: A_RANGS, spec: 'Spécialisation de test' }] }, cat5815);
    expect(c.talents.filter((t) => t.talentId === A_RANGS).map((t) => t.spec)).toEqual(['Spécialisation de test']);
  });

  it('les Augmentations d’auteur (`combat.charAdvances`) s’ajoutent au profil et déplacent les Blessures imprimées de leur seul effet (LDB 05 l.463, LDB 77 l.91-95, MyEdO/game#5815)', () => {
    const c = statblockToCombatant({ ...garde5815, char: { ...garde5815.char, B: 99 } }, 'e1', sourceDeLaGraine, at, undefined, { charAdvances: { force: 5, endurance: 10 } }, cat5815);
    expect([c.characteristics.force, c.characteristics.endurance]).toEqual([35, 40]);
    expect(c.wounds.max).toBe(101);
    const blessures = (charAdvances?: Partial<Record<CharKey, number>>) => creatureToCombatant(creature5815, 'p1', sourceDeLaGraine, undefined, charAdvances && { charAdvances }, cat5815).wounds.max;
    expect([blessures(), blessures({ agilite: 1 }), blessures({}), blessures({ endurance: 10 })]).toEqual([99, 99, 99, 101]);
  });

  it('un Talent de Taille d’auteur (`combat.talents`) donne sa Taille comme imprimé au profil (LDB 10 l.943, MyEdO/game#5815)', () => {
    const imprime = creatureToCombatant({ ...creature5815, talents: [{ id: DE_TAILLE }] }, 'p1', sourceDeLaGraine, undefined, undefined, cat5815);
    expect(imprime.size).toBe('petite');
    expect(creatureToCombatant(creature5815, 'p1', sourceDeLaGraine, undefined, { talents: [{ id: DE_TAILLE }] }, cat5815).size).toBe('petite');
    expect(statblockToCombatant(garde5815, 's1', sourceDeLaGraine, undefined, undefined, { talents: [{ id: DE_TAILLE }] }, cat5815).size).toBe('petite');
  });

  it('le schéma refuse un rang de Talent d’auteur non entier ou sous 1, et au-delà d’un Maxi chiffré (LDB 10 l.18, MyEdO/game#5815)', () => {
    const ent = (combat: object) => ({ id: 'e', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: CREATURE }, combat });
    const admis = (combat: object) => parserSousCatalogue(sceneEntitySchema, ent(combat), cat5815).success;
    expect([0, -1, 1.5].map((times) => admis({ talents: [{ id: A_RANGS, times }] }))).toEqual([false, false, false]);
    expect([admis({ talents: [{ id: PLAFONNE, times: 2 }] }), admis({ talents: [{ id: PLAFONNE }] }), admis({ talents: [{ id: A_RANGS, times: 4 }] })]).toEqual([false, true, true]);
  });

  it('la graine du tirage (`combat.graineDuTirage`) refait les Caractéristiques aléatoires du même id ; absente, l’id seul les tire (LDB 77 l.109, MyEdO/game#5815)', () => {
    const sb: CustomStatblock = { type: 'statblock', label: 'Garde', char: tableTotale(CHAR_KEYS, () => 40) };
    const tirage = (graineDuTirage?: number) => CHAR_KEYS.map((k) => statblockToCombatant(sb, 'e1', sourceDeLaGraine, at, undefined, { randomChars: true, ...(graineDuTirage === undefined ? {} : { graineDuTirage }) }).characteristics[k]);
    expect(tirage(1)).toEqual(tirage(1));
    expect(tirage(1)).not.toEqual(tirage(2));
    expect(tirage()).not.toEqual(tirage(1));
    expect(tirage()).toEqual(CHAR_KEYS.map((k) => statblockToCombatant(sb, 'e1', sourceDeLaGraine, at, undefined, { randomChars: true }).characteristics[k]));
  });

  it('skillsFromBook : ref structurée (id + value) → SkillInstance ; id inconnu du catalogue → ignoré', () => {
    const chars = { 'capacite-de-combat': 45 } as any;
    const [cc] = skillsFromBook([{ id: 'corps-a-corps', spec: 'bagarre', value: 50 }], chars, 'spec:t', sourceDeLaGraine, cat);
    expect(cc).toMatchObject({ id: 'corps-a-corps', characteristic: 'capacite-de-combat', advances: 5 });
    expect(skillsFromBook([{ id: 'competence-inexistante', value: 50 }], chars, 'spec:t', sourceDeLaGraine, cat)).toEqual([]); // rien d'inventé
  });

  // #614 — un PNJ/bête custom (`LivingRef.custom`) porte la MÊME overlay de spawn qu'une créature du bestiaire.
  it('statblockToCombatant : extras.learnedTraits rejoint les traits du statbloc', () => {
    const sb = { label: 'Bête custom', char: { M: 4 } } as any;
    const c = statblockToCombatant(sb, 'p1', sourceDeLaGraine, at, undefined, { learnedTraits: ['dresse-monture'] }, cat);
    expect(c.traits?.some((t) => t.id === 'dresse-monture')).toBe(true);
  });
});

/** L'apparence ÉDITÉE d'un ennemi (sexe, carrière…) doit survivre au spawn comme override
 *  BRUT (`appearanceOverride`, #187), jamais résolue au spawn. */
describe('spawnEnemy — transport de l’apparence/carrière éditée vers le Combatant (parité explo↔combat)', () => {
  const at = { x: 0, y: 0 };

  it('sexe édité → porté BRUT par Combatant.appearanceOverride', () => {
    const c = spawnEnemy({ ref: 'mutant' }, 'e1', at, sourceDeLaGraine, { appearance: { sex: 'F' } }, cat);
    expect(c.appearanceOverride).toMatchObject({ sex: 'F' });
    expect(c.appearance).toBeUndefined(); // rien de résolu au spawn
  });

  it('tenue éditée → portée par Combatant.career', () => {
    const c = spawnEnemy({ ref: 'mutant' }, 'e1', at, sourceDeLaGraine, { appearance: { tenue: 'soldat' } }, cat);
    expect(c.career).toBe('soldat');
  });

  it('sans aucun override → appearanceOverride reste indéfini (rendu dérivé du nom inchangé)', () => {
    const c = spawnEnemy({ ref: 'mutant' }, 'e1', at, sourceDeLaGraine, undefined, cat);
    expect(c.appearanceOverride).toBeUndefined();
  });

  it('override PARTIEL (sexe seul) → seul le sexe édité est porté (#1882 T1)', () => {
    expect(spawnEnemy({ ref: 'mutant' }, 'e1', at, sourceDeLaGraine, { appearance: { sex: 'F' } }, cat).appearanceOverride).toEqual({ sex: 'F' });
  });
});

describe('spawnEnemy — engin du sous-type armes-de-siege (#210)', () => {
  const at = { x: 0, y: 0 };

  it('belier-ade2 : engin inerte, sans espèce dérivée de sa référence', () => {
    const c = spawnEnemy({ engin: 'belier-ade2' }, 'ram1', at, sourceDeLaGraine, undefined, cat);
    expect(c.species).toBeUndefined();
    expect(c.bodyShape).toBe('engin');
    expect(c.inert).toBe(true);
  });

  it('belier-ade2 : empreinte 2 recopiée sur le Combatant (`footprintN`, ADE II 8 l.239/258)', () => {
    const c = spawnEnemy({ engin: 'belier-ade2' }, 'ram2', at, sourceDeLaGraine, undefined, cat);
    expect(c.footprint).toBe(2);
  });

  it('baliste (sans `siegeFootprint` en donnée) : empreinte ABSENTE — `footprintN` retombe à 1 (non-régression)', () => {
    const c = spawnEnemy({ engin: 'baliste' }, 'bal1', at, sourceDeLaGraine, undefined, cat);
    expect(c.species).toBeUndefined();
    expect(c.footprint).toBeUndefined();
  });
});

describe('entiteFootTiles : un corps de scène tient les cases de son combattant (#2987, #4471)', () => {
  const pos = { x: 3, y: 4 };
  it.each([
    ['diligence', { vehicule: { id: 'diligence' } }, 2],
    ['caraque', { vehicule: { id: 'caraque' } }, 4],
    ['chaise', { vehicule: { id: 'chaise' } }, 1],
    ['belier-ade2', { engin: { id: 'belier-ade2' } }, 2],
    ['humain', { creature: { id: 'humain' } }, 1],
  ] as const)('%s : le carré de son côté, ancré à sa case, celui de sa fiche', (id, corps, cote) => {
    const ent: SceneEntity = { id, kind: 'personnage', pos, ...corps };
    expect(entiteFootTiles(ent, 2, cat)).toEqual(footprintTiles(pos, cote));
    expect(entiteFootTiles(ent, 2, cat)).toEqual(footprintTiles(pos, footprintN(ficheDEntite(ent, () => undefined, sourceDeLaGraine, undefined, cat), cat)));
  });
});

describe('PNJ de carrière : la fiche d’une entité portée à son parcours (EDO 11 l.17-21 ; #773)', () => {
  const sansPreset = () => undefined;
  const langstrasse: SceneEntity = { id: 'langstrasse', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, carrieres: { medecin: 3 } };

  it('l’humain de base porté Doktor (Médecin 3) : Statut Argent 5 et les possessions de l’exemple (EDO 11 l.27, l.33-35)', () => {
    const c = ficheDEntite(langstrasse, sansPreset, sourceDeLaGraine, undefined, cat);
    expect(actorStatus(c, cat)).toEqual({ tier: 'argent', standing: 5 });
    expect(c.items?.map((i) => i.trappingId)).toEqual(['bandages', 'potion-de-guerison', 'livre-medecine', 'licence-guilde-des-medecins', 'outils-professionnels-medecin', 'atelier', 'bourse']);
    expect(c.wounds.max).toBe(13);
    expect(c.porteurDeFiche).toEqual({ ref: 'humain', parcours: { carrieres: { medecin: 3 } } });
  });

  it('l’arme de dotation choisie est tenue et fait céder le Trait Arme ; l’armure de dotation est portée', () => {
    const soldat: SceneEntity = { id: 'soldat', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, carrieres: { soldat: 2 }, dotationsDeCarriere: { [adresseDeCreation.dotation([3])]: 'hallebarde' } };
    const c = ficheDEntite(soldat, sansPreset, sourceDeLaGraine, undefined, cat);
    expect(c.weapons.map((w) => w.label)).toContain('Hallebarde');
    expect(c.traits?.some((t) => t.id === 'arme')).toBe(false);
    expect(armourPhysiqueAt(c, 'corps', cat)).toBeGreaterThan(0);
  });

  it('un objet d’inventaire porté par l’auteur ôte la dotation qu’il chevauche', () => {
    const c = ficheDEntite({ id: 'garde', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, carrieres: { soldat: 1 }, inventaire: { plastron: true } }, sansPreset, sourceDeLaGraine, undefined, cat);
    expect(c.items?.filter((i) => i.trappingId === 'plastron-de-cuir' || i.trappingId === 'plastron').map((i) => [i.uid, i.equipped])).toEqual([['garde-dotation-1', false], ['garde-objet-plastron', true]]);
  });

  it('aucun parcours ne donne à un familier ce que son espèce s’interdit, Niveau tiré, offert ou choisi (VDM 13 l.440, l.532 ; VDM 02 l.788)', () => {
    const carrieres = { sorcier: 4, pretre: 4, 'familier-de-sorts': 4 };
    const choisis = { talentsDeCarriere: { sorcier: [{ id: 'magie-mineure' }], pretre: [{ id: 'ame-pure' }] }, competencesDeCarriere: { 'familier-de-sorts': [{ id: 'focalisation', spec: 'feu' }] } };
    const interdits = (fiche: string, espece: string, plus: Partial<SceneEntity> = {}) => new Set(Array.from({ length: 20 }, (_, i) => {
      const c = ficheDEntite({ id: `${fiche}-${i}`, kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: fiche }, carrieres, ...plus }, sansPreset, sourceDeLaGraine, undefined, cat);
      expect([c.career, c.skills.length > 5, c.talents.length > 5]).toEqual(['familier-de-sorts', true, true]);
      return [
        ...c.skills.filter((s) => interditALEspece({ species: espece }, 'skill', s, cat)).map((s) => s.id),
        ...c.talents.filter((x) => interditALEspece({ species: espece }, 'talent', { id: x.talentId, spec: x.spec }, cat)).map((x) => x.talentId),
      ];
    }).flat());
    for (const [fiche, espece] of [['familier-de-combat', 'familiers-de-combat'], ['familier-de-pouvoir', 'familiers-de-pouvoir'], ['familier-de-sorts', 'familiers-de-sorts']]) {
      expect([...interdits('humain', espece)].length, `témoin : un humain en tire, ${espece}`).toBeGreaterThan(0);
      expect([fiche, ...interdits(fiche, espece)]).toEqual([fiche]);
      expect([fiche, ...interdits(fiche, espece, choisis as Partial<SceneEntity>)]).toEqual([fiche]);
    }
  });

  it('le schéma refuse un parcours sans profil du Bestiaire, avec une tenue d’auteur, ou à un Niveau absent', () => {
    expect(parserSousCatalogue(sceneEntitySchema, langstrasse, cat).success).toBe(true);
    const faute = (ent: object) => parserSousCatalogue(sceneEntitySchema, { ...langstrasse, ...ent }, cat).error?.issues.map((i) => i.message);
    expect(faute({ creature: undefined, statblock: { type: 'statblock', label: 'X', char: {} } })).toEqual([expect.stringMatching(/Bestiaire/)]);
    expect(faute({ appearance: { tenue: 'medecin' } })).toEqual([expect.stringMatching(/tenue/)]);
    expect(faute({ carrieres: { medecin: 5 } })).toEqual([expect.stringMatching(/Niveau 5/)]);
    expect(faute({ carrieres: undefined, talentsDeCarriere: { medecin: [{ id: 'chirurgie' }] } })).toEqual([expect.stringMatching(/sans carrière/)]);
  });
});

describe('L’argent des PNJ : les dés du Statut, sans Test, dans la Bourse (EDO 11 l.42-46 ; #3712)', () => {
  const sansPreset = () => undefined;
  const doktor = (id: string): SceneEntity => ({ id, kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, carrieres: { medecin: 3 } });

  it('le PNJ de carrière porte une Bourse de 5d10 pistoles d’argent (Argent 5, EDO 11 l.46), la même pour un même id', () => {
    const argent = (id: string) => toBrass(bourseOf(ficheDEntite(doktor(id), sansPreset, sourceDeLaGraine, undefined, cat)));
    const pistoles = argent('langstrasse') / 12;
    expect(Number.isInteger(pistoles), 'des pistoles entières').toBe(true);
    expect(pistoles).toBeGreaterThanOrEqual(5);
    expect(pistoles).toBeLessThanOrEqual(50);
    expect(argent('langstrasse')).toBe(argent('langstrasse'));
    expect(new Set(['a', 'b', 'c', 'd', 'e'].map(argent)).size, 'cinq ids, au moins deux bourses différentes').toBeGreaterThan(1);
  });

  it('un PNJ sans carrière n’a pas de Statut : il n’en tire aucune', () => {
    expect(ficheDEntite({ id: 'badaud', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' } }, sansPreset, sourceDeLaGraine, undefined, cat).items ?? []).toEqual([]);
  });

  it('le PNJ créé façon PJ, qui a un Statut, tire aussi la sienne (EDO 11 l.44) ; MyEdO/game#5816', () => {
    const c = ficheDEntite({ id: 'herboriste', kind: 'personnage', pos: { x: 0, y: 0 }, heros: FICHE_DE_HEROS_DE_TEST }, sansPreset, sourceDeLaGraine, undefined, cat);
    expect(toBrass(bourseOf(c))).toBeGreaterThan(0);
    expect((c.items ?? []).filter((i) => i.trappingId === 'bourse'), 'une seule Bourse').toHaveLength(1);
  });

  it('la somme que l’auteur écrit à sa Bourse (`inventaire`) prime : le noyau n’en tire aucune ; MyEdO/game#5816', () => {
    const somme = { gold: 1, silver: 2, brass: 3 };
    const c = ficheDEntite({ ...doktor('langstrasse'), inventaire: { bourse: { money: somme } } }, sansPreset, sourceDeLaGraine, undefined, cat);
    expect(bourseOf(c)).toEqual(somme);
    expect((c.items ?? []).filter((i) => i.trappingId === 'bourse'), 'une seule Bourse').toHaveLength(1);
  });
});

describe('L’argent que la fiche d’une créature imprime (MyEdO/game#7875)', () => {
  const HALAGRUNDSOR = { ref: 'l-abominable-halagrundsor' };
  const bourses = (c: Combatant) => c.items!.filter((i) => i.trappingId === 'bourse').length;
  it('ses pièces, tirées à la graine, naissent dans sa seule Bourse', () => {
    const c = spawnEnemy(HALAGRUNDSOR, 'nain', undefined, sourceDeLaGraine, undefined, cat);
    const pistoles = toBrass(bourseOf(c)) / 12;
    expect([Number.isInteger(pistoles) && pistoles >= 6 && pistoles <= 60, bourses(c)], String(pistoles)).toEqual([true, 1]);
  });
  it('un engagé dont l’argent se tire ailleurs naît sans elles', () => {
    expect(toBrass(bourseOf(spawnEnemy(HALAGRUNDSOR, 'nain', undefined, sourceDeLaGraine, { sansBourse: true }, cat)))).toBe(0);
  });
});

describe('spawnEnemy — le nombre d’un objet d’auteur et ses objets hors catalogue (MyEdO/game#5816)', () => {
  const sansPreset = () => undefined;
  const unites = (c: Combatant, id: string) => (c.items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0);
  const pnj = (extra: Partial<SceneEntity>): SceneEntity => ({ id: 'pnj-du-banc', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, ...extra });

  it('un objet d’auteur à 3 exemplaires en donne trois ; une munition à 7, sept unités ; deux armures portées de même couche, une seule portée', () => {
    const c = ficheDEntite(pnj({ inventaire: { dague: { porte: true, nombre: 3 }, fleche: { nombre: 7 }, 'cotte-de-mailles': { porte: true, nombre: 2 } } }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect([unites(c, 'dague'), unites(c, 'fleche'), unites(c, 'cotte-de-mailles')]).toEqual([3, 7, 2]);
    expect((c.items ?? []).filter((i) => i.trappingId === 'cotte-de-mailles' && i.equipped)).toHaveLength(1);
  });

  it('un objet d’auteur que sa fiche de héros tient déjà le redéfinit, à son nombre', () => {
    const c = ficheDEntite(pnj({ creature: undefined, heros: FICHE_DE_HEROS_DE_TEST, inventaire: { dague: { nombre: 2 } } }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect(unites(c, 'dague')).toBe(2);
  });

  it('chaque objet hors catalogue devient un objet sans stats, autant de fois que son nombre', () => {
    const c = ficheDEntite(pnj({ objetsLibres: [{ text: 'Lettre de la fixture', count: { fixed: 2 } }, { text: 'Clé de la fixture' }] }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect((c.items ?? []).filter((i) => !i.trappingId).map((i) => i.label)).toEqual(['Lettre de la fixture', 'Lettre de la fixture', 'Clé de la fixture']);
  });

  it('le schéma refuse un objet hors catalogue au nombre tiré aux dés, à son champ', () => {
    const issues = (count: object) => parserSousCatalogue(sceneEntitySchema, pnj({ objetsLibres: [{ text: 'Lettre de la fixture', count } as never] }), cat).error?.issues.map((i) => i.path.join('.')) ?? [];
    expect(issues({ fixed: 2 })).toEqual([]);
    expect(issues({ roll: { n: 1, sides: 10 } })).toEqual(['objetsLibres.0.count']);
  });
});

describe('PNJ anonyme : nom, âge, taille, yeux et cheveux tirés à la graine de son id (LDB 05 l.701-768 ; #3712)', () => {
  const sansPreset = () => undefined;
  const humain = (id: string, ent: Partial<SceneEntity> = {}): SceneEntity => ({ id, kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, ...ent });
  const pool = (race: string) => entreeDe('races', race, cat)!;

  it('le personnage sans nom d’auteur porte un nom de sa race, le même pour un même id, un autre pour un autre id', () => {
    const nom = nomDEntite(humain('garde-1'), sansPreset, sourceDeLaGraine, cat)!;
    expect(pool('humain').maleFirstNames).toContain(nom.split(' ')[0]);
    expect(nomDEntite(humain('garde-1'), sansPreset, sourceDeLaGraine, cat)).toBe(nom);
    expect(nomDEntite(humain('garde-2'), sansPreset, sourceDeLaGraine, cat)).not.toBe(nom);
    expect(ficheDEntite(humain('garde-1'), sansPreset, sourceDeLaGraine, undefined, cat).label, 'la fiche porte le nom de l’entité').toBe(nom);
  });

  it('le nom suit le sexe et l’espèce que l’auteur pose', () => {
    expect(pool('humain').femaleFirstNames).toContain(nomDEntite(humain('villageoise', { appearance: { sex: 'F' } }), sansPreset, sourceDeLaGraine, cat)!.split(' ')[0]);
    const nain = nomDEntite(humain('client', { creature: { id: 'nain' }, appearance: { species: 'nains' } }), sansPreset, sourceDeLaGraine, cat)!;
    expect(pool('nain').maleFirstNames).toContain(nain.split(' ')[0]);
    expect(pool('nain').lastNameSuffixes!.M.some((x) => nain.endsWith(x)), 'patronyme nain, LDB 05 l.627-633').toBe(true);
  });

  it('la fiche de l’Ogre anonyme porte le nom traditionnel tiré par id et respecte le nom d’auteur', () => {
    const ogre = humain('ogre-anonyme', { creature: { id: 'ogre' } });
    expect(nomDEntite(ogre, sansPreset, sourceDeLaGraine, cat)).toBe('Gegtag');
    expect(ficheDEntite(ogre, sansPreset, sourceDeLaGraine, undefined, cat).label).toBe('Gegtag');
    expect(ficheDEntite({ ...ogre, label: 'Gustav Bauer' }, sansPreset, sourceDeLaGraine, undefined, cat).label).toBe('Gustav Bauer');
  });

  it('le sexe que pose l’auteur fait le nom, le corps et le libellé de Carrière (#3724)', () => {
    const villageoise = ficheDEntite(humain('villageoise', { appearance: { sex: 'F' } }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect(pool('humain').femaleFirstNames).toContain(villageoise.label.split(' ')[0]);
    expect(porteeDuCombattant(villageoise, cat)?.sex).toBe('F');
    expect(careerLabelFor({ ...villageoise, career: 'artisan' }, cat)).toBe(entreeDe('careers', 'artisan', cat)!.labelF);
    expect(porteeDuCombattant(ficheDEntite(humain('garde-1'), sansPreset, sourceDeLaGraine, undefined, cat), cat)?.sex, 'sans sexe posé : M, #3253').toBe('M');
  });

  it('son âge, sa taille, ses yeux et ses cheveux sont tirés sur les tables de sa race, les mêmes pour un même id', () => {
    const { details } = ficheDEntite(humain('garde-1'), sansPreset, sourceDeLaGraine, undefined, cat);
    expect(details?.age).toBeGreaterThanOrEqual(16); // 15 + 1d10, LDB 05 l.711
    expect(details?.age).toBeLessThanOrEqual(25);
    expect(details?.height).toBeGreaterThanOrEqual(150); // 145 + 5d10 cm, LDB 05 l.724
    expect(details?.height).toBeLessThanOrEqual(195);
    expect(details?.eyes).toMatchObject([{ colonne: 'humain' }]);
    expect(details?.hair).toMatchObject({ colonne: 'humain' });
    expect(ficheDEntite(humain('garde-1'), sansPreset, sourceDeLaGraine, undefined, cat).details).toEqual(details);
    expect(ficheDEntite(humain('garde-1', { appearance: { species: 'halflings' } }), sansPreset, sourceDeLaGraine, undefined, cat).details).toMatchObject({
      eyes: [{ id: 'gris-pale', colonne: 'halfling' }],
      hair: { id: 'noir', colonne: 'halfling' },
    });
  });

  it('le dé en plus de la taille : sa règle active, l’humain lance ses dés un à un, un seul de plus sur un 10, jamais relancé ; l’homme-bête, ou la règle éteinte, un seul jet (LDB 05 l.724)', () => {
    const regle = { regles: { 'creation-taille-au-de-en-plus': true } };
    const allume = catalogueDeTest({ ...documents, ...regle });
    /** La taille du PNJ aux totaux `faces` de ses jets de détails, et les dés de chacun. */
    const taille = (faces: readonly number[], c = allume, species = 'humains-reiklander') => {
      const { des, jets } = sourceAuxFaces(new Map(faces.map((face, rang) => [cleDeDe(rang, 'details:garde-1'), face])));
      const { details } = ficheDEntite(humain('garde-1', { appearance: { species } }), sansPreset, des, undefined, c);
      return [details?.height, jets().filter((j) => j.libelle === 'Taille').map(({ spec }) => `${spec.n}d${spec.sides}`)];
    };
    const unAUn = (n: number) => Array.from({ length: n }, () => '1d10');
    expect(taille([4, 1, 2, 3, 4, 5, 9])).toEqual([160, unAUn(5)]);
    expect(taille([4, 1, 10, 3, 4, 5, 7])).toEqual([175, unAUn(6)]);
    expect(taille([4, 10, 10, 3, 4, 5, 10, 9])).toEqual([187, unAUn(6)]);
    expect(taille([4, 30], cat), 'éteinte par défaut').toEqual([175, ['5d10']]);
    expect(taille([4, 30], allume, 'gors')).toEqual([175, ['5d10']]);
    expect(taille([4, 30], catalogueDeTest({ ...documents, ...regle, coeur: '5e' })), 'règle du seul cœur 4e').toEqual([175, ['5d10']]);
  });

  it('sans documents de race au catalogue, le catalogue ne porte pas les détails et la fiche de l’anonyme se pose sans eux', () => {
    const { 'races.json': _noms, ...sansNoms } = documents;
    const sans = catalogueDeTest(sansNoms);
    expect([porteLesDetails(cat), porteLesDetails(sans)]).toEqual([true, false]);
    expect(ficheDEntite(humain('garde-1'), sansPreset, sourceDeLaGraine, undefined, sans).details).toBeUndefined();
  });

  it('le nom d’auteur ne prime que sur le nom tiré : ses détails restent tirés à la graine de son id (MyEdO/game#5746)', () => {
    const nomme = ficheDEntite(humain('garde', { label: 'Garde du Bourg' }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect(nomme.label).toBe('Garde du Bourg');
    expect(nomme.details?.age).toBeGreaterThan(0);
    expect(nomme.details).toEqual(ficheDEntite(humain('garde'), sansPreset, sourceDeLaGraine, undefined, cat).details);
  });

  it('un preset ou un individu nommé du bestiaire, nommé par l’auteur, ne reçoit aucun détail tiré (MyEdO/game#5746)', () => {
    const preset: PresetPnj = { id: 'preset-de-la-fixture', base: { id: 'humain' } };
    const presetDe = (id: string) => (id === preset.id ? preset : undefined);
    expect(ficheDEntite(humain('aubergiste', { creature: undefined, presetId: preset.id, label: 'Aubergiste de la fixture' }), presetDe, sourceDeLaGraine, undefined, cat).details).toBeUndefined();
    expect(ficheDEntite(humain('eusapia', { creature: { id: 'eusapia-balacanon' }, label: 'Eusapia de la fixture' }), sansPreset, sourceDeLaGraine, undefined, cat).details).toBeUndefined();
  });

  it('ce que l’auteur pose prime sur le nom tiré : son nom, un statbloc, un individu nommé du bestiaire', () => {
    expect(nomDEntite(humain('garde', { label: 'Garde du Bourg' }), sansPreset, sourceDeLaGraine, cat)).toBe('Garde du Bourg');
    expect(nomDEntite(humain('eusapia', { creature: { id: 'eusapia-balacanon' } }), sansPreset, sourceDeLaGraine, cat)).toBe(entreeDe('creatures', 'eusapia-balacanon', cat)!.label);
    expect(nomDEntite(humain('timonier', { creature: undefined, statblock: { type: 'statblock', label: 'Timonier', char: {} } }), sansPreset, sourceDeLaGraine, cat)).toBe('Timonier');
    expect(nomDEntite(humain('loup', { creature: { id: 'loup' } }), sansPreset, sourceDeLaGraine, cat), 'une créature sans race garde le nom de sa fiche').toBe(entreeDe('creatures', 'loup', cat)!.label);
  });

  it('une troupe (#3704) donne des noms et des visages différents sans rien régler', () => {
    const scene = emptyScene('troupe', 8, 8, cat);
    const garde = humain('garde', { pos: { x: 3, y: 3 } });
    const terrains = catalogueDeTest({ 'terrains.json': documents['terrains.json'] });
    const { scene: posee, ids } = poserUneTroupe({ ...scene, entities: [garde] }, garde, 5, { autres: HORS_PROJET, catalogue: terrains, presetDe: sansPreset });
    const copies = posee.entities.filter((e) => ids.includes(e.id));
    expect(new Set([garde, ...copies].map((e) => nomDEntite(e, sansPreset, sourceDeLaGraine, cat))).size).toBe(6);
    expect(new Set([garde, ...copies].map((e) => JSON.stringify(ficheDEntite(e, sansPreset, sourceDeLaGraine, undefined, cat).details))).size).toBeGreaterThan(1);
    expect(copies.every((e) => e.combat?.randomChars === true), 'chaque copie anonyme est variée (LDB 77 l.109)').toBe(true);
  });

  it('la troupe d’un individu nommé ne coche pas la variation de ses copies (LDB 77 l.85, MyEdO/game#5883)', () => {
    const scene = emptyScene('troupe', 8, 8, cat);
    const eusapia = humain('eusapia', { creature: { id: 'eusapia-balacanon' }, pos: { x: 3, y: 3 } });
    const { scene: posee, ids } = poserUneTroupe({ ...scene, entities: [eusapia] }, eusapia, 2, { autres: HORS_PROJET, catalogue: cat, presetDe: sansPreset });
    expect(posee.entities.filter((e) => ids.includes(e.id)).map((e) => e.combat?.randomChars)).toEqual([undefined, undefined]);
  });
});

describe('les sorts d’un PNJ au spawn : choisis par l’auteur, complétés aux quotas du livre (#3715)', () => {
  const sansPreset = () => undefined;
  const at = { x: 0, y: 0 };
  const famille = (id: string) => entreeDe('spells', id, cat)!.family;

  it('un PNJ du Bestiaire à Invocation sans liste imprimée : un Miracle de son culte, avec ses Bénédictions (frère Bengt)', () => {
    const c = spawnEnemy({ ref: 'frere-bengt' }, 'bengt', at, sourceDeLaGraine, undefined, cat);
    const miracles = (c.spells ?? []).filter((id) => famille(id) === 'invocation');
    expect(miracles).toHaveLength(1);
    expect(entreeDe('gods', 'ulric', cat)!.miracles).toContain(miracles[0]);
    expect(c.spells).toEqual(expect.arrayContaining(entreeDe('gods', 'ulric', cat)!.blessings));
  });

  it('un PNJ du Bestiaire à Magie des Arcanes et Magie mineure : les sorts choisis, et les Sorts mineurs du quota tirés (Yanni Weber)', () => {
    const c = spawnEnemy({ ref: 'yanni-weber' }, 'yanni', at, sourceDeLaGraine, { spells: ['la-lance-d-ambre'] }, cat);
    expect(c.spells?.[0]).toBe('la-lance-d-ambre');
    expect(c.spells?.slice(1).map(famille)).toEqual(Array(bonus(caracDeProfil(c, 'force-mentale', cat))).fill('mineure'));
  });

  it('un PNJ de carrière : Magie mineure prise au Niveau 1 donne ses Sorts mineurs, Magie des Arcanes aucun (Pyromancien 2)', () => {
    const c = ficheDEntite({ id: 'pyro', kind: 'personnage', pos: at, creature: { id: 'humain' }, carrieres: { pyromancien: 2 }, talentsDeCarriere: { pyromancien: [{ id: 'magie-mineure' }, { id: 'magie-des-arcanes', spec: 'feu' }] } }, sansPreset, sourceDeLaGraine, undefined, cat);
    expect(c.spells?.map(famille)).toEqual(Array(bonus(caracDeProfil(c, 'force-mentale', cat))).fill('mineure'));
  });

  it('un PNJ de carrière : Invocation prise au Niveau 2 donne un Miracle du culte (Prêtre de Myrmidia 2)', () => {
    const c = ficheDEntite({ id: 'pretre', kind: 'personnage', pos: at, creature: { id: 'humain' }, carrieres: { 'pretre-de-myrmidia': 2 }, talentsDeCarriere: { 'pretre-de-myrmidia': [{ id: 'beni', spec: 'myrmidia' }, { id: 'invocation', spec: 'myrmidia' }] } }, sansPreset, sourceDeLaGraine, undefined, cat);
    expect((c.spells ?? []).filter((id) => famille(id) === 'invocation').every((id) => entreeDe('gods', 'myrmidia', cat)!.miracles.some((miracle) => miracle === id))).toBe(true);
    expect((c.spells ?? []).filter((id) => famille(id) === 'invocation')).toHaveLength(1);
  });

  it('une liste imprimée fait foi : ni complétée, ni remplacée par un choix d’auteur (Eusapia)', () => {
    expect(spawnEnemy({ ref: 'eusapia-balacanon' }, 'eusapia', at, sourceDeLaGraine, { spells: ['choc'] }, cat).spells).toEqual(entreeDe('creatures', 'eusapia-balacanon', cat)!.spells);
  });
});

describe('spawnEnemy — le PNJ créé façon PJ (`heros`) et les mutations choisies (#5704)', () => {
  const sansPreset = () => undefined;
  const entite = (ent: object): SceneEntity => {
    const lu = parserSousCatalogue(sceneEntitySchema, ent, cat);
    if (!lu.success) throw lu.error;
    return lu.data as SceneEntity;
  };
  const herboriste = (extra: object = {}) => entite({ id: 'herboriste', kind: 'personnage', pos: { x: 0, y: 0 }, heros: FICHE_DE_HEROS_DE_TEST, ...extra });
  const mutations = (c: Combatant) => (c.mutations ?? []).map((m) => m.id);

  it('sa fiche, par la porte de l’entité : celle de sa fiche de héros, sans en être un, sous le nom tiré d’un anonyme', () => {
    const ent = herboriste();
    const c = ficheDEntite(ent, sansPreset, sourceDeLaGraine, undefined, cat);
    let n = 0;
    const fiche = heroDeFiche({ ...partDeLaFiche(ent.heros!), id: c.id, label: c.label, xp: 0 }, () => `temoin-${n++}`, cat);
    expect(estUnHeros(c)).toBe(false);
    expect(c.kind).toBe('ennemi');
    expect(c.characteristics).toEqual(fiche.characteristics);
    expect(c.skills).toEqual(fiche.skills);
    expect(c.talents).toEqual(fiche.talents);
    expect([c.career, c.careerLevel]).toEqual(['herboriste', 1]);
    expect(listesDeSorts(c, cat).length, 'Magie mineure ouvre une liste à quota').toBeGreaterThan(0);
    expect(c.spells ?? [], 'sa fiche fige ses sorts, même aucun').toEqual([]);
    expect(c.label).toBe(nomDEntite(ent, sansPreset, sourceDeLaGraine, cat));
    expect(c.details?.age).toBeGreaterThan(0);
  });

  it('ses possessions : celles de sa fiche, la quantité aux dés tirée à la graine de son id', () => {
    const objets = (c: Combatant, id: string) => (c.items ?? []).filter((i) => i.trappingId === id).length;
    const c = ficheDEntite(herboriste(), sansPreset, sourceDeLaGraine, undefined, cat);
    expect([objets(c, 'dague'), objets(c, 'fronde')]).toEqual([1, 1]);
    expect((c.items ?? []).filter((i) => i.label === 'Herbes séchées')).toHaveLength(2);
    expect(objets(c, 'bougie')).toBeGreaterThanOrEqual(1);
    expect(objets(c, 'bougie')).toBeLessThanOrEqual(3);
    expect(objets(ficheDEntite(herboriste(), sansPreset, sourceDeLaGraine, undefined, cat), 'bougie')).toBe(objets(c, 'bougie'));
  });

  it('les mutations choisies se posent sur tout porteur, après celles du statbloc, et arment sa fiche', () => {
    const at = { x: 0, y: 0 };
    const gobelin = ficheDEntite(entite({ id: 'gob', kind: 'personnage', pos: at, creature: { id: 'gobelin' }, mutations: ['cornes-asymetriques'] }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect(mutations(gobelin)).toEqual(['cornes-asymetriques']);
    const sb: CustomStatblock = { type: 'statblock', label: 'Mutant', char: { B: 12 }, traits: [{ id: 'mutation', arg: 'emacie' }] };
    expect(mutations(spawnEnemy({ statblock: sb }, 'mutant', at, sourceDeLaGraine, { mutations: ['cornes-asymetriques'] }, cat))).toEqual(['emacie', 'cornes-asymetriques']);
    const heros = ficheDEntite(herboriste({ mutations: ['cornes-asymetriques'] }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect(mutations(heros)).toEqual(['cornes-asymetriques']);
    expect(heros.weapons.map((w) => w.label)).toContain('Cornes');
    expect(armourPhysiqueAt(heros, 'tete', cat)).toBe(1);
  });

  it('une créature sans objet s’arme de l’arme naturelle d’une mutation, née avec, choisie ou gagnée en jeu (`attacherLaMutation`)', () => {
    const at = { x: 0, y: 0 };
    const deMutation = (c: Combatant) => c.weapons.flatMap((w) => (w.source?.kind === 'mutation' ? [w.source.id] : []));
    const sb = (traits: CustomStatblock['traits']): CustomStatblock => ({ type: 'statblock', label: 'Mutant', char: { B: 12 }, traits });
    const nee = spawnEnemy({ statblock: sb([{ id: 'mutation', arg: 'griffes' }]) }, 'ne', at, sourceDeLaGraine, undefined, cat);
    expect([nee.items ?? [], deMutation(nee)]).toEqual([[], ['griffes']]);
    const choisie = spawnEnemy({ statblock: sb([]) }, 'choisie', at, sourceDeLaGraine, { mutations: ['griffes'] }, cat);
    expect([choisie.items ?? [], deMutation(choisie)]).toEqual([[], ['griffes']]);
    const gagnee = spawnEnemy({ statblock: sb([]) }, 'gagnee', at, sourceDeLaGraine, undefined, cat);
    attacherLaMutation(gagnee, mutationById('griffes', cat)!, [], [], cat);
    expect([gagnee.items ?? [], deMutation(gagnee)]).toEqual([[], ['griffes']]);
  });

  it('une créature sans objet porte le PA de sa mutation choisie', () => {
    const chien = (mutations?: string[]) => ficheDEntite(entite({ id: 'chien', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'chien' }, ...(mutations ? { mutations } : {}) }), sansPreset, sourceDeLaGraine, undefined, cat);
    const cornu = chien(['cornes-asymetriques']);
    expect(cornu.items ?? []).toEqual([]);
    expect(armourPhysiqueAt(cornu, 'tete', cat)).toBe(armourPhysiqueAt(chien(), 'tete', cat) + 1);
  });

  it('une mutation temporisée qui expire rend au porteur, avec ou sans objet, ses armes, son PA et ses Blessures', () => {
    const etat = (c: Combatant) => ({ armes: c.weapons.map((w) => w.label), armure: { ...c.armour }, blessures: { ...c.wounds }, mutations: mutations(c) });
    const horreur = ficheDEntite(entite({ id: 'horreur', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'horreur-rose' } }), sansPreset, sourceDeLaGraine, undefined, cat);
    for (const c of [horreur, ficheDEntite(herboriste(), sansPreset, sourceDeLaGraine, undefined, cat)]) {
      const avant = etat(c);
      opsAuxDes(c, [{ op: 'rollMutation', table: { id: 'physique' } }], { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 1 }, deFixe(83));
      expect(mutations(c)).toEqual(['cornes-asymetriques']);
      expect(c.weapons.map((w) => w.label)).toContain('Cornes');
      tickDurations(c, cat);
      expect(etat(c), c.id).toEqual(avant);
    }
  });
});
