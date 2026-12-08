/**
 * LES NIVEAUX D'UNE SORTE D'ÉTABLISSEMENT (MyEdO/game#5479, `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : ce que
 * déclare une sorte de `lieux-services.json` qui se développe, le niveau k au rang k − 1. L'établissement de la carte
 * porte le niveau atteint (`PlaceService.niveau`) ; `placeServices` (`src/noyau/worldMap.ts`) en compose les apports.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { executeesDe, mecaniqueDe, prixSchema, REGIMES_DU_MONDE } from './mecanique';
import { conditionCondCtxSchema } from './campagne';
import { maisonSchema, qualiteDeReposSchema, sourceRefSchema } from './valeurs';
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

/** Ce qu'un niveau fixe sur l'établissement qui l'atteint : la qualité de son repos, son apport au ravitaillement du
 *  lieu (`ravitaillementDuLieu`, positif s'il nourrit, négatif s'il consomme), et ce que vaut un séjour au lieu
 *  (`auSejour`). Lustria 86 l.30, l.82, l.90, l.100 */
const apportDuNiveauSchema = structureDuDomaine(nommerChamps(z.strictObject({
  rest: structureDuDomaine(nommerChamps(z.strictObject({ quality: qualiteDeReposSchema }), { quality: { label: 'qualité' } }), ADMISSION).optional(),
  ravitaillement: z.number().int().optional(),
  auSejour: sejourSchema.optional(),
}), { rest: { label: 'repos' }, ravitaillement: { label: 'ravitaillement' }, auSejour: { label: 'au séjour' } }), ADMISSION);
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

/** Les niveaux d'une sorte d'établissement, du premier au dernier. */
export const niveauxDEtablissementSchema = z.array(niveauDEtablissementSchema).min(1);

/** Le siège d'une sorte d'établissement : qui le tient dirige le lieu (Condition `dirigeant`) tant que `tenueSi` y est
 *  vraie. Lustria 86 l.98, l.100 ; Lustria 87 l.139 */
export const siegeSchema = structureDuDomaine(nommerChamps(z.strictObject({ tenueSi: conditionCondCtxSchema }), { tenueSi: { label: 'tenu si' } }), ADMISSION);
