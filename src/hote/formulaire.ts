/**
 * LE FORMULAIRE TIRÉ DU SCHÉMA À L'ÉCRAN D'UN HÔTE (#3606, #4020) : les éléments qui écrivent chaque champ d'une donnée
 * (`champsDuFormulaire`, `src/noyau/edition/formulaire.ts`), d'id `valeur/<chemin>…`, pour tout porteur (l'éditeur de
 * carte, `editeur/`). Un formulaire et le choix d'une valeur jouent le verbe `valeur`, `args` le
 * porteur, le chemin et la valeur saisie (`valeurDuFormulaire` le relit) ; un bouton joue le geste
 * (`GesteDuFormulaire`) que l'écrivain du porteur emballe (`EcrivainDuFormulaire`).
 */
import {
  ariteDuNoeud, bornesAuPoint, catalogueDu, champDeLElement, champsDeclares, champsDuRecord, champsOfferts, choixDuNoeud, clesPosees, cleDeLElement, designeDesEntrees, elementDuNoeud, elementsACleLibre,
  estChampDAdresse, etatDeLAdresse, formeAuPoint, identiteFigee, identiteTenue, PHRASE_REFUS, recordDuNoeud, unionDuNoeud, valeurNeuveDe, varianteCourante, variantesAChoisir,
  type CheminsOfferts, type FieldDesc, type RefusDeValeur, type Segment, type SourceDeLEdition,
} from '../noyau/index';
import { t } from '../i18n';
import { coupeAuMot } from '../lib/coupeAuMot.mjs';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { memoParIdentite } from '../lib/memoParIdentite';
import { estObjet } from '../lib/objet.mjs';
import { bouton, choix, elementsDesGestes, ligne, SANS_BORNE, type Bouton, type Choix, type Formulaire, type Jeu, type Ligne } from './elements';
import { renduDe, type ArgumentDuGeste, type GesteDeLaFenetre } from './gestes';
import { enTexte } from '../lib/enTexte';

/** Un geste d'un formulaire tiré du schéma sur le porteur `P` : écrire `valeur` au chemin `chemin` (absente : le champ
 *  se retire, l'élément d'une liste en part), monter l'élément de liste au chemin `chemin` avant le précédent, ou
 *  resceller l'adresse de prose au chemin `chemin`. */
export type GesteDuFormulaire<P> = { geste: 'valeur'; porteur: P; chemin: Segment[]; valeur?: unknown } | { geste: 'monter' | 'resceller'; porteur: P; chemin: Segment[] };

/** Ce qu'un porteur de formulaire donne à ses éléments : lui-même, en JSON, en tête des arguments du verbe `valeur` et
 *  dans chaque geste de ses boutons (`GesteDuFormulaire`), le jeu qui emballe un tel geste, et, s'il change l'identité
 *  d'un élément de liste à clé, le formulaire qui la change à son chemin, d'identifiant courant `id`. */
export interface EcrivainDuFormulaire<P = unknown> {
  porteur: P;
  emballe(geste: GesteDuFormulaire<P>): Jeu;
  identifie?(chemin: Segment[], id: string): Formulaire;
  /** Les préfixes d'id des éléments que le dessin rend (`dessine`) ; tous sans eux. */
  branches?: readonly string[];
}

/** L'élément d'id `id`, ou l'un de ceux qu'il porte (`<id>/…`), est-il sous l'un des préfixes `branches` ? Tous le sont
 *  sans eux. */
export const dessine = (branches: readonly string[] | undefined, id: string): boolean =>
  !branches || branches.some((b) => id.startsWith(b) || b.startsWith(id));

/** Le formulaire de `ecrivain` qui change l'identité que la liste de nœud `noeud` tient à son élément `e`, au chemin
 *  `la` (`identiteTenue`, `EcrivainDuFormulaire.identifie`), hors d'une clé que le code fige (`identiteFigee`) ; aucun
 *  sinon. */
function identiteDeLElement(ecrivain: EcrivainDuFormulaire, f: FieldDesc, e: unknown, la: Segment[]): Formulaire[] {
  const [cle] = identiteTenue(f.noeud, e);
  return cle === undefined || !ecrivain.identifie || identiteFigee(f.noeud, e, catalogueDu(f.contexte ?? {})) ? [] : [ecrivain.identifie(la, enTexte((e as Record<string, unknown>)[cle]))].filter((i) => dessine(ecrivain.branches, i.id));
}

/** Le jeu qui écrit `valeur` au chemin `chemin` du porteur de `ecrivain` (absente : le champ se retire). */
const ecrire = (ecrivain: EcrivainDuFormulaire, chemin: Segment[], valeur?: unknown): Jeu =>
  ecrivain.emballe({ geste: 'valeur', porteur: ecrivain.porteur, chemin, ...(valeur === undefined ? {} : { valeur }) });

/** Un élément d'un formulaire tiré du schéma. */
export type ElementDuFormulaire = Choix | Ligne | Bouton | Formulaire;

/** Le refus `refus` d'une valeur écrite au chemin `chemin` (`RefusDeValeur`), dit à l'auteur, la règle enfreinte
 *  telle qu'elle se dit. */
export const refusDeValeurDit = (refus: RefusDeValeur, chemin: readonly Segment[]): string =>
  typeof refus === 'object' ? t('ecran.formulaire.valeur.refus.regle', { chemin: chemin.join('/'), regle: refus.regle }) : t(`ecran.formulaire.valeur.refus.${refus}`, { chemin: chemin.join('/') });

