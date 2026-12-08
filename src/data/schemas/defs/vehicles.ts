import { nommerChamps } from '../grammaire/meta';
/**
 * Schéma de `vehicles.json` — véhicules/embarcations à coque (chariots, barges, navires), 3 facettes
 * indépendantes (achat/voyage/coque+navire), dont `VehicleData` (`src/engine/types.ts`) est le type dérivé ;
 * relevé sur le contenu RÉEL (25 entrées, script d'inventaire : `hull` 22/25, `ship` 20/25, `travel` 3/25). `icon` est une clé d'ENVELOPPE, posée par la fabrique.
 */
import { z } from 'zod';
import { availabilitySchema, enumNomme, moneySchema, profilDePropulsionSchema, profilDeVoileSchema } from '../grammaire/valeurs';
import { document } from '../grammaire/document';
import { navalTraitRefSchema } from '../grammaire/reference';
import { coqueDesPonts, defautsDesPonts, grilleDesPonts } from '../grammaire/carte-ascii';
import { amenagementSchema, type Amenagement } from '../grammaire/amenagementDesPonts';
import { cadreDeLaCoque, cadreDuVehicule, refusDeSvg } from '../grammaire/svg';

export const file = 'vehicles.json';
export const famille = 'entite';

/** Gréement d'une coque, dérivé de sa propulsion par `rigDuNavire` (MDG 13) — libellés de la fiche et du
 *  dossier de navire. */
export const rigSchema = enumNomme({ avirons: 'Avirons', voile: 'Voile', mixte: 'Mixte (voile et avirons)' });

/** Le cap auquel se dessine un véhicule ou la coque d'un navire à ponts : `S`, l'avant vers le spectateur, retourné au
 *  cap E ; `N`, l'avant au loin, retourné au cap O. */
const capDuDessin = enumNomme({ S: 'L’avant vers le spectateur (cap S, retourné au cap E)', N: 'L’avant au loin (cap N, retourné au cap O)' });

