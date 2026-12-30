/** Les noms du Codex : ce qu'une op ou une condition désigne. */
import { effectRef, type EffectSource, type SommeilDeRune } from '../../../engine/types';
import { type Catalogue, type EntreeDuDataset, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { PlayerText } from '../../../i18n/playerText';
import { libelleDeLaCible, refLabel } from '../../../data/schemas/catalogue/libelles';
import { t } from '../../../i18n';
import { designeLArgument, type ActorRef } from '../../../engine/flowCore';
import type { GameOp } from '../../../data/schemas/grammaire/mecanique/typesDesOps';
import type { FormuleSansTirage } from '../../../engine/ops/formules';
import { traitLisible } from '../../../engine/traits/dispatch';
import { type TenantDesigne, type TirageDeCible, cibleObjetSchema, loseTurnWhatSchema } from '../../../data/schemas/grammaire/mecanique/valeursDOp';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { effetDurableSchema, tablesDeCiblesSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import type { RefDeLieuEcrite } from '../../../data/schemas/grammaire/lieu';
import { type Relation as RelationDeFaction, attitudeSchema } from '../../../data/schemas/grammaire/faction';
import type { TraitPose } from '../../../data/schemas/grammaire/reference';
import { matiereViseeSchema, hitLocationSchema } from '../../../data/schemas/grammaire/valeurs/armure';
import { humanizeFormula } from './nombres';
import { garanti } from '../../../lib/garanti';
import { marqueDeLaSorte, sourcesDuCatalogue } from '../../../engine/croissances';
import { rangeesNommees } from '../../../data/schemas/catalogue/effectTables';
import type { CodexTarget } from '../../../engine/ruleRefs';

/** Le nom de l'entité `e`, le libellé de sa donnée (`CATEGORY_BY_SOURCE_KIND`). */
export const libelleDeLEntite = (e: EffectSource, cat: Catalogue = catalogueDuProcessus()): PlayerText => libelleDeLaCible(effectRef({ source: e })!, cat);

/** Pourquoi une rune dort : la règle, et l'objet qui l'éteint avec son porteur, ou son défaut. DPG 33 l.37, l.43, l.60 */
export const humanizeSommeil = (s: SommeilDeRune): PlayerText => (s.motif === 'capricieuse' ? t(s.aUsage ? 'rune.sommeil.capricieuse.usage' : 'rune.sommeil.capricieuse')
  : t(`rune.sommeil.${s.motif}`, { objet: s.porteur === undefined ? s.objet : t('rune.sommeil.objetPorte', { objet: s.objet, porteur: s.porteur }) }));

/** Nom d'affichage d'un État nommé, en *italique* (convention des desc : `*Hémorragique*`). */
export const stateItal = (id: string, cat: Catalogue): string => `*${refLabel('etats', { id }, undefined, cat)}*`;
/** Le nom d'un sujet d'acteur ; `auteur` : celui qui est `caster` là où la Condition s'évalue, le lanceur à défaut. */
export const whoLabel = (w: ActorRef, auteur: PlayerText = t('codex.qui.lanceur')): string => (
  w === 'caster' ? auteur : t(w === 'victime' ? 'codex.qui.victime' : 'codex.qui.cible'));

/** Le Trait OCTROYÉ (`grantTrait`) lisible : `traitLisible` de sa pose, un Indice formulé rendu par `formule`
 *  (omis sans elle), une Cible tirée par la table qui la tire. SEUL rendu d'un octroi : Codex, résumé
 *  d'éditeur, puces. */
export function traitOctroyeLisible(o: Extract<GameOp, { op: 'grantTrait' }>, formule: ((f: FormuleSansTirage, cat: Catalogue) => string) | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string {
  const { value, ...pose } = o.trait;
  const nombre = typeof value === 'number';
  const indice = o.indice ? ` ${t('codex.f.indice')}` : value === undefined || nombre || !formule ? '' : ` ${formule(value, cat)}`;
  return `${traitLisible(nombre ? { ...pose, value } : pose, undefined, cat)}${indice}${cibleLisible(o.target)}`;
}

/** La Cible tirée d'un octroi de Trait ou d'une pose de Qualité, par la table qui la tire ; vide sans tirage. */
export function cibleLisible(cible: TirageDeCible | undefined): string {
  return cible ? ` ${t(cible.pick > 1 ? 'codex.trait.cibleTireeFois' : 'codex.trait.cibleTiree', { table: libelleDeValeur(tablesDeCiblesSchema, cible.table.id), pick: cible.pick })}` : '';
}

/** Les libellés des entrées `ids` du registre `categorie`, liés par « ou ». */
export const ouLesLibelles = (categorie: 'milieux' | 'trappings' | 'skills' | 'terrains', ids: readonly string[], cat: Catalogue): string =>
  ids.map((id) => refLabel(categorie, { id }, undefined, cat)).join(t('codex.ou'));

/** Les `groupes` et les porteurs des `traits` que nomment les ops `inapercu` et `percer`. */
export const porteursDe = (groupes: readonly string[] | undefined, traits: readonly string[] | undefined, cat: Catalogue): string =>
  [...(groupes ?? []).map((id) => refLabel('groups', { id }, undefined, cat)), ...(traits ?? []).map((id) => refLabel('traits', { id }, undefined, cat))].join(', ');

/** Le lieu, ou l'établissement d'un lieu, que désigne `r`, par ses ids. */
export const lieuEcrit = (r: RefDeLieuEcrite): string =>
  (r.etablissement ? t('codex.lieu.etablissement', { etablissement: r.etablissement.id, lieu: r.lieu.id }) : t('codex.lieu', { lieu: r.lieu.id }));

/** La compagnie que désigne une op du monde, par son id ; absente, celle du groupe. #5753 */
export const compagnieEcrite = (c: { id: string } | undefined): string =>
  (c ? t('codex.op.compagnie', { compagnie: c.id }) : t('codex.tenant.compagnie'));

/** La faction `f` par son libellé au catalogue `cat` ; absente, celle de la compagnie du groupe. */
export const factionEcrite = (f: { id: string } | undefined, cat: Catalogue): string => (f ? refLabel('factions', f, undefined, cat) : t('codex.tenant.factionDuGroupe'));

/** Le tenant que désigne `d`, sous `cat` ; un héros par le libellé de son état de campagne (`etat`). */
export function tenantEcrit(d: TenantDesigne, etat: (id: string) => string, cat: Catalogue): string {
  if ('faction' in d) return t('codex.tenant.faction', { faction: factionEcrite(d.faction, cat) });
  if ('heros' in d) return t('codex.tenant.heros', { etat: etat(d.heros.etat) });
  if ('pnj' in d) return t('codex.tenant.pnj', { pnj: d.pnj.id });
  return t('factionDuGroupe' in d ? 'codex.tenant.factionDuGroupe' : 'codex.tenant.compagnie');
}

/** Ce que pense une faction de la faction de `r`, sous `cat`. */
export const relationEcrite = (r: RelationDeFaction, cat: Catalogue): { envers: string; attitude: string } =>
  ({ envers: factionEcrite(r.faction, cat), attitude: libelleDeValeur(attitudeSchema, r.attitude) });

export const etatsNommes = (etats: readonly string[], cat: Catalogue): string => etats.map((id) => refLabel('etats', { id }, undefined, cat)).join(', ');
export const traitsNommes = (traits: readonly TraitPose[], cat: Catalogue): string => traits.map((x) => traitLisible(x, undefined, cat)).join(', ');

/** Ce qu'un tour perdu ôte : la ressource `what`, sinon l'Action et le Mouvement. */
export const quoiDuTourPerdu = (o: { what?: 'action' | 'movement' }): string => (o.what ? libelleDeValeur(loseTurnWhatSchema, o.what) : t('codex.op.tourPerdu.tout'));

/** Les objets que vise un sort, en clair : où, puis chaque borne du filtre. */
export const mentionDeLObjetVise = ({ dans, nature, matiere, magique, enEtat, sousEffet, deValeur, encMax, unePartie, count: nombre, sol, decor, groupe }: NonNullable<EntreeDuDataset<'spells'>['cibleObjet']>, cat: Catalogue): string => [
  libelleDeValeur(cibleObjetSchema.shape.dans, dans),
  nombre && libelleDeValeur(cibleObjetSchema.shape.count, nombre),
  nature && libelleDeValeur(cibleObjetSchema.shape.nature, nature),
  matiere && t('codex.fiche.objetVise.matiere', { matiere: libelleDeValeur(matiereViseeSchema, matiere) }),
  magique !== undefined && t(magique ? 'codex.fiche.objetVise.magique' : 'codex.fiche.objetVise.nonMagique'),
  enEtat && t('codex.fiche.objetVise.enEtat', { etat: refLabel('etatsDObjet', enEtat, undefined, cat) }),
  sousEffet && t('codex.fiche.objetVise.sousEffet', { effet: libelleDeValeur(effetDurableSchema, sousEffet) }),
  deValeur && t('codex.fiche.objetVise.deValeur'),
  encMax !== undefined && t('codex.fiche.objetVise.encMax', { enc: humanizeFormula(encMax, cat) }),
  unePartie && t('codex.fiche.objetVise.unePartie'),
  sol && t('codex.fiche.objetVise.sol'),
  decor && t('codex.fiche.objetVise.decor'),
  groupe && t('codex.fiche.objetVise.groupe', { groupe: refLabel('weaponGroups', groupe, undefined, cat) }),
].filter(Boolean).join(', ');

/** Le libellé de la marque `id` que déclare l'une des `sortes`. */
export const marqueNommee = (sortes: readonly string[], id: string, cat: Catalogue): string =>
  garanti(sortes.map((sorte) => marqueDeLaSorte(sorte, id, cat)).find(Boolean), id, 'marque de la sorte').label;

/** Le libellé de la rangée `id` d'une table d'effets. PURE. ADE3 18 l.31 */
export const libelleDeLaRangee = (id: string, cat: Catalogue): string => rangeesNommees(cat).find((r) => r.rangee.id === id)?.rangee.label ?? id;

/** Le libellé de la Source `id` d'une sorte d'Entreprise (`apporte.sources`). PURE. ADE3 15 l.27 ; ADE3 19 l.29 */
export const sourceNommee = (id: string, cat: Catalogue): string =>
  sourcesDuCatalogue(cat).find((src) => src.id === id)?.label ?? id;

/** Le nom de l'effet durable `effet`, avec le Sort, la Localisation ou le Groupe qu'il désigne. HEPG 47 l.59 ; CRB 072 l.114-120 ; ADE II 02 l.269 */
export const effetDesigne = (
  { effet, surLeSort, localisation, groupe }: Pick<Extract<GameOp, { op: 'effetDurable' }>, 'effet' | 'surLeSort' | 'localisation' | 'groupe'>, cat: Catalogue,
): string => {
  const nom = libelleDeValeur(effetDurableSchema, effet);
  if (groupe) return designeLArgument(groupe) ? t('codex.effetDeLInstance', { effet: nom }) : t('codex.effetDuGroupe', { effet: nom, groupe: refLabel('groups', groupe, undefined, cat) });
  return surLeSort ? t('codex.effetSurLeSort', { effet: nom, sort: refLabel('spells', surLeSort, undefined, cat) }) : localisation ? t('codex.effetALaLocalisation', { effet: nom, localisation: libelleDeValeur(hitLocationSchema, localisation) }) : nom;
};

/** Le libellé de la rangée d'intermède `rangee`, sinon l'Événement générique. LDB 22 l.5 */
export const libelleDeLEvenement = (rangee?: CodexTarget, cat: Catalogue = catalogueDuProcessus()): PlayerText =>
  rangee ? libelleDeLaCible(rangee, cat) : t('if.eventGeneric');

/** Le libellé du facteur `facteur` de la jauge `jauge`, sinon son id. */
export const libelleDuFacteur = (jauge: string, facteur: string, cat: Catalogue): string =>
  entreeDe('jauges', jauge, cat)?.facteurs.find((f) => f.id === facteur)?.label ?? facteur;

/** Le libellé du palier `palier` de la jauge `jauge`, sinon son id. */
export const libelleDuPalier = (jauge: string, palier: string, cat: Catalogue): string =>
  entreeDe('jauges', jauge, cat)?.paliers?.find((p) => p.id === palier)?.label ?? palier;
