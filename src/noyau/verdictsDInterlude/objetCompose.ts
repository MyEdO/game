import { facteurDePrixALaNaissance } from '../../engine/size';
import { findTrappingEnVente, genreDArtefactDe, qualitesDArtisanat } from '../../data/schemas/catalogue/objets';
import { prixDeLaFiche } from '../../engine/qualities/craftEconomy';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { walkFlow } from '../../engine/flowCore';
import type { Flow as FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import { valeurSansActeur } from '../../engine/formule';
import type { IdDeQualiteDArtisanat, IdDeSort } from '../designations';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant } from '../../engine/types';
import { sortAccessible } from '../../engine/grimoire';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { fromBrass, toBrass, PA_PER_CO } from '../../engine/money';
import type { Money } from '../../engine/money';
import { ouvrageDArtisanat, objetsIntrouvables, craftSpecOf, porteUnSort, viseUnGroupe } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { refusDeBourse } from '../bourseFlow';
import { opsDuFlow } from './cibles';
import type { CompositionDActivite } from './composition';
import type { ChoixDuFlow } from './cibles';

/** L'objet que compose l'Activité : son id, ses Atouts, un par prise, et son prix arrondi à la couronne d'or la plus proche. AA 85 l.52 */
export interface ObjetCompose { id: string; atouts: ReturnType<typeof qualitesDArtisanat>['atouts']; prix: number }

/** L'objet à composer que donne le Flow de `def` (op `giveTrapping`, `aComposer`) : la composition choisit l'objet et ses
 *  Atouts. AA 85 l.52 */
export function objetAComposer(def: Pick<ActivityDef, 'flow'>): NonNullable<Extract<GameOp, { op: 'giveTrapping' }>['aComposer']> | undefined {
  return opsDuFlow(def).flatMap((o) => (o.op === 'giveTrapping' && o.aComposer ? [o.aComposer] : []))[0];
}

/** Les objets introuvables au marché (`objetsIntrouvables`) que trouve l'Activité qui compose `aComposer`, chacun à ce qu'il
 *  coûte, en sous de cuivre ; aucun pour un objet sous plafond. DSLF 040 l.11 */
export const objetsAuNoir = (aComposer: ReturnType<typeof objetAComposer>, cat: Catalogue): { id: string; label: string; prix: number }[] =>
  (aComposer && 'foisSonPrix' in aComposer ? objetsIntrouvables(cat).map(({ id, label, priceBrass }) => ({ id, label, prix: priceBrass * aComposer.foisSonPrix })) : []);

/** L'objet du commerce `ouvrage` à la Taille où il naît chez `h`, sous les `atouts` ; `undefined` hors du commerce.
 *  AA 85 l.52 ; LDB 60 l.11 ; ADE II 12 l.106 */
export function objetCompose(h: Combatant, ouvrage: string, atouts: readonly IdDeQualiteDArtisanat[], cat: Catalogue): ObjetCompose | undefined {
  const t = findTrappingEnVente(ouvrage, cat);
  const facteur = t && facteurDePrixALaNaissance(t, h.size, cat);
  const prix = t && craftSpecOf(t, facteur, cat) && prixDeLaFiche({ price: t.price, qualities: [...(t.qualities ?? []), ...atouts.map((id) => ({ id }))] }, facteur, cat);
  return prix ? { id: ouvrage, atouts: atouts.flatMap((id) => qualitesDArtisanat(cat).atouts.filter((a) => a === id)), prix: Math.round(toBrass(prix) / PA_PER_CO) } : undefined;
}

/** `n` couronnes d'or. */
const enCouronnes = (n: number): Money => ({ gold: n, silver: 0, brass: 0 });

/** Refus de l'objet que compose `c` : objet à choisir (`conclue`), hors du commerce, plus cher que le plafond de
 *  l'Activité, ou que la bourse du preneur quand il se paie à sa remise. AA 85 l.52 ; DSLF 040 l.11 */
export function refusDeLObjetAComposer(h: Combatant, aComposer: NonNullable<ReturnType<typeof objetAComposer>>, c: CompositionDActivite, conclue: boolean, cat: Catalogue): RaisonDuRefus | null {
  if (c.ouvrage === undefined) return conclue ? { motif: 'choixAFaire', choix: 'ouvrage' } : null;
  if ('foisSonPrix' in aComposer) {
    const auNoir = objetsAuNoir(aComposer, cat).find((o) => o.id === c.ouvrage);
    return auNoir ? refusDeBourse(h, fromBrass(auNoir.prix), (_qui, cout) => ({ motif: 'bourseInsuffisante', cout })) : { motif: 'equipementInconnu', objet: { id: c.ouvrage } };
  }
  const objet = objetCompose(h, c.ouvrage, c.atouts, cat);
  if (!objet) return { motif: 'equipementInconnu', objet: { id: c.ouvrage } };
  const maximum = valeurSansActeur(aComposer.plafond, cat);
  return objet.prix > maximum ? { motif: 'objetAuDelaDuPlafond', cout: enCouronnes(objet.prix), plafond: enCouronnes(maximum) } : null;
}

