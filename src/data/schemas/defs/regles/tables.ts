import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/**
 * Schéma de `tables.json` — Tables d'EFFETS référençables (`EffectTable`, `src/data/effectTables.ts`).
 * Rangées `[min,max] → GameOp[]` tirées par l'op `rollTable` variante `table: { id }`, ou par l'intermède
 * (`jouerLaRangee`, `noyau/rangeesDeTable.ts`), seul à jouer leurs ops du monde et leur `consequence` : `rollTable` refuse
 * une table qui en porte (#5650). Miroir de `mutationTables` mais la rangée porte des `GameOp` validées par leur charge
 * stricte au lieu d'un id de mutation.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../../grammaire/couverture-table';
import { catalogStakeSchema, deplacementDuVortexSchema } from '../../grammaire/mecanique/tests';
import { executeesDe, mecaniqueDe } from '../../grammaire/mecanique/opsRecursives';
import { REGIMES_DE_SCENE, REGIMES_DU_MONDE } from '../../grammaire/mecanique/regimes';
import { estNomDOpDuGroupe, estOpDeLaBourseDuGroupe } from '../../../../engine/famillesDOps';
import type { GameOp } from '../../grammaire/mecanique/typesDesOps';
import { flowPorteUneOp, type Flow } from '../../../../engine/flowCore';
import { MODELES_DE_PROGRESSION } from '../../../../engine/modeleDeProgression';
import { dir8Schema, enumNomme, rencontreDefavorableSchema } from '../../grammaire/valeurs/enums';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { flowDeConsommableSchema } from '../../grammaire/mecanique/usages';
import { obstacleDePoursuiteSchema } from '../../grammaire/valeurs/poursuite';
import { plageOuverteSchema } from '../../grammaire/valeurs/plages';
import { estUneFaute, ref, refs } from '../../grammaire/ref';
import { META_PROSE, champsProse, proseAdressable } from '../../grammaire/prose';
import { evenementEnGeoleSchema } from '../../grammaire/geole';
import { conscienceSchema } from '../../grammaire/conscience';
import { graviteSchema } from '../../grammaire/justice';
import {
  conditionCondCtxSchema,
  remplacementDeTableSchema,
  tirageDuGroupeSchema,
} from '../../grammaire/campagne';

export const file = 'tables.json';
export const famille = 'entite';

/** La poussée et l'invocation d'une rangée se jouent en combat (`crochetDePoussee`, `crochetsDInvocation`), tirées d'un conteneur
 *  qui les admet (`tablesJoueesSans`). #5698 ; RM 48 l.437 */
const opsDeRangee = executeesDe(mecaniqueDe({ 'grantTrait.choix': 'admis', 'grantPsychTrait.envers': 'admis', ...REGIMES_DU_MONDE, poussees: 'admis', opsDuWalkerDeCombat: 'admis' }).gameOp);

/** La conséquence d'une rangée d'une table de RENCONTRE (`nature: 'rencontre'`), une scène du groupe : la famille de scène.
 *  Celle de toute autre table se restreint à la famille du monde (`conseqDuMonde`, `formeDeLaNature`). */
const conseqDeScene = mecaniqueDe(REGIMES_DE_SCENE).flow;
const conseqDuMonde = mecaniqueDe(REGIMES_DU_MONDE).flow;

/** Ce que devient l'effet voulu de la potion gâtée. VDM 75 l.80, l.174 */
const effetVouluSchema = enumNomme({ perdu: 'Perdu', garde: 'Gardé' });

/** Ce que fait un vortex à la rangée tirée du Tableau de mouvements : un cap de la grille, sur place, ou sa disparition.
 *  VDM 10 l.84-97 */
export const mouvementDeVortexSchema = z.union([dir8Schema, enumNomme({ immobile: 'Ne bouge pas', disparition: 'Disparaît' })]);

