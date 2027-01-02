/** Le contenu de l'encadré d'un PNJ et son export en texte, issus de la fiche du noyau. MyEdO/game#5236 */
import { t, type MsgKey } from '../i18n';
import {
  codexLookupById,
  faitsDeLancement,
  formatMoney,
  paDeLaFiche,
  weaponStatParts,
  type Catalogue,
  type CodexItem,
  type FicheDuPorteur,
  type ImperialDate,
  iconeDuRenvoi,
  renvoyable,
  type Renvoyable,
} from '../noyau';
import { documentsDe, entreeDe } from '../data/schemas/catalogue/catalogue';
import { avecSigne } from '../lib/avecSigne';
import { valeurOuTiret } from '../lib/valeurOuTiret';
import { fait, type Fait } from './faits';
import type { Apercu, Jeu as JeuDeLHote, Puce } from './elements';
import { tableDuLivre, type TableDuLivre } from './texteDuLivre';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le renvoi d'un terme de la fiche au catalogue : sa catégorie et son id. */
export interface Renvoi { categorie: string; id: string }
/** Ce que l'encadré lit du catalogue pour un terme : sa nature, ses faits (ses chiffres, ses Atouts et Défauts), son
 *  texte (Markdown), les valeurs que sa règle chiffre, sa source. */
export interface Terme { nature?: string; faits?: string; valeurs?: readonly { nom: string; valeur: string }[]; texte?: string; source?: string }

/** Le folio d'une source du Compendium, à la suite de son livre ; rien sous un livre sans folio. */
export const folioDe = ({ page }: { page?: number }): string => (page === undefined ? '' : ` p.${page}`);

/** Les chiffres de l'entrée `x`, hors ce que dit déjà son sous-titre. */
export const chiffresDe = ({ meta = [], sub }: Pick<CodexItem, 'meta' | 'sub'>) => { const dits = sub?.split(' · ') ?? []; return meta.filter((f) => !dits.includes(String(f.value))); };
/** Le dessin des qualités d'une arme ou d'une armure. */
const ICONE_DES_QUALITES = 'interface/etoile';
/** Les faits de l'entrée `x`, chacun son nom et sa valeur : ses chiffres, hors la liste de toutes ses Spécialisations, puis les qualités d'arme et d'armure qu'elle porte. */
const faitsNommes = (x: CodexItem): Fait[] => [
  ...chiffresDe(x).filter((f) => f.cle !== 'codex.fiche.specialisations').map(({ cle, label, value }): Fait => ({ cle, nom: label, valeur: value })),
  ...(x.sections ?? []).flatMap((s): Fait[] => (!s.inverse && s.rows.every((r) => r.t === 'ref' && r.category === 'qualities')
    ? [{ nom: s.title, valeur: s.rows.map((r) => (r.t === 'ref' ? r.show : '')).join(', '), icone: ICONE_DES_QUALITES }] : [])),
];
/** Les mêmes, en ligne. */
const faitsDe = (x: CodexItem): string => faitsNommes(x).map(({ nom, valeur }) => `${nom} : ${valeur}`).join(' · ');
/** Les faits de l'entrée que désigne `r` sous le catalogue `cat` ; rien sans entrée. */
export function faitsDuRenvoi(r: Renvoi | null, cat: Catalogue): Fait[] {
  const x = r ? codexLookupById(r.categorie, r.id, documentsDe(cat), cat) : undefined;
  return x ? faitsNommes(x) : [];
}

/** Les faits de l'entrée `r` pour qui la porte : les `siens` d'abord, puis ceux du livre (`faitsDuRenvoi`) qu'ils ne disent pas déjà, ni
 *  par leur nom, ni par la Caractéristique qu'ils chiffrent ; `fait/<k>`, au dessin qu'ils portent. */
export function faitsPortes(r: Renvoi | null, siens: readonly Fait[], cat: Catalogue): Puce[] {
  const duLivre = faitsDuRenvoi(r, cat).filter((f) => !siens.some(({ nom }) => nom === f.nom || nom === f.valeur));
  return [...siens, ...duLivre].map((f, k) => fait(`fait/${k}`, f));
}