/** Les fautes de l'aménagement `a` des ponts `ponts` : chemin et message. */
function fautesDeLAmenagement(a: Amenagement, [cartes, hauteurs]: [string[], Record<string, number>]): { chemin: (string | number)[]; message: string }[] {
  const { w, h, cases } = grilleDesPonts(cartes);
  const fautes: { chemin: (string | number)[]; message: string }[] = [];
  const faute = (chemin: (string | number)[], message: string) => fautes.push({ chemin, message });
  const dansLePlan = (x: number, y: number, z: number) => x >= 0 && y >= 0 && x < w && y < h && Number.isInteger(z) && z >= 0 && z < cartes.length;
  const glyphe = (g: string, chemin: (string | number)[]) => { if (hauteurs[g] === undefined) faute(chemin, `glyphe « ${g} » sans hauteur dans \`ponts\``); };
  if (a.pieces) {
    const { cartes: calques, legende } = a.pieces;
    for (const [etage, rangs] of Object.entries(calques)) {
      const z = Number(etage.slice(1));
      if (z >= cartes.length) faute(['pieces', 'cartes', etage], `pont ${etage} absent des ponts`);
      if (rangs.length !== h || rangs.some((r) => r.length !== w)) faute(['pieces', 'cartes', etage], `carte de pièces ${etage} : ${w} × ${h} attendues`);
      rangs.forEach((rang, y) => [...rang].forEach((l, x) => {
        if (l === '.') return;
        if (l !== '^' && !legende[l]) faute(['pieces', 'cartes', etage, y], `« ${l} » (${x}, ${y}) : ni \`.\`, ni \`^\`, ni une lettre de la légende`);
        else if (!cases.some((c) => c.x === x && c.y === y && c.z === z)) faute(['pieces', 'cartes', etage, y], `pièce « ${l} » (${x}, ${y}) hors des cases du pont ${etage}`);
      }));
    }
  }
  const sols = (liste: Amenagement['sols'], chemin: (string | number)[]) => (liste ?? []).forEach(({ rect: { x, y, w: l, h: t }, z, glyphe: g }, i) => {
    if (!dansLePlan(x, y, z) || !dansLePlan(x + l - 1, y + t - 1, z)) faute([...chemin, i, 'rect'], `sol hors du plan des ponts au pont ${z}`);
    glyphe(g, [...chemin, i, 'glyphe']);
  });
  const decors = (liste: Amenagement['decors'], chemin: (string | number)[]) => {
    const ids = new Set((liste ?? []).map((d) => d.id));
    (liste ?? []).forEach((d, i) => {
      if (!dansLePlan(d.pos.x, d.pos.y, d.z ?? 0)) faute([...chemin, i, 'pos'], `décor « ${d.id} » hors du plan des ponts à son pont`);
      if (d.sur !== undefined && !ids.has(d.sur)) faute([...chemin, i, 'sur'], `décor « ${d.id} » posé sur « ${d.sur} », absent de sa liste`);
    });
  };
  sols(a.sols, ['sols']);
  decors(a.decors, ['decors']);
  const deBase = new Set((a.decors ?? []).map((d) => d.id));
  (a.ameliorations ?? []).forEach((apport, i) => {
    const chemin = ['ameliorations', i];
    for (const [de, vers] of Object.entries(apport.releves ?? {})) { glyphe(de, [...chemin, 'releves', de]); glyphe(vers, [...chemin, 'releves', de]); }
    (apport.aretes ?? []).forEach((e, j) => {
      const voisine = e.side === 'N' ? { x: e.x, y: e.y - 1 } : { x: e.x + 1, y: e.y };
      if (!dansLePlan(e.x, e.y, e.z ?? 0) && !dansLePlan(voisine.x, voisine.y, e.z ?? 0)) faute([...chemin, 'aretes', j], `arête (${e.x}, ${e.y}, ${e.side}) hors du plan des ponts`);
    });
    sols(apport.sols, [...chemin, 'sols']);
    decors(apport.decors, [...chemin, 'decors']);
    (apport.decors ?? []).forEach((d, j) => { if (deBase.has(d.id)) faute([...chemin, 'decors', j, 'id'], `décor « ${d.id} » déjà posé par l’aménagement de base`); });
  });
  return fautes;
}

const vehicleTravelClassSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  brassPerKm: z.number(),
}), { id: { label: "identifiant" }, label: { label: "nom" }, brassPerKm: { label: "sous par kilomètre" } });