/** Une rangée peut porter un `id` stable (une rangée tirée par une étape de cascade, `TableStepRow.id`), l'adresse
 *  de sa prose au livre (`descRef`, jamais recopiée) et, après ses `ops` jouées d'office, sa `consequence` : la suite
 *  MÉCANIQUE en grammaire (`Flow`, Test et choix compris) de la famille `conseq`, comme la rangée d'événement de mer
 *  (`sea-events.json`), jouée par `runFlow` sous le porteur que nomme le site qui tire la rangée (`jouerLaRangee`),
 *  `pourTous`, une fois l'intermède pour chacun de ses participants (`finishInterludeEvent`, LSS 41 l.41) ;
 *  `defavorable`, la rencontre qui s'annonce hors des routes (`rencontreDefavorableSchema`) ;
 *  `gagne`, le feu qui prend à une autre partie de la coque (`noyau/incendieDeCoque.ts`, MDG 68 l.37) ;
 *  `conscience`, ce que la rangée change au travail de l'employé qui la tire (`conscienceSchema`) ;
 *  `foisLeRevenu`, ce que multiplie du revenu, selon la gravité, le pot-de-vin de qui la tire ; une gravité absente se refuse. DSLF 096 l.13-18 ;
 *  `maison`, la raison des valeurs que ses ops et sa conséquence posent là où le livre laisse la main au MJ (AGENTS.md
 *  règle 7) ; `source`, la ligne du livre d'une rangée dont aucune adresse unique ne rend le texte (`descRef`). */
function rangeeDeConsequence<C extends z.ZodType>(conseq: C) {
  const champsDeRangee = { ...plageOuverteSchema.shape, id: z.string().optional(), label: z.string().optional(), ops: opsDeRangee, consequence: conseq.optional(), obstacle: obstacleDePoursuiteSchema.optional(), enGeole: evenementEnGeoleSchema.optional(), pourTous: z.literal(true).optional(), defavorable: rencontreDefavorableSchema.optional(), gagne: z.literal(true).optional(), mouvementDuVortex: mouvementDeVortexSchema.optional(), conscience: conscienceSchema.optional(), foisLeRevenu: z.partialRecord(graviteSchema, z.number().int().positive()).optional(), effetVoulu: effetVouluSchema.optional(), maison: maisonSchema.optional(), source: sourceRefSchema.optional() };
  const rangeeAdressee = proseAdressable(z.strictObject(champsDeRangee), { type: 'tables', exigeProse: false, porteurs: ['descRef'] }) as unknown as
    z.ZodObject<typeof champsDeRangee & ReturnType<typeof champsProse>, z.core.$strict>;
  return nommerChamps(rangeeAdressee.refine(({ ops }) => ops.length === 1 || !ops.some((op) => op.op === 'grantTrait' && op.choix), {
    path: ['ops'],
    message: 'L’octroi d’un Trait avec un choix est la seule opération de sa rangée.',
  }), { ...metaDesChamps(plageOuverteSchema, { exigees: true }), id: { label: 'identifiant' }, label: { label: 'Libellé' }, ...META_PROSE, ops: { label: 'Opérations' }, consequence: { label: 'Conséquence' }, obstacle: { label: 'Obstacle de poursuite' }, enGeole: { label: 'En prison' }, pourTous: { label: 'Conséquence pour tous' }, defavorable: { label: 'Rencontre défavorable', hint: 'Elle s’annonce avant de se jouer hors des routes, à qui peut l’éviter ou la relancer ; vide, elle se joue aussitôt' }, gagne: { label: 'Le feu gagne une autre partie' }, mouvementDuVortex: { label: 'Mouvement du vortex' }, conscience: { label: 'Conscience professionnelle' }, foisLeRevenu: { label: 'Prix, en fois le revenu', hint: 'Par gravité de ce qu’on demande ; une gravité absente se refuse' }, effetVoulu: { label: 'Effet voulu', hint: 'Ce que devient l’effet de la potion ; absent, le risque en décide' }, maison: { label: 'Arbitrage maison' }, source: { label: 'source' } });
}

/** La rangée d'une table de `tables.json` : sa conséquence dans la famille de scène, restreinte hors rencontre (`formeDeLaNature`). */
export const rangee = rangeeDeConsequence(conseqDeScene);
/** La rangée d'un Événement de sorte d'Entreprise (`lieux-services.json`), jouée par héros : sa conséquence dans la famille du monde. ADE3 06 l.48 ; ADE3 09 l.83, l.87 */
export const rangeeDuMonde = rangeeDeConsequence(conseqDuMonde);

