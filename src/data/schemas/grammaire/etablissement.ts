/**
 * LES NIVEAUX D'UNE SORTE D'ÉTABLISSEMENT (MyEdO/game#5479, `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : ce que
 * déclare une sorte de `lieux-services.json` qui se développe, le niveau k au rang k − 1. L'établissement de la carte
 * porte le niveau atteint (`PlaceService.niveau`) ; `placeServices` (`src/noyau/worldMap.ts`) en compose les apports.
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import { champsDeSourceNeuve, sourceNeuveSchema } from './mecanique/tests';
import { executeesDe, mecaniqueDe, passifsDe } from './mecanique/opsRecursives';
import { prixSchema, soutienSchema } from './mecanique/valeursDOp';
import { REGIMES_DU_MONDE } from './mecanique/regimes';
import { conditionCondCtxSchema } from './campagne';
import { effetSigneSchema } from './valeurs/des';
import { enumNomme, qualiteDeReposSchema } from './valeurs/enums';
import { maisonSchema, sourceRefSchema } from './valeurs/source';
import { periodeDHorlogeSchema } from './valeurs/durees';
import { statutSchema } from './valeurs/recolte';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { refuserSansProvenance } from './document';
import { structureDuDomaine } from './interne/domaine';
import { affinerAvecCatalogues, ref, refs, refTypee } from './ref';
import { collectionDuCatalogue } from '../catalogue/catalogue';
import { graviteSchema } from './justice';

/** L'admission des nœuds des niveaux : `lieux-services.json` seul les compose. */
const ADMISSION = { raison: 'les niveaux d’une sorte d’établissement : seul le catalogue des sortes (`lieux-services.json`) les déclare', ticket: 5479 };

/** Ce que vaut au groupe un séjour d'interlude au lieu d'un établissement bâti en fonction : une rangée sans
 *  conséquence, ses `ops` jouées par `jouerLaRangee` à l'ouverture de l'interlude quand `when` est vrai au lieu
 *  (`jouerLesSejours`, `noyau/interlude/ouverture.ts`) ; elle ne demande rien au joueur. Lustria 86 l.82, l.90, l.100 */
const sejourSchema = structureDuDomaine(nommerChamps(z.strictObject({
  when: conditionCondCtxSchema.optional(),
  ops: executeesDe(mecaniqueDe(REGIMES_DU_MONDE).gameOp),
}), { when: { label: 'condition' }, ops: { label: 'opérations' } }), ADMISSION);

/** Une Source de revenu qu'ouvre un niveau : son nom, les Tests de gain qu'elle suggère, sans Difficulté (celle des
 *  Revenus vaut), son Statut, si elle ne sert qu'un interlude sur deux (`alterne`), et les modèles dont une pièce en état
 *  la sert à un héros par interlude (`exige`). ADE3 06 l.40 ; ADE3 10 l.15-17 ; ADE3 18 l.27 ; ADE3 19 l.25 */
const typeDeModeleSchema = enumNomme({ creature: 'Créature', vehicle: 'Véhicule' });
const metaDeSourceNeuve = metaDesChamps(sourceNeuveSchema, { exigees: true });
const sourceDeRevenuSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...champsDeSourceNeuve, alterne: z.literal(true).optional(), exige: listeSansCle(z.array(refTypee(typeDeModeleSchema)).min(1)).optional() }),
  { ...metaDeSourceNeuve, alterne: { label: 'un interlude sur deux' }, exige: { label: 'servie par une pièce parmi' } }), ADMISSION);
/** Le Statut auquel un niveau relève la Source `id` qu'un niveau inférieur ouvre. ADE3 06 l.46 */
const releveDeSourceSchema = structureDuDomaine(nommerChamps(z.strictObject({ id: champsDeSourceNeuve.id, statut: champsDeSourceNeuve.statut }),
  { id: metaDeSourceNeuve.id, statut: metaDeSourceNeuve.statut }), ADMISSION);
export type SourceDeRevenu = z.output<typeof sourceDeRevenuSchema>;

