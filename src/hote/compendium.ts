/**
 * LE COMPENDIUM À L'ÉCRAN D'UN HÔTE (#4020) : les zones `compendium.*` de la session du Compendium
 * (`SessionDuCompendium`, `src/noyau/codex/session.ts`) : son historique, ses familles et ses catégories comptées, sa
 * recherche dans tout le Compendium et ses facettes, la liste de ses entrées ou les résultats de sa recherche, la fiche
 * de l'entrée montrée, entière (`CodexItem`), chaque référence un bouton qui la suit, ses renvois à part, et
 * l'atelier de son entrée, le formulaire tiré du schéma (`src/hote/formulaire.ts`). Chaque bouton joue `{ compendium }`,
 * un geste du Compendium ; un formulaire joue `{ type, args }` (`gesteDuCompendium` le relit). La transaction que la
 * session demande se joue sur sa bibliothèque candidate (`jouerLaTransaction`) ; l'hôte la confirme après l'écriture
 * disque (`confirmerLaTransaction`), qui remplace sa bibliothèque.
 */
import {
  advancementLabel,
  atelierIdentifiable,
  categorieOfferte,
  categoriesFiltrees,
  categoriesOffertes,
  categoryByKey,
  CODEX_GROUPS,
  codexGroupLabel,
  codexLookupById,
  compendium,
  categoriesDeLaFamille,
  deDeLAtelier,
  entreeEpinglee,
  entreeMontree,
  montreeEpinglee,
  entreeOfferte,
  entreesListees,
  facettesOffertes,
  formulaireDeLAtelier,
  iconeDuRenvoi,
  ouvrirLeCompendium,
  paireDuCompendium,
  resultatsDeLaRecherche,
  tokenizeLinks,
  transactionDemandee,
  type CodexItem,
  type CodexSource,
  type CodexRow,
  type GesteDuCompendium,
  type RefusDuCompendium,
  type Segment,
  type SessionDuCompendium,
} from '../noyau/index';
import { isEditableCategory } from '../data/schemas/catalogue/atelier';
import { enregistrerEntree, supprimerEntree, type Enregistrement } from '../data/atelierDuCodex';
import { remplacerLaBibliotheque } from './catalogue';
import { t, type MsgKey } from '../i18n';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { estObjet } from '../lib/objet.mjs';
import {
  bouton,
  choix,
  entite,
  ligne,
  puce,
  SANS_BORNE,
  type Appel,
  type Bouton,
  type Choix,
  type Entite,
  type Formulaire,
  type Ligne,
  type Puce,
} from './elements';
import { iconeDe } from './enTeteDeLaFiche';
import { dessinDuFait, fait } from './faits';
import { apercuDuRenvoyable, chiffresDe, terme } from './ficheDePnj';
import { ErreurDeGeste, valider } from './partie';
import { dessine, elementsDuFormulaireTire, refusDeValeurDit, valeurDuFormulaire, type ElementDuFormulaire, type EcrivainDuFormulaire } from './formulaire';

/**
 * La réponse de `compendium` porte les zones du Compendium (`zonesDuCompendium`, `src/hote/compendium.ts`) : chaque
 * bouton joue `{ compendium }`, un geste du Compendium, que l'hôte rend à la méthode `compendium` ; chaque formulaire
 * `{ type, args }`. La fiche porte l'entrée entière : chaque référence (lien de libellé, rangée, prose, renvoi inverse)
 * est un bouton qui la suit. « Enregistrer » et « Supprimer » rendent `donnees`, que l'hôte écrit au dépôt servi.
 */
