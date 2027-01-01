import type { ObjetOuvre, QualityInstance } from '../../../engine/types';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { parLibelle } from '../../../lib/ordre.mjs';
import { idDe, type Id } from '../grammaire/ref';
import type { DotationDeMention, QualiteDObjetRef, QualityRef, Somme, TrappingRef } from '../grammaire/reference';
import { libelleDeValeur } from '../grammaire/meta';
import { natureDeMentionSchema, type NatureDeMention } from '../grammaire/valeurs/monnaie';
import { type MatiereDArmure } from '../grammaire/valeurs/armure';
import type { TrappingData } from '../trappings.types';
import {
  coeurDeLaPartie, collectionDuCatalogue, entreeDuCoeurDe, entreeDe, entreeDeLaCollection, entreeDeLEdition,
  estPropose, ouvertParSaRegle, type Catalogue, type EntreeDuDataset,
} from './catalogue';
import { porteLeMarqueur } from './marqueurs';
import { parserSousCatalogue } from './references';
import { trappingsInstanciables } from './trappingsInstanciables';

type QualityData = EntreeDuDataset<'qualities'>;

export function qualityInstance(q: QualiteDObjetRef): QualityInstance {
  if ('majoration' in q) return { id: q.id, majoration: q.majoration };
  return {
    id: q.id,
    ...(q.value != null ? { value: q.value } : {}),
    ...(q.arg !== undefined ? { arg: q.arg } : {}),
  };
}

/** Qualité d'OBJET magique : `capabilities.objetMagique`. ADE II 21 l.212 ; VDM 78 l.13 */
const estQualiteMagique = (q: QualityData | undefined): boolean => q?.capabilities?.objetMagique === true;

/** Les qualités de `polarite` et de `subType` qu'aucune magie ne confère (`estQualiteMagique`). LDB 60 l.9-62 ; LDB 62 ; VDM 78 l.11-13 */
export const qualitesSansMagie = (cat: Catalogue, polarite: QualityData['polarite'], subType: QualityData['subType']): QualityData[] =>
  collectionDuCatalogue('qualities', cat).filter((q) => q.polarite === polarite && q.subType === subType && !estQualiteMagique(q));

/** LDB 60 l.9-32 ; VDM 78 l.11-13 */
export const fabricationAtouts = memoParIdentite((cat: Catalogue): QualityData['id'][] => qualitesSansMagie(cat, 'atout', 'objet').map((q) => q.id));

/** Atouts et Défauts qu'un ouvrage d'Artisanat peut viser : les Atouts de Fabrication (`fabricationAtouts`) et
 *  les Défauts d'Objet de la donnée (`qualities.json`). LDB 60 l.9-62, LDB 23 l.76 */
export const qualitesDArtisanat = memoParIdentite((cat: Catalogue) => ({
  atouts: fabricationAtouts(cat),
  defauts: qualitesSansMagie(cat, 'defaut', 'objet').map((q) => q.id),
}));

/** Les capacités magiques qu'un artefact peut recevoir (`artefacts`), toutes ou celles du genre `genre`, hors des runes naines
 *  (`rune`). ADE II 21 l.25-36 ; DPG 33 l.9 */
export const capacitesMagiques = (cat: Catalogue, genre?: Id<'artefact'>): QualityData['id'][] =>
  collectionDuCatalogue('qualities', cat)
    .filter((q) => estQualiteMagique(q) && !q.rune && !q.malediction && q.artefacts && (genre === undefined || q.artefacts.some((a) => a === genre)))
    .map((q) => q.id);

/** Les matières d'ouvrage du catalogue. ZI 48 l.11-21, l.55-65 */
export const matieresDOuvrage = memoParIdentite((cat: Catalogue): QualityData['id'][] =>
  collectionDuCatalogue('qualities', cat).filter((q) => q.matiere).map((q) => q.id));

