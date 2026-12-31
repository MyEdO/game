// CODE SEUL — la vue « ce que la machine exécute » d'un texte source. Module ESM pur, exécutable
// par `node` nu, sans lecture disque, le dernier rendu retenu — même patron que `dialecte.mjs`.
//
// POURQUOI UN MODULE À LUI : une garde lexicale cherche un MOTIF DE CODE. Un commentaire est de la
// PROSE et une chaîne est une DONNÉE : les y compter fait rougir une garde sur un texte qui
// n'exécute rien, et l'oblige alors à une liste de sites tolérés — c'est-à-dire à une garde qui
// valide des défauts. Le blanchiment est donc un prérequis de toute garde lexicale, en UN
// exemplaire. Il ne vit PAS dans `sourceCorpus.mjs` : cette lib-là LIT et MÉMOÏSE, sa frontière
// écrite (en-tête de `sourceCorpus.mjs`) lui interdit d'interpréter — blanchir EST une lecture lexicale.
//
// CONTRAT :
//  - LIGNES PRÉSERVÉES, et COLONNES aussi : chaque caractère retiré devient une espace, tout `\n`
//    est gardé — un numéro de ligne rapporté sur la vue code désigne la même ligne à la source.
//  - Sont blanchis : commentaires de bloc et de ligne (entièrement), CONTENU des chaînes `'…'`,
//    `"…"` et des SEGMENTS TEXTE d'un gabarit. Les délimiteurs restent : `f('abc')` devient
//    `f('   ')` — la FORME de l'appel survit, sa donnée non.
//  - Les SUBSTITUTIONS d'un gabarit (`${ … }`) sont du CODE et restent intactes, récursivement :
//    un gabarit `sans ${substitution}` est donc blanchi en entier, un gabarit qui en porte une
//    garde l'expression et perd le reste.
//  - Un littéral de REGEXP est du CODE : il est TRAVERSÉ intact (ses quotes n'ouvrent aucune
//    chaîne). `/` ouvre une regexp quand le dernier jeton significatif ne peut pas être une valeur
//    (ponctuation ouvrante, ou mot-clé préfixe) — la règle du lexeur JS, faite ici sur le dernier
//    jeton, sans grammaire.
//
// COUVERTURE DITE : la classification `/` division vs regexp est la seule heuristique. Un cas
// pathologique (`a++ /re/`, une regexp après `)` fermant un `if`) serait lu en division ; les deux
// formes laissent le texte INTACT en division, le risque se borne donc à traverser en code une
// chaîne ouverte dans une regexp.

/** Ponctuation après laquelle un `/` ne peut pas être une division : le jeton précédent n'est pas
 *  une valeur, donc `/` ouvre un littéral de regexp. */
