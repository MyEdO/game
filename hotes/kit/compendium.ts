/**
 * Le Compendium du kit (MyEdO/game#7066), à la disposition de ses maquettes (`hotes/godot/cibles/propositions/outils.md`,
 * section `compendium`) posée aux rôles du gabarit (`./ecran`) : la barre (titre, recherche, fil, croix), la liste de la
 * catégorie (tête comptée, filtres, rangées qui défilent, rail de lettres), la fiche de l'entrée lue et ses renvois en
 * onglets comptés, l'Index posé par-dessus la liste et la fiche. Le kit ne lit aucune donnée de jeu : ses pièces
 * reçoivent des libellés et du HTML déjà rendu ; `compendiumDuKit` les tire des zones `compendium.*` de l'hôte. Chaînes
 * HTML que dessine `compendium.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Choix, Element, Entite, Formulaire, Puce } from '../../src/hote/elements';
import { CADRES, ecran, place } from './ecran';
import { designe, gesteDuBouton, saisieALaPlace, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, croix, esc, medaillon, rond, type DessinDIcone } from './kit';
import { filet, ligneDeListe, separateur } from './listes';
import { defile, prose, type LecteurDeTable } from './pages';
import { champ } from './saisies';
import { etiquette, glose, rubrique, sousTitre, titre } from './textes';

/** Les cadres du Compendium : la barre, la liste, la fiche ; l'Index sur le rect commun de la liste et de la fiche. */
export const COMPENDIUM = {
  socle: [],
  cadres: [
    { role: 'barre-du-compendium', ruban: '', fond: 'bois', zones: ['compendium.historique', 'compendium.gestes', 'compendium.recherche'] },
    { role: 'liste-du-compendium', ruban: '', fond: 'bois', zones: ['compendium.liste'] },
    { role: 'fiche-du-compendium', ruban: '', zones: ['compendium.fiche', 'compendium.etat'] },
    { role: 'index-du-compendium', ruban: '', fond: 'bois', zones: ['compendium.familles', 'compendium.categories'] },
  ],
} as const satisfies Gabarit;

type Role = (typeof COMPENDIUM)['cadres'][number]['role'];
/** Les attributs d'une pièce du Compendium à son rôle : son nom, son rect de la scène fixe. */
const aSonRole = (role: Role) => `id="${role}" data-piece="${role}" ${place(CADRES[role])}`;

