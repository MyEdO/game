/**
 * Défauts de CONTENU rendus à l'auteur par `validateScene` : départ du groupe, connectivité à pied des
 * pièces nommées (`noyau/mapQC`), réf de créature irrésoluble (le même faisceau qu'au spawn), empreinte
 * d’un combattant de rencontre, effet qui ne se joue pas en combat. Fixtures SYNTHÉTIQUES uniquement — une scène livrée bouge dès que son
 * auteur la corrige, et son verdict n'appartient pas à ce banc.
 */
import { describe, expect, it } from 'vitest';
import { validateScene } from './validateScene';
import type { Warning } from './validateScene/avis';
import { type Scene, type SceneEntity, type WallSeg } from './monde/scene';
import type { PorteurDeFiche } from '../engine/statblock';
import { RefIrresoluble, spawnEnemy } from './monde/spawn';
import { flowFromEffects } from './monde/flow';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { catalogueDuBanc } from './banc.testkit';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import type { MapPlace, WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { emptyScene } from './monde/sceneNeuve';

/** La coque sans ponts que la suite déclare (`vehiculeDuLivreDeTest`). */
const COQUE = 'coque-du-livre-de-test';
const LIVRE = livreDe(catalogueDuBanc());
/** Ids LUS AUX REGISTRES (jamais un littéral : le bestiaire et les catalogues vivent). */
const CAT = catalogueDeTest({ ...LIVRE, 'vehicles.json': [...(LIVRE['vehicles.json'] ?? []), vehiculeDuLivreDeTest(COQUE)] });
const REF_CREATURE = collectionDuCatalogue('creatures', CAT)[0].id;
const REF_COQUE = collectionDuCatalogue('vehicles', CAT).find((v) => v.hull)!.id;
const REF_ENGIN = collectionDuCatalogue('siegeEngines', CAT)[0].id;

/** Plain-pied 8×8 d'herbe (tout est marchable) avec le départ du groupe posé en (1,1). */
function scene(): Scene {
  const s = emptyScene('scene-test', 8, 8, CAT);
  s.id = 'S';
  s.entities.push({ id: 'start', kind: 'heroStart', pos: { x: 1, y: 1 } });
  return s;
}

/** Les 4 arêtes qui scellent la case (5,5) — forme canonique de stockage (`N`/`E`, cf. `scene.ts`). */
const cellule: WallSeg[] = [
  { x: 5, y: 5, side: 'N' },
  { x: 5, y: 5, side: 'E' },
  { x: 5, y: 6, side: 'N' },
  { x: 4, y: 5, side: 'E' },
];

/** Une pièce nommée d'une seule case en (5,5). */
const piece = (): NonNullable<Scene['effectZones']>[number] =>
  ({ id: 'cellule', label: 'Cellier', presentation: 'interior', area: { kind: 'rect', x: 5, y: 5, w: 1, h: 1 }, z: 0 });

const de = (s: Scene, scope: Warning['scope']) => validateScene([s], undefined, undefined, CAT).filter((w) => w.scope === scope);

describe('une pièce nommée que RIEN ne relie au départ du groupe se dit à l’auteur', () => {
  it('pièce scellée par ses 4 arêtes → un avertissement, qui la NOMME et porte son id en réf cliquable', () => {
    const s = scene();
    s.walls = [...cellule];
    s.effectZones = [piece()];
    const warns = de(s, 'scene');
    expect(warns).toHaveLength(1);
    expect(warns[0].level).toBe('warn');
    expect(warns[0].refId).toBe('cellule');
    expect(warns[0].message).toContain('Cellier');
    expect(warns[0].message).toContain('(1,1');
  });

  it('CONTRE-ÉPREUVE : une PORTE percée dans l’une des quatre arêtes la rejoint — plus un mot', () => {
    const s = scene();
    s.walls = cellule.map((w, i) => (i === 0 ? { ...w, door: true } : w));
    s.effectZones = [piece()];
    expect(de(s, 'scene')).toEqual([]);
  });

  it('le DÉPART posé sur une case non marchable se dit, et la connectivité se TAIT (sinon toutes les pièces seraient fausses)', () => {
    const s = scene();
    s.layers[0].tiles[1 * 8 + 1] = 'mur';
    s.walls = [...cellule];
    s.effectZones = [piece()];
    const warns = validateScene([s], undefined, undefined, CAT).filter((w) => w.scope === 'entity' || w.scope === 'scene');
    expect(warns).toHaveLength(1);
    expect(warns[0].refId).toBe('start');
    expect(warns[0].message).toContain("n'est pas marchable");
  });

  it('à l’échelle MER (case ≥ 4 m, navire-unité) rien de tout cela n’a de sujet : la grille est de l’eau et le groupe est à bord', () => {
    const s = scene();
    s.metresPerTile = 10;
    s.layers[0].tiles = s.layers[0].tiles.map(() => 'eau');
    s.walls = [...cellule];
    s.effectZones = [piece()];
    expect(validateScene([s], undefined, undefined, CAT).filter((w) => w.scope === 'entity' || w.scope === 'scene')).toEqual([]);
  });
});

describe('un CORPS que le spawn ne résout pas est une erreur, pas une surprise à l’écran', () => {
  it('créature inconnue → erreur nominative sur l’entité', () => {
    const s = scene();
    s.entities.push({ id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, creature: { id: 'gobelin-des-cavernes-oublie' } });
    const errs = validateScene([s], undefined, undefined, CAT).filter((w) => w.level === 'error');
    expect(errs).toHaveLength(1);
    expect(errs[0].refId).toBe('e-1');
    expect(errs[0].message).toContain('« gobelin-des-cavernes-oublie » est absent du catalogue des créatures (creatures.json).');
  });

  it('PARITÉ avec le spawn : les 3 corps passent la validation ET se spawnent ; un corps faux est dit ET lève', () => {
    const corps: [Partial<SceneEntity>, PorteurDeFiche][] = [
      [{ creature: { id: REF_CREATURE } }, { ref: REF_CREATURE }],
      [{ vehicule: { id: REF_COQUE } }, { vehicule: REF_COQUE }],
      [{ engin: { id: REF_ENGIN } }, { engin: REF_ENGIN }],
    ];
    for (const [entite, porteur] of corps) {
      const s = scene();
      s.entities.push({ id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, ...entite });
      expect(validateScene([s], undefined, undefined, CAT).filter((w) => w.level === 'error'), JSON.stringify(entite)).toEqual([]);
      expect(spawnEnemy(porteur, 'e-1', { x: 2, y: 2 }, sourceDeLaGraine, undefined, CAT).porteurDeFiche, JSON.stringify(entite)).toEqual(porteur);
    }
    const faux = scene();
    faux.entities.push({ id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, creature: { id: 'ref-qui-nexiste-nulle-part' } });
    expect(validateScene([faux], undefined, undefined, CAT).filter((w) => w.level === 'error')).toHaveLength(1);
    expect(() => spawnEnemy({ ref: 'ref-qui-nexiste-nulle-part' }, 'e-1', { x: 2, y: 2 }, sourceDeLaGraine, undefined, CAT)).toThrow(RefIrresoluble);
  });

  it('une réf du bestiaire passe ; une réf MORTE est dite même quand un statbloc la côtoie (#1882)', () => {
    const vraie = scene();
    vraie.entities.push({ id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, creature: { id: REF_CREATURE } });
    expect(validateScene([vraie], undefined, undefined, CAT).filter((w) => w.level === 'error')).toEqual([]);

    const custom = scene();
    custom.entities.push({
      id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, creature: { id: 'gobelin-des-cavernes-oublie' },
      statblock: { type: 'statblock', label: 'Brigand', char: { B: 10 } },
    });
    expect(validateScene([custom], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => w.message))
      .toEqual(['entité « e-1 » › créature › identifiant : « gobelin-des-cavernes-oublie » est absent du catalogue des créatures (creatures.json).']);
  });

  it('un PNJ nommé (`presetId`) passe sans réf ; sa réf MORTE est dite (#1882)', () => {
    const sans = scene();
    sans.entities.push({ id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, presetId: 'pnj-de-la-campagne' });
    expect(validateScene([sans], undefined, undefined, CAT).filter((w) => w.level === 'error')).toEqual([]);

    const avecRefMorte = scene();
    avecRefMorte.entities.push({ id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, presetId: 'pnj-de-la-campagne', creature: { id: 'ref-qui-nexiste-nulle-part' } });
    expect(validateScene([avecRefMorte], undefined, undefined, CAT).filter((w) => w.level === 'error')).toHaveLength(1);
  });

  it('un DÉCOR à réf MORTE est une erreur, et un décor SANS type aussi — il se DIT ou se REFUSE (#877)', () => {
    const morte = scene();
    morte.entities.push({ id: 'p-1', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: 'tonneau-imaginaire' } });
    expect(validateScene([morte], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => w.message))
      .toEqual(['entité « p-1 » › décor › identifiant : « tonneau-imaginaire » est absent du catalogue des décors (props.json).']);

    const sansType = scene();
    sansType.entities.push({ id: 'p-2', kind: 'prop', pos: { x: 2, y: 2 } });
    expect(validateScene([sansType], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => w.message))
      .toEqual(['entité « p-2 » › décor : « decor » absent — un décor NOMME son type au catalogue (props.json)']);
  });

  it('un décor LIBELLÉ se nomme UNE fois, par son libellé, et la faute se rattache à son id (#1897)', () => {
    const nomme = scene();
    nomme.entities.push({ id: 'p-1', kind: 'prop', pos: { x: 2, y: 2 }, label: 'Tonneau' });
    expect(validateScene([nomme], undefined, undefined, CAT).filter((w) => w.level === 'error')).toEqual([
      expect.objectContaining({ scope: 'entity', refId: 'p-1', message: 'entité « Tonneau » › décor : « decor » absent — un décor NOMME son type au catalogue (props.json)' }),
    ]);
  });

  it('un PERSONNAGE sans fiche est une erreur nommée ; chaque porteur SEUL (corps, statbloc, preset) la lève (#1882)', () => {
    const sansFiche = scene();
    sansFiche.entities.push({ id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, label: 'Aubergiste' });
    expect(validateScene([sansFiche], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => `${w.refId} ${w.message}`))
      .toEqual(['e-1 entité « Aubergiste » › créature : « creature », « vehicule », « engin », « statblock », « presetId », « heros » absents — un personnage NOMME sa fiche (bestiaire, coque, engin de siège, statbloc, preset de PNJ ou fiche de héros)']);

    for (const porteur of [
      { creature: { id: REF_CREATURE } },
      { vehicule: { id: COQUE } },
      { engin: { id: REF_ENGIN } },
      { statblock: { type: 'statblock' as const, label: 'Brigand', char: { B: 10 } } },
      { presetId: 'pnj-de-la-campagne' },
    ]) {
      const s = scene();
      s.entities.push({ id: 'e-1', kind: 'personnage', pos: { x: 2, y: 2 }, ...porteur });
      expect(validateScene([s], undefined, undefined, CAT).filter((w) => w.level === 'error'), Object.keys(porteur)[0]).toEqual([]);
    }
  });
});

