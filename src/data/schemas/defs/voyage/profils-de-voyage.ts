/**
 * Schéma de `profils-de-voyage.json` — les profils du voyage par Étapes (EDOC 050 ; Lustria 83 ; LSS 34-37 ; SYL 09), que désigne une
 * région de la carte (`Region.profilDeVoyage`). Un profil porte la longueur et la durée d'une Étape (`kmParEtape`, `etapesMax`,
 * `joursParEtape`), les modificateurs de leur nombre, appliqués dans l'ordre sur le total courant (`stageCount`), le Test au
 * départ qui le change encore (`orientation`), ce que le groupe joue à l'arrivée (`arrivee`), les saisons dont l'Étape tire sa météo (`saisons`), les Activités qu'on y
 * tient (`activites`), et les tables de rencontre que tire chaque Étape (`tablesDEtape`, `tables.json`), au dé qui en décide
 * s'il en a un (`cadence`), ou chaque jour (`tablesDuJour`). Exactement un profil est `parDefaut` : celui d'une route sans
 * profil déclaré.
 * MyEdO/game#6498 ; MyEdO/game#6551 ; MyEdO/game#7490
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import {
  cadenceDeRencontreSchema,
  modificateurDEtapesSchema,
  rencontresEnPleineNatureSchema,
  tableDuJourSchema,
} from '../../grammaire/profilDeVoyage';
import { ref, refs } from '../../grammaire/ref';
import { raffinementDeCatalogue } from '../../grammaire/raffinement';
import { entreeDe } from '../../catalogue/catalogue';
import { formuleSansActeurSchema } from '../../grammaire/valeurs/formules';
import { idDeCoucheSchema } from '../../grammaire/valeurs/motifs';
import { CIBLE_D_APPARTENANCE } from '../../grammaire/sousListes';
import { mecaniqueDe, passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from '../../grammaire/mecanique/regimes';

export const file = 'profils-de-voyage.json';
export const famille = 'entite';

/** Un profil a une saison sans lieu : celle d'une route qui ne passe par aucun lieu des autres (`saisonDuProfil`). LSS 35 l.13 */
const verifierLesSaisons = raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('saisonDeMeteo');
  return (v, ctx) => {
    for (const [i, { id, saisons }] of (v as readonly { id: string; saisons: readonly string[] }[]).entries())
      if (saisons.every((s) => entreeDe('weather', s, cat())?.lieu)) ctx.addIssue({ code: 'custom', path: [i, 'saisons'], message: `${file} › ${id} : chaque saison nomme un lieu, aucune ne vaut hors d’eux.` });
  };
});

