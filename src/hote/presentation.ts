/**
 * CE QUE MONTRE UN CHOIX IMPORTANT (MyEdO/game#6587) : l'entrée qu'il engage (un dieu, un Domaine de magie, une Entreprise, une espèce, une carrière, un signe astral), sa gravure, son écu,
 * ce qu'elle dit d'elle, ce qu'elle donne et ce qu'elle demande, et qui s'y tient. L'hôte la montre sur un écran à elle.
 */
import {
  collectionDuCatalogue, dessinDuProdige, dessinDuSortALaCouleur, effetDuProdige, entreeDe, GRAVURE_DE_L_ETUDE, formatMoney, formuleDeRevenus, fromBrass, presentationDeLEntree, presenteeDeLaRef, renvoyable, revenusDeLEntreprise,
  type Catalogue, type EntreePresentee, type EntreeDuDataset, type SortPresente, type Status,
} from '../noyau/index';
import type { SpellData } from '../data';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { IdDeCouche } from '../data/schemas/paysages';
import { t, type MsgKey } from '../i18n';
import { blasonDeLaFaction, entite, ligne, portraitDe, puce, type Bouton, type Element, type Entite, type Ligne, type Puce } from './elements';
import { fait, faitDit } from './faits';
import { apercuDuRenvoyable, faitsDuSort, faitsPortes } from './ficheDePnj';
import { idDansLaCarriere, idDeCreatureMontree, idNeDeLEspece } from './figurinesEnVue';

/** Une description en lignes, un paragraphe chacune (`texte/<k>`). */
export const paragraphes = (desc: string | null | undefined): Ligne[] => (desc ?? '').split('\n\n').filter(Boolean).map((x, i) => ligne(`texte/${i}`, x));

/** Combien de prodiges d'une sorte l'écran montre. */
const PRODIGES = 6;

/** Les sorts `sorts` à la couleur `couleur`, `PRODIGES` au plus : ceux qui se dessinent autrement d'abord, chacun son dessin et son aperçu, sous le titre `titre` qui les compte tous, puis combien il en reste. */
function prodiges(id: string, titre: MsgKey, sorts: readonly SpellData[], couleur: string | undefined, cat: Catalogue): Entite[] {
  if (!sorts.length) return [];
  const dessines = sorts.map((s) => ({ s, dessin: dessinDuSortALaCouleur(s, couleur) }));
  const neufs = dessines.filter((x, i) => dessines.findIndex((y) => y.dessin === x.dessin) === i);
  const montres = [...neufs, ...dessines.filter((x) => !neufs.includes(x))].slice(0, PRODIGES);
  const reste = sorts.length - montres.length;
  return [entite(`prodiges/${id}`, t(titre, { n: sorts.length }), [
    ...montres.map(({ s, dessin }): Puce => ({ ...puce(`sort/${s.id}`, s.label, null), dessin, apercu: apercuDuRenvoyable(renvoyable('spells', s.id, s.label, cat), cat) })),
    ...(reste > 0 ? [puce('reste', t('crea.choix.reste', { n: reste }), null)] : []),
  ])];
}
const sortsDe = (ids: readonly string[], cat: Catalogue): SpellData[] => ids.flatMap((id) => entreeDe('spells', id, cat) ?? []);

const duDieu = (g: EntreeDuDataset<'gods'>, cat: Catalogue): Element[] => [
  ...(g.titre ? [ligne('sous', g.titre)] : []),
  ...prodiges('blessings', 'crea.choix.gods.prodiges.blessings', sortsDe(g.blessings, cat), g.couleur, cat),
  ...prodiges('miracles', 'crea.choix.gods.prodiges.miracles', sortsDe(g.miracles, cat), g.couleur, cat),
  ...(g.commandements?.length ? [entite('interdits', t('crea.choix.gods.interdits'), g.commandements.map((c) => ligne(`interdit/${c.id}`, c.label)))] : []),
];

const duDomaine = (x: EntreeDuDataset<'domains'>, cat: Catalogue): Element[] => [
  ...(x.ventDeMagie ? [ligne('sous', t('crea.choix.domains.vent', { vent: x.ventDeMagie }))] : []),
  ...prodiges('sorts', 'crea.choix.domains.prodiges.sorts', collectionDuCatalogue('spells', cat).filter((s) => s.domain?.id === x.id), x.couleur, cat),
];

