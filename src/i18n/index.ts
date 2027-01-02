/**
 * Seam i18n (plan évacué → https://github.com/MyEdO/game/issues/320) — PUR (aucun DOM) → importable par le moteur sans casser sa
 * pureté (peer module, comme src/data). `t(key, params)` résout depuis le catalogue français ; `MsgKey` en est
 * dérivé → une clé absente est une ERREUR DE COMPILATION.
 */
import { fr } from './messages/fr';
import type { NomDeDonnee, PlayerText, SansMarqueNonAffichable } from './playerText';

export type MsgKey = keyof typeof fr;
type NomDuTrou<T extends string> = T extends `${infer Nom}:${string}` ? Nom : T;
type TrousDuTexte<T extends string> = T extends `${string}{${infer Trou}}${infer Suite}` ? NomDuTrou<Trou> | TrousDuTexte<Suite> : never;
/** Les noms des trous `{nom}` et `{nom:singulier|pluriel}` du texte de la clé `K`. #6853 ; MyEdO/game#7875 */
export type Trous<K extends MsgKey> = TrousDuTexte<(typeof fr)[K]>;

/** Les noms `N` de `Par` (les valeurs rangées à leur discriminant `D`) que le texte `<Prefixe><N><Suffixe>` dit seul : chaque champ est un
 *  nom ou un nombre, chaque trou du texte porte le nom d'un champ. #6853 */
export type DitEnClair<Par, D extends string, Prefixe extends string, Suffixe extends string = ''> = { [N in keyof Par & string]:
  `${Prefixe}${N}${Suffixe}` extends infer K extends MsgKey
    ? [Par[N][Exclude<keyof Par[N], D>]] extends [NomDeDonnee | number]
      ? [Trous<K>] extends [keyof Par[N]] ? N : never
      : never
    : never }[keyof Par & string];
/** Paramètres qui NOMMENT une entrée de donnée : leur valeur est le libellé minté (`psychologyLabel`,
 *  `groupLabel`, `groupesLabel`, `sansPeurLabel`), jamais l'id, qu'un `string` nu laisserait passer. #3045 */
interface ParamsDeLibelle {
  readonly psych?: PlayerText;
  readonly groupe?: PlayerText;
  readonly groupes?: PlayerText;
  readonly talent?: PlayerText;
}
type Params = Record<string, SansMarqueNonAffichable | number> & ParamsDeLibelle;

/** `valeur` compte-t-elle pour plusieurs : un nombre dont la valeur absolue atteint deux, chiffré ou écrit en chiffres ; une
 *  quantité qui n'est pas un nombre (`NaN`, « 1d10 ») ; un nom à l'article « Les » (« Les Peaux-vertes ») ou « Vos ». MyEdO/game#7875 */
const auPluriel = (valeur: string | number): boolean =>
  (typeof valeur === 'number' ? !(Math.abs(valeur) < 2) : /^[+−-]?\d/.test(valeur) ? auPluriel(Number(valeur.replace('−', '-').replace(',', '.'))) : /^(?:les|vos) /i.test(valeur));

/** Ce qui précède le premier mot d'une phrase : rien, la fin d'une autre, ou un guillemet ouvrant. */
const DEBUT_DE_PHRASE = /(?:^|[.!?…]\s+|[«—]\s*|\n)$/;

/** Interpole `{param}` dans un patron, et accorde `{param:singulier|pluriel}` au nombre de sa valeur (`auPluriel`) ; la préposition qui le précède contractée avec lui (`contracter`) ; laisse `{x}`
 *  intact si `x` est absent, un nombre écrit à la virgule ; le point du patron tombe après une valeur qui finit sa phrase
 *  (« ma pinte ! ») ; qui reste hors de vue (`vision.horsDeVue`) prend la minuscule au fil de la phrase. Pur (testable seul). */
