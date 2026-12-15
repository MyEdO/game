/**
 * La création d'un héros au gabarit du kit (`creation`, #6916) : la frise de ses pages (`Ligne.etapes`), le choix de la
 * page ouverte à ses places (`choix/<place>`, `PLACES`), le détail de l'élément pressé, le héros en création (la page du
 * bouton qui ouvre la création : son nom, ce que chaque page a acquis) et les gestes de la page. Les places de chaque
 * page se déclarent dans `CREATION`, chacune sa pièce ; ce qu'aucune place ne prend va à `choix/corps` quand la page la
 * déclare (`zone.gd`). Le kit ne lit aucune donnée de jeu : il lit les pages des éléments, par leurs ids.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Choix, CreationOuverte, Element, Entite, Fond, Formulaire, Jauge, Jet, Ligne, Puce } from '../../src/hote/elements';
import { CADRES, auxPlaces, cadreA, ecran, place } from './ecran';
import { carteDeLEntite, dansLaCarte, dessinerLesElements, elementsDeLaPlace, gesteDuBouton, jetonsDesReserves, type DessinsDeLHote } from './elements';
import { figure, mesureDesBlessures } from './fiche';
import { cartouche } from './figures';
import type { PlaceDuGabarit } from './gabarits';
import { cadre, croix, esc, medaillon, moinsPlus, picto, plaque, rond, ruban, type Reglage } from './kit';
import { filet, ligneDeListe, puce as puceDeListe, separateur } from './listes';
import { disque, rangDePas, reserves, sceau } from './marques';
import { de, etiquette, glose, ligne, nom as nomme, rubrique, sousTitre, titre } from './textes';
import { defile } from './pages';

/** Une page de la création (`PageDeCreation`), par l'état que l'hôte tient. */
type PageDeCreation = NonNullable<CreationOuverte['page']>;

/** Une place du choix d'une page : les éléments qu'elle prend à `creation.corps` (`PlaceDuGabarit` ; sans `ids`, ceux
 *  qu'aucune autre place ne prend), la pièce qui les rend (`PIECES`) ; `rubrique`, `note` : les mots qu'elle porte ;
 *  `classe` : celle de sa liste ; `lit`, elle lit ses éléments sans les prendre aux autres places ; `filet`, elle se pose
 *  sous un filet. */
type PlaceDuChoix = PlaceDuGabarit & { zone: 'creation.corps'; piece: keyof typeof PIECES; note?: string; lit?: true; filet?: true };

/** La disposition d'une page : la classe de ses panneaux, les places de son choix, le détail de l'élément pressé (son
 *  ruban, un mot, la ligne de sa page qui le porte ou la puce du héros en création ; les éléments qu'il ouvre ; sa
 *  pièce ; son titre quand la page le nomme), absent quand la page n'en a pas. */
interface DispositionDeLaPage {
  classe: string;
  choix: Readonly<Record<string, PlaceDuChoix>>;
  detail?: { ruban: string | { ligne: string } | { heros: string }; ids: readonly string[]; piece: keyof typeof DETAILS; titre?: string };
}

/** Une page dont le choix tient en une place, le corps (`choix/corps`) : ses éléments, rendus par le kit. */
const AU_CORPS = (classe: string): DispositionDeLaPage => ({ classe, choix: { corps: { zone: 'creation.corps', piece: 'elements' } } });

/** Les mots de la création que les éléments ne portent pas : le jet d'une Caractéristique réassignée et ce qu'en
 *  prendre un autre fait ; ce qui se prend à un palier de l'espèce, combien, la place encore libre ; un Talent acquis,
 *  les Talents tirés au dé de leur table, l'utilisation d'un tiré ; l'objet choisi d'une dotation, au bagage, les
 *  possessions qu'il compte et la bourse. */
const MOTS = {
  jet: 'Le jet', echange: 'en prendre un autre échange les deux', aPalier: 'À', aPalierCompte: 'à', augmentationsA: 'Augmentations à', aChoisir: 'À choisir',
  acquis: 'Acquis', tires: (n: number, de: string) => `${n} Talent${n > 1 ? 's' : ''} au ${de}`, utilisation: 'Utilisation',
  choisi: 'Choisi', auChoix: 'Au choix', possessions: (n: number) => `${n} possession${n > 1 ? 's' : ''}`, bourse: 'bourse',
  competences: 'Compétences', talents: 'Talents',
};

/** Le paraphe au pied de la page de l'identité. */
export const SIGNATURE = '<svg width="120" height="34" viewBox="0 0 120 34" fill="none" stroke="#2b1a3a" stroke-width="1.300" stroke-linecap="round"><path d="M4 24c8-14 14-18 16-10 2 8-6 14-8 6-1-8 14-14 20-6 4 6 8 8 12 0 3-6 8-6 10 0 2 6 6 6 10-2 3-6 8-8 12-2 3 5 10 6 28-6M10 30c30-4 60-4 96-6"/></svg>';

/** L'ornement au pied d'une page du détail. */
const FILIGRANE = '<svg class="filigrane" width="92" height="92" viewBox="0 0 100 100" fill="none" stroke="rgba(90,58,28,.45)" stroke-width="1"><circle cx="50" cy="30" r="22"/><circle cx="50" cy="70" r="22"/><circle cx="30" cy="50" r="22"/><circle cx="70" cy="50" r="22"/><path d="M50 38l12 12-12 12-12-12z"/></svg>';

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
/** Un compte du kit (`etiquette`) : `or` à tenir, `cire` à corriger, `fer` épuisé. */
const compte = (texte: string, teinte: '' | 'or' | 'cire' | 'fer' = '') => etiquette({ texte, variante: 'compte', teinte });
/** Une valeur d'un choix en étiquette `variante` qui joue son geste : la pressée au laiton, une refusée au fer. */
const pastilleDe = (b: Bouton, variante: 'compte' | 'pastille') => etiquette({ texte: esc(b.libelle), variante, teinte: b.presse ? 'or' : b.refus !== null ? 'fer' : '', attrs: gesteDuBouton(b) });
/** Ce qu'il reste à répartir d'une jauge, en compte. */
const reste = (j: Jauge, teinte: 'or' | 'cire') => compte(`${esc(j.libelle)}${separateur()}${j.courant} / ${j.max}`, teinte);
/** La tête d'une liste : sa rubrique à gauche, ce qui se règle à droite. */
const teteDeListe = (gauche: string, droite: string) => `<div class="tete-l">${gauche}${droite}</div>`;
/** Une ligne écrite : la saisie du texte du formulaire `f` sous la rubrique `tete`, la plume ; cernée en saisie (`focus`). */
const ligneEcrite = (f: Formulaire, tete: string, d: DessinsDeLHote) => {
  const texte = f.champs.find((c) => c.type === 'saisieTexte');
  return `<div class="ligne-ecrite${f.focus ? ' saisi' : ''}">${tete}<div class="ecrit" data-texte="${esc(f.libelle)}">${esc(texte?.type === 'saisieTexte' ? texte.valeur : '')}${f.focus ? '<u></u>' : ''}${picto(d.icone('interface/editer'), 16, '', 1.5)}</div></div>`;
};
/** Un geste qui tire au dé, en petite plaque. */
const plaqueAuDe = (b: Bouton, d: DessinsDeLHote) => plaque(esc(b.libelle), gesteDuBouton(b), { icone: d.icone('navigation/d20'), taille: 'petite', fermee: b.refus !== null });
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