/** L'atelier qu'ouvre un niveau, ou un aménagement, à ses investisseurs : les Compétences dont ils choisissent une
 *  Spécialisation, le modificateur, s'il en donne un, des Tests de celle-ci dans la ville de l'établissement, et les Compétences dont elle y fournit les matériaux.
 *  ADE3 11 l.19 */
const atelierDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  skills: refs('skill', { min: 1 }),
  mod: z.number().int().optional(),
  materiauxOfferts: refs('skill', { min: 1 }).optional(),
}), { skills: { label: 'Compétences au choix', texte: { regime: 'technique' } }, mod: { label: 'modificateur' }, materiauxOfferts: { label: 'matériaux offerts à', texte: { regime: 'technique' } } }), ADMISSION);

/** L'aide que les gens d'un établissement donnent à ses investisseurs dans sa ville : le Soutien (`soutienSchema`) aux Tests
 *  nommés de chacun de ceux du poste `poste` à l'œuvre, ou de `aidants` d'entre eux au plus. ADE3 06 l.42 ; ADE3 11 l.21-23 ;
 *  ADE3 12 l.21 ; ADE3 14 l.27 */
const assistanceDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({ poste: z.string().min(1), aidants: z.number().int().positive().optional(), ...soutienSchema.shape }),
  { poste: { label: 'poste', texte: { regime: 'technique' } }, aidants: { label: 'aidants au plus' }, ...metaDesChamps(soutienSchema, { exigees: true }) }), ADMISSION);

/** L'étendue d'une région de la carte, ou du territoire d'une Entreprise. ADE3 10 l.21, l.27 */
export const etendueDeRegionSchema = enumNomme({ localite: 'une ville ou quelques villages', province: 'une province', 'grande-province': 'une grande province' });
export type EtendueDeRegion = z.output<typeof etendueDeRegionSchema>;
/** Un avantage d'une sorte d'Entreprise à ses investisseurs, ou à `tous` ceux de l'enceinte : les ops passives que tient
 *  chacun, et le modificateur de ses Tests d'une Activité (`modDActivite`). `investi` : les sous de cuivre versés qui l'ouvrent ; `gagnant` : seulement à qui a pris
 *  ses Revenus par l'une de ces Sources, ou par toute Source (`true`), à l'interlude précédent, hors d'un interlude ; `ou` : l'établissement ou le
 *  territoire où il vaut, partout sans lui ; `dieu` : seulement si l'établissement lui est consacré ; `sansRival` :
 *  à qui ne prie pas un autre dieu que celui de l'établissement. ADE3 10 l.21, l.27 ; ADE3 13 l.19, l.25-27, l.41-54 ; ADE3 14 l.19-21 ;
 *  ADE3 15 l.19 ; ADE3 16 l.19 ; ADE3 17 l.19 ; ADE3 19 l.19 */
const avantageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  investi: z.number().int().min(1).optional(),
  gagnant: z.union([nommerNoeud(z.literal(true), { label: 'par toute Source' }), nommerNoeud(z.array(z.string().min(1)).min(1), { label: 'par les Sources' })]).optional(),
  tous: z.literal(true).optional(),
  ou: z.union([nommerNoeud(z.literal('enceinte'), { label: 'dans l’enceinte de l’établissement' }), nommerNoeud(etendueDeRegionSchema, { label: 'dans le territoire' })]).optional(),
  dieu: ref('god').optional(),
  sansRival: z.literal(true).optional(),
  ops: passifsDe().optional(),
  modDActivite: structureDuDomaine(nommerChamps(z.strictObject({ activites: refs('activity', { min: 1 }), mod: z.number().int() }), { activites: { label: 'Activités' }, mod: { label: 'modificateur' } }), ADMISSION).optional(),
}).refine((a) => a.ops !== undefined || a.modDActivite !== undefined, { path: ['ops'], message: 'un avantage porte des opérations ou le modificateur d’une Activité.' })
  .refine((a) => !a.tous || (a.ou === 'enceinte' && a.investi === undefined && a.gagnant === undefined), { path: ['tous'], message: 'un avantage pour tous vaut dans l’enceinte, sans investissement ni gain.' }), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, investi: { label: 'investi au moins (sous de cuivre)' }, gagnant: { label: 'après des Revenus par les Sources', texte: { regime: 'technique' } },
  tous: { label: 'à tous ceux de l’enceinte' }, ou: { label: 'où' }, dieu: { label: 'consacré à' }, sansRival: { label: 'à qui ne prie pas un autre dieu' }, ops: { label: 'opérations' }, modDActivite: { label: 'aux Tests d’Activités' },
}), ADMISSION);
export type Avantage = z.output<typeof avantageSchema>;