/** La possession au choix que donne le Flow de `def` (Effet `givePossession`, `parmi`) et le fret qui en rabat le prix : la
 *  composition en choisit une (`possession`). Lustria 88 l.33 ; ADE3 69 l.7-11 */
export function possessionAuChoix(def: Pick<ActivityDef, 'flow'>): Pick<Extract<FlowDeScene, { kind: 'effet' }>['effet'] & { type: 'givePossession' }, 'nature' | 'parmi' | 'fretEnRabais'> | undefined {
  let don: ReturnType<typeof possessionAuChoix>;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'effet' && n.effet.type === 'givePossession' && n.effet.parmi && !n.effet.auHasard ? ((don = n.effet), 'stop') : undefined));
  return don;
}

/** Les bornes de la mise de l'expédition que finance le Flow de `def` (op `financerUneExpedition`), en couronnes d'or.
 *  Lustria 88 l.76 */
export function bornesDeLaMise(def: Pick<ActivityDef, 'flow'>): { min: number; max: number } | undefined {
  return opsDuFlow(def).find((o) => o.op === 'financerUneExpedition')?.bornes;
}

/** L'op `commanderUnOuvrage` en donnée du Flow de `def` : l'Activité compose un artefact qu'elle fait faire. ADE II 21 l.83 */
export function commandeDOuvrage(def: Pick<ActivityDef, 'flow'>): Extract<GameOp, { op: 'commanderUnOuvrage' }> | undefined {
  let commande: ReturnType<typeof commandeDOuvrage>;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' ? ((commande = n.effet.ops.find((o) => o.op === 'commanderUnOuvrage') ?? commande), undefined) : undefined));
  return commande;
}

/** L'artefact `t` est-il entier sans capacité ajoutée, au Sort ou au Groupe que choisit sa commande ? ADE II 21 l.398, l.466 */
export const acheveSansCapacite = (t: Pick<TrappingData, 'artefact' | 'specsSource'>): boolean =>
  !!t.artefact && (!t.specsSource || porteUnSort(t) || viseUnGroupe(t));

/** Les Sorts qu'un artisan lie à un ouvrage commandé : la Magie mineure, les Arcanes et les Domaines des Vents, hors des
 *  Rituels et des Sorts réservés à un Groupe (`sortAccessible`). ADE II 21 l.65, l.400-414 */
export const sortsEnCommande = (cat: Catalogue): EntreeDuDataset<'spells'>[] =>
  collectionDuCatalogue('spells', cat).filter((s) => s.cn !== null && !s.isRitual && sortAccessible([], s, cat)
    && (s.domain ? !!entreeDe('domains', s.domain.id, cat)?.windModifiers : s.famille === 'mineure' || !!s.commun));

/** Le prix, en sous de cuivre, de l'artefact `id` à son `spec` et aux `capacites`, que `h` commande par `def` : son prix de création, à sa
 *  Taille, relevé des Qualités que la commande ajoute ; `undefined` : hors commerce. ADE II 21 l.25-36, l.79 */
export function prixDeLArtefactCommande(h: Combatant, def: Pick<ActivityDef, 'flow'>, { id, spec, capacites }: NonNullable<ChoixDuFlow['ouvrage']>, cat: Catalogue): number | undefined {
  const t = findTrappingEnVente(id, cat);
  const cote = t && ouvrageDArtisanat(t, { atouts: capacites, defauts: [], sort: porteUnSort(t) ? spec : undefined }, h.size, cat);
  const prix = cote && cote.priceBrass !== null && prixDeLaFiche({ price: fromBrass(cote.priceBrass), qualities: commandeDOuvrage(def)?.qualities }, undefined, cat);
  return prix ? toBrass(prix) : undefined;
}

/** Refus du Sort `spellId` que porte l'ouvrage commandé : à choisir quand la composition se conclut, puis hors de
 *  `sortsEnCommande`. */
export const refusDuSortCommande = (spellId: IdDeSort | undefined, conclue: boolean, cat: Catalogue): RaisonDuRefus | null =>
  (spellId === undefined ? conclue ? { motif: 'choixAFaire', choix: 'sort' } : null
    : sortsEnCommande(cat).some((x) => x.id === spellId) ? null : { motif: 'sortHorsCommande', sort: { id: spellId } });

/** Le genre d'artefact de `t` a-t-il un prix et un temps de création ? ADE II 21 l.71 */
export function seCommande(t: Pick<TrappingData, 'categorie' | 'shield' | 'artefact'>, cat: Catalogue): boolean {
  const genre = genreDArtefactDe(t, cat);
  return genre?.cout !== undefined && genre.semaines !== undefined;
}