/** Les éléments du formulaire de champs `champs` du porteur que sert `ecrivain`, de donnée `donnee`
 *  (`elementsDuFormulaire`), la saisie de texte (`SAISIES_DE_TEXTE`) d'un geste `valeur` optionnelle là où le retrait de
 *  son champ s'écrit (`retire`) : laissée vide, la valeur part absente, qui le retire ; puis, après les éléments de
 *  chacun de ses retraits déclarés `retraits`, « Retirer » (`retraitDeclare`). */
export function elementsDuFormulaireTire<P>(ecrivain: EcrivainDuFormulaire<P>, champs: readonly FieldDesc[], donnee: unknown, retire: (chemin: readonly Segment[]) => boolean, retraits: CheminsOfferts): ElementDuFormulaire[] {
  const elements = elementsDuFormulaire(ecrivain as EcrivainDuFormulaire, champs, donnee as Record<string, unknown>).map((e) => {
    if (e.type !== 'formulaire' || e.verbe !== 'valeur' || !e.champs.some((c) => SAISIES_DE_TEXTE.includes(c.type))) return e;
    const [, chemin] = e.champs;
    return chemin.type === 'fixe' && retire(chemin.valeur as Segment[]) ? { ...e, champs: e.champs.map((c) => (SAISIES_DE_TEXTE.includes(c.type) ? { ...c, optionnel: true } : c)) } : e;
  });
  return retraits.reduce((els, chemin) => retraitDeclare(ecrivain as EcrivainDuFormulaire, els, [...chemin]), elements);
}

/** Ce que les éléments d'un dessin offrent d'écrire à un chemin : ses formulaires du verbe `valeur` qui posent leur
 *  porteur, et le jeu de chaque valeur de ses choix. */
interface OffertsAuChemin { formulaires: { porteur: unknown; formulaire: Formulaire }[]; jeux: Jeu[] }

/** Les offres de chaque dessin par chemin écrit, en JSON, retenues par dessin : un dessin ne change pas. */
const offertsParChemin = memoParIdentite((elements: readonly ElementDuFormulaire[]): ReadonlyMap<string, OffertsAuChemin> => {
  const parChemin = new Map<string, OffertsAuChemin>();
  const au = (chemin: unknown): OffertsAuChemin => {
    const cle = JSON.stringify(chemin);
    const offerts = parChemin.get(cle) ?? { formulaires: [], jeux: [] };
    parChemin.set(cle, offerts);
    return offerts;
  };
  for (const e of elements) {
    if (e.type === 'formulaire' && e.verbe === 'valeur') {
      const [porteur, chemin] = e.champs;
      if (porteur?.type === 'fixe' && chemin?.type === 'fixe') au(chemin.valeur).formulaires.push({ porteur: porteur.valeur, formulaire: e });
    } else if (e.type === 'choix' || e.type === 'liste') {
      let lu: unknown;
      let offerts: OffertsAuChemin | undefined;
      for (const { jeu } of e.valeurs) {
        const chemin = 'args' in jeu ? jeu.args[1] : undefined;
        if (!Array.isArray(chemin)) continue;
        if (chemin !== lu) offerts = au(lu = chemin);
        offerts!.jeux.push(jeu);
      }
    }
  }
  return parChemin;
});

/** Ce que joue le formulaire `jeu` du verbe `valeur` parmi les éléments `elements` : son porteur, son chemin et sa
 *  valeur saisie (absente : le champ se retire), quand un formulaire des éléments porte ce porteur et ce chemin, ou
 *  qu'une valeur d'un de leurs choix, à ce porteur et à ce chemin, joue ce jeu même ; `undefined` sinon. */
export function valeurDuFormulaire(elements: readonly unknown[], jeu: unknown): Extract<GesteDuFormulaire<unknown>, { geste: 'valeur' }> | undefined {
  if (!estObjet(jeu) || Object.keys(jeu).length !== 2 || jeu.type !== 'valeur' || !Array.isArray(jeu.args)) return undefined;
  const [porteur, chemin, ...valeur] = jeu.args as unknown[];
  if (!Array.isArray(chemin)) return undefined;
  const offerts = offertsParChemin(elements as readonly ElementDuFormulaire[]).get(JSON.stringify(chemin));
  const formulaire = offerts?.formulaires.find((f) => memeJsonCanonique(f.porteur, porteur))?.formulaire;
  const [, , neuve, cle] = formulaire?.champs ?? [];
  if (cle?.nom === CLE_AJOUTEE && neuve?.type === 'fixe') {
    const [posee, saisie] = valeur;
    return valeur.length === 2 && memeJsonCanonique(posee, neuve.valeur) && typeof saisie === 'string'
      ? { geste: 'valeur', porteur, chemin: [...(chemin as Segment[]), saisie], valeur: posee } : undefined;
  }
  const offert = formulaire !== undefined || offerts?.jeux.some((j) => memeJsonCanonique(j, jeu));
  return offert && valeur.length <= 1 ? { geste: 'valeur', porteur, chemin: chemin as Segment[], ...(valeur.length ? { valeur: valeur[0] } : {}) } : undefined;
}

/** Le pas d'une saisie de nombre qui n'est pas entier. */
const PAS_D_UN_REEL = 0.01;

