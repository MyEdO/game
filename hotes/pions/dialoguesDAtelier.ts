/** Les dialogues des personnages gardés, de la troupe et des rencontres. MyEdO/game#5817, #6549 */
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import { dialogue } from '../kit/dialogues';
import { esc, plaque } from '../kit/kit';
import { champ, listeAChoisir, segments } from '../kit/saisies';
import { glose, rubrique, titre } from '../kit/textes';
import { bloc, coche, COCHE, type ListeDAtelier } from './saisieDAtelier';

const fermer = 'data-a="fermerDialogue"';
const petite = { taille: 'petite' } as const;

interface PnjDeLaListe {
  rang: number;
  nom: string;
  sousTitre: string;
  notes?: string;
  choisi: boolean;
  aSupprimer: boolean;
}
interface GroupeDePnj {
  rencontre: string;
  pnj: readonly PnjDeLaListe[];
}

/** Les gestes ciblent le rang dans le document, y compris après filtrage et tri. */
function ligneDePnj(p: PnjDeLaListe): string {
  const rang = `data-i="${p.rang}"`;
  const notes = p.notes ? `<small class="notes-du-garde">${esc(coupeAuMot(p.notes, 80))}</small>` : '';
  const suppression = p.aSupprimer
    ? plaque('Confirmer ?', `data-a="confirmerSuppression" ${rang}`, { ...petite, armee: true }) + plaque('Annuler', 'data-a="annulerSuppression"', petite)
    : plaque('Supprimer', `data-a="supprimer" ${rang}`, petite);
  return `<div class="garde" ${rang}><div class="qui">${coche(p.nom, `data-a="choisir" ${rang}`, p.choisi)}<small class="sous-titre-du-garde">${esc(p.sousTitre)}</small>${notes}</div><div class="gestes">${plaque('Ouvrir', `data-a="ouvrir" ${rang}`, petite)}${suppression}</div></div>`;
}

/** La liste peut être redessinée seule pour garder la saisie de la recherche. */
export function listeDesPnj(groupes: readonly GroupeDePnj[]): string {
  return groupes.map(({ rencontre, pnj }) => {
    const pris = pnj.filter((p) => p.choisi).length;
    const groupe = `data-rencontre="${esc(rencontre)}"`;
    const choix = coche(rencontre || 'Sans rencontre', `data-a="choisirGroupe" ${groupe}${pris && pris < pnj.length ? ' data-partiel' : ''}`, pris === pnj.length);
    return `<section class="rencontre" ${groupe}>${choix}${pnj.map(ligneDePnj).join('')}</section>`;
  }).join('') || '<p class="message">Aucun PNJ gardé.</p>';
}

interface ChoixDeRencontre {
  rencontres: ListeDAtelier;
  attente: string;
}

const champDeRencontre = ({ rencontres, attente }: ChoixDeRencontre, valeur: string, geste: 'rangement' | 'troupeRencontre', libelle = '') =>
  listeAChoisir(rencontres, valeur, `data-a="${geste}"`, { libelle, coche: COCHE, attente, libre: true });

interface MesPnj extends ChoixDeRencontre {
  total: number;
  recherche: string;
  tris: readonly (readonly [string, string])[];
  tri: string;
  selection: number;
  groupes: readonly GroupeDePnj[];
  rangement: string;
}

export function dialogueDesPnj(v: MesPnj): string {
  const n = v.selection;
  const fermee = { ...petite, fermee: !n };
  return dialogue({
    titre: `Mes PNJ (${v.total})`, fermer,
    corps: [
      glose({ texte: 'Vos PNJ sont gardés dans ce navigateur seulement : exportez-les pour les retrouver ailleurs.' }),
      `<div class="barre">${champ('', 'data-a="recherche"', { valeur: v.recherche, attente: 'Chercher un nom, une carrière, une rencontre, une note' })}${segments(v.tris.map(([k, t]) => [k, esc(t)] as const), v.tri, 'data-a="tri"')}</div>`,
      `<div class="barre">${plaque('Tout', 'data-a="toutChoisir"', petite)}${plaque('Aucun', 'data-a="aucunChoisir"', petite)}<span class="compte-de-la-selection">${n} choisi${n > 1 ? 's' : ''}</span></div>`,
      `<div class="liste mes-pnj">${listeDesPnj(v.groupes)}</div>`,
      `<div class="barre">${plaque(`Imprimer (${n})`, 'data-a="imprimerLaSelection"', fermee)}${plaque(`Copier pour Word (${n})`, 'data-a="copierPourWordLaSelection"', fermee)}${plaque(`Copier le texte (${n})`, 'data-a="copierTexteLaSelection"', fermee)}${plaque(`Exporter (${n})`, 'data-a="exporterLaSelection"', fermee)}</div>`,
      `<div class="barre">${champDeRencontre(v, v.rangement, 'rangement')}${plaque(`Ranger (${n})`, 'data-a="ranger"', { ...petite, fermee: !n || !v.rangement.trim() })}${plaque(`Retirer de la rencontre (${n})`, 'data-a="deranger"', fermee)}</div>`,
      `<div class="barre">${plaque('Importer', 'data-a="importerFichier"', petite)}<input type="file" accept=".json,application/json" data-a="importer" hidden>${plaque('Convertir un export v1', 'data-a="convertirFichier"', petite)}<input type="file" accept=".json,application/json" data-a="convertir" hidden></div>`,
    ].join(''),
  });
}

