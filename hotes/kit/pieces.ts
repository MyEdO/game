/**
 * Les pièces d'éléments du kit (#6916) : ce qu'un panneau de pièces (`panneau-de-pieces`, `pieces.css`) montre des
 * éléments de l'hôte qu'une place lui donne, chacune nommée par la donnée qu'elle montre (un tirage au dé, une option et
 * son gain, un compteur réparti, une Compétence et son Test, un objet d'une dotation, une ligne écrite…). `PIECES` : celles
 * d'une place ; `DETAILS` : celles de la page de l'élément pressé. Le kit ne lit aucune donnée de jeu : il lit les pages
 * des éléments, par leurs ids.
 */
import type { Bouton, Choix, Element, Entite, Fond, Formulaire, Icone, Jauge, Jet, Ligne, Puce } from '../../src/hote/elements';
import {
  choixDeroule,
  designe,
  dessinerLesElements,
  genreDe,
  gesteDuBouton,
  gesteOuRefus,
  jetonsDesReserves,
  mentionDe,
  presse,
  saisie,
  saisieALaPlace,
  type DessinsDeLHote,
} from './elements';
import { caseDeCarac, mesureDesBlessures } from './fiche';
import { cartouche } from './figures';
import { bascule } from './jet';
import { apercuDe, esc, medaillon, moinsPlus, picto, plaque, rond, type Reglage } from './kit';
import { filet, ligneDeListe, mention, puce as puceDeListe, separateur, type GenreDeChose } from './listes';
import { champ } from './saisies';
import { d10, disque, rangDePas, reserves, sceau } from './marques';
import { defile, prose } from './pages';
import { de, etiquette, glose, ligne, nom as nomme, rubrique, sousTitre, titre } from './textes';

/** Les mots qu'une place donne à sa pièce : sa rubrique, sa note, la classe de sa liste ; `ouvre` : le détail
 *  montre le choix de la place. */
export interface MotsDeLaPiece { rubrique?: string; note?: string; classe?: string; ouvre?: boolean }

/** Les mots des pièces que les éléments ne portent pas : le jet d'une Caractéristique réassignée et ce qu'en
 *  prendre un autre fait ; ce qui se prend à un palier de l'espèce, combien, la place encore libre ; un Talent acquis,
 *  les Talents tirés au dé de leur table, l'utilisation d'un tiré ; l'objet choisi d'une dotation, au bagage, les
 *  possessions qu'il compte et la bourse ; les rubriques d'un porteur présenté ; ce que le détail dit tant que rien n'est
 *  choisi. */
const MOTS = {
  jet: 'Le jet', echange: 'en prendre un autre échange les deux', aPalier: 'À', aPalierCompte: 'à', augmentationsA: 'Augmentations à', aChoisir: 'À choisir',
  acquis: 'Acquis', tires: (n: number, de: string) => `${n} Talent${n > 1 ? 's' : ''} au ${de}`, utilisation: 'Utilisation',
  choisi: 'Choisi', auChoix: 'Au choix', possessions: (n: number) => `${n} possession${n > 1 ? 's' : ''}`, bourse: 'bourse',
  competences: 'Compétences', talents: 'Talents', sansDetail: 'Ce que vous choisirez se lit ici.',
};

/** Le paraphe au pied de la page de l'identité. */
const SIGNATURE = '<svg width="120" height="34" viewBox="0 0 120 34" fill="none" stroke="var(--encre-9)" stroke-width="1.300" stroke-linecap="round"><path d="M4 24c8-14 14-18 16-10 2 8-6 14-8 6-1-8 14-14 20-6 4 6 8 8 12 0 3-6 8-6 10 0 2 6 6 6 10-2 3-6 8-8 12-2 3 5 10 6 28-6M10 30c30-4 60-4 96-6"/></svg>';

/** L'ornement au pied d'une page du détail. */
const FILIGRANE = '<svg class="filigrane" width="92" height="92" viewBox="0 0 100 100" fill="none" stroke="rgba(90,58,28,.45)" stroke-width="1"><circle cx="50" cy="30" r="22"/><circle cx="50" cy="70" r="22"/><circle cx="30" cy="50" r="22"/><circle cx="70" cy="50" r="22"/><path d="M50 38l12 12-12 12-12-12z"/></svg>';
/** Le détail sans page : ce que le joueur choisira (`sansDetail`), au filigrane. */
const SANS_DETAIL = () => `${glose({ texte: MOTS.sansDetail, variante: 'consigne' })}${FILIGRANE}`;

/** Le texte d'une puce : sa valeur, sinon son libellé. */
const texteDe = (p: Puce) => p.valeur ?? p.libelle;
/** L'élément de type `type` et d'id `id` parmi `els`. */
const parId = <T extends Element['type']>(els: readonly Element[] | undefined, type: T, id: string) =>
  els?.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);
/** Les puces de `els` dont l'id commence par `prefixe`. */
const pucesDe = (els: readonly Element[] | undefined, prefixe: string) => (els ?? []).filter((e): e is Puce => e.type === 'puce' && e.id.startsWith(prefixe));
/** Les valeurs d'un choix, vides pour un autre élément. */
const valeursDe = (e: Element | undefined): Bouton[] => (e && (e.type === 'choix' || e.type === 'liste') ? e.valeurs : []);
/** La page d'un élément qui en porte une. */
const pageDe = (e: Element | undefined): Entite | undefined => (e && 'page' in e ? e.page : undefined);
/** Chaque élément de la page des éléments `els`, désigné par l'id de l'élément qui la porte et le sien (`<id>/<id>`) :
 *  un objet d'une dotation ou du bagage, qui se presse. */
export const dansLesPages = (els: readonly Element[]): Element[] =>
  els.flatMap((e) => (pageDe(e)?.elements.map((x) => ({ ...x, id: `${e.id}/${x.id}` }) as Element) ?? []));
/** Un compte du kit (`etiquette`) : `or` à tenir, `cire` à corriger, `fer` épuisé. */
const compte = (texte: string, teinte: '' | 'or' | 'cire' | 'fer' = '') => etiquette({ texte, variante: 'compte', teinte });
/** Une valeur d'un choix en étiquette `variante` qui joue son geste : la pressée au laiton, une refusée au fer. */
const pastilleDe = (b: Bouton, variante: 'compte' | 'pastille') => etiquette({ texte: esc(b.libelle), variante, teinte: b.presse ? 'or' : b.refus !== null ? 'fer' : '', attrs: gesteOuRefus(b) });
/** La Caractéristique d'une Compétence, en mention : son abréviation, son aperçu. */
const caracDe = (carac: Puce | undefined) => mention({ genre: 'caracteristique', nom: esc(carac?.libelle ?? ''), apercu: carac?.apercu });
/** Ce qu'il reste à répartir d'une jauge, en compte ; rien quand rien n'est à répartir. */
const reste = (j: Jauge, teinte: 'or' | 'cire') => (j.max ? compte(`${esc(j.libelle)}${separateur()}${j.courant} / ${j.max}`, teinte) : '');
/** La tête d'une liste : sa rubrique à gauche, ce qui se règle à droite. */
const teteDeListe = (gauche: string, droite: string) => `<div class="tete-l">${gauche}${droite}</div>`;
/** Une ligne écrite : le formulaire `f` sous la rubrique `tete`, sa saisie de texte au champ du kit (`champ`), la
 *  plume ; il se joue dès qu'elle est écrite (`data-a="ecrit"`, `brancherLesElements`) ; cernée en saisie (`focus`, ou
 *  le champ tenu). */