export interface ZonesDuCompendium {
  /** « Précédent » et « Suivant » dans l'historique des entrées montrées, `{ geste: 'precedent' | 'suivant' }`, refusés à ses bords */
  'compendium.historique': Bouton[];
  /**
   * chaque famille du Codex (`CODEX_GROUPS`) en choix, la consultée pressée, jouant `{ geste: 'famille', famille }`, son
   * nombre de catégories montrées en `detail` ; le formulaire du filtre de l'Index, `{ type: 'index', args: [terme] }` ;
   * le nombre d'entrées de tout le Compendium, en puce `entrees`
   */
  'compendium.familles': (Choix | Formulaire | Puce)[];
  /**
   * les catégories de la famille, à plat puis par sous-groupe (`clustersIn`), ou, sous le filtre de l'Index, celles de
   * toutes les familles qui le portent, par famille ; chacune jouant `{ geste: 'categorie' }`, la consultée pressée,
   * son nombre d'entrées en `detail`
   */
  'compendium.categories': Choix[];
  /**
   * le formulaire de recherche dans tout le Compendium, `{ type: 'recherche', args: [terme] }`, puis chaque facette
   * utile de la liste, la catégorie ou les résultats d'une recherche, en liste de valeurs, la plus fournie d'abord,
   * son compte en `detail`, une cochée pressée, jouant `{ geste: 'facette', cle, valeur }`
   */
  'compendium.recherche': (Formulaire | Choix)[];
  /**
   * sans recherche, les entrées de la catégorie qui passent les facettes, en liste, la montrée pressée, chacune jouant
   * `{ geste: 'montrer', id }` ; sous une recherche, ses résultats, une liste par catégorie, chacun jouant
   * `{ geste: 'suivre', categorie, id }` ; le sigle du livre de chaque entrée en `detail`
   */
  'compendium.liste': Choix[];
  /**
   * la fiche de l'entrée montrée : sa tête (son genre en ligne `genre`), chaque section, sa prose, en entités ; chaque
   * groupe de ses renvois en entité `renvoi/<catégorie>`, ce que son titre tait en ligne `note`, chaque renvoi un bouton,
   * son rang et le livre d'un autre que celui de l'entrée en `detail` ; chaque référence un bouton
   * `{ geste: 'suivre', categorie, id, instance? }`, son entrée en aperçu
   */
  'compendium.fiche': Entite[];
  /** la fiche de l'entrée épinglée, comme `compendium.fiche`, quand elle n'est pas la montrée ; sinon rien */
  'compendium.epinglee': Entite[];
  /**
   * « Épingler pour comparer », `{ geste: 'epingler' }`, sur l'entrée montrée qui n'est pas l'épinglée, dont elle prend la
   * place ; « Détacher », `{ geste: 'detacher' }`, tant qu'une entrée est épinglée ; dans un panneau, « Fermer »,
   * `{ compendium: null }`, qui rouvre la fiche d'où il s'est ouvert
   */
  'compendium.gestes': Bouton[];
  /**
   * l'atelier : « Modifier », « Nouvelle entrée » et « Dupliquer » hors de lui ; ouvert, son formulaire tiré du schéma, l'identifiant
   * de chaque élément d'une liste à clé, `{ type: 'identifier', args: [chemin, id] }`, son identifiant,
   * `{ type: 'identifier', args: [id] }`, le dé de sa table, « Abandonner », « Enregistrer », « Supprimer »
   */
  'compendium.atelier': (Ligne | Bouton | Choix | Formulaire)[];
  /** le refus du dernier geste, en clair, ou rien */
  'compendium.etat': Ligne[];
}

/**
 * Le panneau se ferme dans l'hôte qui le montre, sans modifier la session. Son geste est distinct
 * de celui de la fiche quand les deux restent à l'écran. MyEdO/game#5236
 */
export const fermetureDuCompendium = (id: string) => [bouton(id, t('ecran.compendium.fermer'), { compendium: null })];

/** Le jeu du geste du Compendium `compendium`. */
const jeu = (g: GesteDuCompendium) => ({ compendium: g });

/** Le refus `refus` du dernier geste, dit à l'auteur : tel quel, ou celui d'une valeur écrite à son chemin (`refusDeValeurDit`). */
export const refusDuCompendiumDit = (refus: RefusDuCompendium): string => (typeof refus === 'string' ? refus : refusDeValeurDit(refus.refus, refus.chemin));

/** Le bouton du geste `g`, refusé de ce que la session `s` refuse à ce geste (`compendium`), sans le jouer. */
const boutonDuGeste = (s: SessionDuCompendium, id: string, libelle: string, g: GesteDuCompendium, presse = false): Bouton => {
  const refus = compendium(s, g).refus;
  return bouton(id, libelle, jeu(g), presse, refus === null ? null : refusDuCompendiumDit(refus));
};

/** Le bouton qui suit sous `s` la référence `categorie`/`id`, son libellé montré `show` porteur de l'instance quand il
 *  diffère de `label`, son entrée en aperçu (`apercuDuRenvoyable`) ; `couple` : la rubrique et la valeur que son libellé
 *  dit ensemble. */
