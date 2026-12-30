/** Le projet que voit le seam : sa forme, ses quatre sémantiques, ses clés étrangères. */
import { describe, it, expect } from 'vitest';
import { projetSchema, projetDoc } from './projet';
import { PENTE_TOIT_DEG } from '../grammaire/bati';
import { narratifSchema } from './narratif';
import { versDisque } from '../grammaire/prose';
import paquetDeTest from '../../../scenes/fixtures/paquet-de-test.json';
import { emptyNarratif } from '../../../noyau/monde/campaignNarratif';
import { objetDeCampagne } from '../../../scenes/fixtures/objetDeCampagne.testkit';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue } from '../catalogue/references';
import { garanti } from '../../../lib/garanti';
import { GENRE_DU_HEROS, PREFIXE_DU_PRETIRE } from '../../../lib/idDeHerosDuRoster';
import { idDuGenre } from '../../../engine/fabriqueDId';
import { CAT, fautes, type Jouet, projet, sceneMinimale } from '../../../projetSchema.testkit';

/** Le document PRIVÉ d'une clé — l'exigence de l'enveloppe se MESURE par amputation. */
const sans = (cle: string, over: Jouet = {}): Jouet => {
  const doc = projet(over);
  delete doc[cle];
  return doc;
};

/**
 * Chemin + CODE d'issue + la donnée que l'issue NOMME (clé en trop, options attendues, borne). C'est
 * la forme STABLE d'un refus de la dépendance : le `message`, lui, appartient à la locale FR
 * (`src/lib/zodEnFrancais.ts`) et rote à chaque montée de zod. `fautes` reste la porte des messages
 * MAISON, que le dépôt écrit et tient.
 */
const fautesCodees = (valeur: unknown, schema: typeof projetSchema = projetSchema) => {
  const res = parserSousCatalogue(schema, valeur, catalogueDuProcessus());
  expect(res.success).toBe(false);
  return res.success ? [] : res.error.issues.map((i) => {
    const brut = i as unknown as Record<string, unknown>;
    const nommee = brut.keys ?? brut.values ?? brut.maximum ?? brut.minimum;
    return `${i.path.join('.')} :: ${i.code}${nommee === undefined ? '' : ` ${JSON.stringify(nommee)}`}`;
  });
};