const ligneEcrite = (f: Formulaire, tete: string, d: DessinsDeLHote) =>
  `<form class="ligne-ecrite${f.focus ? ' saisi' : ''}" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit" data-au-fil>${tete}${f.champs.map((c) => (c.type === 'saisieTexte'
    ? saisieALaPlace(c, `${champ('', `aria-label="${esc(f.libelle)}" data-texte="${esc(f.libelle)}"`, { valeur: c.valeur, enSaisie: f.focus })}${picto(d.icone('interface/editer'), 16, '', 1.5)}`)
    : saisie(c))).join('')}</form>`;
/** Un choix à la place d'une ligne écrite : sous `tete`, la valeur pressée, puis la liste à choisir (`choixDeroule`) ;
 *  `attente` : ce qu'elle dit tant qu'aucune ne l'est. */
const ligneAChoisir = (c: Choix, tete: string, d: DessinsDeLHote, attente?: string) =>
  `<div class="ligne-ecrite" ${designe(c.type, c.id)}>${tete}${choixDeroule(c, d, { attente })}</div>`;
/** Les dés d'un tirage : un dé par nombre de `valeur`, son chiffre dessus ; sans nombre, le dé d'avant le jet ; `grand`,
 *  jusqu'à deux dés. */
const desDe = (valeur: string | null | undefined, taille?: 'grand') => {
  const nombres = valeur?.match(/\d+/g) ?? [''];
  return `<span class="des-tires">${nombres.map((n) => d10(n, nombres.length > 2 ? undefined : taille)).join('')}</span>`;
};
/** L'id du choix des rangées que le dé en main laisse poser (`choixDeLaRangee`, `src/hote/ecran/ensemble.ts`). */
const RANGEES_DU_DE = 'rangees';
/** Le jet d'une fenêtre qui ne demande que son dé : le seul du `corps`, que nul héros ne porte, encore à lancer, sans autre
 *  choix à ses `gestes` que la rangée où le poser. */
export const deALancer = (corps: readonly Element[], gestes: readonly Element[]): Jet | undefined => {
  const jets = corps.filter((e): e is Jet => e.type === 'jet');
  return jets.length === 1 && jets[0].combattant === null && jets[0].resultat === null
    && gestes.every((e) => e.type === 'bouton' || e.type === 'formulaire' || e.id === RANGEES_DU_DE) ? jets[0] : undefined;
};
/** Le dé en main, à la place de sa valeur : la fenêtre d'un dé à lancer (`deALancer`) et ses gestes `gestes` ; le dé,
 *  sur sa face le chiffre à y écrire quand un formulaire le fixe, son libellé, le geste qui le fixe et celui qui le lance ; dessous, quand `rangees`, la rangée à choisir. Vide pour toute autre fenêtre. MyEdO/game#7883 */
export function deEnMain(corps: readonly Element[], gestes: readonly (Bouton | Choix | Formulaire)[], d: DessinsDeLHote, rangees: boolean): string {
  const jet = deALancer(corps, gestes);
  if (!jet) return '';
  const choix = gestes.filter((e): e is Choix => e.type === 'liste');
  const fixer = gestes.find((e): e is Formulaire => e.type === 'formulaire');
  const lancer = gestes.filter((e): e is Bouton => e.type === 'bouton').map((b) => plaque(esc(b.libelle), gesteOuRefus(b), { taille: 'petite', armee: b.focus, fermee: b.refus !== null })).join('');
  const face = `<div class="de-a-ecrire">${d10('', 'grand')}${fixer ? fixer.champs.map(saisie).join('') : ''}</div>`;
  const tete = rangees && choix.length ? choix.map((c) => choixDeroule(c, d, { libelle: esc(c.libelle) })).join('') : rubrique({ texte: esc(jet.libelle) });
  const corpsDuDe = (geste: string) => `${face}<div class="l">${tete}<div class="gestes-du-de">${geste}${lancer}</div></div>`;
  return fixer
    ? `<form class="de-en-main" ${designe('formulaire', fixer.id)} data-verbe="${esc(fixer.verbe)}">${corpsDuDe(plaque(esc(fixer.libelle), 'data-a="formulaire"', { taille: 'petite', fermee: fixer.refus !== null }))}</form>`
    : `<div class="de-en-main">${corpsDuDe('')}</div>`;
}
/** Un geste qui tire au dé, en petite plaque. */
const plaqueAuDe = (b: Bouton, d: DessinsDeLHote) => plaque(esc(b.libelle), gesteDuBouton(b), { icone: d.icone('navigation/d20'), taille: 'petite', fermee: b.refus !== null, titre: esc(b.refus ?? '') });
/** Les gains d'une page (`gain/<part>`), chacun un compte. */
const gains = (page: Entite | undefined, teinte: '' | 'or' = '') => pucesDe(page?.elements, 'gain/').map((g) => compte(esc(texteDe(g)), teinte)).join('');

/** Le réglage du compteur dont `valeurs` sont les valeurs : − et + vers les voisines de la pressée, chacun fermé sans
 *  elle ou quand elle se refuse. */
function reglageDe(valeurs: readonly Bouton[], d: DessinsDeLHote): Reglage {
  const k = valeurs.findIndex((b) => b.presse);
  const [moins, plus] = [valeurs[k - 1], valeurs[k + 1]];
  return {
    dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') },
    attrsMoins: moins ? gesteDuBouton(moins) : '', attrsPlus: plus ? gesteDuBouton(plus) : '',
    moins: !!moins && moins.refus === null, plus: !!plus && plus.refus === null,
  };
}

/** Les pas d'un compteur, en clous : ce que comptent ses valeurs, de la première à la pressée, sur ce qui sépare la
 *  première de la dernière. */
const pasDuCompteur = (valeurs: readonly Bouton[]) => {
  const n = (b: Bouton | undefined) => Number(b?.libelle ?? valeurs[0]?.libelle) - Number(valeurs[0]?.libelle);
  return rangDePas({ pleins: n(valeurs.find((b) => b.presse)), total: n(valeurs[valeurs.length - 1]), forme: 'clous' });
};

/** Une option d'un choix en ligne cochée : le nom de sa page et sa spécialisation (`nomPrecise`), sinon son libellé ; ses
 *  gains (au laiton, la choisie) quand `avecGains`, sinon sa plage au dé de la table qui la tire (`plage`) ; `ouvre`, l'id du choix dont elle montre
 *  le détail en se choisissant (`data-ouvre`). */
const optionDe = (b: Bouton, d: DessinsDeLHote, { avecGains = true, ouvre = '' } = {}) => {
  const cle = esc(b.page?.nom ?? b.libelle);
  const plage = parId(b.page?.elements, 'puce', 'plage');
  return ligneDeListe({ marque: puceDeListe(b.presse ? d.icone('interface/fait') : undefined), nom: b.page ? nomPrecise(b.page) : cle, cle,
    fin: avecGains ? gains(b.page, b.presse ? 'or' : '') : plage ? `<em class="chiffres">${esc(texteDe(plage))}</em>` : '', choisie: b.presse, refus: b.refus, attrs: gesteDuBouton(b) + (ouvre && ` data-ouvre="${esc(ouvre)}"`) });
};