/** Une option d'un choix en ligne cochée : le nom de sa page et sa spécialisation (`nomPrecise`), sinon son libellé ; ses
 *  gains (au laiton, la choisie) quand `avecGains`. */
const optionDe = (b: Bouton, d: DessinsDeLHote, avecGains = true) => {
  const cle = esc(b.page?.nom ?? b.libelle);
  return ligneDeListe({ marque: puceDeListe(b.presse ? d.icone('interface/fait') : undefined), nom: b.page ? nomPrecise(b.page) : cle, cle, fin: avecGains ? gains(b.page, b.presse ? 'or' : '') : '', choisie: b.presse, refusee: b.refus !== null, attrs: gesteDuBouton(b) });
};

/** Une ligne d'un compteur réparti : la Caractéristique qu'il règle, son nom, ses pas (la pressée sur la dernière), son
 *  réglage, la valeur qu'il fait. */
const ligneDuCompteur = (c: Element, d: DessinsDeLHote) => {
  const page = pageDe(c);
  const valeurs = valeursDe(c);
  const carac = parId(page?.elements, 'puce', 'carac');
  const valeur = parId(page?.elements, 'puce', 'valeur');
  const n = esc(page?.nom ?? '');
  return ligneDeListe({ marque: carac ? etiquette({ texte: esc(carac.libelle) }) : '', nom: n, cle: n,
    fin: `${rangDePas({ pleins: valeurs.findIndex((b) => b.presse), total: valeurs.length - 1, forme: 'clous' })}${moinsPlus('', reglageDe(valeurs, d))}<span class="val">${valeur ? esc(texteDe(valeur)) : ''}</span>` });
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

/** Une ligne d'une Compétence de race : sa Caractéristique, son nom, chaque palier en pastille (le pris au laiton, un
 *  palier épuisé au fer). */
const ligneDuPalier = (c: Element, _d: DessinsDeLHote, _pressee: string | undefined) => {
  const page = pageDe(c);
  const carac = parId(page?.elements, 'puce', 'carac');
  const precision = parId(page?.elements, 'puce', 'specialisation');
  return ligneDeListe({ marque: etiquette({ texte: esc(carac?.libelle ?? '') }), nom: nomPrecise(page), cle: `${esc(page?.nom ?? '')} ${esc(precision?.libelle ?? '')}`,
    fin: `<div class="paliers">${valeursDe(c).map((b) => pastilleDe(b, 'compte')).join('')}</div>` });
};

/** Une ligne d'une Compétence de carrière : sa Caractéristique, son nom, ses points d'espèce, ses pas, son réglage, son
 *  Test ; la pressée, choisie. */
const ligneDeLaCompetence = (c: Element, d: DessinsDeLHote, pressee: string | undefined) => {
  const page = pageDe(c);
  const valeurs = valeursDe(c);
  const [carac, espece, test] = ['carac', 'espece', 'test'].map((id) => parId(page?.elements, 'puce', id));
  return ligneDeListe({ marque: etiquette({ texte: esc(carac?.libelle ?? '') }), nom: nomPrecise(page), cle: esc(page?.nom ?? ''), choisie: c.id === pressee,
    fin: `${pointsDEspece(espece)}${rangDePas({ pleins: valeurs.findIndex((b) => b.presse), total: valeurs.length - 1, forme: 'clous' })}${moinsPlus('', reglageDe(valeurs, d))}<span class="val">${esc(test?.valeur ?? '')}</span>` });
};

/** La liste des Compétences d'une page sous sa rubrique et la plaque de son geste ; chaque Compétence en ligne
 *  (`ligne`), ce qui n'en est pas une rendu par le kit. */
const listeDesCompetences = (ligne: typeof ligneDuPalier) => (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote, pressee: string | undefined) => {
  const geste = els.find((e): e is Bouton => e.type === 'bouton');
  const lignes = els.filter((e) => e !== geste).map((e) => (parId(pageDe(e)?.elements, 'puce', 'carac') ? ligne(e, d, pressee) : dessinerLesElements([e], d))).join('');
  return `${teteDeListe(rubrique({ texte: esc(p.rubrique ?? '') }), geste ? plaque(esc(geste.libelle), gesteDuBouton(geste), { taille: 'petite' }) : '')}${defile(lignes, { classe: 'lignes', liste: true })}`;
};

/** La page de l'élément pressé parmi `els`, le premier sinon. */
const pageDuPresse = (els: readonly Element[], pressee: string | undefined) => pageDe(els.find((e) => e.id === pressee) ?? els[0]);

/** Les pièces d'une place du choix, chacune sur les éléments `els` que la place prend et l'id de l'élément pressé. */
const PIECES = {
  /** Chaque option de ses choix en ligne, sous la rubrique de la place et la note de la page du premier (son niveau), la
   *  note de la place, dans sa liste (`classe`). */
  options: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) => {
    const niveau = parId(pageDe(els[0])?.elements, 'ligne', 'note');
    return `${rubrique({ texte: `${esc(p.rubrique ?? '')}${niveau ? `${separateur()}${esc(niveau.texte)}` : ''}`, note: esc(p.note ?? '') })}<div class="${p.classe ?? ''}">${els.flatMap(valeursDe).map((b) => optionDe(b, d)).join('')}</div>`;
  },
  /** Le tirage : le sceau des dés, la rubrique, le geste qui tire et son gain ; sans lui, ce qu'il reste à répartir des
   *  éléments qui se règlent et leurs bornes. */
  tirage: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) => {
    const tirer = els.find((e): e is Bouton => e.type === 'bouton');
    const pages = els.map(pageDe);
    const reparti = pages.map((x) => parId(x?.elements, 'jauge', 'reste')).find((j) => j);
    const bornes = pages.map((x) => parId(x?.elements, 'ligne', 'bornes')).find((l) => l);
    if (tirer) {
      return `<div class="tirage-c">${sceau(d.icone('navigation/des'), 'moyen')}<div class="l">${rubrique({ texte: esc(p.rubrique ?? ''), note: esc(p.note ?? '') })}</div>${plaque(esc(tirer.page?.nom ?? tirer.libelle), gesteDuBouton(tirer), { prix: pucesDe(tirer.page?.elements, 'gain/').map((g) => esc(texteDe(g))).join(' '), taille: 'petite', fermee: tirer.refus !== null })}</div>`;
    }
    return reparti ? `<div class="tirage-c">${reste(reparti, reparti.courant ? 'cire' : 'or')}${bornes ? glose({ texte: esc(bornes.texte) }) : ''}</div>` : '';
  },
  /** Une répartition : sa rubrique et la note de ses compteurs, ce qu'il en reste ; chaque compteur en ligne. */
  repartition: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) => {
    const page = pageDe(els[0]);
    const reparti = parId(page?.elements, 'jauge', 'reste');
    const note = parId(page?.elements, 'ligne', 'note');
    return `${teteDeListe(rubrique({ texte: esc(p.rubrique ?? ''), note: note ? esc(note.texte) : '' }), reparti ? reste(reparti, 'or') : '')}<div class="lignes">${els.map((c) => ligneDuCompteur(c, d)).join('')}</div>`;
  },
  /** Chaque Talent acquis en ligne cochée, en deux colonnes, sous la rubrique de la place. */
  acquis: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) =>
    `${rubrique({ texte: esc(p.rubrique ?? '') })}<div class="deux">${els.map((e) => ligneDeListe({ marque: rond(d.icone('interface/fait'), 'Fait', '', 'menu', { arme: true, marque: true }), nom: nomPrecise(pageDe(e)), cle: esc(pageDe(e)?.nom ?? ''), fin: `<span class="raison">${MOTS.acquis}</span>` })).join('')}</div>`,
  /** Les Talents tirés, sous leur compte au dé de leur table : chacun son jet au sceau, son nom, son état, son
   *  utilisation à préciser et sa relance ; avant le dé, le geste qui les tire. */
  tires: (els: readonly Element[], _p: PlaceDuChoix, d: DessinsDeLHote) => {
    const tires = els.filter((e): e is Puce => e.type === 'puce');
    if (!tires.length) return dessinerLesElements(els, d);
    const tire = (t: Puce) => {
      const page = pageDe(t);
      const suite = (prefixe: string) => els.find((e) => e.id === `${prefixe}/${t.id.slice('tire/'.length)}`);
      const relance = suite('relance');
      return `<div class="tire">${sceau(esc(parId(page?.elements, 'puce', 'de')?.valeur ?? ''), 'petit')}${ligneDeListe({ nom: nomPrecise(page), cle: esc(page?.nom ?? ''), precision: t.valeur ? esc(t.valeur) : '',
        fin: `${suite('utilisation') ? etiquette({ texte: `${MOTS.utilisation} ${picto(d.icone('interface/chevron-droit'), 12, '', 2)}`, variante: 'pastille' }) : ''}${relance?.type === 'bouton' ? plaque(esc(relance.libelle), gesteDuBouton(relance), { taille: 'petite' }) : ''}` })}</div>`;
    };
    return `${rubrique({ texte: MOTS.tires(tires.length, esc(parId(pageDe(tires[0])?.elements, 'puce', 'de')?.libelle ?? '')) })}${tires.map(tire).join('')}`;
  },
  /** La bourse tombée : le dé au sceau maître, son libellé, la somme, le Statut et sa formule ; avant elle, le tirage. */
  bourse: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) => {
    const jet = els.find((e): e is Jet => e.type === 'jet');
    if (!jet) return PIECES.tirage(els, p, d);
    const [du, statut] = ['de', 'statut'].map((id) => parId(jet.page?.elements, 'puce', id));
    const formule = parId(jet.page?.elements, 'ligne', 'formule');
    return `<div class="tirage">${sceau(esc(du?.valeur ?? ''), 'maitre')}<div class="col">${rubrique({ texte: esc(jet.libelle) })}<span class="somme chiffres">${esc(jet.resultat ?? '')}</span>${statut ? rubrique({ texte: `${esc(statut.libelle)}${separateur()}${esc(statut.valeur ?? '')}`, note: esc(formule?.texte ?? '') }) : ''}</div></div>`;
  },
  /** Une dotation : son origine, chaque objet en ligne (son nom, sa spécialisation, sa note ; l'option choisie d'un choix,
   *  « Choisi »). */
  dotations: (els: readonly Element[]) => {
    const page = pageDe(els[0]);
    const dot = (o: Element) => `<div class="dot"><span data-texte="dotation ${esc(pageDe(o)?.nom ?? '')}">${nomPrecise(pageDe(o))}</span>${noteDeLObjet(o, MOTS.choisi) ? `<small>${noteDeLObjet(o, MOTS.choisi)}</small>` : ''}</div>`;
    return `${rubrique({ texte: esc(page?.nom ?? '') })}${defile((page?.elements ?? []).map(dot).join(''), { classe: 'lignes dots', liste: true })}`;
  },
  /** Le sexe, chaque valeur en plaque, la tenue armée ; sous la rubrique et la note de la place, les gestes qui tirent le
   *  nom et sa ligne écrite. */
  nom: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) => {
    const sexe = els.find((e): e is Choix => e.type === 'choix');
    const nom = els.find((e): e is Formulaire => e.type === 'formulaire');
    const tirages = els.filter((e): e is Bouton => e.type === 'bouton').map((b) => plaqueAuDe(b, d)).join('');
    return `${sexe ? teteDeListe(rubrique({ texte: esc(sexe.libelle) }), `<div class="plaques">${sexe.valeurs.map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { armee: b.presse, taille: 'petite' })).join('')}</div>`) : ''}
      ${teteDeListe(rubrique({ texte: esc(p.rubrique ?? ''), note: esc(p.note ?? '') }), tirages)}${nom ? ligneEcrite(nom, '', d) : ''}`;
  },
  /** Sous la rubrique et la note de la place, le geste qui tire le physique ; chaque trait tiré, son jet au sceau, son
   *  nom et le dé de sa table, sa valeur. */
  physique: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) => {
    const tirer = els.find((e): e is Bouton => e.type === 'bouton');
    const trait = (x: Puce) => {
      const du = parId(x.page?.elements, 'puce', 'de');
      return `<div class="mesure">${sceau(esc(du?.valeur ?? ''), 'moyen')}${ligne({ libelle: `${esc(x.libelle)} ${glose({ texte: esc(du?.libelle ?? '') })}`, valeur: esc(x.valeur ?? ''), variante: 'empilee' })}</div>`;
    };
    return `${teteDeListe(rubrique({ texte: esc(p.rubrique ?? ''), note: esc(p.note ?? '') }), tirer ? plaqueAuDe(tirer, d) : '')}
        <div class="physique">${els.filter((e): e is Puce => e.type === 'puce').map(trait).join('')}</div>`;
  },
  /** Les éléments rendus par le kit (`dessinerLesElements`). */
  /** Le héros présenté (la page du héros en création) : son portrait, son nom, son espèce, sa carrière et sa classe, son
   *  physique ; ses Blessures ; ses réserves ; son signe, son Statut, sa bourse. */
  presentation: (_els: readonly Element[], _p: PlaceDuChoix, d: DessinsDeLHote, _pressee: string | undefined, heros?: Entite) => {
    const h = heros?.elements;
    const [espece, carriere, classe] = ['espece', 'carriere', 'classe'].map((id) => parId(h, 'puce', id));
    const blessures = parId(h, 'jauge', 'blessures');
    const faits = (ids: readonly string[]) => ids.flatMap((id) => parId(h, 'puce', id) ?? []).map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('');
    return `<div class="tete">${d.portrait(heros?.id ?? '', 'affiche')}<div class="q">${nomme({ texte: esc(heros?.nom ?? ''), taille: 'grand', cle: 'nom' })}<div class="l">${esc(espece?.libelle ?? '')}</div><div class="l">${[carriere, classe].flatMap((x) => (x ? [esc(x.libelle)] : [])).join(separateur())}</div>
        <div class="faits">${faits(['age', 'taille', 'yeux', 'cheveux'])}</div></div></div>
      ${blessures ? mesureDesBlessures(blessures.courant, blessures.max) : ''}
      ${filet({ fondu: true, losange: true })}${reserves(jetonsDesReserves(pucesDe(h, 'reserve/'), d), 'grand')}${filet({ fondu: true, losange: true })}
      <div class="faits trois">${faits(['signe', 'statut', 'bourse'])}</div>`;
  },
  /** Ce qui s'écrit au pied de la présentation, sous son nom. */
  ecrit: (els: readonly Element[]) => els.filter((e): e is Puce => e.type === 'puce').map((e) => `${rubrique({ texte: esc(e.libelle) })}<div class="motivation" data-texte="${esc(e.id)}">${esc(e.valeur ?? '')}</div>`).join(''),
  elements: (els: readonly Element[], _p: PlaceDuChoix, d: DessinsDeLHote) => dessinerLesElements(els, d),
  /** Un jet tombé : son résultat au sceau maître, son libellé et la note de la place, l'option pressée des choix et ses
   *  gains, la note de sa page ; avant lui, le tirage. */
  jet: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) => {
    const jet = els.find((e): e is Jet => e.type === 'jet');
    if (!jet) return PIECES.tirage(els, p, d);
    const garde = els.flatMap(valeursDe).find((b) => b.presse);
    const note = parId(jet.page?.elements, 'ligne', 'note');
    return `<div class="tirage">${sceau(esc(jet.resultat ?? ''), 'maitre')}<div class="col">${rubrique({ texte: esc(jet.libelle), note: esc(p.note ?? '') })}
        ${garde ? optionDe(garde, d) : ''}${note ? glose({ texte: esc(note.texte) }) : ''}</div></div>`;
  },
  /** Chaque option de ses choix en liste défilante, sous la rubrique de la place, sans ses gains. */
  liste: (els: readonly Element[], p: PlaceDuChoix, d: DessinsDeLHote) =>
    `${rubrique({ texte: esc(p.rubrique ?? '') })}${defile(els.flatMap(valeursDe).map((b) => optionDe(b, d, false)).join(''), { classe: p.classe ?? '', liste: true })}`,
  /** Les Compétences de race en ligne, leurs paliers en pastilles. */
  paliers: listeDesCompetences(ligneDuPalier),
  /** Les Compétences de carrière en ligne, chacune réglée. */
  competences: listeDesCompetences(ligneDeLaCompetence),
  /** Ce qui est pris de chaque palier de l'espèce, en comptes. */
  comptes: (els: readonly Element[]) => `<div class="comptes">${jaugesDesPaliers(pageDe(els[0])).map(compteDuPalier).join('')}</div>`,
  /** Ce qu'il reste à répartir de la Compétence pressée et son plafond ; le palier de l'espèce hors du barème. */
  bareme: (els: readonly Element[], _p: PlaceDuChoix, _d: DessinsDeLHote, pressee: string | undefined) => {
    const page = pageDuPresse(els, pressee);
    const reparti = parId(page?.elements, 'jauge', 'reste');
    const plafond = parId(page?.elements, 'ligne', 'plafond');
    const hors = parId(page?.elements, 'puce', 'horsDuPlafond');
    return `<div class="comptes">${reparti ? reste(reparti, 'or') : ''}${plafond ? glose({ texte: esc(plafond.texte) }) : ''}</div>${hors ? `<div class="comptes">${pointsDEspece(hors)}${glose({ texte: esc(hors.valeur ?? '') })}</div>` : ''}`;
  },
  /** Sous le filet, chaque table que la page d'un jet porte : son sceau vide, son libellé et la note de sa page, chaque
   *  valeur en pastille à sa plage, la pressée au laiton. */
  tables: (els: readonly Element[], _p: PlaceDuChoix) => els.flatMap((e) => (e.type === 'jet' ? e.page?.elements ?? [] : [])).filter((e): e is Choix => e.type === 'choix').map((c) => {
    const note = parId(c.page?.elements, 'ligne', 'note');
    const pastille = (b: Bouton) => etiquette({ texte: `<b class="chiffres">${esc(parId(b.page?.elements, 'puce', 'plage')?.valeur ?? '')}</b>${esc(b.page?.nom ?? b.libelle)}`, variante: 'pastille', teinte: b.presse ? 'or' : '' });
    return `${filet({ fondu: true, losange: true })}<div class="variante">${sceau('', 'petit', { etat: 'vide' })}${rubrique({ texte: esc(c.libelle), note: note ? esc(note.texte) : '' })}<div class="pills">${c.valeurs.map(pastille).join('')}</div></div>`;
  }).join(''),
};