describe('une scène où la carte du monde fait DÉBARQUER le groupe doit dire OÙ', () => {
  const lieu = (extra: Partial<MapPlace> = {}): MapPlace =>
    ({ id: lieuDeTest('lieu'), label: 'Le Relais', pos: { x: 0, y: 0 }, scene: { id: 'S' }, ...extra });
  const carte = (place: MapPlace): WorldMap => ({ id: 'w', label: 'Carte', places: [place], routes: [] });
  /** La même scène que le reste du banc, mais SANS départ du groupe. */
  const sansDepart = (): Scene => {
    const s = scene();
    s.label = 'Le Relais';
    s.entities = s.entities.filter((e) => e.kind !== 'heroStart');
    return s;
  };

  it('lieu menant à une scène SANS départ et sans point d’arrivée nommé → un avertissement, qui nomme la porte', () => {
    const warns = validateScene([sansDepart()], carte(lieu()), undefined, CAT).filter((w) => w.scope === 'scene');
    expect(warns).toHaveLength(1);
    expect(warns[0].level).toBe('warn');
    expect(warns[0].refId).toBe('S');
    expect(warns[0].message).toContain('Le Relais');
  });

  it('CONTRE-ÉPREUVE : départ posé → rien ; point d’arrivée NOMMÉ sur le lieu → rien non plus (le runtime n’a plus à deviner)', () => {
    expect(validateScene([scene()], carte(lieu()), undefined, CAT).filter((w) => w.scope === 'scene')).toEqual([]);
    expect(validateScene([sansDepart()], carte(lieu({ entry: 'porche' })), undefined, CAT).filter((w) => w.scope === 'scene')).toEqual([]);
  });

  it('un POI de plan ne porte AUCUN point d’arrivée : la scène qu’il ouvre doit avoir son départ', () => {
    const avecPoi = lieu({ entry: 'porche', scene: { id: 'autre' }, poi: [{ id: 'poi', label: 'La cave', pos: { x: 1, y: 1 }, sceneId: { id: 'S' } }] });
    const warns = validateScene([sansDepart()], carte(avecPoi), undefined, CAT).filter((w) => w.scope === 'scene');
    expect(warns).toHaveLength(1);
    expect(warns[0].message).toContain('La cave');
  });

  it('une scène qu’AUCUNE porte de carte ne désigne n’est pas jugée : on y entre par transition, avec sa propre case d’arrivée', () => {
    expect(validateScene([sansDepart()], undefined, undefined, CAT).filter((w) => w.scope === 'scene')).toEqual([]);
    expect(validateScene([sansDepart()], carte(lieu({ scene: { id: 'autre' } })), undefined, CAT).filter((w) => w.scope === 'scene')).toEqual([]);
  });
});