/** Une ligne d'un compteur réparti : la Caractéristique qu'il règle, son nom, ses pas (la pressée sur la dernière), son
 *  réglage, la valeur qu'il fait. */
const ligneDuCompteur = (c: Element, d: DessinsDeLHote) => {
  const page = pageDe(c);
  const valeurs = valeursDe(c);
  const carac = parId(page?.elements, 'puce', 'carac');
  const valeur = parId(page?.elements, 'puce', 'valeur');
  const n = esc(page?.nom ?? '');
  return ligneDeListe({ marque: carac ? caracDe(carac) : '', nom: n, cle: n,
    fin: `${pasDuCompteur(valeurs)}${moinsPlus('', reglageDe(valeurs, d))}<span class="val">${valeur ? esc(texteDe(valeur)) : ''}</span>` });
};

/** Le nom d'une page (une Compétence, un Talent) en ligne ou en carte : son nom nu, sa spécialisation en petit. */
const nomPrecise = (page: Entite | undefined) => {
  const precision = parId(page?.elements, 'puce', 'specialisation');
  return `${esc(page?.nom ?? '')}${precision ? ` <small>(${esc(precision.libelle)})</small>` : ''}`;
};
/** Les jauges des paliers de l'espèce d'une page (`palier/<n>`), du plus fort. */
const jaugesDesPaliers = (page: Entite | undefined) => (page?.elements ?? []).filter((e): e is Jauge => e.type === 'jauge' && e.id.startsWith('palier/'));
/** Un compte d'un palier de l'espèce : ce qui en est pris sur son quota, épuisé au fer, à tenir au laiton. */
const compteDuPalier = (j: Jauge) => compte(`${MOTS.aPalier} ${esc(j.libelle)}${separateur()}${j.courant} / ${j.max}`, j.courant === j.max ? 'fer' : 'or');
/** Les points d'espèce d'une Compétence de carrière, à la cire, leur place tenue sans eux. */
const pointsDEspece = (p: Puce | undefined) => `<span class="race${p ? '' : ' sans'}">${compte(p ? esc(p.libelle) : '+0', 'cire')}</span>`;

/** L'aperçu de la chose qu'un élément nomme ou règle (`Puce.apercu`, `Bouton.apercu`, `Choix.apercu`). */
const apercuDeLElement = (e: Element | undefined) => (e && (e.type === 'puce' || e.type === 'bouton' || e.type === 'choix' || e.type === 'liste') ? e.apercu : undefined);

/** Une ligne d'une Compétence de race : sa Caractéristique, son nom, chaque palier en pastille (le pris au laiton, un
 *  palier épuisé au fer), son aperçu ; elle se presse, la pressée choisie. */
const ligneDuPalier = (c: Element, _d: DessinsDeLHote, pressee: string | undefined) => {
  const page = pageDe(c);
  const carac = parId(page?.elements, 'puce', 'carac');
  const precision = parId(page?.elements, 'puce', 'specialisation');
  return ligneDeListe({ marque: caracDe(carac), nom: nomPrecise(page), cle: `${esc(page?.nom ?? '')} ${esc(precision?.libelle ?? '')}`, apercu: apercuDeLElement(c), choisie: c.id === pressee, attrs: presse(c, c.id === pressee),
    fin: `<div class="paliers">${valeursDe(c).map((b) => pastilleDe(b, 'compte')).join('')}</div>` });
};

/** Une ligne d'une Compétence de carrière : sa Caractéristique, son nom, ses points d'espèce, ses pas, son réglage, son
 *  Test, son aperçu ; elle se presse, la pressée choisie. */
const ligneDeLaCompetence = (c: Element, d: DessinsDeLHote, pressee: string | undefined) => {
  const page = pageDe(c);
  const valeurs = valeursDe(c);
  const [carac, espece, test] = ['carac', 'espece', 'test'].map((id) => parId(page?.elements, 'puce', id));
  return ligneDeListe({ marque: caracDe(carac), nom: nomPrecise(page), cle: esc(page?.nom ?? ''), apercu: apercuDeLElement(c), choisie: c.id === pressee, attrs: presse(c, c.id === pressee),
    fin: `${pointsDEspece(espece)}${pasDuCompteur(valeurs)}${moinsPlus('', reglageDe(valeurs, d))}<span class="val">${esc(test?.valeur ?? '')}</span>` });
};

/** La liste des Compétences d'une page sous sa rubrique et la plaque de son geste ; chaque Compétence en ligne
 *  (`ligne`), ce qui n'en est pas une rendu par le kit. */
const listeDesCompetences = (ligne: typeof ligneDuPalier) => (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote, pressee: string | undefined) => {
  const geste = els.find((e): e is Bouton => e.type === 'bouton');
  const lignes = els.filter((e) => e !== geste).map((e) => (parId(pageDe(e)?.elements, 'puce', 'carac') ? ligne(e, d, pressee) : dessinerLesElements([e], d))).join('');
  return `${teteDeListe(rubrique({ texte: esc(p.rubrique ?? '') }), geste ? plaque(esc(geste.libelle), gesteDuBouton(geste), { taille: 'petite' }) : '')}${defile(lignes, { classe: 'lignes', liste: true })}`;
};

/** La page de l'élément pressé parmi `els`, le premier sinon. */
const pageDuPresse = (els: readonly Element[], pressee: string | undefined) => pageDe(els.find((e) => e.id === pressee) ?? els[0]);

/** Chaque option des choix `els` en ligne, sous la rubrique, la note de la page du premier et celle de la place ; `ouverte` :
 *  ce qui prend la case de la choisie. */
const optionsEnLigne = (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote, ouverte = '') => {
  const niveau = parId(pageDe(els[0])?.elements, 'ligne', 'note');
  const options = els.flatMap((e) => valeursDe(e).map((b) => (b.presse && ouverte ? ouverte : optionDe(b, d, { ouvre: p.ouvre ? e.id : '' }))));
  return !options.length ? '' : `${rubrique({ texte: `${esc(p.rubrique ?? '')}${niveau ? `${separateur()}${esc(niveau.texte)}` : ''}`, note: esc(p.note ?? '') })}<div class="${p.classe ?? ''}">${options.join('')}</div>`;
};

/** Les cases d'une rangée d'options (`trois`). */
const CASES = 3;

/** Les pièces d'une place, chacune sur les éléments `els` que la place prend, les mots `p` de la place, l'id de
 *  l'élément pressé et le porteur de l'écran. */