/** L'argument `nom` du verbe `valeur`, posé à `valeur` (`fixe`). */
const fixe = (nom: string, valeur: unknown): ArgumentDuGeste => ({ nom, optionnel: false, saisie: 'fixe', libelle: null, valeur, valeurs: null, bornes: null, note: null, champs: null });

/** L'argument de la valeur saisie du champ `f`, de valeur courante `valeur` (`undefined` : absent), au chemin `ici` : un
 *  choix parmi ceux que son contexte y pose (`FieldDesc.contexte`), sinon parmi ses valeurs (`choixDuNoeud`), un
 *  nombre entre ses bornes (`FieldDesc.bornes`, ou celles du nombre qu'admet son nœud, `bornesAuPoint`), au pas de 1
 *  s'il est entier, un texte, ou du JSON. */
function argumentDeValeur(f: FieldDesc, valeur: unknown, ici: readonly Segment[]): ArgumentDuGeste {
  const choix = f.contexte?.choix(ici) ?? choixDuNoeud(f.noeud, catalogueDu(f.contexte ?? {}))?.map((o) => ({ valeur: o.valeur, libelle: o.libelle, refus: null }));
  const base = { nom: 'valeur', optionnel: false, libelle: f.label, valeur: valeur ?? null, valeurs: null, bornes: null, note: null, champs: null };
  if (choix) return { ...base, saisie: 'choix', valeurs: [...choix] };
  const nombre = f.kind === 'number' ? f.bornes ?? null : bornesAuPoint(f.noeud, valeur);
  if (nombre !== undefined) return { ...base, saisie: 'nombre', bornes: { min: nombre?.min ?? SANS_BORNE.min, max: nombre?.max ?? SANS_BORNE.max, pas: nombre?.entier ? 1 : PAS_D_UN_REEL } };
  return { ...base, saisie: f.kind === 'text' ? 'texte' : f.kind === 'textarea' ? 'multiligne' : 'json' };
}

/** L'élément du geste d'id `cle`, de verbe `verbe` et d'arguments `args`, rendu par `renduDe` et dessiné par
 *  `elementsDesGestes` (un choix, en liste au-delà de `CHOIX_EN_BOUTONS`, en liste quel que soit son compte parmi des
 *  `entrees`, ou un formulaire), libellé `libelle` d'après son rendu. */
function elementDuGeste(cle: string, verbe: string, args: ArgumentDuGeste[], libelle: (rendu: GesteDeLaFenetre['rendu']) => string, entrees: boolean): Bouton | Choix | Formulaire {
  const lu = renduDe(args);
  const rendu = entrees && lu.rendu === 'choix' ? { ...lu, rendu: 'liste' as const } : lu;
  return elementsDesGestes([{ cle, verbe, libelle: libelle(rendu.rendu), arguments: args, ...rendu, attendu: false, ouvert: true, raison: null, reglage: false }])[0];
}

/** L'élément qui écrit au champ `f`, au chemin `chemin` du porteur de `ecrivain`, la valeur de son argument `a` : le geste
 *  `valeur` qui pose le porteur et le chemin (`elementDuGeste`), son choix parmi des entrées si son nœud désigne des
 *  entrées (`designeDesEntrees`), hors du choix des variantes d'une union (`unionDuNoeud`), ensemble fermé. */
const elementDeValeur = (id: string, ecrivain: EcrivainDuFormulaire, chemin: Segment[], f: FieldDesc, a: ArgumentDuGeste): Bouton | Choix | Formulaire =>
  elementDuGeste(id, 'valeur', [fixe('porteur', ecrivain.porteur), fixe('chemin', chemin), a], (rendu) => (rendu === 'formulaire' ? t('ecran.formulaire.valeur.ecrire') : f.label), designeDesEntrees(f.noeud) && !unionDuNoeud(f.noeud, catalogueDu(f.contexte ?? {})));

/** Les saisies de texte, qui, laissées vides, retirent leur champ. */
const SAISIES_DE_TEXTE: readonly string[] = ['saisieTexte', 'saisieMultiligne'];

/** Les éléments `elements` d'un formulaire du porteur de `ecrivain` où « Retirer » du retrait déclaré au chemin `chemin`,
 *  d'id `valeur/<chemin>/retirer`, libellé de la ligne de son objet, suit le dernier élément sous ce chemin, jouant
 *  le geste `valeur` sans valeur (`GesteDuFormulaire`) ; tels quels si aucun n'y est. */
function retraitDeclare(ecrivain: EcrivainDuFormulaire, elements: ElementDuFormulaire[], chemin: Segment[]): ElementDuFormulaire[] {
  const id = `valeur/${chemin.join('/')}`;
  if (!dessine(ecrivain.branches, `${id}/retirer`)) return elements;
  const tete = elements.find((e): e is Ligne => e.type === 'ligne' && e.id === id);
  const fin = elements.map((e) => e.id === id || e.id.startsWith(`${id}/`)).lastIndexOf(true);
  if (!tete || fin < 0) return elements;
  return [...elements.slice(0, fin + 1), bouton(`${id}/retirer`, t('ecran.formulaire.valeur.retirer', { libelle: tete.texte }), ecrire(ecrivain, chemin)), ...elements.slice(fin + 1)];
}

/** Les champs offerts du nœud `noeud` à la donnée `objet` (`champsOfferts`, hors des discriminants `tenus`), sous le champ
 *  `f` au chemin `ici` : ceux que son contexte offre (`FieldDesc.contexte`), dans ce contexte, vidables si aucun porteur
 *  ne les exige (`ContexteDuChamp.exige`). */