/** Les tables régionales, dont la rangée tirée une fois se joue pour chaque héros que vise la table
 *  (`finishRegionalEvent`, `noyau/interlude/evenement.ts`). CRB 046 l.5 */
const TABLES_REGIONALES: ReadonlySet<string> = new Set(Object.values(MODELES_DE_PROGRESSION).flatMap((m) => m.intermede.tableRegionale ?? []));

/** La conséquence d'une rangée régionale, rejouée par héros (`jouerLaRangee`), ne porte aucune op du monde jouée pour
 *  le groupe : elle le serait une fois par héros. #5676 */
const sansOpDuGroupeAuxTablesRegionales = (entree: z.ZodType<unknown>) => entree.superRefine((valeur, ctx) => {
  const table = valeur as { id: string; entries: readonly { consequence?: Flow }[] };
  if (!TABLES_REGIONALES.has(table.id)) return;
  table.entries.forEach(({ consequence }, i) => {
    if (consequence && flowPorteUneOp(consequence, (o) => estNomDOpDuGroupe(o.op) || estOpDeLaBourseDuGroupe(o)))
      ctx.addIssue({ code: 'custom', path: ['entries', i, 'consequence'], message: 'La conséquence d’une rangée régionale se joue pour chaque héros : elle ne porte aucune op jouée pour le groupe.' });
  });
});

/** Les champs d'une rangée d'une table d'accueil : sa plage, son nom, et ses Traits. GMB 33 l.27-31 */
const CHAMPS_DE_L_ACCUEIL: ReadonlySet<string> = new Set(['id', 'label', 'min', 'max', 'ops', 'maison', 'desc', 'descRef']);

/** Une table d'ACCUEIL (`nature: 'accueil'`) se lit par une valeur et ne porte que des Traits psychologiques envers le
 *  porteur de l'effet, le visiteur ; hors d'elle, aucune rangée n'en porte. GMB 33 l.27-31 ; #7489 */
const formeDeLAccueil = (entree: z.ZodType<unknown>) => entree.superRefine((valeur, ctx) => {
  const table = valeur as { kind: string; nature?: string; borneHauteOuverte?: boolean; entries: readonly { ops: readonly GameOp[] }[] };
  const accueil = table.nature === 'accueil';
  if (accueil && table.kind !== 'parValeur') ctx.addIssue({ code: 'custom', path: ['kind'], message: 'Une table d’accueil se lit par une valeur : l’écart du visiteur.' });
  if (accueil && !table.borneHauteOuverte) ctx.addIssue({ code: 'custom', path: ['borneHauteOuverte'], message: 'Une table d’accueil a sa dernière rangée ouverte : tout écart y a la sienne.' });
  table.entries.forEach((r, i) => {
    r.ops.forEach((o, j) => {
      const envers = o.op === 'grantPsychTrait' ? o.envers : undefined;
      if (accueil && envers !== 'porteur') ctx.addIssue({ code: 'custom', path: ['entries', i, 'ops', j], message: 'Une rangée d’accueil ne porte que des Traits psychologiques envers le porteur de l’effet (« grantPsychTrait », « envers » : « porteur »).' });
      if (!accueil && envers !== undefined) ctx.addIssue({ code: 'custom', path: ['entries', i, 'ops', j, 'envers'], message: '« envers » n’appartient, dans une table, qu’à une table d’accueil (nature « accueil »).' });
    });
    if (accueil) for (const champ of Object.keys(r)) {
      if (!CHAMPS_DE_L_ACCUEIL.has(champ)) ctx.addIssue({ code: 'custom', path: ['entries', i, champ], message: `« ${champ} » ne se joue pas dans une table d’accueil.` });
    }
  });
});

/** La nature d'une table (`nature`) : `rencontre`, une table de rencontre de voyage, ouvre son lieu (`lieu`) et sa catégorie
 *  (`categorie`), et la famille de scène de ses conséquences ; toute autre, ni l'un ni l'autre, et la famille du monde.
 *  EDOC 054 l.3-54 ; LDB 51 l.208 ; CRB 076 l.183 ; Lustria 83 l.108, l.131 */