export const PIECES = {
  /** Chaque option de ses choix en ligne, sous la rubrique de la place et la note de la page du premier (son niveau), la
   *  note de la place, dans sa liste (`classe`). */
  options: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) => optionsEnLigne(els, p, d),
  /** Les emplacements d'une dotation : le premier en options (`options`) quand la rangée les tient, la choisie devenue la
   *  liste à choisir de ce qu'elle ouvre (un choix dont l'id prolonge le sien) ; sinon chacun sa liste à choisir, qui dit ce
   *  qu'elle attend. */
  emplacements: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) => {
    const [premier, ...suite] = els.filter((e): e is Choix => e.type === 'choix' || e.type === 'liste');
    if (!premier) return '';
    const liste = (c: Choix) => ligneAChoisir(c, '', d, c.valeurs.length > CASES ? c.libelle : c.valeurs.map((v) => v.libelle).join(' ou '));
    if (premier.valeurs.length + Math.max(0, suite.length - 1) > CASES || suite.some((c) => !c.id.startsWith(`${premier.id}.`))) {
      return `<div class="deux">${[premier, ...suite].map(liste).join('')}</div>`;
    }
    return optionsEnLigne([premier], p, d, suite.map(liste).join(''));
  },
  /** Le tirage : le dé d'avant le jet, la rubrique, le geste qui tire et son gain ; sans lui, ce qu'il reste à répartir des
   *  éléments qui se règlent et leurs bornes. */
  tirage: (els: readonly Element[], p: MotsDeLaPiece, _d: DessinsDeLHote) => {
    const tirer = els.find((e): e is Bouton => e.type === 'bouton');
    const pages = els.map(pageDe);
    const reparti = pages.map((x) => parId(x?.elements, 'jauge', 'reste')).find((j) => j);
    const bornes = pages.map((x) => parId(x?.elements, 'ligne', 'bornes')).find((l) => l);
    if (tirer) {
      return `<div class="tirage-c">${desDe(null)}<div class="l">${rubrique({ texte: esc(p.rubrique ?? ''), note: esc(p.note ?? '') })}</div>${plaque(esc(tirer.page?.nom ?? tirer.libelle), gesteDuBouton(tirer), { prix: pucesDe(tirer.page?.elements, 'gain/').map((g) => esc(texteDe(g))).join(' '), taille: 'petite', aLaLigne: true, fermee: tirer.refus !== null, titre: esc(tirer.refus ?? '') })}</div>`;
    }
    return reparti ? `<div class="tirage-c">${reste(reparti, reparti.courant ? 'cire' : 'or')}${bornes ? glose({ texte: esc(bornes.texte) }) : ''}</div>` : '';
  },
  /** Une répartition : sa rubrique et la note de ses compteurs, ce qu'il en reste ; chaque compteur en ligne. */
  repartition: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) => {
    const page = pageDe(els[0]);
    const reparti = parId(page?.elements, 'jauge', 'reste');
    const note = parId(page?.elements, 'ligne', 'note');
    return `${teteDeListe(rubrique({ texte: esc(p.rubrique ?? ''), note: note ? esc(note.texte) : '' }), reparti ? reste(reparti, 'or') : '')}<div class="lignes">${els.map((c) => ligneDuCompteur(c, d)).join('')}</div>`;
  },
  /** Chaque Talent acquis en ligne cochée, en deux colonnes, sous la rubrique de la place. */
  acquis: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) =>
    `${rubrique({ texte: esc(p.rubrique ?? '') })}<div class="deux">${els.map((e) => ligneDeListe({ marque: rond(d.icone('interface/fait'), 'Fait', '', 'menu', { arme: true, marque: true }), nom: nomPrecise(pageDe(e)), cle: esc(pageDe(e)?.nom ?? ''), apercu: e.type === 'puce' ? e.apercu : undefined, fin: `<span class="raison">${MOTS.acquis}</span>` })).join('')}</div>`,
  /** Les Talents tirés, sous leur compte au dé de leur table : chacun son jet au dé, son nom, son état, son
   *  utilisation (à la cire tant qu'elle reste à préciser) et sa relance ; chacun se presse, ce qui ouvre son détail ;
   *  avant le dé, le geste qui les tire ; à leur suite, ce qu'aucun tiré n'apparie (l'utilisation d'un Talent octroyé). */
  tires: (els: readonly Element[], _p: MotsDeLaPiece, d: DessinsDeLHote, pressee: string | undefined) => {
    const tires = els.filter((e): e is Puce => e.type === 'puce');
    if (!tires.length) return dessinerLesElements(els, d);
    const suites = new Set(tires.flatMap((t) => ['relance', 'utilisation'].map((prefixe) => `${prefixe}/${t.id.slice('tire/'.length)}`)));
    const restes = els.filter((e) => e.type !== 'puce' && !suites.has(e.id));
    const tire = (t: Puce) => {
      const page = pageDe(t);
      const suite = (prefixe: string) => els.find((e) => e.id === `${prefixe}/${t.id.slice('tire/'.length)}`);
      const relance = suite('relance');
      const utilisation = suite('utilisation');
      const aPreciser = !!utilisation && !valeursDe(utilisation).some((b) => b.presse);
      return `<div class="tire" ${presse(t, t.id === pressee)}>${desDe(parId(page?.elements, 'puce', 'de')?.valeur)}${ligneDeListe({ nom: nomPrecise(page), cle: esc(page?.nom ?? ''), precision: t.valeur ? esc(t.valeur) : '', choisie: t.id === pressee, apercu: t.apercu,
        fin: `${utilisation ? etiquette({ texte: `${MOTS.utilisation} ${picto(d.icone('interface/chevron-droit'), 12, '', 2)}`, variante: 'pastille', teinte: aPreciser ? 'cire' : '' }) : ''}${relance?.type === 'bouton' ? plaque(esc(relance.libelle), gesteDuBouton(relance), { taille: 'petite' }) : ''}` })}</div>`;
    };
    return `${rubrique({ texte: MOTS.tires(tires.length, esc(parId(pageDe(tires[0])?.elements, 'puce', 'de')?.libelle ?? '')) })}${tires.map(tire).join('')}${restes.length ? dessinerLesElements(restes, d) : ''}`;
  },
  /** La bourse tombée : ses dés, son libellé, la somme, le Statut et sa formule ; avant elle, le tirage. */
  bourse: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) => {
    const jet = els.find((e): e is Jet => e.type === 'jet');
    if (!jet) return PIECES.tirage(els, p, d);
    const [du, statut] = ['de', 'statut'].map((id) => parId(jet.page?.elements, 'puce', id));
    const formule = parId(jet.page?.elements, 'ligne', 'formule');
    return `<div class="tirage">${desDe(du?.valeur, 'grand')}<div class="col">${rubrique({ texte: esc(jet.libelle) })}<span class="somme chiffres">${esc(jet.resultat ?? '')}</span>${statut ? rubrique({ texte: `${esc(statut.libelle)}${separateur()}${esc(statut.valeur ?? '')}`, note: esc(formule?.texte ?? '') }) : ''}</div></div>`;
  },
  /** Chaque dotation de la place : son origine, chaque objet en ligne (son nom, sa spécialisation, sa note ; l'option choisie d'un choix,
   *  « Choisi »), son aperçu ; chacun se presse (`dansLesPages`), ce qui ouvre son détail, le pressé choisi. */
  dotations: (els: readonly Element[], _p: MotsDeLaPiece, _d: DessinsDeLHote, pressee: string | undefined) => {
    const dot = (o: Element) => ligneDeListe({ nom: nomPrecise(pageDe(o)), cle: `dotation ${esc(pageDe(o)?.nom ?? '')}`, apercu: apercuDeLElement(o), choisie: o.id === pressee, attrs: presse(o, o.id === pressee),
      fin: noteDeLObjet(o, MOTS.choisi) ? `<span class="raison">${noteDeLObjet(o, MOTS.choisi)}</span>` : '' });
    return els.map((e) => `${rubrique({ texte: esc(pageDe(e)?.nom ?? '') })}${defile(dansLesPages([e]).map(dot).join(''), { classe: 'lignes', liste: true })}`).join('');
  },
  /** Le sexe, chaque valeur en plaque, la tenue armée ; sous la rubrique et la note de la place, les gestes qui tirent le
   *  nom et sa ligne écrite. */
  nom: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) => {
    const sexe = els.find((e): e is Choix => e.type === 'choix');
    const nom = els.find((e): e is Formulaire => e.type === 'formulaire');
    const tirages = els.filter((e): e is Bouton => e.type === 'bouton').map((b) => plaqueAuDe(b, d)).join('');
    return `${sexe ? teteDeListe(rubrique({ texte: esc(sexe.libelle) }), `<div class="plaques">${sexe.valeurs.map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { armee: b.presse, taille: 'petite' })).join('')}</div>`) : ''}
      ${teteDeListe(rubrique({ texte: esc(p.rubrique ?? ''), note: esc(p.note ?? '') }), tirages)}${nom ? ligneEcrite(nom, '', d) : ''}`;
  },
  /** Sous la rubrique de la place, et sa note quand un dé le tire, le geste qui tire le physique ; chaque trait tiré, son jet au dé, son
   *  nom et le dé de sa table, sa valeur. */
  physique: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) => {
    const tirer = els.find((e): e is Bouton => e.type === 'bouton');
    const trait = (x: Puce) => {
      const du = parId(x.page?.elements, 'puce', 'de');
      return `<div class="mesure">${desDe(du?.valeur)}${ligne({ libelle: `${esc(x.libelle)} ${glose({ texte: esc(du?.libelle ?? '') })}`, valeur: esc(x.valeur ?? ''), variante: 'empilee' })}</div>`;
    };
    const traits = els.filter((e): e is Puce => e.type === 'puce');
    const seTire = tirer !== undefined || traits.some((x) => parId(x.page?.elements, 'puce', 'de') !== undefined);
    return `${teteDeListe(rubrique({ texte: esc(p.rubrique ?? ''), note: seTire ? esc(p.note ?? '') : '' }), tirer ? plaqueAuDe(tirer, d) : '')}
        <div class="physique">${traits.map(trait).join('')}</div>`;
  },
  /** Le porteur présenté : son portrait, son nom, son espèce, sa carrière et sa classe, son
   *  physique ; ses Blessures ; ses réserves ; son signe, son Statut, sa bourse. */
  presentation: (_els: readonly Element[], _p: MotsDeLaPiece, d: DessinsDeLHote, _pressee: string | undefined, porteur?: Entite) => {
    const h = porteur?.elements;
    const [espece, carriere, classe] = ['espece', 'carriere', 'classe'].map((id) => parId(h, 'puce', id));
    const blessures = parId(h, 'jauge', 'blessures');
    const faits = (ids: readonly string[]) => ids.flatMap((id) => parId(h, 'puce', id) ?? []).map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('');
    return `<div class="tete">${d.portrait(porteur?.id ?? '', 'affiche')}<div class="q">${nomme({ texte: esc(porteur?.nom ?? ''), taille: 'grand', cle: 'nom' })}<div class="l">${esc(espece?.libelle ?? '')}</div><div class="l">${[carriere, classe].flatMap((x) => (x ? [esc(x.libelle)] : [])).join(separateur())}</div>
        <div class="faits">${faits(['age', 'taille', 'yeux', 'cheveux'])}</div></div></div>
      ${blessures ? mesureDesBlessures(blessures.courant, blessures.max) : ''}
      ${filet({ fondu: true, losange: true })}${reserves(jetonsDesReserves(pucesDe(h, 'reserve/'), d), 'grand')}${filet({ fondu: true, losange: true })}
      <div class="faits trois">${faits(['signe', 'statut', 'bourse'])}</div>`;
  },
  /** Ce qui s'écrit au pied de la présentation, sous son nom. */
  ecrit: (els: readonly Element[]) => els.filter((e): e is Puce => e.type === 'puce').map((e) => `${rubrique({ texte: esc(e.libelle) })}<div class="motivation" data-texte="${esc(e.id)}">${esc(e.valeur ?? '')}</div>`).join(''),
  /** Les éléments rendus par le kit (`dessinerLesElements`). */
  elements: (els: readonly Element[], _p: MotsDeLaPiece, d: DessinsDeLHote) => dessinerLesElements(els, d),
  /** Un jet tombé : son résultat au dé, en grand, son libellé et la note de la place, l'option pressée des choix et ses
   *  gains, sans choix ce qu'il a tiré (son détail) et le gain de la place, coché tant qu'il le vaut, la note de sa
   *  page ; avant lui, le tirage. */
  jet: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) => {
    const jet = els.find((e): e is Jet => e.type === 'jet');
    if (!jet) return PIECES.tirage(els, p, d);
    const garde = els.flatMap(valeursDe).find((b) => b.presse);
    const note = parId(jet.page?.elements, 'ligne', 'note');
    const gain = pucesDe(els, '').map((g) => compte(esc(texteDe(g)), 'or')).join('');
    const tire = !garde && jet.detail ? ligneDeListe({ marque: puceDeListe(gain ? d.icone('interface/fait') : undefined), nom: esc(jet.detail), cle: 'tiré au dé', fin: gain, choisie: !!gain }) : '';
    return `<div class="tirage">${desDe(jet.resultat, 'grand')}<div class="col">${rubrique({ texte: esc(jet.libelle), note: esc(p.note ?? '') })}
        ${garde ? optionDe(garde, d) : tire}${note ? glose({ texte: esc(note.texte) }) : ''}</div></div>`;
  },
  /** Des jets tombés qui offrent plusieurs tirées : leurs dés, chacun son résultat, et leur libellé ; dessous, chaque
   *  tirée en pastille (la choisie au laiton) et les gestes d'après le premier, puis le premier geste, qui relance, en
   *  plaque ; avant eux, le tirage. */
  tirees: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) => {
    const jet = els.find((e): e is Jet => e.type === 'jet');
    if (!jet) return PIECES.tirage(els, p, d);
    const [relance, ...suites] = els.filter((e): e is Bouton => e.type === 'bouton');
    return `<div class="tirage-c">${desDe(jet.resultat)}<div class="l">${rubrique({ texte: esc(jet.libelle) })}</div></div>
      <div class="tirees"><div class="pills">${[...els.flatMap(valeursDe), ...suites].map((b) => pastilleDe(b, 'pastille')).join('')}</div>${relance ? plaque(esc(relance.libelle), gesteDuBouton(relance), { taille: 'petite', aLaLigne: true, fermee: relance.refus !== null, titre: esc(relance.refus ?? '') }) : ''}</div>`;
  },
  /** Chaque geste qui s'allume ou s'éteint, en bascule. */
  bascules: (els: readonly Element[]) =>
    `<div class="bascules">${els.filter((e): e is Bouton => e.type === 'bouton').map((b) => bascule(esc(b.libelle), b.presse, gesteDuBouton(b))).join('')}</div>`,
  /** Chaque choix en liste défilante de ses options, sur une colonne, sans leurs gains, chacune à sa plage, sous la
   *  tête que fait la rubrique de la place, sinon le libellé du choix. */
  liste: (els: readonly Element[], p: MotsDeLaPiece, d: DessinsDeLHote) =>
    els.filter((e): e is Choix => e.type === 'choix' || e.type === 'liste').map((c) =>
      `${teteDeListe(rubrique({ texte: esc(p.rubrique ?? c.libelle) }), '')}${defile(c.valeurs.map((b) => optionDe(b, d, { avecGains: false })).join(''), { classe: 'lignes', liste: true })}`).join(''),
  /** Les Compétences de race en ligne, leurs paliers en pastilles. */
  paliers: listeDesCompetences(ligneDuPalier),
  /** Les Compétences de carrière en ligne, chacune réglée. */
  competences: listeDesCompetences(ligneDeLaCompetence),
  /** Ce qui est pris de chaque palier de l'espèce, en comptes. */
  comptes: (els: readonly Element[]) => `<div class="comptes">${jaugesDesPaliers(pageDe(els[0])).map(compteDuPalier).join('')}</div>`,
  /** Ce qu'il reste à répartir de la Compétence pressée et son plafond ; le palier de l'espèce hors du barème. */
  bareme: (els: readonly Element[], _p: MotsDeLaPiece, _d: DessinsDeLHote, pressee: string | undefined) => {
    const page = pageDuPresse(els, pressee);
    const reparti = parId(page?.elements, 'jauge', 'reste');
    const plafond = parId(page?.elements, 'ligne', 'plafond');
    const hors = parId(page?.elements, 'puce', 'horsDuPlafond');
    return `<div class="comptes">${reparti ? reste(reparti, 'or') : ''}${plafond ? glose({ texte: esc(plafond.texte) }) : ''}</div>${hors ? `<div class="comptes">${pointsDEspece(hors)}${glose({ texte: esc(hors.valeur ?? '') })}</div>` : ''}`;
  },
  /** Sous le filet, chaque table que la page d'un jet porte : son dé d'avant le jet, son libellé et la note de sa page, chaque
   *  valeur en pastille à sa plage, la pressée au laiton. */
  tables: (els: readonly Element[], _p: MotsDeLaPiece) => els.flatMap((e) => (e.type === 'jet' ? e.page?.elements ?? [] : [])).filter((e): e is Choix => e.type === 'choix').map((c) => {
    const note = parId(c.page?.elements, 'ligne', 'note');
    const pastille = (b: Bouton) => etiquette({ texte: `<b class="chiffres">${esc(parId(b.page?.elements, 'puce', 'plage')?.valeur ?? '')}</b>${esc(b.page?.nom ?? b.libelle)}`, variante: 'pastille', teinte: b.presse ? 'or' : '' });
    return `${filet({ fondu: true, losange: true })}<div class="variante">${desDe(null)}${rubrique({ texte: esc(c.libelle), note: note ? esc(note.texte) : '' })}<div class="pills">${c.valeurs.map(pastille).join('')}</div></div>`;
  }).join(''),
};