/** La note d'un objet d'une dotation ou du bagage : sa valeur, ou `choisi` pour l'option pressée d'un choix. */
const noteDeLObjet = (o: Element, choisi: string) => (o.type === 'bouton' ? (o.presse ? choisi : '') : o.type === 'puce' ? esc(o.valeur ?? '') : '');

/** Une case du profil : l'abréviation, ce qui la porte (son origine, ses Points, son dé), sa valeur (celle de sa page,
 *  sinon la sienne), le réglage de ses Points ; pressée, cernée. */
const caseDe = (e: Element, pressee: Element | undefined, d: DessinsDeLHote) => {
  const els = pageDe(e)?.elements;
  const [origine, points, du] = ['origine', 'points', 'de'].map((id) => parId(els, 'puce', id));
  const porte = origine ? `<span class="pts">${esc(origine.libelle)}</span>` : points ? `<span class="pts nb">${esc(texteDe(points))}</span>` : du ? `<span class="pts">${sceau(esc(texteDe(du)), 'petit')}</span>` : '';
  const valeur = parId(els, 'puce', 'valeur') ?? (e.type === 'puce' ? e : undefined);
  return `<div class="c${e === pressee ? ' carr' : ''}"><span class="ab">${esc('libelle' in e ? e.libelle : '')}</span>${porte}<span class="v">${esc(valeur ? texteDe(valeur) : '')}</span>${points ? moinsPlus('', reglageDe(valeursDe(e), d)) : ''}</div>`;
};

