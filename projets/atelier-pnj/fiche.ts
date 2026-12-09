/** La fiche d'un PNJ de l'atelier, rendue depuis celle du noyau (`FicheDuPorteur`) et jamais depuis le formulaire : en
 *  HTML du kit, en texte et en Markdown, section par section, et ses pièces colorées (#4217). Chaque terme qui renvoie
 *  au catalogue porte son aperçu au survol (`apercuDe`) et s'ouvre en fiche au clic ; les descriptions que l'auteur
 *  choisit le suivent, à la longueur qu'il choisit ; l'armure pièce par pièce, les sorts rangés sous leur liste, les
 *  Atouts et défauts. MyEdO/game#5705, MyEdO/game#5817 */
import { apercuDe, esc } from '../../hotes/kit/kit';
import { ligneDeListe, puce } from '../../hotes/kit/listes';
import { etiquette, ligne, nom, rubrique, sousTitre } from '../../hotes/kit/textes';
import { t, type MsgKey } from '../../src/i18n';
import { formatMoney, weaponStatParts, type FicheDuPorteur, type Money } from './atelier';

/** Le renvoi d'un terme de la fiche au catalogue : sa catégorie et son id. */
interface Renvoi { categorie: string; id: string }
/** Ce que l'encadré lit du catalogue pour un terme : sa nature, son texte (Markdown), sa source. */
export interface Terme { nature?: string; texte?: string; source?: string }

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
 *  PNJ, les pièces d'armure portées, les listes de sorts du PNJ et leurs sorts. */
export interface Complements {
  lire: (r: Renvoi) => Terme | undefined;
  bonusDEndurance?: number;
  valeur?: number;
  armures: readonly PieceDArmure[];
  listesDeSorts: readonly { libelle: string; ids: readonly string[] }[];
}
/** Sans complément : aucun terme lu, aucune pièce, aucune liste. */
const SANS_COMPLEMENT: Complements = { lire: () => undefined, armures: [], listesDeSorts: [] };

/** Une entrée d'une section de la fiche : son nom et son renvoi, sa valeur en chiffres, sa précision sous le nom (HTML
 *  et texte), la sorte de sa description, le groupe qui la range. */
interface Entree {
  nom: string; renvoi?: Renvoi | null; valeur?: string | number; precision?: { html: string; texte: string };
  description?: SorteDeDescription; groupe?: string;
}

/** Le nombre d'exemplaires, dit quand il y en a plusieurs. */
const fois = (n: number): string | undefined => (n > 1 ? t('ecran.fiche.nombre', { nombre: n }) : undefined);

/** Le texte Markdown `md` du catalogue en paragraphes, son gras et son italique rendus, échappé. */
export const prose = (md: string): string => md.split(/\n{2,}/).map((p) => `<p>${esc(p.trim())
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*)\*/g, '<i>$1</i>').replace(/\n/g, '<br>')}</p>`).join('');
/** `md` sans ses marques de gras et d'italique. */
const nu = (md: string): string => md.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*\s][^*]*)\*/g, '$1');

