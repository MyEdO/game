/**
 * Les figures du kit (#5220), une image et ses mots : le cartouche, le choix des règles à son bout, la carte illustrée, le rang d'un personnage, la carte
 * de choix, la pièce de monnaie, la bourse et la rangée des bourses. Chaînes HTML que dessine `kit.css`.
 */
import { apercuDe, cadre, medaillon, moinsPlus, plaque, type Apercu, type DessinDIcone, type Reglage } from './kit';
import { disque } from './marques';
import { de, etiquette, mesureDuNom, nom, releve, rubrique, sousTitre } from './textes';

/** Au-delà de ces lettres, le nom du cartouche de titre ou d'un hôte de la scène se resserre. */
export const NOM_LONG = 23;
/** Le cartouche : le médaillon de ce dont on parle (`icone`, son dessin), son nom, son étiquette (`marque`) et ce qu'il est
 *  (`sous`, une ligne ou plusieurs) ; `taille` `ligne` (médaillon moyen ; `ferme` : ce qu'il nomme est fermé), ou
 *  `titre` : celui de l'écran, dans son cadre de chêne (`attrs`, ceux du cadre), médaillon de fer inerte ; `cle` : le rôle
 *  de son nom au relevé ; `fin` : ce que l'écran pose au bout de la figure, dans son cadre (le choix des règles de la
 *  nouvelle partie). */
export const cartouche = ({ icone, nom: nomme, sous = '', marque = '', taille = 'ligne', ferme = false, cle = '', attrs = '', fin = '' }: { icone: DessinDIcone; nom: string; sous?: string | string[]; marque?: string; taille?: 'ligne' | 'titre'; ferme?: boolean; cle?: string; attrs?: string; fin?: string }) => {
  const deTitre = taille === 'titre';
  const tenu = `${nomme}${marque ? etiquette({ texte: marque, teinte: 'or' }) : ''}`;
  const corps = `${deTitre ? medaillon(icone, { taille: 'grand', inerte: true }) : medaillon(icone, { ferme })}<div>${deTitre ? `<div class="n gothique${nomme.length > NOM_LONG ? ' long' : ''}"${releve(cle)}>${tenu}</div>` : nom({ texte: tenu, taille: 'grand', cle })}${[sous].flat().filter(Boolean).map((s) => sousTitre({ texte: s })).join('')}</div>`;
  const figure = `<div class="cartouche" data-primitive="cartouche">${corps}</div>`;
  return deTitre ? cadre(`${figure}${fin}`, { fond: 'bois', classe: 'de-titre', attrs }) : `${figure}${fin}`;
};

/** Le choix des règles de la nouvelle partie, au `fin` du cartouche de titre : sa rubrique (`libelle`), puis chacune de
 *  ses `valeurs` en plaque petite, armée celle que la partie tient (`presse`), fermée celle que `refus` refuse, sa raison
 *  en bulle ; la tenue refusée reste armée, inerte ; `attrs`, son geste. #6167, #7000, #7066 */
export const choixDesRegles = ({ libelle, valeurs }: { libelle: string; valeurs: readonly { libelle: string; presse: boolean; refus: string | null; attrs?: string }[] }) =>
  `<div class="choix-des-regles" data-primitive="choixDesRegles"><span class="rubrique">${libelle}</span><div class="deux">${valeurs.map((v) => plaque(v.libelle, `${v.attrs ?? ''}${v.presse && v.refus !== null ? ' disabled' : ''}`, { armee: v.presse, taille: 'petite', fermee: !v.presse && v.refus !== null, titre: v.refus ?? '' })).join('')}</div></div>`;

/** La carte illustrée d'une arme : sa `vignette` (HTML rendu), son nom ; la valeur de son `test` en disque sous son
 *  libellé, ses `mesures` titrées, ses `atouts` (HTML rendu, des pastilles), son `corps` (HTML rendu) ; `attrs`, son geste. */
export interface CarteIllustree {
  vignette: string; nom: string; test?: { libelle: string; valeur: number | string }; mesures?: readonly { libelle: string; valeur: string }[];
  atouts?: readonly string[]; corps?: string; attrs?: string;
}
export const carteIllustree = ({ vignette, nom: nomme, test, mesures = [], atouts = [], corps = '', attrs = '' }: CarteIllustree) => `<div class="arme"${attrs ? ` ${attrs}` : ''} data-primitive="carteIllustree">
      <div class="vignette laiton"><div>${vignette}</div></div>
      <div class="texte">${nom({ texte: nomme, taille: 'grand' })}${test ? `
        <div class="mesures">${disque(Number(test.valeur), { taille: 'grand' })}${rubrique({ texte: test.libelle })}
          ${mesures.map((m) => `<div class="m"><span class="rubrique">${m.libelle}</span><b>${m.valeur}</b></div>`).join('')}</div>
        ${atouts.length ? `<div class="atouts">${atouts.join('')}</div>` : ''}` : ''}${corps}</div>
    </div>`;

/** Le rang d'un personnage : son `portrait` (`portrait`, rendu), son nom (`gothique` : celui qui agit, à la taille de son
 *  `nom` ; sinon en petites capitales), sur une ligne, `sous` ce qu'il est, `corps` sous son nom, `fin`
 *  au bout du rang ; `ennemi` : son nom à la teinte du camp ; `classe` : un état du projet (`hors`) ; `cle` : le rôle de
 *  son nom au relevé. */
