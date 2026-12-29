/** Les listes à choisir de l'Atelier des PNJ et leurs fiches : chaque liste en arbre de groupes (`Branche` du kit), tirée
 *  du Compendium par la façade, et la fiche de chacune de ses entrées rendue depuis le catalogue (faits, profil,
 *  Atouts et défauts, niveaux de carrière, texte, source), ou depuis l'aide de création qu'elle désigne. Aucun texte de
 *  livre ici : tout vient du catalogue. MyEdO/game#5814 */
import { t } from '../../src/i18n';
import {
  codexLookupById,
  entreeDe,
  entreesDeNiveau,
  estEquipee,
  levelsForCareer,
  parseRefKey,
  refKey,
  refLabelSousCatalogue,
  type PossessionDeLaFiche,
} from '../../src/noyau';
import { REFERENCE_DES_AIDES, type Aide, type CompetenceDAide } from './aides';
import {
  aidesDeCreation, carrieresOuvertes, catalogue, entreesDuCodex, especesDeCreation, especesDuProfil, libelleDe, niveauxDeLaCarriere, personnageDuProfil,
  prixDeLaPossession, profilsDuBestiaire, type CodexItem,
} from './atelier';
import type { ListeDAtelier as Branche, FicheDuCatalogue, FaitDuCatalogue, SectionsDuCatalogue } from '../../hotes/pions/pageDAtelier';
import { bibliothequeDeLHote } from '../../src/hote/catalogue';
import { folioDe, type PieceDArmure } from '../../src/hote/ficheDePnj';

/** Les catégories du Compendium dont une liste de la page montre les fiches. */
export type CleDuCodex = 'creatures' | 'careers' | 'especes' | 'skills' | 'talents' | 'traits' | 'mutations' | 'spells' | 'trappings' | 'qualities';

/** L'entrée `id` du Compendium de la catégorie `cle`. */
export const entreeDuCodex = (cle: string, id: string): CodexItem | undefined => codexLookupById(cle, id, bibliothequeDeLHote(), catalogue());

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

/** Les `profils` du bestiaire, chacun à sa clé `cle`, rangés par livre, puis par chapitre dans un livre qui en a plusieurs. */
function parLivre(profils: readonly CodexItem[], cle: (id: string) => string = (id) => id): Branche {
  const chapitres = new Map<string | undefined, Set<string | undefined>>();
  for (const { source, group } of profils) chapitres.set(source?.book, (chapitres.get(source?.book) ?? new Set()).add(group));
  const deCle = new Map(profils.map((p) => [cle(p.id), p]));
  return arbre(profils.map((p) => ({ id: cle(p.id), label: p.label })), (k) => {
    const { source, group } = deCle.get(k)!;
    return [source?.book && livre(source.book), chapitres.get(source?.book)!.size > 1 ? group : undefined];
  });
}

/** Les profils du bestiaire (`parLivre`), après « Aucun » (`AUCUN_PROFIL`). */
export const arbreDesProfils = (): Branche => {
  const branche = parLivre(entreesDuCodex('creatures'));
  return { ...branche, entrees: [{ cle: AUCUN_PROFIL, nom: 'Aucun (à partir de rien)' }, ...(branche.entrees ?? [])] };
};

/** La clé d'une aide de création dans son menu. */
export const cleDAide = (a: Aide): string => `${a.sorte}:${a.id}`;

/** Ce que dit d'une carrière d'un seul Domaine arcanique sa précision : qu'elle est d'un Sorcier, et ce Domaine. */
function domaineDeLaCarriere(id: string): string {
  const [arcanes] = levelsForCareer(id, catalogue()).flatMap((n) => n.talents)
    .flatMap((r) => ('spec' in r && r.spec && entreeDe('talents', r.id, catalogue())?.specsSource === 'arcaneDomains' ? [refLabelSousCatalogue('talents', r, undefined, catalogue())] : []));
  return arcanes ? ` · ${libelleDe('careers', 'sorcier')}, ${arcanes}` : '';
}