describe('un combattant de rencontre occupe SON EMPREINTE, pas seulement son ancre', () => {
  /** Rencontre d'un seul membre, dont la Taille est déclarée au statbloc (`entitySize`). */
  function avecMembre(s: Scene, pos: { x: number; y: number }, size?: 'grande'): Scene {
    s.entities.push({
      id: 'ogre', kind: 'personnage', label: 'Ogre', pos,
      statblock: { type: 'statblock', label: 'Ogre', char: { B: 10 }, ...(size ? { size } : {}) },
    });
    s.encounters.push({ id: 'renc', members: [{ entityId: { id: 'ogre' }, camp: 'ennemis' }] });
    return s;
  }

  it('une Grande (2×2) posée au ras d’un mur déborde sur une case qui ne l’accueille pas — les cases sont NOMMÉES', () => {
    const s = scene();
    s.layers[0].tiles[3 * 8 + 3] = 'mur'; // (3,3)
    const warns = de(avecMembre(s, { x: 2, y: 2 }, 'grande'), 'entity');
    expect(warns).toHaveLength(1);
    expect(warns[0].refId).toBe('ogre');
    expect(warns[0].message).toContain('empreinte 2×2');
    expect(warns[0].message).toContain('(3,3)');
  });

  it('la MÊME Grande décalée d’une case ne dit rien ; et son ancre seule ne suffisait pas à juger la pose', () => {
    const s = scene();
    s.layers[0].tiles[3 * 8 + 3] = 'mur';
    expect(de(avecMembre(s, { x: 4, y: 4 }, 'grande'), 'entity')).toEqual([]);
  });

  it('une empreinte qui SORT de la carte se dit à part (hors carte ≠ non marchable)', () => {
    const warns = de(avecMembre(scene(), { x: 7, y: 7 }, 'grande'), 'entity');
    expect(warns).toHaveLength(1);
    expect(warns[0].message).toContain('hors de la carte');
    expect(warns[0].message).toContain('(8,7)');
  });

  it('à l’échelle MER aussi, une empreinte qui SORT de la carte se dit — le hors-carte ne dépend d’aucune échelle', () => {
    const s = scene();
    s.metresPerTile = 10;
    s.layers[0].tiles = s.layers[0].tiles.map(() => 'eau');
    const warns = de(avecMembre(s, { x: 7, y: 7 }, 'grande'), 'entity');
    expect(warns).toHaveLength(1);
    expect(warns[0].message).toContain('hors de la carte');
  });

  it('une entité de scène HORS rencontre n’est pas jugée sur son empreinte : elle n’entre pas au combat', () => {
    const s = scene();
    s.layers[0].tiles[3 * 8 + 3] = 'mur';
    s.entities.push({
      id: 'ogre', kind: 'personnage', label: 'Ogre', pos: { x: 2, y: 2 },
      statblock: { type: 'statblock', label: 'Ogre', char: { B: 10 }, size: 'grande' },
    });
    expect(de(s, 'entity')).toEqual([]);
  });
});

