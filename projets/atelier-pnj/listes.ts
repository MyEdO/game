/** Les listes à choisir de l'Atelier des PNJ et leurs fiches : chaque liste en arbre de groupes (`Branche` du kit), tirée
 *  du Compendium par la façade, et la fiche de chacune de ses entrées rendue depuis le catalogue (faits, profil,
 *  Atouts et défauts, niveaux de carrière, texte, source), ou depuis l'aide de création qu'elle désigne. Aucun texte de
 *  livre ici : tout vient du catalogue. MyEdO/game#5814 */
import { esc } from '../../hotes/kit/kit';
import type { Branche } from '../../hotes/kit/saisies';
import { ligne, nom, sousTitre } from '../../hotes/kit/textes';
import { t } from '../../src/i18n';
import { REFERENCE_DES_AIDES, type Aide, type CompetenceDAide } from './aides';
import { entreesDuCodex, libelleDe, prixDeLaPossession, type CodexItem } from './atelier';
import { pieces, prose, type PieceDArmure, type Terme } from './fiche';

/** Les catégories du Compendium dont une liste de la page montre les fiches. */
export type CleDuCodex = 'creatures' | 'careers' | 'especes' | 'skills' | 'talents' | 'traits' | 'mutations' | 'spells' | 'trappings' | 'qualities';

/** Les entrées du Compendium de chaque catégorie, par id, lues une fois. */
const INDEX = new Map<string, Map<string, CodexItem>>();
/** L'entrée `id` du Compendium de la catégorie `cle`. */
export function entreeDuCodex(cle: string, id: string): CodexItem | undefined {
  if (!INDEX.has(cle)) INDEX.set(cle, new Map(entreesDuCodex(cle).map((x) => [x.id, x])));
  return INDEX.get(cle)!.get(id);
}

/** L'arbre des entrées `items`, chacune rangée sous le chemin de groupes que `chemin` lui donne, dans l'ordre. */
export function arbre(items: readonly { id: string; label: string; precision?: string }[], chemin: (id: string) => readonly (string | undefined)[] = () => []): Branche {
  const racine: Branche = {};
  for (const { id, label, precision } of items) {
    let b = racine;
    for (const n of chemin(id)) {
      if (!n) continue;
      b.groupes ??= [];
      let g = b.groupes.find((x) => x.nom === n);
      if (!g) b.groupes.push((g = { nom: n }));
      b = g;
    }
    (b.entrees ??= []).push({ cle: id, nom: label, ...(precision ? { precision } : {}) });
  }
  return racine;
}

/** Les faits de l'entrée `id` du Compendium de `cle`, par libellé (« NI », « Portée », « Dégâts »…). MyEdO/game#5816 */
export const faitsDuCodex = (cle: CleDuCodex, id: string): Record<string, string> => Object.fromEntries((entreeDuCodex(cle, id)?.meta ?? []).map((m) => [m.label, m.value]));

/** Le chemin d'une entrée du Compendium de `cle` : les parts de son sous-titre (« Catégorie · Groupe »). */
export const parSousTitre = (cle: CleDuCodex) => (id: string): string[] => entreeDuCodex(cle, id)?.sub?.split(' · ') ?? [];
/** Le chemin d'une entrée du Compendium de `cle` : son groupe. */
export const parGroupe = (cle: CleDuCodex) => (id: string): (string | undefined)[] => [entreeDuCodex(cle, id)?.group];

/** Le nom du livre d'abréviation `abr`. */
const livre = (abr: string): string => entreesDuCodex('books').find((b) => b.sub === abr)?.label ?? abr;
/** La clé du profil « Aucun » : un statbloc à partir de rien, hors du bestiaire. MyEdO/game#5815 */
export const AUCUN_PROFIL = '(aucun)';

/** Les profils du bestiaire, par livre puis par chapitre, après « Aucun » (`AUCUN_PROFIL`). */
export const arbreDesProfils = (): Branche => {
  const profils = entreesDuCodex('creatures');
  const branche = arbre(profils, (id) => {
    const p = entreeDuCodex('creatures', id)!;
    return [p.source?.book && livre(p.source.book), p.group];
  });
  return { ...branche, entrees: [{ cle: AUCUN_PROFIL, nom: 'Aucun (à partir de rien)' }, ...(branche.entrees ?? [])] };
};