const formeDeLaNature = (entree: z.ZodType<unknown>) => entree.superRefine((valeur, ctx) => {
  const table = valeur as { nature?: string; lieu?: unknown; categorie?: unknown; entries: readonly { consequence?: unknown; effetVoulu?: unknown; defavorable?: unknown }[] };
  if (table.nature === 'rencontre') return;
  const famille = table.nature === 'deterioration' ? flowDeConsommableSchema : conseqDuMonde;
  for (const champ of ['lieu', 'categorie'] as const) {
    if (table[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `« ${champ} » n’appartient qu’à une table de rencontre (nature « rencontre »).` });
  }
  table.entries.forEach(({ consequence, effetVoulu, defavorable }, i) => {
    if (effetVoulu !== undefined && table.nature !== 'deterioration') ctx.addIssue({ code: 'custom', path: ['entries', i, 'effetVoulu'], message: '« effetVoulu » n’appartient qu’à une table de détérioration (nature « deterioration »).' });
    if (defavorable !== undefined) ctx.addIssue({ code: 'custom', path: ['entries', i, 'defavorable'], message: '« defavorable » n’appartient qu’à une rangée de rencontre (nature « rencontre »).' });
    const jugee = consequence === undefined ? undefined : famille.safeParse(consequence);
    if (jugee && !jugee.success && jugee.error.issues.some(estUneFaute))
      ctx.addIssue({ code: 'custom', path: ['entries', i, 'consequence'], message: table.nature === 'deterioration' ? 'La conséquence d’une détérioration se joue comme l’usage d’un consommable.' : 'Hors d’une table de rencontre, la conséquence d’une rangée se joue dans la famille du monde : aucune op de navire, attaque subie ni op différée.' });
  });
});

const couverture = couvertureDeclareeDuDe<TableTiree & { borneHauteOuverte?: boolean; borneBasseOuverte?: boolean; tirageDuGroupe?: { modDesAmbitions?: { borne: number } } }>(
  file, (table) => table.borneHauteOuverte ? 'ouverte' : 'fermee', 'de', (table) => table.borneBasseOuverte ? 'ouverte' : 'fermee',
  (table) => table.tirageDuGroupe?.modDesAmbitions?.borne ?? 0,
);

/** Une table lue par une valeur de l'état (`kind: 'parValeur'`) couvre de 1 à sa dernière bande, ouverte quand elle le
 *  déclare (`borneHauteOuverte`). ADE3 07 l.27-29 */
const couvertureParValeur = (entree: z.ZodType<unknown>) => entree.superRefine((valeur, ctx) => {
  const table = valeur as { id: string; kind: string; borneHauteOuverte?: boolean; entries: readonly { id?: string; min: number | null; max: number | null }[] };
  if (table.kind !== 'parValeur') return;
  const jusqua = table.borneHauteOuverte ? 'ouverte' : Math.max(...table.entries.map((r) => r.max ?? 0));
  const ecarts = ecartsDeCouverture(table.entries, 1, jusqua, (r) => r.id === undefined ? `la rangée n° ${table.entries.indexOf(r) + 1}` : `la rangée « ${r.id} »`);
  if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `${file} › ${table.id} : les rangées ne couvrent pas les valeurs depuis 1 d'un seul tenant — ${ecarts.join(' ; ')}.` });
});