/** Ce que gagne un héros à ses Revenus par une Source de l'Entreprise : la première de ces suites dont `when` est vrai.
 *  ADE3 19 l.19 */
const suiteDeGainSchema = structureDuDomaine(nommerChamps(z.strictObject({
  when: conditionCondCtxSchema,
  ops: executeesDe(mecaniqueDe(REGIMES_DU_MONDE).gameOp),
}), { when: { label: 'condition' }, ops: { label: 'opérations' } }), ADMISSION);

/** L'écurie bien approvisionnée d'un établissement, où ceux du poste `poste` soignent les bêtes. AA 09 l.15 ; ADE3 15 l.21 */
const ecurieDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({ poste: z.string().min(1).optional() }), { poste: { label: 'poste', texte: { regime: 'technique' } } }), ADMISSION);

/** Ce qu'un niveau fixe sur l'établissement qui l'atteint : la qualité de son repos, son apport au ravitaillement du
 *  lieu (`ravitaillementDuLieu`, positif s'il nourrit, négatif s'il consomme), ce que vaut un séjour au lieu
 *  (`auSejour`), les Sources de revenu qu'il ouvre (`sources`) ou relève (`releves`), et le Statut auquel il relève une Source au
 *  choix de qui le développe (`releveAuChoix`), l'atelier qu'il ouvre (`atelier`), l'aide de ses gens (`assistance`), ses avantages (`avantages`), les suites d'un gain
 *  (`auGain`), le seuil du d100 où se trouve une planque de ses investisseurs (`planque`), si ses biens sont à l'abri du vol (`sousGarde`) et réparés à chaque interlude (`entretien`), et l'écurie qu'il ouvre (`ecurie`). Lustria 86 l.30, l.82, l.90,
 *  l.100 ; ADE3 06 l.40, l.46 ; ADE3 10 l.25 ; ADE3 11 l.19-23 ; ADE3 16 l.25 */
const apportDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  rest: structureDuDomaine(nommerChamps(z.strictObject({ qualiteDuRepos: qualiteDeReposSchema }), { qualiteDuRepos: { label: 'qualité' } }), ADMISSION).optional(),
  ravitaillement: z.number().int().optional(),
  auSejour: sejourSchema.optional(),
  sources: listeCle(sourceDeRevenuSchema, 'id', { min: { taille: 1, message: 'un niveau qui déclare des Sources en déclare au moins une.' } }).optional(),
  releves: listeCle(releveDeSourceSchema, 'id', { min: { taille: 1, message: 'un niveau qui déclare des relevés en déclare au moins un.' } }).optional(),
  releveAuChoix: statutSchema.optional(),
  atelier: atelierDuNiveauSchema.optional(),
  assistance: assistanceDuNiveauSchema.optional(),
  avantages: listeCle(avantageSchema, 'id', { min: { taille: 1, message: 'un niveau qui déclare des avantages en déclare au moins un.' } }).optional(),
  auGain: z.array(suiteDeGainSchema).min(1).optional(),
  sousGarde: z.literal(true).optional(),
  planque: z.number().int().min(1).max(100).optional(),
  entretien: z.literal(true).optional(),
  ecurie: ecurieDuNiveauSchema.optional(),
}), { rest: { label: 'repos' }, ravitaillement: { label: 'ravitaillement' }, auSejour: { label: 'au séjour' }, sources: { label: 'Sources de revenu' }, releves: { label: 'relève des Sources' }, releveAuChoix: { label: 'relève une Source au choix' }, atelier: { label: 'atelier' }, assistance: { label: 'Assistance de ses gens' }, avantages: { label: 'avantages' }, auGain: { label: 'à un gain' }, planque: { label: 'découverte d’une planque au d100' }, sousGarde: { label: 'biens à l’abri du vol' }, entretien: { label: 'biens réparés à l’interlude' }, ecurie: { label: 'écurie' } }), ADMISSION);
export type ApportDuNiveau = z.output<typeof apportDuNiveauSchema>;