/** Le folio d'une source du Compendium, à la suite de son livre ; rien sous un livre sans folio. */
const folioDe = ({ page }: { page?: number }): string => (page === undefined ? '' : ` p.${page}`);

/** La fiche `x` du Compendium : son nom, ses faits (le prix d'une possession en pièces), son profil, puis `corps` et
 *  son texte, et sa source. */
function ficheDe(x: CodexItem, faits: [string, string][], corps = ''): string {
  const profil = x.statblock ? `<table class="profil"><tr>${x.statblock.profile.map((f) => `<th>${esc(f.label)}</th>`).join('')}</tr><tr>${x.statblock.profile.map((f) => `<td>${esc(f.value)}</td>`).join('')}</tr></table>` : '';
  const traits = x.statblock?.traits.flatMap((r) => (r.t === 'ref' ? [r.show] : [])) ?? [];
  return `<div class="fiche-du-codex">${nom({ texte: esc(x.label), taille: 'petit' })}${
    faits.map(([libelle, valeur]) => ligne({ libelle: esc(libelle), valeur })).join('')}${profil}${traits.length ? ligne({ libelle: 'Traits', valeur: esc(traits.join(', ')) }) : ''}${corps}${
    x.desc ? `<div class="texte">${prose(x.desc)}</div>` : ''}${x.source ? sousTitre({ texte: esc(`${x.source.book}${folioDe(x.source)}`) }) : ''}</div>`;
}

/** Les rangées d'une section du Compendium, rangées sous leurs sous-titres : « Compétences : a, b ». */
function rangees(rows: NonNullable<CodexItem['sections']>[number]['rows']): [string, string][] {
  const parts: [string, string[]][] = [];
  for (const r of rows) {
    if (r.t === 'sub') parts.push([r.label, []]);
    else if (r.t === 'ref' || r.t === 'chip') (parts[parts.length - 1] ?? (parts[0] = ['', []]))[1].push(r.t === 'ref' ? r.show : r.label);
  }
  return parts.filter(([, l]) => l.length).map(([s, l]) => [s, esc(l.join(', '))]);
}

/** La fiche de l'entrée `id` du Compendium de `cle` ; `niveaux` : d'une carrière, ces seuls Niveaux. */
export function ficheDuCodex(cle: CleDuCodex, id: string, niveaux?: readonly number[]): string {
  const x = entreeDuCodex(cle, id);
  if (!x) return '';
  const prix = cle === 'trappings' ? prixDeLaPossession(id) : undefined;
  const faits: [string, string][] = [
    ...(cle === 'trappings' ? (x.sub?.split(' · ') ?? []).map((v, i): [string, string] => [i ? 'Groupe' : 'Catégorie', esc(v)]) : []),
    ...(x.meta ?? []).map((m): [string, string] => [m.label, m.label === 'Prix' && prix ? pieces(prix) : esc(m.value)]),
  ];
  if (cle === 'trappings') {
    const qualites = x.sections?.find((s) => s.title === 'Qualités')?.rows.flatMap((r) => (r.t === 'ref' ? [r] : [])) ?? [];
    if (qualites.length) faits.push(['Atouts et défauts', esc(qualites.map((q) => q.show).join(', '))]);
    const textes = qualites.map((q) => {
      const desc = entreeDuCodex('qualities', q.id)?.desc;
      return desc ? `<div class="qualite"><b>${esc(q.show)}</b> ${prose(desc)}</div>` : '';
    }).join('');
    return ficheDe(x, faits, textes);
  }
  if (cle === 'careers') {
    const montres = (x.tabs?.[0]?.sections ?? []).filter((_, i) => niveaux === undefined || niveaux.includes(i + 1));
    return ficheDe(x, faits, montres.map((s) => `<div class="niveau"><div class="rub">${esc(s.title)}</div>${rangees(s.rows).map(([l, v]) => ligne({ libelle: esc(l), valeur: v, variante: 'empilee' })).join('')}</div>`).join(''));
  }
  return ficheDe(x, faits);
}