export function interpolate(pattern: string, params?: Record<string, string | number>): string {
  return params ? pattern.replace(/\{(\w+):([^|}]*)\|([^}]*)\}/g, (trou, k: string, singulier: string, pluriel: string) => (params[k] == null ? trou : auPluriel(params[k]) ? pluriel : singulier)).replace(/(?:(^|[^\p{L}])(à|À|de|De|pour|vers) )?\{(\w+)\}(\.(?!\.))?/gu, (_, avant: string | undefined, preposition: string | undefined, k: string, point: string | undefined, debut: number, phrase: string) => {
    const recu = params[k];
    const valeur = recu == null ? `{${k}}` : typeof recu === 'number' ? String(recu).replace('.', ',') : recu === fr['vision.horsDeVue'] && (preposition || !DEBUT_DE_PHRASE.test(phrase.slice(0, debut))) ? recu.toLowerCase() : recu;
    return (preposition ? `${avant}${contracter(preposition as Preposition, valeur)}` : valeur) + (/[.!?…]$/.test(valeur) ? '' : point ?? '');
  }) : pattern;
}

type Preposition = 'à' | 'À' | 'de' | 'De' | 'pour' | 'vers';
const CONTRACTEES: Record<Preposition, Record<'Le' | 'Les', string>> = {
  'à': { Le: 'au', Les: 'aux' }, 'À': { Le: 'Au', Les: 'Aux' }, de: { Le: 'du', Les: 'des' }, De: { Le: 'Du', Les: 'Des' },
  pour: { Le: 'pour le', Les: 'pour les' }, vers: { Le: 'vers le', Les: 'vers les' },
};
const VOYELLE_EN_TETE = /^(?!onze)[aeiouyàâäéèêëîïôöûùüœæ]/i;
/** L'article en tête d'un nom commun (« La tour d’Eriksson », « Un homme sans bottes »), ou élidé (« L’Escarpe ») ; « La Playa » garde le sien. */
const ARTICLE_COMMUN = /^(?:(?:La|Une?) (?=\p{Ll})|L[’'])/u;
/** `preposition` devant le nom `nom`, contractée avec l'article « Le » ou « Les » en tête de `nom` (« au Stockade »,
 *  « du Cast Away »), élidée devant une voyelle (« d’Altdorf »), son article en minuscule après « pour » et « vers » ; « à La Playa » garde les siens. MyEdO/game#7525 */
export function contracter(preposition: Preposition, nom: string): string {
  const article = /^les? /i.test(nom) ? (enTete(nom.slice(0, nom.indexOf(' '))) as 'Le' | 'Les') : undefined;
  if ((preposition === 'de' || preposition === 'De') && VOYELLE_EN_TETE.test(nom)) return `${preposition[0]}’${nom.replace(ARTICLE_COMMUN, (lu) => lu.toLowerCase())}`;
  return article ? `${CONTRACTEES[preposition][article]} ${nom.slice(article.length + 1)}` : `${preposition} ${nom.replace(ARTICLE_COMMUN, (lu) => lu.toLowerCase())}`;
}

/** Le nom `nom` au fil d'une phrase, son article en minuscule (« la bande du sterk », « les Défricheurs du Cap »). */
export const enPhrase = (nom: string): string => contracter('vers', nom).slice('vers '.length);

/**
 * Texte de la clé (repli : la clé), paramètres interpolés.
 *
 * MINTEUR (a) de `PlayerText` (#1318 V8a₀) — la voie NORMALE : tout ce qui sort du catalogue est du
 * texte joueur par construction. Le retour reste assignable vers `string`, donc aucun consommateur
 * d'affichage ne bouge ; ce qui change, c'est qu'un champ MARQUÉ accepte seulement une sortie de
 * minteur. `interpolate` reste `string` : elle interpole un patron quelconque, elle ne mint pas.
 */
export function t(key: MsgKey, params?: Params): PlayerText {
  const pat: string = fr[key] ?? key;
  // eslint-disable-next-line murs/marques -- #1318 : minteur (a) de `PlayerText` — ce qui sort du catalogue est du texte joueur (cf. JSDoc de `t`).
  return interpolate(pat, params) as PlayerText;
}

/** `cle` est-elle une clé du catalogue ? La garde des libellés lus par id (`noyau/libelles.ts`). */
export const estUneCle = (cle: string): cle is MsgKey => Object.prototype.hasOwnProperty.call(fr, cle);

/** La phrase de la clé dont les valeurs sont des noms à article : chacun au fil de la phrase (`enPhrase`), sauf un titre
 *  entre guillemets, sa tête en capitale. MyEdO/game#7875 */
export function dire(key: MsgKey, params: Params): PlayerText {
  const patron: string = fr[key];
  const auFil = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, typeof v === 'string' && !patron.includes(`« {${k}} »`) ? enPhrase(v) : v])) as Params;
  // eslint-disable-next-line murs/marques -- MyEdO/game#7875 : la capitale d'une phrase du catalogue (`t`) reste du texte joueur.
  return enTete(t(key, auFil)) as PlayerText;
}

