/** Un PNJ à l'apparition : carrière, argent, anonyme, sorts, façon PJ. */
import { HORS_PROJET } from './idsDEntites';
import { describe, it, expect } from 'vitest';
import { creatureToCombatant, statblockToCombatant, spawnEnemy } from './spawn';
import { interditALEspece } from '../../engine/careerSlots';
import type { CustomStatblock } from '../../engine/statblock';
import { attacherLaMutation } from '../../engine/items/usure';
import { careerLabelFor, refLabel } from '../../data/schemas/catalogue/libelles';
import { porteeDuCombattant } from '../apparence/combattant';
import { bonus, caracDeProfil } from '../../engine/characteristics';
import { CHAR_KEYS, type CharKey, type Combatant } from '../../engine/types';
import { knowsCastingSkill } from '../../engine/magic';
import { castingValue, incantationArcane } from '../../engine/canauxDeMagie';
import { armourPhysiqueAt } from '../../engine/armourBypass';
import { deFixe } from '../../engine/dice.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { tickDurations } from '../../engine/conditions';
import { mutationById } from '../../data/schemas/catalogue/mutations';
import { ficheDEntite, nomDEntite } from './sceneNpc';
import { actorStatus } from '../../engine/social';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { sceneEntitySchema } from '../../data/schemas/defs-scenes/scene';
import type { PresetPnj } from '../../data/schemas/defs-scenes/narratif';
import { type SceneEntity } from './scene';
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
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { porteLesDetails } from '../../data/schemas/catalogue/creation';
import { sourceAuxFaces, sourceDeLaGraine } from '../rollSeam';
import { cleDeDe } from '../../engine/faitsDOp';
import { opsAuxDes } from '../../engine/opsAuxDes.testkit';
import { cat, documents } from './spawn.testkit';
import { emptyScene } from './sceneNeuve';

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
        id: CREATURE, type: 'creatures', label: 'Créature de test', titre: null, folder: null,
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

  it('les Augmentations d’auteur (`combat.charAdvances`) s’ajoutent au profil et déplacent les Blessures imprimées de leur seul effet (LDB 06 l.147, LDB 77 l.89-93, MyEdO/game#5815)', () => {
    const c = statblockToCombatant({ ...garde5815, char: { ...garde5815.char, B: 99 } }, 'e1', sourceDeLaGraine, at, undefined, { charAdvances: { force: 5, endurance: 10 } }, cat5815);
    expect([c.characteristics.force, c.characteristics.endurance]).toEqual([35, 40]);
    expect(c.wounds.max).toBe(101);
    const blessures = (charAdvances?: Partial<Record<CharKey, number>>) => creatureToCombatant(creature5815, 'p1', sourceDeLaGraine, undefined, charAdvances && { charAdvances }, cat5815).wounds.max;
    expect([blessures(), blessures({ agilite: 1 }), blessures({}), blessures({ endurance: 10 })]).toEqual([99, 99, 99, 101]);
  });

  it('un Talent de Taille d’auteur (`combat.talents`) donne sa Taille comme imprimé au profil (LDB 10 l.939, MyEdO/game#5815)', () => {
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

  it('la graine du tirage (`combat.graineDuTirage`) refait les Caractéristiques aléatoires du même id ; absente, l’id seul les tire (LDB 77 l.107, MyEdO/game#5815)', () => {
    const sb: CustomStatblock = { type: 'statblock', label: 'Garde', char: tableTotale(CHAR_KEYS, () => 40) };
    const tirage = (graineDuTirage?: number) => CHAR_KEYS.map((k) => statblockToCombatant(sb, 'e1', sourceDeLaGraine, at, undefined, { randomChars: true, ...(graineDuTirage === undefined ? {} : { graineDuTirage }) }).characteristics[k]);
    expect(tirage(1)).toEqual(tirage(1));
    expect(tirage(1)).not.toEqual(tirage(2));
    expect(tirage()).not.toEqual(tirage(1));
    expect(tirage()).toEqual(CHAR_KEYS.map((k) => statblockToCombatant(sb, 'e1', sourceDeLaGraine, at, undefined, { randomChars: true }).characteristics[k]));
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

describe('PNJ de carrière : la fiche d’une entité portée à son parcours (EDO 79 l.13-17 ; #773)', () => {
  const sansPreset = () => undefined;
  const langstrasse: SceneEntity = { id: 'langstrasse', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, carrieres: { medecin: 3 } };

  it('l’humain de base porté Doktor (Médecin 3) : Statut Argent 5 et les possessions de l’exemple (EDO 79 l.23, l.29-31)', () => {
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

  it('aucun parcours ne donne à un familier ce que son espèce s’interdit, Niveau tiré, offert ou choisi (VDM 83 l.81, l.173 ; VDM 13 l.24)', () => {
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

describe('L’argent des PNJ : les dés du Statut, sans Test, dans la Bourse (EDO 79 l.36-40 ; #3712)', () => {
  const sansPreset = () => undefined;
  const doktor = (id: string): SceneEntity => ({ id, kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, carrieres: { medecin: 3 } });

  it('le PNJ de carrière porte une Bourse de 5d10 pistoles d’argent (Argent 5, EDO 79 l.40), la même pour un même id', () => {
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

  it('le PNJ créé façon PJ, qui a un Statut, tire aussi la sienne (EDO 79 l.38) ; MyEdO/game#5816', () => {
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
    const c = ficheDEntite(pnj({ inventaire: { dague: { porte: true, count: 3 }, fleche: { count: 7 }, 'cotte-de-mailles': { porte: true, count: 2 } } }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect([unites(c, 'dague'), unites(c, 'fleche'), unites(c, 'cotte-de-mailles')]).toEqual([3, 7, 2]);
    expect((c.items ?? []).filter((i) => i.trappingId === 'cotte-de-mailles' && i.equipped)).toHaveLength(1);
  });

  it('un objet d’auteur que sa fiche de héros tient déjà le redéfinit, à son nombre', () => {
    const c = ficheDEntite(pnj({ creature: undefined, heros: FICHE_DE_HEROS_DE_TEST, inventaire: { dague: { count: 2 } } }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect(unites(c, 'dague')).toBe(2);
  });

  it('chaque objet hors catalogue devient un objet sans stats, autant de fois que son nombre', () => {
    const c = ficheDEntite(pnj({ objetsLibres: [{ texte: 'Lettre de la fixture', count: { fixed: 2 } }, { texte: 'Clé de la fixture' }] }), sansPreset, sourceDeLaGraine, undefined, cat);
    expect((c.items ?? []).filter((i) => !i.trappingId).map((i) => i.label)).toEqual(['Lettre de la fixture', 'Lettre de la fixture', 'Clé de la fixture']);
  });

  it('le schéma refuse un objet hors catalogue au nombre tiré aux dés, à son champ', () => {
    const issues = (count: object) => parserSousCatalogue(sceneEntitySchema, pnj({ objetsLibres: [{ texte: 'Lettre de la fixture', count } as never] }), cat).error?.issues.map((i) => i.path.join('.')) ?? [];
    expect(issues({ fixed: 2 })).toEqual([]);
    expect(issues({ roll: { n: 1, sides: 10 } })).toEqual(['objetsLibres.0.count']);
  });
});

describe('PNJ anonyme : nom, âge, taille, yeux et cheveux tirés à la graine de son id (LDB 06 l.385-452 ; #3712)', () => {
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
    expect(pool('nain').lastNameSuffixes!.M.some((x) => nain.endsWith(x)), 'patronyme nain, LDB 06 l.311-317').toBe(true);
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
    expect(details?.age).toBeGreaterThanOrEqual(16); // 15 + 1d10, LDB 06 l.395
    expect(details?.age).toBeLessThanOrEqual(25);
    expect(details?.height).toBeGreaterThanOrEqual(150); // 145 + 5d10 cm, LDB 06 l.408
    expect(details?.height).toBeLessThanOrEqual(195);
    expect(details?.yeux).toMatchObject([{ colonne: 'humain' }]);
    expect(details?.cheveux).toMatchObject({ colonne: 'humain' });
    expect(ficheDEntite(humain('garde-1'), sansPreset, sourceDeLaGraine, undefined, cat).details).toEqual(details);
    expect(ficheDEntite(humain('garde-1', { appearance: { species: 'halflings' } }), sansPreset, sourceDeLaGraine, undefined, cat).details).toMatchObject({
      yeux: [{ id: 'gris-pale', colonne: 'halfling' }],
      cheveux: { id: 'noir', colonne: 'halfling' },
    });
  });

  it('le dé en plus de la taille : sa règle active, l’humain lance ses dés un à un, un seul de plus sur un 10, jamais relancé ; l’homme-bête, ou la règle éteinte, un seul jet (LDB 06 l.408)', () => {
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
    expect(copies.every((e) => e.combat?.randomChars === true), 'chaque copie anonyme est variée (LDB 77 l.107)').toBe(true);
  });

  it('la troupe d’un individu nommé ne coche pas la variation de ses copies (LDB 77 l.83, MyEdO/game#5883)', () => {
    const scene = emptyScene('troupe', 8, 8, cat);
    const eusapia = humain('eusapia', { creature: { id: 'eusapia-balacanon' }, pos: { x: 3, y: 3 } });
    const { scene: posee, ids } = poserUneTroupe({ ...scene, entities: [eusapia] }, eusapia, 2, { autres: HORS_PROJET, catalogue: cat, presetDe: sansPreset });
    expect(posee.entities.filter((e) => ids.includes(e.id)).map((e) => e.combat?.randomChars)).toEqual([undefined, undefined]);
  });
});

describe('les sorts d’un PNJ au spawn : choisis par l’auteur, complétés aux quotas du livre (#3715)', () => {
  const sansPreset = () => undefined;
  const at = { x: 0, y: 0 };
  const famille = (id: string) => entreeDe('spells', id, cat)!.famille;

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
    expect(c.camp).toBe('ennemis');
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