/** Le libellé d'une Compétence d'aide, sa spécialisation entre parenthèses. */
const competence = (c: CompetenceDAide): string => `${libelleDe('skills', c.id)}${c.spec ? ` (${c.spec})` : ''}`;
/** Le libellé de la Caractéristique `k`. */
const caracteristique = (k: string): string => entreeDuCodex('characteristics', k)?.label ?? k;

/** La fiche de l'aide de création `a` : ce qu'elle donne, et le passage du livre qui la donne. */
export function ficheDeLAide(a: Aide): string {
  const liste = (cle: 'talents' | 'traits' | 'trappings', ids: readonly string[] = []) => ids.map((id) => libelleDe(cle, id)).join(', ');
  const faits: [string, string][] = a.sorte === 'modele'
    ? [['Caractéristiques', a.caracteristiques.map(caracteristique).join(', ')], ['Compétences', a.competences.map(competence).join(', ')], ['Talents', liste('talents', a.talents)],
      ['Traits facultatifs', liste('traits', a.traitsFacultatifs)], ['Possessions', [liste('trappings', a.possessions), ...a.horsCatalogue].filter(Boolean).join(', ')], ['Bourse', t(`money.${a.bourse.piece}`, { n: `${a.bourse.des}d10`, s: 's' })]]
    : a.sorte === 'renfort'
      ? [['Caractéristiques', Object.entries(a.profil).filter(([, n]) => n).map(([k, n]) => `${caracteristique(k)} +${n}`).join(', ')], ['Arme', a.arme ? `+${a.arme}` : ''], ['Armure', a.armure ? `+${a.armure}` : ''], ['Traits', liste('traits', a.traits)], ['Talents', liste('talents', a.talents)]]
      : [['Compétence', competence(a.competence)], ['Talent', libelleDe('talents', a.talent)]];
  const ref = REFERENCE_DES_AIDES;
  return `<div class="fiche-du-codex">${nom({ texte: esc(a.label), taille: 'petit' })}${faits.filter(([, v]) => v).map(([l, v]) => ligne({ libelle: esc(l), valeur: esc(v) })).join('')}${sousTitre({ texte: esc(`${libelleDe('books', ref.book)} p.${ref.page}-${ref.pageFin}`) })}</div>`;
}

/** Le terme du Compendium que désigne le renvoi `r` : sa nature (son sous-titre), son texte, sa source. MyEdO/game#5817 */
export function termeDuCodex(r: { categorie: string; id: string }): Terme | undefined {
  const x = entreeDuCodex(r.categorie, r.id);
  return x && { ...(x.sub ? { nature: x.sub } : {}), ...(x.desc ? { texte: x.desc } : {}), ...(x.source ? { source: `${livre(x.source.book)}${folioDe(x.source)}` } : {}) };
}

/** Les pièces d'armure parmi les possessions `possessions` équipées de la fiche : chacune ses PA, son Emplacement et ses
 *  Atouts et défauts, tels que le Compendium les imprime. MyEdO/game#5817 */
export function piecesDArmure(possessions: readonly { libelle: string; renvoi: { categorie: string; id: string } | null; equipee: boolean }[]): PieceDArmure[] {
  return possessions.flatMap((p) => {
    const r = p.renvoi;
    if (!p.equipee || r?.categorie !== 'trappings' || parSousTitre('trappings')(r.id)[0] !== 'Armures') return [];
    const faits = faitsDuCodex('trappings', r.id);
    const qualites = entreeDuCodex('trappings', r.id)?.sections?.find((s) => s.title === 'Qualités')?.rows.flatMap((q) => (q.t === 'ref' ? [{ libelle: q.show, renvoi: { categorie: 'qualities', id: q.id } }] : [])) ?? [];
    return [{ libelle: p.libelle, renvoi: r, pa: faits.PA ?? '0', emplacement: faits.Emplacement ?? '', qualites }];
  });
}