/** L'objet `t` est-il d'un des Groupes et de la matière que nomme `filtre` ? ZI 48 l.11-21 ; DPG 33 l.31, DPG 34 l.7 */
const repondAuFiltreDObjet = (
  t: Pick<TrappingData, 'subType' | 'weaponGroup' | 'matiere'>,
  filtre: { readonly groupes?: readonly string[]; readonly matiere?: string }, cat: Catalogue,
): boolean => {
  const groupe = groupeDeLArme(t, cat);
  return (!filtre.groupes || filtre.groupes.some((g) => g === groupe)) && (filtre.matiere === undefined || filtre.matiere === t.matiere);
};

type SupportsRuniques = NonNullable<EntreeDuDataset<'artefacts'>['runique']>['supports'];

/** L'objet `id` du catalogue est-il un support de la forme de rune `genre`, un support voisin, ou aucun des deux ?
 *  DPG 33 l.29-33, DPG 34 l.7, l.119, l.177, l.265, l.365 */
export function supportRunique(genre: Id<'artefact'>, objet: ObjetOuvre, cat: Catalogue): 'support' | 'voisin' | undefined {
  const runique = entreeDe('artefacts', genre, cat)?.runique;
  const t = objet.type === 'trapping' ? entreeDe('trappings', objet.id, cat) : undefined;
  const admet = (s: SupportsRuniques | undefined): boolean => !!s && (objet.type === 'engin'
    ? !!s.engins?.some((id) => id === objet.id)
    : !!s.objets?.some((id) => id === objet.id) || (!!t && !!s.groupes && repondAuFiltreDObjet(t, s, cat)));
  return admet(runique?.supports) ? 'support' : admet(runique?.voisins) ? 'voisin' : undefined;
}

/** Les matières que peut recevoir l'objet `t`. ZI 48 l.11-21, l.55-65 */
export const matieresDeLObjet = (t: Pick<TrappingData, 'categorie' | 'subType' | 'weaponGroup' | 'matiere'> | undefined, cat: Catalogue): QualityData['id'][] =>
  (t ? matieresDOuvrage(cat).filter((id) => {
    const m = entreeDe('qualities', id, cat)?.matiere;
    return !!m && (m.type === undefined || m.type === t.categorie) && repondAuFiltreDObjet(t, m, cat);
  }) : []);

/** LDB 60 l.11, l.26 */
export const DEFAULT_FABRICATION_ATOUT = 'raffine';

/** LDB 60 l.30-32 */
export function fabricationAtoutQuality(id: string, prises: number, cat: Catalogue): QualityRef[] {
  const q = entreeDe('qualities', id, cat);
  if (!q) return [];
  return q.indice ? [{ id: q.id, value: prises }] : Array.from({ length: prises }, () => ({ id: q.id }));
}

/** Les Qualités de l'objet qui naît aux `ids`, un id répété comptant chacune de ses prises (`fabricationAtoutQuality`).
 *  LDB 60 l.30-32 */
export const qualitesALaNaissance = (ids: readonly string[], cat: Catalogue): QualityRef[] =>
  [...new Set(ids)].flatMap((id) => fabricationAtoutQuality(id, ids.filter((x) => x === id).length, cat));

/** Les Qualités `base` d'un objet quand il reçoit `q` : une Qualité à Indice qui se répète monte celle qu'il porte déjà au même
 *  argument, ni l'une ni l'autre à échéance ou majorée ; toute autre s'ajoute. LDB 60 l.30-32 */
export function avecLaQualite(base: readonly QualityInstance[], q: QualityInstance, cat: Catalogue): QualityInstance[] {
  const fiche = entreeDe('qualities', q.id, cat);
  const monte = (x: QualityInstance): x is Extract<QualityInstance, { majoration?: never }> => x.id === q.id && x.arg === q.arg && x.jusquA === undefined && x.majoration === undefined && x.tue === q.tue;
  if (!fiche?.indice || !fiche.capabilities?.repetable || q.jusquA !== undefined || q.majoration !== undefined || !base.some(monte)) return [...base, q];
  const rang = base.findIndex(monte);
  return base.map((x, i) => (i === rang && monte(x) ? { ...x, value: (x.value ?? 1) + (q.value ?? 1) } : x));
}

