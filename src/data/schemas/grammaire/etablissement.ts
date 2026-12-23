/**
 * LES NIVEAUX D'UNE SORTE D'ÉTABLISSEMENT (MyEdO/game#5479, `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : ce que
 * déclare une sorte de `lieux-services.json` qui se développe, le niveau k au rang k − 1. L'établissement de la carte
 * porte le niveau atteint (`PlaceService.niveau`) ; `placeServices` (`src/noyau/worldMap.ts`) en compose les apports.
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import {
  champsDeSourceNeuve,
  executeesDe,
  mecaniqueDe,
  prixSchema,
  REGIMES_DU_MONDE,
  sourceNeuveSchema,
} from './mecanique';
import { conditionCondCtxSchema } from './campagne';
import { effetSigneSchema, enumNomme, maisonSchema, periodeDHorlogeSchema, qualiteDeReposSchema, sourceRefSchema, statutSchema } from './valeurs';
import { listeCle } from './collection-cle';
import { refuserSansProvenance } from './document';
import { structureDuDomaine } from './interne/domaine';
import { affinerAvecCatalogues, ref, refs } from './ref';
import { collectionDuCatalogue } from '../catalogue/catalogue';
import { graviteSchema } from './justice';

/** L'admission des nœuds des niveaux : `lieux-services.json` seul les compose. */
const ADMISSION = { raison: 'les niveaux d’une sorte d’établissement : seul le catalogue des sortes (`lieux-services.json`) les déclare', ticket: 5479 };

/** Ce que vaut au groupe un séjour d'interlude au lieu d'un établissement bâti en fonction : une rangée sans
 *  conséquence, ses `ops` jouées par `jouerLaRangee` à l'ouverture de l'interlude quand `when` est vrai au lieu
 *  (`jouerLesSejours`, `noyau/interludeFlow.ts`) ; elle ne demande rien au joueur. Lustria 86 l.82, l.90, l.100 */
const sejourSchema = structureDuDomaine(nommerChamps(z.strictObject({
  when: conditionCondCtxSchema.optional(),
  ops: executeesDe(mecaniqueDe(REGIMES_DU_MONDE).gameOp),
}), { when: { label: 'condition' }, ops: { label: 'opérations' } }), ADMISSION);

/** Une Source de revenu qu'ouvre un niveau : son nom, les Tests de gain qu'elle suggère, sans Difficulté (celle des
 *  Revenus vaut), son Statut, et si elle ne sert qu'un interlude sur deux (`alterne`). ADE3 06 l.40 ; ADE3 18 l.27 ;
 *  ADE3 19 l.25 */
const metaDeSourceNeuve = metaDesChamps(sourceNeuveSchema, { exigees: true });
const sourceDeRevenuSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...champsDeSourceNeuve, alterne: z.literal(true).optional() }),
  { ...metaDeSourceNeuve, alterne: { label: 'un interlude sur deux' } }), ADMISSION);
/** Le Statut auquel un niveau relève la Source `id` qu'un niveau inférieur ouvre. ADE3 06 l.46 */
const releveDeSourceSchema = structureDuDomaine(nommerChamps(z.strictObject({ id: champsDeSourceNeuve.id, statut: champsDeSourceNeuve.statut }),
  { id: metaDeSourceNeuve.id, statut: metaDeSourceNeuve.statut }), ADMISSION);
export type SourceDeRevenu = z.output<typeof sourceDeRevenuSchema>;

/** L'atelier qu'ouvre un niveau à ses investisseurs : les Compétences dont ils choisissent une Spécialisation, le modificateur
 *  des Tests de celle-ci dans la ville de l'établissement, et les Compétences dont elle y fournit les matériaux.
 *  ADE3 11 l.19 */
const atelierDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  competences: refs('skill', { min: 1 }),
  mod: z.number().int(),
  materiauxOfferts: refs('skill', { min: 1 }).optional(),
}), { competences: { label: 'Compétences au choix', texte: { regime: 'technique' } }, mod: { label: 'modificateur' }, materiauxOfferts: { label: 'matériaux offerts à', texte: { regime: 'technique' } } }), ADMISSION);

/** Ce qu'un niveau fixe sur l'établissement qui l'atteint : la qualité de son repos, son apport au ravitaillement du
 *  lieu (`ravitaillementDuLieu`, positif s'il nourrit, négatif s'il consomme), ce que vaut un séjour au lieu
 *  (`auSejour`), les Sources de revenu qu'il ouvre (`sources`) ou relève (`releves`), et le Statut auquel il relève une Source au
 *  choix de qui le développe (`releveAuChoix`), et l'atelier qu'il ouvre (`atelier`). Lustria 86 l.30, l.82, l.90, l.100 ;
 *  ADE3 06 l.40, l.46 ; ADE3 11 l.19 */
const apportDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  rest: structureDuDomaine(nommerChamps(z.strictObject({ quality: qualiteDeReposSchema }), { quality: { label: 'qualité' } }), ADMISSION).optional(),
  ravitaillement: z.number().int().optional(),
  auSejour: sejourSchema.optional(),
  sources: listeCle(sourceDeRevenuSchema, 'id', { min: { taille: 1, message: 'un niveau qui déclare des Sources en déclare au moins une.' } }).optional(),
  releves: listeCle(releveDeSourceSchema, 'id', { min: { taille: 1, message: 'un niveau qui déclare des relevés en déclare au moins un.' } }).optional(),
  releveAuChoix: statutSchema.optional(),
  atelier: atelierDuNiveauSchema.optional(),
}), { rest: { label: 'repos' }, ravitaillement: { label: 'ravitaillement' }, auSejour: { label: 'au séjour' }, sources: { label: 'Sources de revenu' }, releves: { label: 'relève des Sources' }, releveAuChoix: { label: 'relève une Source au choix' }, atelier: { label: 'atelier' } }), ADMISSION);
export type ApportDuNiveau = z.output<typeof apportDuNiveauSchema>;

/** Le crédit d'un niveau, en sous de cuivre : l'apport minimal des héros qui empruntent le reste de son coût à un
 *  créancier, et l'intérêt dû à chaque interlude tant qu'une dette court sur l'établissement qui l'a atteint
 *  (`interetDu`, `noyau/entreprises.ts`). ADE3 06 l.24, l.34, l.36 ; ADE3 08 l.7 ; ADE3 09 l.103 */
const creditDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  minimum: z.number().int().min(0),
  interet: z.number().int().min(1),
}), { minimum: { label: 'apport minimal' }, interet: { label: 'intérêt' } }), ADMISSION);

/** Un niveau d'une sorte d'établissement : son coût, payé par l'offre qui développe, le prérequis qui l'ouvre, ce qu'il
 *  fixe sur l'établissement (`placeServices`), son crédit, la valeur des biens que son receleur écoule par mois pour chacun
 *  des siens (`src/noyau/adhesions.ts`), les places qu'il ouvre à ses marques qui en occupent (`MarqueDeSorte.occupe`),
 *  les sortes de Contact qu'il présente aux siens et la pire gravité dont son avocat les défend (Condition `soutien`), et sa
 *  provenance, `source` ou `maison`. Un crédit exige un coût littéral qu'il ne
 *  dépasse pas. `docs/plans/2026-12-01-lieu-unique.md` § 3.3 ; ADE3 06 l.24 ; DSLF 066 l.31-35 */
const niveauDEtablissementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  cout: prixSchema,
  prerequis: conditionCondCtxSchema.optional(),
  apporte: apportDuNiveauSchema.optional(),
  credit: creditDuNiveauSchema.optional(),
  recel: z.number().int().min(1).optional(),
  places: z.number().int().min(1).optional(),
  contacts: refs('contact', { min: 1 }).optional(),
  avocat: graviteSchema.optional(),
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
}).superRefine((niveau, ctx) => {
  refuserSansProvenance(niveau, ctx, 'du niveau');
  const cout = niveau.cout.montant.brass;
  if (niveau.credit && (typeof cout !== 'number' || niveau.credit.minimum > cout)) {
    ctx.addIssue({ code: 'custom', path: ['credit', 'minimum'], message: 'crédit : l’apport minimal exige un coût littéral qu’il ne dépasse pas' });
  }
}), { cout: { label: 'coût' }, prerequis: { label: 'prérequis' }, apporte: { label: 'apporte' }, credit: { label: 'crédit' }, recel: { label: 'recel par mois (sous de cuivre)' }, places: { label: 'places' }, contacts: { label: 'Contacts présentés', texte: { regime: 'technique' } }, avocat: { label: 'avocat jusqu’au délit' }, source: { label: 'source' }, maison: { label: 'maison', texte: { regime: 'technique' } } }), ADMISSION);
export type NiveauDEtablissement = z.output<typeof niveauDEtablissementSchema>;

/** Les niveaux d'une sorte d'établissement, du premier au dernier : une Source neuve ne reprend pas l'`id` d'un niveau
 *  inférieur, un relevé relève l'`id` qu'un niveau inférieur ouvre. ADE3 06 l.46 */