const doc = document(
  'vehicles',
  famille,
  {
    /** Encombrement de l'objet véhicule (LDB 61) — `null` = ne se porte pas (généralement, diligence…). */
    enc: z.number().nullable().optional(),
    /** Chargement (EDOC 07 l.231-243) — Points d'Enc que la section bagages contient, véhicules terrestres
     *  uniquement. Champ parallèle à `ship.capacity` (même concept, facette `ship` inadaptée : ses autres
     *  champs — crew/manoeuvre/lengthM naval — n'ont pas d'équivalent EDOC pour un attelage terrestre). */
    chargement: z.number().optional(),
    /** Disponibilité : LDB 70 l.7-14 ; MSRC 07 l.172-178. */
    purchase: nommerChamps(z.strictObject({
      price: moneySchema,
      availability: availabilitySchema.optional(),
    }), { price: { label: "prix" }, availability: { label: "disponibilité" } }).optional(),
    /** Passage payant (LDB 51 l.178-189). */
    travel: nommerChamps(z.strictObject({
      movement: z.number(),
      medium: z.enum(['terrestre', 'fluvial', 'maritime']).optional(),
      draft: nommerChamps(z.strictObject({ montureId: z.string(), count: z.number() }), { montureId: { label: "monture" }, count: { label: "nombre" } }).optional(),
      classes: z.array(vehicleTravelClassSchema),
    }), { movement: { label: "Mouvement" }, medium: { label: "milieu" }, draft: { label: "attelage" }, classes: { label: "classes" } }).optional(),
    /** Facette COQUE (entité à PV, `bodyShape` toujours `'vehicule'` dans les 22 entrées observées). */
    hull: nommerChamps(z.strictObject({
      char: nommerChamps(z.strictObject({ endurance: z.number(), B: z.number() }), { endurance: { label: "Endurance" }, B: { label: "Blessures" } }),
      bodyShape: z.literal('vehicule'),
      propulsion: z.enum(['terrestre', 'fluvial', 'maritime']),
      /** Côté N de l'empreinte de grille N×N (`footprintN`, `src/noyau/monde/footprint.ts`) ; absent = 1. */
      footprint: z.number().int().positive().optional(),
      /** Table de Localisation des coups (`shipHitLocation`, `src/engine/combat.ts`) — vocabulaire
       *  FERMÉ : une coquille d'authoring résoudrait sinon la coque fluviale sur la table maritime.
       *  Absent/`null` = `navire` (MDG 13) ; `navire-fluvial` = MSRC 7. */
      locationTable: z.enum(['navire', 'navire-fluvial']).nullable().optional(),
      /** Jeu de tables de Critiques (`jeuDeCritiquesParId`, `src/data/schemas/catalogue/shipCriticals.ts`) — MÊME vocabulaire
       *  FERMÉ que `locationTable`, et pour la même raison : les deux jeux chargés sont
       *  `ship-criticals` (MDG 13) et `river-criticals` (MSRC 5). Absent/`null` = `ship-criticals`. */
      criticalTable: z.enum(['ship-criticals', 'river-criticals']).nullable().optional(),
    }), { char: { label: "caractéristiques" }, bodyShape: { label: "forme" }, propulsion: { label: "propulsion" }, footprint: { label: "emprise" }, locationTable: { label: "table de Localisation" }, criticalTable: { label: "table de Critiques" } }).optional(),
    /** Facette NAVIRE (profil naval MDG 12). */
    ship: nommerChamps(z.strictObject({
      crew: z.number(),
      manoeuvre: z.number(),
      /** Longueur de coque en mètres. ENTIER ≥ 1 : c'est le domaine de la colonne « Taille » du
       *  tableau standard (MDG 12 l.122-129, bandes d'entiers contiguës depuis 1 m), que
       *  `shipSizeOfLength` (`src/engine/shipBuild.ts`) lit — une longueur hors domaine n'a pas de
       *  Taille, et le refus se pose ICI plutôt qu'au tirage. Mesuré 2026-09-02 : les 20 navires de
       *  `vehicles.json` sont entiers, de 3 à 130 m. */
      lengthM: z.number().int().min(1),
      /** MSRC 07 l.172-182. */
      fluvialLengthM: z.number().int().positive().optional(),
      fluvialMovement: z.number().positive().optional(),
      fluvialEnc: z.number().positive().optional(),
      capacity: z.number(),
      sail: profilDeVoileSchema.optional(),
      oars: profilDePropulsionSchema.optional(),
      traits: z.array(navalTraitRefSchema),
    }), { crew: { label: "équipage" }, manoeuvre: { label: "manœuvre" }, lengthM: { label: "longueur maritime en mètres" }, fluvialLengthM: { label: "Longueur fluviale en mètres" }, fluvialMovement: { label: "Mouvement fluvial" }, fluvialEnc: { label: "Encombrement fluvial de la coque" }, capacity: { label: "capacité" }, sail: { label: "voile" }, oars: { label: "avirons" }, traits: { label: "Traits" } }).optional(),
    /** PONTS d'un navire qu'on visite (#3686), une paire : une carte box-drawing par pont, du plus bas au plus haut, en cases du
     *  plan des scènes (`sceneMetresPerTile`), la proue à gauche, tribord en haut (`MOTS_DES_PONTS`,
     *  `grammaire/carte-ascii.ts`). La seule source de la forme des ponts : le plan de jeu
     *  (`noyau/pontsDeLaFiche.ts`) et le modèle 3D (`scripts/personnage-3d/vehicule/`) la lisent. Puis la hauteur en
     *  mètres au-dessus de la flottaison de chaque glyphe de case : une paire, pour que les cartes n'aillent jamais sans
     *  leurs hauteurs (`defautsDesPonts`). Valeurs d'adaptation (#3686) relevées sur la planche du navire : ses plans
     *  des ponts (cases, cloisons, trappes), son profil (hauteurs). */
    ponts: z
      .tuple([z.array(z.string()), z.record(z.string(), z.number())])
      .superRefine(([cartes, hauteurs], ctx) => {
        for (const defaut of defautsDesPonts(cartes, hauteurs)) ctx.addIssue({ code: 'custom', path: [0], message: defaut });
      })
      .optional(),
    /** Le dessin de la coque d'un navire à `ponts`, par cap (`capDuDessin`), dans le cadre de son plan
     *  (`cadreDeLaCoque`), que l'hôte 2D pose sous ses ponts. */
    dessins: z.partialRecord(capDuDessin, z.string()).optional(),
    amenagement: amenagementSchema.optional(),
    /** Le dessin du véhicule entier, par cap (`capDuDessin`), dans le cadre de son empreinte (`cadreDuVehicule`), que
     *  l'hôte 2D pose où ni ses ponts ni sa coque ne le montrent. MyEdO/game#6491 */
    vues: z.partialRecord(capDuDessin, z.string()).optional(),
    /** Le haut du plus haut des dessins de `vues` au-dessus de son origine, où se posent sa jauge et ses marques. */
    sommetDesVues: z.number().max(0).optional(),
  },
  {
    enc: { label: 'Encombrement (objet)', hint: 'Encombrement de l’objet véhicule — vide = ne se porte pas' },
    chargement: {
      label: 'Chargement',
      hint: 'Points d’Encombrement que la section bagages contient (véhicules terrestres)',
    },
    purchase: { label: 'Facette Achat', hint: 'Prix, et Disponibilité quand le livre en imprime une' },
    travel: { label: 'Facette Voyage', hint: 'Passage payant : vitesse et milieu du trajet, classes de passage' },
    hull: {
      label: 'Facette Coque',
      hint: 'Profil à PV de la coque : Endurance et Blessures, propulsion/gréement et Traits',
    },
    ship: { label: 'Facette Navire', hint: 'Équipage, manœuvrabilité, longueur et capacité du profil naval' },
    ponts: { label: 'Ponts', hint: 'Les cartes box-drawing des ponts, du plus bas au plus haut, puis la hauteur au-dessus de la flottaison de chaque glyphe de case' },
    dessins: {
      label: 'Dessins de la coque',
      hint: 'Le dessin vectoriel de la seule coque, de la flottaison au pont le plus bas au-dessus de la cale, vu de trois quarts, nu (sans métadonnées, sans nom posé sur ses formes), sur fond transparent, symétrique bord à bord : au cap S (proue vers le spectateur, retourné au cap E) et au cap N (proue au loin, retourné au cap O). Son cadre exact (viewBox) se calcule du plan des ponts : l’origine au centre du plan, à la flottaison, une case de 92 de large sur 46 de haut ; la galerie des décors le donne pour chaque navire. Ponts, rouf et décors de bord se dessinent par le plateau.',
    },
    amenagement: {
      label: 'Aménagement des ponts',
      hint: 'Les pièces des ponts (une carte par pont : un point hors pièce, un accent circonflexe pour une trappe, sinon une lettre de la légende), les sols hors des cases, les décors à bord, et ce que chaque Amélioration y ajoute',
    },
    sommetDesVues: { label: 'Sommet des dessins du véhicule', hint: 'L’ordonnée du haut du plus haut de ses dessins, au repère de leur cadre (négative : au-dessus du sol)' },
    vues: {
      label: 'Dessins du véhicule',
      hint: 'Le dessin vectoriel du véhicule entier (caisse, roues, coque, mâts, voiles, rames), vu de trois quarts, nu (sans métadonnées, sans nom posé sur ses formes), sur fond transparent, sans attelage ni porteurs, symétrique bord à bord : au cap S (l’avant vers le spectateur, retourné au cap E) et au cap N (l’avant au loin, retourné au cap O). Son cadre est celui d’un décor multiplié par l’empreinte du véhicule (viewBox « -90 -200 180 220 » pour une case, « -180 -400 360 440 » pour deux…), l’origine au centre de l’empreinte, au sol ou à la flottaison. Le plateau le pose où ni ses ponts ni sa coque ne le montrent.',
    },
  },
  {
    codex: { keys: ['vehicles'] },
    edit: { dataset: 'vehicles' },
  },
  {
    espace: { marqueurs: ['ship'] },
    /** MDG 12 l.131, l.195-199, l.311 */
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const { id, ship: navire, ponts, dessins, vues, sommetDesVues, hull, amenagement } = v as { id: string; ship?: {
          sail?: unknown; oars?: unknown;
          fluvialLengthM?: number; fluvialMovement?: number; fluvialEnc?: number;
        }; ponts?: [string[], Record<string, number>]; dessins?: Partial<Record<'S' | 'N', string>>; vues?: Partial<Record<'S' | 'N', string>>; sommetDesVues?: number; hull?: { footprint?: number }; amenagement?: Amenagement };
        if (amenagement && !ponts) ctx.addIssue({ code: 'custom', path: ['amenagement'], message: `${id} : un aménagement sans ponts` });
        else if (amenagement && ponts)
          for (const { chemin, message } of fautesDeLAmenagement(amenagement, ponts)) ctx.addIssue({ code: 'custom', path: ['amenagement', ...chemin], message: `${id} : ${message}` });
        if (dessins) {
          const coque = ponts && coqueDesPonts(ponts);
          if (!coque) ctx.addIssue({ code: 'custom', path: ['dessins'], message: `${id} : des dessins de coque sans ponts au-dessus de la cale` });
          else for (const cap of capDuDessin.options) {
            const svg = dessins[cap];
            const refus = svg === undefined ? 'manque' : refusDeSvg(svg, cadreDeLaCoque(coque));
            if (refus) ctx.addIssue({ code: 'custom', path: ['dessins', cap], message: `${id} : le dessin de la coque au cap ${cap} ${refus}` });
          }
        }
        if (!vues !== (sommetDesVues === undefined)) ctx.addIssue({ code: 'custom', path: ['sommetDesVues'], message: `${id} : des dessins du véhicule et leur sommet vont ensemble` });
        if (vues) for (const cap of capDuDessin.options) {
          const svg = vues[cap];
          const refus = svg === undefined ? 'manque' : refusDeSvg(svg, cadreDuVehicule(hull?.footprint ?? 1));
          if (refus) ctx.addIssue({ code: 'custom', path: ['vues', cap], message: `${id} : le dessin du véhicule au cap ${cap} ${refus}` });
        }
        if (!navire) return;
        if (!navire.sail && !navire.oars) {
          ctx.addIssue({ code: 'custom', path: ['ship', 'sail'], message: `${id} : navire sans propulsion — Voiles ou Avirons requis` });
        }
        const champsFluviaux = ['fluvialLengthM', 'fluvialMovement', 'fluvialEnc'] as const;
        const renseigne = champsFluviaux.some((champ) => navire[champ] !== undefined);
        const manquant = champsFluviaux.find((champ) => navire[champ] === undefined);
        if (renseigne && manquant) {
          ctx.addIssue({
            code: 'custom', path: ['ship', manquant],
            message: 'Le gabarit fluvial requiert une longueur, un Mouvement et un Encombrement.',
          });
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