const champsSous = (ecrivain: EcrivainDuFormulaire, f: FieldDesc, ici: Segment[], noeud: unknown, objet: Record<string, unknown>, tenus?: readonly string[]): FieldDesc[] => {
  const { contexte } = f;
  const champs = champsOfferts(noeud, objet, tenus, catalogueDu(contexte ?? {})).filter((c) => dessine(ecrivain.branches, `valeur/${[...ici, c.key].join('/')}`));
  return contexte
    ? champs.filter((c) => contexte.offert([...ici, c.key])).map((c) => ({ ...c, nullable: c.nullable && !contexte.exige([...ici, c.key]), contexte }))
    : champs;
};

/** Les éléments du formulaire tiré du schéma des champs `champs` (`FieldDesc`) du porteur de `ecrivain`, de donnée
 *  `donnee`, au chemin `chemin` : ceux de chaque champ (`elementsDuChamp`), à plat. */
function elementsDuFormulaire(ecrivain: EcrivainDuFormulaire, champs: readonly FieldDesc[], donnee: Record<string, unknown>, chemin: Segment[] = []): ElementDuFormulaire[] {
  return champs.flatMap((f) => elementsDuChamp(ecrivain, f, donnee[f.key], [...chemin, f.key]));
}

/** Les éléments du champ `f` du porteur de `ecrivain`, de valeur `valeur` (`undefined` : absent), au chemin `ici`, d'id
 *  `valeur/<chemin>`, chacun jouant le geste `valeur` (`GesteDuFormulaire`), sans les clés `tenus` (l'identité que
 *  tient la liste qui le porte, `identiteTenue`). Un objet (`champsDeclares`)
 *  présent : son libellé, ses champs offerts (`champsOfferts`), et « Retirer » si son absence est admise ; absent ou
 *  vide (`null`, un objet nullable) : « Ajouter » (`ajoutDeLObjet`). Une union nommée : sa variante (`elementsDeLUnion`). Une
 *  liste : ses éléments (`elementsDeLaListe`). Un record dont les clés sont posées (`clesPosees`) : ses entrées (`elementsDuRecord`) ;
 *  à clé ouverte, ses entrées et l'ajout d'une clé (`elementsDuRecordOuvert`). Un objet d'une union sans variantes nommées : son libellé et les champs
 *  de la branche qu'il dessine (`formeAuPoint`), et « Retirer » si son absence est admise. Tout autre champ : l'élément de sa valeur (`elementDeValeur`), puis, si
 *  son absence est admise, « Aucune » sous un choix, pressé quand il est absent ou vide (`null`), ou « Retirer » sous un champ présent.
 *  « Retirer » ne se pose que là où son contexte écrit le champ entier (`ContexteDuChamp.ecrivable`). */
function elementsDuChamp(ecrivain: EcrivainDuFormulaire, f: FieldDesc, valeur: unknown, ici: Segment[], tenus: readonly string[] = []): ElementDuFormulaire[] {
  const id = `valeur/${ici.join('/')}`;
  if (!dessine(ecrivain.branches, id)) return [];
  const cat = catalogueDu(f.contexte ?? {});
  const retirable = valeur != null && f.nullable && dessine(ecrivain.branches, `${id}/retirer`) && (f.contexte?.ecrivable(ici, valeur) ?? true);
  const retirer = retirable ? [bouton(`${id}/retirer`, t('ecran.formulaire.valeur.retirer', { libelle: f.label }), ecrire(ecrivain, ici))] : [];
  if (f.contexte && estChampDAdresse(f.noeud)) return elementsDeLAdresse(ecrivain, f, valeur, ici, retirer, f.contexte.source);
  if (champsDeclares(f.noeud)) {
    if (valeur == null) return ajoutDeLObjet(ecrivain, f, ici);
    const objet = valeur as Record<string, unknown>;
    return [ligne(id, f.label), ...elementsDuFormulaire(ecrivain, champsSous(ecrivain, f, ici, f.noeud, objet, tenus), objet, ici), ...retirer];
  }
  if (unionDuNoeud(f.noeud, cat)) return elementsDeLUnion(ecrivain, f, valeur, ici, tenus);
  if (elementDuNoeud(f.noeud) !== undefined) return elementsDeLaListe(ecrivain, f, valeur, ici, retirer);
  if (clesPosees(f, ici, cat)) return elementsDuRecord(ecrivain, f, valeur, ici, retirer);
  if (recordDuNoeud(f.noeud)) return elementsDuRecordOuvert(ecrivain, f, valeur, ici, retirer);
  const forme = formeAuPoint(f.noeud, valeur, cat)?.noeud;
  if (estObjet(valeur) && champsDeclares(forme)) return [ligne(id, f.label), ...elementsDuFormulaire(ecrivain, champsSous(ecrivain, f, ici, forme, valeur, tenus), valeur, ici), ...retirer];
  const a = argumentDeValeur(f, valeur, ici);
  const aucune = a.saisie === 'choix' && f.nullable && dessine(ecrivain.branches, `${id}/aucune`) ? [bouton(`${id}/aucune`, t('ecran.formulaire.valeur.aucune'), ecrire(ecrivain, ici), valeur == null)] : [];
  return [elementDeValeur(id, ecrivain, ici, f, a), ...(a.saisie === 'choix' ? aucune : retirer)];
}