const doc = document(
  'tables',
  famille,
  // L'enjeu du tirage de la table (`stake`) : son texte et la règle dont la table est l'outil. LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5
  // La table qu'elle remplace (`remplace`), quand sa Condition est vraie au lieu du groupe (`tableDuHeros`). Lustria 87 l.7 ; Lustria 86 l.5
  // La table qu'un héros peut tirer à la place (`auChoix`), quand sa Condition est vraie pour lui (`tablesOffertes`). ADE3 09 l.5
  // La nature `rencontre`, son lieu et sa catégorie (`formeDeLaNature`). EDOC 054 l.7 ; CRB 076 l.183 ; Lustria 83 l.131
  // La nature `accueil` (`formeDeLAccueil`). GMB 33 l.27-31
  // La nature `deterioration`. VDM 75 l.98-155
  {
    kind: enumNomme({ tiree: 'Tirée au dé', parValeur: 'Lue par une valeur' }),
    borneHauteOuverte: z.boolean().optional(), borneBasseOuverte: z.boolean().optional(), stake: catalogStakeSchema.optional(),
    remplace: remplacementDeTableSchema(refs('table', { min: 1, sousListe: 'tiree' }), conditionCondCtxSchema).optional(),
    auChoix: remplacementDeTableSchema(refs('table', { min: 1, sousListe: 'tiree' }), conditionCondCtxSchema).optional(),
    /** Le trait du lieu du héros visé qui s'ajoute au dé du `tirageCommun` ou de l'`expertTrouve`, le total borné aux rangées.
     *  DSLF 084 l.13-22 ; LDB 23 l.116 */
    modDuLieu: enumNomme({ presenceDuGuet: 'La présence du Guet', taille: 'La taille du lieu' }).optional(),
    /** La table que le groupe tire une fois l'interlude, après les Événements de ses héros, quand `quand` est vrai au lieu du groupe ;
     *  son dé, au solde des Ambitions de `modDesAmbitions.sortes` depuis le dernier interlude, dans sa `borne`. LSS 48 l.39-48 */
    tirageDuGroupe: tirageDuGroupeSchema.optional(),
    nature: enumNomme({ rencontre: 'Rencontre de voyage', accueil: 'Accueil selon le Statut', deterioration: 'Détérioration d’une potion' }).optional(),
    lieu: ref('milieu').optional(),
    categorie: enumNomme({ positives: 'Positives', fortuites: 'Fortuites', dangereuses: 'Dangereuses' }).optional(),
    deplacement: deplacementDuVortexSchema.optional(),
  },
  {
    kind: { label: 'Sorte', hint: 'Tirée au dé, qu’elle porte, ou lue par une valeur de la partie (un compteur), sans dé' },
    borneHauteOuverte: { label: 'Borne haute ouverte' }, borneBasseOuverte: { label: 'Borne basse ouverte', hint: 'Un modificateur peut porter le total sous le dé' }, stake: { label: 'Enjeu du tirage', hint: 'Ce que le tirage de la table met en jeu, et la règle où il renvoie' },
    remplace: { label: 'Remplace', hint: 'Les tables d’intermède qu’elle remplace pour un héros, quand la condition est vraie au lieu du groupe' },
    auChoix: { label: 'Au choix', hint: 'Les tables d’intermède à la place desquelles un héros peut la tirer, quand la condition est vraie pour lui' },
    modDuLieu: { label: 'Modificateur du lieu', hint: 'Le trait du lieu où se tient le héros visé, ajouté au dé' },
    tirageDuGroupe: { label: 'Tirage du groupe', hint: 'Tirée une fois l’intermède par le groupe, après les Événements des héros' },
    nature: { label: 'Nature de la table', hint: 'Rencontre de voyage : une scène du groupe, tirée par une Étape ou un jour de trajet ; accueil : les Traits des gens d’un établissement envers un visiteur, selon l’écart des Statuts' },
    lieu: { label: 'Lieu', hint: 'Le milieu où la rencontre se tire ; vide, en tout lieu' },
    categorie: { label: 'Catégorie de rencontre', hint: 'La catégorie que tirent les Activités de l’Étape ; vide, tirée à chaque Étape' },
    deplacement: { label: 'Déplacement du vortex', hint: 'La distance de chaque déplacement et le Test qui en choisit la direction au lancement' },
  },
  {
    // La vue `effectTableRows` : les rangées à `id` (`rangeesNommees`, `src/data/schemas/catalogue/effectTables.ts`), une fiche chacune.
    codex: { keys: ['effectTables', 'effectTableRows'] },
    edit: { dataset: 'effectTables' },
  },
  {
    rangee,
    deDeTirage: true,
    espace: { discriminant: ['kind', 'nature'], champDeCharge: 'kind', chargeParDiscriminant: { tiree: ['die'], parValeur: [] }, requisesParDiscriminant: { tiree: ['die'] } },
    // VDM 75 l.326.
    affinerEntree: (entree) => formeDeLAccueil(formeDeLaNature(sansOpDuGroupeAuxTablesRegionales(couvertureParValeur(couverture(entree))))),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