/** Le crédit d'un niveau, en sous de cuivre : l'apport minimal des héros qui empruntent le reste de son coût à un
 *  créancier, et l'intérêt dû à chaque interlude tant qu'une dette court sur l'établissement qui l'a atteint
 *  (`interetDu`, `noyau/entreprises.ts`). ADE3 06 l.24, l.34, l.36 ; ADE3 08 l.7 ; ADE3 09 l.103 */
const creditDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  minimum: z.number().int().min(0),
  interet: z.number().int().min(1),
}), { minimum: { label: 'apport minimal' }, interet: { label: 'intérêt' } }), ADMISSION);

/** Les gens que l'établissement emploie en tout à un poste (`MarqueDeSorte.poste`) quand il atteint le niveau : `nombre`, ou autant
 *  pour chacun de ses investisseurs (`parInvestisseur`). ADE3 06 l.42 ; ADE3 11 l.21 */
const employesDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({ id: z.string().min(1), count: z.number().int().min(1), parInvestisseur: z.literal(true).optional() }),
  { id: { label: 'poste', texte: { regime: 'technique' } }, count: { label: 'nombre' }, parInvestisseur: { label: 'pour chaque investisseur' } }), ADMISSION);

/** Ce que consacre un lieu de culte. ADE3 13 l.19-27 */
export const consecrationSchema = enumNomme({ dieu: 'son dieu', benediction: 'une Bénédiction du dieu', miracle: 'un Miracle du dieu' });

/** Un choix qu'un niveau ouvre à ses investisseurs : `nombre` (1 sans lui) aménagements `parmi` les marques de la sorte,
 *  `seuls` ceux qui en tiennent lieu de tous, ou ce que consacre un lieu de culte (`consacre`) : son dieu, puis une
 *  Bénédiction et un Miracle de celui-ci. Un niveau supérieur qui redéclare l'`id` d'un choix le remplace. Un choix sans
 *  alternative se fait d'office. ADE3 06 l.42 ; ADE3 10 l.19-27 ; ADE3 12 l.27-29 ; ADE3 13 l.19-27 ; ADE3 17 l.27-29 */
const amenagementsDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  count: z.number().int().min(2).optional(),
  parmi: z.array(z.string().min(1)).min(1).optional(),
  seuls: z.array(z.string().min(1)).min(1).optional(),
  consacre: consecrationSchema.optional(),
}).refine((a) => (a.parmi === undefined) !== (a.consacre === undefined), { path: ['parmi'], message: 'un choix se fait `parmi` des marques, ou `consacre`.' })
  .refine((a) => !a.consacre || (a.count === undefined && a.seuls === undefined), { path: ['consacre'], message: 'une consécration est unique.' })
  .refine((a) => a.parmi === undefined || (a.count ?? 1) <= a.parmi.length, { path: ['count'], message: 'moins d’options que d’aménagements à choisir.' })
  .refine((a) => (a.seuls ?? []).every((id) => a.parmi?.includes(id)), { path: ['seuls'], message: '`seuls` nomme des options de `parmi`.' }), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, count: { label: 'nombre à choisir' }, parmi: { label: 'parmi les marques', texte: { regime: 'technique' } },
  seuls: { label: 'seules à tenir lieu de tous', texte: { regime: 'technique' } }, consacre: { label: 'consacre' },
}), ADMISSION);
export type AmenagementsDuNiveau = z.output<typeof amenagementsDuNiveauSchema>;