/** AA 78 l.3 */
export const groupeDeSiege = (id: string | null | undefined, cat: Catalogue): boolean =>
  !!id && porteLeMarqueur('weaponGroup', 'siege', id, cat);

/** L'objet du catalogue dont `w` est l'exemplaire, un engin par son Groupe de siège ; absent, un objet hors catalogue. DPG 33 l.29 */
export const objetOuvre = (w: { trappingId?: string; subType?: string | null }, cat: Catalogue): ObjetOuvre | undefined =>
  (w.trappingId === undefined ? undefined : { type: groupeDeSiege(w.subType, cat) ? 'engin' : 'trapping', id: w.trappingId });

/** LDB 63 l.39-56 */
export function matiereDuGroupe(id: string | null | undefined, cat: Catalogue): MatiereDArmure | undefined {
  const groupe = entreeDe('weaponGroups', id, cat);
  return groupe?.kind === 'armour' ? groupe.matiere : undefined;
}

/** Le Groupe sous lequel se lit le Groupe `id` sous `cat` : celui que désigne son `luComme`, sinon lui-même.
 *  CRB 020 l.169 ; CRB 086 l.73-78 ; #6163 */
export function groupeLuSous(id: string, cat: Catalogue): string {
  const groupe = entreeDe('weaponGroups', id, cat);
  return (groupe?.kind === 'weapon' ? groupe.luComme?.id : undefined) ?? id;
}

/** Une référence de Groupe : l'id d'un objet du moteur, ou la référence `{ id }` d'une entrée de catalogue. */
type RefDeGroupe = string | { readonly id: string };

/** Le Groupe d'une arme sous `cat` (`groupeLuSous`) : celui qui la régit (`weaponGroup`), sinon son `subType`. AA 78 l.44-59 */
export function groupeDeLArme(arme: { readonly weaponGroup?: RefDeGroupe | null; readonly subType?: RefDeGroupe | null }, cat: Catalogue): string | undefined {
  const ref = arme.weaponGroup ?? arme.subType;
  return ref == null ? undefined : groupeLuSous(typeof ref === 'string' ? ref : ref.id, cat);
}

const bandes = memoParIdentite((cat: Catalogue) => trappingsInstanciables(cat).filter((t) => t.remplace));
const bandesActives = memoParIdentite((cat: Catalogue) => bandes(cat).filter((t) => ouvertParSaRegle(t, cat)));

/** Une strate d'une armure d'une pièce : les types d'armure qu'elle ajoute et les PA qu'elle donne. */
export interface StrateDArmure { readonly types: readonly string[]; readonly pa: number }

/** Les strates de l'armure d'une pièce `trappingId`, de l'intérieure à l'extérieure : chaque armure d'une pièce dont elle
 *  remplace tous les types y ajoute les siens et ses PA au-delà de la précédente. Aucune hors armure d'une pièce.
 *  CRB 087 l.89 ; LDB 63 l.95 ; #6986 */
export function stratesDeLaBande(trappingId: string, cat: Catalogue): readonly StrateDArmure[] {
  const remplace: readonly string[] | undefined = entreeDe('trappings', trappingId, cat)?.remplace;
  if (!remplace) return [];
  const chaine = bandes(cat).filter((b) => (b.remplace as readonly string[]).every((t) => remplace.includes(t)))
    .sort((a, b) => a.remplace!.length - b.remplace!.length);
  const strates: StrateDArmure[] = [];
  let types: readonly string[] = [];
  let pa = 0;
  for (const b of chaine) {
    const ajoutes = (b.remplace as readonly string[]).filter((t) => !types.includes(t));
    strates.push({ types: ajoutes, pa: (b.pa ?? 0) - pa });
    types = b.remplace as readonly string[];
    pa = b.pa ?? 0;
  }
  return strates;
}

/** Les matières qu'une armure d'une pièce de matière `matiere` contient sous la sienne (`remplace`) : le cuir sous la maille
 *  et la plate au cœur 5e, aucune au cœur 4e. CRB 087 l.89 ; LDB 63 l.95 */