/** Les éléments du champ adresse de prose `f` (`estChampDAdresse`), de valeur `valeur`, au chemin `ici`, « Retirer »
 *  `retirer`, sur le `Source/` `source` : absente, le choix de son livre (`ajoutDeLObjet`), ou, sans `Source/` servi, la
 *  ligne qui le dit ; présente, son libellé, ses champs offerts (son empreinte jamais), ses fragments seulement sur son
 *  chapitre chargé, puis ce que dit son état (`etatDeLAdresse`) : le `Source/` absent, le chapitre à choisir, qui se
 *  charge ou introuvable, le passage qu'elle résout, ou le refus du parseur (`PHRASE_REFUS`), et, d'une empreinte qui
 *  diverge, « Resceller après relecture » (le geste `resceller`). */
function elementsDeLAdresse(ecrivain: EcrivainDuFormulaire, f: FieldDesc, valeur: unknown, ici: Segment[], retirer: Bouton[], source: SourceDeLEdition): ElementDuFormulaire[] {
  const id = `valeur/${ici.join('/')}`;
  const sansSource = ligne(`${id}/etat`, t('ecran.formulaire.adresse.sansSource'));
  if (valeur === undefined) return source.manifeste ? ajoutDeLObjet(ecrivain, f, ici) : [sansSource];
  const adresse = valeur as Parameters<typeof etatDeLAdresse>[1];
  const etat = etatDeLAdresse(source, adresse);
  const charge = etat.etat === 'resolue' || etat.etat === 'refusee';
  const champs = champsSous(ecrivain, f, ici, f.noeud, adresse as unknown as Record<string, unknown>).filter((c) => charge || c.key !== 'parts');
  const dit = (texte: string) => [ligne(`${id}/etat`, texte)];
  const lignes = !dessine(ecrivain.branches, `${id}/etat`) ? [] : etat.etat === 'sansSource' ? [sansSource]
    : etat.etat === 'resolue' ? (etat.md ? dit(t('ecran.formulaire.adresse.passage', { texte: coupeAuMot(etat.md, LONGUEUR_DU_PASSAGE) })) : [])
      : etat.etat === 'refusee' ? dit(etat.erreur.fragment === undefined ? PHRASE_REFUS[etat.erreur.error] : t('ecran.formulaire.adresse.refus', { rang: etat.erreur.fragment + 1, phrase: PHRASE_REFUS[etat.erreur.error] }))
        : dit(t(`ecran.formulaire.adresse.${etat.etat}`));
  const resceller = etat.etat === 'refusee' && etat.erreur.error === 'empreinte-divergente' && dessine(ecrivain.branches, `${id}/resceller`)
    ? [bouton(`${id}/resceller`, t('ecran.formulaire.adresse.resceller'), ecrivain.emballe({ geste: 'resceller', porteur: ecrivain.porteur, chemin: ici }))] : [];
  return [ligne(id, f.label), ...elementsDuFormulaire(ecrivain, champs, adresse as unknown as Record<string, unknown>, ici), ...lignes, ...resceller, ...retirer];
}

/** Le plus long passage qu'une adresse de prose montre, en caractères (`coupeAuMot`). */
const LONGUEUR_DU_PASSAGE = 240;

/** Les éléments du champ record `f` dont les clés sont posées (`clesPosees`), de valeur `valeur`, au chemin `ici`. */
function elementsDuRecord(ecrivain: EcrivainDuFormulaire, f: FieldDesc, valeur: unknown, ici: Segment[], retirer: Bouton[]): ElementDuFormulaire[] {
  const id = `valeur/${ici.join('/')}`;
  const libelleAjout = t('ecran.formulaire.valeur.ajouter', { libelle: f.label });
  const cat = catalogueDu(f.contexte ?? {});
  const ajoutDessine = dessine(ecrivain.branches, `${id}/ajouter`);
  if (!estObjet(valeur)) return ajoutDessine && champsDuRecord(f, {}, ici, cat).length ? [bouton(`${id}/ajouter`, libelleAjout, ecrire(ecrivain, ici, valeurNeuveDe(f.noeud, cat)))] : [];
  const champs = champsDuRecord(f, valeur, ici, cat);
  const noeudDeListe = recordDuNoeud(f.noeud)!.valeur;
  if (elementDuNoeud(noeudDeListe) === undefined) return [ligne(id, f.label), ...elementsDuFormulaire(ecrivain, champs, valeur, ici), ...retirer];

  const clesPresentes = new Set(Object.keys(valeur));
  const presents = champs.filter(({ key }) => clesPresentes.has(key));
  const neuve = valeurNeuveDe(noeudDeListe, cat);
  const ajouts = !ajoutDessine ? [] : champs.flatMap(({ key, label }) => {
    const chemin = [...ici, key];
    return clesPresentes.has(key) || !(f.contexte?.ecrivable(chemin, undefined) ?? true)
      ? [] : [bouton(`${id}/ajouter/${key}`, label, { type: 'valeur', args: [ecrivain.porteur, chemin, neuve] })];
  });
  const ajout = ajouts.length ? [choix(`${id}/ajouter`, libelleAjout, ajouts, 'liste')] : [];
  const elements = elementsDuFormulaire(ecrivain, presents, valeur, ici);
  const avecRetraits = ariteDuNoeud(noeudDeListe) !== undefined ? elements : presents.reduce((els, champ) => {
    const chemin = [...ici, champ.key];
    return champ.nullable && (champ.contexte?.ecrivable(chemin, valeur[champ.key]) ?? true)
      ? retraitDeclare(ecrivain, els, chemin) : els;
  }, elements);
  return [ligne(id, f.label), ...avecRetraits, ...ajout, ...retirer];
}