const suivre = (s: SessionDuCompendium, id: string, ref: { category: string; id: string; label: string; show?: string }, texte = ref.show ?? ref.label, couple?: Bouton['couple'], cle?: MsgKey): Bouton => {
  const apercu = apercuDuRenvoyable({ libelle: ref.show ?? ref.label, renvoi: { categorie: ref.category, id: ref.id } }, s.catalogue), icone = couple ? dessinDuFait(cle) : apercu?.icone;
  return {
    ...bouton(id, texte, jeu({ geste: 'suivre', categorie: ref.category, id: ref.id, ...(ref.show !== undefined && ref.show !== ref.label ? { instance: ref.show } : {}) })),
    ...(icone ? { icone } : {}), ...(apercu ? { apercu } : {}), ...(couple ? { couple } : {}),
  };
};

/** Le bouton qui suit le couple `rubrique`/`valeur` à sa référence `ref`. */
const suivreLeCouple = (s: SessionDuCompendium, id: string, ref: { category: string; id: string; label: string; show?: string }, rubrique: string, valeur: string, cle: MsgKey | undefined): Bouton =>
  suivre(s, id, ref, `${rubrique} : ${valeur}`, { rubrique, valeur }, cle);

/** La colonne `ref` d'un profil, sous son `abrege` : la même que celle de la fiche (`profilDeLaFiche`). */
const colonneDuProfil = (s: SessionDuCompendium, ref: { category: string; id: string; label: string }, abrege: string, valeur: string): Puce =>
  terme(puce(`carac/${ref.id}`, abrege, valeur, ref.label), { libelle: ref.label, renvoi: { categorie: ref.category, id: ref.id } }, s.catalogue);

/** Les éléments de la rangée `r` de la fiche de `s`, d'id `id` : une prose, une ligne ; un couple clé/valeur, une puce, un bouton
 *  qui suit son libellé lié ; une référence, un bouton qui la suit, son annotation en `detail` ; une pastille, une puce ; un choix d'avancement, sa
 *  ligne (`advancementLabel`) puis chaque option qui désigne une entrée en bouton ; un sous-titre, un bloc replié (son
 *  texte en détail), une note, une ligne ; une couleur, une puce de son code. */
function elementsDeLaRangee(s: SessionDuCompendium, id: string, r: CodexRow): (Ligne | Puce | Bouton)[] {
  switch (r.t) {
    case 'text': return [ligne(id, r.text)];
    case 'kv': return r.kref?.category === 'characteristics' ? [colonneDuProfil(s, r.kref, r.k, r.v)] : r.kref ? [suivreLeCouple(s, id, r.kref, r.k, r.v, r.cle)] : [fait(id, { cle: r.cle, nom: r.k, valeur: r.v })];
    case 'ref': return [{ ...suivre(s, id, r, r.show), detail: r.badge ?? null }];
    case 'chip': return [puce(id, r.label, r.badge ?? null)];
    case 'choice': {
      const ids: string[] = [];
      const parcourir = (a: unknown): void => {
        if (!estObjet(a)) return;
        if (Array.isArray(a.of)) a.of.forEach(parcourir);
        else if (typeof a.id === 'string') ids.push(a.id);
      };
      parcourir(r.advancement);
      const offerts = ids.filter((cible) => entreeOfferte(s, r.category, cible));
      const libelle = (cible: string) => categoryByKey(r.category, ...paireDuCompendium(s))?.items.find((i) => i.id === cible)?.label ?? cible;
      return [ligne(id, advancementLabel(r.category, r.advancement)), ...offerts.map((cible, i) => suivre(s, `${id}/${i}`, { category: r.category, id: cible, label: libelle(cible) }))];
    }
    case 'sub': return [ligne(id, r.label, 'neutre')];
    case 'fold': return [ligne(id, r.summary, 'neutre', r.text)];
    case 'couleur': return [puce(id, r.k, r.v)];
    case 'nb': return [ligne(id, r.text)];
  }
}

/** Le sigle du livre de l'entrée `id` de la catégorie `categorie` sous `s`, `undefined` sans lui. */
const livreDe = (s: SessionDuCompendium, categorie: string, id: string): string | undefined => codexLookupById(categorie, id, ...paireDuCompendium(s))?.source?.book;

/** Le livre et la page de l'emplacement `l`. */
const emplacement = (l: CodexSource): string => (l.page === undefined ? l.book : t('ecran.compendium.source', { livre: l.book, page: l.page }));

/** La fiche de l'entrée `item` de la catégorie `categorie`, instance `instance` : sa tête (genre, sous-titre, faits,
 *  statbloc, valeur maison, source, autres emplacements), chaque section de ses onglets (sinon chaque section) titrée de son onglet, hors de
 *  ses renvois, sa prose et chaque renvoi offert qu'elle porte (`tokenizeLinks`, `entreeOfferte`), puis chaque section
 *  de renvois (`CodexSection.inverse`) en groupe : ce que son titre tait, chaque renvoi son rang et le livre d'un autre
 *  que celui de l'entrée. */
