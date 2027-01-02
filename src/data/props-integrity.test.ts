import { aretesNonAppariees, sommetLocal, validatePropCatalog } from './schemas/props.testkit';
import { matieresDe } from './collections';
import { entreeDe } from './schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { idDeFixture } from './idDeFixture.testkit';
import { readFileSync } from 'node:fs';
import { paquetsDuCommun } from '../../scripts/guards/lib/paquetsDuCommun.mjs';
import { schema as propsSchema } from './schemas/defs/scene/props';
import { schema as materialsSchema } from './schemas/defs/scene/materials';
import { props } from './index';
import {
  CAP_IDENTITE_PROP,
  empreinteDeriveeDuProp,
  encombrementDuProp,
  placesLocalesDuProp,
  polygonesDePrimitive,
  type PropData,
  type PropPlace,
  type PropPrimitive,
  type PropVolumeRecipe,
} from './schemas/props.types';
import { DIR4_ORDER, DIR8_DELTA } from '../geometry/dir8';
import { sceneMetresPerTile } from '../geometry/grid';
import { jugerSousCatalogue, parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

/** Les polygones LOCAUX d'une primitive, réduits aux triplets que mesure `aretesNonAppariees` : la
 *  fermeture est TOPOLOGIQUE, elle ignore le repère — c'est l'appelant qui DIT lequel il mesure. */
const sommetsLocaux = (p: PropPrimitive) => polygonesDePrimitive(p).map((poly) => poly.map(sommetLocal));


/** L'ÉCHELLE à laquelle ce catalogue est jugé : le défaut du monde (`LDB 15 l.12`), LU à sa source
 *  unique et jamais réécrit — depuis #1509 l'empreinte effective d'un décor à recette en dépend. */
const MPT = sceneMetresPerTile(undefined);

/** La plus petite recette BIEN FORMÉE : un corps d'une case. */
const RECETTE_MINIMALE: PropVolumeRecipe = { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' }] };
/** Un corps de 3,6 m × 1 m : deux cases sur une à l'échelle du monde. */
const RECETTE_2X1: PropVolumeRecipe = { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 3.6, yM: 1, hM: 1 }, material: 'bois-chene' }] };

const propFixture = (patch: Partial<PropData>): PropData => ({ id: idDeFixture('prop', 'x'), type: 'props', label: 'X d’épreuve', solid: true, volume: RECETTE_MINIMALE, ...patch });