/** Les éléments du champ record à clé ouverte `f` (`recordDuNoeud`, sans `clesPosees`), de valeur `valeur`, au chemin
 *  `ici`, « Retirer » `retirer` : présent, son libellé, chacune de ses entrées (`champsDuRecord`), comme les champs d'un
 *  objet, chacune retirée là où son record ne l'exige pas, le formulaire « Ajouter » d'une clé (`ajoutDUneCle`), et
 *  « Retirer » ; absent, « Ajouter », qui le pose vide (`valeurNeuveDe`). */
function elementsDuRecordOuvert(ecrivain: EcrivainDuFormulaire, f: FieldDesc, valeur: unknown, ici: Segment[], retirer: Bouton[]): ElementDuFormulaire[] {
  const cat = catalogueDu(f.contexte ?? {});
  const id = `valeur/${ici.join('/')}`;
  const ajoutDessine = dessine(ecrivain.branches, `${id}/ajouter`);
  if (!estObjet(valeur)) return ajoutDessine ? [bouton(`${id}/ajouter`, t('ecran.formulaire.valeur.ajouter', { libelle: f.label }), ecrire(ecrivain, ici, valeurNeuveDe(f.noeud, cat)))] : [];
  return [ligne(id, f.label), ...elementsDuFormulaire(ecrivain, champsDuRecord(f, valeur, ici, cat), valeur, ici), ...(ajoutDessine ? [ajoutDUneCle(ecrivain, f, ici)] : []), ...retirer];
}

/** Le formulaire « Ajouter » d'une clé au record à clé ouverte `f`, au chemin `ici`, d'id `valeur/<chemin>/ajouter`, du
 *  verbe `valeur` : le porteur, le chemin et la valeur neuve d'une entrée (`valeurNeuveDe`) fixés, puis la saisie de sa
 *  clé, que le nœud de clé du record juge (`valeurDuFormulaire` le relit). */
function ajoutDUneCle(ecrivain: EcrivainDuFormulaire, f: FieldDesc, ici: Segment[]): Formulaire {
  const cle: ArgumentDuGeste = { nom: CLE_AJOUTEE, optionnel: false, saisie: 'texte', libelle: t('ecran.formulaire.valeur.cle'), valeur: '', valeurs: null, bornes: null, note: null, champs: null };
  const neuve = valeurNeuveDe(recordDuNoeud(f.noeud)!.valeur, catalogueDu(f.contexte ?? {}));
  return elementDuGeste(`valeur/${ici.join('/')}/ajouter`, 'valeur', [fixe('porteur', ecrivain.porteur), fixe('chemin', ici), fixe('valeur', neuve), cle], () => t('ecran.formulaire.valeur.ajouter', { libelle: f.label }), false) as Formulaire;
}

/** Le nom de la saisie de la clé du formulaire qui ajoute une clé à un record à clé ouverte (`ajoutDUneCle`). */
const CLE_AJOUTEE = 'cle';

/** Les éléments du champ union `f` (`unionDuNoeud`), de valeur `valeur`, au chemin `ici`, les discriminants `tenus` déjà
 *  choisis : le choix de sa variante, d'id `valeur/<chemin>/<discriminant>` (`…/forme` d'une union sans discriminant),
 *  chacune posant sa valeur (celles que son
 *  contexte y pose, `FieldDesc.contexte`, sinon `variantesAChoisir`), suivi de « Aucune » si son absence est
 *  admise ; puis, de la variante courante, une union
 *  choisie sous le même chemin, ses champs offerts, les éléments de sa liste (`elementsDeLaListe`) ou la saisie
 *  de sa valeur hors objet (le nombre d'une formule). */
function elementsDeLUnion(ecrivain: EcrivainDuFormulaire, f: FieldDesc, valeur: unknown, ici: Segment[], tenus: readonly string[] = []): ElementDuFormulaire[] {
  const cat = catalogueDu(f.contexte ?? {});
  const id = `valeur/${ici.join('/')}`;
  const u = unionDuNoeud(f.noeud, cat)!;
  const idDuChoix = `${id}/${u.discriminant || 'forme'}`;
  const aucune = f.nullable && dessine(ecrivain.branches, `${idDuChoix}/aucune`) ? [bouton(`${idDuChoix}/aucune`, t('ecran.formulaire.valeur.aucune'), ecrire(ecrivain, ici), valeur == null)] : [];
  const courante = varianteCourante(u, valeur);
  const choisis = [...tenus, u.discriminant];
  const suite = (): ElementDuFormulaire[] => {
    if (!courante) return [];
    if (unionDuNoeud(courante.noeud, cat)) return elementsDeLUnion(ecrivain, { ...f, label: courante.libelle, nullable: false, noeud: courante.noeud }, valeur, ici, choisis);
    if (elementDuNoeud(courante.noeud) !== undefined) return elementsDeLaListe(ecrivain, { ...f, label: courante.libelle, noeud: courante.noeud }, valeur, ici, []);
    if (!champsDeclares(courante.noeud)) {
      const scalaire = { ...f, label: courante.libelle, noeud: courante.noeud };
      return [elementDeValeur(id, ecrivain, ici, scalaire, argumentDeValeur(scalaire, valeur, ici))];
    }
    const objet = valeur as Record<string, unknown>;
    return elementsDuFormulaire(ecrivain, champsSous(ecrivain, f, ici, courante.noeud, objet, choisis), objet, ici);
  };
  const variantes = dessine(ecrivain.branches, idDuChoix) ? f.contexte?.choix(ici) ?? variantesAChoisir(f.noeud, valeur, cat)!.map((v) => ({ valeur: v.valeur, libelle: v.libelle, refus: null })) : undefined;
  const choixDeLaVariante: ArgumentDuGeste | undefined = variantes && { nom: 'valeur', optionnel: false, saisie: 'choix', libelle: f.label, valeur: valeur ?? null, valeurs: [...variantes], bornes: null, note: null, champs: null };
  return [...(choixDeLaVariante ? [elementDeValeur(idDuChoix, ecrivain, ici, f, choixDeLaVariante)] : []), ...aucune, ...suite()];
}

