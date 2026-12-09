/**
 * LES NIVEAUX D'UNE SORTE D'ÉTABLISSEMENT (MyEdO/game#5479, `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : ce que
 * déclare une sorte de `lieux-services.json` qui se développe, le niveau k au rang k − 1. L'établissement de la carte
 * porte le niveau atteint (`PlaceService.niveau`) ; `placeServices` (`src/noyau/worldMap.ts`) en compose les apports.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { executeesDe, mecaniqueDe, prixSchema, REGIMES_DU_MONDE, testFixeSchema } from './mecanique';
import { conditionCondCtxSchema } from './campagne';
import { maisonSchema, qualiteDeReposSchema, sourceRefSchema, statutSchema } from './valeurs';
import { listeCle } from './collection-cle';
import { refuserSansProvenance } from './document';
import { structureDuDomaine } from './interne/domaine';

/** L'admission des nœuds des niveaux : `lieux-services.json` seul les compose. */
const ADMISSION = { raison: 'les niveaux d’une sorte d’établissement : seul le catalogue des sortes (`lieux-services.json`) les déclare', ticket: 5479 };

/** Ce que vaut au groupe un séjour d'interlude au lieu d'un établissement bâti en fonction : une rangée sans
 *  conséquence, ses `ops` jouées par `jouerLaRangee` à l'ouverture de l'interlude quand `when` est vrai au lieu
 *  (`jouerLesSejours`, `noyau/interludeFlow.ts`) ; elle ne demande rien au joueur. Lustria 86 l.82, l.90, l.100 */
const sejourSchema = structureDuDomaine(nommerChamps(z.strictObject({
  when: conditionCondCtxSchema.optional(),
  ops: executeesDe(mecaniqueDe(REGIMES_DU_MONDE).gameOp),
}), { when: { label: 'condition' }, ops: { label: 'opérations' } }), ADMISSION);

/** Une Source de revenu qu'apporte un niveau : neuve, son nom, les Tests de gain qu'elle suggère, sans Difficulté (celle
 *  des Revenus vaut), son Statut, et si elle ne sert qu'un interlude sur deux (`alterne`) ; ou, d'un `id` qu'un niveau
 *  inférieur ouvre, le Statut auquel ce niveau la relève (`statut` seul). Le validateur des niveaux juge l'une ou
 *  l'autre forme (`niveauxDEtablissementSchema`). ADE3 06 l.40, l.46 ; ADE3 18 l.27 ; ADE3 19 l.25 */
const sourceDeRevenuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1).optional(),
  tests: z.array(testFixeSchema).min(1).optional(),
  statut: statutSchema,
  alterne: z.literal(true).optional(),
}).superRefine((source, ctx) => {
  if (source.tests && source.label === undefined) ctx.addIssue({ code: 'custom', path: ['label'], message: 'une Source neuve porte son nom' });
  if (!source.tests && (source.label !== undefined || source.alterne)) ctx.addIssue({ code: 'custom', path: ['tests'], message: 'un relevé ne porte que son Statut ; une Source neuve porte ses Tests' });
  if (source.tests?.some((test) => test.difficulty !== undefined)) ctx.addIssue({ code: 'custom', path: ['tests'], message: 'une Source ne porte pas de Difficulté : celle des Revenus vaut' });
}), { id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'nom', texte: { regime: 'designation' } }, tests: { label: 'Tests de gain' }, statut: { label: 'Statut' }, alterne: { label: 'un interlude sur deux' } }), ADMISSION);
export type SourceDeRevenu = z.output<typeof sourceDeRevenuSchema>;

/** Ce qu'un niveau fixe sur l'établissement qui l'atteint : la qualité de son repos, son apport au ravitaillement du
 *  lieu (`ravitaillementDuLieu`, positif s'il nourrit, négatif s'il consomme), ce que vaut un séjour au lieu
 *  (`auSejour`), les Sources de revenu qu'il ouvre ou relève (`sources`), et le Statut auquel il relève une Source au
 *  choix de qui le développe (`releveAuChoix`). Lustria 86 l.30, l.82, l.90, l.100 ; ADE3 06 l.40, l.46 */
const apportDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  rest: structureDuDomaine(nommerChamps(z.strictObject({ quality: qualiteDeReposSchema }), { quality: { label: 'qualité' } }), ADMISSION).optional(),
  ravitaillement: z.number().int().optional(),
  auSejour: sejourSchema.optional(),
  sources: listeCle(sourceDeRevenuSchema, 'id', { min: { taille: 1, message: 'un niveau qui déclare des Sources en déclare au moins une.' } }).optional(),
  releveAuChoix: statutSchema.optional(),
}), { rest: { label: 'repos' }, ravitaillement: { label: 'ravitaillement' }, auSejour: { label: 'au séjour' }, sources: { label: 'Sources de revenu' }, releveAuChoix: { label: 'relève une Source au choix' } }), ADMISSION);
export type ApportDuNiveau = z.output<typeof apportDuNiveauSchema>;

/** Le crédit d'un niveau, en sous de cuivre : l'apport minimal des héros qui empruntent le reste de son coût à un
 *  créancier, et l'intérêt dû à chaque interlude tant qu'une dette court sur l'établissement qui l'a atteint
 *  (`interetDu`, `noyau/entreprises.ts`). ADE3 06 l.24, l.34, l.36 ; ADE3 08 l.7 ; ADE3 09 l.103 */
const creditDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  minimum: z.number().int().min(0),
  interet: z.number().int().min(1),
}), { minimum: { label: 'apport minimal' }, interet: { label: 'intérêt' } }), ADMISSION);

/** Un niveau d'une sorte d'établissement : son coût, payé par l'offre qui développe, le prérequis qui l'ouvre, ce qu'il
 *  fixe sur l'établissement (`placeServices`), son crédit et sa provenance, `source` ou `maison`. Un crédit exige un coût
 *  littéral qu'il ne dépasse pas. `docs/plans/2026-12-01-lieu-unique.md` § 3.3 ; ADE3 06 l.24 */
const niveauDEtablissementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  cout: prixSchema,
  prerequis: conditionCondCtxSchema.optional(),
  apporte: apportDuNiveauSchema.optional(),
  credit: creditDuNiveauSchema.optional(),
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
}).superRefine((niveau, ctx) => {
  refuserSansProvenance(niveau, ctx, 'du niveau');
  const cout = niveau.cout.montant.brass;
  if (niveau.credit && (typeof cout !== 'number' || niveau.credit.minimum > cout)) {
    ctx.addIssue({ code: 'custom', path: ['credit', 'minimum'], message: 'crédit : l’apport minimal exige un coût littéral qu’il ne dépasse pas' });
  }
}), { cout: { label: 'coût' }, prerequis: { label: 'prérequis' }, apporte: { label: 'apporte' }, credit: { label: 'crédit' }, source: { label: 'source' }, maison: { label: 'maison', texte: { regime: 'technique' } } }), ADMISSION);
export type NiveauDEtablissement = z.output<typeof niveauDEtablissementSchema>;

/** Les niveaux d'une sorte d'établissement, du premier au dernier : une Source neuve ne reprend pas l'`id` d'un niveau
 *  inférieur, un relevé relève l'`id` qu'un niveau inférieur ouvre. ADE3 06 l.46 */
export const niveauxDEtablissementSchema = z.array(niveauDEtablissementSchema).min(1).superRefine((niveaux, ctx) => {
  const ouvertes = new Set<string>();
  niveaux.forEach((niveau, k) => {
    const sources = niveau.apporte?.sources ?? [];
    sources.forEach((source, i) => {
      if ((source.tests !== undefined) === ouvertes.has(source.id)) {
        ctx.addIssue({ code: 'custom', path: [k, 'apporte', 'sources', i, 'id'], message: source.tests ? `Source ${source.id} : déjà ouverte à un niveau inférieur` : `relevé ${source.id} : aucune Source de ce nom à un niveau inférieur` });
      }
    });
    for (const source of sources) ouvertes.add(source.id);
  });
});

/** Le siège d'une sorte d'établissement : qui le tient dirige le lieu (Condition `dirigeant`) tant que `tenueSi` y est
 *  vraie. Lustria 86 l.98, l.100 ; Lustria 87 l.139 */
export const siegeSchema = structureDuDomaine(nommerChamps(z.strictObject({ tenueSi: conditionCondCtxSchema }), { tenueSi: { label: 'tenu si' } }), ADMISSION);