/** Un niveau d'une sorte d'établissement : son coût, payé par l'offre qui développe, le prérequis qui l'ouvre, ce qu'il
 *  fixe sur l'établissement (`placeServices`), son crédit, la valeur des biens que son receleur écoule par mois pour chacun
 *  des siens (`src/noyau/adhesions.ts`), les places qu'il ouvre à ses marques qui en occupent (`MarqueDeSorte.occupe`),
 *  les sortes de Contact qu'il présente aux siens et la pire gravité dont son avocat les défend (Condition `soutien`), les
 *  gens qu'il emploie (`personnel`), les choix qu'il ouvre (`amenagements`), et sa provenance, `source` ou `maison`. Un crédit exige un coût littéral qu'il ne
 *  dépasse pas. `docs/plans/2026-12-01-lieu-unique.md` § 3.3 ; ADE3 06 l.24 ; DSLF 066 l.31-35 */
const niveauDEtablissementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  price: prixSchema,
  prerequis: conditionCondCtxSchema.optional(),
  apporte: apportDuNiveauSchema.optional(),
  credit: creditDuNiveauSchema.optional(),
  recel: z.number().int().min(1).optional(),
  places: z.number().int().min(1).optional(),
  contacts: refs('contact', { min: 1 }).optional(),
  avocat: graviteSchema.optional(),
  personnel: listeCle(employesDuNiveauSchema, 'id', { min: { taille: 1, message: 'un niveau qui emploie des gens en déclare au moins un.' } }).optional(),
  amenagements: listeCle(amenagementsDuNiveauSchema, 'id', { min: { taille: 1, message: 'un niveau qui ouvre des choix en déclare au moins un.' } }).optional(),
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
}).superRefine((niveau, ctx) => {
  refuserSansProvenance(niveau, ctx, 'du niveau');
  const cout = niveau.price.montant.brass;
  if (niveau.credit && (typeof cout !== 'number' || niveau.credit.minimum > cout)) {
    ctx.addIssue({ code: 'custom', path: ['credit', 'minimum'], message: 'crédit : l’apport minimal exige un coût littéral qu’il ne dépasse pas' });
  }
}), { price: { label: 'coût' }, prerequis: { label: 'prérequis' }, apporte: { label: 'apporte' }, credit: { label: 'crédit' }, recel: { label: 'recel par mois (sous de cuivre)' }, places: { label: 'places' }, contacts: { label: 'Contacts présentés', texte: { regime: 'technique' } }, avocat: { label: 'avocat jusqu’au délit' }, personnel: { label: 'personnel' }, amenagements: { label: 'aménagements' }, source: { label: 'source' }, maison: { label: 'maison', texte: { regime: 'technique' } } }), ADMISSION);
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
 *  (`noterLesExploitations`), et se règle à l'interlude, `montant` par unité en sous de cuivre : un gain, des seuls gens à
 *  l'œuvre d'un poste, ou une charge quand il est négatif, de tous ; l'impayé de `depart`, le gage que chacun demande selon
 *  sa Conscience professionnelle, emporte la marque. Salzenmund 65 l.72-90 ; AA 09 l.464-471 */
const ligneDExploitationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  tousLes: periodeDHorlogeSchema,
  montant: z.union([nommerNoeud(z.number().int().refine((n) => n !== 0, { message: 'un montant nul ne change rien.' }), { label: 'fixe (sous de cuivre)' }), effetSigneSchema]),
  par: z.array(z.string().min(1)).min(1).optional(),
  when: conditionCondCtxSchema.optional(),
  depart: z.literal(true).optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, tousLes: { label: 'tous les' }, montant: { label: 'montant par unité (sous de cuivre)' },
  par: { label: 'par unité des marques', texte: { regime: 'technique' } }, when: { label: 'condition' }, depart: { label: 'gage : impayé, sa marque part' },
}), ADMISSION);
export type LigneDExploitation = z.output<typeof ligneDExploitationSchema>;

/** Ce que sont les gens employés sous une marque : `conscience`, chaque engagé tire sa Conscience professionnelle ; `tient` : les
 *  postes dont il garde les gens à l'œuvre, celui qui ne viendrait pas compris ; `presence` : les marques sous lesquelles
 *  l'œil du patron est sur eux ; `promu` : le poste dont viennent ses gens, avant toute embauche. ADE3 06 l.42 ;
 *  ADE3 11 l.23 ; Salzenmund 65 l.77 ; AA 09 l.450-471 */
const posteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  conscience: z.literal(true).optional(),
  tient: z.array(z.string().min(1)).min(1).optional(),
  presence: z.array(z.string().min(1)).min(1).optional(),
  promu: z.string().min(1).optional(),
}), {
  conscience: { label: 'tire sa Conscience professionnelle' }, tient: { label: 'tient à l’œuvre les gens des postes', texte: { regime: 'technique' } },
  presence: { label: 'surveillés sous les marques', texte: { regime: 'technique' } }, promu: { label: 'promus du poste', texte: { regime: 'technique' } },
}), ADMISSION);

/** Une pièce qu'un aménagement livre à l'Entreprise, à chaque investisseur sous `parInvestisseur` : `nombre` exemplaires du
 *  `modele`, bête, véhicule ou objet, la bête sous son harnachement (`porte`), la pièce sous la Qualité `quality`, la bête dressée à `dresse`. ADE3 10 l.19, l.23 ; ADE3 14 l.25 ;
 *  ADE3 17 l.27 */
const bienDeMarqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  modele: refTypee(enumNomme({ creature: 'Créature', vehicle: 'Véhicule', trapping: 'Objet' })),
  count: z.number().int().min(2).optional(),
  parInvestisseur: z.literal(true).optional(),
  porte: refs('trapping', { min: 1 }).optional(),
  quality: ref('quality').optional(),
  dresse: refs('trait', { min: 1 }).optional(),
}), {
  modele: { label: 'modèle' }, count: { label: 'nombre' }, parInvestisseur: { label: 'pour chaque investisseur' }, porte: { label: 'harnachement' }, quality: { label: 'Qualité' }, dresse: { label: 'Dressages' },
}), ADMISSION);
export type BienDeMarque = z.output<typeof bienDeMarqueSchema>;

/** Une marque d'une sorte d'établissement : l'état durable qu'un Événement ou une offre pose sur un établissement (op
 *  `marquer`). `duration` : les clôtures d'interlude, les aventures, les semaines ou les mois qu'elle dure, sans elle jusqu'à sa
 *  levée ; `desLInterludeSuivant` : elle n'agit et ne s'use qu'à partir de lui ; `niveau` : l'écart au niveau de
 *  l'établissement, pour les seules Activités `pour` quand elle les nomme, jamais sous 1 ; `interdit` : les Activités que son
 *  héros ne peut prendre dans sa ville, `leveePar` : celles qui la lèvent ; `suite` : la rangée de table jouée à chaque
 *  interlude, à la place du tirage (`evenementDInterlude`), tant qu'elle dure ; `tantQue` : elle tombe avec la
 *  dernière de ces marques ; `occupe` : chaque unité de son compte prend
 *  une place de l'établissement, `places` : chacune en ouvre autant (`placesDeLEtablissement`) ; `exploitation` : ses lignes ;
 *  `part` : le pourcentage du profit que prend la première entrée vraie ; `poste` : ses unités sont des gens employés. Celle d'un aménagement (`amenagements`) : ce qu'elle ajoute au
 *  niveau (`apporte`), les pièces qu'elle livre (`biens`), les gens qu'elle emploie en plus (`gens`), et la rangée jouée à sa
 *  pose (`rangee`) ; celui qui ouvre un atelier précise la Spécialisation qu'il sert, chacune une fois.
 *  DSLF 060 ; Salzenmund 65 l.72-90 ; ADE3 06 l.42 */