/** Les éléments du champ liste `f` (`elementDuNoeud`), de valeur `valeur`, au chemin `ici` : présente, son libellé puis
 *  chacun de ses éléments, au chemin de son rang (`champDeLElement`), la clé qui l'identifie à son libellé
 *  (`cleDeLElement`, sinon son identifiant s'il en porte un, #3606), ses éléments hors de l'identité que la liste tient
 *  (`identiteTenue`), le formulaire qui change cette identité (`identiteDeLElement`), « Retirer » (le geste `valeur`
 *  sans valeur à son rang) et, hors du premier, « Monter » (le geste `monter` à son rang) ; puis « Ajouter »
 *  (`ajoutALaListe`). Chaque bouton n'écrit que l'élément à son rang. Une liste
 *  à laquelle rien ne s'ajoute (un élément récursif, sans valeur neuve ni choix) : la saisie de sa valeur entière
 *  (`argumentDeValeur`), en JSON. Une liste que son contexte n'écrit pas entière (`ContexteDuChamp.ecrivable`) : son
 *  libellé et les éléments de chacun, la clé qui l'identifie à son libellé, le formulaire de son identité, sans
 *  « Retirer » ni « Monter », puis « Ajouter » au rang qui suit le dernier (`ajoutAuRangNeuf`). Un tuple, liste de
 *  longueur fixe (`ariteDuNoeud`) : présent, son libellé et l'élément de chacune de ses positions, sans « Retirer »,
 *  « Monter » ni « Ajouter » à son rang, puis « Retirer » `retirer` du tuple entier ; absent, « Ajouter », qui le pose
 *  entier (`valeurNeuveDe`). */
function elementsDeLaListe(ecrivain: EcrivainDuFormulaire, f: FieldDesc, valeur: unknown, ici: Segment[], retirer: Bouton[]): ElementDuFormulaire[] {
  const cat = catalogueDu(f.contexte ?? {});
  const id = `valeur/${ici.join('/')}`;
  const liste = Array.isArray(valeur) ? valeur : [];
  const champ = (e: unknown, rang: number): FieldDesc => {
    const rangee = champDeLElement(f, rang);
    const cle = cleDeLElement(f.noeud, e) ?? (estObjet(e) && typeof e.id === 'string' ? e.id : undefined);
    return cle === undefined ? rangee : { ...rangee, label: t('ecran.formulaire.valeur.elementCle', { libelle: rangee.label, id: cle }) };
  };
  if (ariteDuNoeud(f.noeud) !== undefined) {
    return valeur === undefined
      ? dessine(ecrivain.branches, `${id}/ajouter`) ? [bouton(`${id}/ajouter`, t('ecran.formulaire.valeur.ajouter', { libelle: f.label }), ecrire(ecrivain, ici, valeurNeuveDe(f.noeud, cat)))] : []
      : [ligne(id, f.label), ...liste.flatMap((e, rang) => elementsDuChamp(ecrivain, champ(e, rang), e, [...ici, rang])), ...retirer];
  }
  const dessines = (rang: number): boolean => dessine(ecrivain.branches, `${id}/${rang}`);
  const ajoutDessine = dessine(ecrivain.branches, `${id}/ajouter`);
  if (!(f.contexte?.ecrivable(ici, valeur) ?? true)) return [ligne(id, f.label), ...liste.flatMap((e, rang) => !dessines(rang) ? [] : [...elementsDuChamp(ecrivain, champ(e, rang), e, [...ici, rang], identiteTenue(f.noeud, e)), ...identiteDeLElement(ecrivain, f, e, [...ici, rang])]), ...(ajoutDessine ? ajoutAuRangNeuf(ecrivain, f, [...ici, liste.length]) : [])];
  const element = elementDuNoeud(f.noeud);
  const elements = liste.flatMap((e, rang) => {
    if (!dessines(rang)) return [];
    const range = champ(e, rang);
    const { label } = range;
    const la = [...ici, rang];
    return [
      ...elementsDuChamp(ecrivain, range, e, la, identiteTenue(f.noeud, e)),
      ...identiteDeLElement(ecrivain, f, e, la),
      ...(dessine(ecrivain.branches, `${id}/${rang}/retirer`) ? [bouton(`${id}/${rang}/retirer`, t('ecran.formulaire.valeur.retirer', { libelle: label }), ecrire(ecrivain, la))] : []),
      ...(rang && dessine(ecrivain.branches, `${id}/${rang}/monter`) ? [bouton(`${id}/${rang}/monter`, t('ecran.formulaire.valeur.monter', { libelle: label }), ecrivain.emballe({ geste: 'monter', porteur: ecrivain.porteur, chemin: la }))] : []),
    ];
  });
  const ajout = ajoutDessine || valeurNeuveDe(element, cat) === undefined ? ajoutALaListe(ecrivain, f, liste, ici, element) : null;
  if (ajout === undefined) return [elementDeValeur(id, ecrivain, ici, f, argumentDeValeur(f, valeur, ici))];
  const ajouts = ajout && ajoutDessine ? [ajout] : [];
  return valeur === undefined ? ajouts : [ligne(id, f.label), ...elements, ...ajouts];
}