function ficheDe(s: SessionDuCompendium, categorie: string, item: CodexItem, instance: string | undefined): Entite[] {
  const dessin = iconeDuRenvoi({ categorie, id: item.id }, s.catalogue);
  const tete = entite('tete', instance ?? item.label, [
    ...(dessin ? [iconeDe(dessin)] : []),
    ligne('genre', categoryByKey(categorie, ...paireDuCompendium(s))!.genre),
    ...(item.sub ? [ligne('sub', item.sub)] : []),
    ...chiffresDe(item).map((f, i) => (f.kref ? suivreLeCouple(s, `meta/${i}`, f.kref, f.label, f.value, f.cle) : fait(`meta/${i}`, { cle: f.cle, nom: f.label, valeur: f.value }))),
    ...(item.statblock ? [...item.statblock.profile.map((f) => colonneDuProfil(s, f.kref!, f.label, f.value)), ...item.statblock.traits.flatMap((r, i) => elementsDeLaRangee(s, `trait/${i}`, r))] : []),
    ...(item.maison ? [ligne('maison', t('ecran.compendium.maison'))] : []),
    ...(item.source ? [ligne('source', emplacement(item.source))] : []),
    ...(item.aussiDans ?? []).map((l, i) => ligne(`aussiDans/${i}`, t('ecran.compendium.aussiDans', { emplacement: emplacement(l) }), 'neutre', l.quote ?? null)),
  ]);
  const onglets = item.tabs ?? (item.sections ?? []).map((section) => ({ title: section.title, sections: [section] }));
  const sections = onglets.flatMap((o, io) => o.sections.flatMap((sec, is) => (sec.inverse ? [] : [entite(`section/${io}/${is}`, [o.title, sec.title].filter((x, i, l) => x && l.indexOf(x) === i).join(' › '), sec.rows.flatMap((r, ir) => elementsDeLaRangee(s, `${io}/${is}/${ir}`, r)))])));
  const jetons = item.desc ? tokenizeLinks(item.desc, categorie, item.id, ...paireDuCompendium(s)) : [];
  const liens = jetons.flatMap((j) => (typeof j === 'string' || !entreeOfferte(s, j.category, j.id) ? [] : [j]));
  const prose = item.desc ? [entite('prose', t('ecran.compendium.description'), [
    ligne('texte', jetons.map((j) => (typeof j === 'string' ? j : j.text)).join('')),
    ...liens.map((l, i) => suivre(s, `lien/${i}`, { category: l.category, id: l.id, label: l.label }, l.text)),
  ])] : [];
  const livre = item.source?.book;
  const renvoi = (r: Extract<CodexRow, { t: 'ref' }>): Bouton => {
    const autre = livreDe(s, r.category, r.id);
    const detail = autre !== undefined && autre !== livre ? (r.badge ? t('ecran.compendium.renvoi.livre', { detail: r.badge, livre: autre }) : autre) : r.badge ?? null;
    return { ...suivre(s, `${r.category}/${r.id}`, r, r.show), detail };
  };
  const renvois = onglets.flatMap((o) => o.sections).flatMap((sec) => (sec.inverse ? [entite(`renvoi/${sec.inverse}`, sec.title, [
    ...(sec.note ? [ligne('note', sec.note)] : []),
    ...sec.rows.flatMap((r) => (r.t === 'ref' ? [renvoi(r)] : [])),
  ])] : []));
  return [tete, ...sections, ...prose, ...renvois];
}

/** L'écrivain du formulaire de l'atelier, porteur la catégorie ouverte : ses gestes se jouent en gestes du Compendium ;
 *  l'identité d'un élément de liste à clé, au formulaire `identifier/<chemin>`, son chemin fixé en tête ; ses éléments
 *  sous les préfixes d'id `branches` (`dessine`). */
const ecrivainDe = (categorie: string, branches?: readonly string[]): EcrivainDuFormulaire<string> => ({
  porteur: categorie,
  ...(branches ? { branches } : {}),
  emballe: ({ porteur: _, ...g }) => jeu(g),
  identifie: (chemin, id) => formulaireDeTexte(`identifier/${chemin.join('/')}`, t('ecran.compendium.identifiant'), 'identifier', 'id', id, null, [{ type: 'fixe', id: 'chemin', nom: 'chemin', optionnel: false, valeur: chemin }]),
});