/** Le genre des choses que cite une part de la page d'une entité, par son id, quand leurs ids ne le disent pas. */
const GENRE_DE_LA_PART: Record<string, GenreDeChose> = { profil: 'caracteristique', competences: 'competence', talents: 'talent' };

/** La note d'un objet d'une dotation ou du bagage : sa valeur, ou `choisi` pour l'option pressée d'un choix. */
const noteDeLObjet = (o: Element, choisi: string) => (o.type === 'bouton' ? (o.presse ? choisi : '') : o.type === 'puce' ? esc(o.valeur ?? '') : '');

/** Une case du profil (`caseDeCarac`) : l'abréviation, ce qui la porte (son origine, ses Points, son dé), sa valeur (celle
 *  de sa page, sinon la sienne, « – » avant ses dés), le réglage de ses Points, l'aperçu de sa valeur, sinon le sien ; `sePresse` : elle se
 *  presse, la pressée cernée. */
const caseDe = (e: Element, pressee: Element | undefined, d: DessinsDeLHote, sePresse = false) => {
  const els = pageDe(e)?.elements;
  const [origine, points, du] = ['origine', 'points', 'de'].map((id) => parId(els, 'puce', id));
  const porte = origine ? `<span class="pts"><span>${esc(origine.libelle)}</span></span>` : points ? `<span class="pts nb">${esc(texteDe(points))}</span>` : du ? `<span class="pts de">${desDe(texteDe(du))}</span>` : '';
  const valeur = parId(els, 'puce', 'valeur') ?? (e.type === 'puce' ? e : undefined);
  return caseDeCarac({ abr: 'libelle' in e ? e.libelle : '', sur: porte, valeur: esc(valeur?.valeur ?? '–'), sous: points ? moinsPlus('', reglageDe(valeursDe(e), d)) : '', marquee: e === pressee, apercu: valeur?.apercu ?? (e.type === 'puce' ? e.apercu : undefined), ...(sePresse ? { attrs: presse(e, e === pressee) } : {}) });
};
/** La prose d'une page du détail (`prose`), ses lignes `textes` au rôle `cle` : elle défile dans la hauteur que la page
 *  lui laisse, ses tables lues par l'hôte (`d.table`) ; `classe` : `pied`, au pied de la page. */