const marqueSchema = structureDuDomaine(nommerChamps(affinerAvecCatalogues(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  duration: structureDuDomaine(nommerChamps(z.strictObject({ borne: enumNomme({ cloture: 'clôtures d’interlude', aventure: 'aventures', semaine: 'semaines', mois: 'mois' }), n: z.number().int().min(1) }), { borne: { label: 'borne' }, n: { label: 'nombre' } }), ADMISSION).optional(),
  desLInterludeSuivant: z.literal(true).optional(),
  niveau: structureDuDomaine(nommerChamps(z.strictObject({ ecart: z.number().int().refine((n) => n !== 0, { message: 'un écart nul ne change rien.' }), pour: refs('activity', { min: 1 }).optional() }), { ecart: { label: 'écart' }, pour: { label: 'pour les Activités', texte: { regime: 'technique' } } }), ADMISSION).optional(),
  interdit: refs('activity', { min: 1 }).optional(),
  leveePar: refs('activity', { min: 1 }).optional(),
  suite: z.string().min(1).optional(),
  tantQue: z.array(z.string().min(1)).min(1).optional(),
  occupe: z.literal(true).optional(),
  places: z.number().int().min(1).optional(),
  exploitation: listeCle(ligneDExploitationSchema, 'id', { min: { taille: 1, message: 'une exploitation déclare au moins une ligne.' } }).optional(),
  part: z.array(structureDuDomaine(nommerChamps(z.strictObject({ pct: z.number().int().min(1).max(100), when: conditionCondCtxSchema.optional() }), { pct: { label: 'pourcentage du profit' }, when: { label: 'condition' } }), ADMISSION)).min(1).optional(),
  poste: posteSchema.optional(),
  apporte: apportDuNiveauSchema.optional(),
  biens: listeSansCle(z.array(bienDeMarqueSchema).min(1)).optional(),
  gens: listeCle(employesDuNiveauSchema, 'id', { min: { taille: 1, message: 'un aménagement qui emploie des gens en déclare au moins un.' } }).optional(),
  rangee: z.string().min(1).optional(),
}), (lire) => {
  const cat = lire.catalogueLu('table');
  return ({ suite, rangee }, ctx) => {
    for (const [champ, id] of [['suite', suite], ['rangee', rangee]] as const) {
      if (id !== undefined && !collectionDuCatalogue('effectTables', cat()).some((table) => table.entries.some((r) => r.id === id)))
        ctx.addIssue({ code: 'custom', path: [champ], message: `« ${id} » n’est la rangée d’aucune table.` });
    }
  };
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, duration: { label: 'durée' }, desLInterludeSuivant: { label: 'dès l’interlude suivant' }, niveau: { label: 'écart de niveau' },
  interdit: { label: 'Activités interdites', texte: { regime: 'technique' } }, leveePar: { label: 'levée par les Activités', texte: { regime: 'technique' } }, suite: { label: 'rangée rejouée', texte: { regime: 'technique' } },
  tantQue: { label: 'tant que reste une des marques', texte: { regime: 'technique' } }, occupe: { label: 'occupe une place' }, places: { label: 'places ouvertes' }, exploitation: { label: 'exploitation' },
  part: { label: 'part du profit' }, poste: { label: 'poste' }, apporte: { label: 'apporte' }, biens: { label: 'pièces livrées' }, gens: { label: 'gens en plus' },
  rangee: { label: 'rangée jouée à la pose', texte: { regime: 'technique' } },
}), ADMISSION);
export type MarqueDeSorte = z.output<typeof marqueSchema>;

/** La table que le héros d'un établissement tire à l'interlude pour lui : une fois à chaque interlude, ou, sous `tousLes`,
 *  une fois par échéance franchie depuis le précédent où `when` est vrai (`EtatDeLEtablissement.tiragesDus`). DSLF 060 l.5 ; Salzenmund 65 l.95 */
export const evenementDInterludeSchema = nommerChamps(z.strictObject({ table: ref('table', undefined, 'tiree'), tousLes: periodeDHorlogeSchema.optional(), when: conditionCondCtxSchema.optional() }).refine((e) => !e.when || e.tousLes, { path: ['when'], message: 'une condition juge les échéances de `tousLes`.' }), { table: { label: 'table', texte: { regime: 'technique' } }, tousLes: { label: 'une fois tous les' }, when: { label: 'condition' } });

/** Les marques d'une sorte d'établissement, une par `id`. DSLF 060 */
export const marquesSchema = listeCle(marqueSchema, 'id', { min: { taille: 1, message: 'une sorte qui déclare des marques en déclare au moins une.' } });

/** Refuse, à une sorte, tout nom d'une marque qu'elle n'a pas, d'un poste (`MarqueDeSorte.poste`) qui n'en est pas un, ou
 *  d'une Source qu'aucun de ses niveaux ni aménagements n'ouvre, et l'aménagement qui rouvre une Source déjà ouverte. */