/** Le formulaire du dé de la table de l'atelier (`enTete`), valant `de` : son nombre de dés et ses faces, entiers de 1
 *  (`deDeTirageSchema`). */
const formulaireDuDe = (de: NonNullable<ReturnType<typeof deDeLAtelier>>): Formulaire => ({
  type: 'formulaire', id: 'enTete', libelle: t('ecran.compendium.de'), verbe: 'enTete', focus: false, refus: null,
  champs: (['n', 'sides'] as const).map((nom) => ({ type: 'saisieNombre', id: nom, ton: 'neutre', nom, optionnel: false, libelle: t(`ecran.compendium.de.${nom}`), valeur: de[nom], min: 1, max: SANS_BORNE.max, pas: 1 })),
});

/** Le formulaire de verbe `verbe`, ses champs fixés `fixes` en tête, puis une saisie de texte `nom` valant `valeur`. */
const formulaireDeTexte = (id: string, libelle: string, verbe: string, nom: string, valeur: string, refus: string | null = null, fixes: Formulaire['champs'] = []): Formulaire => ({
  type: 'formulaire', id, libelle, verbe, focus: false, refus,
  champs: [...fixes, { type: 'saisieTexte', id: nom, ton: 'neutre', nom, optionnel: true, libelle, valeur }],
});

/** Les éléments de l'atelier de `s`, sa zone `compendium.atelier` : fermé, « Modifier », « Nouvelle entrée » et « Dupliquer » ;
 *  ouvert, son formulaire tiré du schéma (`formulaireDeLAtelier`, `elementsDuFormulaireTire`), le formulaire de son
 *  identifiant, celui du dé de sa table s'il en porte un, et ses trois boutons, chacun sous les préfixes d'id
 *  `branches` (`dessine`). */
export function atelierDuCompendium(s: SessionDuCompendium, branches?: readonly string[]): (Ligne | Bouton | Choix | Formulaire)[] {
  const a = s.atelier;
  if (!a) {
    if (s.categorie === null || !isEditableCategory(s.categorie)) return [];
    return [boutonDuGeste(s, 'modifier', t('ecran.compendium.modifier'), { geste: 'modifier' }), boutonDuGeste(s, 'creer', t('ecran.compendium.creer'), { geste: 'creer' }), boutonDuGeste(s, 'dupliquer', t('ecran.compendium.dupliquer'), { geste: 'dupliquer' })];
  }
  const f = formulaireDeLAtelier(s)!;
  const elements: ElementDuFormulaire[] = elementsDuFormulaireTire(ecrivainDe(a.categorie, branches), f.champs, f.donnee, f.retire, f.retraits);
  const id = typeof a.entree.id === 'string' ? a.entree.id : '';
  const de = dessine(branches, 'enTete') ? deDeLAtelier(a, s.catalogue) : undefined;
  return [
    ligne('titre', t('ecran.compendium.atelier', { categorie: categoryByKey(a.categorie, ...paireDuCompendium(s))!.label })),
    ...elements,
    ...(atelierIdentifiable(a) && dessine(branches, 'identifier') ? [formulaireDeTexte('identifier', t('ecran.compendium.identifiant'), 'identifier', 'id', id)] : []),
    ...(de === undefined ? [] : [formulaireDuDe(de)]),
    ...(dessine(branches, 'abandonner') ? [boutonDuGeste(s, 'abandonner', t('ecran.compendium.abandonner'), { geste: 'abandonner' })] : []),
    ...(dessine(branches, 'enregistrer') ? [boutonDuGeste(s, 'enregistrer', t('ecran.compendium.enregistrer'), { geste: 'enregistrer' })] : []),
    ...(dessine(branches, 'supprimer') ? [boutonDuGeste(s, 'supprimer', t('ecran.compendium.supprimer'), { geste: 'supprimer' })] : []),
  ];
}

/** Le bouton qui montre l'entrée `i` par le geste `g`, pressé s'il la montre déjà, le sigle de son livre en `detail`. */
const boutonDEntree = (s: SessionDuCompendium, i: CodexItem, g: GesteDuCompendium, categorie: string): Bouton =>
  ({ ...bouton(i.id, i.label, jeu(g), s.categorie === categorie && s.montree?.id === i.id), detail: i.source?.book ?? null });