describe('props.json — formes strictes de la recette volumique et des places', () => {
  it('refuse une primitive inconnue, un matériau absent et un matériau d’un AUTRE domaine — au PARSE', () => {
    // Le `type` d'enveloppe est POSÉ sur chaque sonde négative : sans lui, elles sortiraient rouges
    // pour un `type` manquant et ne mordraient plus la forme qu'elles visent.
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ id: 'x', type: 'props', label: 'X d’épreuve', volume: { capIdentite: 'S', primitives: [{ kind: 'sphere' }] } }]))).toThrow(/primitives[\s\S]*kind[\s\S]*Entrée invalide/);
    const avecMatiere = (material: string) => [{
      id: 'x', type: 'props', label: 'X d’épreuve',
      volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material }] },
    }];
    // La RÉFÉRENCE est tenue par le SCHÉMA (`idDe('material', 'prop')`) : un id absent du document…
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse(avecMatiere('absent')))).toThrow(/absent/);
    // …et un id BIEN PRÉSENT mais d'un AUTRE domaine (`tuile` couvre un toit) sont refusés tous deux,
    // nommément — c'est ce que la sous-liste discriminée achète sur un simple `z.string()`.
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse(avecMatiere('tuile')))).toThrow(/tuile/);
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse(avecMatiere('bois-chene')))).not.toThrow();
  });

  it('accepte un dessin au repère du décor, refuse un dessin hors de son repère ou qui n’est pas nu (#6441)', () => {
    const avecDessin = (svg: string) => [{ id: 'x', type: 'props', label: 'X d’épreuve', svg, volume: RECETTE_MINIMALE }];
    const juge = (svg: string) => () => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse(avecDessin(svg)));
    expect(juge('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -200 180 220"><path d="M0,0L0,-80"/></svg>')).not.toThrow();
    expect(juge('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0,0L0,-80"/></svg>')).toThrow(/viewBox « 0 0 100 100 », « -90 -200 180 220 » attendu/);
    expect(juge('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -200 180 220"><path id="tronc" d="M0,0L0,-80"/></svg>')).toThrow(/attribut id/);
  });

  it('refuse une place sans usage, et un usage hors des trois', () => {
    const place = (usage?: string) => [{
      id: 'x', type: 'props', label: 'X d’épreuve', volume: RECETTE_MINIMALE,
      places: [{ id: 'place-1', ...(usage ? { usage } : {}), anchor: { xM: 0, yM: 0, hM: 0.48 }, facing: 'S', approach: { x: 0, y: 1 } }],
    }];
    for (const usage of ['dormir', 'asseoir', 'travailler'])
      expect(parserSousCatalogue(propsSchema, place(usage), catalogueDuProcessus()).success, usage).toBe(true);
    for (const usage of [undefined, 'manger'])
      expect(parserSousCatalogue(propsSchema, place(usage), catalogueDuProcessus()).success, String(usage)).toBe(false);
  });

  it('accepte une recette et des places bien formées', () => {
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{
      id: 'x',
      type: 'props',
      label: 'X d’épreuve',
      solid: true,
      volume: {
        capIdentite: 'S',
        primitives: [
          { kind: 'box', center: { xM: 0, yM: 0, hM: 0.4 }, size: { xM: 1.6, yM: 0.8, hM: 0.08 }, material: 'bois-chene' },
          { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.2 }, axis: 'h', radiusM: 0.06, longueurM: 0.4, sides: 8, material: 'fer-noirci' },
          { kind: 'prism', center: { xM: 0, yM: 0, hM: 0.9 }, size: { xM: 1, yM: 0.6, hM: 0.3 }, slope: 'y+', material: 'pierre-atre' },
        ],
      },
      places: [{ id: 'place-1', usage: 'asseoir', anchor: { xM: 0, yM: -0.35, hM: 0.48 }, facing: 'S', approach: { x: 0, y: -1 } }],
    }]))).not.toThrow();
  });

  /**
   * CHAQUE DÉCOR PORTE SA RECETTE (#3198) : un élément de jeu se modélise en 3D, il ne se dessine plus.
   * Ses cases se DÉRIVENT de son corps tourné (`empreinteDeriveeDuProp`) : aucune empreinte ne se déclare.
   */
  it('refuse un décor sans recette volumique, et une empreinte déclarée à côté de la sienne', () => {
    const decor = { id: 'x', type: 'props', label: 'X d’épreuve', solid: true };
    expect(parserSousCatalogue(propsSchema, [decor], catalogueDuProcessus()).success, 'sans recette').toBe(false);
    expect(parserSousCatalogue(propsSchema, [{ ...decor, volume: RECETTE_MINIMALE }], catalogueDuProcessus()).success, 'avec recette').toBe(true);
    expect(parserSousCatalogue(propsSchema, [{ ...decor, volume: RECETTE_MINIMALE, foot: { w: 2, h: 1 } }], catalogueDuProcessus()).success, 'empreinte déclarée').toBe(false);
  });

  it('refuse une face de cylindre hors barème et une pente inconnue', () => {
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ id: 'x', type: 'props', label: 'X d’épreuve', volume: { capIdentite: 'S', primitives: [{ kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.2 }, axis: 'h', radiusM: 0.1, longueurM: 0.4, sides: 10, material: 'fer-noirci' }] } }]))).toThrow(/sides[\s\S]*parmi 8\|16 attendue/);
    // 12 côtés : quatre normales latérales à ±45°, l'arête de couteau du modelé de forme (#1680 ligne 9).
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ id: 'x', type: 'props', label: 'X d’épreuve', volume: { capIdentite: 'S', primitives: [{ kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.2 }, axis: 'h', radiusM: 0.1, longueurM: 0.4, sides: 12, material: 'fer-noirci' }] } }]))).toThrow(/sides[\s\S]*parmi 8\|16 attendue/);
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ id: 'x', type: 'props', label: 'X d’épreuve', volume: { capIdentite: 'S', primitives: [{ kind: 'prism', center: { xM: 0, yM: 0, hM: 0.2 }, size: { xM: 1, yM: 1, hM: 1 }, slope: 'z+', material: 'bois-chene' }] } }]))).toThrow(/slope[\s\S]*Option invalide/);
  });

  /**
   * ID DE PLACE SANS CÔTÉ (#1680 ligne 16) : la clé d'une place porte son RANG, jamais un point
   * cardinal ni une main — un id cardinal ment dès que le repère de la recette bouge, et le côté est
   * déjà porté par `anchor`/`facing`/`approach`, qui tournent avec le cap de l'instance.
   */
  it('refuse un id de place qui porte un CÔTÉ', () => {
    const place = (id: string) => [{
      id: 'x', type: 'props', label: 'X d’épreuve', volume: RECETTE_MINIMALE,
      places: [{ id, usage: 'asseoir', anchor: { xM: 0, yM: -0.35, hM: 0.48 }, facing: 'S', approach: { x: 0, y: -1 } }],
    }];
    for (const cote of ['place-nord', 'place-sud', 'place-est', 'place-ouest', 'place-gauche', 'place-droite'])
      expect(parserSousCatalogue(propsSchema, place(cote), catalogueDuProcessus()).success, cote).toBe(false);
    expect(parserSousCatalogue(propsSchema, place('nord'), catalogueDuProcessus()).success, 'sans le préfixe').toBe(false);
    expect(parserSousCatalogue(propsSchema, place('place-1'), catalogueDuProcessus()).success, 'place-1').toBe(true);
    expect(parserSousCatalogue(propsSchema, place('place-12'), catalogueDuProcessus()).success, 'place-12').toBe(true);
  });

  /**
   * UNITÉ DÉCLARÉE (#1507) — une recette est en MÈTRES, et c'est la GRAPHIE des clés qui le dit :
   * `xM`/`yM`/`hM`, `radiusM`. Le verrou est le `z.strictObject` du schéma, SANS alias : une recette
   * restée en cases (`x`/`y`/`h`, `radius`) n'entre pas — c'est ce qui rend impossible de relire une
   * ancienne cote comme une cote métrique, et de la voir doubler en silence.
   */
  it('refuse une cote de recette en CASES (`x`/`y`/`h`, `radius`) — pas d’alias, c’est le verrou d’unité', () => {
    const recette = (primitives: unknown[]) => [{ id: 'x', type: 'props', label: 'X d’épreuve', volume: { capIdentite: 'S', primitives } }];
    const metrique = { kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' };
    expect(parserSousCatalogue(propsSchema, recette([metrique]), catalogueDuProcessus()).success, 'la forme MÉTRIQUE entre').toBe(true);
    expect(parserSousCatalogue(propsSchema, recette([{ ...metrique, center: { x: 0, y: 0, h: 0.5 } }]), catalogueDuProcessus()).success, 'centre en cases').toBe(false);
    expect(parserSousCatalogue(propsSchema, recette([{ ...metrique, size: { x: 1, y: 1, h: 1 } }]), catalogueDuProcessus()).success, 'dimensions en cases').toBe(false);
    // …et une cote de plus, ajoutée « en douce » à côté de la métrique, ne passe pas davantage.
    expect(parserSousCatalogue(propsSchema, recette([{ ...metrique, center: { xM: 0, yM: 0, hM: 0.5, x: 0 } }]), catalogueDuProcessus()).success, 'les deux graphies').toBe(false);
    const cylindre = { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.5 }, axis: 'h', longueurM: 1, sides: 8, material: 'fer-noirci' };
    expect(parserSousCatalogue(propsSchema, recette([{ ...cylindre, radiusM: 0.3 }]), catalogueDuProcessus()).success, '`radiusM`').toBe(true);
    expect(parserSousCatalogue(propsSchema, recette([{ ...cylindre, radius: 0.3 }]), catalogueDuProcessus()).success, '`radius` en cases').toBe(false);
    // L'ANCRE d'une place suit la même règle ; son APPROCHE, elle, reste un offset de CASE.
    const place = (anchor: unknown) => [{
      id: 'x', type: 'props', label: 'X d’épreuve', volume: RECETTE_MINIMALE,
      places: [{ id: 'place-1', usage: 'asseoir', anchor, facing: 'S', approach: { x: 0, y: -1 } }],
    }];
    expect(parserSousCatalogue(propsSchema, place({ xM: 0, yM: -0.7, hM: 0.48 }), catalogueDuProcessus()).success, 'ancre métrique').toBe(true);
    expect(parserSousCatalogue(propsSchema, place({ x: 0, y: -0.35, h: 0.48 }), catalogueDuProcessus()).success, 'ancre en cases').toBe(false);
  });

  /** La POPULATION livrée le respecte : aucune cote de plan hors des clés à suffixe `M`. */
  it('le catalogue RÉEL n’écrit plus une seule cote en cases', () => {
    const brut = props;
    const fautes: string[] = [];
    const CLES_MORTES = new Set(['x', 'y', 'h', 'radius', 'radiusTiles']);
    // Un champ compte des CASES et non des mètres — il garde donc ses noms nus, et tout ce qui vit
    // dessous avec lui : `approach` (offset de case voisine d'une place).
    const EN_CASES = new Set(['approach']);
    const parcours = (n: unknown, chemin: string, sousCases: boolean) => {
      if (Array.isArray(n)) return n.forEach((v, i) => parcours(v, `${chemin}[${i}]`, sousCases));
      if (!n || typeof n !== 'object') return;
      for (const [k, v] of Object.entries(n as Record<string, unknown>)) {
        const dansCases = sousCases || EN_CASES.has(k);
        if (!dansCases && CLES_MORTES.has(k)) fautes.push(`${chemin}.${k}`);
        parcours(v, `${chemin}.${k}`, dansCases);
      }
    };
    parcours(brut, 'props.json', false);
    expect(brut.length, 'catalogue vide : ce contrat mesurerait du néant').toBeGreaterThan(100);
    expect(fautes).toEqual([]);
  });

  it('refuse une recette SANS repère déclaré, et une recette restée au repère `N`', () => {
    const recette = (volume: unknown) => [{ id: 'x', type: 'props', label: 'X d’épreuve', volume }];
    const primitives = [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' }];
    expect(parserSousCatalogue(propsSchema, recette({ primitives }), catalogueDuProcessus()).success, 'sans `capIdentite`').toBe(false);
    expect(parserSousCatalogue(propsSchema, recette({ capIdentite: 'N', primitives }), catalogueDuProcessus()).success, 'repère `N`').toBe(false);
    expect(parserSousCatalogue(propsSchema, recette({ capIdentite: 'S', primitives }), catalogueDuProcessus()).success, 'repère `S`').toBe(true);
  });
});

