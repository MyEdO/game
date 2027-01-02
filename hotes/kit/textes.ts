/**
 * Les textes du kit (#5220) : nom, sous-titre, rubrique, glose, ligne libellé-valeur, et l'accord d'un nombre. Chaînes HTML
 * que dessinent `titres.css` et `lignes.css`.
 */
/** Le rôle d'un texte (`data-texte`). */
export const releve = (cle: string) => (cle ? ` data-texte="${cle}"` : '');

/** Le compte `n`, écrit `dit`, suivi de `mot` au pluriel dès deux. */
export const pluriel = (n: number, mot: string, dit = String(n)) => `${dit} ${mot}${n < 2 ? '' : 's'}`;

/** Le nom d'une personne, d'un lieu, d'un objet, à sa taille ; `cle` : son rôle au relevé. */
export const nom = ({ texte, taille = 'moyen', cle = '' }: { texte: string; taille?: 'grand' | 'moyen' | 'petit'; cle?: string }) =>
  `<div class="nom-propre ${taille} gothique" data-primitive="nom"${releve(cle)}>${texte}</div>`;

/** Ce qu'est ce que nomme le titre ou le nom au-dessus de lui ; `cle` : son rôle au relevé. */
export const sousTitre = ({ texte, cle = '' }: { texte: string; cle?: string }) =>
  `<div class="sous-titre" data-primitive="sousTitre"${releve(cle)}>${texte}</div>`;

/** La note : une précision, une aide (`courante`), ce que le joueur a à faire (`consigne`), ou un coût, un refus
 *  (`avertissement`), ou ce que dit une place sans rien à montrer (`vide`, à sa marge) ; `cle` : son rôle ; `secondaire` : une raison de refus peut prendre sa place. */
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
