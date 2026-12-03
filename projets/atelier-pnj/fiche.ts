/** La fiche d'un PNJ de l'atelier, rendue depuis celle du noyau (`FicheDuPorteur`) et jamais depuis le formulaire : en
 *  HTML du kit, en texte et en Markdown, section par section, et ses pièces colorées (#4217). MyEdO/game#5705 */
import { esc } from '../../hotes/kit/kit';
import { ligneDeListe, puce } from '../../hotes/kit/listes';
import { etiquette, nom, rubrique, sousTitre } from '../../hotes/kit/textes';
import { t, type MsgKey } from '../../src/i18n';
import { formatMoney, weaponStatParts, type FicheDuPorteur, type Money } from './atelier';

/** Une entrée d'une section de la fiche : son nom, sa valeur en chiffres, sa précision sous le nom. */
interface Entree { nom: string; valeur?: string | number; precision?: string }

/** Le nombre d'exemplaires, dit quand il y en a plusieurs. */
const fois = (n: number): string | undefined => (n > 1 ? t('ecran.fiche.nombre', { nombre: n }) : undefined);

/** Les sections de la fiche, dans l'ordre du statbloc, chacune sous le bandeau de sa clé du catalogue, et ses entrées. */
export const SECTIONS_DE_LA_FICHE: readonly (readonly [string, MsgKey, (f: FicheDuPorteur) => Entree[]])[] = [
  ['attaques', 'ecran.statbloc.attaques', (f) => f.armes.map((a) => ({ nom: a.libelle, valeur: a.valeur, precision: [...weaponStatParts(a.profil), ...a.qualites.map((q) => q.libelle)].join(', ') }))],
  ['armure', 'ecran.statbloc.armure', (f) => f.armure.map((a) => ({ nom: a.localisation.nom, valeur: a.pa }))],
  ['traits', 'ecran.statbloc.traits', (f) => f.traits.map((x) => ({ nom: x.libelle }))],
  ['mutations', 'ecran.statbloc.mutations', (f) => f.mutations.map((x) => ({ nom: x.libelle }))],
  ['competences', 'ecran.statbloc.competences', (f) => f.competences.map((c) => ({ nom: c.libelle, valeur: c.valeur }))],
  ['talents', 'ecran.statbloc.talents', (f) => f.talents.map((x) => ({ nom: x.libelle, valeur: fois(x.fois) }))],
  ['sorts', 'ecran.statbloc.sorts', (f) => f.sorts.map((x) => ({ nom: x.libelle }))],
  ['prieres', 'ecran.statbloc.prieres', (f) => f.prieres.map((x) => ({ nom: x.libelle }))],
  ['possessions', 'ecran.statbloc.possessions', (f) => [
    ...f.possessions.map((p) => ({ nom: p.libelle, valeur: fois(p.nombre) })),
    ...f.mentions.map((m) => ({ nom: m.titre, precision: m.mentions.map((x) => (x.nombre > 1 ? t('ecran.fiche.possession', { libelle: x.libelle, nombre: x.nombre }) : x.libelle)).join(', ') })),
  ]],
];

/** Les colonnes du profil de `f` : le Mouvement, chaque Caractéristique par son abréviation, les Blessures à leur
 *  maximum. */
const colonnes = (f: FicheDuPorteur): [string, number][] =>
  [[t('ecran.statbloc.m'), f.mouvement], ...f.caracteristiques.map((c): [string, number] => [c.abrege, c.valeur]), [t('ecran.statbloc.b'), f.blessures[1]]];

/** L'espèce et la carrière de `f`. */
const qui = (f: FicheDuPorteur): string => [f.espece?.libelle, f.carriere?.libelle].filter((x) => x).join(' · ');

/** Les sections non vides de `f`, avec leur bandeau et leurs entrées. */
const sections = (f: FicheDuPorteur) => SECTIONS_DE_LA_FICHE.flatMap(([cle, bandeau, entrees]) => {
  const liste = entrees(f);
  return liste.length ? [{ cle, bandeau: t(bandeau), liste }] : [];
});

/** Les pièces d'une somme `m` : or, argent, cuivre, chacune colorée, la nulle tue, tout à zéro au sou de cuivre. */
export function pieces(m: Partial<Money>): string {
  const sortes = [['or', m.gold ?? 0], ['argent', m.silver ?? 0], ['cuivre', m.brass ?? 0]] as const;
  const montrees = sortes.filter(([, n]) => n > 0);
  return `<span class="pieces">${(montrees.length ? montrees : [sortes[2]]).map(([sorte, n]) => `<span class="piece ${sorte}">${n}</span>`).join('')}</span>`;
}

/** La fiche `f` en HTML du kit : son nom, son espèce et sa carrière, son profil, sa bourse, chaque section non vide,
 *  la source de son profil. */
export function ficheEnHtml(f: FicheDuPorteur): string {
  const cols = colonnes(f);
  const profil = `<table class="profil"><tr>${cols.map(([a]) => `<th>${esc(a)}</th>`).join('')}</tr><tr>${cols.map(([, v]) => `<td>${v}</td>`).join('')}</tr></table>`;
  const corps = sections(f).map(({ cle, bandeau, liste }) => `<section data-section="${cle}">${rubrique({ texte: esc(bandeau) })}${liste.map((e) => ligneDeListe({
    marque: puce(), nom: esc(e.nom), precision: e.precision ? esc(e.precision) : '',
    fin: e.valeur === undefined ? '' : etiquette({ texte: esc(e.valeur), variante: 'compte' }),
  })).join('')}</section>`).join('');
  const bourse = `<div class="bourse" data-section="bourse">${rubrique({ texte: esc(t('ecran.bourse')), fin: pieces(f.bourse) })}</div>`;
  const source = f.source ? sousTitre({ texte: esc(t('ecran.statbloc.source', { source: f.source.libelle })) }) : '';
  return `${nom({ texte: esc(f.nom) })}${qui(f) ? sousTitre({ texte: esc(qui(f)) }) : ''}${profil}${bourse}${corps}${source}`;
}

/** Une entrée de section en une ligne de texte. */
const enLigne = (e: Entree): string => [e.nom, e.valeur === undefined ? '' : ` ${e.valeur}`, e.precision ? ` (${e.precision})` : ''].join('');

/** La fiche `f` en texte brut, ou en Markdown si `markdown`. */
export function ficheEnTexte(f: FicheDuPorteur, markdown = false): string {
  const cols = colonnes(f);
  const profil = markdown
    ? [`| ${cols.map(([a]) => a).join(' | ')} |`, `|${cols.map(() => ':-:').join('|')}|`, `| ${cols.map(([, v]) => v).join(' | ')} |`]
    : [cols.map(([a, v]) => `${a} ${v}`).join('  ')];
  return [
    markdown ? `## ${f.nom}` : f.nom.toUpperCase(),
    ...(qui(f) ? [markdown ? `*${qui(f)}*` : qui(f)] : []),
    '',
    ...profil,
    '',
    `${markdown ? '**' : ''}${t('ecran.bourse')}${markdown ? '**' : ''} : ${formatMoney(f.bourse)}`,
    ...sections(f).map(({ bandeau, liste }) => `${markdown ? `**${bandeau}**` : bandeau} : ${liste.map(enLigne).join(', ')}`),
    ...(f.source ? ['', t('ecran.statbloc.source', { source: f.source.libelle })] : []),
  ].join('\n');
}