const proseDeLaPage = (textes: readonly Ligne[], cle: string, d: DessinsDeLHote, classe = '') =>
  (textes.length ? defile(prose(textes.map((l) => l.texte), cle, { table: d.table }), { classe: `proses${classe ? ` ${classe}` : ''}`, liste: true }) : '');
/** Le profil en cases, six par rang. */
const profilEnCases = (cases: string) => `<div class="profil-en-cases">${cases}</div>`;

/** Les pièces du détail, chacune sur les éléments `els` qu'il ouvre, le pressé, le titre que la place nomme, le porteur
 *  de l'écran et les éléments ouverts avec le pressé (`avec`). */
export const DETAILS = {
  /** Les paliers de l'espèce : le titre de la page et chaque quota ; sous chaque palier, chaque Compétence prise en ligne
   *  (sa Caractéristique, son nom, ce qui fait son Test, son Test), chaque place encore libre ; le filigrane. */
  paliers: (els: readonly Element[], _pressee: Element | undefined, _d: DessinsDeLHote, titreDeLaPage = '') => {
    const jauges = jaugesDesPaliers(pageDe(els[0]));
    const prise = (e: Element, palier: Jauge) => {
      const page = pageDe(e);
      const [carac, test] = ['carac', 'test'].map((id) => parId(page?.elements, 'puce', id));
      return ligneDeListe({ marque: caracDe(carac), nom: nomPrecise(page), cle: `prise ${esc(page?.nom ?? '')}`, precision: `${esc(carac?.libelle ?? '')} ${esc(carac?.valeur ?? '')} ${esc(palier.libelle)}`, fin: `<span class="val">${esc(test?.valeur ?? '')}</span>` });
    };
    const groupe = (j: Jauge) => {
      const prises = els.filter((e) => valeursDe(e).some((b) => b.presse && b.page?.id === j.id));
      return `${rubrique({ texte: `${MOTS.augmentationsA} ${esc(j.libelle)}` })}<div class="lignes">${prises.map((e) => prise(e, j)).join('')}${ligneDeListe({ marque: puceDeListe(), nom: MOTS.aChoisir }).repeat(Math.max(0, j.max - prises.length))}</div>`;
    };
    return `${titre({ texte: esc(titreDeLaPage), cle: 'titre de page' })}${sousTitre({ texte: jauges.map((j) => `${j.max} ${MOTS.aPalierCompte} ${esc(j.libelle)}`).join(separateur()) })}${filet({ fondu: true, losange: true })}${jauges.map(groupe).join('')}${FILIGRANE}`;
  },
  /** Une Compétence : son nom, sa spécialisation et sa Caractéristique ; son Test et ce qui le fait ; la spécialisation
   *  à trancher ouverte avec elle (`avec`), chaque valeur en pastille qui se joue, sinon ses spécialisations, la retenue
   *  au laiton ; sa description, un paragraphe par ligne. */
  competence: (_els: readonly Element[], pressee: Element | undefined, d: DessinsDeLHote, _titre = '', _porteur?: Entite, avec: readonly Element[] = []) => {
    const page = pageDe(pressee);
    const [carac, precision, test] = ['carac', 'specialisation', 'test'].map((id) => parId(page?.elements, 'puce', id));
    const specialisations = page?.elements.find((e): e is Choix => e.type === 'choix' && e.id === 'specialisations');
    const aTrancher = avec.find((e): e is Choix => e.type === 'choix' || e.type === 'liste');
    const textes = (page?.elements ?? []).filter((e): e is Ligne => e.type === 'ligne' && e.id.startsWith('texte/'));
    return `${titre({ texte: esc(page?.nom ?? ''), cle: 'titre de page' })}${sousTitre({ texte: `${precision ? `${esc(precision.libelle)}${separateur()}` : ''}${esc(carac?.detail ?? '')}` })}${filet({ fondu: true, losange: true })}
        <div class="test">${disque(Number(test?.valeur), { taille: 'grand' })}<div>${rubrique({ texte: esc(test?.libelle ?? '') })}<b>${esc(parId(page?.elements, 'ligne', 'sous')?.texte ?? '')}</b></div></div>
        ${aTrancher ? `${rubrique({ texte: esc(aTrancher.libelle) })}<div class="pills">${aTrancher.valeurs.map((b) => pastilleDe(b, 'pastille')).join('')}</div>`
    : specialisations ? `${rubrique({ texte: esc(specialisations.libelle) })}<div class="pills">${specialisations.valeurs.map((b) => etiquette({ texte: esc(b.libelle), variante: 'pastille', teinte: b.presse ? 'or' : '' })).join('')}</div>` : ''}
        ${proseDeLaPage(textes, 'texte de la compétence', d)}`;
  },
  /** Un Talent, l'option choisie du pressé ou le pressé lui-même : son pictogramme au médaillon, son nom, la note de sa
   *  page ; ses faits (Maxi, tenu sur sa ligne, et Tests) sous le filet ; chaque choix ouvert avec lui, l'un sous l'autre (`avec` : les sorts
   *  qu'il inclut, son utilisation, son échange), ce qu'il en reste et chaque valeur en pastille, qui se joue ; sa description,
   *  au pied après eux, le filigrane sans eux ; sans page, ce que le joueur choisira (`SANS_DETAIL`), comme l'entité. */
  talent: (_els: readonly Element[], pressee: Element | undefined, d: DessinsDeLHote, _titre = '', _porteur?: Entite, avec: readonly Element[] = []) => {
    const talent = valeursDe(pressee).find((b) => b.presse);
    const page = talent?.page ?? (pressee?.type === 'puce' ? pressee.page : undefined);
    if (!page) return SANS_DETAIL();
    const faits = ['maxi', 'tests'].flatMap((id) => parId(page.elements, 'puce', id) ?? []);
    const ouvertAvec = (e: Element) => {
      const reparti = parId(pageDe(e)?.elements, 'jauge', 'reste');
      return 'libelle' in e ? `${teteDeListe(rubrique({ texte: esc(e.libelle) }), reparti ? reste(reparti, 'or') : '')}<div class="pills mineurs bulles-a-droite">${valeursDe(e).map((b) => pastilleDe(b, 'pastille')).join('')}</div>` : '';
    };
    const textes = page.elements.filter((e): e is Ligne => e.type === 'ligne' && e.id.startsWith('texte/'));
    return `${talent?.icone ? medaillon(d.icone(talent.icone), { taille: 'grand' }) : ''}${titre({ texte: esc(page.nom), cle: 'titre de page' })}${sousTitre({ texte: esc(parId(page.elements, 'ligne', 'note')?.texte ?? '') })}
        ${faits.length ? `${filet({ fondu: true, losange: true })}<div class="faits${faits[0].id === 'maxi' ? ' tenu' : ''}">${faits.map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('')}</div>` : ''}
        ${avec.map(ouvertAvec).join('')}
        ${proseDeLaPage(textes, 'texte du talent', d, avec.length ? 'pied' : '')}${avec.length ? '' : FILIGRANE}`;
  },
  /** Le bagage : son nom, ce qu'il compte et la bourse tombée ; chaque objet à sa vignette (le fond de sa page, sinon son icône), son nom,
   *  sa note, son aperçu, l'objet montré cerné ; chacun se presse (`dansLesPages`) ; l'objet montré, le pressé (un objet
   *  du bagage ou d'une dotation), sinon l'option pressée d'un choix : son pictogramme, son nom, ce qu'il est (la ligne
   *  `sous` de sa page, sinon la nature de son aperçu), son prix. */
  bagage: (els: readonly Element[], pressee: Element | undefined, d: DessinsDeLHote) => {
    const bagage = els.find((e) => e.type === 'puce');
    const page = pageDe(bagage);
    const jet = els.find((e): e is Jet => e.type === 'jet');
    const objets = bagage ? dansLesPages([bagage]) : [];
    const montre = pressee && !els.includes(pressee) ? pressee : objets.find((e) => e.type === 'bouton' && e.presse);
    const imageDe = (o: Element) => pageDe(o)?.elements.find((e): e is Fond | Icone => e.type === 'fond' || e.type === 'icone');
    const objet = (o: Element) => {
      const image = imageDe(o);
      const note = noteDeLObjet(o, MOTS.auChoix);
      return `<div class="objet${o.id === montre?.id ? ' choisi' : ''}" ${presse(o, o.id === montre?.id)}${apercuDe(apercuDeLElement(o))}><div class="img laiton"><div>${image?.type === 'fond' ? d.fond(image.fond) : image ? picto(d.icone(image.icone), 52) : ''}</div></div><b>${esc(pageDe(o)?.nom ?? '')}</b>${note ? `<i>${note}</i>` : ''}</div>`;
    };
    const image = montre && imageDe(montre);
    const icone = montre && 'icone' in montre && montre.icone ? montre.icone : image?.type === 'icone' ? image.icone : 'objet/divers';
    const sous = parId(pageDe(montre)?.elements, 'ligne', 'sous')?.texte ?? apercuDeLElement(montre)?.nature ?? '';
    return `${titre({ texte: esc(page?.nom ?? ''), cle: 'titre de page' })}${sousTitre({ texte: `${MOTS.possessions(objets.length)}${jet ? `${separateur()}${MOTS.bourse} ${esc(jet.resultat ?? '')}` : ''}` })}${filet({ fondu: true, losange: true })}
        <div class="objets">${objets.map(objet).join('')}</div>
        ${montre ? `<div class="objet-pris">${cartouche({ icone: d.icone(icone), nom: esc('libelle' in montre ? montre.libelle : pageDe(montre)?.nom ?? ''), sous: esc(sous) })}<span class="chiffres">${esc(parId(pageDe(montre)?.elements, 'puce', 'prix')?.valeur ?? '')}</span></div>` : ''}`;
  },
  /** L'identité du porteur : son nom, son espèce et le Niveau de sa carrière ; chaque trait du physique ; chaque
   *  ligne écrite sous sa rubrique ; le paraphe et l'emblème de sa carrière. */
  identite: (els: readonly Element[], _pressee: Element | undefined, d: DessinsDeLHote, _titre = '', porteur?: Entite) => {
    const [espece, carriere] = ['espece', 'carriere'].map((id) => parId(porteur?.elements, 'puce', id));
    return `${titre({ texte: esc(porteur?.nom ?? ''), cle: 'titre de page' })}${sousTitre({ texte: [espece, carriere].flatMap((x) => (x ? [esc(x.libelle)] : [])).join(separateur()) })}${filet({ fondu: true, losange: true })}
        <div class="faits quatre">${els.filter((e): e is Puce => e.type === 'puce').map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('')}</div>
        ${els.filter((e): e is Choix => e.type === 'choix' || e.type === 'liste').map((c) => ligneAChoisir(c, rubrique({ texte: esc(c.libelle) }), d)).join('')}${els.filter((e): e is Formulaire => e.type === 'formulaire').map((f) => ligneEcrite(f, rubrique({ texte: esc(f.libelle) }), d)).join('')}<div class="signature">${SIGNATURE}${carriere?.icone ? sceau(d.icone(carriere.icone), 'moyen') : ''}</div>`;
  },
  /** Le profil : chaque élément en case, qui se presse, la pressée cernée ; son nom et ce dont elle se compose ; les jets qu'il échange
   *  quand ses valeurs en ont, sinon sa prose ; ses faits au pied. */
  profil: (els: readonly Element[], pressee: Element | undefined, d: DessinsDeLHote) => {
    const page = pageDe(pressee);
    const jets = valeursDe(pressee).filter((b) => b.page);
    const texte = parId(page?.elements, 'ligne', 'texte');
    const nom = esc(page?.nom ?? '');
    return `${profilEnCases(els.map((e) => caseDe(e, pressee, d, true)).join(''))}
        ${titre({ texte: nom, cle: 'titre de page' })}${sousTitre({ texte: esc(parId(page?.elements, 'ligne', 'sous')?.texte ?? '') })}
        ${jets.length ? `${rubrique({ texte: `${MOTS.jet} ${de(nom)}`, note: MOTS.echange })}<div class="jets">${jets.map((j) => `<div class="jet${j.presse ? ' pris' : ''}" ${gesteDuBouton(j)}>${desDe(j.page?.nom)}<i>${esc(parId(j.page?.elements, 'puce', 'carac')?.libelle ?? '')}</i></div>`).join('')}</div>`
    : texte ? `${filet({ fondu: true, losange: true })}${proseDeLaPage([texte], 'texte de la caractéristique', d)}` : ''}
        <div class="faits pied">${pucesDe(page?.elements, 'fait/').map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('')}</div>`;
  },
  /** Le profil du porteur présenté, chaque colonne en case ; ses Compétences, chacune son
   *  nom et la valeur de son Test, et ses Talents, en lignes qui défilent dans la hauteur que la page leur laisse. */
  presentation: (_els: readonly Element[], _pressee: Element | undefined, d: DessinsDeLHote, _titre = '', porteur?: Entite) => {
    const h = porteur?.elements;
    const profil = (h ?? []).filter((e): e is Puce => e.type === 'puce' && (e.id.startsWith('profil/') || e.id.startsWith('carac/')));
    return `${profilEnCases(profil.map((e) => caseDe(e, undefined, d)).join(''))}
      ${defile(`${rubrique({ texte: MOTS.competences })}<div class="deux competences">${pucesDe(h, 'competence/').map((c) => ligneDeListe({ nom: nomPrecise(c.page), cle: esc(c.page?.nom ?? ''), apercu: c.apercu, fin: `<span class="val">${esc(c.valeur ?? '')}</span>` })).join('')}</div>
      ${rubrique({ texte: MOTS.talents })}<div class="deux talents">${pucesDe(h, 'talent/').map((t) => ligneDeListe({ nom: esc(t.libelle), cle: esc(t.libelle), apercu: t.apercu, fin: t.valeur ? `<span class="val">${esc(t.valeur)}</span>` : '' })).join('')}</div>`, { classe: 'acquis', liste: true, cle: 'acquis du héros' })}`;
  },
  /** Une entité nommée : son fond en vignette quand elle en a un, son nom, ce qu'elle est (`sous`), ses faits empilés et,
   *  en comptes, ceux de chaque entité qu'elle porte (au laiton, à la cire ceux d'un autre ton) ; sa prose, un paragraphe
   *  par ligne. */
  entite: (_els: readonly Element[], pressee: Element | undefined, d: DessinsDeLHote) => {
    const page = pageDe(pressee);
    if (!page) return SANS_DETAIL();
    const fond = page.elements.find((e): e is Fond => e.type === 'fond');
    const fait = (libelle: string, valeur: string, cle = '') => ligne({ libelle: esc(libelle), valeur, variante: 'empilee', cle });
    const comptes = page.elements.filter((e): e is Entite => e.type === 'entite')
      .map((e) => fait(e.nom, `<div class="attributs">${pucesDe(e.elements, '').map((a) => mentionDe(a, genreDe(a.id) ?? GENRE_DE_LA_PART[e.id])).join('')}</div>`)).join('');
    const textes = page.elements.filter((e): e is Ligne => e.type === 'ligne' && (e.id === 'texte' || e.id.startsWith('texte/')));
    return `${fond ? `<div class="vignette laiton">${d.fond(fond.fond)}</div>` : ''}${titre({ texte: esc(page.nom), cle: 'titre de page' })}${sousTitre({ texte: esc(parId(page.elements, 'ligne', 'sous')?.texte ?? '') })}${filet({ fondu: true, losange: true })}
      <div class="faits">${page.elements.filter((e): e is Puce => e.type === 'puce').map((f) => fait(f.libelle, esc(f.valeur ?? ''), esc(f.libelle))).join('')}
        ${comptes}</div>
      ${proseDeLaPage(textes, 'texte de la page', d)}`;
  },
};