/** Les pièces du détail, chacune sur les éléments `els` qu'il ouvre et le pressé. */
const DETAILS = {
  /** Les paliers de l'espèce : le titre de la page et chaque quota ; sous chaque palier, chaque Compétence prise en carte
   *  (sa Caractéristique, son Test, son nom, ce qui le fait), chaque place encore libre ; le filigrane. */
  paliers: (els: readonly Element[], _pressee: Element | undefined, _d: DessinsDeLHote, titreDeLaPage = '') => {
    const jauges = jaugesDesPaliers(pageDe(els[0]));
    const carte = (e: Element, palier: Jauge) => {
      const page = pageDe(e);
      const [carac, test] = ['carac', 'test'].map((id) => parId(page?.elements, 'puce', id));
      return `<div class="competence">${etiquette({ texte: esc(carac?.libelle ?? '') })}${disque(Number(test?.valeur))}<div class="n" data-texte="carte ${esc(page?.nom ?? '')}">${nomPrecise(page)}</div><span class="calc chiffres">${esc(carac?.libelle ?? '')} ${esc(carac?.valeur ?? '')} ${esc(palier.libelle)}</span></div>`;
    };
    const groupe = (j: Jauge) => {
      const prises = els.filter((e) => valeursDe(e).some((b) => b.presse && b.page?.id === j.id));
      return `${rubrique({ texte: `${MOTS.augmentationsA} ${esc(j.libelle)}` })}<div class="rangee">${prises.map((e) => carte(e, j)).join('')}${`<div class="competence vide"><span>${MOTS.aChoisir}</span></div>`.repeat(Math.max(0, j.max - prises.length))}</div>`;
    };
    return `${titre({ texte: esc(titreDeLaPage), cle: 'titre de page' })}${sousTitre({ texte: jauges.map((j) => `${j.max} ${MOTS.aPalierCompte} ${esc(j.libelle)}`).join(separateur()) })}${filet({ fondu: true, losange: true })}${jauges.map(groupe).join('')}${FILIGRANE}`;
  },
  /** Une Compétence : son nom, sa spécialisation et sa Caractéristique ; son Test et ce qui le fait ; ses
   *  spécialisations, la retenue au laiton ; sa description, un paragraphe par ligne. */
  competence: (_els: readonly Element[], pressee: Element | undefined) => {
    const page = pageDe(pressee);
    const [carac, precision, test] = ['carac', 'specialisation', 'test'].map((id) => parId(page?.elements, 'puce', id));
    const specialisations = page?.elements.find((e): e is Choix => e.type === 'choix' && e.id === 'specialisations');
    const textes = (page?.elements ?? []).filter((e): e is Ligne => e.type === 'ligne' && e.id.startsWith('texte/'));
    return `${titre({ texte: esc(page?.nom ?? ''), cle: 'titre de page' })}${sousTitre({ texte: `${precision ? `${esc(precision.libelle)}${separateur()}` : ''}${esc(carac?.detail ?? '')}` })}${filet({ fondu: true, losange: true })}
        <div class="test">${disque(Number(test?.valeur), { taille: 'grand' })}<div>${rubrique({ texte: esc(test?.libelle ?? '') })}<b>${esc(parId(page?.elements, 'ligne', 'sous')?.texte ?? '')}</b></div></div>
        ${specialisations ? `${rubrique({ texte: esc(specialisations.libelle) })}<div class="pills">${specialisations.valeurs.map((b) => etiquette({ texte: esc(b.libelle), variante: 'pastille', teinte: b.presse ? 'or' : '' })).join('')}</div>` : ''}
        ${textes.map((l, k) => `<p class="prose" data-texte="texte de la compétence ${k + 1}">${esc(l.texte)}</p>`).join('')}`;
  },
  /** Un Talent, l'option choisie du pressé : son pictogramme au médaillon, son nom, la note de sa page ; ses faits (Maxi,
   *  Tests) sous le filet ; le compteur ouvert avec lui (les sorts qu'il inclut), ce qu'il en reste et chaque valeur en
   *  pastille ; sa description, au pied après le compteur, le filigrane sans lui. */
  talent: (els: readonly Element[], pressee: Element | undefined, d: DessinsDeLHote) => {
    const talent = valeursDe(pressee).find((b) => b.presse);
    const page = talent?.page;
    const faits = ['maxi', 'tests'].flatMap((id) => parId(page?.elements, 'puce', id) ?? []);
    const compteur = els.find((e) => e !== pressee && parId(pageDe(e)?.elements, 'jauge', 'reste'));
    const reparti = parId(pageDe(compteur)?.elements, 'jauge', 'reste');
    const textes = (page?.elements ?? []).filter((e): e is Ligne => e.type === 'ligne' && e.id.startsWith('texte/'));
    return `${talent?.icone ? medaillon(d.icone(talent.icone), { taille: 'grand' }) : ''}${titre({ texte: esc(page?.nom ?? ''), cle: 'titre de page' })}${sousTitre({ texte: esc(parId(page?.elements, 'ligne', 'note')?.texte ?? '') })}
        ${faits.length ? `${filet({ fondu: true, losange: true })}<div class="faits">${faits.map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('')}</div>` : ''}
        ${compteur && 'libelle' in compteur ? `${teteDeListe(rubrique({ texte: esc(compteur.libelle) }), reparti ? reste(reparti, 'or') : '')}<div class="pills mineurs">${valeursDe(compteur).map((b) => pastilleDe(b, 'pastille')).join('')}</div>` : ''}
        ${textes.map((l, k) => `<p class="prose${compteur && !k ? ' pied' : ''}" data-texte="texte du talent ${k + 1}">${esc(l.texte)}</p>`).join('')}${compteur ? '' : FILIGRANE}`;
  },
  /** Le bagage : son nom, ce qu'il compte et la bourse tombée ; chaque objet à sa vignette (le fond de sa page), son nom,
   *  sa note, l'option pressée d'un choix cernée ; l'objet pris (cette option) : son pictogramme, son nom, ce qu'il est,
   *  son prix. */
  bagage: (els: readonly Element[], _pressee: Element | undefined, d: DessinsDeLHote) => {
    const page = pageDe(els.find((e) => e.type === 'puce'));
    const jet = els.find((e): e is Jet => e.type === 'jet');
    const objets = page?.elements ?? [];
    const pris = objets.find((e): e is Bouton => e.type === 'bouton' && e.presse);
    const objet = (o: Element) => {
      const fond = pageDe(o)?.elements.find((e): e is Fond => e.type === 'fond');
      const note = noteDeLObjet(o, MOTS.auChoix);
      return `<div class="objet${o === pris ? ' choisi' : ''}"><div class="img laiton"><div>${fond ? d.fond(fond.fond) : ''}</div></div><b>${esc(pageDe(o)?.nom ?? '')}</b>${note ? `<i>${note}</i>` : ''}</div>`;
    };
    const sous = parId(pris?.page?.elements, 'ligne', 'sous');
    return `${titre({ texte: esc(page?.nom ?? ''), cle: 'titre de page' })}${sousTitre({ texte: `${MOTS.possessions(objets.length)}${jet ? `${separateur()}${MOTS.bourse} ${esc(jet.resultat ?? '')}` : ''}` })}${filet({ fondu: true, losange: true })}
        <div class="objets">${objets.map(objet).join('')}</div>
        ${pris ? `<div class="objet-pris">${cartouche({ icone: d.icone(pris.icone ?? ''), nom: esc(pris.libelle), sous: esc(sous?.texte ?? '') })}<span class="chiffres">${esc(parId(pris.page?.elements, 'puce', 'prix')?.valeur ?? '')}</span></div>` : ''}`;
  },
  /** L'identité du héros `heros` : son nom, son espèce et le Niveau de sa carrière ; chaque trait du physique ; chaque
   *  ligne écrite sous sa rubrique ; le paraphe et l'emblème de sa carrière. */
  identite: (els: readonly Element[], _pressee: Element | undefined, d: DessinsDeLHote, _titre = '', heros?: Entite) => {
    const [espece, carriere] = ['espece', 'carriere'].map((id) => parId(heros?.elements, 'puce', id));
    return `${titre({ texte: esc(heros?.nom ?? ''), cle: 'titre de page' })}${sousTitre({ texte: [espece, carriere].flatMap((x) => (x ? [esc(x.libelle)] : [])).join(separateur()) })}${filet({ fondu: true, losange: true })}
        <div class="faits quatre">${els.filter((e): e is Puce => e.type === 'puce').map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('')}</div>
        ${els.filter((e): e is Formulaire => e.type === 'formulaire').map((f) => ligneEcrite(f, rubrique({ texte: esc(f.libelle) }), d)).join('')}<div class="signature">${SIGNATURE}${carriere?.icone ? sceau(d.icone(carriere.icone), 'moyen') : ''}</div>`;
  },
  /** Le profil : chaque élément en case, la pressée cernée ; son nom et ce dont elle se compose ; les jets qu'il échange
   *  quand ses valeurs en ont, sinon sa prose ; ses faits au pied. */
  profil: (els: readonly Element[], pressee: Element | undefined, d: DessinsDeLHote) => {
    const page = pageDe(pressee);
    const jets = valeursDe(pressee).filter((b) => b.page);
    const texte = parId(page?.elements, 'ligne', 'texte');
    const nom = esc(page?.nom ?? '');
    return `<div class="profil-c"><div class="fond">${els.map((e) => caseDe(e, pressee, d)).join('')}</div></div>
        ${titre({ texte: nom, cle: 'titre de page' })}${sousTitre({ texte: esc(parId(page?.elements, 'ligne', 'sous')?.texte ?? '') })}
        ${jets.length ? `${rubrique({ texte: `${MOTS.jet} ${de(nom)}`, note: MOTS.echange })}<div class="jets">${jets.map((j) => `<div class="jet${j.presse ? ' pris' : ''}" ${gesteDuBouton(j)}>${sceau(esc(j.page?.nom ?? ''), 'petit')}<i>${esc(parId(j.page?.elements, 'puce', 'carac')?.libelle ?? '')}</i></div>`).join('')}</div>`
    : texte ? `${filet({ fondu: true, losange: true })}<p class="prose" data-texte="texte de la caractéristique">${esc(texte.texte)}</p>` : ''}
        <div class="faits pied">${pucesDe(page?.elements, 'fait/').map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('')}</div>`;
  },
  /** Le profil du héros présenté (la page du héros en création), chaque colonne en case ; ses Compétences, chacune son
   *  nom et la valeur de son Test ; ses Talents. */
  presentation: (_els: readonly Element[], _pressee: Element | undefined, d: DessinsDeLHote, _titre = '', heros?: Entite) => {
    const h = heros?.elements;
    const profil = (h ?? []).filter((e): e is Puce => e.type === 'puce' && (e.id.startsWith('profil/') || e.id.startsWith('carac/')));
    return `<div class="profil-c"><div class="fond">${profil.map((e) => caseDe(e, undefined, d)).join('')}</div></div>
      ${rubrique({ texte: MOTS.competences })}<div class="deux competences">${pucesDe(h, 'competence/').map((c) => ligneDeListe({ nom: nomPrecise(c.page), cle: esc(c.page?.nom ?? ''), fin: `<span class="val">${esc(c.valeur ?? '')}</span>` })).join('')}</div>
      ${rubrique({ texte: MOTS.talents })}<div class="pills">${pucesDe(h, 'talent/').map((t) => etiquette({ texte: esc(t.libelle), variante: 'pastille', teinte: '' })).join('')}</div>`;
  },
  /** Une entité nommée : son fond en vignette, son nom, ses faits empilés et, en comptes, ceux de l'entité qu'elle porte
   *  (au laiton, à la cire ceux d'un autre ton) ; sa prose. */
  entite: (_els: readonly Element[], pressee: Element | undefined, d: DessinsDeLHote) => {
    const page = pageDe(pressee);
    if (!page) return '';
    const fond = page.elements.find((e): e is Fond => e.type === 'fond');
    const fait = (libelle: string, valeur: string, cle = '') => ligne({ libelle: esc(libelle), valeur, variante: 'empilee', cle });
    const comptes = page.elements.filter((e): e is Entite => e.type === 'entite')
      .map((e) => fait(e.nom, `<div class="attributs">${pucesDe(e.elements, '').map((a) => compte(`${esc(a.libelle)} ${esc(a.valeur ?? '')}`, a.ton === 'neutre' ? 'or' : 'cire')).join('')}</div>`)).join('');
    const texte = parId(page.elements, 'ligne', 'texte');
    return `<div class="vignette laiton">${fond ? d.fond(fond.fond) : ''}</div>${titre({ texte: esc(page.nom), cle: 'titre de page' })}${sousTitre({ texte: '' })}${filet({ fondu: true, losange: true })}
      <div class="faits">${page.elements.filter((e): e is Puce => e.type === 'puce').map((f) => fait(f.libelle, esc(f.valeur ?? ''), esc(f.libelle))).join('')}
        ${comptes}</div>
      ${texte ? `<p class="prose" data-texte="texte de la page">${esc(texte.texte)}</p>` : ''}`;
  },
};

