import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
/**
 * Schéma de `vehicles.json` — véhicules/embarcations à coque (chariots, barges, navires), 3 facettes
 * indépendantes (achat/voyage/coque+navire), dont `VehicleData` (`src/engine/types.ts`) est le type dérivé. `icon` est une
 * clé d'ENVELOPPE, posée par la fabrique.
 */
import { z } from 'zod';
import { availabilitySchema, enumNomme } from '../../grammaire/valeurs/enums';
import { couvertDifficultySchema } from '../../grammaire/valeurs/difficulte';
import { formuleSansTirageSchema } from '../../grammaire/valeurs/formules';
import { moneySchema } from '../../grammaire/valeurs/monnaie';
import { sizeCategorySchema, valeurDeProfilSchema } from '../../grammaire/valeurs/profil';
import { document } from '../../grammaire/document';
import {
  profilDePropulsionSchema,
  profilDeTractionSchema,
  savoirDuPiloteSchema,
  BORDS_DU_VEHICULE,
  bordDuVehiculeSchema,
  defenseDuVehiculeSchema,
  marcheDuVehiculeSchema,
  stationDuVehiculeSchema,
  voieDuVehiculeSchema,
  materielDuVehiculeSchema,
  posteDeSerieSchema,
} from '../../grammaire/deplacement';
import { listeCle, ouvrirPortees } from '../../grammaire/collection-cle';
import { affinerAvecCatalogues, ref } from '../../grammaire/ref';
import { entreeDe } from '../../catalogue/catalogue';
import { munitionsRefusees } from '../../../../engine/items/munitions';
import { reparationsDeCoqueSchema } from '../../grammaire/localisation';
import { tractionSchema } from '../../grammaire/route';
import { navalTraitRefSchema, traitDeVehiculeSchema } from '../../grammaire/reference';
import { coqueDesPonts, defautsDesPonts, grilleDesPonts } from '../../grammaire/carte-ascii';
import { cadreDeLaCoque, refusDeSvg } from '../../grammaire/svg';
import { capDuDessin, champsDesVues, metaDesVues, refuserLesVues } from '../../grammaire/vues';
import { amenagementSchema, type Amenagement } from '../../grammaire/amenagementDesPonts';

export const file = 'vehicles.json';
export const famille = 'entite';

/** Gréement d'une coque, dérivé de ses propulsions par `rigDuNavire` (MDG 70) — libellés de la fiche et du
 *  dossier de navire. */
export const rigSchema = enumNomme({ avirons: 'Avirons', voile: 'Voile', mixte: 'Mixte (voile et avirons)' });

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
}), { id: { label: "identifiant" }, label: { label: "nom" }, brassPerKm: { label: "sous par kilomètre, ou par mille en mer" } });

