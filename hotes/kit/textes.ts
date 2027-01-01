/**
 * Les textes du kit (#5220) : titre de panneau, nom, sous-titre, rubrique, note, ligne libellé-valeur (et la mesure),
 * étiquette ; et « de » élidé devant un nom. Chaînes HTML que dessinent `titres.css` et `lignes.css`.
 */

/** Le rôle d'un texte au relevé des maquettes (`data-texte`, `scripts/maquettes/rendre.mjs`). */
export const releve = (cle: string) => (cle ? ` data-texte="${cle}"` : '');

/** Le compte `n`, écrit `dit`, suivi de `mot` au pluriel dès deux. */
export const pluriel = (n: number, mot: string, dit = String(n)) => `${dit} ${mot}${n < 2 ? '' : 's'}`;
/** « de » devant un nom, élidé devant une voyelle (« Bourse d’Ilyanwe », « Test d’Intuition »). */
export const de = (n: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(n) ? `d’${n}` : `de ${n}`);

/** Le titre d'un panneau, ou d'un écran hors cartouche (`ecran`, la forme du cartouche de titre) ; `cle` : son rôle au
 *  relevé. */
export const titre = ({ texte, cle = '', ecran = false }: { texte: string; cle?: string; ecran?: boolean }) =>
  `<div class="titre${ecran ? ' ecran' : ''} gothique" data-primitive="titre"${releve(cle)}>${texte}</div>`;

/** Le nom d'une personne, d'un lieu, d'un objet, à sa taille ; `cle` : son rôle au relevé. */
export const nom = ({ texte, taille = 'moyen', cle = '' }: { texte: string; taille?: 'grand' | 'moyen' | 'petit'; cle?: string }) =>
  `<div class="nom-propre ${taille} gothique" data-primitive="nom"${releve(cle)}>${texte}</div>`;

/** Les lettres du plus long mot de `texte`, un nom composé comptant entier, ou par ses parts là où le nom a toute sa hauteur
 *  (`parParts`) : une feuille y mesure le corps qui le tient (`--lettres`). */
export const plusLongMot = (texte: string, { parParts = false }: { parParts?: boolean } = {}): number =>
  Math.max(...texte.split(parParts ? /\s+|(?<=-)/ : /\s+/).map((mot) => mot.length));

/** Ce qu'une feuille lit du nom `texte` pour le tenir entier : sur une ligne (`--signes`), ou replié (`--lettres`). */
export const mesureDuNom = (texte: string): string => `--lettres:${plusLongMot(texte, { parParts: true })};--signes:${texte.length}`;

/** Ce qu'est ce que nomme le titre ou le nom au-dessus de lui ; `cle` : son rôle au relevé. */
export const sousTitre = ({ texte, cle = '' }: { texte: string; cle?: string }) =>
  `<div class="sous-titre" data-primitive="sousTitre"${releve(cle)}>${texte}</div>`;

/** La note : une précision, une aide (`courante`), ce que le joueur a à faire (`consigne`), ou un coût, un refus
 *  (`avertissement`), ou ce que dit une place sans rien à montrer (`vide`, à sa marge) ; `cle` : son rôle au relevé ; `secondaire` : une raison de refus peut prendre sa place
 *  (`poserLesBulles` de `hotes/godot/cibles/propositions/sources/gestes.js`). */
export const glose = ({ texte, variante = 'courante', cle = '', secondaire = false }: { texte: string; variante?: 'courante' | 'consigne' | 'avertissement' | 'vide'; cle?: string; secondaire?: boolean }) =>
  `<span class="glose ${variante}" data-primitive="glose"${releve(cle)}${secondaire ? ' data-secondaire' : ''}>${texte}</span>`;

/** L'intertitre d'un bloc, sa note et ce qui se pose à sa fin ; un trait voulu est un `filet()` posé au-dessus. */
export const rubrique = ({ texte, note = '', fin = '' }: { texte: string; note?: string; fin?: string }) =>
  `<div class="rub" data-primitive="rubrique">${texte}${note ? ` ${glose({ texte: note })}` : ''}${fin}</div>`;

/** Une ligne libellé-valeur : `courante`, la valeur à droite ; `empilee`, la valeur dessous ; `mesure`, la valeur « x / y »
 *  à droite et, collée dessous (`dessous`), sa jauge ou son rang de pas ; `tabulaire`, la rangée d'un tableau. `format` :
 *  `nombre`, la valeur en chiffres ; `etat` : `somme`, `tombee`, `seuil` ou `grise` ; `cle` : le rôle de la valeur au relevé. */
export interface Ligne {
  libelle: string; valeur: string; variante?: 'courante' | 'empilee' | 'mesure' | 'tabulaire'; format?: 'texte' | 'nombre';
  dessous?: string; etat?: '' | 'somme' | 'tombee' | 'seuil' | 'grise'; cle?: string;
}
export const ligne = ({ libelle, valeur, variante = 'courante', format = 'texte', dessous = '', etat = '', cle = '' }: Ligne) =>
  variante === 'tabulaire'
    ? `<tr class="libelle-valeur tabulaire${etat ? ` ${etat}` : ''}" data-primitive="ligne"><td>${libelle}</td><td class="valeur ${format}"${releve(cle)}>${valeur}</td></tr>`
    : `<div class="libelle-valeur ${variante}${etat ? ` ${etat}` : ''}" data-primitive="ligne">${rubrique({ texte: libelle })}<div class="valeur ${format}"${releve(cle)}>${valeur}</div>${dessous}</div>`;

/** L'étiquette : `rectangle`, `pastille` ou `compte` (en chiffres) ; `teinte` or, cire ou fer, sinon au repos ; `valeur` :
 *  le nombre qui suit le texte ; `attrs` : ceux du geste qu'elle joue. */
export const etiquette = ({ texte, variante = 'rectangle', teinte = '', valeur, attrs = '' }: { texte: string; variante?: 'rectangle' | 'pastille' | 'compte'; teinte?: '' | 'or' | 'cire' | 'fer'; valeur?: number | string; attrs?: string }) =>
  `<span class="etiquette ${variante}${teinte ? ` ${teinte}` : ''}"${attrs ? ` ${attrs}` : ''} data-primitive="etiquette">${texte}${valeur == null ? '' : `<em>${valeur}</em>`}</span>`;