/** Les dispositions des pages de la création, par page : celles des Caractéristiques (la méthode, le tirage ou ce
 *  qu'il reste des Points, les Augmentations de carrière, Destin et Résilience ; le profil au détail), les autres au
 *  corps du choix. LDB 05 l.337-341 */
export const CREATION: Readonly<Record<PageDeCreation, DispositionDeLaPage>> = {
  species: AU_CORPS('race'),
  variante: AU_CORPS('variante'),
  career: AU_CORPS('carriere'),
  chars: {
    classe: 'caracteristiques',
    choix: {
      'rangee-1': { zone: 'creation.corps', ids: ['methode'], piece: 'options', rubrique: 'Méthode', classe: 'lignes methodes' },
      'rangee-2': { zone: 'creation.corps', ids: ['tirage', 'carac/'], piece: 'tirage', rubrique: 'Les dix 2d10', note: 'tirés' },
      'rangee-3': { zone: 'creation.corps', ids: ['augmentation/'], piece: 'repartition', rubrique: 'Augmentations de carrière', filet: true },
      'rangee-4': { zone: 'creation.corps', ids: ['destin', 'resilience'], piece: 'repartition', rubrique: 'Destin et Résilience', filet: true },
    },
    detail: { ruban: 'Profil', ids: ['carac/'], piece: 'profil' },
  },
  star: {
    classe: 'signe',
    choix: {
      'rangee-1': { zone: 'creation.corps', ids: ['tirage', 'signe'], piece: 'jet', note: 'tiré' },
      'rangees-2-3': { zone: 'creation.corps', ids: ['signe'], piece: 'liste', rubrique: 'Signe astral', classe: 'deux signes' },
      'rangee-4': { zone: 'creation.corps', ids: ['tirage'], piece: 'tables' },
    },
    detail: { ruban: { ligne: 'constellation' }, ids: ['signeChoisi'], piece: 'entite' },
  },
  'skills.race': {
    classe: 'competencesDeRace',
    choix: {
      corps: { zone: 'creation.corps', piece: 'paliers', rubrique: 'Compétences de race' },
      pied: { zone: 'creation.corps', ids: ['palier/'], rang: 0, piece: 'comptes', lit: true },
    },
    detail: { ruban: { ligne: 'note' }, ids: ['palier/'], piece: 'paliers', titre: 'Compétences de race' },
  },
  'skills.career': {
    classe: 'competencesDeCarriere',
    choix: {
      corps: { zone: 'creation.corps', piece: 'competences', rubrique: 'Compétences de carrière' },
      pied: { zone: 'creation.corps', ids: ['competence/'], piece: 'bareme', lit: true },
    },
    detail: { ruban: { ligne: 'note' }, ids: ['competence/'], piece: 'competence' },
  },
  'skills.talents': {
    classe: 'talents',
    choix: {
      'rangee-1': { zone: 'creation.corps', ids: ['acquis/'], piece: 'acquis', rubrique: 'Talents de race' },
      'rangee-2': { zone: 'creation.corps', ids: ['option/'], piece: 'options', rubrique: 'Au choix', classe: 'deux' },
      'rangee-3': { zone: 'creation.corps', ids: ['tirage', 'tire/', 'relance/', 'utilisation/'], piece: 'tires', filet: true },
      'rangee-4': { zone: 'creation.corps', ids: ['talentDeCarriere'], piece: 'options', rubrique: 'Talent de carrière', note: 'un seul', classe: 'deux', filet: true },
    },
    detail: { ruban: 'Talent de carrière', ids: ['talentDeCarriere', 'sorts'], piece: 'talent' },
  },
  trappings: {
    classe: 'possessions',
    choix: {
      'rangee-1': { zone: 'creation.corps', ids: ['bourse'], piece: 'bourse' },
      'rangee-2': { zone: 'creation.corps', piece: 'options', rubrique: 'Au choix', note: 'un seul', classe: 'trois' },
      'rangee-3': { zone: 'creation.corps', ids: ['dotations/'], rang: 0, piece: 'dotations', filet: true },
      'rangee-4': { zone: 'creation.corps', ids: ['dotations/'], rang: 1, piece: 'dotations', filet: true },
    },
    detail: { ruban: 'Possessions', ids: ['bourse', 'bagage'], piece: 'bagage' },
  },
  details: {
    classe: 'identite',
    choix: {
      'rangee-1': { zone: 'creation.corps', ids: ['sexe', 'nom', 'nom-d-emprunt', 'nomDuHeros'], piece: 'nom', rubrique: 'Nom', note: 'tiré ou écrit' },
      'rangee-3': { zone: 'creation.corps', ids: ['physique', 'age', 'taille', 'yeux', 'cheveux'], piece: 'physique', rubrique: 'Physique', note: 'un seul tirage', filet: true },
      'rangee-4': { zone: 'creation.corps', ids: ['choixYeux', 'choixSecondeCouleur'], piece: 'elements' },
    },
    detail: { ruban: 'Identité', ids: ['age', 'taille', 'yeux', 'cheveux', 'motivation', 'ambition/'], piece: 'identite' },
  },
  presentation: {
    classe: 'presentation ident',
    choix: {
      corps: { zone: 'creation.corps', ids: ['nom', 'espece', 'carriere', 'px', 'ohFickleFate', 'carac/'], piece: 'presentation' },
      pied: { zone: 'creation.corps', ids: ['motivation'], piece: 'ecrit' },
    },
    detail: { ruban: { heros: 'carriere' }, ids: ['nom'], piece: 'presentation' },
  },
};