const AVANT_REGEXP = /[(,=:[!&|?{};+\-*%~^<>\n]/;
/** Mots-clés préfixes après lesquels un `/` ouvre un littéral de regexp. */
const MOT_AVANT_REGEXP =
  /^(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;

const [BLOC, LIGNE, ANTISLASH, SAUT, DOLLAR, OUVRE, FERME, CONTRE] = ['*', '/', '\\', '\n', '$', '{', '}', '`'].map((c) => c.charCodeAt(0));
/** Les unités de code d'un mot (`[\w$]`), toutes sous 128. */
const DE_MOT = Uint8Array.from({ length: 128 }, (_, k) => Number(/[\w$]/.test(String.fromCharCode(k))));
const estBlanc = (k) => (k < 128 ? k === 32 || (k >= 9 && k <= 13) : /\s/.test(String.fromCharCode(k)));
/** `src` de `debut` à `fin` en espaces, ses retours-ligne gardés. */
const enEspaces = (src, debut, fin) => {
  let rendu = '';
  for (let j = debut; j < fin;) {
    const saut = src.indexOf('\n', j);
    if (saut < 0 || saut >= fin) return rendu + ' '.repeat(fin - j);
    rendu += ' '.repeat(saut - j) + '\n';
    j = saut + 1;
  }
  return rendu;
};

/** Le dernier texte blanchi : les volets d'une même garde lisent l'un après l'autre le même fichier. */
let dernier = { src: '', code: '' };

/**
 * Le texte RÉDUIT À SON CODE : commentaires et données littérales blanchies en espaces, lignes et
 * colonnes préservées (voir le contrat, ci-dessus).
 * @param {string} src
 * @returns {string} même longueur, mêmes retours-ligne.
 */
export function codeSeul(src) {
  if (dernier.src !== src) dernier = { src, code: blanchi(src) };
  return dernier.code;
}

function blanchi(src) {
  let rendu = '';
  let copie = 0; // la source est rendue jusque-là
  const blanchir = (debut, fin) => {
    if (fin <= debut) return;
    rendu += src.slice(copie, debut) + enEspaces(src, debut, fin);
    copie = fin;
  };
  /** Pile des contextes de gabarit : `'texte'` = segment littéral, un NOMBRE = profondeur d'accolades
   *  de la substitution `${ … }` en cours. */
  const pile = [];
  let i = 0;
  let precedent = ''; // dernier caractère de CODE significatif
  let mot = ''; // mot en cours avant un commentaire, pour les mots-clés préfixes de regexp
  let debutDuMot = -1; // début de sa suite
  const oublierLeMot = () => { mot = ''; debutDuMot = -1; };
  const motCourant = () => (debutDuMot < 0 ? mot : mot + src.slice(debutDuMot, i));
  const n = src.length;
  while (i < n) {
    const k = src.charCodeAt(i);

    if (pile[pile.length - 1] === 'texte') {
      const debut = i;
      let fin = i;
      while (fin < n) {
        const t = src.charCodeAt(fin);
        if (t === ANTISLASH) fin += 2;
        else if (t === CONTRE || (t === DOLLAR && src.charCodeAt(fin + 1) === OUVRE)) break;
        else fin += 1;
      }
      blanchir(debut, Math.min(fin, n));
      i = fin;
      if (i >= n) break;
      oublierLeMot();
      if (src.charCodeAt(i) === CONTRE) {
        pile.pop();
        precedent = '`';
        i += 1;
      } else {
        pile.push(0);
        precedent = '{';
        i += 2;
      }
      continue;
    }

    if (k < 128 && DE_MOT[k]) {
      if (debutDuMot < 0) debutDuMot = i;
      do i += 1; while (i < n && src.charCodeAt(i) < 128 && DE_MOT[src.charCodeAt(i)]);
      precedent = src[i - 1];
      continue;
    }
    const c = src[i];
    if (c === '/') {
      const suivant = src.charCodeAt(i + 1);
      if (suivant === BLOC || suivant === LIGNE) {
        const fin = suivant === BLOC ? src.indexOf('*/', i + 2) : src.indexOf('\n', i);
        const j = fin < 0 ? n : suivant === BLOC ? fin + 2 : fin;
        mot = motCourant();
        debutDuMot = -1;
        blanchir(i, j);
        i = j;
        continue;
      }
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < n && src[j] !== c && src.charCodeAt(j) !== SAUT) j += src.charCodeAt(j) === ANTISLASH ? 2 : 1;
      blanchir(i + 1, Math.min(j, n));
      i = j < n && src[j] === c ? j + 1 : j;
      precedent = c;
      oublierLeMot();
      continue;
    }
    if (c === '`') {
      pile.push('texte');
      i += 1;
      continue;
    }
    if (c === '/' && (precedent === '' || AVANT_REGEXP.test(precedent) || MOT_AVANT_REGEXP.test(motCourant()))) {
      let j = i + 1;
      let classe = false;
      while (j < n && src[j] !== '\n') {
        const r = src[j];
        if (r === '\\') { j += 2; continue; }
        if (r === '[') classe = true;
        else if (r === ']') classe = false;
        else if (r === '/' && !classe) break;
        j += 1;
      }
      i = j < n && src[j] === '/' ? j + 1 : j;
      precedent = '/';
      oublierLeMot();
      continue;
    }
    const dessus = pile[pile.length - 1];
    if (typeof dessus === 'number') {
      if (k === OUVRE) pile[pile.length - 1] = dessus + 1;
      else if (k === FERME) {
        if (dessus === 0) {
          pile.pop();
          i += 1;
          continue;
        }
        pile[pile.length - 1] = dessus - 1;
      }
    }
    oublierLeMot();
    if (!estBlanc(k) || c === '\n') precedent = c;
    i += 1;
  }
  return rendu + src.slice(copie);
}