describe('validatePropCatalog — invariants de données du décor', () => {
  it('refuse dimensions non positives, nombres non finis et slots ambigus', () => {
    const bad = propFixture({
      volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0 }, size: { xM: 0, yM: 1, hM: 1 }, material: 'bois-chene' }] },
      places: [
        { id: 'place-1', usage: 'asseoir', anchor: { xM: 0, yM: -0.35, hM: 0.48 }, facing: 'S', approach: { x: 0, y: 1 } },
        { id: 'place-1', usage: 'asseoir', anchor: { xM: 0.3, yM: 0, hM: 0.48 }, facing: 'O', approach: { x: 0, y: 1 } },
      ],
    });
    expect(validatePropCatalog([bad], MPT)).toEqual(expect.arrayContaining([
      expect.stringContaining('dimension non positive'),
      expect.stringContaining('slot dupliqué « place-1 »'),
    ]));
    // …et PAS d'anomalie d'abord : ces deux places tombent dans la MÊME case de siège (0,0) à
    // 2 m/case, donc leur abord commun ne désigne qu'un siège — rien à départager (contrat suivant).
    expect(validatePropCatalog([bad], MPT).filter((m) => m.includes('abord'))).toEqual([]);
  });

  /**
   * ABORD AMBIGU — la règle UNIQUE que le catalogue tient sur les abords, et elle porte sur ce que la
   * case désigne : un abord qui dessert DEUX SIÈGES DISTINCTS ne dit plus où l'on s'assoit. Deux places
   * qui s'effondrent dans la MÊME case de siège sont légitimes — c'est l'état de TOUT meuble à N places
   * aux échelles grossières (10 m/case) — et `noyau/monde/seating.ts`
   * les sert l'une après l'autre. La règle précédente, qui
   * refusait tout abord RÉPÉTÉ, interdisait ces meubles-là dès qu'une scène les posait à 10 m/case.
   */
  it('l’abord n’est AMBIGU que s’il dessert deux sièges distincts — deux places d’une même case ne le sont pas', () => {
    // MORSURE : deux sièges dans DEUX cases distinctes de l'empreinte 2×1, un seul et même abord
    // résolu (1,-1) — le pas qui mène là ne dit plus sur laquelle des deux on s'assoit.
    const ambigu = propFixture({
      volume: RECETTE_2X1,
      places: [
        { id: 'gauche', usage: 'asseoir', anchor: { xM: -1, yM: 0, hM: 0.48 }, facing: 'S', approach: { x: 1, y: -1 } },
        { id: 'droite', usage: 'asseoir', anchor: { xM: 1, yM: 0, hM: 0.48 }, facing: 'S', approach: { x: 0, y: -1 } },
      ],
    });
    expect(validatePropCatalog([ambigu], MPT))
      .toEqual(['x: abord AMBIGU (1,-1) — il dessert deux sièges distincts, (0,0) et (1,0)']);

    // TÉMOIN : les MÊMES deux places, une case chacune, chacune SON abord — rien à signaler.
    const distinctes = propFixture({
      volume: RECETTE_2X1,
      places: [
        { id: 'gauche', usage: 'asseoir', anchor: { xM: -1, yM: 0, hM: 0.48 }, facing: 'S', approach: { x: 0, y: -1 } },
        { id: 'droite', usage: 'asseoir', anchor: { xM: 1, yM: 0, hM: 0.48 }, facing: 'S', approach: { x: 0, y: -1 } },
      ],
    });
    expect(validatePropCatalog([distinctes], MPT)).toEqual([]);

    // EFFONDREMENT, sur la donnée RÉELLE : à 10 m/case le corps de la table murale tient sur UNE case,
    // ses deux places y tombent ensemble et partagent leur abord — aucun siège à départager, donc
    // aucune anomalie. C'est l'état que les scènes à 10 m/case donnent à TOUT meuble à N places.
    const murale = entreeDe('props', 'table-murale-2-tabourets', catalogueDuProcessus())!;
    expect(placesLocalesDuProp(murale, { facing: CAP_IDENTITE_PROP }, 10).map((pl) => `${pl.siege.x},${pl.siege.y}|${pl.abord.x},${pl.abord.y}`))
      .toEqual(['0,0|0,-1', '0,0|0,-1']);
    expect(validatePropCatalog([murale], 10)).toEqual([]);
  });

  it('distingue un slot SANS id d’un slot DUPLIQUÉ (deux causes, deux messages)', () => {
    const sansId = propFixture({ places: [{ id: '  ', usage: 'asseoir', anchor: { xM: 0, yM: -0.35, hM: 0.48 }, facing: 'S', approach: { x: 0, y: -1 } }] });
    expect(validatePropCatalog([sansId], MPT)).toEqual(['x: slot sans id']);
  });

  it('refuse une coordonnée non finie, sur une boîte comme sur un cylindre', () => {
    const boite = propFixture({ volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: Number.NaN, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' }] } });
    const cylindre = propFixture({ volume: { capIdentite: 'S', primitives: [{ kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.5 }, axis: 'h', radiusM: Number.POSITIVE_INFINITY, longueurM: 1, sides: 16, material: 'fer-noirci' }] } });
    expect(validatePropCatalog([boite], MPT)).toContain('x: coordonnée non finie');
    expect(validatePropCatalog([cylindre], MPT)).toContain('x: coordonnée non finie');
  });

  /**
   * L'abord est jugé sur la case que le RUNTIME posera (`placesLocalesDuProp`) : celle du SIÈGE, plus
   * `approach`. Sur une empreinte 2×1 le siège n'est pas le coin NO — l'ancre du décor est à une
   * demi-case de lui —, donc c'est le SENS de l'approche qui décide, pas sa distance au coin. Jugé
   * dans un repère à part, le validateur admettait `(-1,0)`, qui tombe sur le meuble, et refusait
   * `(1,0)`, qui en sort.
   */
  it('refuse une approche qui tombe DANS l’empreinte d’un décor solide — empreinte 2×1 comprise', () => {
    const unSurUn = propFixture({ places: [{ id: 'place-1', usage: 'asseoir', anchor: { xM: 0, yM: 0, hM: 0.48 }, facing: 'S', approach: { x: 0, y: 0 } }] });
    expect(validatePropCatalog([unSurUn], MPT))
      .toContain('x: approche « place-1 » (0,0) tombe sur la case (0,0) de l’empreinte 1×1 à 2 m/case');

    // Siège en (1,0) — la seconde case de l'empreinte : l'approche qui revient vers le coin NO tombe
    // sur la première, donc sur le meuble.
    const versLeMeuble = propFixture({
      volume: RECETTE_2X1,
      places: [{ id: 'place-1', usage: 'asseoir', anchor: { xM: 1, yM: 0, hM: 0.48 }, facing: 'O', approach: { x: -1, y: 0 } }],
    });
    expect(validatePropCatalog([versLeMeuble], MPT))
      .toContain('x: approche « place-1 » (-1,0) tombe sur la case (0,0) de l’empreinte 2×1 à 2 m/case');

    // …et l'approche qui s'en éloigne sort du meuble par sa case (2,0), quoique son offset soit le
    // même en valeur absolue.
    const degage = propFixture({
      volume: RECETTE_2X1,
      places: [{ id: 'place-1', usage: 'asseoir', anchor: { xM: 1, yM: 0, hM: 0.48 }, facing: 'O', approach: { x: 1, y: 0 } }],
    });
    expect(validatePropCatalog([degage], MPT)).toEqual([]);
  });

  it('refuse une recette dont le REPÈRE déclaré n’est pas celui qu’implémente `rotatePropLocal`', () => {
    const primitives: PropPrimitive[] = [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' }];
    const auNord = propFixture({ volume: Object.assign({ capIdentite: 'S' as const, primitives }, { capIdentite: 'N' }) });
    expect(validatePropCatalog([auNord], MPT)).toContain('x: recette au repère « N » (seul S est implémenté)');
    expect(validatePropCatalog([propFixture({ volume: { capIdentite: 'S', primitives } })], MPT)).toEqual([]);
  });

  it('un décor NON solide se laisse aborder sur sa propre case', () => {
    const traversable = propFixture({ solid: false, places: [{ id: 'place-1', usage: 'asseoir', anchor: { xM: 0, yM: 0, hM: 0.48 }, facing: 'S', approach: { x: 0, y: 0 } }] });
    expect(validatePropCatalog([traversable], MPT)).toEqual([]);
  });

  /**
   * PROVENANCE PAR CHAMP (#1680 ligne 5) — `props.json` est exempté de provenance au DATASET
   * (`SANS_LIVRE_DEFINITIF` : c'est de l'art), mais quatre de ses champs portent des concepts que le canon
   * chiffre : `light` (LDB 74 l.43/56/58), `cover` et `opaque` (LDB 14 l.72/81/86), `corruptionExposure` (LDB 19 l.40). Ce que ces
   * sondes mordent est l'ANGLE MORT que l'exemption ouvrait : une valeur de règle écrite sans dire
   * d'où elle vient, invisible de tout lecteur de provenance.
   */
  it.each(['light', 'cover', 'opaque', 'corruptionExposure'] as const)('refuse une entrée qui porte `%s` SANS provenance', (champ) => {
    const valeur = { light: { radiusM: 4 }, cover: 'moyenne', opaque: true, corruptionExposure: 'mineure' }[champ];
    const nu = { id: 'x', type: 'props', label: 'X d’épreuve', solid: true, volume: RECETTE_MINIMALE, [champ]: valeur, ...(champ === 'opaque' ? { cover: 'totale' } : {}) };
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([nu]))).toThrow(/sans provenance/);
    // Une valeur maison cite la page dont elle s'écarte ; un folio seul suffit.
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ ...nu, maison: 'valeur maison d’épreuve' }]))).toThrow(/maison sans source/);
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ ...nu, maison: 'valeur maison d’épreuve', source: { book: 'livre-de-base', page: 308 } }]))).not.toThrow();
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ ...nu, source: { book: 'livre-de-base', page: 308 } }]))).not.toThrow();
    // Un `maison` VIDE ne dit aucune raison : il ne vaut pas provenance.
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ ...nu, maison: '' }]))).toThrow(/sans provenance/);
  });

  it('un décor SANS champ de règle n’exige AUCUNE provenance (le document reste de l’art)', () => {
    // `solid` est un fait physique de l'objet : aucune table ne chiffre qu'un tonneau bloque le pas.
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{ id: 'x', type: 'props', label: 'X d’épreuve', solid: true, volume: RECETTE_MINIMALE }]))).not.toThrow();
  });

  /**
   * FOYER DÉCLARÉ (#1680 ligne 5) — la lumière d'un décor VOLUMIQUE se pose sur une primitive nommée,
   * jamais devinée. Les trois anomalies sont les trois façons dont `emet` et `light` se contredisent.
   */
  it('refuse DEUX primitives « emet » dans une même recette', () => {
    const deux = (emet: boolean): PropData => propFixture({
      light: { radiusM: 3 },
      volume: { capIdentite: 'S', primitives: [
        { kind: 'box', center: { xM: 0, yM: 0, hM: 0.2 }, size: { xM: 0.4, yM: 0.4, hM: 0.4 }, material: 'braises', emet: true },
        { kind: 'box', center: { xM: 0, yM: 0, hM: 0.8 }, size: { xM: 0.4, yM: 0.4, hM: 0.4 }, material: 'braises', ...(emet ? { emet: true } as const : {}) },
      ] },
    });
    expect(validatePropCatalog([deux(true)], MPT).join(' ')).toMatch(/2 primitives « emet » — une source ponctuelle n’a qu’UN foyer/);
    expect(validatePropCatalog([deux(false)], MPT)).toEqual([]);
  });

  it('refuse un foyer SANS source, et une source volumique SANS foyer', () => {
    const braises = (emet: boolean): PropPrimitive =>
      ({ kind: 'box', center: { xM: 0, yM: 0, hM: 0.2 }, size: { xM: 0.4, yM: 0.4, hM: 0.4 }, material: 'braises', ...(emet ? { emet: true } as const : {}) });
    expect(validatePropCatalog([propFixture({ volume: { capIdentite: 'S', primitives: [braises(true)] } })], MPT).join(' '))
      .toMatch(/primitive « emet » sans `light`/);
    expect(validatePropCatalog([propFixture({ light: { radiusM: 3 }, volume: { capIdentite: 'S', primitives: [braises(false)] } })], MPT).join(' '))
      .toMatch(/sans primitive « emet » — le foyer d’un volume se DÉCLARE/);
  });

  it('`emet: false` n’entre pas — l’absence dit déjà l’absence', () => {
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => propsSchema.parse([{
      id: 'x', type: 'props', label: 'X d’épreuve',
      volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.2 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'braises', emet: false }] },
    }]))).toThrow(/emet[\s\S]*true attendu/);
  });

  /**
   * ÉCHELLES EN USAGE — l'intégrité d'un catalogue dépend de l'ÉCHELLE depuis #1509 (l'empreinte
   * effective d'un décor à recette s'en déduit, et avec elle la case de chaque siège et de chaque
   * abord). Le juger à la seule échelle par défaut laisse passer ce qu'une scène fait vraiment : à 10 m/case,
   * tout meuble à N places tient sur une case. La liste est DÉRIVÉE des documents (le contenu du commun,
   * `paquetsDuCommun.mjs`) plus le défaut du monde ; chaque projet juge le catalogue aux échelles de ses paquets.
   */
  const ECHELLES_EN_USAGE = (() => {
    const vues = new Set<number>([MPT]);
    for (const rel of paquetsDuCommun()) {
      const doc = JSON.parse(readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8')) as { scenes?: { metresPerTile?: number }[] };
      for (const sc of doc.scenes ?? []) if (typeof sc.metresPerTile === 'number') vues.add(sc.metresPerTile);
    }
    return [...vues].sort((a, b) => a - b);
  })();

  it('le catalogue RÉEL est intègre à CHAQUE échelle en usage dans le contenu du commun', () => {
    // La liste est mesurée, pas écrite : si elle retombait à une seule échelle, ce contrat mesurerait seulement le défaut du monde — et c'est précisément le trou qu'il ferme.
    expect(ECHELLES_EN_USAGE.length, 'échelles en usage').toBeGreaterThan(1);
    expect(ECHELLES_EN_USAGE).toContain(MPT);
    const anomalies = ECHELLES_EN_USAGE.flatMap((mpt) => validatePropCatalog(props, mpt));
    expect(anomalies).toEqual([]);
  });
});