describe('le SCHÉMA de scène se joue sur une scène VIVANTE (#877, #1897)', () => {
  /** Un personnage de la scène qui porte un sort d'auteur absent de `spells.json`. */
  const aSortMort = (): Scene => {
    const s = scene();
    s.entities.push({ id: 'mage', kind: 'personnage', label: 'Mage', pos: { x: 2, y: 2 }, creature: { id: 'pol-dankels' }, combat: { spells: ['sort-fantome'] } }); // Lanceur de Sorts : ouvre les Sorts mineurs (#3715)
    return s;
  };
  const erreurs = (s: Scene, cat: Catalogue) => validateScene([s], undefined, undefined, cat).filter((w) => w.level === 'error');

  it('un SORT d’auteur mort est une erreur, rattachée à son entité', () => {
    expect(erreurs(aSortMort(), CAT)).toEqual([{
      level: 'error', sceneId: 'S', scope: 'entity', refId: 'mage',
      message: 'entité « Mage » › rôle au combat › sorts 1 : « sort-fantome » est absent du catalogue des sorts (spells.json).',
      architectureRef: undefined,
    }]);
  });

  it('le verdict de la même scène suit l’alternance de deux catalogues', () => {
    const s = aSortMort();
    expect(erreurs(s, CAT)).toHaveLength(1);
    const spells = collectionDuCatalogue('spells', CAT);
    const avecSort = catalogueDeTest({
      ...livreDe(CAT),
      'spells.json': [...spells, { ...spells.find((sp) => sp.famille === 'mineure')!, id: 'sort-fantome' }],
    });
    expect(erreurs(s, avecSort)).toEqual([]);
    expect(erreurs(s, CAT)).toHaveLength(1);
  });
});