/** Le terme du Compendium du catalogue `cat` que désigne le renvoi `r` : sa nature (son sous-titre), ses faits, son
 *  texte, sa source ; rien sans renvoi. MyEdO/game#5817 */
export function termeDuCodex(r: Renvoi | null, cat: Catalogue): Terme | undefined {
  const x = r ? codexLookupById(r.categorie, r.id, documentsDe(cat), cat) : undefined;
  const faits = x && faitsDe(x);
  const valeurs = r?.categorie === 'regles' ? (x?.sections ?? []).flatMap((s) => s.rows.flatMap((l) => (l.t === 'kv' ? [{ nom: l.k, valeur: l.v }] : []))) : [];
  return x && { ...(valeurs.length ? { valeurs } : {}), ...(x.sub ? { nature: x.sub } : {}), ...(faits ? { faits } : {}), ...(x.desc ? { texte: x.desc } : {}), ...(x.source ? { source: `${x.source.book}${folioDe(x.source)}` } : {}) };
}

/** Les faits de lancement (`faitsDeLancement`) du Sort que désigne `r` sous le catalogue `cat` : libellé, valeur ; rien d'une autre chose. MyEdO/game#7945 */
export function faitsDuSort(r: Renvoi | null, cat: Catalogue): Fait[] {
  const s = r?.categorie === 'spells' ? entreeDe('spells', r.id, cat) : undefined;
  return s ? Object.values(faitsDeLancement(s, cat)).flatMap((f): Fait[] => (f ? [{ cle: f.cle, nom: f.label, valeur: f.value }] : [])) : [];
}

/** Les cases d'une ligne de tableau Markdown. */
const casesDe = (l: string): string[] => l.split('|').slice(1, -1).map((c) => c.trim());

/** La rangée du paragraphe `md` qui dit `nom` : dans une liste, celle qui commence par lui, sans sa puce, ou `md` entier sans elle ; dans un
 *  tableau, celle qui le nomme, sa dernière case après les autres, ou rien. */
const rangeeDe = (md: string, nom: string): string => {
  if (enTableau(md)) {
    const cases = md.split('\n').map(casesDe).find((c) => c[c.length - 1].toLocaleLowerCase('fr').split(/[^\p{L}]+/u).includes(nom.toLocaleLowerCase('fr')));
    return cases ? [cases.slice(0, -1).filter(Boolean).join(' '), cases[cases.length - 1]].filter(Boolean).join(' : ') : '';
  }
  return md.split('\n').flatMap((l) => /^\s*[-*]\s+(.*)$/.exec(l)?.[1] ?? []).find((l) => l.startsWith(`${nom} `)) ?? md;
};
/** Le paragraphe `md` est-il un tableau ? */
const enTableau = (md: string): boolean => md.startsWith('|');

/** L'aperçu d'une chose nommée `nom` dont le catalogue lit le terme `lu` : son dessin `icone`, sa nature, ses `faits` puis le premier
 *  paragraphe de son texte (`rangeeDe`), ou, son tableau ne la nommant pas, ses valeurs ; sa source au pied ; rien quand le catalogue ne lit aucun terme. MyEdO/game#7066 */
function apercuDuTerme(nom: string, lu: Terme | undefined, faits: readonly Puce[], icone: string | undefined): Apercu | undefined {
  if (!lu) return undefined;
  const texte = lu.texte && rangeeDe(coupe(lu.texte, 'paragraphe'), nom);
  const lignes = [...faits.map((x) => ({ nom: x.libelle, valeur: x.valeur ?? '', icone: x.icone })), ...(texte ? [] : lu.valeurs ?? [])];
  return {
    nom, ...(icone ? { icone } : {}), ...(lu.nature ? { nature: lu.nature } : {}), ...(lignes.length ? { lignes } : {}),
    ...(texte ? { texte } : {}), ...(lu.source ? { pied: lu.source } : {}),
  };
}