/** Le texte `md` à la longueur `l` : sa première phrase, son premier paragraphe, ou entier. */
export function coupe(md: string, l: Longueur): string {
  const texte = md.trim();
  if (l === 'complet') return texte;
  const paragraphe = texte.split(/\n\s*\n/)[0];
  if (l === 'paragraphe') return paragraphe;
  return /^[\s\S]*?[.!?…»](?=\s+[«(A-ZÀ-ÖØ-Þ]|\s*$)/.exec(paragraphe)?.[0] ?? paragraphe;
}

/** Le terme `libelle` en HTML : s'il renvoie au catalogue, son aperçu au survol, sa fiche au clic (`data-renvoi`). */
function terme(libelle: string, r: Renvoi | null | undefined, c: Complements): string {
  if (!r) return esc(libelle);
  const lu = c.lire(r);
  const apercu = apercuDe({ nom: libelle, ...(lu?.nature ? { nature: lu.nature } : {}), ...(lu?.texte ? { texte: nu(coupe(lu.texte, 'paragraphe')) } : {}), ...(lu?.source ? { pied: lu.source } : {}) });
  return `<span class="terme" tabindex="0" role="button" data-renvoi="${esc(`${r.categorie}:${r.id}`)}"${apercu}>${esc(libelle)}</span>`;
}

/** Les qualités `q` en précision : leurs termes, ou leurs noms. */
const precisionDe = (avant: readonly string[], q: readonly { libelle: string; renvoi: Renvoi | null }[], c: Complements, sep = ', ') => ({
  html: [...avant.map(esc), ...q.map((x) => terme(x.libelle, x.renvoi, c))].join(sep),
  texte: [...avant, ...q.map((x) => x.libelle)].join(sep),
});

/** Les sorts `liste` de la fiche rangés sous les listes de sorts du PNJ (`Complements.listesDeSorts`), les autres sans
 *  groupe. */
const rangesSousLeurListe = (liste: FicheDuPorteur['sorts'], c: Complements): Entree[] => liste.map((x) => ({
  nom: x.libelle, renvoi: x.renvoi, description: 'sorts' as const,
  groupe: c.listesDeSorts.find((l) => x.renvoi && l.ids.includes(x.renvoi.id))?.libelle ?? '',
})).sort((a, b) => c.listesDeSorts.findIndex((l) => l.libelle === a.groupe) - c.listesDeSorts.findIndex((l) => l.libelle === b.groupe));

/** Les Atouts et défauts des armes et des armures portées de `f`, chacun une fois. */
function atoutsEtDefauts(f: FicheDuPorteur, c: Complements): Entree[] {
  const vus = new Map<string, Entree>();
  for (const q of [...f.armes.flatMap((a) => a.qualites), ...c.armures.flatMap((a) => a.qualites)]) {
    const cle = q.renvoi ? `${q.renvoi.categorie}:${q.renvoi.id}` : q.libelle;
    if (!vus.has(cle)) vus.set(cle, { nom: q.libelle, renvoi: q.renvoi, description: 'qualites' });
  }
  return [...vus.values()];
}

/** Les sections de la fiche, dans l'ordre du statbloc, chacune sous le bandeau de sa clé du catalogue ou son titre, et
 *  ses entrées ; Atouts et défauts si l'auteur en veut les descriptions. */
const SECTIONS_DE_LA_FICHE: readonly (readonly [string, MsgKey | string, (f: FicheDuPorteur, c: Complements, d: Descriptions) => Entree[]])[] = [
  ['attaques', 'ecran.statbloc.attaques', (f, c) => f.armes.map((a) => ({ nom: a.libelle, renvoi: a.renvoi, valeur: a.valeur, precision: precisionDe(weaponStatParts(a.profil), a.qualites, c) }))],
  ['armure', 'ecran.statbloc.armure', (f, c) => [
    ...(c.bonusDEndurance === undefined ? [] : [{ nom: 'Bonus d’Endurance', valeur: c.bonusDEndurance }]),
    ...c.armures.map((a) => ({ nom: a.libelle, renvoi: a.renvoi, valeur: `+${a.pa}`, precision: precisionDe(a.emplacement ? [a.emplacement] : [], a.qualites, c, ' ; ') })),
    ...(f.armure.length ? [{ nom: 'Total', precision: { html: esc(f.armure.map((a) => `${a.localisation.nom} ${a.pa}`).join(', ')), texte: f.armure.map((a) => `${a.localisation.nom} ${a.pa}`).join(', ') } }] : []),
  ]],
  ['traits', 'ecran.statbloc.traits', (f) => f.traits.map((x) => ({ nom: x.libelle, renvoi: x.renvoi, description: 'traits' }))],
  ['mutations', 'ecran.statbloc.mutations', (f) => f.mutations.map((x) => ({ nom: x.libelle, renvoi: x.renvoi, description: 'mutations' }))],
  ['competences', 'ecran.statbloc.competences', (f) => f.competences.map((x) => ({ nom: x.libelle, renvoi: x.renvoi, valeur: x.valeur }))],
  ['talents', 'ecran.statbloc.talents', (f) => f.talents.map((x) => ({ nom: x.libelle, renvoi: x.renvoi, valeur: fois(x.fois), description: 'talents' }))],
  ['sorts', 'ecran.statbloc.sorts', (f, c) => rangesSousLeurListe(f.sorts, c)],
  ['prieres', 'ecran.statbloc.prieres', (f, c) => rangesSousLeurListe(f.prieres, c)],
  ['atouts', 'Atouts et défauts', (f, c, d) => (d.sortes.includes('qualites') ? atoutsEtDefauts(f, c) : [])],
  ['possessions', 'ecran.statbloc.possessions', (f) => [
    ...f.possessions.map((p) => ({ nom: p.libelle, renvoi: p.renvoi, valeur: fois(p.nombre), description: 'possessions' as const })),
    ...f.mentions.map((m) => ({ nom: m.titre, precision: { html: esc(m.mentions.map((x) => (x.nombre > 1 ? t('ecran.fiche.possession', { libelle: x.libelle, nombre: x.nombre }) : x.libelle)).join(', ')), texte: m.mentions.map((x) => (x.nombre > 1 ? t('ecran.fiche.possession', { libelle: x.libelle, nombre: x.nombre }) : x.libelle)).join(', ') } })),
  ]],
];

/** La description de l'entrée `e` que l'auteur veut, à sa longueur, `undefined` sinon. */
const descriptionDe = (e: Entree, c: Complements, d: Descriptions): string | undefined => {
  const texte = e.description && d.sortes.includes(e.description) && e.renvoi ? c.lire(e.renvoi)?.texte : undefined;
  return texte ? coupe(texte, d.longueur) : undefined;
};

/** Les colonnes du profil de `f` : le Mouvement, chaque Caractéristique par son abréviation, les Blessures à leur
 *  maximum. */
const colonnes = (f: FicheDuPorteur): [string, number][] =>
  [[t('ecran.statbloc.m'), f.mouvement], ...f.caracteristiques.map((c): [string, number] => [c.abrege, c.valeur]), [t('ecran.statbloc.b'), f.blessures[1]]];

/** Les sections non vides de `f`, avec leur bandeau et leurs entrées. */
const sections = (f: FicheDuPorteur, c: Complements, d: Descriptions) => SECTIONS_DE_LA_FICHE.flatMap(([cle, bandeau, entrees]) => {
  const liste = entrees(f, c, d);
  return liste.length ? [{ cle, bandeau: bandeau.includes('.') ? t(bandeau as MsgKey) : bandeau, liste }] : [];
});

/** Les sortes de pièces d'une somme, chacune la clé de `Money` qu'elle compte. MyEdO/game#5816 */
export const SORTES_DE_PIECES = [['or', 'gold'], ['argent', 'silver'], ['cuivre', 'brass']] as const;
/** Une pièce colorée de la sorte `sorte`, qui porte `texte`. MyEdO/game#5816 */
export const piece = (sorte: (typeof SORTES_DE_PIECES)[number][0], texte: string | number): string => `<span class="piece ${sorte}">${texte}</span>`;

/** Les pièces d'une somme `m` : or, argent, cuivre, chacune colorée, la nulle tue, tout à zéro au sou de cuivre. */
export function pieces(m: Partial<Money>): string {
  const sortes = SORTES_DE_PIECES.map(([sorte, cle]) => [sorte, m[cle] ?? 0] as const);
  const montrees = sortes.filter(([, n]) => n > 0);
  return `<span class="pieces">${(montrees.length ? montrees : [sortes[2]]).map(([sorte, n]) => piece(sorte, n)).join('')}</span>`;
}

/** Ce que l'auteur imprime autour de la fiche du noyau : le sous-titre, l'apparence et la description d'accroche sous
 *  l'en-tête, les notes du MJ à la fin (MyEdO/game#5815) ; `bourse`, la bourse dans l'encadré (MyEdO/game#5816) ;
 *  les descriptions des termes (MyEdO/game#5817). */
export interface Habillage { sousTitre?: string; apparence?: string; description?: string; notes?: string; bourse?: true; descriptions?: Descriptions }

/** Les lignes HTML des entrées `liste` d'une section : chaque groupe en une ligne de ses termes, puis leurs descriptions ;
 *  chaque autre entrée en une ligne de liste, sa description sous elle. */
function lignesDe(liste: readonly Entree[], c: Complements, d: Descriptions): string {
  const blocs: (Entree | Entree[])[] = [];
  for (const e of liste) {
    const groupe = e.groupe === undefined ? undefined : blocs.find((b): b is Entree[] => Array.isArray(b) && b[0].groupe === e.groupe);
    if (groupe) groupe.push(e);
    else blocs.push(e.groupe === undefined ? e : [e]);
  }
  return blocs.map((b) => {
    if (!Array.isArray(b)) {
      const desc = descriptionDe(b, c, d);
      const precision = [b.precision?.html, desc ? `<span class="description">${esc(nu(desc))}</span>` : ''].filter(Boolean).join('<br>');
      return ligneDeListe({ marque: puce(), nom: terme(b.nom, b.renvoi, c), precision, fin: b.valeur === undefined ? '' : etiquette({ texte: esc(b.valeur), variante: 'compte' }) });
    }
    const descriptions = b.flatMap((e) => { const desc = descriptionDe(e, c, d); return desc ? [`<p class="description"><b>${esc(e.nom)} :</b> ${esc(nu(desc))}</p>`] : []; });
    return `<div class="groupe-de-termes">${b[0].groupe ? `<b>${esc(b[0].groupe)} :</b> ` : ''}${b.map((e) => terme(e.nom, e.renvoi, c)).join(', ')}${descriptions.join('')}</div>`;
  }).join('');
}

/** La fiche `f` en HTML du kit : son nom, le sous-titre, l'apparence et la description de l'habillage `h`,
 *  son profil, sa bourse si `h.bourse`, chaque section non vide, ses notes, la source de son profil ; `c` : ce qu'elle
 *  lit hors de la fiche du noyau. */
export function ficheEnHtml(f: FicheDuPorteur, h: Habillage = {}, c: Complements = SANS_COMPLEMENT): string {
  const d = h.descriptions ?? DESCRIPTIONS_D_OFFICE;
  const cols = colonnes(f);
  const profil = `<table class="profil"><tr>${cols.map(([a]) => `<th>${esc(a)}</th>`).join('')}</tr><tr>${cols.map(([, v]) => `<td>${v}</td>`).join('')}</tr></table>`;
  const corps = sections(f, c, d).map(({ cle, bandeau, liste }) => `<section data-section="${cle}">${rubrique({ texte: esc(bandeau) })}${lignesDe(liste, c, d)}</section>`).join('');
  const bourse = !h.bourse ? '' : `<div class="bourse" data-section="bourse">${rubrique({ texte: esc(t('ecran.bourse')), fin: pieces(f.bourse) })}</div>`;
  const source = f.source ? sousTitre({ texte: esc(t('ecran.statbloc.source', { source: f.source.libelle })) }) : '';
  const tete = `${h.apparence ? `<p class="apparence" data-section="apparence">${esc(h.apparence)}</p>` : ''}${h.description ? `<p class="description" data-section="description"><i>${esc(h.description)}</i></p>` : ''}`;
  const notes = h.notes ? `<div class="notes" data-section="notes">${rubrique({ texte: 'Notes' })}<p>${esc(h.notes)}</p></div>` : '';
  const valeur = c.valeur === undefined ? '' : `<div data-section="valeur">${ligne({ libelle: 'Valeur', valeur: String(Math.round(c.valeur)), format: 'nombre' })}</div>`;
  return `${nom({ texte: esc(f.nom) })}${h.sousTitre ? sousTitre({ texte: esc(h.sousTitre) }) : ''}${tete}${profil}${valeur}${bourse}${corps}${notes}${source}`;
}

/** Une entrée de section en une ligne de texte, sa description après elle. */
const enLigne = (e: Entree, c: Complements, d: Descriptions): string => {
  const desc = descriptionDe(e, c, d);
  return [e.nom, e.valeur === undefined ? '' : ` ${e.valeur}`, e.precision?.texte ? ` (${e.precision.texte})` : '', desc ? ` : ${nu(desc)}` : ''].join('');
};
/** Les entrées `liste` d'une section en texte : chaque groupe « Groupe : a, b », les autres à la suite. */
function enTexte(liste: readonly Entree[], c: Complements, d: Descriptions): string {
  const groupes = [...new Set(liste.map((e) => e.groupe))];
  return groupes.map((g) => {
    const membres = liste.filter((e) => e.groupe === g).map((e) => enLigne(e, c, d)).join(', ');
    return g ? `${g} : ${membres}` : membres;
  }).join(' ; ');
}

/** La fiche `f` en texte brut, ou en Markdown si `markdown`, avec l'habillage `h` et les compléments `c`. */
export function ficheEnTexte(f: FicheDuPorteur, markdown = false, h: Habillage = {}, c: Complements = SANS_COMPLEMENT): string {
  const d = h.descriptions ?? DESCRIPTIONS_D_OFFICE;
  const cols = colonnes(f);
  const profil = markdown
    ? [`| ${cols.map(([a]) => a).join(' | ')} |`, `|${cols.map(() => ':-:').join('|')}|`, `| ${cols.map(([, v]) => v).join(' | ')} |`]
    : [cols.map(([a, v]) => `${a} ${v}`).join('  ')];
  return [
    markdown ? `## ${f.nom}` : f.nom.toUpperCase(),
    ...(h.sousTitre ? [markdown ? `*${h.sousTitre}*` : h.sousTitre] : []),
    ...(h.apparence ? [h.apparence] : []),
    ...(h.description ? [markdown ? `*${h.description}*` : h.description] : []),
    '',
    ...profil,
    '',
    ...(!h.bourse ? [] : [`${markdown ? '**' : ''}${t('ecran.bourse')}${markdown ? '**' : ''} : ${formatMoney(f.bourse)}`]),
    ...sections(f, c, d).map(({ bandeau, liste }) => `${markdown ? `**${bandeau}**` : bandeau} : ${enTexte(liste, c, d)}`),
    ...(h.notes ? ['', `${markdown ? '**Notes**' : 'Notes'} : ${h.notes}`] : []),
    ...(f.source ? ['', t('ecran.statbloc.source', { source: f.source.libelle })] : []),
  ].join('\n');
}