/**
 * FRAGMENT « de X » ÉLIDÉ (`contracter`) devant un nom propre de
 * règle (Compétence, Caractéristique) : « Test **de** Résistance » mais « Test **d'**Initiative ».
 * Composé par les patrons qui nomment le SUJET d'un jet (`casc.traceTestLabel`) : le catalogue porte
 * le trou, l'élision se décide ici et nulle part ailleurs.
 *
 * PÉRIMÈTRE DÉCLARÉ : voyelles seulement (accentuées comprises). Le `h` reste NON élidé — muet ou
 * aspiré n'est pas décidable sur le seul mot (« d'Hypnotisme » mais « de Halfling »), et aucune
 * donnée ne le porte : l'inventer produirait un faux à l'écran. Un nom en `h` qui l'exigerait se
 * traite en donnée, jamais par une heuristique ici.
 */
export function deElide(nom: string): string {
  return contracter('de', nom);
}

/** La particule `de` ou l'article `le` devant `nom`, ÉLIDÉ ou non (« d’ » / « de », « l’ » / « le ») —
 *  même périmètre que `deElide`, dont elle est la règle : « arrive **l’**Aubentag », « arrive **le** Wellentag ». */
export function elision(particule: 'de' | 'le', nom: string): string {
  return VOYELLE_EN_TETE.test(nom) ? `${particule[0]}’` : `${particule} `;
}

/** Énumération « a, b et c » : virgules, dernier élément lié par la clé `liste.et`. */
export function listeEt(items: readonly string[]): string {
  return items.length > 1 ? t('liste.et', { debut: items.slice(0, -1).join(', '), fin: items[items.length - 1] }) : (items[0] ?? '');
}

/** Le compte `n` en lettres, accordé au genre `genre` du nom qu'il compte (« un », « une ») : les mots du catalogue
 *  (`nombre.<n>`, au féminin `nombre.<n>.f` quand il s'en distingue) ; en chiffres au-delà de ceux qu'il écrit. */
export function compteEnLettres(n: number, genre: 'm' | 'f' = 'm'): string {
  const feminin = `nombre.${n}.f`;
  const cle = genre === 'f' && estUneCle(feminin) ? feminin : `nombre.${n}`;
  return estUneCle(cle) ? t(cle) : String(n);
}

/** `texte` en tête de phrase : sa première lettre en capitale. */
export function enTete(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Marque du pluriel d'un compte affiché (« 1 point », « 2 points », « -2 points ») : `s` au pluriel (`auPluriel`), rien sinon. */
export function pluriel(n: number): string {
  return auPluriel(n) ? 's' : '';
}

/** Le nom de lieu `lieu` se dit-il sans mot devant : « Essen », « Le Roc de Sigmar », « L’Amphithéâtre », jamais « Quartier Pauvre » ? */
export const seNommeSeul = (lieu: string): boolean => /^(L(es?|a) |L’|\S+$)/.test(lieu);

/** Où l'on est, au lieu `lieu` : « à Essen », « au Havre de Sigmar », « aux Quais ». */
export const aLieu = (lieu: string): string => (/^Les? /.test(lieu) ? lieu.replace(/^Le(s?) /, (_, s: string) => (s ? 'aux ' : 'au ')) : `à ${lieu.replace(/^L(a |’)/, 'l$1')}`);

/** `nom` et son compte, tu à l'unité. */
export const nomEtNombre = ({ nom, nombre }: { nom: string; nombre: number }): string => (nombre > 1 ? t('site.adversaire', { nom, nombre }) : nom);