/** L'aperçu de la chose `r` (`renvoyable`) sous le catalogue `cat` : celui du terme du Compendium qu'elle désigne
 *  (`termeDuCodex`), sous son libellé (`apercuDuTerme`), ses faits pour qui la porte (`siens`, `faitsPortes`), `tete` en tête de son texte (ce que l'écran en dit : un calcul,
 *  une cause, un prix) ; rien sans entrée. MyEdO/game#7066 */
export function apercuDuRenvoyable(r: Renvoyable, cat: Catalogue, tete: string | null = null, siens: readonly Fait[] = []): Apercu | undefined {
  const a = apercuDuTerme(r.libelle, termeDuCodex(r.renvoi, cat), faitsPortes(r.renvoi, siens, cat), iconeDuRenvoi(r.renvoi, cat));
  return a && tete ? { ...a, texte: a.texte ? `${tete}\n\n${a.texte}` : tete } : a;
}

/** Le geste qui ouvre le Compendium sur l'entrée que désigne le terme `r` de la fiche (`{ compendium }`, le renvoi
 *  suivi), `null` sans entrée au Codex. */
export const renvoiDe = (r: Renvoyable): JeuDeLHote | null => (r.renvoi ? { compendium: { geste: 'suivre', ...r.renvoi } } : null);

/** La puce `p` d'un terme `r` sous le catalogue `cat`, hors de la fiche : pressée, elle ouvre le Compendium sur
 *  l'entrée qu'il désigne (`renvoiDe`) ; survolée, elle en montre l'aperçu (`apercuDuTerme`) ; son icône, celle de l'entrée (`iconeDuRenvoi`). */
export const terme = (p: Puce, r: Renvoyable, cat: Catalogue): Puce =>
  ({ icone: iconeDuRenvoi(r.renvoi, cat), ...p, jeu: renvoiDe(r), apercu: apercuDuRenvoyable(r, cat, p.detail === r.libelle ? null : p.detail) });

/** Ce que veut dire un nom du calendrier, au survol. EDO 84 l.9-38 */
export const sensDuCalendrier = (categorie: 'calendarWeekdays' | 'calendarMonths' | 'calendarIntercalary', { id, nom }: { id: string; nom: string }, cat: Catalogue): { apercu: Apercu | undefined } =>
  ({ apercu: apercuDuRenvoyable(renvoyable(categorie, id, nom, cat), cat) });
/** Ce que veut dire la date `d` : son mois, ou son jour intercalaire ; `semaine` : la date nomme aussi son jour de la semaine. */
export const sensDeLaDate = (d: ImperialDate, cat: Catalogue, { semaine = false } = {}): { apercu: Apercu | undefined } => {
  if (d.intercalaire) return sensDuCalendrier('calendarIntercalary', d.intercalaire, cat);
  const jour = semaine ? sensDuCalendrier('calendarWeekdays', d.semaine, cat).apercu?.texte ?? null : null;
  return { apercu: apercuDuRenvoyable(renvoyable('calendarMonths', d.mois.id, d.mois.nom, cat), cat, jour) };
};

/** Les sortes de termes dont l'encadré peut imprimer la description, et leur titre. MyEdO/game#5817 */
export const SORTES_DE_DESCRIPTIONS = [['talents', 'Talents'], ['traits', 'Traits'], ['qualites', 'Qualités d’armes et d’armures'], ['sorts', 'Sorts'], ['mutations', 'Mutations'], ['possessions', 'Possessions']] as const;
export type SorteDeDescription = (typeof SORTES_DE_DESCRIPTIONS)[number][0];
/** Les longueurs d'une description, et leur titre. MyEdO/game#5817 */
export const LONGUEURS = [['phrase', 'Première phrase'], ['paragraphe', 'Premier paragraphe'], ['complet', 'Texte complet']] as const;
export type Longueur = (typeof LONGUEURS)[number][0];
/** Les descriptions que l'encadré imprime : de quelles sortes, à quelle longueur. */
export interface Descriptions { sortes: readonly SorteDeDescription[]; longueur: Longueur }
/** Les descriptions d'un PNJ neuf : Talents, Traits et Mutations, au premier paragraphe. */
export const DESCRIPTIONS_D_OFFICE: Descriptions = { sortes: ['talents', 'traits', 'mutations'], longueur: 'paragraphe' };