/** « Ajouter » au rang neuf `rangNeuf` de la liste du champ `f`, d'id `valeur/<chemin>/ajouter`, là où son contexte
 *  l'offre (`ContexteDuChamp.offert`) : l'élément qu'il y pose (`ContexteDuChamp.choix`), écrit à ce rang ; de plusieurs,
 *  leur liste, chacun `…/ajouter/<k>` à son libellé ; aucun sans eux. */
function ajoutAuRangNeuf(ecrivain: EcrivainDuFormulaire, f: FieldDesc, rangNeuf: Segment[]): (Bouton | Choix)[] {
  const id = `valeur/${rangNeuf.slice(0, -1).join('/')}/ajouter`;
  const libelle = t('ecran.formulaire.valeur.ajouter', { libelle: f.label });
  const neufs = f.contexte?.offert(rangNeuf) ? f.contexte.choix(rangNeuf) ?? [] : [];
  const ajout = (c: (typeof neufs)[number], ici: string, texte: string) => bouton(ici, texte, ecrire(ecrivain, rangNeuf, c.valeur), false, c.refus);
  if (neufs.length === 1) return [ajout(neufs[0], id, libelle)];
  return neufs.length ? [choix(id, libelle, neufs.map((c, k) => ajout(c, `${id}/${k}`, c.libelle)), 'liste')] : [];
}

/** « Ajouter » de l'objet absent du champ `f`, au chemin `ici`, d'id `valeur/<chemin>/ajouter` : le choix de l'objet posé
 *  parmi ceux que son contexte y pose (`FieldDesc.contexte`), aucun s'il n'en pose aucun, sinon le bouton qui écrit sa
 *  valeur neuve (`valeurNeuveDe`). */
function ajoutDeLObjet(ecrivain: EcrivainDuFormulaire, f: FieldDesc, ici: Segment[]): (Bouton | Choix | Formulaire)[] {
  const cat = catalogueDu(f.contexte ?? {});
  const id = `valeur/${ici.join('/')}/ajouter`;
  const libelle = t('ecran.formulaire.valeur.ajouter', { libelle: f.label });
  const valeurs = f.contexte?.choix(ici);
  if (!valeurs) return [bouton(id, libelle, ecrire(ecrivain, ici, valeurNeuveDe(f.noeud, cat)))];
  const a: ArgumentDuGeste = { nom: 'valeur', optionnel: false, saisie: 'choix', libelle, valeur: null, valeurs: [...valeurs], bornes: null, note: null, champs: null };
  return valeurs.length ? [elementDeValeur(id, ecrivain, ici, { ...f, label: libelle }, a)] : [];
}

/** « Ajouter » à la liste `liste` du champ `f`, au chemin `ici`, d'élément `element`, d'id `valeur/<chemin>/ajouter`,
 *  écrit au rang qui suit le dernier : le choix de l'élément, parmi ceux que son contexte y pose (`FieldDesc.contexte`),
 *  sinon, d'un élément à choix (`choixDuNoeud`), parmi ses valeurs ; sinon, d'une liste dont le code fige la clé, un élément par
 *  clé libre (`elementsACleLibre`) ; sinon, le bouton qui écrit sa valeur neuve
 *  (`valeurNeuveDe`) ; `undefined` sans elle. */
function ajoutALaListe(ecrivain: EcrivainDuFormulaire, f: FieldDesc, liste: readonly unknown[], ici: Segment[], element: unknown): Bouton | Choix | Formulaire | undefined {
  const cat = catalogueDu(f.contexte ?? {});
  const id = `valeur/${ici.join('/')}/ajouter`;
  const libelle = t('ecran.formulaire.valeur.ajouter', { libelle: f.label });
  const rangNeuf = [...ici, liste.length];
  const neuve = valeurNeuveDe(element, cat);
  const valeurs = f.contexte?.choix(rangNeuf) ?? (choixDuNoeud(element, cat) ?? elementsACleLibre(f.noeud, liste, neuve, cat))?.map((o) => ({ valeur: o.valeur, libelle: o.libelle, refus: null }));
  if (!valeurs) {
    return neuve === undefined ? undefined : bouton(id, libelle, ecrire(ecrivain, rangNeuf, neuve));
  }
  const a: ArgumentDuGeste = { nom: 'valeur', optionnel: false, saisie: 'choix', libelle, valeur: null, valeurs: [...valeurs], bornes: null, note: null, champs: null };
  return elementDeValeur(id, ecrivain, rangNeuf, { ...f, label: libelle, noeud: element }, a);
}