/**
 * EMPREINTE DÉRIVÉE — ce dont elle DÉPEND, et donc ce que sa mémoïsation doit distinguer (#1509).
 * Deux données la décident : la RECETTE (le corps mesuré) et les PLACES (ce qui en est exclu,
 * `placeAssiseDe`). Deux `PropData` peuvent partager la MÊME recette — un spread la recopie par
 * RÉFÉRENCE — et différer par leurs places : ils rendent alors des empreintes DIFFÉRENTES. Un cache
 * qui ne retiendrait que la recette servirait la valeur du premier appelant au second, en silence,
 * dans les DEUX ordres.
 *
 * La table ronde le montre en clair : ses quatre tabourets débordent du plateau, donc ils comptent
 * dans le corps dès qu'ils ne sont plus des sièges. Mesuré à 1 m/case, où l'écart est franc.
 */
describe('empreinte dérivée — la RECETTE et les PLACES la décident toutes les deux', () => {
  const ronde = entreeDe('props', 'table-ronde-4-tabourets', catalogueDuProcessus())!;

  it('une recette PARTAGÉE rend deux empreintes selon les places, dans les deux ordres d’appel', () => {
    // Deux paires, chacune sur une COPIE de la recette : la seconde part d'un cache froid, ce qui
    // mesure l'ordre INVERSE (sans elle, un cache fautif ne serait vu que dans un sens).
    const avecPlaces = { ...ronde, volume: { ...ronde.volume! } };
    const sansPlaces = { ...avecPlaces, places: [] };
    expect(sansPlaces.volume, 'la recette doit être PARTAGÉE : sinon ce contrat ne mesure aucun cache').toBe(avecPlaces.volume);
    expect(empreinteDeriveeDuProp(avecPlaces, { facing: 'S' }, 1), 'places d’abord : les tabourets sont exclus du corps').toEqual({ w: 2, h: 2 });
    expect(empreinteDeriveeDuProp(sansPlaces, { facing: 'S' }, 1), 'même recette, SANS place : les tabourets redeviennent du corps').toEqual({ w: 3, h: 3 });

    const froidSansPlaces = { ...ronde, volume: { ...ronde.volume! }, places: [] };
    const froidAvecPlaces = { ...froidSansPlaces, places: ronde.places };
    expect(empreinteDeriveeDuProp(froidSansPlaces, { facing: 'S' }, 1)).toEqual({ w: 3, h: 3 });
    expect(empreinteDeriveeDuProp(froidAvecPlaces, { facing: 'S' }, 1)).toEqual({ w: 2, h: 2 });
  });

  it('deux décors SANS place partagent bien leur entrée de cache (l’absence de place est UNE clé, pas N)', () => {
    // Sans jeu de places CANONIQUE, `?? []` fabriquerait une clé neuve par appel et le cache serait
    // mort pour tout le catalogue sans siège. Mesuré par l'IDENTITÉ du résultat, que seul un cache rend.
    const a = { ...ronde, volume: { ...ronde.volume! }, places: undefined };
    const b = { ...a };
    expect(empreinteDeriveeDuProp(b, { facing: 'S' }, 1)).toBe(empreinteDeriveeDuProp(a, { facing: 'S' }, 1));
  });
});