export function refuserLesMarquesEtrangeres({ marques = [], niveaux = [] }: { marques?: readonly MarqueDeSorte[]; niveaux?: readonly NiveauDEtablissement[] }, ctx: z.RefinementCtx): void {
  const ids = new Set(marques.map((m) => m.id));
  const postes = new Set(marques.filter((m) => m.poste).map((m) => m.id));
  const juger = (admis: ReadonlySet<string>, quoi: string, nommees: readonly string[] | undefined, path: (string | number)[]) => nommees?.forEach((id, j) => {
    if (!admis.has(id)) ctx.addIssue({ code: 'custom', path: [...path, j], message: `« ${id} » n’est pas ${quoi} de cette sorte.` });
  });
  marques.forEach((m, k) => {
    juger(ids, 'une marque', m.tantQue, ['marques', k, 'tantQue']);
    juger(ids, 'une marque', m.poste?.presence, ['marques', k, 'poste', 'presence']);
    juger(postes, 'un poste', m.poste?.tient, ['marques', k, 'poste', 'tient']);
    juger(postes, 'un poste', m.poste?.promu === undefined ? [] : [m.poste.promu], ['marques', k, 'poste', 'promu']);
    juger(postes, 'un poste', m.gens?.map((p) => p.id), ['marques', k, 'gens']);
    juger(postes, 'un poste', m.apporte?.assistance && [m.apporte.assistance.poste], ['marques', k, 'apporte', 'assistance', 'poste']);
    juger(postes, 'un poste', m.apporte?.ecurie?.poste === undefined ? [] : [m.apporte.ecurie.poste], ['marques', k, 'apporte', 'ecurie', 'poste']);
    m.exploitation?.forEach((ligne, i) => juger(ids, 'une marque', ligne.par, ['marques', k, 'exploitation', i, 'par']));
  });
  niveaux.forEach((n, k) => {
    juger(postes, 'un poste', n.personnel?.map((p) => p.id), ['niveaux', k, 'personnel']);
    n.amenagements?.forEach((a, i) => juger(ids, 'une marque', a.parmi, ['niveaux', k, 'amenagements', i, 'parmi']));
    juger(postes, 'un poste', n.apporte?.assistance && [n.apporte.assistance.poste], ['niveaux', k, 'apporte', 'assistance', 'poste']);
    juger(postes, 'un poste', n.apporte?.ecurie?.poste === undefined ? [] : [n.apporte.ecurie.poste], ['niveaux', k, 'apporte', 'ecurie', 'poste']);
  });
  const portees = [...niveaux.map((n, k) => ({ apporte: n.apporte, path: ['niveaux', k, 'apporte'] })), ...marques.map((m, k) => ({ apporte: m.apporte, path: ['marques', k, 'apporte'] }))];
  const sources = portees.flatMap(({ apporte }) => (apporte?.sources ?? []).map((x) => x.id));
  const ouvertes = new Set(sources);
  portees.forEach(({ apporte, path }) => {
    juger(ouvertes, 'une Source', apporte?.releves?.map((r) => r.id), [...path, 'releves']);
    apporte?.avantages?.forEach((a, i) => juger(ouvertes, 'une Source', a.gagnant === true ? undefined : a.gagnant, [...path, 'avantages', i, 'gagnant']));
    apporte?.sources?.forEach((x, i) => {
      if (sources.filter((id) => id === x.id).length > 1) ctx.addIssue({ code: 'custom', path: [...path, 'sources', i, 'id'], message: `Source ${x.id} : ouverte deux fois par cette sorte.` });
    });
  });
}

/** Le siège d'une sorte d'établissement : qui le tient dirige le lieu (Condition `dirigeant`) tant que `tenueSi` y est
 *  vraie. Lustria 86 l.98, l.100 ; Lustria 87 l.139 */
export const siegeSchema = structureDuDomaine(nommerChamps(z.strictObject({ tenueSi: conditionCondCtxSchema }), { tenueSi: { label: 'tenu si' } }), ADMISSION);