/** Les PNJ que « Quel PNJ ? » offre, par source : les profils du bestiaire (`parLivre`, clé `profil|<id>`), chaque
 *  Niveau, sous sa classe et sa carrière, des carrières qu'ouvre une espèce de création que désigne un profil du bestiaire (`<niveau>|<carrière>`), et
 *  les modèles de carrière (`cleDAide`) ; les deux premières clés de `refKey`. MyEdO/game#6554 */
export function arbreDesPnj(): Branche {
  const profils = profilsDuBestiaire();
  const auBestiaire = new Set(profils.flatMap((p) => especesDuProfil(personnageDuProfil(p.id)).map((s) => s.id)));
  const prenables = new Set(especesDeCreation().filter((s) => auBestiaire.has(s.id)).flatMap((s) => carrieresOuvertes(s.id, false).map((c) => c.id)));
  const niveaux = carrieresOuvertes(undefined, true).filter((c) => prenables.has(c.id)).flatMap((c) => {
    const domaine = domaineDeLaCarriere(c.id);
    return niveauxDeLaCarriere(c.id).map((n) => ({ id: refKey(String(n.niveau), c.id), label: n.label, precision: `${c.label}, Niveau ${n.niveau}${domaine}` }));
  });
  const modeles = aidesDeCreation().filter((a) => a.sorte === 'modele');
  return { groupes: [
    { nom: 'Bestiaire', ...parLivre(profils, (id) => refKey('profil', id)) },
    { nom: 'Carrières', ...arbre(niveaux, (cle) => { const c = entreeDuCodex('careers', parseRefKey(cle).spec!)!; return [c.group, c.label]; }) },
    { nom: 'Modèles', ...arbre(modeles.map((a) => ({ id: cleDAide(a), label: a.label }))) },
  ] };
}

/** Le livre d'abréviation `abr` se lit-il en français ? Celui qui n'est pas traduit ne donne pas son texte. */
const estTraduit = (abr: string | undefined): boolean => {
  const id = entreesDuCodex('books').find((b) => b.sub === abr)?.id;
  return id === undefined || entreeDe('books', id, catalogue())?.langue !== 'VO';
};

function ficheDe(x: CodexItem, faits: FaitDuCatalogue[], sections?: SectionsDuCatalogue): FicheDuCatalogue {
  return {
    titre: x.label, faits, sections, texte: estTraduit(x.source?.book) ? x.desc : undefined,
    profil: x.statblock?.profile.map((f) => [f.label, f.value]),
    traits: x.statblock?.traits.flatMap((r) => (r.t === 'ref' ? [r.show] : [])),
    source: x.source ? `${x.source.book}${folioDe(x.source)}` : undefined,
  };
}

/** Les rangées d'une section du Compendium, rangées sous leurs sous-titres : « Compétences : a, b ». */
function rangees(rows: NonNullable<CodexItem['sections']>[number]['rows']): [string, string][] {
  const parts: [string, string[]][] = [];
  for (const r of rows) {
    if (r.t === 'sub') parts.push([r.label, []]);
    else if (r.t === 'ref' || r.t === 'chip') (parts[parts.length - 1] ?? (parts[0] = ['', []]))[1].push(r.t === 'ref' ? r.show : r.label);
  }
  return parts.filter(([, l]) => l.length).map(([s, l]) => [s, l.join(', ')]);
}