/** Le bouton de la catégorie `o` de `s`, pressé si elle est consultée, son nombre d'entrées offertes en `detail`. */
const boutonDeCategorie = (s: SessionDuCompendium, o: { categorie: { key: string; label: string }; entrees: readonly unknown[] }): Bouton =>
  ({ ...bouton(o.categorie.key, o.categorie.label, jeu({ geste: 'categorie', categorie: o.categorie.key }), s.categorie === o.categorie.key), detail: String(o.entrees.length) });

/** Les catégories de `s` en choix (`compendium.categories`) : sous le filtre de l'Index, celles qui le portent, par
 *  famille (`categoriesFiltrees`) ; sinon celles de sa famille, à plat puis par sous-groupe (`categoriesDeLaFamille`). */
function categoriesDuCompendium(s: SessionDuCompendium): Choix[] {
  const filtrees = categoriesFiltrees(s);
  if (s.filtreDeLIndex.trim()) return filtrees.map((f) => choix(`famille/${f.famille}`, codexGroupLabel(f.famille), f.categories.map((o) => boutonDeCategorie(s, o)), 'liste'));
  const { flat, clusters } = categoriesDeLaFamille(s);
  const offerte = (c: { key: string }) => boutonDeCategorie(s, categorieOfferte(s, c.key)!);
  return [
    ...(flat.length ? [choix('categories', t('ecran.compendium.categories'), flat.map(offerte), 'liste')] : []),
    ...clusters.map((c) => choix(`groupe/${c.id}`, c.label, c.cats.map(offerte), 'liste')),
  ];
}

/** La liste de `s` (`compendium.liste`) : sous une recherche, ses résultats par catégorie (`resultatsDeLaRecherche`) ;
 *  sinon les entrées listées de sa catégorie (`entreesListees`). */
function listeDuCompendium(s: SessionDuCompendium): Choix[] {
  if (s.recherche.trim()) {
    return resultatsDeLaRecherche(s).map(({ categorie: c, entrees }) => choix(`resultats/${c.key}`, c.label, entrees.map((i) => boutonDEntree(s, i, { geste: 'suivre', categorie: c.key, id: i.id }, c.key)), 'liste'));
  }
  const o = categorieOfferte(s, s.categorie);
  return o ? [{ ...choix('entrees', o.categorie.label, entreesListees(s).map((i) => boutonDEntree(s, i, { geste: 'montrer', id: i.id }, o.categorie.key)), 'liste'), famille: codexGroupLabel(o.categorie.group) }] : [];
}

/** Les zones de la session `s` (`ZonesDuCompendium`), son atelier réduit aux éléments sous les préfixes d'id `branches`
 *  (`dessine`). */
export function zonesDuCompendium(s: SessionDuCompendium, { branches }: { branches?: readonly string[] } = {}): ZonesDuCompendium {
  const montree = entreeMontree(s);
  const epinglee = entreeEpinglee(s);
  const memeEntree = montreeEpinglee(s);
  const refus = s.refus;
  const parFamille = CODEX_GROUPS.map((f) => categoriesOffertes(s, f));
  const entrees = parFamille.flat().reduce((n, o) => n + o.entrees.length, 0);
  return {
    'compendium.historique': [
      { ...boutonDuGeste(s, 'precedent', t('ecran.compendium.precedent'), { geste: 'precedent' }), icone: 'interface/precedent' },
      { ...boutonDuGeste(s, 'suivant', t('ecran.compendium.suivant'), { geste: 'suivant' }), icone: 'interface/suivant' },
    ],
    'compendium.familles': [
      choix('familles', t('ecran.compendium.familles'), CODEX_GROUPS.map((f, k) => ({ ...bouton(f, codexGroupLabel(f), jeu({ geste: 'famille', famille: f }), s.famille === f), detail: String(parFamille[k].length) }))),
      formulaireDeTexte('index', t('ecran.compendium.filtrerLIndex'), 'index', 'terme', s.filtreDeLIndex),
      puce('entrees', t('ecran.compendium.entrees'), String(entrees)),
    ],
    'compendium.categories': categoriesDuCompendium(s),
    'compendium.recherche': [
      formulaireDeTexte('recherche', t('ecran.compendium.rechercher'), 'recherche', 'terme', s.recherche),
      ...facettesOffertes(s).map(({ facet, values }) => choix(`facette/${facet.key}`, t(facet.nom), [...values].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'fr'))
        .map((v) => ({ ...bouton(v.value, v.value, jeu({ geste: 'facette', cle: facet.key, valeur: v.value }), (s.facettes[facet.key] ?? []).includes(v.value)), detail: String(v.count) })), 'liste')),
    ],
    'compendium.liste': listeDuCompendium(s),
    'compendium.fiche': montree && s.categorie !== null ? ficheDe(s, s.categorie, montree, s.montree?.instance) : [],
    'compendium.epinglee': epinglee && !memeEntree ? ficheDe(s, s.epinglee!.categorie, epinglee, s.epinglee!.instance) : [],
    'compendium.gestes': [
      ...(montree && !memeEntree ? [boutonDuGeste(s, 'epingler', t('ecran.compendium.epingler'), { geste: 'epingler' })] : []),
      ...(epinglee ? [boutonDuGeste(s, 'detacher', t('ecran.compendium.detacher'), { geste: 'detacher' })] : []),
    ],
    'compendium.atelier': atelierDuCompendium(s, branches),
    'compendium.etat': refus === null ? [] : [ligne('refus', refusDuCompendiumDit(refus), 'alerte')],
  };
}