const revenu = ({ tier, standing }: Status): string => formuleDeRevenus(tier, standing);
function deLEntreprise(x: EntreeDuDataset<'lieuxServices'>, cat: Catalogue): Element[] {
  const [depart] = x.niveaux ?? [], revenus = revenusDeLEntreprise(x), cout = depart?.price.montant.brass;
  return [
    ligne('sous', t('crea.choix.lieuxServices.sous')),
    ...(typeof cout === 'number' ? [fait('fait/cout', faitDit('crea.choix.lieuxServices.cout', formatMoney(fromBrass(cout))))] : []),
    ...(revenus ? [fait('fait/depart', faitDit('crea.choix.lieuxServices.depart', revenu(revenus.depart))), fait('fait/sommet', faitDit('crea.choix.lieuxServices.sommet', revenu(revenus.sommet)))] : []),
    ...(depart?.apporte?.sources ? [entite('metiers', t('crea.choix.lieuxServices.metiers'), depart.apporte.sources.map((s) =>
      puce(`metier/${s.id}`, s.label, s.tests.flatMap(({ skill }) => (skill ? [refLabel('skills', skill, undefined, cat)] : [])).join(', '))))] : []),
  ];
}

/** L'achat `achat` de `categorie` à l'écran de ce qu'il engage : ce qu'il coûte, et le Talent ou la Compétence `don` qui y mène ; tel quel quand rien ne se présente. */
export function achatPresente(achat: Bouton, categorie: 'skills' | 'talents', ref: RefDesignee, cat: Catalogue): Bouton {
  const { presentee } = presenteeDeLaRef(categorie, ref, cat), vue = presentee && presentationDuChoix(presentee, cat);
  if (!vue) return achat;
  const don = entreeDe(categorie, ref.id, cat)!.label;
  return { ...achat, presentation: { ...vue, id: `${vue.id}/${ref.id}`, elements: [...vue.elements, ligne('don', don), ...(achat.detail ? [puce('fait/prix', don, achat.detail)] : [])] } };
}

/** Les valeurs d'un choix : celles qui ont leur écran, `engagees` (un dieu déjà prié, un Domaine déjà étudié) devant, les suivantes au rang de leur donnée, puis les autres dans leur ordre. */
export const enRang = <T extends { presentee?: EntreePresentee }>(options: readonly T[], cat: Catalogue, engagees: readonly EntreePresentee[] = []): T[] => {
  const rang = ({ presentee: p }: T) => (p && engagees.some((e) => e.collection === p.collection && e.id === p.id) ? -1 : p && presentationDeLEntree(p, cat)?.rang) ?? Infinity;
  return [...options].sort((a, b) => (rang(a) === rang(b) ? 0 : rang(a) - rang(b)));
};

/** Le ciel sous lequel se lève la constellation d'un signe astral. */
const CIEL_D_UN_SIGNE = 'signe-nuit';

/** Le ciel du signe astral `id`, ses étoiles devant la nuit ; la nuit seule quand sa donnée n'en dessine pas. */
export const cielDuSigne = (id: string, cat: Catalogue): IdDeCouche[] => [CIEL_D_UN_SIGNE, ...[presentationDeLEntree({ collection: 'stars', id }, cat)?.gravure ?? []].flat()];
/** Ce qui ouvre la description `textes` de la carrière `id` : la phrase en italique de son livre, ou le premier paragraphe d'une carrière maison. LDB 08 */
const accroche = (id: string, textes: readonly string[], cat: Catalogue): string | undefined =>
  textes.find((x) => /^\*[^*«]+\*$/.test(x))?.slice(1, -1) ?? (entreeDe('careers', id, cat)?.maison ? textes[0] : undefined);

/** L'écran de l'espèce, de la carrière ou du signe que dit la page `page` : sa gravure et son propos, ses faits et ses choses, et qui la porte, le personnage même dans cette carrière. */
export function presentationDeLaPage(entree: EntreePresentee, page: Entite, cat: Catalogue): Entite {
  const { collection, id } = entree, p = presentationDeLEntree(entree, cat)!;
  const figures = collection === 'careers' ? [idDansLaCarriere(id)] : p.carriere ? [idNeDeLEspece(id, p.carriere.id)] : (p.figures ?? []).map((f) => idDeCreatureMontree(f));
  // Une page se ferme sur sa description : rien que des lignes.
  const fin = page.elements.reduce((n, e, k) => (e.type === 'ligne' ? n : k + 1), 0);
  const textes = page.elements.slice(fin).map((e) => (e as Ligne).texte);
  return entite(`presentation/${collection}`, page.nom, [
    { type: 'paysage', id: 'gravure', paysage: collection === 'stars' ? cielDuSigne(id, cat) : [p.gravure] },
    ...(p.nomCourt ? [ligne('court', p.nomCourt)] : []),
    ligne('question', t(`crea.choix.${collection}.question`)), ligne('propos', (collection === 'careers' && accroche(id, textes, cat)) || p.propos), ligne('engager', t(`crea.choix.${collection}.engager`)),
    ...page.elements.slice(0, fin).filter((e) => e.type !== 'paysage'),
    ...figures.map((f): Element => ({ ...portraitDe(f), id: 'incarne' })),
  ]);
}