/** La frise des pages (`etapes`) : celles d'avant l'ouverte cochées, l'ouverte en ruban et son rang, les clous de celles
 *  à venir, la suivante nommée ; la croix qui abandonne la création (`fermer`). Le rail se trace une fois posée
 *  (`tracerLaFrise`). */
function friseDesEtapes(etapes: readonly Bouton[], fermer: Bouton | undefined, d: DessinsDeLHote): string {
  const rang = etapes.findIndex((b) => b.presse);
  const etape = (b: Bouton, k: number) => (k < rang
    ? `<div class="etape faite" ${gesteDuBouton(b)}>${rond(d.icone('interface/fait'), 'Fait', '', 'menu', { marque: true })}<span class="rubrique">${esc(b.libelle)}</span></div>`
    : k === rang ? `<div class="etape en-cours" ${gesteDuBouton(b)}>${ruban(`${esc(b.libelle)}<small class="chiffres">${rang + 1}/${etapes.length}</small>`)}</div>`
      : `<div class="etape a-venir" ${gesteDuBouton(b)}><i class="clou"></i>${k === rang + 1 ? `<span class="rubrique">${esc(b.libelle)}</span>` : ''}</div>`);
  return `<div class="suite"><i class="rail"></i><i class="rail fait"></i>${etapes.map(etape).join('')}</div>${croix(d.icone('interface/fermer'), fermer ? gesteDuBouton(fermer) : '')}`;
}