/** Les zones de la session `s` que tient un hôte sans dépôt où l'atelier écrirait (`PanneauDeLHote`) : celles de sa
 *  consultation (`zonesDuCompendium`), sans atelier. */
export const zonesDeConsultation = (s: SessionDuCompendium): ZonesDuCompendium => ({ ...zonesDuCompendium(s), 'compendium.atelier': [] });

/** Les zones de la session `s` que l'hôte tient en panneau : sa consultation (`zonesDeConsultation`), et « Fermer ». */
export function zonesDuPanneauDuCompendium(s: SessionDuCompendium): ZonesDuCompendium {
  const z = zonesDeConsultation(s);
  return { ...z, 'compendium.gestes': [...fermetureDuCompendium('fermer'), ...z['compendium.gestes']] };
}

/** Les verbes des formulaires des zones du Compendium. */
const VERBES = ['recherche', 'index', 'identifier', 'enTete', 'valeur'] as const;

/** Le geste du Compendium que joue le formulaire `jeu` (`{ type, args }`) des zones `z` : la recherche, son terme ;
 *  l'identifiant de l'entrée ouverte, ou d'un élément de liste à clé, son chemin fixé ; le dé de sa table, son nombre
 *  de dés et ses faces ; une valeur du formulaire tiré du schéma de l'atelier (`valeurDuFormulaire`), son porteur la
 *  catégorie ouverte ; `undefined` si les zones ne portent pas ce formulaire, ses champs fixés en tête de `args`, ou si
 *  le reste n'est pas ce qu'il saisit ; le filtre de l'Index, son terme. */
export function gesteDuCompendium(z: ZonesDuCompendium, s: SessionDuCompendium, jeuJoue: unknown): GesteDuCompendium | undefined {
  if (!estObjet(jeuJoue) || !VERBES.includes(jeuJoue.type as (typeof VERBES)[number]) || !Array.isArray(jeuJoue.args)) return undefined;
  if (jeuJoue.type === 'valeur') {
    const lu = valeurDuFormulaire(z['compendium.atelier'], jeuJoue);
    if (!lu || lu.porteur !== s.atelier?.categorie) return undefined;
    return { geste: 'valeur', chemin: lu.chemin, ...('valeur' in lu ? { valeur: lu.valeur } : {}) };
  }
  const args = jeuJoue.args as unknown[];
  if (jeuJoue.type === 'enTete') {
    const offert = z['compendium.atelier'].some((e) => e.type === 'formulaire' && e.verbe === 'enTete');
    const [n, sides, ...reste] = args;
    return offert && !reste.length && typeof n === 'number' && typeof sides === 'number' ? { geste: 'enTete', valeur: { n, sides } } : undefined;
  }
  const fixes = (f: Formulaire) => f.champs.flatMap((c) => (c.type === 'fixe' ? [c.valeur] : []));
  const offert = [...z['compendium.recherche'], ...z['compendium.familles'], ...z['compendium.atelier']].find((e): e is Formulaire =>
    e.type === 'formulaire' && e.verbe === jeuJoue.type && args.length - fixes(e).length <= 1 && memeJsonCanonique(fixes(e), args.slice(0, fixes(e).length)));
  const texte = offert ? args[fixes(offert).length] : undefined;
  if (!offert || (texte !== undefined && typeof texte !== 'string')) return undefined;
  const valeur = (texte as string | undefined) ?? '';
  const [chemin] = fixes(offert) as Segment[][];
  if (jeuJoue.type === 'recherche' || jeuJoue.type === 'index') return { geste: jeuJoue.type, terme: valeur };
  return { geste: 'identifier', id: valeur, ...(chemin === undefined ? {} : { chemin }) };
}