/** Une pièce d'armure portée : son nom et son renvoi, ses PA, son Emplacement, ses Atouts et défauts. */
export interface PieceDArmure { libelle: string; renvoi: Renvoi; pa: string; emplacement: string; qualites: { libelle: string; renvoi: Renvoi }[] }

/** Ce que l'encadré lit hors de la fiche du noyau : chaque terme au catalogue (`lire`), le Bonus d'Endurance, la valeur du
 *  PNJ, les pièces d'armure portées, les listes de sorts du PNJ et leurs sorts, les faits d'un Sort (`faitsDuSort`). */
export interface Complements {
  lire: (r: Renvoi) => Terme | undefined;
  faitsDuSort: (r: Renvoi) => Fait[];
  bonusDEndurance?: number;
  valeur?: number;
  armures: readonly PieceDArmure[];
  listesDeSorts: readonly { libelle: string; ids: readonly string[] }[];
}
/** Sans complément : aucun terme lu, aucune pièce, aucune liste. */
export const SANS_COMPLEMENT: Complements = { lire: () => undefined, faitsDuSort: () => [], armures: [], listesDeSorts: [] };

/** Une entrée d'une section de la fiche : son nom et son renvoi, sa valeur en chiffres, sa précision sous le nom, la sorte de sa description, le groupe qui la range, ses faits (libellé, valeur). */
export interface Entree {
  nom: string; renvoi?: Renvoi | null; valeur?: string | number; precision?: ReturnType<typeof precisionDe>;
  sorteDeDescription?: SorteDeDescription; groupe?: string; faits?: readonly Fait[];
}

/** Le nombre d'exemplaires, dit quand il y en a plusieurs. */
const fois = (n: number): string | undefined => (n > 1 ? t('ecran.fiche.nombre', { nombre: n }) : undefined);

/** `md` sans ses marques de gras et d'italique. */
export const nu = (md: string): string => md.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*\s][^*]*)\*/g, '$1');

/** Les blocs de la description `md` : chaque table du livre à part, le texte entre elles d'un seul tenant. */
const blocsDeLaDescription = (md: string): (string | TableDuLivre)[] => md.split(/\n{2,}/).reduce<(string | TableDuLivre)[]>((blocs, bloc) => {
  const lue = tableDuLivre(bloc) ?? nu(bloc);
  const dernier = blocs[blocs.length - 1];
  if (typeof lue === 'string' && typeof dernier === 'string') return [...blocs.slice(0, -1), `${dernier}\n\n${lue}`];
  return [...blocs, lue];
}, []);

/** La description `md` en texte sans marque, chaque rangée de ses tables dite par ses têtes. */
const enClair = (md: string): string => blocsDeLaDescription(md).map((b) => (typeof b === 'string' ? b
  : b.rows.map((r) => r.map((v, k) => `${b.headers[k]} ${v}`.trim()).filter(Boolean).join(', ')).join(' ; '))).join(' ');