export interface Rang { portrait: string; nom: string; gothique?: '' | 'grand' | 'moyen' | 'petit'; sous?: string; corps?: string; fin?: string; ennemi?: boolean; classe?: string; cle?: string }
export const rang = ({ portrait, nom: nomme, gothique = '', sous = '', corps = '', fin = '', ennemi = false, classe = '', cle = '' }: Rang) =>
  `<div class="rang${ennemi ? ' ennemi' : ''} ${classe}" data-primitive="rang">${portrait}<div class="qui">${gothique ? nom({ texte: nomme, taille: gothique, cle }) : `<div class="nom rubrique ombre"${releve(cle)}>${nomme}</div>`}${sous ? sousTitre({ texte: sous }) : ''}${corps}</div>${fin}</div>`;

/** La carte de choix : une plaque haute, son `portrait` (rendu), son nom, son sous-titre, son `corps` dessous (une
 *  mesure, une ligne d'état), son étiquette (`marque`) sur sa ligne. États : `armee` (l'appel principal, pressé), `recommandee` (sa tenue, sans être pressée), `fermee`
 *  (désactivée, au fer), `choisie` (celle que l'écran sert, distincte de l'armée), `hors` (portrait éteint), `retrait`,
 *  `courte` (à la hauteur d'une bande : son nom et la valeur qui décide sur une ligne), `funeste` (son nom au sang) ;
 *  `titre` : la bulle de son survol ; `bulle` : sa bulle montrée ouverte (HTML de l'hôte), qui prend la place du
 *  sous-titre (`data-secondaire`) quand elle ne se pose nulle part ; `apercu`, son détail au survol. */
export interface Carte {
  nom: string; sous: string; attrs: string; portrait?: string; corps?: string; marque?: string; titre?: string; bulle?: string; apercu?: Apercu;
  armee?: boolean; recommandee?: boolean; fermee?: boolean; choisie?: boolean; hors?: boolean; retrait?: boolean; courte?: boolean; funeste?: boolean;
}
export const carte = ({ nom: nomme, sous, attrs, portrait = '', corps = '', marque = '', titre = '', bulle = '', apercu, armee = false, recommandee = false, fermee = false, choisie = false, hors = false, retrait = false, courte = false, funeste = false }: Carte) =>
  `<button type="button" class="plaque ${fermee ? 'fer fermee' : 'laiton'} carte${armee || recommandee ? ' armee' : ''}${choisie ? ' choisie' : ''}${hors ? ' hors' : ''}${retrait ? ' retrait' : ''}${courte ? ' courte' : ''}${funeste ? ' funeste' : ''}${corps ? ' a-corps' : ''}" ${attrs} aria-pressed="${choisie || armee}"${fermee ? ' disabled' : ''}${titre ? ` data-bulle="${titre}"` : ''}${apercuDe(apercu)} data-primitive="carte"><div>${portrait}<div class="qui"><div class="n gothique"${corps ? ` style="${mesureDuNom(nomme)}"` : ''}>${nomme}</div><div class="c" data-secondaire>${sous}</div>${corps ? `<div class="corps-de-carte">${corps}</div>` : ''}</div>${marque ? `<div class="marque-de-carte">${etiquette({ texte: marque })}</div>` : ''}${bulle}</div></button>`;

/** Une pièce de monnaie : un disque teint de son métal, qui porte `texte` (un nombre, une abréviation). */
export const monnaie = (metal: 'or' | 'argent' | 'cuivre', texte: string | number) => `<span class="monnaie ${metal}" data-primitive="monnaie">${texte}</span>`;

/** La part d'un héros dans un paiement commun : son nom, sa part, son avoir ; `reglage`, son −/+ si qui regarde la règle. */
export interface Part { nom: string; part: string; avoir: string; reglage?: Reglage }
const chiffres = (texte: string) => `<b class="chiffres">${texte}</b>`;
/** Qui paie (`icone`, le dessin de la bourse) : la bourse de celui qui agit (`heros`, ou le `libelle` qui la nomme, et son `avoir`), ou, pour une entreprise
 *  commune, la part de chacun (`parts`), réglable avant validation, et le `total`. */
export const bourse = (o: { icone: DessinDIcone } & (({ heros: string } | { libelle: string }) & { avoir: string } | { parts: Part[]; total: string })) =>
  `<div class="qui-paie${'parts' in o ? ' parts' : ''}" data-primitive="bourse">${medaillon(o.icone)}<div class="q">${'parts' in o
    ? `<span class="rubrique">Bourses du groupe</span>${o.parts.map(({ nom: n, part, avoir, reglage }) => `<div class="part"><span>${n}</span>${reglage ? moinsPlus(chiffres(part), reglage) : chiffres(part)}<i>sur ${avoir}</i></div>`).join('')}<div class="total"><span class="rubrique">Total</span>${chiffres(o.total)}</div>`
    : `<span class="rubrique">${'heros' in o ? `Bourse ${de(o.heros)}` : o.libelle}</span>${chiffres(o.avoir)}`}</div></div>`;

/** Les bourses du groupe au pied d'une page : une case fixe par héros, son portrait (rendu, taille `menu`) et sa part,
 *  le −/+ de la part réglée autour du portrait, ce que la bourse contient dans la bulle du survol ; puis le total. */
export const rangeeDeBourses = ({ icone, parts, total }: { icone: DessinDIcone; parts: (Part & { portrait: string })[]; total: string }) =>
  `<div class="bourses" data-primitive="rangeeDeBourses">${parts.map(({ portrait, nom: n, part, avoir, reglage }) => `<div class="case-bourse" data-bulle="${n} : ${part} sur ${avoir}">${reglage ? moinsPlus(portrait, reglage) : portrait}${chiffres(part)}</div>`).join('')}<div class="case-bourse total">${medaillon(icone, { taille: 'petit' })}${chiffres(total)}</div></div>`;