/** Le bouton des zones `z` qui joue `{ compendium: geste }`, celui qui l'offre sans refus d'abord ; `undefined` sans lui. */
export function boutonDuCompendium(z: ZonesDuCompendium, geste: unknown): Bouton | undefined {
  const joue = { compendium: geste };
  const boutons = Object.values(z).flat().flatMap((e: Ligne | Puce | Bouton | Choix | Formulaire | Entite) => (e.type === 'bouton' ? [e] : e.type === 'choix' || e.type === 'liste' ? e.valeurs : e.type === 'entite' ? e.elements.filter((x): x is Bouton => x.type === 'bouton') : []));
  const jouant = boutons.filter((b) => memeJsonCanonique(b.jeu, joue));
  return jouant.find((b) => !b.refus) ?? jouant[0];
}

/** La session du Compendium ouverte (`ouvrirLeCompendium`), sur l'entrée `cible` si elle est donnée ; une entrée qu'il
 *  porte hors de l'édition de la session l'ouvre sur son refus, que dit `compendium.etat` ; lève en `validation` une
 *  cible qu'il ne porte pas, même à l'atelier (édition `null`). */
export function compendiumOuvert(...ouverture: Parameters<typeof ouvrirLeCompendium>): SessionDuCompendium {
  const s = ouvrirLeCompendium(...ouverture);
  const [manifeste, paquets, cible, catalogue] = ouverture;
  const portee = cible === undefined || s.refus === null || ouvrirLeCompendium(manifeste, paquets, cible, catalogue, null).refus === null;
  valider(portee, `compendium : ${s.refus === null ? '' : refusDuCompendiumDit(s.refus)}`);
  return s;
}

/** Le geste du Compendium que joue `jeu` dans les zones `z` de la session `s` : le formulaire `{ type, args }` qu'elles
 *  portent (`gesteDuCompendium`), ou le bouton `{ compendium }` qui l'offre (`boutonDuCompendium`) ; lève en
 *  `validation` un jeu hors des zones, en `regle` le refus du bouton. */
export function gesteDesZones(z: ZonesDuCompendium, s: SessionDuCompendium, jeu: Appel | { compendium: unknown }): GesteDuCompendium {
  if ('type' in jeu) {
    const g = gesteDuCompendium(z, s, jeu);
    valider(g, 'compendium : un formulaire des zones compendium.*, { type: recherche | index | identifier, args: [texte] }, { type: identifier, args: [chemin, texte] }, { type: enTete, args: [nombre, faces] } ou { type: valeur, args: [porteur, chemin, valeur?] }');
    return g!;
  }
  const b = boutonDuCompendium(z, jeu.compendium);
  valider(b, 'compendium : le geste `{ compendium }` d’un bouton des zones compendium.*');
  if (b!.refus) throw new ErreurDeGeste('regle', b!.refus);
  return jeu.compendium as GesteDuCompendium;
}

/** La session `s` après le geste `g` (`compendium`) ; lève en `regle` son refus, sauf à l'issue d'une écriture que
 *  l'hôte rapporte (`enregistrement`), que la session garde. */
export function jouerAuCompendium(s: SessionDuCompendium, g: GesteDuCompendium): SessionDuCompendium {
  const suite = compendium(s, g);
  if (suite.refus !== null && g.geste !== 'enregistrement') throw new ErreurDeGeste('regle', refusDuCompendiumDit(suite.refus));
  return suite;
}

/** La transaction que la session `s` demande (`transactionDemandee`), jouée sur la bibliothèque de son catalogue :
 *  l'enregistrement de son brouillon, ou la suppression de son entrée, que l'hôte écrit au dépôt. */
export function jouerLaTransaction(s: SessionDuCompendium): Enregistrement {
  const transaction = transactionDemandee(s)!;
  return transaction.sorte === 'enregistrer'
    ? enregistrerEntree(transaction.categorie, transaction.entree, transaction.index, transaction.enTete, s.catalogue)
    : supprimerEntree(transaction.categorie, transaction.index, s.paquets, s.catalogue);
}

/** Confirme la transaction réussie `issue` après son écriture disque : l'écriture posée à la base vivante
 *  (`poserALaBaseVivante`, fossile 10), puis la bibliothèque de l'hôte remplacée par sa candidate. */
export function confirmerLaTransaction(issue: Extract<Enregistrement, { ok: true }>): void {
  issue.poserALaBaseVivante();
  remplacerLaBibliotheque(issue.bibliotheque);
}