/** Le texte `md` à la longueur `l` : sa première phrase (sa table, s'il s'ouvre par elle), son premier paragraphe, ou entier. */
export function coupe(md: string, l: Longueur): string {
  const texte = md.trim();
  if (l === 'complet') return texte;
  const paragraphe = texte.split(/\n\s*\n/)[0];
  if (l === 'paragraphe' || tableDuLivre(paragraphe)) return paragraphe;
  return /^[\s\S]*?[.!?…»](?=\s+[«(A-ZÀ-ÖØ-Þ]|\s*$)/.exec(paragraphe)?.[0] ?? paragraphe;
}

const precisionDe = (avant: readonly string[], q: readonly { libelle: string; renvoi: Renvoi | null }[] = [], sep = ', ') => ({
  termes: [...avant.map((libelle) => ({ libelle, renvoi: null })), ...q], sep,
});

/** Les sorts `liste` de la fiche rangés sous les listes de sorts du PNJ (`Complements.listesDeSorts`), les autres sans
 *  groupe. */
const rangesSousLeurListe = (liste: FicheDuPorteur['sorts'], c: Complements): Entree[] => liste.map((x) => ({
  nom: x.libelle, renvoi: x.renvoi, sorteDeDescription: 'sorts' as const,
  groupe: c.listesDeSorts.find((l) => x.renvoi && l.ids.includes(x.renvoi.id))?.libelle ?? '', faits: x.renvoi ? c.faitsDuSort(x.renvoi) : [],
})).sort((a, b) => c.listesDeSorts.findIndex((l) => l.libelle === a.groupe) - c.listesDeSorts.findIndex((l) => l.libelle === b.groupe));

/** Les Atouts et défauts des armes et des armures portées de `f`, chacun une fois, avec ce qui les porte. */
function atoutsEtDefauts(f: FicheDuPorteur, c: Complements): Entree[] {
  const vus = new Map<string, { renvoi: Renvoi | null; porteurs: Map<string, Renvoi | null> }>();
  for (const { libelle, renvoi, qualites } of [...f.armes, ...c.armures]) for (const q of qualites) {
    const vu = vus.get(q.libelle) ?? { renvoi: q.renvoi, porteurs: new Map() };
    vu.porteurs.set(libelle, renvoi);
    vus.set(q.libelle, vu);
  }
  return [...vus].map(([nom, { renvoi, porteurs }]) => ({
    nom, renvoi, sorteDeDescription: 'qualites', precision: precisionDe([], [...porteurs].map(([libelle, r]) => ({ libelle, renvoi: r }))),
  }));
}

/** Ce que la charge de `f` ôte à son profil, qui le compte déjà ; rien s'il n'est pas Surchargé. LDB 61 l.35-44 ; VDM 83 l.146 */
function surcharge(f: FicheDuPorteur): Entree[] {
  const agilite = f.caracteristiques.find((x) => x.cle === 'agilite');
  const ote = [[agilite?.libelle, f.chargeSurLAgilite], ['Mouvement', f.chargeSurLeMouvement]] as const;
  const malus = ote.flatMap(([libelle, n]) => (libelle && n ? [`${libelle} ${avecSigne(n)}`] : []));
  return malus.length ? [{ nom: 'Surchargé', precision: precisionDe([...malus, 'déjà comptés au profil']) }] : [];
}

/** L'ordre du statbloc imprimé, par le nom. */
const parNom = (a: Entree, b: Entree): number => a.nom.localeCompare(b.nom, 'fr');

/** Les sections de la fiche, dans l'ordre du statbloc, chacune sous le bandeau de sa clé du catalogue ou son titre, et
 *  ses entrées ; Atouts et défauts si l'auteur en veut les descriptions. */
const SECTIONS_DE_LA_FICHE: readonly (readonly [string, MsgKey | string, (f: FicheDuPorteur, c: Complements, d: Descriptions, cat: Catalogue) => Entree[]])[] = [
  ['charge', 'ecran.bien.encombrement', surcharge],
  ['attaques', 'ecran.statbloc.attaques', (f, _c, _d, cat) => f.armes.map((a) => ({ nom: a.libelle, renvoi: a.renvoi, precision: precisionDe([`${t('ecran.statbloc.test')} ${a.valeur}`, ...weaponStatParts(a.profil, cat)], a.qualites) }))],
  ['armure', 'ecran.statbloc.armure', (f, c) => [
    ...(c.bonusDEndurance === undefined ? [] : [{ nom: 'Bonus d’Endurance', valeur: c.bonusDEndurance }]),
    ...c.armures.map((a) => ({ nom: a.libelle, renvoi: a.renvoi, valeur: `+${a.pa}`, precision: precisionDe(a.emplacement ? [a.emplacement] : [], a.qualites, ' ; ') })),
    ...(f.armure.length ? [{ nom: 'Total', precision: precisionDe(f.armure.map((a) => `${a.localisation.nom} ${paDeLaFiche(a)}`)) }] : []),
  ]],
  ['traits', 'ecran.statbloc.traits', (f) => f.traits.map((x) => ({ nom: x.libelle, renvoi: x.renvoi, sorteDeDescription: 'traits' }))],
  ['mutations', 'ecran.statbloc.mutations', (f) => f.mutations.map((x) => ({ nom: x.libelle, renvoi: x.renvoi, sorteDeDescription: 'mutations' }))],
  ['competences', 'ecran.statbloc.competences', (f) => f.competences.map((x) => ({ nom: x.libelle, renvoi: x.renvoi, valeur: x.valeur })).sort(parNom)],
  ['talents', 'ecran.statbloc.talents', (f) => f.talents.map((x) => ({ nom: x.libelle, renvoi: x.renvoi, valeur: fois(x.fois), sorteDeDescription: 'talents' as const })).sort(parNom)],
  ['sorts', 'ecran.statbloc.sorts', (f, c) => rangesSousLeurListe(f.sorts, c)],
  ['prieres', 'ecran.statbloc.prieres', (f, c) => rangesSousLeurListe(f.prieres, c)],
  ['atouts', 'Atouts et défauts', (f, c, d) => (d.sortes.includes('qualites') ? atoutsEtDefauts(f, c) : [])],
  ['possessions', 'ecran.statbloc.possessions', (f) => [
    ...f.possessions.map((p) => ({ nom: p.libelle, renvoi: p.renvoi, valeur: fois(p.nombre), sorteDeDescription: 'possessions' as const })),
    ...f.mentions.map((m) => ({ nom: m.titre, precision: precisionDe(m.mentions.map((x) => (x.nombre > 1 ? t('ecran.fiche.possession', { libelle: x.libelle, nombre: x.nombre }) : x.libelle))) })),
  ]],
];

/** La description de l'entrée `e` que l'auteur veut, à sa longueur, `undefined` sinon. */
const descriptionDe = (e: Entree, c: Complements, d: Descriptions): string | undefined => {
  const texte = e.sorteDeDescription && d.sortes.includes(e.sorteDeDescription) && e.renvoi ? c.lire(e.renvoi)?.texte : undefined;
  return texte ? coupe(texte, d.longueur) : undefined;
};

/** Les colonnes du profil de `f` : le Mouvement, chaque Caractéristique par son abréviation, les Blessures à leur
 *  maximum. */
export const colonnes = (f: FicheDuPorteur): [string, string][] =>
  [[t('ecran.statbloc.m'), String(f.mouvement)], ...f.caracteristiques.map((c): [string, string] => [c.abrege, valeurOuTiret(c.valeur)]), [t('ecran.statbloc.b'), String(f.blessures[1])]];

/** Les sections non vides de `f`, avec leur bandeau et leurs entrées. */
export const sections = (f: FicheDuPorteur, c: Complements, d: Descriptions, cat: Catalogue = catalogueDuProcessus()) => SECTIONS_DE_LA_FICHE.flatMap(([cle, bandeau, entrees]) => {
  const liste = entrees(f, c, d, cat);
  return liste.length ? [{ cle, bandeau: bandeau.includes('.') ? t(bandeau as MsgKey) : bandeau, liste }] : [];
});

/** Les sortes de pièces d'une somme, chacune la clé de `Money` qu'elle compte. MyEdO/game#5816 */
export const SORTES_DE_PIECES = [['or', 'gold'], ['argent', 'silver'], ['cuivre', 'brass']] as const;
/** Ce que l'auteur imprime autour de la fiche du noyau : le sous-titre, l'apparence et la description d'accroche sous
 *  l'en-tête, les notes du MJ à la fin (MyEdO/game#5815) ; `bourse`, la bourse dans l'encadré (MyEdO/game#5816) ;
 *  les descriptions des termes (MyEdO/game#5817). */
export interface Habillage { sousTitre?: string; apparence?: string; description?: string; notes?: string; bourse?: true; descriptions?: Descriptions }

/** Une entrée de section en une ligne de texte, sa description après elle. */
const enLigne = (e: Entree, c: Complements, d: Descriptions): string => {
  const desc = descriptionDe(e, c, d);
  const precision = [...(e.precision?.termes.map((x) => x.libelle) ?? []), ...(e.faits ?? []).map(({ nom, valeur }) => `${nom} ${valeur}`)].join(e.precision?.sep ?? ', ');
  return [e.nom, e.valeur === undefined ? '' : ` ${e.valeur}`, precision ? ` (${precision})` : '', desc ? ` : ${enClair(desc)}` : ''].join('');
};
/** Les entrées `liste` d'une section en texte : chaque groupe « Groupe : a, b », les autres à la suite. */
function enTexte(liste: readonly Entree[], c: Complements, d: Descriptions): string {
  const groupes = [...new Set(liste.map((e) => e.groupe))];
  return groupes.map((g) => {
    const membres = liste.filter((e) => e.groupe === g).map((e) => enLigne(e, c, d)).join(', ');
    return g ? `${g} : ${membres}` : membres;
  }).join(' ; ');
}

/** La fiche `f` en texte brut, avec l'habillage `h` et les compléments `c`. */
export function ficheEnTexte(f: FicheDuPorteur, h: Habillage = {}, c: Complements = SANS_COMPLEMENT, cat: Catalogue = catalogueDuProcessus()): string {
  const d = h.descriptions ?? DESCRIPTIONS_D_OFFICE;
  return [
    f.nom.toUpperCase(),
    ...(h.sousTitre ? [h.sousTitre] : []),
    ...(h.apparence ? [h.apparence] : []),
    ...(h.description ? [h.description] : []),
    '',
    colonnes(f).map(([a, v]) => `${a} ${v}`).join('  '),
    '',
    ...(!h.bourse ? [] : [`${t('ecran.bourse')} : ${formatMoney(f.bourse)}`]),
    ...sections(f, c, d, cat).map(({ bandeau, liste }) => `${bandeau} : ${enTexte(liste, c, d)}`),
    ...(h.notes ? ['', `Notes : ${h.notes}`] : []),
    ...(f.source ? ['', t('ecran.statbloc.source', { source: f.source.libelle })] : []),
  ].join('\n');
}

/** Les sortes de choses que `f` a, et que le livre décrit. */
export const sortesDecrites = (f: FicheDuPorteur, c: Complements, cat: Catalogue = catalogueDuProcessus()): SorteDeDescription[] => SORTES_DE_DESCRIPTIONS.map(([k]) => k).filter((k) => {
  const avec = (sortes: SorteDeDescription[]) => ficheEnTexte(f, { descriptions: { sortes, longueur: 'phrase' } }, c, cat);
  return avec([k]) !== avec([]);
});

/** Une ligne d'une rubrique imprimée : son texte sous son libellé, en retrait, ou une table du livre. */
type LigneImprimee = { libelle?: string; texte: string; retrait?: boolean } | { table: TableDuLivre };
export interface EncadreImprime {
  nom: string;
  sousTitres: string[];
  accroche?: string;
  colonnes: [string, string | number][];
  rubriques: { titre: string; lignes: LigneImprimee[] }[];
  source?: string;
}

/** Les entrées de chaque groupe restent réunies à la position de la première. */
function blocsDe(liste: readonly Entree[]) {
  const blocs: (Entree | Entree[])[] = [];
  for (const e of liste) {
    const groupe = e.groupe === undefined ? undefined : blocs.find((b): b is Entree[] => Array.isArray(b) && b[0].groupe === e.groupe);
    if (groupe) groupe.push(e);
    else blocs.push(e.groupe === undefined ? e : [e]);
  }
  return blocs;
}

/** Le groupe `liste` d'une rubrique : ses entrées à la suite, ou, si elles portent des faits, une rangée de tableau chacune. */
function groupeImprime(liste: readonly Entree[]): LigneImprimee {
  const [{ groupe }] = liste;
  const colonnes = [...new Set(liste.flatMap((e) => (e.faits ?? []).map((f) => f.nom)))];
  if (!colonnes.length) return { libelle: groupe, texte: liste.map((e) => e.nom).join(', ') };
  return { table: { headers: [groupe || 'Nom', ...colonnes], rows: liste.map((e) => [e.nom, ...colonnes.map((k) => e.faits?.find((f) => f.nom === k)?.valeur ?? '–')]) } };
}

/** Les lignes imprimées de `nom` : ses `faits`, le texte de sa description à leur suite, ses tables à part. */
function lignesImprimees(nom: string, faits: readonly string[], desc = '', retrait = false): LigneImprimee[] {
  const [premier, ...suite] = desc ? blocsDeLaDescription(desc) : [];
  const enTete = typeof premier === 'string';
  const texte = [...faits, ...(enTete ? [premier] : [])].join(' · ');
  return [texte ? { libelle: nom, texte, retrait } : { texte: nom, retrait },
    ...(enTete || premier === undefined ? suite : [premier, ...suite]).map((b) => (typeof b === 'string' ? { texte: b, retrait } : { table: b }))];
}

/** Le document de l'impression et du presse-papiers, avec les mêmes choix de contenu que la fiche. */
export function contenuSurPapier(f: FicheDuPorteur, h: Habillage = {}, c: Complements = SANS_COMPLEMENT, cat: Catalogue = catalogueDuProcessus()): EncadreImprime {
  const d = h.descriptions ?? DESCRIPTIONS_D_OFFICE;
  const rubriques: EncadreImprime['rubriques'] = [];
  if (c.valeur !== undefined) rubriques.push({ titre: 'Force au combat', lignes: [{ texte: `${Math.round(c.valeur)} PX` }] });
  if (h.bourse) rubriques.push({ titre: t('ecran.bourse'), lignes: [{ texte: formatMoney(f.bourse) }] });
  for (const { cle, bandeau, liste } of sections(f, c, d, cat)) {
    const lignes: EncadreImprime['rubriques'][number]['lignes'] = [];
    if (cle === 'competences' || (cle === 'possessions' && liste.every((e) => !e.precision && !descriptionDe(e, c, d)))) {
      lignes.push({ texte: liste.map((e) => enLigne(e, c, d)).join(', ') });
      rubriques.push({ titre: bandeau, lignes });
      continue;
    }
    for (const b of blocsDe(liste)) {
      if (Array.isArray(b)) {
        lignes.push(groupeImprime(b));
        for (const e of b) {
          const desc = descriptionDe(e, c, d);
          if (desc) lignes.push(...lignesImprimees(e.nom, [], desc, true));
        }
      } else {
        const desc = descriptionDe(b, c, d);
        const precision = b.precision?.termes.map((x) => x.libelle).join(b.precision.sep);
        lignes.push(...lignesImprimees(b.nom, [b.valeur, precision].flatMap((x) => (x === undefined || x === '' ? [] : [String(x)])), desc));
      }
    }
    rubriques.push({ titre: bandeau, lignes });
  }
  if (h.notes) rubriques.push({ titre: 'Notes', lignes: [{ texte: h.notes }] });
  return {
    nom: f.nom, sousTitres: [h.sousTitre, h.apparence].filter((x): x is string => !!x), accroche: h.description,
    colonnes: colonnes(f), rubriques, source: f.source ? t('ecran.statbloc.source', { source: f.source.libelle }) : undefined,
  };
}