const doc = document(
  'profils-de-voyage',
  famille,
  {
    parDefaut: z.literal(true).optional(),
    /** EDOC 050 l.22 ; LSS 34 l.7 */
    kmParEtape: formuleSansActeurSchema,
    /** EDOC 050 l.5 */
    etapesMax: z.number().int().min(1).optional(),
    /** Les jours de marche d'une Étape (`vitesseSurLaRoute`) : une Étape de plus les ajoute au trajet. LSS 34 l.5-7 */
    joursParEtape: z.number().int().min(1).optional(),
    modificateurs: z.array(modificateurDEtapesSchema),
    /** Le Test au départ du trajet qui change son nombre d'Étapes, un Flow de la famille de scène joué par `runFlow`
     *  (`etapeOrientation`, `src/noyau/travelPostes.ts`). EDOC 050 l.9 ; Lustria 83 l.17 */
    orientation: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
    /** La Phase d'arrivée du groupe à son lieu, un Flow de la famille de scène (`arriverAuTerme`, `src/noyau/arriveeDuVoyage.ts`). EDOC 055 l.15 */
    arrivee: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
    /** Les saisons dont l'Étape tire sa météo, celle du début le plus récent à la date (`saisonDuProfil`). EDOC 052 l.5 ;
     *  Lustria 83 l.21, l.25 */
    saisons: refs('saisonDeMeteo', { min: 1 }),
    /** Celles de `saisons` où l'on part en expédition ; absent : toutes (`enSaison`, `src/noyau/tourDeCampagne/conduite.ts`). Lustria 83 l.21 */
    saisonsPropices: refs('saisonDeMeteo', { min: 1 }).optional(),
    /** Le jet de météo d'Étape admet le décalage de la région (`decalageMeteoDeLaRoute`). EDOC 052 l.17-21 */
    decalageDeLatitude: z.literal(true).optional(),
    /** Les journées d'une Étape s'y résument (`etapeResumee`, `src/noyau/worldMap.ts`) : aucun Test de camp la nuit, un Test
     *  de Faim à la fin de l'Étape, un fourrage qui nourrit pour l'Étape. Lustria 83 l.17, l.76, l.119 */
    journeesResumees: z.literal(true).optional(),
    /** La couche qui tient lieu de ciel et de relief au paysage du voyage (`paysageDuVoyage`, `src/hote/ecran/voyage.ts`). */
    relief: idDeCoucheSchema.optional(),
    /** La couche d'une nuit au campement dans ce pays (`paysageDeLaHalte`, `src/hote/ecran/voyage.ts`) ; absente, `halte-feu`. */
    halte: idDeCoucheSchema.optional(),
    /** EDOC 053 l.5 ; LSS 36 l.7 */
    activites: refs('activity', { min: 1 }).optional(),
    /** Les passifs de chaque voyageur du départ à l'arrivée, et de qui se tient à un lieu à explorer (`passifsDuVoyage`).
     *  LSS 36 l.9 ; Lustria 83 l.66 */
    passive: passifsDe().optional(),
    /** Le dé de l'Étape qui décide de sa rencontre, à la place du dé du jour (`rencontresDuJour`). LSS 37 l.5-7 */
    cadence: cadenceDeRencontreSchema.optional(),
    // EDOC 054 l.3-7 ; Lustria 83 l.108, l.131 ; LSS 37
    tablesDEtape: refs('table', { min: 1 }).optional(),
    /** Les tables que tire chaque jour, au lieu du dé de péril du modèle : la première dont le lieu est celui du jour.
     *  SYL 09 l.51-55, l.130 ; SYL 10 l.25 ; SYL 11 l.29 */
    tablesDuJour: z.array(tableDuJourSchema).min(1).optional(),
    /** Ce que tire un jour hors des routes, au lieu du dé de péril du modèle, sous la règle optionnelle
     *  `voyage-en-pleine-nature` (`deEnPleineNature`, `src/noyau/rencontresDeVoyage.ts`). DSLF 113 */
    enPleineNature: rencontresEnPleineNatureSchema.optional(),
    /** Le Groupe de ceux qui attaquent un groupe en route (`dangersDeLaRoute`). LDB 51 l.221 ; EDOC 054 l.48 ;
     *  MyEdO/game#7502 */
    agresseurs: ref('groupe', undefined, CIBLE_D_APPARTENANCE),
    /** Les milieux de toute route, en plus de ceux du site qu'elle traverse. EDOC 051 l.3 */
    milieuxDesRoutes: refs('milieu', { min: 1 }),
  },
  {
    parDefaut: { label: 'Profil par défaut', hint: 'Le profil d’une route dont aucune région ne déclare de profil de voyage' },
    kmParEtape: { label: 'Kilomètres par Étape', hint: 'La longueur d’une Étape, d’où vient le nombre d’Étapes d’une route qui ne le fixe pas' },
    etapesMax: { label: 'Étapes au plus', hint: 'Le nombre d’Étapes que la longueur seule ne dépasse pas ; absent, sans plafond' },
    joursParEtape: { label: 'Jours par Étape', hint: 'Les jours de marche d’une Étape : le trajet dure ce que durent ses Étapes ; absent, il dure ses kilomètres' },
    modificateurs: { label: 'Modificateurs d’Étapes', hint: 'Appliqués dans l’ordre sur le nombre d’Étapes du trajet, chacun quand sa Condition sur le groupe en route est vraie' },
    orientation: { label: 'Orientation au départ', hint: 'Le Test que le groupe tente avant le départ pour changer le nombre d’Étapes du trajet' },
    arrivee: { label: 'Phase d’arrivée', hint: 'Ce que le groupe joue en arrivant au lieu, au terme d’un trajet par Étapes ; absent, rien' },
    saisons: { label: 'Saisons de météo', hint: 'Les saisons dont l’Étape tire sa météo, celle dont le début est le plus récent à la date' },
    saisonsPropices: { label: 'Saisons propices', hint: 'Les saisons où les compagnies partent en expédition ; hors d’elles, elles attendent' },
    decalageDeLatitude: { label: 'Décalage de latitude', hint: 'Le jet de météo d’Étape admet le décalage de météo de la région' },
    journeesResumees: { label: 'Journées résumées', hint: 'L’Étape résume ses journées : aucun Test de camp la nuit, un seul Test de Faim à la fin de l’Étape pour qui la finit à jeun, un fourrage qui nourrit pour toute l’Étape' },
    relief: { label: 'Relief du paysage', hint: 'La couche qui remplace le ciel et le relief à l’écran du voyage ; absente, le paysage du plein air' },
    halte: { label: 'Campement du soir', hint: 'Le dessin d’une nuit au campement dans ce pays ; absent, le feu au bord d’une forêt de sapins' },
    activites: { label: 'Activités de voyage', hint: 'Les Activités qu’on peut tenir à l’Étape ; absentes : toute Activité de voyage' },
    passive: { label: 'Effets passifs', hint: 'Ce que subit chaque voyageur du départ à l’arrivée, et à un lieu à explorer' },
    cadence: { label: 'Dé de rencontre de l’Étape', hint: 'Le dé qui décide si l’Étape tire une rencontre, à la place du dé de rencontre du jour ; absent, chaque Étape en tire une' },
    tablesDEtape: { label: 'Tables de rencontre d’Étape', hint: 'Les tables de rencontre que tire chaque Étape : celles du lieu de l’Étape, à la catégorie que tirent ses Activités quand elles en portent une' },
    tablesDuJour: { label: 'Tables de rencontre du jour', hint: 'Les tables que tire chaque jour de trajet, au lieu du dé de péril : la première dont le lieu est celui du jour' },
    enPleineNature: { label: 'Rencontres hors des routes', hint: 'Le dé et les tables d’un jour à travers champs, au lieu du dé de péril ; absentes, celles de la route' },
    agresseurs: { label: 'Agresseurs', hint: 'Le Groupe de ceux qui attaquent un groupe en route, là où l’embuscade de la route ne nomme pas ses participants' },
    milieuxDesRoutes: { label: 'Milieux des routes', hint: 'Les milieux de toute route, où ses agresseurs se trouvent en plus de ceux du site qu’elle traverse' },
  },
  {
    codex: { keys: ['profilsDeVoyage'] },
    edit: { dataset: 'profilsDeVoyage' },
  },
  {
    exiges: ['source'],
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const profils = v as readonly { id: string; parDefaut?: true; tablesDEtape?: unknown; tablesDuJour?: unknown }[];
      profils.forEach((p, i) => {
        if (!p.tablesDEtape && !p.tablesDuJour) ctx.addIssue({ code: 'custom', path: [i, 'tablesDEtape'], message: `profil de voyage « ${p.id} » : aucune table de rencontre, ni d’Étape ni du jour.` });
      });
      const parDefaut = profils.filter((p) => p.parDefaut);
      if (parDefaut.length !== 1)
        ctx.addIssue({ code: 'custom', path: parDefaut.length ? [profils.indexOf(parDefaut[1]!), 'parDefaut'] : [], message: `profils de voyage : exactement un profil est par défaut, pas ${parDefaut.length ? parDefaut.map((p) => `« ${p.id} »`).join(', ') : 'aucun'}.` });
    }).check(verifierLesSaisons),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
