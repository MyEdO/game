/**
 * Schéma zod d'un PROJET DE SCÈNE (`ProjectDoc`, `src/noyau/worldMap.ts`) — le paquet de campagne
 * auto-suffisant `{ type: 'projet', id, label, versionContenu, narratif, scenes, worldMap?, activeAxes? }`.
 *
 * C'est la porte UNIQUE du seam `parseProject`. Le document ADOPTE la fabrique `document()`
 * (`../grammaire/document.ts`, #1552) en famille `config` — même code que les defs de configuration
 * sur objet unique (patron `defs/crew-morale.ts`) : l'enveloppe pose `type`, `id`, `label`, `desc`,
 * `icon` et la provenance (`source` ∨ `maison`), la fabrique scelle, et les sémantiques restantes du
 * seam passent par `options.affinerEntree` — FK intra-document des références narratives
 * (`refsNarrativesPendantes` : `entity.presetId`, Effects). `activeAxes` résout au registre par `refs('axe')`. Les invariants du bloc narratif restent portés par
 * `narratifSchema`. Anti-collisions et résolutions de spécialisation restent des `superRefine`. La racine
 * OUVRE la portée des scènes (`ouvrirPortees`, `SCENES_DU_PROJET`) : une scène visée est un `ref(portee)`,
 * jugé contre les `scenes` du MÊME projet, hors de l'index des ids ; et celle des objets de la campagne
 * (`OBJETS_DU_PROJET`) : les références de cette portée absentes du catalogue sont jugées
 * contre `narratif.objets` ; et celle des lieux de la carte (`LIEUX_DU_PROJET`) : le lieu d'un Effet `openPort` est jugé
 * contre les `worldMap.places` du MÊME projet (#5473).
 *
 * L'ENVELOPPE est PLATE (#1467 L1b) : les champs d'identité vivent à la RACINE, sans poche `meta`.
 * L'identité n'est plus facultative (arbitrage utilisateur 2026-08-31, AskUser verbatim : « Un projet
 * se NOMME avant d'être enregistré (Recommandé) ») : `id` et `label` sont posés REQUIS par
 * l'enveloppe, `versionContenu` l'est ici — le trio d'identité de #766 était déjà tout-ou-rien, il
 * devient toujours-vrai, et son `superRefine` meurt avec l'optionalité qui le motivait.
 * Aucun numéro de forme : ce schéma EST le contrôle de format du document (#2404).
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { nommerChamps, nommerNoeud, metaDesChamps, type MetaChamp } from '../grammaire/meta';
import { refs } from '../grammaire/ref';
import { OBJETS_DU_PROJET } from '../grammaire/valeurs';
import { listeCle, marquerCollection, marqueDeRecord, ouvrirPortees } from '../grammaire/collection-cle';
import { slugId } from '../slug';
import { SCENES_DU_PROJET } from './communs';
import { LIEUX_DU_PROJET } from '../grammaire/route';
import { sceneSchema } from './scene';
import { worldMapSchema } from './worldmap';
import { narratifSchema, type NarratifBlock } from './narratif';
import { refsNarrativesPendantes, type NarratifAReferences } from './refs-narratives';
import { PREFIXES_D_ID_DE_HEROS } from '../../../lib/idDeHerosDuRoster';

/** Provenance d'une campagne AUTHORÉE À L'ÉDITEUR : aucun livre ne la publie, et un folio ne se
 *  devine pas. SOURCE UNIQUE — posée par l'éditeur sur un projet qu'il nomme pour la première fois
 *  (`src/ui/editor/Editor.tsx`). */
export const MAISON_PROJET_AUTHORE =
  'campagne authorée à l’éditeur de scènes — aucun livre ne la publie, le document ne cite aucun folio à sa racine';

const clesReserveesDuRecord = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype']);
const cleRegionSchema = z.string().min(1).refine(
  (cle) => cle === slugId(cle) && !clesReserveesDuRecord.has(cle),
  { error: ({ input }) => `Clé de région « ${String(input)} » invalide.` },
);
const metaRegions: MetaChamp = { label: 'Régions', texte: { regime: 'designation' } };
const regionsDeProjetSchema = marquerCollection(z.record(cleRegionSchema, z.tuple([
  nommerNoeud(z.string().min(1), { nom: 'Nom' }),
  nommerNoeud(refs(SCENES_DU_PROJET).min(1), { nom: 'Scènes' }),
])), marqueDeRecord());

export type RegionsDeProjet = z.output<typeof regionsDeProjetSchema>;
const regionsDuPaquet = z.preprocess((regions, ctx) => {
  if (typeof regions === 'object' && regions !== null && Object.prototype.hasOwnProperty.call(regions, '__proto__')) {
    ctx.addIssue({ code: 'custom', path: ['__proto__'], message: 'Clé de région « __proto__ » invalide.' });
  }
  return regions;
}, regionsDeProjetSchema).optional();
const scenesDuPaquet = listeCle(sceneSchema, 'id', {
  min: { taille: 1, message: 'le projet ne porte aucune scène : il en faut au moins une pour l’ouvrir ou le jouer.' },
});

const refuserLesAffiliationsDoubles = ({ regions }: { regions?: RegionsDeProjet }, ctx: z.RefinementCtx): void => {
  if (regions === undefined) return;
  const regionsParScene = new Map<string, string>();
  for (const [region, [, scenes]] of Object.entries(regions)) scenes.forEach((id, i) => {
    const premiere = regionsParScene.get(id);
    if (premiere === undefined) regionsParScene.set(id, region);
    else ctx.addIssue({ code: 'custom', path: ['regions', region, 1, i], message: `La scène « ${id} » est déjà rattachée à la région « ${premiere} ».` });
  });
};