/** L'écran d'un sort ou d'une Prière à apprendre : son dessin devant la gravure d'où il vient, ses faits, ce qu'en dit son livre. */
export function presentationDuSort({ id, dessin, gravure, priere }: SortPresente, cat: Catalogue): Entite {
  const r = renvoyable('spells', id, refLabel('spells', { id }, undefined, cat), cat), apercu = apercuDuRenvoyable(r, cat), sorte = priere ? 'prieres' : 'sorts';
  return entite(`presentation/${sorte}`, r.libelle, [
    { type: 'paysage', id: 'gravure', paysage: [gravure] }, { type: 'icone', id: 'dessin', icone: dessin },
    ...(apercu?.nature ? [ligne('sous', apercu.nature)] : []),
    ligne('question', t(`crea.choix.${sorte}.question`)), ligne('engager', t(`crea.choix.${sorte}.engager`)),
    ...faitsDuSort(r.renvoi, cat).map((f, i) => fait(`fait/${i}`, f)), ...paragraphes(apercu?.texte),
  ]);
}

/** L'écran du petit prodige `p` à apprendre : son dessin devant la gravure de son Domaine, son prix, et ce qu'il fait. ADE3 79 l.13 */
export const presentationDuProdige = (p: EntreeDuDataset<'petitsProdiges'>, cat: Catalogue): Entite =>
  entite('presentation/prodiges', p.label, [
    { type: 'paysage', id: 'gravure', paysage: [entreeDe('domains', p.domain.id, cat)?.presentation?.gravure ?? GRAVURE_DE_L_ETUDE] }, { type: 'icone', id: 'dessin', icone: dessinDuProdige(p, cat) },
    ligne('question', t('crea.choix.prodiges.question')), ligne('engager', t('crea.choix.prodiges.engager')),
    ...faitsPortes(renvoyable('petitsProdiges', p.id, p.label, cat).renvoi, [], cat), ...paragraphes(effetDuProdige(p, cat)),
  ]);

/** L'écran de l'entrée `{ collection, id }` : rien quand sa donnée ne la présente pas. */
export function presentationDuChoix({ collection, id }: EntreePresentee, cat: Catalogue): Entite | undefined {
  const entree = entreeDe(collection, id, cat);
  const p = presentationDeLEntree({ collection, id }, cat);
  if (!entree || !p) return undefined;
  const nom = p.nom ?? entree.label;
  const servi = collection === 'gods' ? entreeDe('gods', id, cat) : undefined, de = servi?.aspectDe && entreeDe('gods', servi.aspectDe.id, cat)!;
  // Un aspect porte l'écu et les fidèles du dieu dont il est un visage.
  const dieu = servi && de ? { ...servi, titre: t('crea.choix.gods.aspect', { dieu: de.label }), couleur: de.couleur, embleme: de.embleme, serviteur: de.serviteur } : servi;
  const sorte = collection === 'lieuxServices' ? entreeDe('lieuxServices', id, cat) : undefined;
  const domaine = collection === 'domains' ? entreeDe('domains', id, cat) : undefined;
  const figures = p.figures ?? (dieu?.serviteur ? [dieu.serviteur.id] : []);
  return {
    ...entite(`presentation/${collection}`, nom, [
      { type: 'paysage', id: 'gravure', paysage: [p.gravure] },
      ...(p.nomCourt ? [ligne('court', p.nomCourt)] : []),
      ligne('question', t(`crea.choix.${collection}.question`)), ligne('propos', p.propos), ligne('engager', t(`crea.choix.${collection}.engager`, { nom })),
      ...(dieu ? duDieu(dieu, cat) : domaine ? duDomaine(domaine, cat) : sorte ? deLEntreprise(sorte, cat) : []),
      ...figures.map((f) => portraitDe(idDeCreatureMontree(f))),
    ]),
    blason: { ...blasonDeLaFaction(dieu ?? domaine ?? {}, cat), ...(sorte?.icon ? { icone: sorte.icon } : {}) },
  };
}