/** Trace le rail de la frise posée sous `racine` : de la première page à la dernière, et sa part faite jusqu'à
 *  l'ouverte ; rien sans frise. */
export function tracerLaFrise(racine: ParentNode): void {
  const suite = racine.querySelector<HTMLElement>('#etapes .suite');
  if (!suite) return;
  const etapes = [...suite.querySelectorAll<HTMLElement>('.etape')];
  const centre = (e: HTMLElement) => e.offsetLeft + e.offsetWidth / 2;
  const debut = centre(etapes[0]);
  const poser = (rail: HTMLElement | null, fin: number) => rail && Object.assign(rail.style, { left: `${debut}px`, width: `${fin - debut}px` });
  poser(suite.querySelector<HTMLElement>('.rail:not(.fait)'), centre(etapes[etapes.length - 1]));
  poser(suite.querySelector<HTMLElement>('.rail.fait'), centre(suite.querySelector<HTMLElement>('.en-cours')!));
}

/** Un acquis du héros en création : sa rubrique et ses gains quand il retient quelque chose, ce qu'il retient ; sans
 *  rien de retenu, ses gains. */
const acquisDe = (a: Entite) => {
  const valeur = parId(a.elements, 'puce', 'valeur');
  const g = pucesDe(a.elements, 'gain/').map((p) => esc(texteDe(p))).join(' ');
  return ligne({ libelle: `${esc(a.nom)}${valeur && g ? compte(g) : ''}`, variante: 'empilee', cle: `acquis ${esc(a.nom)}`,
    ...(valeur ? { valeur: esc(valeur.libelle) } : { valeur: g, format: 'nombre' }) });
};