/**
 * LES PLACES D'UN MEUBLE — où l'on dort, s'assoit ou travaille, sur le catalogue livré : une place se tient sur le
 * corps du meuble ou devant lui, et elle n'en change pas les cases.
 */
describe('places — chaque meuble dit où l’on dort, s’assoit ou travaille', () => {
  const placesDe = (usage: PropPlace['usage']) => props.flatMap((prop) => (prop.places ?? []).filter((p) => p.usage === usage).map((place) => ({ prop, place, nom: `${prop.id}/${place.id}` })));
  /** Un lit d'enfant ne porte pas un corps d'adulte. */
  const longueurDuCorpsM = (id: string) => (id === 'lits-d-enfants' ? 1.4 : 1.7);

  it('une place COUCHÉE porte un corps entier, de la tête aux pieds, sur son meuble', () => {
    const couchees = placesDe('dormir');
    expect(couchees.length).toBeGreaterThan(0);
    const debordent = couchees.filter(({ prop, place: { anchor, facing } }) => {
      const e = encombrementDuProp(prop), demi = longueurDuCorpsM(prop.id) / 2, { gx, gy } = DIR8_DELTA[facing];
      return [-1, 1].some((s) => {
        const x = anchor.xM + s * gx * demi, y = anchor.yM + s * gy * demi;
        return x < e.x0 || x > e.x1 || y < e.y0 || y > e.y1;
      }) || anchor.hM <= e.bas || anchor.hM > e.haut;
    });
    expect(debordent.map(({ nom }) => nom)).toEqual([]);
  });

  it('une place ASSISE est sur son meuble', () => {
    const assises = placesDe('asseoir');
    expect(assises.length).toBeGreaterThan(0);
    const dehors = assises.filter(({ prop, place: { anchor } }) => {
      const e = encombrementDuProp(prop);
      return anchor.xM < e.x0 || anchor.xM > e.x1 || anchor.yM < e.y0 || anchor.yM > e.y1 || anchor.hM <= e.bas || anchor.hM > e.haut + 1e-9;
    });
    expect(dehors.map(({ nom }) => nom)).toEqual([]);
  });

  it('une place DEBOUT est au sol, à 0,35 m devant son meuble, ou derrière ce qui vend, tournée vers lui', () => {
    const debout = placesDe('travailler');
    expect(debout.length).toBeGreaterThan(0);
    const fautives = debout.filter(({ prop, place: { anchor, facing } }) => {
      const e = encombrementDuProp(prop);
      const vend = /^(comptoir|etal|echoppe|eventaire|guichet)-/.test(prop.id), y = vend ? e.y0 - 0.35 : e.y1 + 0.35;
      return anchor.hM !== 0 || facing !== (vend ? 'S' : 'N') || anchor.xM < e.x0 || anchor.xM > e.x1 || Math.abs(anchor.yM - y) > 0.011;
    });
    expect(fautives.map(({ nom }) => nom)).toEqual([]);
  });

  it('deux places d’un meuble sont à 0,5 m au moins l’une de l’autre, en plan ou l’une au-dessus de l’autre', () => {
    const serrees = props.flatMap(({ id, places = [] }) => places.flatMap((a, i) => places.slice(i + 1)
      .filter((b) => Math.hypot(a.anchor.xM - b.anchor.xM, a.anchor.yM - b.anchor.yM) < 0.5 && Math.abs(a.anchor.hM - b.anchor.hM) < 0.5)
      .map((b) => `${id} : ${a.id}, ${b.id}`)));
    expect(serrees).toEqual([]);
  });

  it('les places ne changent les cases d’aucun meuble, tabourets rangés autour d’une table exceptés', () => {
    const change = props.filter((prop) => prop.places && [1, 2, 10].some((mpt) => DIR4_ORDER.some((facing) => {
      const avec = empreinteDeriveeDuProp(prop, { facing }, mpt), sans = empreinteDeriveeDuProp({ ...prop, places: undefined }, { facing }, mpt);
      return avec.w !== sans.w || avec.h !== sans.h;
    })));
    expect(change.map(({ id }) => id).sort()).toEqual(['table-murale-2-tabourets', 'table-ronde-4-tabourets']);
  });
});