/** Ce que le kit écrit lui-même au Compendium. */
const MOTS = {
  titre: 'Compendium',
  index: 'Index',
  toutes: 'toutes, la colonne défile',
  rien: 'Choisir une entrée de la liste.',
  replier: 'moins',
  resultats: 'Résultats',
  pluriel: (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`,
};

/** Le renvoi vers une entrée : son texte (HTML), en lien ; `survole` : l'allure de son survol ; `attrs`, ceux du geste
 *  qui le suit. */
export const renvoi = (texte: string, { attrs = '', survole = false } = {}) =>
  `<span class="renvoi-du-codex${survole ? ' survol' : ''}"${attrs ? ` ${attrs}` : ''} data-primitive="renvoi">${texte}</span>`;

/** La barre du Compendium, à son rôle : le médaillon du `livre`, le `titre`, ses `pas` (retour et suivant, HTML), la
 *  `recherche` (son champ rendu, dans un formulaire quand `attrs` le nomme), le `fil` (HTML), la `bascule` de l'atelier
 *  (HTML) et ce qui ferme l'écran (`fermer`, HTML). */
export interface BarreDuCompendium { livre: DessinDIcone; titre: string; pas?: string; recherche?: { champ: string; attrs?: string }; fil: string; bascule?: string; fermer?: string }
const barreDuCompendium = ({ livre, titre: nom, pas = '', recherche, fil, bascule = '', fermer = '' }: BarreDuCompendium) => {
  const balise = recherche?.attrs ? 'form' : 'div';
  return `<div class="bois" ${aSonRole('barre-du-compendium')} data-primitive="barreDuCompendium">${medaillon(livre, { taille: 'moyen', inerte: true })}
    ${titre({ texte: nom, cle: 'titre', ecran: true })}${pas}
    ${recherche ? `<${balise} class="fond bois"${recherche.attrs ? ` ${recherche.attrs}` : ''}>${recherche.champ}</${balise}>` : ''}
    <span class="fil rubrique" data-texte="fil">${fil}</span>
    ${bascule}${fermer}</div>`;
};

/** Le filtre d'une liste par une facette (le livre) : son `libelle`, ses valeurs montrées en étiquettes, la `tenue`
 *  dorée, puis ce qui ouvre les autres (`reste`, son texte et ses attributs) ; `deplie` : toutes sont montrées. */
export interface FiltreDeLivre { libelle: string; valeurs: { texte: string; valeur?: number | string; tenue?: boolean; attrs?: string }[]; reste?: { texte: string; attrs?: string }; deplie?: boolean }
export const filtreDeLivre = ({ libelle, valeurs, reste, deplie = false }: FiltreDeLivre) =>
  `<div class="livres${deplie ? ' deplie' : ''}" data-primitive="filtreDeLivre"><span class="rubrique">${libelle}</span><div class="facettes">${valeurs.map((v) => etiquette({ texte: v.texte, ...(v.valeur === undefined ? {} : { valeur: v.valeur }), ...(v.tenue ? { teinte: 'or' as const } : {}), ...(v.attrs ? { attrs: v.attrs } : {}) })).join('')}${reste ? etiquette({ texte: reste.texte, ...(reste.attrs ? { attrs: reste.attrs } : {}) }) : ''}</div></div>`;

/** Le rail de lettres d'une liste : chaque lettre, la `lue` dorée ; `attrs`, ceux du geste d'une lettre. */
export const railDeLettres = (lettres: readonly string[], lue: string, attrs: (lettre: string) => string = () => '') =>
  `<div class="rail rubrique" data-primitive="railDeLettres">${lettres.map((l) => `<b class="${l === lue ? 'la' : ''}"${attrs(l) ? ` ${attrs(l)}` : ''}>${l}</b>`).join('')}</div>`;

/** L'initiale d'un nom au rail de lettres : sa première lettre sans accent, en capitale. */
const initiale = (nom: string) => (nom.normalize('NFD')[0] ?? '').toUpperCase();

/** Une rangée de la liste : son `nom` (HTML), son `livre` au bout, la `choisie` ; `attrs`, ceux du geste qui la montre. */
export interface RangeeDuCompendium { nom: string; livre?: string; choisie?: boolean; attrs?: string }
const rangee = (e: RangeeDuCompendium) => ligneDeListe({ nom: e.nom, fin: e.livre ? `<em class="chiffres">${e.livre}</em>` : '', choisie: !!e.choisie, ...(e.attrs ? { attrs: e.attrs } : {}) });

/** La liste du Compendium, à son rôle : sa tête (`titre`, `compte`, `attrs` du geste qui ouvre l'Index), ses `filtres`
 *  rendus, ses `rangees`, ou ses `groupes` comptés (les résultats d'une recherche, par catégorie), qui défilent, son
 *  `rail` rendu. */
export interface ListeDuCompendium { titre: string; compte: number | string; attrs?: string; filtres?: string; rangees?: readonly RangeeDuCompendium[]; groupes?: readonly { nom: string; rangees: readonly RangeeDuCompendium[] }[]; rail?: string }
const listeDuCompendium = (l: ListeDuCompendium) => {
  const corps = l.groupes
    ? l.groupes.map((g) => `<div class="groupe">${rubrique({ texte: g.nom })}<em class="chiffres">${g.rangees.length}</em></div>${g.rangees.map(rangee).join('')}`).join('')
    : (l.rangees ?? []).map(rangee).join('');
  return cadre(`<div class="tete-de-liste"${l.attrs ? ` ${l.attrs}` : ''}>${titre({ texte: l.titre, cle: 'catégorie' })}<em class="chiffres">${l.compte}</em></div>
      ${l.filtres ?? ''}<div class="corps-de-liste">${defile(corps, { liste: true })}${l.rail ?? ''}</div>`, { fond: 'bois', attrs: aSonRole('liste-du-compendium') });
};

/** Les faits d'une fiche, en puces : la `rubrique` de chacun et sa `valeur` (HTML, un `renvoi` quand elle se suit). */
export const pucesDeFiche = (puces: readonly { rubrique?: string; valeur: string }[]) =>
  `<div class="puces" data-primitive="pucesDeFiche">${puces.map((p) => `<div class="puce">${p.rubrique ? `<span class="rubrique">${p.rubrique}</span>` : ''}${p.valeur}</div>`).join('')}</div>`;

/** Les renvois d'une fiche : un onglet par groupe et son compte (`attrs`, ceux du geste qui l'ouvre), l'`ouvert` plein ;
 *  sa `legende` ; ses `noms` (HTML, des `renvoi`), chacun sa `note` au bout, dans une colonne qui défile. */
export interface RenvoisDeFiche { groupes: readonly { cle: string; rubrique: string; compte: number; attrs?: string }[]; ouvert: string; legende: string; noms: readonly { nom: string; note?: string }[] }
export const renvoisDeFiche = ({ groupes, ouvert, legende, noms }: RenvoisDeFiche) =>
  `<div class="renvois" data-primitive="renvoisDeFiche"><div class="onglets-comptes">${groupes.map((g) => `<b class="${g.cle === ouvert ? 'la' : ''}"${g.attrs ? ` ${g.attrs}` : ''}>${g.rubrique}<em class="chiffres">${g.compte}</em></b>`).join('')}</div>
      ${rubrique({ texte: legende })}
      ${defile(`<div class="noms">${noms.map((n) => ligneDeListe({ nom: n.nom, fin: n.note ? `<em class="chiffres">${n.note}</em>` : '' })).join('')}</div>`, { liste: true })}</div>`;

/** La fiche du Compendium, à son rôle : sa tête (`nom`, `genre`, `source`, `epingle` rendue) ; son corps à `gauche`
 *  (HTML), ses `renvois` rendus à droite ; `atelier` : le corps est celui de l'atelier, son `pied` dessous ; `apercu` :
 *  celui du renvoi survolé, rendu ; sans `nom`, la fiche n'a que son corps. */
export interface FicheDuCompendium { nom?: string; genre?: string; source?: string; epingle?: string; gauche: string; renvois?: string; atelier?: boolean; pied?: string; apercu?: string }
const ficheDuCompendium = (f: FicheDuCompendium) => cadre(`${f.nom === undefined ? '' : `<div class="tete">${titre({ texte: f.nom, cle: 'entrée' })}${f.genre ? sousTitre({ texte: f.genre }) : ''}${f.source ? `<span class="source chiffres">${f.source}</span>` : ''}
    ${f.epingle ?? ''}</div>${filet()}`}
    <div class="corps-de-fiche${f.atelier ? ' atelier' : ''}${f.renvois ? '' : ' sans-renvois'}"><div class="gauche">${f.gauche}</div>${f.renvois ?? ''}</div>
    ${f.pied ? `<div class="pied">${f.pied}</div>` : ''}
    ${f.apercu ?? ''}`, { fond: 'parchemin', attrs: aSonRole('fiche-du-compendium') });

/** Une ligne de l'Index : une catégorie, son compte ; ou l'intertitre d'un sous-groupe. */
export type LigneDeLIndex = { nom: string; compte?: number; tenue?: boolean; attrs?: string } | { rubrique: string };
/** L'Index du Compendium, à son rôle, par-dessus la liste et la fiche : son `titre`, son `filtre` rendu, son `resume` ;
 *  ses `familles`, l'ouverte choisie, chacune son compte ; les `categories` de l'ouverte, sur trois colonnes. */
export interface IndexDuCompendium { titre: string; filtre?: string; resume: string; familles: readonly { nom: string; compte?: number; choisie?: boolean; attrs?: string }[]; categories: readonly LigneDeLIndex[] }
const indexDuCompendium = (i: IndexDuCompendium) => cadre(`<div class="tete-d-index">${titre({ texte: i.titre })}${i.filtre ?? ''}<span class="rubrique">${i.resume}</span></div>
      <div class="familles">${i.familles.map((f) => ligneDeListe({ nom: f.nom, fin: f.compte === undefined ? '' : `<em class="chiffres">${f.compte}</em>`, choisie: !!f.choisie, ...(f.attrs ? { attrs: f.attrs } : {}) })).join('')}</div>
      <div class="categories">${i.categories.map((k) => ('rubrique' in k ? rubrique({ texte: k.rubrique })
    : `<div class="ligne-d-index"${k.attrs ? ` ${k.attrs}` : ''}${k.tenue === undefined ? '' : ` aria-pressed="${k.tenue}"`}><span>${k.nom}</span>${k.compte === undefined ? '' : `<em class="chiffres">${k.compte}</em>`}</div>`)).join('')}</div>`, { fond: 'bois', classe: 'surcouche', attrs: aSonRole('index-du-compendium') });

/** Ce que le Compendium montre : sa barre, sa liste, sa fiche, et son Index quand il est ouvert. */
export interface VueDuCompendium { barre: BarreDuCompendium; liste: ListeDuCompendium; fiche: FicheDuCompendium; index?: IndexDuCompendium }
/** Les pièces du Compendium `v`, chacune à son rôle de la scène fixe. */
export const compendium = (v: VueDuCompendium): string =>
  `${barreDuCompendium(v.barre)}${listeDuCompendium(v.liste)}${ficheDuCompendium(v.fiche)}${v.index ? indexDuCompendium(v.index) : ''}`;

/** La prose `texte` d'une entrée (`prose`), chaque lien `liens`, dans l'ordre où le texte les porte, rendu en `renvoi`. */
export const proseARenvois = (texte: string, liens: readonly { texte: string; attrs?: string }[], table?: LecteurDeTable): string => {
  let curseur = 0;
  const jalonne = liens.reduce((t, l, k) => {
    const ou = t.indexOf(l.texte, curseur);
    if (ou < 0) return t;
    const jalon = String.fromCharCode(0xe000 + k);
    curseur = ou + jalon.length;
    return `${t.slice(0, ou)}${jalon}${t.slice(ou + l.texte.length)}`;
  }, texte);
  return prose([jalonne], 'description', { table }).replace(/[-]/g, (j) => {
    const l = liens[j.charCodeAt(0) - 0xe000];
    return renvoi(esc(l.texte), l.attrs ? { attrs: l.attrs } : {});
  });
};

/** Ce que l'hôte tient du Compendium entre deux vues : l'`index` ouvert, l'onglet de renvois ouvert (`onglet`, l'id de
 *  son entité), la facette dont toutes les valeurs sont montrées (`deplie`, l'id de son choix). */
export interface TenueDuCompendium { index?: boolean; onglet?: string; deplie?: string }

/** Les éléments `els` au corps d'une fiche : les puces de suite en faits (`pucesDeFiche`), un bouton `meta/` parmi eux
 *  en renvoi ; une ligne en paragraphe, ou en intertitre de son détail quand elle en porte un ; les autres boutons de
 *  suite en lignes de renvois, leur `detail` au bout. */
function corpsDeFiche(els: readonly Element[]): string {
  const blocs: string[] = [];
  let faits: { rubrique?: string; valeur: string }[] = [];
  let liens: string[] = [];
  const clore = () => {
    if (faits.length) blocs.push(pucesDeFiche(faits));
    if (liens.length) blocs.push(`<div class="noms">${liens.join('')}</div>`);
    faits = [];
    liens = [];
  };
  for (const e of els) {
    if (e.type === 'puce') {
      if (liens.length) clore();
      faits.push({ rubrique: esc(e.libelle), valeur: esc(e.valeur ?? '') });
    } else if (e.type === 'bouton' && e.id.startsWith('meta/')) {
      if (liens.length) clore();
      faits.push({ valeur: renvoi(esc(e.libelle), { attrs: gesteDuBouton(e) }) });
    } else if (e.type === 'bouton') {
      if (faits.length) clore();
      liens.push(ligneDeListe({ nom: renvoi(esc(e.libelle), { attrs: gesteDuBouton(e) }), fin: e.detail ? `<em class="chiffres">${esc(e.detail)}</em>` : '' }));
    } else if (e.type === 'ligne') {
      clore();
      blocs.push(e.detail ? `${rubrique({ texte: esc(e.texte) })}${prose([e.detail], esc(e.id))}` : prose([e.texte], esc(e.id)));
    }
  }
  clore();
  return blocs.join('');
}

/** L'écran du Compendium sur les zones `compendium.*` de l'hôte, aux dessins `d`, à ce que l'hôte en tient (`o`) : la
 *  barre (« Précédent » et « Suivant » en ronds, le formulaire de recherche écrit, le fil de la famille, de la catégorie
 *  et de l'entrée, qui ouvre l'Index, ou le compte des résultats d'une recherche, « Fermer » en croix) ; la liste de la
 *  catégorie, sa tête qui ouvre l'Index, ses facettes en filtres comptés, le livre de chaque entrée, son rail aux
 *  initiales de ses entrées, ou les résultats d'une recherche par catégorie ; la fiche de l'entrée montrée (sa tête et
 *  son genre, ses sections, sa prose aux liens suivis, ses renvois par groupe, ce que leur titre tait en légende, la
 *  note de chacun au bout) ; l'Index, ouvert par l'hôte ou faute de catégorie consultée et de refus à dire, ses
 *  comptes et son filtre. */
export function compendiumDuKit(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, o: TenueDuCompendium = {}): string {
  const boutons = (cs: readonly Choix[]) => cs.flatMap((c) => c.valeurs);
  const zoneFamilles = z['compendium.familles'] ?? [];
  const familles = boutons(zoneFamilles.filter((e): e is Choix => e.type === 'choix' || e.type === 'liste'));
  const filtreDeLIndex = zoneFamilles.find((e): e is Formulaire => e.type === 'formulaire');
  const totalDesEntrees = zoneFamilles.find((e): e is Puce => e.type === 'puce');
  const groupes = z['compendium.categories'] ?? [];
  const [famille, categorie] = [familles.find((b) => b.presse), boutons(groupes).find((b) => b.presse)];
  const recherche = (z['compendium.recherche'] ?? []).find((e): e is Formulaire => e.type === 'formulaire');
  const facettes = (z['compendium.recherche'] ?? []).filter((e): e is Choix => e.type !== 'formulaire');
  const listes = z['compendium.liste'] ?? [];
  const resultats = listes.filter((c) => c.id.startsWith('resultats/'));
  const entrees = listes.find((c) => c.id === 'entrees');
  const entites = z['compendium.fiche'] ?? [];
  const tete = entites.find((e) => e.id === 'tete');
  const ouvrir = 'data-a="index"';
  const saisie = recherche?.champs.find((c) => c.type === 'saisieTexte');
  const fermer = (z['compendium.gestes'] ?? []).find((b) => b.id === 'fermer');
  const pas = z['compendium.historique'] ?? [];
  const champDuFormulaire = (f: Formulaire) => {
    const c = f.champs.find((x) => x.type === 'saisieTexte');
    return c?.type === 'saisieTexte' ? { champ: saisieALaPlace(c, champ('', '', { valeur: c.valeur, attente: `${esc(f.libelle)}…` })), attrs: `${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit"` } : undefined;
  };
  const trouves = resultats.reduce((n, c) => n + c.valeurs.length, 0);

  const barre: BarreDuCompendium = {
    livre: d.icone('navigation/compendium'), titre: MOTS.titre,
    pas: pas.map((b) => rond(d.icone(b.icone!), esc(b.libelle), gesteDuBouton(b), 'petit', { ferme: b.refus !== null })).join(''),
    ...(recherche && saisie?.type === 'saisieTexte' ? { recherche: champDuFormulaire(recherche)! } : {}),
    fil: resultats.length
      ? `${MOTS.pluriel(trouves, 'résultat')} dans ${MOTS.pluriel(resultats.length, 'catégorie')}`
      : [...[famille?.libelle, entrees?.libelle ?? categorie?.libelle].flatMap((l) => (l ? [renvoi(esc(l), { attrs: ouvrir })] : [])), ...(tete ? [`<b>${esc(tete.nom)}</b>`] : [])].join(' › '),
    ...(fermer ? { fermer: croix(d.icone('interface/fermer'), gesteDuBouton(fermer)) } : {}),
  };

  const filtre = (c: Choix): string => {
    const deplie = o.deplie === c.id;
    const montrees = deplie ? c.valeurs : [...c.valeurs.filter((v) => v.presse), ...c.valeurs.filter((v) => !v.presse)].slice(0, Math.max(2, c.valeurs.filter((v) => v.presse).length));
    const reste = c.valeurs.length - montrees.length;
    const plier = `data-a="facettes" data-k="${esc(c.id)}"`;
    return filtreDeLivre({
      libelle: esc(c.libelle), deplie,
      valeurs: montrees.map((v) => ({ texte: esc(v.libelle), ...(v.detail ? { valeur: esc(v.detail) } : {}), tenue: v.presse, attrs: `${gesteDuBouton(v)} aria-pressed="${v.presse}"` })),
      ...(reste > 0 ? { reste: { texte: `+${reste}`, attrs: plier } } : deplie && c.valeurs.length > 2 ? { reste: { texte: MOTS.replier, attrs: plier } } : {}),
    });
  };
  const rangee = (b: Bouton): RangeeDuCompendium => ({ nom: esc(b.libelle), ...(b.detail ? { livre: esc(b.detail) } : {}), choisie: b.presse, attrs: `${gesteDuBouton(b)} aria-pressed="${b.presse}" data-initiale="${esc(initiale(b.libelle))}"` });
  const libelles = (entrees?.valeurs ?? []).map((b) => b.libelle);
  /** Une liste dans l'ordre alphabétique porte son rail ; une table au dé ou une échelle, dans l'ordre imprimé, n'en a pas. */
  const alphabetique = libelles.every((l, i) => i === 0 || libelles[i - 1].localeCompare(l, 'fr') <= 0);
  const lettres = [...new Set(libelles.map(initiale))].sort((x, y) => x.localeCompare(y, 'fr'));
  const liste: ListeDuCompendium = resultats.length
    ? { titre: MOTS.resultats, compte: trouves, filtres: facettes.map(filtre).join(''), groupes: resultats.map((c) => ({ nom: esc(c.libelle), rangees: c.valeurs.map(rangee) })) }
    : {
        titre: esc(entrees?.libelle ?? famille?.libelle ?? ''), compte: entrees?.valeurs.length ?? '', attrs: ouvrir,
        filtres: facettes.map(filtre).join(''),
        rangees: (entrees?.valeurs ?? []).map(rangee),
        ...(alphabetique ? { rail: railDeLettres(lettres.map(esc), esc(initiale(tete?.nom ?? '')), (l) => `data-a="lettre" data-k="${l}"`) } : {}),
      };

  const refus = (z['compendium.etat'] ?? []).map((l) => glose({ texte: esc(l.texte), variante: 'avertissement' })).join('');
  const ligneDe = (e: Entite | undefined, id: string) => e?.elements.find((x) => x.type === 'ligne' && x.id === id);
  const texteDe = (e: Entite | undefined, id: string) => { const l = ligneDe(e, id); return l?.type === 'ligne' ? l.texte : ''; };
  const renvois = entites.filter((e) => e.id.startsWith('renvoi/'));
  const ouvert = renvois.find((e) => e.id === o.onglet) ?? renvois[0];
  const renvoisDe = (e: Entite) => e.elements.filter((x): x is Bouton => x.type === 'bouton');
  const corps = entites.filter((e) => e !== tete && !renvois.includes(e)).map((e) => {
    const texte = e.id === 'prose' ? texteDe(e, 'texte') : '';
    return e.id === 'prose'
      ? proseARenvois(texte, e.elements.flatMap((x) => (x.type === 'bouton' ? [{ texte: x.libelle, attrs: gesteDuBouton(x) }] : [])), d.table)
      : `${rubrique({ texte: esc(e.nom) })}${corpsDeFiche(e.elements)}`;
  }).join('');
  const note = texteDe(ouvert, 'note');
  const fiche: FicheDuCompendium = tete ? {
    nom: esc(tete.nom), genre: esc(texteDe(tete, 'genre')), source: esc(texteDe(tete, 'source')),
    gauche: defile(`${refus}${corpsDeFiche(tete.elements.filter((x) => x.id !== 'genre' && x.id !== 'source'))}${corps}`),
    ...(ouvert ? { renvois: renvoisDeFiche({
      groupes: renvois.map((e) => ({ cle: e.id, rubrique: esc(e.nom), compte: renvoisDe(e).length, attrs: `data-a="renvois" data-k="${esc(e.id)}" aria-pressed="${e === ouvert}"` })),
      ouvert: ouvert.id, legende: note ? `${esc(note)}${separateur()}${MOTS.toutes}` : MOTS.toutes,
      noms: renvoisDe(ouvert).map((x) => ({ nom: renvoi(esc(x.libelle), { attrs: gesteDuBouton(x) }), ...(x.detail ? { note: esc(x.detail) } : {}) })),
    }) } : {}),
  } : { gauche: `${refus}${entrees || resultats.length ? glose({ texte: MOTS.rien, variante: 'consigne' }) : ''}` };

  const compte = (b: Bouton) => (b.detail === null ? undefined : Number(b.detail));
  const categorieDe = (b: Bouton): LigneDeLIndex => ({ nom: esc(b.libelle), ...(b.detail === null ? {} : { compte: compte(b) }), tenue: b.presse, attrs: gesteDuBouton(b) });
  const categoriesDesFamilles = familles.reduce((n, b) => n + (compte(b) ?? 0), 0);
  const index: IndexDuCompendium = {
    titre: MOTS.index,
    ...(filtreDeLIndex ? { filtre: (() => { const f = champDuFormulaire(filtreDeLIndex); return f ? `<form class="fond bois" ${f.attrs}>${f.champ}</form>` : ''; })() } : {}),
    resume: [MOTS.pluriel(familles.length, 'famille'), MOTS.pluriel(categoriesDesFamilles, 'catégorie'), ...(totalDesEntrees ? [`${Number(totalDesEntrees.valeur).toLocaleString('fr')} ${esc(totalDesEntrees.libelle)}`] : [])].join(separateur()),
    familles: familles.map((b) => ({ nom: esc(b.libelle), ...(b.detail === null ? {} : { compte: compte(b) }), choisie: b.presse, attrs: `${gesteDuBouton(b)} aria-pressed="${b.presse}"` })),
    categories: groupes.flatMap((c) => [...(c.id === 'categories' ? [] : [{ rubrique: esc(c.libelle) }]), ...c.valeurs.map(categorieDe)]),
  };
  return ecran({ nom: MOTS.titre, cadres: compendium({ barre, liste, fiche, ...(o.index || (!entrees && !resultats.length && !refus) ? { index } : {}) }) });
}