export const matieresDoublees = (matiere: MatiereDArmure, cat: Catalogue): ReadonlySet<MatiereDArmure> => new Set(bandes(cat)
  .filter((b) => matiereDuGroupe(b.subType?.id, cat) === matiere)
  .flatMap((b) => (b.remplace as readonly string[]).flatMap((t) => matiereDuGroupe(t, cat) ?? []))
  .filter((m) => m !== matiere));

/** La couche la plus extérieure des types d'armure de matière `matiere`, 0 sans type. LDB 63 l.58, l.72 */
export const coucheDeLaMatiere = (matiere: MatiereDArmure, cat: Catalogue): number =>
  Math.max(0, ...collectionDuCatalogue('weaponGroups', cat).flatMap((g) => (g.kind === 'armour' && g.matiere === matiere ? [g.couche] : [])));

/** Les armures d'une pièce actives qui peuvent absorber l'objet `trappingId`, de la plus courte `remplace` à la plus
 *  longue : pour une pièce, celles qui remplacent son type ; pour une armure d'une pièce, elle-même et celles qui
 *  remplacent tous ses types. LDB 63 l.95 ; CRB 087 l.89 ; #4208 */
export function bandesDe(trappingId: string, cat: Catalogue): readonly TrappingData[] {
  const objet = entreeDe('trappings', trappingId, cat);
  if (!objet || objet.categorie !== 'armor' || objet.capabilities?.armureDeMonture) return [];
  const types: readonly string[] = objet.remplace ?? (objet.subType ? [objet.subType.id] : []);
  if (!types.length) return [];
  return bandesActives(cat).filter((b) => types.every((t) => (b.remplace as readonly string[]).includes(t))).sort((a, b) => a.remplace!.length - b.remplace!.length);
}

/** Les Qualités qu'imprime la fiche `fiche`, toutes variantes comprises. ADE3 26 l.5-33 */
export const qualitesImprimees = (fiche: Pick<TrappingData, 'qualities' | 'variants'>): ReadonlySet<string> =>
  new Set([fiche, ...(fiche.variants ?? [])].flatMap((f) => (f.qualities ?? []).map((q) => q.id)));

const qualitesDesPiecesParLivre = memoParIdentite((cat: Catalogue) => {
  const parLivreEtType = new Map<string, Set<string>>();
  for (const entree of collectionDuCatalogue('trappings', cat)) {
    const piece = entreeDuCoeurDe('trappings', entree.id, cat);
    if (piece?.categorie !== 'armor' || piece.remplace || !piece.subType) continue;
    const cle = `${piece.source.book}:${piece.subType.id}`;
    const qualites = parLivreEtType.get(cle) ?? new Set<string>();
    for (const q of qualitesImprimees(piece)) qualites.add(q);
    parLivreEtType.set(cle, qualites);
  }
  return parLivreEtType;
});

/** #4208 */
export const qualitesDesPiecesDuLivre = (livre: string, type: string | undefined, cat: Catalogue): ReadonlySet<string> =>
  (type === undefined ? undefined : qualitesDesPiecesParLivre(cat).get(`${livre}:${type}`)) ?? new Set();

/** Les objets offerts au joueur : ouverts par leur règle, d'un livre proposé (`estPropose`), de l'édition de la partie (`entreeDeLEdition`), hors des
 *  pièces qu'une armure d'une pièce absorbe. CRB 116 l.3-35 ; #4208 ; #6981 */
export const trappingsEnVente = memoParIdentite((cat: Catalogue): TrappingData[] => {
  const collection = collectionDuCatalogue('trappings', cat);
  const edition = coeurDeLaPartie(cat);
  return trappingsInstanciables(cat).filter((t) => ouvertParSaRegle(t, cat) && estPropose(t, cat) && entreeDeLEdition(t, collection, edition, cat)
    && (t.remplace !== undefined || !bandesDe(t.id, cat).length));
});