export const niveauxDEtablissementSchema = z.array(niveauDEtablissementSchema).min(1).superRefine((niveaux, ctx) => {
  const ouvertes = new Set<string>();
  niveaux.forEach((niveau, k) => {
    (niveau.apporte?.releves ?? []).forEach((releve, i) => {
      if (!ouvertes.has(releve.id)) ctx.addIssue({ code: 'custom', path: [k, 'apporte', 'releves', i, 'id'], message: `relevé ${releve.id} : aucune Source de ce nom à un niveau inférieur` });
    });
    (niveau.apporte?.sources ?? []).forEach((source, i) => {
      if (ouvertes.has(source.id)) ctx.addIssue({ code: 'custom', path: [k, 'apporte', 'sources', i, 'id'], message: `Source ${source.id} : déjà ouverte à un niveau inférieur` });
    });
    for (const source of niveau.apporte?.sources ?? []) ouvertes.add(source.id);
  });
});

/** Une ligne de l'exploitation d'un établissement, que porte une de ses marques : à chaque échéance `tousLes` où `when` est
 *  vrai pour le tenant au lieu, le compte de la marque (1 sans compte) multiplié par ceux de `par` se note
 *  (`noterLesExploitations`), et se règle à l'interlude, `montant` par unité en sous de cuivre : un gain, ou une charge
 *  quand il est négatif, dont l'impayé emporte la marque (`depart`). Salzenmund 65 l.72-90 */
const ligneDExploitationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  tousLes: periodeDHorlogeSchema,
  montant: z.union([nommerNoeud(z.number().int().refine((n) => n !== 0, { message: 'un montant nul ne change rien.' }), { label: 'fixe (sous de cuivre)' }), effetSigneSchema]),
  par: z.array(z.string().min(1)).min(1).optional(),
  when: conditionCondCtxSchema.optional(),
  depart: z.literal(true).optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, tousLes: { label: 'tous les' }, montant: { label: 'montant par unité (sous de cuivre)' },
  par: { label: 'par unité des marques', texte: { regime: 'technique' } }, when: { label: 'condition' }, depart: { label: 'impayée, sa marque part' },
}), ADMISSION);
export type LigneDExploitation = z.output<typeof ligneDExploitationSchema>;

/** Une marque d'une sorte d'établissement : l'état durable qu'un Événement ou une offre pose sur un établissement (op
 *  `marquer`). `duree` : les clôtures d'interlude, les aventures, les semaines ou les mois qu'elle dure, sans elle jusqu'à sa
 *  levée ; `desLInterludeSuivant` : elle n'agit et ne s'use qu'à partir de lui ; `niveau` : l'écart au niveau de
 *  l'établissement, pour les seules Activités `pour` quand elle les nomme, jamais sous 1 ; `interdit` : les Activités que son
 *  héros ne peut prendre dans sa ville, `leveePar` : celles qui la lèvent ; `suite` : la rangée de table jouée à chaque
 *  interlude, à la place du tirage (`evenementDInterlude`), tant qu'elle dure ; `tantQue` : elle tombe avec la
 *  dernière de ces marques ; `occupe` : chaque unité de son compte prend
 *  une place de l'établissement, `places` : chacune en ouvre autant (`placesDeLEtablissement`) ; `exploitation` : ses lignes ;
 *  `part` : le pourcentage du profit que prend la première entrée vraie ; `consciences` : les rangées de Conscience
 *  professionnelle qui font passer un de ses employés sous une autre marque, `tient` : les marques dont elle garde au
 *  travail l'employé qui ne viendrait pas (op `tirerLaConscience`). DSLF 060 ; Salzenmund 65 l.72-90 ; AA 09 l.450-471 */