describe('un personnage qui veille les malades a Guérison sur sa fiche (LDB 09 l.265)', () => {
  const veilleur = (skills: { id: string; value: number }[]): Scene => {
    const s = scene();
    s.entities.push({ id: 'soeur', kind: 'personnage', label: 'Sœur Hilda', pos: { x: 2, y: 2 }, veilleLesMalades: true, statblock: { type: 'statblock', label: 'Sœur Hilda', char: { intelligence: 40 }, skills } });
    return s;
  };
  const erreurs = (s: Scene, cat: Catalogue) => validateScene([s], undefined, undefined, cat).filter((w) => w.level === 'error');

  it('sans Guérison sur sa fiche : une erreur rattachée à son entité', () => {
    expect(erreurs(veilleur([{ id: 'calme', value: 50 }]), CAT).map((w) => [w.scope, w.refId])).toEqual([['entity', 'soeur']]);
  });

  it('avec Guérison : aucune erreur', () => {
    expect(erreurs(veilleur([{ id: 'guerison', value: 55 }]), CAT)).toEqual([]);
  });
});

describe('une réf que le SCHÉMA d’un effet prouve se dit UNE fois — aucun hook `refs` ne la redouble', () => {
  it('`castSpell` au sort mort : une seule erreur, celle du schéma', () => {
    const s = scene();
    s.triggers.push({
      id: 't-sort', rect: { x: 0, y: 0, w: 1, h: 1 },
      flow: flowFromEffects([{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'start' } }, spell: { id: 'sort-mort' }, mode: 'jet' }]),
    });
    const fautes = validateScene([s], undefined, undefined, CAT).filter((w) => w.message.includes('sort-mort'));
    expect(fautes.map((w) => w.message)).toHaveLength(1);
    expect(fautes[0].message).toContain('absent du catalogue des sorts');
  });
});