/** CRB 046 l.5, l.89 ; LDB 22 l.64 */
export const regionsDuPaquetSchema = ouvrirPortees(nommerChamps(z.object({
  scenes: scenesDuPaquet,
  regions: regionsDuPaquet,
}), { scenes: { label: 'Scènes' }, regions: metaRegions }).superRefine(refuserLesAffiliationsDoubles), [SCENES_DU_PROJET]);

/** Handle du document de projet : le schéma sert `parseProject`, `meta`/`exposition` le registre. */
export const projetDoc = document(
  'projet',
  'config',
  {
    /** Numéro de CONTENU de l'auteur (dédup d'import : même `id`, version supérieure → remplacement
     *  proposé), jamais un numéro de forme. */
    versionContenu: z.number(),
    auteur: z.string().min(1).optional(),
    scenes: scenesDuPaquet,
    worldMap: worldMapSchema.optional(),
    regions: regionsDuPaquet,
    /** Axes de forces et faiblesses déclarés par le projet (#409). */
    activeAxes: refs('axe').optional(),
    narratif: narratifSchema,
  },
  {
    versionContenu: { label: 'Version de contenu', hint: "Numéro de l'auteur, comparé à l'import (dédup de bibliothèque)" },
    auteur: { label: 'Auteur', texte: { regime: 'designation' } },
    scenes: { label: 'Scènes' },
    worldMap: { label: 'Carte du monde' },
    regions: metaRegions,
    activeAxes: { label: 'Axes actifs', texte: { regime: 'technique', usage: 'ids des axes actifs du registre' } },
    narratif: { label: 'Bloc narratif' },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison:
          "paquet de campagne (conteneur d'application : scènes, carte du monde, bloc narratif) — le Codex expose des fiches de RÈGLE, pas un document de campagne ; les règles qu'un projet référence y sont déjà exposées par leurs propres documents.",
      },
    },
    edit: {
      none: "édité par l'ÉDITEUR DE SCÈNES (`src/ui/editor/Editor.tsx`), jamais par un formulaire d'atelier du Codex — aucune catégorie Codex ne l'expose",
    },
  },
  {
    affinerEntree: (entree) =>
      ouvrirPortees(nommerChamps(entree, {
        ...metaDesChamps(entree),
        id: { label: 'Identifiant', texte: { regime: 'technique', usage: 'id stable du projet' } },
        label: { label: 'Nom', texte: { regime: 'designation' } },
        labelF: { label: 'Nom féminin', texte: { regime: 'designation' } },
        desc: { label: 'Description', texte: { regime: 'document', horsContrat: { motif: 'sans-saisie-campagne', preuve: 'src/ui/editor/Editor.tsx:Avancé' } } },
        maison: { label: 'Maison', texte: { regime: 'technique', usage: 'diagnostic de provenance documentaire du projet' } },
        icon: { label: 'Icône', texte: { regime: 'technique', usage: 'id de l’icône du projet' } },
      }).superRefine((valeur, ctx) => {
        const doc = valeur as { scenes: { id: string; entities?: { id: string; kind: string }[] }[]; worldMap?: unknown; narratif: NarratifAReferences & NarratifBlock; regions?: RegionsDeProjet };
        /** FK INTRA-document (#671, #679) : toute référence narrative des scènes (`presetId` d'entité,
         *  `documentId`/`indiceId`/`stade` d'Effect, Flows portés compris) et de la carte du monde résout
         *  au narratif du document — visiteur unique `./refs-narratives.ts`. */
        for (const f of refsNarrativesPendantes(doc, doc.narratif)) ctx.addIssue({ code: 'custom', path: [...f.chemin], message: f.message });
        /** Un personnage s'identifie par son id dans toute la campagne, parmi les héros compris : sa fiche gardée et
         *  l'acteur en jeu qu'il devient hors de sa scène se lisent par cet id. Le doublon DANS une scène reste celui de sa
         *  liste (`listeCle`). #5350 */
        const sceneDuPersonnage = new Map<string, string>();
        doc.scenes.forEach((scene, i) => (scene.entities ?? []).forEach((ent, j) => {
          if (ent.kind !== 'personnage') return;
          const deHeros = PREFIXES_D_ID_DE_HEROS.find((p) => ent.id.startsWith(p));
          if (deHeros) ctx.addIssue({ code: 'custom', path: ['scenes', i, 'entities', j], message: `« ${ent.id} » refusé : « ${deHeros} » préfixe l’id d’un héros, un personnage ne le prend pas.` });
          const premiere = sceneDuPersonnage.get(ent.id);
          if (premiere === undefined) sceneDuPersonnage.set(ent.id, scene.id);
          else if (premiere !== scene.id) ctx.addIssue({ code: 'custom', path: ['scenes', i, 'entities', j], message: `« ${ent.id} » dupliqué : « id » identifie le personnage dans toute la campagne, la scène « ${premiere} » le porte déjà.` });
        }));
        refuserLesAffiliationsDoubles(doc, ctx);
      }), [SCENES_DU_PROJET, OBJETS_DU_PROJET, LIEUX_DU_PROJET]),
  },
);

/** `ProjectDoc` — le document SCELLÉ, porte unique du seam `parseProject`. */
export const projetSchema = projetDoc.schema;