describe('FERMETURE — une primitive est une COQUILLE CLOSE', () => {
  const UNE_DE_CHAQUE: readonly (readonly [string, PropPrimitive])[] = [
    ['boîte', { kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 0.6, hM: 1 }, material: 'bois-chene' }],
    ['cylindre 8 debout', { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.5 }, axis: 'h', radiusM: 0.3, longueurM: 1, sides: 8, material: 'fer-noirci' }],
    ['cylindre 16 debout', { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.5 }, axis: 'h', radiusM: 0.3, longueurM: 1, sides: 16, material: 'fer-noirci' }],
    ['cylindre 8 couché est-ouest', { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.3 }, axis: 'x', radiusM: 0.3, longueurM: 1, sides: 8, material: 'fer-noirci' }],
    ['cylindre 16 couché nord-sud', { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.3 }, axis: 'y', radiusM: 0.3, longueurM: 0.1, sides: 16, material: 'fer-noirci' }],
    ['prisme', { kind: 'prism', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 0.8, hM: 1 }, slope: 'y+', material: 'pierre-atre' }],
  ];

  it.each(UNE_DE_CHAQUE)(
    '%s : chaque arête portée par exactement 2 faces, en sens opposés',
    (_nom, primitive) => {
      expect(aretesNonAppariees(sommetsLocaux(primitive))).toEqual([]);
    },
  );

  it('une coquille PERCÉE est nommée arête par arête (le prédicat ne rend pas `[]` par défaut)', () => {
    const [[, boite]] = UNE_DE_CHAQUE;
    const polys = sommetsLocaux(boite);
    expect(polys).toHaveLength(6);
    // Une face en moins : les 4 arêtes qu'elle portait ont un seul sens.
    const percée = aretesNonAppariees(polys.slice(1));
    expect(percée).toHaveLength(4);
    for (const { sens, contreSens } of percée) expect([sens, contreSens]).toEqual([1, 0]);
    expect(percée.map((d) => d.arete)).toContain('-0.5,-0.3,0→-0.5,-0.3,1');
  });

  it('le CATALOGUE réel ne porte aucune arête non appariée', () => {
    const primitives = props.flatMap((p) => p.volume?.primitives ?? []);
    expect(primitives.length, 'aucune primitive : ce contrat mesurerait du néant').toBeGreaterThan(100);
    expect(primitives.filter((p) => aretesNonAppariees(sommetsLocaux(p)).length > 0)).toEqual([]);
  });

  it('le validateur refuse un cylindre à 12 côtés arrivé par la DONNÉE (le JSON n’est pas typé à l’exécution)', () => {
    const huit: PropPrimitive = { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.5 }, axis: 'h', radiusM: 0.3, longueurM: 1, sides: 8, material: 'fer-noirci' };
    const douze = Object.assign(structuredClone(huit), { sides: 12 });
    expect(validatePropCatalog([propFixture({ volume: { capIdentite: 'S', primitives: [douze] } })], MPT))
      .toEqual(['x: cylindre à 12 côtés (admis : 8 ou 16)']);
    expect(validatePropCatalog([propFixture({ volume: { capIdentite: 'S', primitives: [huit] } })], MPT)).toEqual([]);
  });
});