it('un combat ou un dialogue ouvert avant un changement de scène, dans la même suite, est une erreur ; après lui, non (#4123)', () => {
  const erreurs = (effects: Effect[]) => {
    const s = scene();
    s.triggers = [{ id: 'zone', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects(effects) }];
    s.dialogues = [{ id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [] }] }] as never;
    return validateScene([s, { ...scene(), id: 'ailleurs' }], undefined, undefined, CAT).filter((w) => w.level === 'error' && w.refId === 'zone').length;
  };
  const parler: Effect = { type: 'startDialogue', dialogue: { id: 'd' } }, partir: Effect = { type: 'transition', scene: { id: 'ailleurs' } };
  expect([erreurs([parler, partir]), erreurs([parler, { type: 'transitionBack' }]), erreurs([partir, parler]), erreurs([parler])]).toEqual([1, 1, 0, 0]);
});

it('un effet qui ne se joue pas en combat, à un déclencheur de camp ou à un évènement de Round → erreur ; en exploration, à la victoire ou différé, non (MyEdO/game#5211)', () => {
  const quitter = flowFromEffects([{ type: 'transitionBack' }]);
  const s = scene();
  const rect = { x: 0, y: 0, w: 1, h: 1 };
  s.triggers = [{ id: 'combat', rect, camp: 'groupe', flow: quitter }, { id: 'exploration', rect, flow: quitter },
    { id: 'differe', rect, camp: 'groupe', flow: flowFromEffects([{ type: 'delayedEffect', afterMinutes: 1, flow: quitter }]) }];
  s.encounters = [{ id: 'enc', members: [], onVictory: quitter, auRound: [{ round: 2, flow: quitter }] }];
  expect(validateScene([s], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => [w.scope, w.refId, w.message]))
    .toEqual([['trigger', 'combat', expect.stringContaining('ne se joue pas en combat')], ['encounter', 'enc', expect.stringContaining('Round 2')]]);
});

it('le Flow d’un effet déclenché (`effetsDeclenches`) vise son porteur sans être jugé comme un pas du marcheur de scène ; le même pas à nu l’est (#687)', () => {
  const corrompre: Extract<Effect, { type: 'ops' }>['ops'] = [{ op: 'corruption', amount: 1 }];
  const surSaCible = { kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: corrompre } };
  const s = scene();
  const rect = { x: 0, y: 0, w: 1, h: 1 };
  s.triggers = [{ id: 'a-nu', rect, flow: surSaCible },
    { id: 'declenche', rect, flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'effetsDeclenches', effet: 'influence-du-lieu', sansEcheance: true, effects: [{ trigger: 'onHorloge', on: 'soi', tousLes: { minutes: 1 }, flow: surSaCible }] }] }]) }];
  expect(validateScene([s], undefined, undefined, CAT).filter((w) => w.level === 'error' && w.scope === 'trigger').map((w) => w.refId)).toEqual(['a-nu']);
});
