import { flowFromEffects, testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { describe, it, expect } from 'vitest';
import { validateScene } from './validateScene';
import { emptyNarratif } from './monde/campaignNarratif';
import { enjeuParle } from '../data/schemas/catalogue/enjeux';
import { matieresDuCatalogue } from '../data/schemas/catalogue/matieres';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { type Scene } from './monde/scene';
import { perimeterWallSegs } from './sceneEdit.testkit';
import { METRES_PER_LEVEL } from './monde/relief';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { PERSONNAGE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { base, CAT, msgs } from './validateScene.testkit';

describe('validateScene', () => {
  it('le verdict de l’éditeur suit les objets de campagne, y compris quand seul le narratif change', () => {
    const objet = objetDeCampagne({ id: 'hache-du-projet', shape: { id: 'hache' }, formChoices: ['hache'] }, CAT);
    const narratif = { ...emptyNarratif(), objets: [objet] };
    const s = base();
    s.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 1, y: 1 },
      appearance: { apparencesObjets: { [objet.id]: { id: 'hache_naine' } } } });
    const erreurs = (n: typeof narratif) => validateScene([s], undefined, n, CAT).filter((w) => w.level === 'error');
    expect(erreurs(narratif)).toEqual([]);
    const change = erreurs({ ...narratif, objets: [{ ...objet, shape: { id: 'epee' }, formChoices: ['epee'] }] });
    expect(change.some((w) => w.message.includes(objet.id) && w.message.includes('hache_naine'))).toBe(true);
  });
  it('avec un narratif, un objet donné ni au catalogue ni dans la campagne est refusé, à son lieu', () => {
    const narratif = { ...emptyNarratif(), objets: [objetDeCampagne({}, CAT)] };
    const s = base();
    s.entities.push({ id: 'coffre', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 2, y: 2 },
      usable: { actions: [{ id: 'ouvrir', label: 'Ouvrir', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'giveTrapping', objet: { id: 'objet-fantome' } }] } } }] } });
    expect(validateScene([s], undefined, narratif, CAT).filter((w) => w.level === 'error').map((w) => `${w.scope}/${w.refId} :: ${w.message}`)).toEqual([
      'entity/coffre :: entité « coffre » › utilisable › actions « Ouvrir » › effet Effets mécaniques › opérations 1 › objet › identifiant : « objet-fantome » est absent du catalogue des objets de la campagne (collection « narratif.objets » du document).',
    ]);
  });
  it('scène propre = 0 avertissement', () => {
    expect(validateScene([base()], undefined, undefined, CAT)).toEqual([]);
  });

  /** L'espèce d'apparence est jugée au schéma (`especeDApparenceSchema`, `grammaire/valeurs/objets.ts`). */
  it('apparence : espèce hors domaine → erreur nominative ; les deux catalogues du domaine passent', () => {
    const avec = (appearance: object) => {
      const s = base();
      s.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 1, y: 1 }, appearance });
      return msgs(validateScene([s], undefined, undefined, CAT).filter((x) => x.scope === 'entity' && x.refId === 'pnj' && x.level === 'error'));
    };
    for (const faute of ['zorglub', 'rat-geants'])
      expect(avec({ species: faute })).toEqual([`entité « pnj » › apparence › espèce : espèce « ${faute} » inconnue : ni espèce jouable, ni espèce du plan de bestiaire (planDeBestiaire.json).`]);
    for (const ok of [{ species: 'humains-reiklander' }, { species: 'amibe' }, { species: 'goule' }, { species: 'sangsue-geante' }])
      expect(avec(ok), JSON.stringify(ok)).toEqual([]);
  });

  /** Les Traits d'une entité — profil d'auteur et optionnels choisis (`LDB 76 l.45`) — passent la porte du
   *  schéma de scène : l'éditeur nomme un id de Trait fantôme et un Degré de Corruption donné en libellé. */
  it('Traits d’entité : un id fantôme et un `arg` hors registre sont refusés, nommés, au profil comme aux optionnels', () => {
    const erreurs = (entite: object) => {
      const s = base();
      s.entities.push({ id: 'pnj', kind: 'personnage', pos: { x: 1, y: 1 }, ...entite } as Scene['entities'][number]);
      return msgs(validateScene([s], undefined, undefined, CAT).filter((x) => x.scope === 'entity' && x.refId === 'pnj' && x.level === 'error')).join('\n');
    };
    const statblock = (traits: object[]) => ({ statblock: { type: 'statblock', label: 'Mutant', char: {}, traits } });
    expect(erreurs(statblock([{ id: 'trait-fantome' }]))).toMatch(/trait-fantome.*traits\.json/);
    expect(erreurs({ creature: { id: PERSONNAGE_DE_SCENE }, combat: { optionals: [{ id: 'trait-fantome' }] } })).toMatch(/trait-fantome.*traits\.json/);
    expect(erreurs(statblock([{ id: 'corruption', arg: 'Mineure' }]))).toMatch(/« Mineure »/);
    expect(erreurs({ creature: { id: PERSONNAGE_DE_SCENE }, combat: { optionals: [{ id: 'corruption', arg: 'Mineure' }] } })).toMatch(/« Mineure »/);
    expect(erreurs({ creature: { id: PERSONNAGE_DE_SCENE }, ...statblock([{ id: 'corruption', arg: 'mineure' }]), combat: { optionals: [{ id: 'corruption', arg: 'majeure' }] } })).toBe('');
  });

  it("dialogueId d'entité inexistant → erreur", () => {
    const s = base();
    s.entities.push({ id: 'e-0', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 1, y: 1 }, dialogueId: { id: 'manque' } });
    const w = validateScene([s], undefined, undefined, CAT);
    expect(w.some((x) => x.scope === 'entity' && x.refId === 'e-0' && /« manque » est absent du catalogue des dialogues de la scène/.test(x.message))).toBe(true);
  });

  /**
   * CAP CARDINAL d'un décor VOLUMIQUE (#1680 ligne 3) : sa recette tourne là où son empreinte solide ne
   * tourne pas (#1509). L'émetteur du rendu lève sur une diagonale — c'est ici que
   * l'auteur l'apprend, AVANT le rendu. La règle est celle du CATALOGUE (`refEstVolumique`) : le même
   * cap sur un décor billboard reste licite.
   */
  it('décor VOLUMIQUE au cap diagonal → erreur nominative ; un décor hors catalogue n’en reçoit pas d’orientation', () => {
    const s = base();
    s.entities.push({ id: 'table', kind: 'prop', pos: { x: 1, y: 1 }, decor: { id: 'table-ronde-4-tabourets' }, facing: 'NE' });
    const w = validateScene([s], undefined, undefined, CAT).filter((x) => x.scope === 'entity' && x.refId === 'table' && x.level === 'error');
    expect(msgs(w)).toEqual(['entité « table » › orientation : décor volumique « table-ronde-4-tabourets » au cap NE — un décor volumique ne prend qu\'un cap cardinal (N/E/S/O)']);

    const cardinal = base();
    cardinal.entities.push({ id: 'table', kind: 'prop', pos: { x: 1, y: 1 }, decor: { id: 'table-ronde-4-tabourets' }, facing: 'E' });
    expect(validateScene([cardinal], undefined, undefined, CAT)).toEqual([]);

    const billboard = base();
    billboard.entities.push({ id: 'brasero-1', kind: 'prop', pos: { x: 1, y: 1 }, decor: { id: 'decor-hors-catalogue' }, facing: 'NE' });
    expect(msgs(validateScene([billboard], undefined, undefined, CAT)).filter((m) => /orientation/.test(m))).toEqual([]);
  });

  it('entité sur un étage inexistant → avertissement', () => {
    const s = base(); // un seul niveau z=0
    s.entities.push({ id: 'e-z', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 1, y: 1 }, z: 2 });
    expect(msgs(validateScene([s], undefined, undefined, CAT)).some((m) => /étage 2 inexistant/.test(m))).toBe(true);
  });

  it('effet transition vers scène inconnue → erreur', () => {
    const s = base();
    s.triggers.push({ id: 't-0', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'transition', scene: { id: 'nope' } }]) });
    expect(msgs(validateScene([s], undefined, undefined, CAT)).some((m) => /scène inexistante/.test(m))).toBe(true);
  });

  it('trigger hors carte → avertissement', () => {
    const s = base();
    s.triggers.push({ id: 't-1', rect: { x: 4, y: 4, w: 3, h: 3 }, flow: flowFromEffects([]) });
    expect(msgs(validateScene([s], undefined, undefined, CAT)).some((m) => /déborde/.test(m))).toBe(true);
  });

  it('ids dupliqués → erreur', () => {
    const s = base();
    s.entities.push({ id: 'dup', kind: 'prop', pos: { x: 0, y: 0 } }, { id: 'dup', kind: 'prop', pos: { x: 1, y: 1 } });
    expect(msgs(validateScene([s], undefined, undefined, CAT)).some((m) => /dupliqué/.test(m))).toBe(true);
  });

  it('ids de zones d’effet dupliqués → erreur', () => {
    const s = base();
    s.effectZones = [
      { id: 'zone', label: 'Une', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 1 } },
      { id: 'zone', label: 'Deux', area: { kind: 'rect', x: 1, y: 0, w: 1, h: 1 } },
    ];
    expect(validateScene([s], undefined, undefined, CAT).some((w) => w.scope === 'scene' && w.refId === 'zone' && /dupliqué/.test(w.message))).toBe(true);
  });

  it.each([
    ['masse hors carte', { footprint: [{ x: 4, y: 4, w: 3, h: 3 }] }],
    ['masse sans partie', { footprint: [] }],
  ])('architecture : refuse %s', (_label, patch) => {
    const s = base();
    s.effectZones = [{ id: 'salle', label: 'Salle', presentation: 'interior', z: 0, area: { kind: 'rect', x: 0, y: 0, w: 2, h: 2 } }];
    s.architecture = [{
      id: 'corps', style: { id: 'maison' },
      storeys: [{ id: 'z0', z: 0, parts: [{ id: 'nef', foot: { x: 1, y: 1, w: 2, h: 2 } }], roomZoneIds: ['salle'] }],
      facades: [],
      masses: [{ id: 'toit', z: 0, footprint: [{ x: 1, y: 1, w: 2, h: 2 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 42, material: { id: 'tuile' } }],
    }];
    Object.assign(s.architecture[0].masses[0], patch);
    expect(validateScene([s], undefined, undefined, CAT).some((w) => w.scope === 'architecture' && w.level === 'error')).toBe(true);
  });

  /** Une masse de toit ne se coiffe que d'un matériau que la DONNÉE déclare couvrant
   *  (`materials.json` domaine `roof`, champ `couverture`) : le pseudo-matériau de plan vu du dessus n'en est pas
   *  un, et un id inconnu non plus. Les couvertures admises sont LUES au catalogue, jamais récitées. */
  const massesToit = (materiau: string): Scene => {
    const s = base();
    s.effectZones = [{ id: 'salle', label: 'Salle', presentation: 'interior', z: 0, area: { kind: 'rect', x: 0, y: 0, w: 2, h: 2 } }];
    s.architecture = [{
      id: 'corps', style: { id: 'maison' },
      storeys: [{ id: 'z0', z: 0, parts: [{ id: 'nef', foot: { x: 1, y: 1, w: 2, h: 2 } }], roomZoneIds: ['salle'] }],
      facades: [],
      masses: [{ id: 'toit', z: 0, footprint: [{ x: 1, y: 1, w: 2, h: 2 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 42, material: { id: materiau } }],
    }];
    return s;
  };
  const erreursDeToit = (materiau: string) =>
    validateScene([massesToit(materiau)], undefined, undefined, CAT).filter((w) => w.scope === 'architecture' && w.refId === 'toit' && w.level === 'error');

  it('architecture : un appentis de cour exige une cour, sur une masse comme sur la toiture d’un corps (#6530)', () => {
    const deCour = (footprint: { x: number; y: number; w: number; h: number }[], toiture?: boolean): Scene => {
      const s = massesToit('tuile');
      s.dimensions = { w: 8, h: 8 };
      s.layers = [{ z: 0, tiles: new Array<string>(64).fill('herbe') }];
      s.effectZones = [];
      s.walls = perimeterWallSegs([{ x: 1, y: 1, w: 5, h: 5 }]);
      const corps = s.architecture![0];
      corps.storeys = [{ id: 'z0', z: 0, parts: footprint.map((foot, i) => ({ id: `p${i}`, foot })), roomZoneIds: [] }];
      if (toiture) { corps.masses = []; corps.roofDefaults = { profilDuToit: 'shed', eaveSide: 'cour' }; }
      else corps.masses = [{ id: 'toit', z: 0, footprint, niveaux: 1, profilDuToit: 'shed', eaveSide: 'cour', pitchDeg: 30, material: { id: 'tuile' } }];
      return s;
    };
    const sansCour = (s: Scene) => validateScene([s], undefined, undefined, CAT).filter((w) => w.scope === 'architecture' && w.level === 'error' && /sans cour/.test(w.message)).map((w) => w.refId);
    const anneau = [{ x: 1, y: 1, w: 5, h: 1 }, { x: 1, y: 5, w: 5, h: 1 }, { x: 1, y: 2, w: 1, h: 3 }, { x: 5, y: 2, w: 1, h: 3 }];
    const enU = anneau.slice(1);
    expect(sansCour(deCour(anneau))).toEqual([]);
    expect(sansCour(deCour(enU))).toEqual(['toit']);
    expect(sansCour(deCour(anneau, true))).toEqual([]);
    expect(sansCour(deCour(enU, true))).toEqual(['corps']);
  });

  it('architecture : toute couverture DÉCLARÉE par la donnée est admise sur une masse', () => {
    const couvertures = matieresDuCatalogue('roof', CAT).filter((m) => m.couverture).map((m) => m.id);
    expect(couvertures.length).toBeGreaterThan(0);
    for (const id of couvertures) expect(erreursDeToit(id), id).toEqual([]);
  });

  it('architecture : un matériau SANS `couverture` (plan vu du dessus) est REFUSÉ, nommément', () => {
    const plan = matieresDuCatalogue('roof', CAT).find((m) => !m.couverture);
    expect(plan, 'le catalogue doit porter une entrée non couvrante pour que ce banc morde').toBeDefined();
    const erreurs = erreursDeToit(plan!.id);
    expect(erreurs).toHaveLength(1);
    expect(erreurs[0].message).toContain(plan!.id);
    expect(erreurs[0].message).toContain('couverture');
  });

  it('architecture : un id de matériau inconnu est refusé par la même porte', () => {
    const erreurs = erreursDeToit('materiau-fantome');
    expect(erreurs).toHaveLength(1);
    expect(erreurs[0].message).toContain('materiau-fantome');
  });

  it('architecture : un ÉTAGE référençant une zone d’un autre étage (au-dessus OU en-dessous) → erreur', () => {
    const s = base();
    s.layers.push({ z: 1, tiles: new Array(25).fill('vide') });
    s.effectZones = [
      { id: 'rez-de-chaussee', label: 'Salle', presentation: 'interior', z: 0, area: { kind: 'rect', x: 0, y: 0, w: 2, h: 2 } },
      { id: 'combles', label: 'Combles', presentation: 'interior', z: 1, area: { kind: 'rect', x: 0, y: 0, w: 2, h: 2 } },
    ];
    s.architecture = [{
      id: 'corps', style: { id: 'maison' },
      storeys: [
        { id: 'rez', z: 0, parts: [{ id: 'partie-rez', foot: { x: 1, y: 1, w: 2, h: 2 } }], roomZoneIds: ['combles'] },
        { id: 'etage', z: 1, parts: [{ id: 'partie-etage', foot: { x: 1, y: 1, w: 2, h: 2 } }], roomZoneIds: ['rez-de-chaussee'] },
      ],
      facades: [],
      masses: [],
    }];
    const w = validateScene([s], undefined, undefined, CAT);
    expect(w.some((x) => x.scope === 'architecture' && x.refId === 'rez' && x.level === 'error')).toBe(true);
    expect(w.some((x) => x.scope === 'architecture' && x.refId === 'etage' && x.level === 'error')).toBe(true);
  });

  it('architecture : un étage doit dominer celui du dessous d’une hauteur de mur (le relief, lui, reste libre)', () => {
    const s = base();
    s.layers.push({ z: 1, tiles: new Array(25).fill('sol') });
    s.architecture = [{
      id: 'corps', style: { id: 'maison' }, storeys: [], facades: [],
      masses: [{ id: 'toit', z: 1, footprint: [{ x: 1, y: 1, w: 2, h: 2 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 42, material: { id: 'tuile' } }],
    }];
    // Couche d'étage NON cotée : plancher, murs et toiture de l'étage retombent tous au rez.
    expect(validateScene([s], undefined, undefined, CAT).some((w) => w.scope === 'architecture' && w.refId === 'toit' && w.level === 'error' && /plancher/.test(w.message))).toBe(true);
    // Une scène validée est IMMUABLE (`memoByRefDeps`) : chaque cotation est une COPIE.
    const cotee = (hauteurs: Record<number, number>): Scene => ({
      ...s,
      layers: s.layers.map((layer) => (layer.z in hauteurs ? { ...layer, height: new Array(25).fill(hauteurs[layer.z]) } : layer)),
    });
    // CONTRE-ÉPREUVE : cotée au sommet des murs du rez, la même masse ne dit plus rien.
    expect(validateScene([cotee({ 1: METRES_PER_LEVEL })], undefined, undefined, CAT).filter((w) => w.scope === 'architecture')).toEqual([]);
    // RELIEF LIBRE : bâtiment sur une BUTTE — les deux couches montent ensemble, l'empilement tient.
    expect(validateScene([cotee({ 0: 6, 1: 6 + METRES_PER_LEVEL })], undefined, undefined, CAT).filter((w) => w.scope === 'architecture')).toEqual([]);
  });

  it('architecture : refuse ids dupliqués, arêtes invalides et valeurs de masse incohérentes', () => {
    const s = base();
    s.architecture = [{
      id: 'corps', style: { id: 'maison' },
      storeys: [
        { id: 'z', z: 0, parts: [{ id: 'p', foot: { x: 1, y: 1, w: 2, h: 2 } }, { id: 'p', foot: { x: 1, y: 1, w: 2, h: 2 } }], roomZoneIds: [] },
        { id: 'z', z: 0, parts: [], roomZoneIds: [] },
      ],
      facades: [{ id: 'f', z: 0, edges: [{ x: 5, y: 0, side: 'S' as never, z: 1 }], appearance: 'mur', features: [{ id: 'g', kind: 'gable', edge: { x: 5, y: 0, side: 'S' as never } }] }],
      masses: [{ id: 'r', z: 0, footprint: [{ x: 1, y: 1, w: 2, h: 2 }], niveaux: -1, profilDuToit: 'bad' as never, ridge: 'z' as never, pitchDeg: 0, material: { id: 'inconnu' } }],
    }, {
      id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [],
    }];
    const w = validateScene([s], undefined, undefined, CAT).filter((x) => x.scope === 'architecture' && x.level === 'error');
    expect(w.length).toBeGreaterThanOrEqual(10);
  });

  it.each([
    ['offset négatif', { offset: -0.1 }, /offset/],
    ['offset supérieur à 1', { offset: 1.1 }, /offset/],
    ['offset non fini', { offset: Number.NaN }, /décalage/],
    ['largeur nulle', { width: 0 }, /largeur/],
    ['largeur négative', { width: -1 }, /largeur/],
    ['largeur non finie', { width: Number.POSITIVE_INFINITY }, /largeur/],
  ])('architecture : refuse une feature avec %s', (_label, patch, champ) => {
    const s = base();
    s.architecture = [{
      id: 'corps', style: { id: 'maison' }, storeys: [], masses: [],
      facades: [{
        id: 'facade', z: 0, edges: [{ x: 2, y: 2, side: 'N' }], appearance: 'auberge-relais-imperiale',
        features: [{ id: 'feature', kind: 'gable', edge: { x: 2, y: 2, side: 'N' }, ...patch }],
      }],
    }];
    expect(validateScene([s], undefined, undefined, CAT).some((warning) =>
      warning.scope === 'architecture' && warning.refId === 'feature' && champ.test(warning.message))).toBe(true);
  });

  it('architecture : expose une cible d’éditeur stable pour partie, feature et masse invalides', () => {
    const s = base();
    s.architecture = [{
      id: 'corps',
      style: { id: 'maison' },
      storeys: [{
        id: 'z0',
        z: 0,
        parts: [{ id: 'partie', foot: { x: 7, y: 7, w: 2, h: 2 } }],
        roomZoneIds: [],
      }],
      facades: [{
        id: 'facade',
        z: 0,
        edges: [{ x: 2, y: 2, side: 'N' }],
        appearance: 'auberge-relais-imperiale',
        features: [{ id: 'feature', kind: 'gable', edge: { x: 2, y: 2, side: 'N' }, width: 0 }],
      }],
      masses: [{
        id: 'toiture',
        z: 0,
        footprint: [{ x: 7, y: 7, w: 2, h: 2 }],
        niveaux: 1,
        profilDuToit: 'gable',
        ridge: 'x',
        pitchDeg: 42,
        material: { id: 'tuile' },
      }],
    }];

    const warnings = validateScene([s], undefined, undefined, CAT);
    expect(warnings.find((warning) => warning.refId === 'partie')?.architectureRef).toEqual({
      type: 'architecturePart',
      bodyId: 'corps',
      storeyId: 'z0',
      id: 'partie',
    });
    expect(warnings.find((warning) => warning.refId === 'feature')?.architectureRef).toEqual({
      type: 'facadeSection',
      bodyId: 'corps',
      id: 'facade',
    });
    expect(warnings.find((warning) => warning.refId === 'toiture')?.architectureRef).toEqual({
      type: 'roofSection',
      bodyId: 'corps',
      id: 'toiture',
    });
  });

  it('architecture : rend navigables doublons de chaque famille et étage invalide', () => {
    const s = base();
    s.architecture = [{
      id: 'corps',
      style: { id: 'maison' },
      storeys: [
        {
          id: 'etage',
          z: 3,
          parts: [
            { id: 'partie', foot: { x: 0, y: 0, w: 1, h: 1 } },
            { id: 'partie', foot: { x: 1, y: 0, w: 1, h: 1 } },
          ],
          roomZoneIds: [],
        },
        { id: 'etage', z: 0, parts: [], roomZoneIds: [] },
      ],
      facades: [{
        id: 'facade',
        z: 0,
        edges: [{ x: 0, y: 0, side: 'N' }],
        appearance: 'mur',
        features: [
          { id: 'feature', kind: 'gable', edge: { x: 0, y: 0, side: 'N' } },
          { id: 'feature', kind: 'gable', edge: { x: 0, y: 0, side: 'N' } },
        ],
      }, {
        id: 'facade',
        z: 0,
        edges: [{ x: 1, y: 0, side: 'N' }],
        appearance: 'mur',
        features: [],
      }],
      masses: [{
        id: 'toiture',
        z: 0,
        footprint: [{ x: 0, y: 0, w: 1, h: 1 }],
        niveaux: 1,
        profilDuToit: 'gable',
        ridge: 'x',
        pitchDeg: 42,
        material: { id: 'tuile' },
      }, {
        id: 'toiture',
        z: 0,
        footprint: [{ x: 1, y: 0, w: 1, h: 1 }],
        niveaux: 1,
        profilDuToit: 'gable',
        ridge: 'x',
        pitchDeg: 42,
        material: { id: 'tuile' },
      }],
    }, {
      id: 'corps',
      style: { id: 'maison' },
      storeys: [],
      facades: [],
      masses: [],
    }];

    const warnings = validateScene([s], undefined, undefined, CAT).filter((warning) => warning.scope === 'architecture');
    expect(warnings.every((warning) => warning.architectureRef !== undefined)).toBe(true);
    expect(warnings.find((warning) => warning.refId === 'corps')?.architectureRef).toEqual({
      type: 'architectureBody',
      id: 'corps',
    });
    expect(warnings.find((warning) => warning.refId === 'etage' && warning.message.includes('dupliqué'))?.architectureRef).toEqual({
      type: 'architectureStorey',
      bodyId: 'corps',
      id: 'etage',
    });
    expect(warnings.find((warning) => warning.refId === 'etage' && warning.message.includes('inexistant'))?.architectureRef).toEqual({
      type: 'architectureStorey',
      bodyId: 'corps',
      id: 'etage',
    });
    expect(warnings.find((warning) => warning.refId === 'partie' && warning.message.includes('dupliqué'))?.architectureRef).toEqual({
      type: 'architecturePart',
      bodyId: 'corps',
      storeyId: 'etage',
      id: 'partie',
    });
    expect(warnings.find((warning) => warning.refId === 'facade' && warning.message.includes('dupliqué'))?.architectureRef).toEqual({
      type: 'facadeSection',
      bodyId: 'corps',
      id: 'facade',
    });
    expect(warnings.find((warning) => warning.refId === 'feature' && warning.message.includes('dupliqué'))?.architectureRef).toEqual({
      type: 'facadeSection',
      bodyId: 'corps',
      id: 'facade',
    });
    expect(warnings.find((warning) => warning.refId === 'toiture' && warning.message.includes('dupliqué'))?.architectureRef).toEqual({
      type: 'roofSection',
      bodyId: 'corps',
      id: 'toiture',
    });
  });

  it('effet imbriqué dans la branche RÉUSSITE d’un nœud Test est validé', () => {
    const s = base();
    s.triggers.push({
      id: 't-2',
      rect: { x: 0, y: 0, w: 1, h: 1 },
      flow: testFlow({ skill: { id: 'perception' }}, flowFromEffects([{ type: 'startDialogue', dialogue: { id: 'absent' } }]), EMPTY_FLOW),
    });
    expect(msgs(validateScene([s], undefined, undefined, CAT)).some((m) => m.includes('« absent » est absent du catalogue des dialogues de la scène'))).toBe(true);
  });

  it('une référence locale morte d’un effet : une faute, une seule erreur, celle du parse (#3606 M2d)', () => {
    const erreursSur = (id: string, effet: Effect) => {
      const s = base();
      s.triggers.push({ id: 't-mort', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([effet]) });
      return validateScene([s], undefined, undefined, CAT).filter((w) => w.level === 'error' && w.message.includes(`« ${id} »`)).map((w) => w.message);
    };
    expect(erreursSur('dlg-fantome', { type: 'startDialogue', dialogue: { id: 'dlg-fantome' } })).toEqual([expect.stringContaining('« dlg-fantome » est absent du catalogue des dialogues de la scène')]);
    expect(erreursSur('fantome', { type: 'medicalAid', acts: [{ act: 'blessures' }], entityId: { id: 'fantome' } })).toEqual([expect.stringContaining('« fantome » est absent du catalogue des personnages de la scène')]);
  });

  it('la rencontre d’un `startCombat`, d’un `startPursuit` ou d’une Scène de bataille rangée : absente de la scène, une seule erreur, celle du parse ; présente, aucune (#3606 M4a, #4234)', () => {
    const scene = (effet: Effect) => {
      const s = base();
      s.encounters = [{ id: 'enc-presente', members: [] }];
      s.triggers.push({ id: 't-rencontre', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([effet]) });
      return s;
    };
    const combat = (id: string): Effect => ({ type: 'startCombat', encounter: { id } });
    const poursuite = (id: string): Effect => ({ type: 'startPursuit', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: PERSONNAGE_DE_SCENE }], encounter: { id } });
    const bataille = (id: string): Effect => ({ type: 'startMassBattle', battle: { puissanceAlliee: 50, puissanceEnnemie: 50, sceneEncounters: { charge: { id } } } });
    const surRencontres = (s: Scene) => msgs(validateScene([s], undefined, undefined, CAT)).filter((m) => m.includes('catalogue des rencontres de la scène'));
    expect(surRencontres(scene(combat('enc-fantome')))).toEqual([expect.stringContaining('« enc-fantome » est absent du catalogue des rencontres de la scène')]);
    expect(surRencontres(scene(poursuite('enc-fantome')))).toEqual([expect.stringContaining('« enc-fantome » est absent du catalogue des rencontres de la scène')]);
    expect(msgs(validateScene([scene(combat('enc-fantome'))], undefined, undefined, CAT)).filter((m) => m.includes('« enc-fantome »'))).toHaveLength(1);
    expect(surRencontres(scene(combat('enc-presente')))).toEqual([]);
    expect(surRencontres(scene(poursuite('enc-presente')))).toEqual([]);
    expect(msgs(validateScene([scene(bataille('enc-fantome'))], undefined, undefined, CAT)).filter((m) => m.includes('« enc-fantome »'))).toEqual([expect.stringContaining('« enc-fantome » est absent du catalogue des rencontres de la scène')]);
    expect(surRencontres(scene(bataille('enc-presente')))).toEqual([]);
  });

  /**
   * ENJEU d'un Flow AUTHORÉ (#1117, arbitrage user 2026-08-12 / #1262) : « l'enjeu d'un Flow authoré
   * s'AUTHORE DANS LA SCÈNE — champ stake dans l'éditeur de Flow […] Le validateur de scène exige le
   * champ sur tout Flow qui LANCE un Test. » Ce que le jet met en jeu appartient au document : aucun
   * dataset app-owned ne peut le servir, et personne ne peut le deviner à sa place.
   */
  it('Test que jette l’interlocuteur : refusé hors d’une réponse de dialogue', () => {
    const s = base();
    const flow = testFlow({ skill: { id: 'perception' }, interlocuteur: true, stake: { authored: 'Se faire pincer' } }, EMPTY_FLOW, EMPTY_FLOW);
    s.triggers.push({ id: 't-garde', rect: { x: 0, y: 0, w: 1, h: 1 }, flow });
    s.dialogues.push({ id: 'papiers', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Vos papiers ?', choix: [{ id: 'presenter', label: 'Présenter', flow }] }] });
    expect(validateScene([s], undefined, undefined, CAT).filter((w) => /personne ne le jette/.test(w.message)).map((w) => [w.level, w.refId])).toEqual([['error', 't-garde']]);
  });

  it('nœud Test SANS enjeu → erreur ; avec enjeu authoré → aucune', () => {
    const s = base();
    s.triggers.push({
      id: 't-muet',
      rect: { x: 0, y: 0, w: 1, h: 1 },
      flow: testFlow({ skill: { id: 'perception' }, label: 'Guetter la ruelle' }, EMPTY_FLOW, EMPTY_FLOW),
    });
    const muet = validateScene([s], undefined, undefined, CAT);
    expect(muet.some((w) => w.level === 'error' && w.refId === 't-muet' && /sans enjeu/.test(w.message))).toBe(true);

    const dote = base();
    dote.triggers.push({
      id: 't-dote',
      rect: { x: 0, y: 0, w: 1, h: 1 },
      flow: testFlow(
        { skill: { id: 'perception' }, label: 'Guetter la ruelle', stake: { authored: 'Repérer le guet avant qu’il ne vous repère : sinon l’alarme est donnée.' } },
        EMPTY_FLOW, EMPTY_FLOW,
      ),
    });
    expect(validateScene([dote], undefined, undefined, CAT)).toEqual([]);
  });

  it('le jet d’un Flow d’INTERACTION d’entité est validé lui aussi (même porte)', () => {
    const s = base();
    s.entities.push({
      id: 'coffre', kind: 'prop', pos: { x: 1, y: 1 },
      usable: { actions: [{ id: 'crocheter', flow: testFlow({ skill: { id: 'crochetage' }, label: 'Crocheter' }, EMPTY_FLOW, EMPTY_FLOW) }] },
    });
    expect(validateScene([s], undefined, undefined, CAT).some((w) => w.level === 'error' && w.refId === 'coffre›crocheter' && /sans enjeu/.test(w.message))).toBe(true);
  });

  /**
   * G1 — le validateur juge l'enjeu au MÊME critère que le runtime (`enjeuParle`) : un enjeu authoré
   * BLANC est un enjeu absent. Un document de campagne est PORTABLE (édité hors app, à la main ou par
   * un outil tiers) : tester la seule présence laisserait passer `'   '`, que `resolveStake` refuse
   * ensuite d'afficher — l'authoring déclarerait bon ce qui casse au jeu.
   */
  it('enjeu authoré BLANC = enjeu absent (même critère que le runtime)', () => {
    const s = base();
    s.triggers.push({
      id: 't-blanc',
      rect: { x: 0, y: 0, w: 1, h: 1 },
      flow: testFlow({ skill: { id: 'perception' }, label: 'Guetter', stake: { authored: '   ' } }, EMPTY_FLOW, EMPTY_FLOW),
    });
    const w = validateScene([s], undefined, undefined, CAT).filter((x) => x.level === 'error' && /sans enjeu/.test(x.message));
    expect(w).toHaveLength(1);
    expect(enjeuParle({ authored: '   ' }), 'le critère du runtime refuse le même blanc').toBe(false);
  });

  /**
   * G2 — un Flow PORTÉ par une feuille d'effet est validé comme tout autre. `petitePriere.reward`
   * (`scene.ts`) en porte un, et rien ne le déclare : le parcours les trouve PAR LA FORME
   * (`carriedFlows`) — sans quoi un jet muet y serait silencieux quand le même jet, posé sur un
   * trigger, est refusé.
   */
  it('un jet muet dans un Flow PORTÉ par un effet est refusé comme sur un trigger', () => {
    const muet = testFlow({ skill: { id: 'priere' }, label: 'Exaucée ?' }, EMPTY_FLOW, EMPTY_FLOW);
    const s = base();
    s.triggers.push({
      id: 't-priere',
      rect: { x: 0, y: 0, w: 1, h: 1 },
      flow: flowFromEffects([{ type: 'petitePriere', reward: muet }]),
    });
    const porte = validateScene([s], undefined, undefined, CAT).filter((w) => w.level === 'error' && /sans enjeu/.test(w.message));

    const temoin = base();
    temoin.triggers.push({ id: 't-temoin', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: muet });
    const direct = validateScene([temoin], undefined, undefined, CAT).filter((w) => w.level === 'error' && /sans enjeu/.test(w.message));

    expect(porte.map((w) => w.message), 'le Flow porté doit dire EXACTEMENT ce que dit le témoin').toEqual(direct.map((w) => w.message));
    expect(porte).toHaveLength(1);
  });

  it('l’échéance d’un `delayedEffect` reste validée par le MÊME parcours générique', () => {
    const s = base();
    s.triggers.push({
      id: 't-differe',
      rect: { x: 0, y: 0, w: 1, h: 1 },
      flow: flowFromEffects([{ type: 'delayedEffect', afterMinutes: 10, flow: testFlow({ skill: { id: 'perception' }, label: 'Plus tard' }, EMPTY_FLOW, EMPTY_FLOW) }]),
    });
    expect(validateScene([s], undefined, undefined, CAT).some((w) => w.level === 'error' && /sans enjeu/.test(w.message))).toBe(true);
  });

  it('zoneBlast : aucun effet mécanique → erreur ; centre hors carte → avertissement', () => {
    const s = base(); // 5×5
    s.triggers.push({ id: 't-zb', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'zoneBlast', center: { x: 9, y: 9 }, radius: 2, ops: [] }]) });
    const m = msgs(validateScene([s], undefined, undefined, CAT));
    expect(m.some((x) => /aucun effet mécanique/.test(x))).toBe(true);
    expect(m.some((x) => /centre.*hors de la carte/.test(x))).toBe(true);
  });

  it('zoneBlast bien formé = 0 avertissement', () => {
    const s = base();
    s.triggers.push({ id: 't-zb2', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'zoneBlast', center: { x: 2, y: 2 }, radius: 2, ops: [{ op: 'wounds', amount: { dice: { n: 1, sides: 10, plus: 15 } } }] }]) });
    expect(validateScene([s], undefined, undefined, CAT).filter((w) => /zone/i.test(w.message))).toEqual([]);
  });

  it('musique de scène inconnue au registre → avertissement ; piste réelle / silence / auto = OK', () => {
    const s = base();
    expect(msgs(validateScene([{ ...s, music: { ambient: 'piste-fantome', combat: 'musique-combat' } }], undefined, undefined, CAT)).some((m) => /Musique .*piste-fantome/.test(m))).toBe(true);
    expect(validateScene([{ ...s, music: { ambient: null, combat: 'musique-combat' } }], undefined, undefined, CAT)).toEqual([]); // silence + piste réelle
    expect(validateScene([{ ...s, music: undefined }], undefined, undefined, CAT)).toEqual([]); // automatique
  });
});