interface Troupe extends ChoixDeRencontre {
  nombre: number;
  rencontre: string;
  nomsDifferents: boolean;
  varies: boolean;
}

export function dialogueDeTroupe(v: Troupe): string {
  return dialogue({
    titre: 'Garder en troupe', fermer,
    corps: [
      champ('Nombre', 'data-a="troupeNombre" min="2" max="30"', { valeur: String(v.nombre), nature: 'nombre' }),
      champDeRencontre(v, v.rencontre, 'troupeRencontre', 'Rencontre'),
      `<div class="barre">${coche('Noms différents', 'data-a="troupeNoms"', v.nomsDifferents)}${coche('Profils variés', 'data-a="troupeVaries"', v.varies)}</div>`,
    ].join(''),
    pied: plaque('Garder la troupe', 'data-a="garderLaTroupe"', { armee: true }),
  });
}

export const dialogueDImpression = (texte: string) => dialogue({ titre: 'Imprimer', fermer, corps: `<p>${esc(texte)}</p>` });
export const dialogueDuCodex = (fiche: string) => dialogue({ titre: 'Fiche', fermer, corps: fiche || '<p class="message">Aucune fiche au Compendium.</p>' });

interface Rencontre {
  nom: string;
  plateau: string;
  enroles: number;
  bilan?: string;
}

export function dialogueDesRencontres(rencontres: readonly (Rencontre & { ranges: number })[]): string {
  const corps = rencontres.map(({ nom, plateau, ranges, enroles, bilan }) => {
    const compte = `${ranges} PNJ rangé${ranges > 1 ? 's' : ''}, ${enroles} enrôlé${enroles > 1 ? 's' : ''}`;
    return `<section class="une-rencontre" data-rencontre="${esc(nom)}">${rubrique({ texte: esc(nom), note: esc(plateau) })}${
      glose({ texte: esc(compte) })}${plaque('Ouvrir', `data-a="ouvrirLaRencontre" data-rencontre="${esc(nom)}"`, petite)}${bilan ? `<p class="message bilan">${esc(bilan)}</p>` : ''}</section>`;
  }).join('');
  return dialogue({
    titre: `Rencontres (${rencontres.length})`, fermer,
    corps: corps || glose({ texte: 'Aucune rencontre : rangez des PNJ sous un nom de rencontre depuis Mes PNJ, ou gardez un PNJ en troupe dans une rencontre.' }),
  });
}

interface Composition extends Rencontre {
  message: string;
  aPoser: readonly { nom: string; rang: number; choisi: boolean }[];
  refus?: string;
  ennemisALaMain: boolean;
  combats: number;
}

export function enteteDeRencontre(v: Composition): string {
  const aPoser = v.aPoser.map(({ nom, rang, choisi }) => plaque(esc(nom), `data-a="aPoser" data-i="${rang}" aria-pressed="${choisi}"`, { ...petite, armee: choisi }));
  return `<header class="atelier-tete">${titre({ texte: esc(v.nom), ecran: true })}<div class="gestes">${plaque('Retour à l’atelier', 'data-a="fermerLaRencontre"')}</div></header>${
    v.message ? `<p class="message">${esc(v.message)}</p>` : ''}${
    v.enroles ? '' : bloc('Plateau', [glose({ texte: esc(`${v.plateau} : se change tant qu’aucun PNJ n’est enrôlé.`) }),
      `<div class="barre">${plaque('Arène vide', 'data-a="areneVide"', petite)}${plaque('Choisir un plateau', 'data-a="choisirUnPlateau"', petite)}</div>`])}${
    bloc('PNJ à poser', [glose({ texte: aPoser.length ? 'Choisissez un PNJ, puis une case du plateau : il s’y pose, enrôlé aux ennemis.' : 'Aucun PNJ rangé dans cette rencontre : rangez-en depuis Mes PNJ.' }), `<div class="barre">${aPoser.join('')}</div>`])}${
    bloc('Lancer', [`<div class="barre">${coche('Jouer aussi les ennemis à la main', 'data-a="ennemisALaMain"', v.ennemisALaMain)}${plaque('Jouer', 'data-a="jouer"', { armee: true, fermee: !!v.refus })}${
      plaque(`Mesurer sur ${v.combats} combats`, 'data-a="mesurer"', { fermee: !!v.refus })}</div>`,
      v.refus ? `<p class="message refus-de-lancer">${esc(v.refus)}</p>` : '', v.bilan ? `<p class="message bilan">${esc(v.bilan)}</p>` : ''])}`;
}