/** #4208 */
export const findTrappingEnVente = (id: string, cat: Catalogue): TrappingData | undefined =>
  entreeDeLaCollection(trappingsEnVente(cat), id, cat);

/** #767 */
export function trappingDesObjetsPuisDuCatalogue(
  objets: ReadonlyMap<string, TrappingData>, id: string, cat: Catalogue | (() => Catalogue),
): TrappingData | undefined {
  return objets.get(id) ?? entreeDe('trappings', id, typeof cat === 'function' ? cat() : cat);
}

/** ZI 49 l.3 ; VDM 71 l.3 ; ADE II 21 l.488 */
export const armesChoisissables = memoParIdentite((cat: Catalogue) => trappingsEnVente(cat)
  .filter((t) => (t.categorie === 'melee' || t.categorie === 'distance') && t.damage != null && !t.unarmed)
  .filter((t) => !estMagiqueDeNaissance(t, cat))
  .map((t: TrappingData) => ({ id: t.id, label: t.label, groupe: groupeDeLArme(t, cat), sizeFor: t.sizeFor, reserveeA: t.reserveeA?.id }))
  .sort((a, b) => parLibelle(a.label, b.label)));

/** L'objet `t` est-il magique de naissance : un artefact, ou porteur d'une Qualité magique ? ADE II 21 l.25-36 */
const estMagiqueDeNaissance = (t: TrappingData, cat: Catalogue): boolean =>
  !!t.artefact || t.qualities.some((r) => estQualiteMagique(entreeDe('qualities', r.id, cat)));

/** Le genre d'artefact de l'objet `t` : le sien, sinon celui qui le couvre quand on l'enchante (`artefacts.json`, `categories`,
 *  `shield`) ; `undefined` : aucun. ADE II 21 l.25-36 */
export const genreDArtefactDe = (t: Pick<TrappingData, 'categorie' | 'shield' | 'artefact'>, cat: Catalogue): EntreeDuDataset<'artefacts'> | undefined =>
  collectionDuCatalogue('artefacts', cat).find(({ id, categories, shield }) =>
    (t.artefact ? id === t.artefact.id : t.shield ? shield : categories?.includes(t.categorie)));

type DotationDObjet = Extract<TrappingRef, { id: string; type?: never }>;
/** Un objet ordinaire dont une capacité magique est au choix. ADE II 21 l.25-36 */
export type ObjetAEnchanter = Pick<DotationDObjet, 'id' | 'count'> & { qualityChoice: 'magique'; spec?: never; value?: never; appearance?: never };
/** Un objet qu'un joker magique offre : un artefact du livre, sa spécialisation au choix quand la rangée la tire, ou un objet
 *  à enchanter. */
export type ObjetMagiqueOffert = DotationDObjet | ObjetAEnchanter;

/** Les objets que donnent les Tableaux des artefacts magiques, sans leur tirage de Particularité, réservé à la génération
 *  aléatoire. ADE II 21 l.21-36, l.154, l.432-503 */
const objetsMagiquesOfferts = memoParIdentite((cat: Catalogue): ObjetMagiqueOffert[] => {
  const enVente = new Map(trappingsEnVente(cat).map((t) => [t.id, t]));
  const vues = new Set<string>();
  const offerts = new Map<string, ObjetMagiqueOffert>();
  const lire = (table: string): void => {
    if (vues.has(table)) return;
    vues.add(table);
    for (const o of (entreeDe('effectTables', table, cat)?.entries ?? []).flatMap(({ ops = [] }) => ops)) {
      if (o.op === 'rollTable' && 'table' in o && o.table) lire(o.table.id);
      const id = o.op === 'giveTrapping' ? idDObjet(o.objet?.id, cat) : undefined;
      const t = id && enVente.get(id);
      if (!id || !t || o.op !== 'giveTrapping') continue;
      const spec = o.objet?.spec;
      const genre = genreDArtefactDe(t, cat);
      const count = typeof o.count === 'number' ? { count: { fixed: o.count } } : {};
      if (t.artefact) offerts.set(`${id}:${spec ?? ''}`, { id, ...count, ...(spec ? { spec } : t.specsSource ? { choix: true } : {}) });
      else if (genre && capacitesMagiques(cat, genre.id).length) offerts.set(id, { id, ...count, qualityChoice: 'magique' });
    }
  };
  lire('artefacts-magiques');
  return [...offerts.values()];
});