const marqueSchema = structureDuDomaine(nommerChamps(affinerAvecCatalogues(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  duree: structureDuDomaine(nommerChamps(z.strictObject({ borne: enumNomme({ cloture: 'clôtures d’interlude', aventure: 'aventures', semaine: 'semaines', mois: 'mois' }), n: z.number().int().min(1) }), { borne: { label: 'borne' }, n: { label: 'nombre' } }), ADMISSION).optional(),
  desLInterludeSuivant: z.literal(true).optional(),
  niveau: structureDuDomaine(nommerChamps(z.strictObject({ ecart: z.number().int().refine((n) => n !== 0, { message: 'un écart nul ne change rien.' }), pour: refs('activity', { min: 1 }).optional() }), { ecart: { label: 'écart' }, pour: { label: 'pour les Activités', texte: { regime: 'technique' } } }), ADMISSION).optional(),
  interdit: refs('activity', { min: 1 }).optional(),
  leveePar: refs('activity', { min: 1 }).optional(),
  suite: z.string().min(1).optional(),
  tantQue: z.array(z.string().min(1)).min(1).optional(),
  occupe: z.literal(true).optional(),
  places: z.number().int().min(1).optional(),
  exploitation: listeCle(ligneDExploitationSchema, 'id', { min: { taille: 1, message: 'une exploitation déclare au moins une ligne.' } }).optional(),
  consciences: z.array(structureDuDomaine(nommerChamps(z.strictObject({ rangees: z.array(z.string().min(1)).min(1), marque: z.string().min(1) }), { rangees: { label: 'Consciences professionnelles', texte: { regime: 'technique' } }, marque: { label: 'marque', texte: { regime: 'technique' } } }), ADMISSION)).min(1).optional(),
  tient: z.array(z.string().min(1)).min(1).optional(),
  part: z.array(structureDuDomaine(nommerChamps(z.strictObject({ pct: z.number().int().min(1).max(100), when: conditionCondCtxSchema.optional() }), { pct: { label: 'pourcentage du profit' }, when: { label: 'condition' } }), ADMISSION)).min(1).optional(),
}), (lire) => {
  const cat = lire.catalogueLu('table');
  return ({ suite, consciences }, ctx) => {
    const rangees = () => collectionDuCatalogue('effectTables', cat()).flatMap((table) => table.entries);
    if (suite !== undefined && !rangees().some((r) => r.id === suite))
      ctx.addIssue({ code: 'custom', path: ['suite'], message: `« ${suite} » n’est la rangée d’aucune table.` });
    consciences?.forEach((c, i) => c.rangees.forEach((id, j) => {
      if (!rangees().some((r) => r.id === id && r.conscience))
        ctx.addIssue({ code: 'custom', path: ['consciences', i, 'rangees', j], message: `« ${id} » n’est la rangée d’aucune Conscience professionnelle.` });
    }));
  };
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, duree: { label: 'durée' }, desLInterludeSuivant: { label: 'dès l’interlude suivant' }, niveau: { label: 'écart de niveau' },
  interdit: { label: 'Activités interdites', texte: { regime: 'technique' } }, leveePar: { label: 'levée par les Activités', texte: { regime: 'technique' } }, suite: { label: 'rangée rejouée', texte: { regime: 'technique' } },
  tantQue: { label: 'tant que reste une des marques', texte: { regime: 'technique' } }, occupe: { label: 'occupe une place' }, places: { label: 'places ouvertes' }, exploitation: { label: 'exploitation' },
  consciences: { label: 'marque d’un employé selon sa Conscience professionnelle' }, tient: { label: 'tient à leur poste les employés des marques', texte: { regime: 'technique' } }, part: { label: 'part du profit' },
}), ADMISSION);
export type MarqueDeSorte = z.output<typeof marqueSchema>;

/** La table que le héros d'un établissement tire à l'interlude pour lui : une fois à chaque interlude, ou, sous `tousLes`,
 *  une fois par échéance franchie depuis le précédent où `when` est vrai (`EtatDeLEtablissement.tiragesDus`). DSLF 060 l.5 ; Salzenmund 65 l.95 */
export const evenementDInterludeSchema = nommerChamps(z.strictObject({ table: ref('table', undefined, 'tiree'), tousLes: periodeDHorlogeSchema.optional(), when: conditionCondCtxSchema.optional() }).refine((e) => !e.when || e.tousLes, { path: ['when'], message: 'une condition juge les échéances de `tousLes`.' }), { table: { label: 'table', texte: { regime: 'technique' } }, tousLes: { label: 'une fois tous les' }, when: { label: 'condition' } });

/** Les marques d'une sorte d'établissement, une par `id`. DSLF 060 */
export const marquesSchema = listeCle(marqueSchema, 'id', { min: { taille: 1, message: 'une sorte qui déclare des marques en déclare au moins une.' } });

/** Refuse, à une marque de la sorte, une ligne d'exploitation, un `tantQue`, un `tient` ou une Conscience professionnelle qui nomme une marque que la sorte n'a pas. */
export function refuserLesMarquesEtrangeres({ marques }: { marques?: readonly MarqueDeSorte[] }, ctx: z.RefinementCtx): void {
  const ids = new Set(marques?.map((m) => m.id));
  const juger = (nommees: readonly string[] | undefined, path: (string | number)[]) => nommees?.forEach((id, j) => {
    if (!ids.has(id)) ctx.addIssue({ code: 'custom', path: ['marques', ...path, j], message: `« ${id} » n’est pas une marque de cette sorte.` });
  });
  marques?.forEach((m, k) => {
    juger(m.tantQue, [k, 'tantQue']);
    juger(m.tient, [k, 'tient']);
    juger(m.consciences?.map((c) => c.marque), [k, 'consciences']);
    m.exploitation?.forEach((ligne, i) => juger(ligne.par, [k, 'exploitation', i, 'par']));
  });
}

/** Le siège d'une sorte d'établissement : qui le tient dirige le lieu (Condition `dirigeant`) tant que `tenueSi` y est
 *  vraie. Lustria 86 l.98, l.100 ; Lustria 87 l.139 */
export const siegeSchema = structureDuDomaine(nommerChamps(z.strictObject({ tenueSi: conditionCondCtxSchema }), { tenueSi: { label: 'tenu si' } }), ADMISSION);