/**
 * AXE DU CYLINDRE (#1343 lot C) — `axis` REQUIS, une valeur de `REPERE_D_AXE`, et la cote le long de
 * lui s'appelle `longueurM` : une seule graphie du cylindre vertical, aucune survivance de `heightM`.
 */
describe('AXE — un cylindre dit son axe, et un cylindre couché ne passe pas sous le sol', () => {
  const recette = (primitive: unknown) => [{ id: 'x', type: 'props', label: 'X d’épreuve', volume: { capIdentite: 'S', primitives: [primitive] } }];
  const debout = { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.5 }, axis: 'h', radiusM: 0.3, longueurM: 1, sides: 8, material: 'fer-noirci' };

  it('le schéma exige `axis` parmi les clés de la table et refuse l’ancienne cote `heightM`', () => {
    expect(parserSousCatalogue(propsSchema, recette(debout), catalogueDuProcessus()).success, 'la forme REQUISE entre').toBe(true);
    for (const axis of ['x', 'y']) expect(parserSousCatalogue(propsSchema, recette({ ...debout, axis }), catalogueDuProcessus()).success, `axe ${axis}`).toBe(true);
    const sansAxe = Object.fromEntries(Object.entries(debout).filter(([cle]) => cle !== 'axis'));
    expect(parserSousCatalogue(propsSchema, recette(sansAxe), catalogueDuProcessus()).success, 'sans axe').toBe(false);
    expect(parserSousCatalogue(propsSchema, recette({ ...debout, axis: 'z' }), catalogueDuProcessus()).success, 'axe inconnu').toBe(false);
    const { longueurM, ...sansLongueur } = debout;
    expect(parserSousCatalogue(propsSchema, recette({ ...sansLongueur, heightM: longueurM }), catalogueDuProcessus()).success, '`heightM`').toBe(false);
  });

  it('le validateur refuse un axe inconnu arrivé par la DONNÉE (le JSON n’est pas typé à l’exécution)', () => {
    const valide: PropPrimitive = { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.5 }, axis: 'h', radiusM: 0.3, longueurM: 1, sides: 8, material: 'fer-noirci' };
    const z = Object.assign(valide, { axis: 'z' });
    expect(validatePropCatalog([propFixture({ volume: { capIdentite: 'S', primitives: [z] } })], MPT))
      .toEqual(['x: cylindre d’axe « z » (admis : h, x, y)']);
  });

  it.each(['x', 'y'] as const)('couché d’axe %s : admis centre à hauteur de rayon, refusé au-dessous', (axis) => {
    const roue = (hM: number): PropPrimitive => ({ kind: 'cylinder', center: { xM: 0, yM: 0, hM }, axis, radiusM: 0.54, longueurM: 0.06, sides: 16, material: 'fer-noirci' });
    expect(validatePropCatalog([propFixture({ volume: { capIdentite: 'S', primitives: [roue(0.54)] } })], MPT)).toEqual([]);
    expect(validatePropCatalog([propFixture({ volume: { capIdentite: 'S', primitives: [roue(0.5)] } })], MPT))
      .toEqual([expect.stringMatching(/^x: primitive cylinder « fer-noirci » — descend à -0\.04\d* m, sous le sol de sa case$/)]);
  });

  it('un décor qui dit sa profondeur plonge jusque-là, et pas plus bas', () => {
    const pieu = (longueurM: number) => propFixture({
      profondeurM: 4, volume: { capIdentite: 'S', primitives: [{ kind: 'cylinder', center: { xM: 0, yM: 0, hM: 1 - longueurM / 2 }, axis: 'h', radiusM: 0.3, longueurM, sides: 8, material: 'bois-chene' }] },
    });
    expect(validatePropCatalog([pieu(5)], MPT)).toEqual([]);
    expect(validatePropCatalog([pieu(6)], MPT)).toEqual(['x: primitive cylinder « bois-chene » — descend à -5 m, plus bas que la profondeur dite']);
  });

  it('une primitive SOUS LE SOL garde une géométrie : l’empreinte et l’abord restent contrôlés', () => {
    const enfouie = propFixture({
      volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.2 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' }] },
      places: [{ id: 'place-1', usage: 'asseoir', anchor: { xM: 0, yM: 0, hM: 0.48 }, facing: 'S', approach: { x: 0, y: 0 } }],
    });
    expect(validatePropCatalog([enfouie], MPT)).toEqual([
      expect.stringMatching(/^x: primitive box « bois-chene » — descend à -0\.3\d* m, sous le sol de sa case$/),
      expect.stringMatching(/^x: approche « place-1 » \(0,0\) tombe sur la case \(0,0\) de l’empreinte 1×1/),
    ]);
  });
});