const doc = document(
  'vehicles',
  famille,
  {
    /** Encombrement propre du véhicule (LDB 61 ; MSRC 32 l.21-31) — `null` = ne se porte pas (généralement, diligence…). */
    enc: z.number().nullable().optional(),
    /** Chargement (EDOC 044 l.50-62) — Points d'Enc que la section bagages contient, véhicules terrestres
     *  uniquement. Champ parallèle à `ship.capacity` (même concept, facette `ship` inadaptée : ses autres
     *  champs — crew/longueurM naval — n'ont pas d'équivalent EDOC pour un attelage terrestre). */
    chargement: z.number().optional(),
    /** Mode (EDOC 044 l.50-62, note 2) : ce qui tire ou porte le véhicule, et combien. */
    traction: tractionSchema.optional(),
    /** Disponibilité : LDB 70 l.7-14 ; MSRC 32 l.21-27. */
    purchase: nommerChamps(z.strictObject({
      /** Absent : le livre n'en imprime aucun, le marché ne le vend pas. TOS 24 l.27-30 */
      price: moneySchema.optional(),
      availability: availabilitySchema.optional(),
      /** Ni vendu, ni repris, ni commandé, quel que soit son prix. DPG 29 l.50 */
      horsCommerce: z.literal(true).optional(),
    }), { price: { label: "prix" }, availability: { label: "disponibilité" }, horsCommerce: { label: "hors du commerce" } }).optional(),
    /** Passage payant (LDB 51 l.178-189) ; d'un navire de mer, `movement` est son M (MDG 78 l.56-69). */
    travel: nommerChamps(z.strictObject({
      movement: z.number(),
      draft: nommerChamps(z.strictObject({ montureId: z.string(), count: z.number() }), { montureId: { label: "monture" }, count: { label: "nombre" } }).optional(),
      classes: z.array(vehicleTravelClassSchema),
    }), { movement: { label: "Mouvement" }, draft: { label: "attelage" }, classes: { label: "classes" } }).optional(),
    /** Les voies du véhicule, la première hors d'un trajet et pour son quai ; `m` et `longueurM` : le Mouvement et la
     *  longueur que la voie lui fixe. Elles n'en interdisent aucune. MSRC 32 l.21-31 ; MDG 59 l.9 */
    voies: z.array(voieDuVehiculeSchema).min(1),
    /** Les propulsions de conception, de la préférée à la dernière. MDG 55 l.26-28 ; MDG 60 l.7-9 ; EDOC 044 l.52-62 */
    propulsions: z.array(z.union([nommerNoeud(profilDePropulsionSchema, { label: 'Par un équipage' }), nommerNoeud(profilDeTractionSchema, { label: 'Par des bêtes' })])).min(1).optional(),
    /** L'artillerie de conception, qu'une entité de scène sans `postes` porte telle quelle. HEPG 11 l.52-76 ; TOS 23 l.9-17 ;
     *  DPG 29 l.40, l.52-56 ; EW 19 l.5-9 */
    postes: z.array(posteDeSerieSchema).min(1).optional(),
    /** MDG 68 l.4-18, MDG 70 l.5-102 ; MSRC 29 l.7-51 */
    tableDeCoque: ref('tableDeCoque').optional(),
    /** MDG 21 l.39 ; #7491 */
    reparations: reparationsDeCoqueSchema.optional(),
    /** EW 04 l.13-30 */
    upgrades: z.array(navalTraitRefSchema).min(1).optional(),
    /** EER 014 l.45 ; DPG 29 l.27 */
    plafond: z.number().int().min(1).optional(),
    /** DPG 30 l.115 */
    profondeurSure: z.number().int().min(1).optional(),
    stations: z.array(stationDuVehiculeSchema).min(1).optional(),
    /** EW 16 l.11-15 */
    bords: listeCle(bordDuVehiculeSchema, 'id', { min: { taille: 1, message: 'au moins un bord' } }).optional(),
    /** EW 18 l.7-15 */
    reserve: ref('jauge', undefined, 'vehicule').optional(),
    /** EW 18 l.31-35 */
    marche: marcheDuVehiculeSchema.optional(),
    /** MDG 54 l.51 ; SWC 05 l.45 */
    manoeuvre: z.number().int().optional(),
    /** SWC 05 l.19-29, l.73-77 */
    choc: formuleSansTirageSchema.optional(),
    /** EW 19 l.116 */
    defense: defenseDuVehiculeSchema.optional(),
    /** EER 014 l.79, l.115 */
    materiel: z.array(materielDuVehiculeSchema).min(1).optional(),
    /** Facette COQUE (entité à PV, `bodyShape` toujours `'vehicule'` dans les 22 entrées observées). */
    hull: nommerChamps(z.strictObject({
      char: nommerChamps(z.strictObject({ endurance: valeurDeProfilSchema, B: valeurDeProfilSchema }), { endurance: { label: "Endurance" }, B: { label: "Blessures" } }),
      bodyShape: z.literal('vehicule'),
      /** Côté N de l'empreinte de grille N×N (`footprintN`, `src/noyau/monde/footprint.ts`) ; absent = 1. */
      footprint: z.number().int().positive().optional(),
      /** DPG 28 l.23 ; LDB 85 l.342-344 ; EW 19 l.118 ; EDOC 047 l.23 */
      size: sizeCategorySchema.optional(),
      /** AA 76 l.15 ; AA 76 l.19-30 */
      couvertPenalty: couvertDifficultySchema.optional(),
      /** L'État qu'un Coup Critique laisse à la coque d'un véhicule routier. DPG 28 l.49, l.61 */
      critique: ref('etat').optional(),
      /** EW 19 l.114 */
      traits: z.array(traitDeVehiculeSchema).optional(),
    }), { char: { label: "caractéristiques" }, bodyShape: { label: "forme" }, footprint: { label: "emprise" }, size: { label: 'Taille' }, couvertPenalty: { label: 'Pénalité de Couvert' }, critique: { label: 'État d’un Coup Critique' }, traits: { label: 'Traits' } }).optional(),
    /** Facette NAVIRE (profil naval MDG 54-58). */
    ship: nommerChamps(z.strictObject({
      crew: z.number(),
      /** Longueur de coque en mètres. ENTIER ≥ 1 : c'est le domaine de la colonne « Taille » du
       *  tableau standard (MDG 55 l.17-24, bandes d'entiers contiguës depuis 1 m), que
       *  `shipSizeOfLength` (`src/engine/shipBuild.ts`) lit — une longueur hors domaine n'a pas de
       *  Taille, et le refus se pose ICI plutôt qu'au tirage. Mesuré 2026-09-02 : les 20 navires de
       *  `vehicles.json` sont entiers, de 3 à 130 m. */
      longueurM: z.number().int().min(1),
      /** Absent : ceux de son plan (`matsDuNavire`, `engine/coque.ts`). HEPG 11 l.58 ; TOS 23 l.9-21 */
      mats: z.number().int().min(1).optional(),
      capacity: z.number(),
      traits: z.array(navalTraitRefSchema),
      /** EER 014 l.7 */
      savoirDuPilote: savoirDuPiloteSchema.optional(),
    }), { crew: { label: "équipage" }, longueurM: { label: "longueur en mètres" }, mats: { label: "mâts", hint: "Vide : ceux de son plan" }, capacity: { label: "capacité" }, traits: { label: "Traits" }, savoirDuPilote: { label: 'Savoir du pilote' } }).optional(),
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
    ...champsDesVues,
  },
  {
    enc: { label: 'Encombrement (objet)', hint: 'Encombrement propre du véhicule, vide : il ne se porte pas ; un navire en a toujours un, qui pèse sur son renflouage' },
    chargement: {
      label: 'Chargement',
      hint: 'Points d’Encombrement que contient un véhicule terrestre ; en combat, les gens à bord y pèsent selon leur Taille',
    },
    traction: { label: 'Mode', hint: 'Animaux qui tirent le véhicule ou porteurs qui le mènent, de combien à combien, et la part du poids qu’ils se partagent' },
    purchase: { label: 'Facette Achat', hint: 'Prix et Disponibilité quand le livre les imprime ; sans prix, il ne se vend pas' },
    travel: { label: 'Facette Voyage', hint: 'Passage payant : vitesse du trajet, classes de passage' },
    voies: { label: 'Voies', hint: 'Ce que le véhicule parcourt, la première hors d’un trajet et pour son quai ; Mouvement et longueur là où le livre les fixe', inverseCodex: true },
    propulsions: { label: 'Propulsions', hint: 'Ce qui le meut, de la préférée à la dernière : Mouvement et équipage minimum, ou nombre de bêtes, et Spécialisation', inverseCodex: true },
    reparations: { label: 'Réparations', hint: 'Ce que le groupe répare en route, et ce que rend le chantier d’une ville ; vide : ce que dit sa table de coque' },
    tableDeCoque: { label: 'Table de coque', hint: 'Où porte un coup sur sa coque, et ses Blessures critiques ; vide : celle de sa voie' },
    upgrades: { label: 'Améliorations de série', hint: 'Celles qu’il porte dès sa conception, et dont ses valeurs ne tiennent pas compte', inverseCodex: true },
    plafond: { label: 'Altitude maximum', hint: 'En pieds, sans aucun Critique ; vide : le véhicule ne vole pas' },
    profondeurSure: { label: 'Profondeur sûre', hint: 'En pieds sous la surface ; plus bas, la coque subit la pression de sa voie ; vide : le véhicule ne plonge pas' },
    materiel: { label: 'Matériel de bord', hint: 'Ce que le véhicule garde à bord contre le feu et pour ses réparations, à l’état neuf', inverseCodex: true },
    postes: { label: 'Artillerie de série', hint: 'Les pièces montées, leur côté, leur nombre, les munitions de chacune, le prix de son tir et la station où elle se sert ; sans côté, la pièce tire de tous côtés. Les postes d’une scène les remplacent', inverseCodex: true },
    stations: { label: 'Stations', hint: 'Où l’on se tient à son bord, et combien y tiennent ; vide : sans limite', inverseCodex: true },
    bords: { label: 'Places à bord', hint: 'Combien de personnes de Taille Moyenne ou moins tiennent à l’intérieur et à l’extérieur ; vide : sans limite' },
    reserve: { label: 'Réserve', hint: 'La jauge que ses servants montent et descendent, et dont ses gestes se paient', inverseCodex: true },
    marche: { label: 'Marche', hint: 'Ce que son conducteur parcourt pour chaque point de sa réserve ; vide : elle ne se paie pas ainsi' },
    manoeuvre: { label: 'Manœuvrabilité', hint: 'Le DR du véhicule aux Tests de qui le manœuvre ; exigé d’un navire' },
    choc: { label: 'Choc', hint: 'Les Dégâts qu’il inflige à ce qu’il heurte ; le Mouvement y est celui de son Tour, 2 mètres pour 1', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    defense: { label: 'Défense', hint: 'Comment il se défend en mêlée ; vide : il ne se défend pas, et se touche d’office à l’arrêt' },
    hull: {
      label: 'Facette Coque',
          hint: 'Profil à PV de la coque : Endurance et Blessures, emprise, Taille et couvert, et Traits quand elle en a',
    },
    ship: { label: 'Facette Navire', hint: 'Équipage, longueur et capacité du profil naval' },
    ponts: { label: 'Ponts', hint: 'Les cartes box-drawing des ponts, du plus bas au plus haut, puis la hauteur au-dessus de la flottaison de chaque glyphe de case' },
    dessins: {
      label: 'Dessins de la coque',
      hint: 'Le dessin vectoriel de la seule coque, de la flottaison au pont le plus bas au-dessus de la cale, vu de trois quarts, nu (sans métadonnées, sans nom posé sur ses formes), sur fond transparent, symétrique bord à bord : au cap S (proue vers le spectateur, retourné au cap E) et au cap N (proue au loin, retourné au cap O). Son cadre exact (viewBox) se calcule du plan des ponts : l’origine au centre du plan, à la flottaison, une case de 92 de large sur 46 de haut ; la galerie des décors le donne pour chaque navire. Ponts, rouf et décors de bord se dessinent par le plateau.',
    },
    amenagement: {
      label: 'Aménagement des ponts',
      hint: 'Les pièces des ponts (une carte par pont : un point hors pièce, un accent circonflexe pour une trappe, sinon une lettre de la légende), les sols hors des cases, les décors à bord, et ce que chaque Amélioration y ajoute',
    },
    ...metaDesVues,
  },
  {
    codex: { keys: ['vehicles'] },
    edit: { dataset: 'vehicles' },
  },
  {
    espace: { marqueurs: ['ship'] },
    /** MDG 55 l.26, MDG 56 l.3-7, l.115 */
    affinerEntree: (entree) =>
      ouvrirPortees(affinerAvecCatalogues(entree.superRefine((v, ctx) => {
        const { id, ship: navire, manoeuvre, propulsions, voies, stations, ponts, dessins, vues, sommetDesVues, hull, amenagement } = v as { id: string; ship?: unknown; manoeuvre?: number; propulsions?: unknown; voies: { voie: { id: string } }[]; stations?: { station: { id: string } }[]; ponts?: [string[], Record<string, number>]; dessins?: Partial<Record<'S' | 'N', string>>; vues?: Partial<Record<'S' | 'N', string>>; sommetDesVues?: number; hull?: { footprint?: number }; amenagement?: Amenagement };
        if (navire && (v as { enc?: number | null }).enc == null) ctx.addIssue({ code: 'custom', path: ['enc'], message: `${id} : un navire sans Encombrement propre ne se renfloue pas à son poids` }); // MDG 67 l.9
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
        refuserLesVues({ id, vues, sommetDesVues }, hull?.footprint ?? 1, ctx);
        const { bords: aCharge, chargement } = v as { bords?: { chargement?: number }[]; chargement?: number };
        if (chargement !== undefined && aCharge?.some((b) => b.chargement !== undefined)) ctx.addIssue({ code: 'custom', path: ['chargement'], message: `${id} : son chargement se dit une fois, au véhicule ou à ses bords` });
        const { marche, reserve } = v as { marche?: unknown; reserve?: unknown };
        if (marche && !reserve) ctx.addIssue({ code: 'custom', path: ['marche'], message: `${id} : une marche sans la réserve qui la paie` });
        if (marche && (propulsions as { betes?: unknown }[] | undefined)?.some((p) => p.betes)) ctx.addIssue({ code: 'custom', path: ['marche'], message: `${id} : un véhicule que meut sa réserve n’est tiré par aucune bête` });
        const { bords, defense, postes } = v as { bords?: { id: string; closed?: true; trappe?: { id: string } }[]; defense?: { station: { id: string } }; postes?: z.infer<typeof posteDeSerieSchema>[] };
        const declaree = (s: { id: string } | undefined) => !s || !!stations?.some(({ station }) => station.id === s.id);
        if (marche && (v as { choc?: unknown }).choc && !defense) ctx.addIssue({ code: 'custom', path: ['defense'], message: `${id} : un engin qui éperonne dit qui le conduit` });
        if (!declaree(defense?.station)) ctx.addIssue({ code: 'custom', path: ['defense', 'station'], message: `${id} : sa défense nomme une station qu’il n’a pas` });
        bords?.forEach(({ closed, trappe }, i) => {
          if (trappe && (!closed || !declaree(trappe))) ctx.addIssue({ code: 'custom', path: ['bords', i, 'trappe'], message: `${id} : la trappe d’un bord fermé est une de ses stations` });
        });
        // EW 16 l.17-31 ; EW 19 l.5-9
        postes?.forEach(({ station, cout }, i) => {
          if (!declaree(station)) ctx.addIssue({ code: 'custom', path: ['postes', i, 'station'], message: `${id} : la pièce se sert d’une station qu’il n’a pas` });
          if (cout && cout.en.id !== (reserve as { id: string } | undefined)?.id) ctx.addIssue({ code: 'custom', path: ['postes', i, 'cout'], message: `${id} : le tir se paie sur une réserve qu’il n’a pas` });
        });
        if (navire && !propulsions) ctx.addIssue({ code: 'custom', path: ['propulsions'], message: `${id} : navire sans propulsion` });
        if (navire && manoeuvre === undefined) ctx.addIssue({ code: 'custom', path: ['manoeuvre'], message: `${id} : navire sans Manœuvrabilité` });
        voies.forEach(({ voie }, i) => {
          if (voies.findIndex((w) => w.voie.id === voie.id) !== i) ctx.addIssue({ code: 'custom', path: ['voies', i, 'voie'], message: `${id} : la voie « ${voie.id} » est répétée` });
        });
        stations?.forEach(({ station }, i) => {
          if (stations.findIndex((w) => w.station.id === station.id) !== i) ctx.addIssue({ code: 'custom', path: ['stations', i, 'station'], message: `${id} : la station « ${station.id} » est répétée` });
        });
      }), (lire) => {
        const cat = lire.catalogueLu('propulsion', 'voieDeDeplacement', 'tableDeCoque');
        const pieces = lire.catalogueLu('engin', 'trapping', 'weaponGroup');
        const competences = lire.specialisations('skill');
        return (v, ctx) => {
          const { id, propulsions, voies, stations, tableDeCoque, ship, plafond, profondeurSure, postes } = v as { id: string; postes?: z.infer<typeof posteDeSerieSchema>[]; plafond?: number; profondeurSure?: number; propulsions?: { propulsion: { id: string }; betes?: unknown; m?: number; spec?: string }[]; ship?: unknown; stations?: { station: { id: string } }[]; voies: { voie: { id: string } }[]; tableDeCoque?: { id: string } };
          if (plafond === undefined && voies.some(({ voie }) => entreeDe('voiesDeDeplacement', voie.id, cat())?.procedure === 'air'))
            ctx.addIssue({ code: 'custom', path: ['plafond'], message: `${id} : un aéronef sans altitude maximum` });
          if ((profondeurSure === undefined) === voies.some(({ voie }) => entreeDe('voiesDeDeplacement', voie.id, cat())?.procedure === 'plongee'))
            ctx.addIssue({ code: 'custom', path: ['profondeurSure'], message: `${id} : une voie sous la surface va avec une profondeur sûre` });
          postes?.forEach((piece, i) => {
            for (const munition of munitionsRefusees(piece, pieces())) ctx.addIssue({ code: 'custom', path: ['postes', i, 'munitions', munition], message: `${id} : munition « ${munition} » que la pièce « ${piece.engin.id} » ne charge pas` });
          });
          const tables = tableDeCoque ? [tableDeCoque.id] : voies.map(({ voie }) => entreeDe('voiesDeDeplacement', voie.id, cat())?.tableDeCoque?.id);
          const aColonnes = tables.find((t) => entreeDe('tablesDeCoque', t, cat())?.tirage?.selon === 'propulsion');
          if (aColonnes !== undefined && !propulsions?.some(({ propulsion }) => entreeDe('propulsions', propulsion.id, cat())?.colonne))
            ctx.addIssue({ code: 'custom', path: [tableDeCoque ? 'tableDeCoque' : 'voies'], message: `${id} : la table de coque « ${aColonnes} » se lit selon la propulsion, et aucune des siennes n'a de colonne` });
          propulsions?.forEach(({ propulsion, betes, m, spec }, i) => {
            if (propulsions.findIndex((p) => p.propulsion.id === propulsion.id) !== i) ctx.addIssue({ code: 'custom', path: ['propulsions', i, 'propulsion'], message: `${id} : la propulsion « ${propulsion.id} » est répétée` });
            const entree = entreeDe('propulsions', propulsion.id, cat());
            if (entree && !!entree.station !== !!betes)
              ctx.addIssue({ code: 'custom', path: ['propulsions', i, 'propulsion'], message: `${id} : la propulsion « ${propulsion.id} » se meut ${entree.station ? 'par des bêtes' : 'par un équipage'}` });
            if (entree?.station && !stations?.some(({ station }) => station.id === entree.station!.id))
              ctx.addIssue({ code: 'custom', path: ['stations'], message: `${id} : la propulsion « ${propulsion.id} » exige la station « ${entree.station.id} »` });
            if (ship && m === undefined)
              ctx.addIssue({ code: 'custom', path: ['propulsions', i, 'm'], message: `${id} : la propulsion « ${propulsion.id} » d’un navire exige son Mouvement` });
            if (entree?.station && m !== undefined && !entree.localisations.length)
              ctx.addIssue({ code: 'custom', path: ['propulsions', i, 'propulsion'], message: `${id} : la propulsion « ${propulsion.id} » meut un navire sans Localisation qui l’arrête` });
            // MDG 60 l.8 ; LDB 09 l.569
            const competence = entree?.skill;
            if (spec === undefined && competence && competence.spec === undefined && competences.estSpecialisable(competence.id))
              ctx.addIssue({ code: 'custom', path: ['propulsions', i, 'spec'], message: `${id} : la propulsion « ${propulsion.id} » exige la Spécialisation de sa Compétence` });
          });
        };
      }), [BORDS_DU_VEHICULE]),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