/** L'objet `t` est-il une arme que son genre d'artefact couvre ? ADE II 21 l.27 */
const estArmeDArtefact = (t: TrappingData, cat: Catalogue): boolean =>
  (t.categorie === 'melee' || t.categorie === 'distance') && !!genreDArtefactDe(t, cat)?.categories?.includes(t.categorie);

/** Les objets que le joker magique `ref` offre : tous, ou les seules armes. LDB 08 l.2500 ; HEPG 26 l.17 */
export const objetsMagiquesChoisissables = (ref: JokerMagique, cat: Catalogue): ObjetMagiqueOffert[] =>
  objetsMagiquesOfferts(cat).filter((o) => ref.wildcard === 'objetMagique' || estArmeDArtefact(garanti(entreeDe('trappings', o.id, cat), o.id, 'objet magique offert'), cat));

/** Un objet possédé, lu à son id de catalogue et à ses qualités du moment. */
export type ObjetPossede = { readonly id: string; readonly qualities?: readonly { readonly id: string }[] | undefined };

export type BrancheDeDotation = Extract<TrappingRef, { pick: 1 }>['of'][number];
export type JokerDeDotation = Extract<TrappingRef, { wildcard: string }>;
export type JokerDArme = Extract<JokerDeDotation, { wildcard: 'arme' }>;
export type JokerMagique = Exclude<JokerDeDotation, JokerDArme>;

/** L'objet possédé `objet` répond-il au joker `ref` : une arme choisissable, du Groupe qu'il nomme, ou un objet, une arme, magique de
 *  naissance ou par ses qualités ? LDB 08 l.2500 ; HEPG 26 l.17 */
export function repondAuJoker(ref: JokerDeDotation, objet: ObjetPossede, cat: Catalogue): boolean {
  if (ref.wildcard === 'arme') return armesChoisissables(cat).some((a) => a.id === objet.id && (ref.groupe === undefined || a.groupe === ref.groupe.id));
  const t = entreeDe('trappings', objet.id, cat);
  return !!t && (!!t.artefact || [...t.qualities, ...objet.qualities ?? []].some((q) => estQualiteMagique(entreeDe('qualities', q.id, cat))))
    && (ref.wildcard === 'objetMagique' || estArmeDArtefact(t, cat));
}

export const estDotationDObjet = (ref: TrappingRef): ref is Extract<TrappingRef, { id: string; type?: never }> =>
  'id' in ref && !('type' in ref);
export const estDotationDArgent = (ref: TrappingRef | ObjetMagiqueOffert): ref is Somme => 'monnaie' in ref;
export const estMention = (ref: TrappingRef | ObjetMagiqueOffert): ref is DotationDeMention => 'nature' in ref;

/** Les mentions `xs` groupées par nature, dans l'ordre de `natureDeMentionSchema`, chaque groupe sous son libellé
 *  (« Personnes ») ; une nature sans mention n'a pas de groupe. */
export function mentionsParNature<M extends { nature: NatureDeMention }>(xs: readonly M[]): { nature: NatureDeMention; titre: string; mentions: M[] }[] {
  return natureDeMentionSchema.options.flatMap((nature) => {
    const mentions = xs.filter((m) => m.nature === nature);
    return mentions.length ? [{ nature, titre: libelleDeValeur(natureDeMentionSchema, nature), mentions }] : [];
  });
}

const idDObjetSchema = idDe('trapping');

export function idDObjet(v: string | undefined, cat: Catalogue): Id<'trapping'> | undefined {
  const lu = parserSousCatalogue(idDObjetSchema, v, cat);
  return lu.success ? lu.data : undefined;
}