describe('projetSchema — la FORME que voit le seam (avant normalizeScene/resolvePortRef)', () => {
  it('un projet minimal parse : les collections que `normalizeScene` comble sont OPTIONNELLES', () => {
    const res = parserSousCatalogue(projetSchema, projet(), catalogueDuProcessus());
    expect(res.success, res.success ? '' : JSON.stringify(res.error.issues.slice(0, 3))).toBe(true);
  });

  it('une scène SANS `entities` (document antérieur, comblé par `normalizeScene`) est VALIDE', () => {
    expect(parserSousCatalogue(projetSchema, projet(), catalogueDuProcessus()).success).toBe(true);
    expect('entities' in sceneMinimale()).toBe(false);
  });

  /**
   * DÉCOR UTILISABLE (#1687) : l'enveloppe `usable` porte DEUX faits nommés, et le champ `interact`
   * d'avant le lot n'existe plus — un document qui en porte un est REFUSÉ, à son chemin, plutôt
   * qu'ignoré en silence.
   */
  it('`usable` : l’enveloppe à deux faits passe, `interact` est REFUSÉ, un `id` d’action DOUBLÉ aussi', () => {
    const FLOW = { kind: 'sequence', etapes: [] };
    const entite = (over: Jouet) => [sceneMinimale({ entities: [{ id: 'coffre', kind: 'prop', pos: { x: 1, y: 1 }, decor: { id: 'coffre' }, ...over }] })];

    expect(parserSousCatalogue(projetSchema, projet({ scenes: entite({ usable: { assise: true, actions: [{ id: 'fouiller', flow: FLOW, unique: true }] } }) }), catalogueDuProcessus()).success).toBe(true);
    expect(fautesCodees(projet({ scenes: entite({ interact: { flow: FLOW } }) })))
      .toEqual(['scenes.0.entities.0 :: unrecognized_keys ["interact"]']);
    expect(fautes(projet({ scenes: entite({ usable: { actions: [{ id: 'fouiller', flow: FLOW }, { id: 'fouiller', flow: FLOW }] } }) })))
      .toEqual(['scène « scene-1 » › entité « coffre » › utilisable › actions « fouiller » :: « fouiller » dupliqué : « id » identifie l’élément dans sa liste, il y est unique.']);
    // `assise` ne se DÉSACTIVE pas par `false` : le fait est présent ou absent, jamais nié.
    expect(fautes(projet({ scenes: entite({ usable: { assise: false } }) })).length).toBeGreaterThan(0);
  });

  it('un `port` SPARSE `{ navalPort }` (avant `resolvePortRef`) est VALIDE ; sans `navalPort`, le profil est exigé EN ENTIER', () => {
    const carte = (port: Jouet) => ({
      id: 'carte',
      label: 'Le monde',
      places: [{ id: 'lieu-1', label: 'Port', pos: { x: 1, y: 2 }, scene: { id: 'scene-1' }, port }],
      routes: [],
    });
    expect(parserSousCatalogue(projetSchema, projet({ worldMap: carte({ navalPort: { id: 'marienburg' }, signal: 'phare' }) }), catalogueDuProcessus()).success).toBe(true);
    expect(fautes(projet({ worldMap: carte({ taille: 3 }) }))).toEqual([
      expect.stringContaining('Carte du monde › lieux « lieu-1 » › port › richesse'),
      expect.stringContaining('Carte du monde › lieux « lieu-1 » › port › production'),
    ]);
  });

  it('`schema: 2` est REFUSÉ (littéral COURANT — un document non migré n\'entre pas par cette porte)', () => {
    expect(fautes(projet({ schema: 2 }))[0]).toContain('schema');
  });

  /**
   * PLAGE de pente (`PENTE_TOIT_DEG`) : une toiture verticale ou plate n'est pas une toiture, et la
   * même plage borne la pente de RÉFÉRENCE de la scène et la pente POSÉE sur un corps. Le refus est
   * nominatif, au chemin — la garde ne dit pas « invalide », elle dit OÙ.
   */
  it('une pente de RÉFÉRENCE hors plage est REFUSÉE au chemin, aux DEUX bornes', () => {
    const pente = (deg: number) => fautesCodees(projet({ scenes: [sceneMinimale({ roofDefaults: { material: { id: 'toit-ardoise' }, pitchDeg: deg, riseMaxStoreys: 1 } })] }));
    expect(pente(90)).toEqual([`scenes.0.roofDefaults.pitchDeg :: too_big ${PENTE_TOIT_DEG.max}`]);
    expect(pente(0)).toEqual([`scenes.0.roofDefaults.pitchDeg :: too_small ${PENTE_TOIT_DEG.min}`]);
    expect(parserSousCatalogue(projetSchema, projet({ scenes: [sceneMinimale({ roofDefaults: { material: { id: 'toit-ardoise' }, pitchDeg: PENTE_TOIT_DEG.max, riseMaxStoreys: 1 } })] }), catalogueDuProcessus()).success).toBe(true);
  });

  it('une pente POSÉE sur un CORPS suit la même plage, au chemin du corps', () => {
    const corps = [{ id: 'corps-1', storeys: [], facades: [], masses: [], roofDefaults: { pitchDeg: 90 } }];
    expect(fautesCodees(projet({ scenes: [sceneMinimale({ architecture: corps })] }))).toEqual([
      `scenes.0.architecture.0.roofDefaults.pitchDeg :: too_big ${PENTE_TOIT_DEG.max}`,
    ]);
  });

  it('une clé inconnue sur une scène est REFUSÉE (schéma STRICT)', () => {
    expect(fautesCodees(projet({ scenes: [sceneMinimale({ inventedField: 'poison' })] }))).toEqual([
      'scenes.0 :: unrecognized_keys ["inventedField"]',
    ]);
  });

  /**
   * Le STATBLOC EMBARQUÉ est déclaré CHAMP PAR CHAMP, calé sur `CustomStatblock` : aucun champ n'y est
   * plus large que l'interface TS. `char` est le seul qui pourrait l'être en silence — écrit en
   * `z.record(z.string(), …)` il avalerait n'importe quelle clé, et une coquille d'authoring
   * (`endurence`, `ZZZZ`) vivrait dans la donnée sans jamais rien modifier au jeu.
   */
  const statblocMinimal = (over: Jouet = {}): Jouet => ({ type: 'statblock', label: 'Rat géant', char: { B: 5 }, ...over });
  const avecStatbloc = (sb: Jouet): Jouet =>
    projet({ scenes: [sceneMinimale({ entities: [{ id: 'e1', kind: 'personnage', pos: { x: 1, y: 1 }, statblock: sb }] })] });

  it('le statbloc embarqué : `char` n’accepte QUE les 10 Caractéristiques ∪ M ∪ B', () => {
    // Témoin POSITIF : les clés du canon passent, et `char` reste PARTIEL (aucune n'est exigée).
    expect(parserSousCatalogue(projetSchema, avecStatbloc(statblocMinimal({ char: { 'capacite-de-combat': 30, M: 4, B: 5 } })), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(projetSchema, avecStatbloc(statblocMinimal({ char: {} })), catalogueDuProcessus()).success).toBe(true);
    // Une clé HORS canon est nommée, jamais avalée.
    expect(fautesCodees(avecStatbloc(statblocMinimal({ char: { ZZZZ: 7 } })))).toEqual([
      'scenes.0.entities.0.statblock.char :: unrecognized_keys ["ZZZZ"]',
    ]);
    // La coquille d'authoring la plus plausible — une Caractéristique mal orthographiée — mord aussi.
    expect(fautesCodees(avecStatbloc(statblocMinimal({ char: { endurence: 35 } })))).toEqual([
      'scenes.0.entities.0.statblock.char :: unrecognized_keys ["endurence"]',
    ]);
  });

  it('le statbloc embarqué DOIT s’annoncer : `type: \'statblock\'` (#1467 L1b)', () => {
    const { type: _sans, ...muet } = statblocMinimal();
    expect(fautesCodees(avecStatbloc(muet))).toEqual([
      'scenes.0.entities.0.statblock.type :: invalid_value ["statblock"]',
    ]);
  });
});

/**
 * UNE arête, UN segment (#1624) — l'invariant que l'index d'arêtes (`noyau/monde/wallIndex.ts`) SUPPOSE
 * et que ses consommateurs consomment (`aretesA(...)[0]`, `noyau/monde/volume/toits.ts`).
 * `setEdgeWall` (`noyau/sceneEdit/murs.ts`) le tient à la POSE, ce banc le
 * tient à la PORTE — le chemin que prennent l'authoring littéral, les migrations et l'import.
 */
describe('sceneSchema — une arête `x,y,side,z` ne porte qu’un segment', () => {
  const avecMurs = (walls: Jouet[]): Jouet => projet({ scenes: [sceneMinimale({ walls })] });

  it('une arête DUPLIQUÉE est refusée, la clé NOMMÉE à chaque doublon', () => {
    const doublon = (cle: string) => `scène « scene-1 » › murs « ${cle} » :: « ${cle} » dupliqué : « x,y,side,z » identifie l’élément dans sa liste, il y est unique.`;
    expect(fautes(avecMurs([{ x: 14, y: 6, side: 'E' }, { x: 14, y: 6, side: 'E', door: true }]))).toEqual([doublon('14,6,E,0')]);
    // `z` ABSENT et `z: 0` sont la MÊME arête (l'index lit `w.z ?? 0`) : chaque segment en trop est une faute.
    expect(fautes(avecMurs([{ x: 1, y: 2, side: 'N', z: 0 }, { x: 1, y: 2, side: 'N' }, { x: 1, y: 2, side: 'N', window: true }]))).toEqual([
      doublon('1,2,N,0'),
      doublon('1,2,N,0'),
    ]);
  });

  it('deux arêtes de la MÊME case sur des `side` différents sont acceptées', () => {
    expect(parserSousCatalogue(projetSchema, avecMurs([{ x: 3, y: 3, side: 'N' }, { x: 3, y: 3, side: 'E' }]), catalogueDuProcessus()).success).toBe(true);
  });

  it('la même clé à des ÉTAGES différents est acceptée (`z` fait partie de l’arête)', () => {
    expect(parserSousCatalogue(projetSchema, avecMurs([{ x: 3, y: 3, side: 'N' }, { x: 3, y: 3, side: 'N', z: 1 }]), catalogueDuProcessus()).success).toBe(true);
  });

  it('l’arête est unique DANS sa scène : la même clé dans deux scènes du paquet de test est acceptée', () => {
    const mur = { x: 1, y: 1, side: 'N' };
    const doc = structuredClone(paquetDeTest) as unknown as { scenes: Jouet[] };
    for (const scene of doc.scenes) scene.walls = [mur];
    expect(parserSousCatalogue(projetSchema, doc, catalogueDuProcessus()).success).toBe(true);
    doc.scenes[1].walls = [mur, mur];
    expect(fautes(doc)).toEqual(['scène « scene-de-test-b » › murs « 1,1,N,0 » :: « 1,1,N,0 » dupliqué : « x,y,side,z » identifie l’élément dans sa liste, il y est unique.']);
  });
});

/** Un personnage, un id dans la campagne (#5350) : sa fiche gardée et l'acteur en jeu qu'il devient hors de sa scène se
 *  lisent par cet id. */
describe('projetSchema — un id de personnage ne se répète pas entre les scènes du projet', () => {
  it('le même personnage posé dans une seconde scène est refusé, à son entité, la première scène nommée', () => {
    const doc = structuredClone(paquetDeTest) as unknown as { scenes: { id: string; entities: Jouet[] }[] };
    expect(parserSousCatalogue(projetSchema, doc, catalogueDuProcessus()).success).toBe(true);
    const [a, b] = doc.scenes;
    const { dialogueId: _dialogueDeSaScene, ...personnage } = structuredClone(garanti(a.entities.find((e) => e.kind === 'personnage'), 'personnage', 'paquet de test'));
    b.entities.push(personnage);
    expect(fautes(doc)).toEqual(['scène « scene-de-test-b » › entité « adversaire-de-test » :: « adversaire-de-test » dupliqué : « id » identifie le personnage dans toute la campagne, la scène « scene-de-test-a » le porte déjà.']);
  });

  it('un personnage qui prend le préfixe d’un id de héros est refusé, pour chaque fabrique de héros', () => {
    const forges = [idDuGenre(GENRE_DU_HEROS, 1), `${PREFIXE_DU_PRETIRE}de-fixture`];
    for (const id of forges) {
      const doc = structuredClone(paquetDeTest) as unknown as { scenes: { id: string; entities: Jouet[] }[] };
      const personnage = garanti(doc.scenes[0].entities.find((e) => e.kind === 'personnage'), 'personnage', 'paquet de test');
      personnage.id = id;
      expect(fautes(doc).filter((f) => f.includes('préfixe l’id d’un héros')), id).toHaveLength(1);
    }
  });
});

/**
 * CARDINAL de la grille (#1789) — `tiles` et `height` sont des tableaux PARALLÈLES
 * aplatis indexés `y·w+x` : l'un d'eux plus court que `w×h` rendrait des trous au MÊME index.
 * `tileAt` (`noyau/monde/scene.ts`) ne porte AUCUN repli de tuile ; c'est cette porte qui le permet.
 */
describe('sceneSchema — chaque tableau parallèle d’une couche porte EXACTEMENT `w×h` entrées', () => {
  const pleine = (n: number, t = 'sol') => Array.from({ length: n }, () => t);
  const avecCouches = (layers: Jouet[]): Jouet => projet({ scenes: [sceneMinimale({ layers })] });

  it('une couche AMPUTÉE est refusée, le LIEU nommant la scène et l’étage, le message la longueur et l’attendu', () => {
    expect(fautes(avecCouches([{ z: 0, tiles: pleine(15) }]))).toEqual([
      'scène « scene-1 » › couches « 0 » › cases :: `tiles` porte 15 entrée(s) pour une grille 4×4 — il en faut EXACTEMENT 16',
    ]);
  });

  it('une couche TROP LONGUE est refusée de la même façon, et l’étage fautif est celui qui est nommé', () => {
    expect(fautes(avecCouches([{ z: 0, tiles: pleine(16) }, { z: 1, tiles: pleine(17, 'vide') }]))).toEqual([
      'scène « scene-1 » › couches « 1 » › cases :: `tiles` porte 17 entrée(s) pour une grille 4×4 — il en faut EXACTEMENT 16',
    ]);
  });

  it('`height` amputé est refusé en NOMMANT `height` — même index, même trou silencieux (`heightAt` replierait à 0 m)', () => {
    expect(fautes(avecCouches([{ z: 0, tiles: pleine(16), height: Array.from({ length: 15 }, () => 0) }]))).toEqual([
      'scène « scene-1 » › couches « 0 » › hauteurs :: `height` porte 15 entrée(s) pour une grille 4×4 — il en faut EXACTEMENT 16',
    ]);
  });

  it('un étage pose ses planchers à leur cote : un plancher d’une couche haute sans hauteur au-dessus du sol est refusé, ses cases nommées (MyEdO/game#6515)', () => {
    const etage = (cote: number) => ({ z: 1, tiles: ['sol', ...pleine(15, 'vide')], height: [cote, ...Array<number>(15).fill(0)] });
    expect(fautes(avecCouches([{ z: 0, tiles: pleine(16) }, etage(0)]))).toEqual([
      'scène « scene-1 » › couches « 1 » › hauteurs :: la couche 1 pose 1 plancher(s) sans cote au-dessus du sol, dont (0, 0) : un étage porte la hauteur de son plancher',
    ]);
    expect(parserSousCatalogue(projetSchema, avecCouches([{ z: 0, tiles: pleine(16) }, etage(3)]), catalogueDuProcessus()).success).toBe(true);
  });

  it('les couches EXACTES passent, et une scène sans couche du tout n’invente rien', () => {
    expect(parserSousCatalogue(projetSchema, avecCouches([{ z: 0, tiles: pleine(16) }, { z: 1, tiles: pleine(16, 'vide') }]), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(projetSchema, projet({ scenes: [sceneMinimale()] }), catalogueDuProcessus()).success).toBe(true);
  });

  it('le paquet de test traverse : chacune de ses couches porte `w×h` cases, une case retirée le refuse', () => {
    const doc = structuredClone(paquetDeTest) as unknown as { scenes: { dimensions: { w: number; h: number }; layers: { tiles: string[] }[] }[] };
    for (const { dimensions, layers } of doc.scenes) expect(layers.map((c) => c.tiles.length)).toEqual(layers.map(() => dimensions.w * dimensions.h));
    expect(parserSousCatalogue(projetSchema, doc, catalogueDuProcessus()).success).toBe(true);
    doc.scenes[1].layers[0].tiles.pop();
    expect(fautes(doc)).toEqual(['scène « scene-de-test-b » › couches « 0 » › cases :: `tiles` porte 15 entrée(s) pour une grille 4×4 — il en faut EXACTEMENT 16']);
  });
});

describe('projetSchema — les quatre sémantiques du seam, chacune NOMMÉE', () => {
  it('(a) `activeAxes` référence un axe inconnu de axes.json → rouge nommant l\'index et l\'id', () => {
    expect(fautes(projet({ activeAxes: ['negoce', 'plongee-sous-marine'] }))).toEqual([
      'Axes actifs 2 :: « plongee-sous-marine » est absent du catalogue des axes (axes.json).',
    ]);
  });

  it('(b) `indice.affaireId` orphelin → rouge nommant le chemin et l\'affaire manquante', () => {
    const narratif = {
      affaires: [{ id: 'affaire-a', titre: 'Le Marché noir' }],
      indices: [{ id: 'indice-1', affaireId: 'affaire-fantome', kind: 'indice', titre: 'x', stades: [{ id: 's1', prose: '' }] }],
      presetsPnj: [],
      objets: [],
      documents: [],
      etats: [],
      ambitions: [],
      origines: [],
      clotures: [],
    };
    expect(fautes(projet({ narratif }))).toEqual([
      'Bloc narratif › indice « indice-1 » › affaire :: affaire inconnue « affaire-fantome » (narratif.affaires).',
    ]);
  });

  it('(b bis) un id de preset qui COLLISIONNE avec la règle globale → rouge nommé', () => {
    const narratif = {
      affaires: [],
      indices: [],
      presetsPnj: [{ id: 'gobelin', base: { id: 'gobelin' } }],
      objets: [],
      documents: [],
      etats: [],
      ambitions: [],
      origines: [],
      clotures: [],
    };
    expect(fautes(projet({ narratif }))).toEqual([
      'Bloc narratif › PNJ « gobelin » › identifiant :: l\'id de preset PNJ « gobelin » collisionne avec un id de la règle globale (créature, possession, véhicule ou structure).',
    ]);
  });

  it('(b ter) un preset sans base ni profil → rouge nommé (contrat de `presetPnjSchema`)', () => {
    const narratif = { affaires: [], indices: [], presetsPnj: [{ id: 'le-borgne' }], objets: [], documents: [], etats: [], ambitions: [], origines: [], clotures: [] };
    expect(fautes(projet({ narratif }))).toEqual([
      'Bloc narratif › PNJ « le-borgne » :: ni base ni profil (au moins l\'un des deux est requis).',
    ]);
  });

  it('(c) `entity.presetId` sans preset déclaré → rouge nommant la scène ET l\'entité', () => {
    const scenes = [sceneMinimale({ entities: [{ id: 'pnj-1', kind: 'personnage', pos: { x: 1, y: 1 }, presetId: 'le-borgne' }] })];
    expect(fautes(projet({ scenes }))).toEqual([
      'scène « scene-1 » › entité « pnj-1 » › profil précomposé :: preset de PNJ inconnu « le-borgne » (narratif.presetsPnj).',
    ]);
  });

  it('(c bis) le MÊME `presetId`, déclaré au narratif, est VALIDE', () => {
    const scenes = [sceneMinimale({ entities: [{ id: 'pnj-1', kind: 'personnage', pos: { x: 1, y: 1 }, presetId: 'le-borgne' }] })];
    const narratif = {
      affaires: [],
      indices: [],
      presetsPnj: [{ id: 'le-borgne', profil: { char: { 'capacite-de-combat': 40 }, traits: [] } }],
      objets: [],
      documents: [],
      etats: [],
      ambitions: [],
      origines: [],
      clotures: [],
    };
    expect(parserSousCatalogue(projetSchema, projet({ scenes, narratif }), catalogueDuProcessus()).success).toBe(true);
  });

  it('(d) identité PLATE : `label` vide → rouge nommant le champ à la RACINE', () => {
    // `.min(1)` vient de l'ENVELOPPE (`grammaire/document.ts`) depuis #1552 : le libellé d'un document
    // n'est jamais la chaîne vide, et c'est vrai des 122 defs, pas du seul projet.
    expect(fautes(projet({ label: '' }))).toEqual([
      expect.stringMatching(/^Nom :: /),
    ]);
  });

  it('(d bis) identité REQUISE : chaque champ du trio AMPUTÉ est rouge, NOMMÉ', () => {
    // #1552 : `id` et `label` viennent de l'enveloppe,
    // `versionContenu` du document : les trois se mesurent PAR AMPUTATION, jamais par un refine.
    for (const cle of ['id', 'label', 'versionContenu']) {
      expect(fautes(sans(cle)), `« ${cle} » amputé doit être rouge et NOMMÉ`).toEqual([
        expect.stringMatching(new RegExp(`^${({ id: "Identifiant", label: "Nom", versionContenu: "Version de contenu", type: "Type de document" } as Record<string, string>)[cle]} :: `)),
      ]);
    }
    // Les ACCESSOIRES, eux, restent facultatifs — sur un document par ailleurs identifié.
    for (const accessoire of [{ icon: 'scenario/village' }, { desc: 'Une prose.' }, { auteur: 'Une autrice' }]) {
      const nom = Object.keys(accessoire)[0];
      expect(parserSousCatalogue(projetSchema, projet(accessoire), catalogueDuProcessus()).success, `« ${nom} » est un accessoire, jamais une exigence`).toBe(true);
    }
  });

  it('(e) le document DOIT s’annoncer : `type: \'projet\'`, et chaque scène EMBARQUÉE aussi (#1552)', () => {
    expect(fautesCodees(sans('type'))).toEqual(['type :: invalid_value ["projet"]']);
    const { type: _muette, ...sceneMuette } = sceneMinimale();
    expect(fautesCodees(projet({ scenes: [sceneMuette] }))).toEqual([
      'scenes.0.type :: invalid_value ["scene"]',
    ]);
  });

  it('(f) PROVENANCE : ni `source` ni `maison` → rouge ; l’une des deux suffit', () => {
    // Refine de FABRIQUE (`grammaire/document.ts`) : une campagne sans folio n'est pas interdite,
    // elle doit DIRE pourquoi.
    expect(fautes(sans('maison'))).toEqual([expect.stringMatching(/^Source :: /)]);
    const avecSource = { ...sans('maison'), source: { book: 'ennemi-dans-l-ombre', page: 12 } };
    expect(parserSousCatalogue(projetSchema, avecSource, catalogueDuProcessus()).success).toBe(true);
  });

  it('(d ter) la poche `meta` et le `version` RACINE sont REFUSÉS par le SCEAU de l’enveloppe plate', () => {
    // `projetSchema` est le seul contrôle de forme de `parseProject` (#2404) : le sceau nomme la clé
    // d'un autre format à la porte.
    expect(fautes(projet({ version: 1 })).join(' ')).toMatch(/version/);
    expect(fautes(projet({ meta: { id: 'c', label: 'C', version: 1 } })).join(' ')).toMatch(/meta/);
  });
});

/**
 * ANCRAGE au paquet de test du commun (`src/scenes/fixtures/paquet-de-test.json`). Le projet-JOUET
 * ci-dessus prouve la forme ; ici un document complet (scènes, carte, narratif) traverse la porte, et
 * chaque refus est APPARIÉ à son acceptation — un rouge ne prouve rien s'il ne se distingue pas d'un
 * vert. Les FK (`activeAxes` vers `axes.json`, `presetId` intra-document) exigent des ids qui EXISTENT.
 */
describe('projetSchema — le paquet de test, ses FK et son enveloppe (sondes du juge #1552)', () => {
  const complet = () => versDisque(JSON.parse(JSON.stringify(paquetDeTest))) as Jouet;
  const ok = (doc: Jouet) => parserSousCatalogue(projetSchema, doc, catalogueDuProcessus()).success;
  const sansCle = (cle: string) => { const d = complet(); delete d[cle]; return d; };

  it('le paquet de test PARSE tel quel — et le handle déclare bien ce qu’il dit déclarer', () => {
    expect(ok(complet())).toBe(true);
    expect(projetDoc.type).toBe('projet');
    expect(projetDoc.famille).toBe('config');
  });

  it('FK `activeAxes` → axes.json : ids RÉELS acceptés (et la liste vide/absente aussi), inconnu REFUSÉ au CHEMIN', () => {
    expect(ok({ ...complet(), activeAxes: ['melee', 'tir'] }), 'axes réels refusés').toBe(true);
    expect(ok({ ...complet(), activeAxes: [] }), 'liste vide = socle de base').toBe(true);
    expect(ok(sansCle('activeAxes')), 'absente = socle de base').toBe(true);
    expect(fautes({ ...complet(), activeAxes: ['axe-qui-nexiste-pas'] })).toEqual([
      'Axes actifs 1 :: « axe-qui-nexiste-pas » est absent du catalogue des axes (axes.json).',
    ]);
    // Un id qui n'est pas un AXE (c'est une compétence) est refusé comme un id inventé : la FK vise
    // `axes.json`, pas « un id connu quelque part ».
    expect(ok({ ...complet(), activeAxes: ['courage'] })).toBe(false);
  });

  it('FK intra-document `presetId` → narratif.presetsPnj : preset DÉCLARÉ accepté, fantôme REFUSÉ au CHEMIN', () => {
    const avecPreset = (presetId: string, declare: boolean): Jouet => {
      const d = complet();
      const scenes = d.scenes as Record<string, unknown>[];
      const entites = (scenes[0].entities as Record<string, unknown>[]);
      scenes[0] = { ...scenes[0], entities: [...entites, { id: 'pnj-du-preset', kind: 'personnage', pos: { x: 3, y: 3 }, presetId }] };
      const narratif = d.narratif as { presetsPnj: unknown[] };
      if (declare) narratif.presetsPnj = [...narratif.presetsPnj, { id: presetId, profil: { char: { 'capacite-de-combat': 40 }, traits: [] } }];
      return { ...d, scenes };
    };
    expect(ok(avecPreset('preset-temoin', true)), 'preset DÉCLARÉ refusé').toBe(true);
    expect(fautes(avecPreset('preset-fantome', false))).toEqual([
      expect.stringMatching(/^scène « [^»]+ » › entité « [^»]+ » › profil précomposé :: preset de PNJ inconnu « preset-fantome »/),
    ]);
  });

  it('ENVELOPPE sur le paquet de test : chaque clé d’identité amputée est rouge, NOMMÉE', () => {
    for (const cle of ['id', 'label', 'versionContenu', 'type']) {
      expect(fautes(sansCle(cle)), `« ${cle} » amputé`).toEqual([expect.stringMatching(new RegExp(`^${({ id: "Identifiant", label: "Nom", versionContenu: "Version de contenu", type: "Type de document" } as Record<string, string>)[cle]} :: `))]);
    }
    expect(fautes({ ...complet(), label: '' })).toEqual([expect.stringMatching(/^Nom :: /)]);
    expect(fautesCodees({ ...complet(), type: 'scene' })).toEqual(['type :: invalid_value ["projet"]']);
  });

  it('PROVENANCE : le paquet de test se dit maison ; sans provenance c’est rouge, les DEUX ensemble aussi', () => {
    expect(complet().maison, 'le paquet de test se dit maison à sa racine').toBeTruthy();
    expect(fautes(sansCle('maison'))).toEqual([expect.stringMatching(/^Source :: /)]);
    expect(ok({ ...sansCle('maison'), source: { book: 'ennemi-dans-l-ombre', page: 12 } })).toBe(true);
    expect(ok({ ...complet(), source: { book: 'ennemi-dans-l-ombre', page: 12 } })).toBe(false);
  });

  it('SCEAU sur le paquet de test : un numéro de forme d’un autre format, clé inconnue et scène muette sont refusés', () => {
    expect(fautesCodees({ ...complet(), schema: 18 })).toEqual([' :: unrecognized_keys ["schema"]']);
    // Chemin VIDE : la clé inconnue est rapportée à la RACINE du document.
    expect(fautesCodees({ ...complet(), champInconnu: 1 })).toEqual([' :: unrecognized_keys ["champInconnu"]']);
    const d = complet();
    const [premiere, ...suivantes] = d.scenes as Jouet[];
    const { type: _muette, ...sceneMuette } = premiere;
    expect(fautesCodees({ ...d, scenes: [sceneMuette, ...suivantes] })).toEqual(['scenes.0.type :: invalid_value ["scene"]']);
  });
});

describe('narratifSchema — un id VIDE est refusé dans les QUATRE registres, chemin nommé', () => {
  const narratif = (over: Jouet = {}): Jouet => ({ ...emptyNarratif(), ...over });
  const indice = (over: Jouet = {}): Jouet => ({ id: 'indice-1', affaireId: 'affaire-a', kind: 'indice', titre: 'x', stades: [{ id: 'stade-1', prose: '' }], ...over });

  it('affaire : `id` vide', () => {
    expect(fautes(narratif({ affaires: [{ id: '', titre: 'Le Marché noir' }] }), narratifSchema)).toEqual([
      'affaires 1 › identifiant :: id vide.',
    ]);
  });

  it('indice : `id` vide', () => {
    const doc = narratif({ affaires: [{ id: 'affaire-a', titre: 'x' }], indices: [indice({ id: '' })] });
    expect(fautes(doc, narratifSchema)).toEqual(['indice 1 › identifiant :: id vide.']);
  });

  it('stade d\'indice : `id` vide', () => {
    const doc = narratif({ affaires: [{ id: 'affaire-a', titre: 'x' }], indices: [indice({ stades: [{ id: '', prose: '' }] })] });
    expect(fautes(doc, narratifSchema)).toEqual(['indice « indice-1 » › stade 1 › identifiant :: id vide.']);
  });

  it('preset PNJ : `id` vide', () => {
    expect(fautes(narratif({ presetsPnj: [{ id: '', base: { id: 'gobelin' } }] }), narratifSchema)).toEqual([
      'PNJ 1 › identifiant :: id vide.',
    ]);
  });

  it('objet : `id` vide', () => {
    expect(fautes(narratif({ objets: [{ ...objetDeCampagne({}, CAT), id: '' }] }), narratifSchema)).toEqual([
      'objets 1 › Identifiant :: Trop petit : chaîne de caractères doit avoir >=1 caractères',
    ]);
  });
});

/**
 * `couvre` (#2290, `couvreSchema` de `./communs.ts`) — le lien d'un élément du paquet vers les entrées de
 * fiche de dossier de chapitre, posé sur CHAQUE porteur du projet : une liste d'identifiants globaux
 * `ID_D_ENTREE` (`src/data/schemas/source/dossier.ts`), sans doublon, refusée au chemin du porteur.
 */
describe('`couvre` (#2290) — sur chaque porteur du projet', () => {
  const FLOW = { kind: 'sequence', etapes: [] };
  const lieu = (id: string, over: Jouet = {}): Jouet => ({ id, label: id, pos: { x: 1, y: 2 }, scene: { id: 'scene-1' }, ...over });
  const carte = (over: { place?: Jouet; route?: Jouet }): Jouet => ({
    worldMap: {
      id: 'carte',
      label: 'Le monde',
      places: [lieu('lieu-1', over.place), lieu('lieu-2')],
      routes: [{ id: 'route-1', a: { id: 'lieu-1' }, b: { id: 'lieu-2' }, km: 10, modes: ['pied'], ...over.route }],
    },
  });
  const PORTEURS: Record<string, (couvre: unknown) => Jouet> = {
    scène: (couvre) => projet({ scenes: [sceneMinimale({ couvre })] }),
    entité: (couvre) => projet({ scenes: [sceneMinimale({ entities: [{ id: 'coffre', kind: 'prop', pos: { x: 1, y: 1 }, decor: { id: 'coffre' }, couvre }] })] }),
    déclencheur: (couvre) => projet({ scenes: [sceneMinimale({ triggers: [{ id: 'trig-1', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: FLOW, couvre }] })] }),
    dialogue: (couvre) => projet({ scenes: [sceneMinimale({ dialogues: [{ id: 'dlg-1', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Bonjour.', choix: [] }], couvre }] })] }),
    rencontre: (couvre) => projet({ scenes: [sceneMinimale({ encounters: [{ id: 'enc-1', couvre }] })] }),
    'zone d’effet': (couvre) => projet({ scenes: [sceneMinimale({ effectZones: [{ id: 'zone-1', label: 'Cour', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 1 }, couvre }] })] }),
    'lieu de carte': (couvre) => projet(carte({ place: { couvre } })),
    'route de carte': (couvre) => projet(carte({ route: { couvre } })),
  };

  for (const [nom, doc] of Object.entries(PORTEURS)) {
    it(`${nom} : des identifiants globaux passent ; hors format, puis en double, refusés au chemin`, () => {
      const ok = parserSousCatalogue(projetSchema, doc(['EDO-01#b3', 'EDO-02#pnj1']), catalogueDuProcessus());
      expect(ok.success, ok.success ? '' : JSON.stringify(ok.error.issues.slice(0, 3))).toBe(true);
      expect(fautes(doc(['EDO-01-b3']))).toEqual([expect.stringMatching(/entrées couvertes « EDO-01-b3 » :: entrée de fiche : « <ABBR>-<NN>#<id> » attendu\.$/)]);
      expect(fautes(doc(['EDO-01#b3', 'EDO-01#b3']))).toEqual([expect.stringMatching(/entrées couvertes « EDO-01#b3 » :: « EDO-01#b3 » dupliqué : « entrée de fiche » identifie l’élément dans sa liste, il y est unique\.$/)]);
    });
  }
});