/** La fiche de l'entrée `id` du Compendium de `cle` ; `niveaux` : d'une carrière, ces seuls Niveaux de sa ligne d'origine. */
export function ficheDuCodex(cle: CleDuCodex, id: string, niveaux?: readonly number[]): FicheDuCatalogue | undefined {
  const x = entreeDuCodex(cle, id);
  if (!x) return undefined;
  const prix = cle === 'trappings' ? prixDeLaPossession(id) : undefined;
  const faits: FaitDuCatalogue[] = [
    ...(cle === 'trappings' ? (x.sub?.split(' · ') ?? []).map((v, i): [string, string] => [i ? 'Groupe' : 'Catégorie', v]) : []),
    ...(x.meta ?? []).map((m): FaitDuCatalogue => [m.label, m.label === 'Prix' && prix ? prix : m.value]),
  ];
  if (cle === 'trappings') {
    const qualites = x.sections?.find((s) => s.title === 'Qualités')?.rows.flatMap((r) => (r.t === 'ref' ? [r] : [])) ?? [];
    if (qualites.length) faits.push(['Atouts et défauts', qualites.map((q) => q.show).join(', ')]);
    return ficheDe(x, faits, qualites.flatMap((q) => {
      const texte = entreeDuCodex('qualities', q.id)?.desc;
      return texte ? [{ titre: q.show, texte }] : [];
    }));
  }
  if (cle === 'careers') {
    const entrees = entreesDeNiveau(id, catalogue());
    const montres = (x.tabs?.[0]?.sections ?? []).filter((_, i) => niveaux === undefined || (niveaux.includes(entrees[i].niveau) && !entrees[i].alternatifA));
    return ficheDe(x, faits, montres.map((s) => ({ titre: s.title, lignes: rangees(s.rows) })));
  }
  return ficheDe(x, faits);
}

/** Le libellé d'une Compétence d'aide, sa spécialisation entre parenthèses. */
const competence = (c: CompetenceDAide): string => `${libelleDe('skills', c.id)}${c.spec ? ` (${c.spec})` : ''}`;
/** Le libellé de la Caractéristique `k`. */
const caracteristique = (k: string): string => entreeDuCodex('characteristics', k)?.label ?? k;

/** La fiche de l'aide de création `a` : ce qu'elle donne, et le passage du livre qui la donne. */
export function ficheDeLAide(a: Aide): FicheDuCatalogue {
  const liste = (cle: 'talents' | 'traits' | 'trappings', ids: readonly string[] = []) => ids.map((id) => libelleDe(cle, id)).join(', ');
  const faits: [string, string][] = a.sorte === 'modele'
    ? [['Caractéristiques', a.caracteristiques.map(caracteristique).join(', ')], ['Compétences', a.competences.map(competence).join(', ')], ['Talents', liste('talents', a.talents)],
      ['Traits facultatifs', liste('traits', a.traitsFacultatifs)], ['Possessions', [liste('trappings', a.possessions), ...a.horsCatalogue].filter(Boolean).join(', ')], ['Bourse', t(`money.${a.bourse.piece}`, { n: `${a.bourse.des}d10`, s: 's' })]]
    : a.sorte === 'renfort'
      ? [['Caractéristiques', Object.entries(a.profil).filter(([, n]) => n).map(([k, n]) => `${caracteristique(k)} +${n}`).join(', ')], ['Arme', a.arme ? `+${a.arme}` : ''], ['Armure', a.armure ? `+${a.armure}` : ''], ['Traits', liste('traits', a.traits)], ['Talents', liste('talents', a.talents)]]
      : [['Compétence', competence(a.competence)], ['Talent', libelleDe('talents', a.talent)]];
  const ref = REFERENCE_DES_AIDES;
  return {
    titre: a.label, faits: faits.filter(([, v]) => v), source: `${libelleDe('books', ref.book)} p.${ref.page}-${ref.pageFin}`,
  };
}

/** Les pièces d'armure parmi les possessions `possessions` équipées de la fiche : chacune ses PA, son Emplacement et ses
 *  Atouts et défauts, tels que le Compendium les imprime. MyEdO/game#5817 */
export function piecesDArmure(possessions: readonly Pick<PossessionDeLaFiche, 'libelle' | 'renvoi' | 'etat'>[]): PieceDArmure[] {
  return possessions.flatMap((p) => {
    const r = p.renvoi;
    if (!estEquipee(p) || r?.categorie !== 'trappings' || parSousTitre('trappings')(r.id)[0] !== 'Armures') return [];
    const faits = faitsDuCodex('trappings', r.id);
    const qualites = entreeDuCodex('trappings', r.id)?.sections?.find((s) => s.title === 'Qualités')?.rows.flatMap((q) => (q.t === 'ref' ? [{ libelle: q.show, renvoi: { categorie: 'qualities', id: q.id } }] : [])) ?? [];
    return [{ libelle: p.libelle, renvoi: r, pa: faits.PA ?? '0', emplacement: faits.Emplacement ?? '', qualites }];
  });
}