describe('materials.json, domaine `prop` — les matières du décor', () => {
  it('porte les matières du décor, en couleur hexadécimale et sans émission', () => {
    expect(matieresDe('prop').map((m) => m.id)).toEqual([
      'bois-chene', 'noyer', 'bois-blond', 'pierre-atre', 'fer-noirci', 'braises', 'prop-ardoise', 'toile-rouge', 'laiton-dore',
      'albatre', 'gres-blond', 'granit-taille', 'feuillage', 'ramure-d-if', 'bois-mort', 'os', 'sang-repandu', 'eau-dormante', 'biere', 'paille', 'toile-ecrue', 'toile-de-jute', 'toile-orange', 'toile-bleu-vert', 'toile-bleue', 'toile-ecarlate',
      'toile-chaos', 'pierre-chaos', 'rune-chaos', 'ombre', 'terre-battue', 'terreau', 'charbon', 'roseau', 'soie', 'ecaille',
      'chapeau-rouge', 'drap-terne', 'peau-morte', 'corde', 'cuir-tanne',
      'laine', 'fourrure', 'pelage-blanc', 'acier-battu', 'argenterie', 'mailles', 'verre', 'verre-opaque', 'verre-bouteille-vert', 'verre-bouteille-ambre', 'papier', 'cire', 'cire-ambree', 'cire-a-cacheter', 'encre-noire', 'brique', 'croute', 'terre-cuite',
      'chitine', 'petale', 'petale-rouge', 'petale-jaune', 'petale-bleu', 'petale-violet', 'petale-rose', 'vapeur', 'toison', 'couenne', 'pigment-bleu', 'pigment-or', 'pigment-vert', 'pigment-gris', 'pigment-suie', 'pigment-rouille', 'pigment-brun', 'bois-blanchi', 'bois-grise', 'toile-peinte', 'crin', 'corne', 'chevelure', 'chair-champignon', 'massette',
      'ecorce', 'ecorce-hetre', 'ecorce-pin',
      'cuivre', 'bronze-antique', 'bronze-poli', 'bronze-patine', 'or-fin', 'plume', 'osier', 'emaille', 'velours', 'fer-rouille', 'cuir-use',
      'malepierre',
    ]);
    for (const m of matieresDe('prop')) {
      expect(m.couleur, m.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(m.roughness, m.id).toBeGreaterThanOrEqual(0);
      expect(m.roughness, m.id).toBeLessThanOrEqual(1);
      expect(m.metalness, m.id).toBeGreaterThanOrEqual(0);
      expect(m.metalness, m.id).toBeLessThanOrEqual(1);
      expect(m.domain, m.id).toBe('prop');
      expect(Object.keys(m).filter((cle) => cle !== 'opacity').sort(), m.id).toEqual(['couleur', 'domain', 'id', 'label', 'metalness', 'roughness', 'type']);
    }
  });

  it('ne laisse voir à travers elle que la matière qui porte une opacité, strictement entre 0 et 1', () => {
    expect(matieresDe('prop').filter((m) => m.opacity !== undefined).map((m) => [m.id, m.opacity])).toEqual([['verre', 0.16], ['malepierre', 0.85]]);
    const brut = JSON.parse(readFileSync(new URL('./materials.json', import.meta.url), 'utf8')) as { id: string; opacity?: number }[];
    const avec = (opacity: number | undefined) => parserSousCatalogue(materialsSchema, brut.map((e) => (e.id === 'verre' ? { ...e, opacity } : e)), catalogueDuProcessus()).success;
    for (const opacity of [0, 1, 1.2]) expect(avec(opacity), String(opacity)).toBe(false);
    expect(avec(0.5)).toBe(true);
    expect(avec(undefined)).toBe(true);
  });

  it('les braises ne portent AUCUNE émission — la lumière de cheminée vient de `light`', () => {
    const braises = matieresDe('prop').find((m) => m.id === 'braises');
    expect(braises).toBeDefined();
    expect(braises).not.toHaveProperty('emissive');
  });
});