/** Le héros en création : sa figure, posée au rang de la page ouverte ; son nom, ses acquis ; le dernier geste de la
 *  page (la suivante ou l'engagement), armé tant qu'il se joue, et ceux d'avant (la précédente). */
function herosEnCreation(heros: Entite | undefined, pose: number, gestes: readonly Bouton[], d: DessinsDeLHote): string {
  const avance = gestes[gestes.length - 1];
  const retours = gestes.slice(0, -1);
  return `<div class="niche laiton"><div>${figure(pose)}</div></div>
    <div class="acquis">${nomme({ texte: esc(heros?.nom ?? ''), taille: 'grand', cle: 'nom du héros' })}${(heros?.elements ?? []).flatMap((e) => (e.type === 'entite' ? [acquisDe(e)] : [])).join('')}
      <div class="gestes">${avance ? plaque(`${esc(avance.libelle)} ${picto(d.icone('interface/chevron-droit'), 16, '', 2)}`, gesteDuBouton(avance), { armee: avance.refus === null, fermee: avance.refus !== null }) : ''}
        ${retours.map((b) => plaque(`${picto(d.icone('interface/chevron-gauche'), 15, '', 2)} ${esc(b.libelle)}`, gesteDuBouton(b), { taille: 'petite' })).join('')}</div></div>`;
}

/** Le ruban du détail : son mot, la ligne de la page du pressé qui le porte, ou le libellé de la puce du héros. */
const rubanDu = (ruban: NonNullable<DispositionDeLaPage['detail']>['ruban'], pressee: Element | undefined, heros: Entite | undefined) =>
  (typeof ruban === 'string' ? ruban : 'ligne' in ruban ? parId(pageDe(pressee)?.elements, 'ligne', ruban.ligne)?.texte ?? '' : parId(heros?.elements, 'puce', ruban.heros)?.libelle ?? '');

/** La création au gabarit (`GABARITS.creation`) sur les zones `z` : la frise des pages du titre (`Ligne.etapes`) et la
 *  croix du bouton qui ouvre la création ; le choix de la page ouverte, chaque place de sa disposition (`CREATION`) sa
 *  pièce ; le détail de l'élément pressé (`o.pressee`, le premier sinon) ; le héros en création (la page du bouton
 *  pressé de `groupe.gestes`) et les gestes de la page ; le groupe au socle. Vide sans page ouverte. */
export function creationDuHeros(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, o: { pressee?: string } = {}): string {
  const etapes = (z['creation.titre'] ?? []).find((l): l is Ligne & { etapes: Bouton[] } => !!l.etapes)?.etapes;
  const ouverte = etapes?.find((b) => b.presse);
  if (!etapes || !ouverte) return '';
  const disposition = CREATION[ouverte.id as PageDeCreation];
  const creer = z['groupe.gestes']?.find((b) => b.page);
  const placees = Object.values(disposition.choix).filter((p) => p.ids && !p.lit).flatMap((p) => elementsDeLaPlace(p, z));
  const contenus = Object.fromEntries(Object.entries(disposition.choix).map(([nom, p]) => {
    const els = p.ids ? elementsDeLaPlace(p, z) : (z['creation.corps'] ?? []).filter((e) => !placees.includes(e));
    return [nom, els.length ? `${p.filet ? filet({ fondu: true, losange: true }) : ''}${PIECES[p.piece](els, p, d, o.pressee, creer?.page)}` : ''];
  }));
  const detail = disposition.detail;
  const ouverts = detail ? elementsDeLaPlace({ zone: 'creation.corps', ids: detail.ids }, z) : [];
  const pressee = ouverts.find((e) => e.id === o.pressee) ?? ouverts[0];
  const rang = etapes.indexOf(ouverte) + 1;
  const cadres = [
    '<div id="mur" class="bois"></div>',
    `<div class="place-cadre" ${place(CADRES.etapes)}>${cadre(friseDesEtapes(etapes, creer, d), { fond: 'bois', attrs: 'id="etapes" data-piece="etapes"' })}</div>`,
    cadreA(CADRES.choix, auxPlaces('choix', contenus, 'creationDuHeros'), { classe: disposition.classe, attrs: 'id="choix" data-piece="choix"' }),
    detail ? cadreA(CADRES.detail, `<div class="page-c">${DETAILS[detail.piece](ouverts, pressee, d, detail.titre, creer?.page)}</div>`, { ruban: esc(rubanDu(detail.ruban, pressee, creer?.page)), classe: disposition.classe, attrs: 'id="detail" data-piece="detail"' }) : '',
    cadreA(CADRES['heros-neuf'], herosEnCreation(creer?.page, rang / etapes.length, z['creation.gestes'] ?? [], d), { fond: 'bois', attrs: 'id="heros-neuf" data-piece="heros-neuf"' }),
  ].join('');
  const cartes = (z['groupe.heros'] ?? []).map((e) => carteDeLEntite({ ...e, elements: e.elements.filter(dansLaCarte) }, d));
  return ecran({ nom: ouverte.libelle, cadres, ...(cartes.length ? { socle: { cartes } } : {}) });
}

