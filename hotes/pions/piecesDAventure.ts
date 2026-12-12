/** Les pièces de la compagnie aux écrans d'aventure. MyEdO/game#5236 */
import { carte, rang } from '../kit/figures';
import { mesureDesBlessures } from '../kit/fiche';
import { caseObjet, esc, jauge, picto, plaque, portrait, type Apercu, type DessinDIcone } from '../kit/kit';
import { glose, ligne } from '../kit/textes';
import { portraitMarque, sejourDuMembre } from './marquesDuMembre';

/** Les arguments du clic lus par la page d'aventure dans le dataset du geste. */
export function attributsDAventure(verbe: string, donnees: Readonly<Record<string, string | number>> = {}): string {
  const attrs = [`data-a="${esc(verbe)}"`];
  for (const [cle, valeur] of Object.entries(donnees)) {
    if (cle === 'a' || !/^[a-z][a-z0-9-]*$/.test(cle)) throw new Error(`Argument de geste invalide : ${cle}`);
    attrs.push(`data-${cle}="${esc(valeur)}"`);
  }
  return attrs.join(' ');
}

/** Le texte au survol d'un personnage ou d'une pièce du sac. */
export type ApercuDAventure = Omit<Apercu, 'planche'>;
interface Vie { current: number; max: number }
export const vieDuMembre = (vie: Vie) => mesureDesBlessures(Math.max(0, vie.current), vie.max);

export function portraitDuMembre(buste: string, taille: 'petit' | 'moyen' | 'grand' | 'affiche', voie?: { signe: string; nom: string }, nomme = false) {
  return portrait(buste, 'heros', { taille, voie: voie?.signe ? { signe: voie.signe, nom: nomme ? voie.nom : undefined } : undefined });
}

interface CarteDuMembre {
  id: string;
  identite: ApercuDAventure;
  carriere: string;
  role?: DessinDIcone;
  portrait: string;
  sejour?: DessinDIcone;
  hors: boolean;
  mesure: string;
  etat: string;
  geste: string;
  cle?: string;
  choisi: boolean;
  refus?: string | null;
  progresse?: boolean;
}

/** Sur le socle, le portrait et le pied de la carte portent tous deux le séjour. */
export function carteDuMembre(m: CarteDuMembre) {
  return carte({
    nom: esc(m.identite.nom), sous: `${m.role ? picto(m.role, 12) : ''}${esc(m.carriere)}`,
    attrs: attributsDAventure(m.geste, m.cle === undefined ? { id: m.id } : { id: m.id, k: m.cle }),
    portrait: portraitMarque(m.portrait, m.sejour, m.progresse), corps: m.mesure + m.etat,
    fermee: !!m.refus, titre: esc(m.refus ?? ''), apercu: m.identite, choisie: m.choisi, hors: m.hors, retrait: !!m.sejour,
  });
}

interface EnteteDuMembre {
  nom: string; portrait: string; carriere: string; role?: { icone: DessinDIcone; nom: string }; mesure: string; hors: boolean;
}
export function enteteDuMembre(m: EnteteDuMembre) {
  const role = m.role ? `${picto(m.role.icone, 13)}${esc(m.role.nom)} · ` : '';
  return rang({ portrait: m.portrait, nom: esc(m.nom), gothique: 'moyen', sous: role + esc(m.carriere), corps: m.mesure, classe: m.hors ? 'hors' : '' });
}

/** Le rang court, à la jauge de vie dans le groupe ou ouvrant la fiche lors d'un séjour. */
export function rangDuMembre(buste: string, nom: string, etat: { vie: Vie; hors: boolean } | { id: string; sejour: string }) {
  const entete = { portrait: portraitDuMembre(buste, 'petit'), nom: esc(nom), gothique: 'petit' } as const;
  if ('sejour' in etat) return sejourDuMembre(etat.id, rang({ ...entete, corps: etat.sejour }));
  const corps = jauge(Math.max(0, etat.vie.current) / Math.max(1, etat.vie.max));
  return rang({ ...entete, corps, classe: etat.hors ? 'hors' : '' });
}

const mesure = (libelle: string, valeur: string, part: number, avertissement?: string) =>
  ligne({
    libelle: esc(libelle), valeur, variante: 'mesure', format: 'nombre',
    dessous: jauge(part, { teinte: avertissement ? 'cire' : 'or', taille: 'forte' })
      + (avertissement ? glose({ texte: esc(avertissement), variante: 'avertissement' }) : ''),
  });

export const dureeDuSejour = (lieu: string, reste: number, total: number) =>
  mesure(lieu, `${reste} j`, 1 - reste / Math.max(1, reste, total));

export const chargeDuMembre = (porte: number, capacite: number, avertissement?: string) =>
  mesure('Encombrement', `${porte} / ${capacite}`, Math.min(1, porte / Math.max(1, capacite)), avertissement);

interface Provision {
  icone: DessinDIcone; nom: string; apercu: ApercuDAventure; compte: number; cle: string; refus?: string | null;
}
/** Les cases du sac sont consultables même quand elles ne proposent pas l'utilisation. */
export function sacDuMembre(provisions: readonly Provision[], utilisateur?: string) {
  return provisions.map(({ cle, refus, ...piece }) => caseObjet({
    ...piece, ...(utilisateur === undefined ? {} : { attrs: attributsDAventure('utiliser', { id: utilisateur, k: cle }), refus }),
  })).join('');
}

interface Offre {
  verbe: string; prix: string; attrs: string; refus?: string | null; taille?: 'petite' | 'moyenne' | 'appel'; icone?: DessinDIcone;
}
export function offreDAchat(o: Offre) {
  return plaque(`${esc(o.verbe)} · ${esc(o.prix)}`, o.attrs, {
    armee: !o.refus, fermee: !!o.refus, taille: o.taille, icone: o.icone, titre: esc(o.refus ?? ''),
  });
}

/** Confirmation commune à la fiche du membre et au service qui le reçoit. */
export const confirmationDuRenvoi = (id: string) =>
  plaque('Confirmer le renvoi', attributsDAventure('congedier-ok', { id }), { taille: 'petite', armee: true })
  + plaque('Garder', attributsDAventure('congedier-non'), { taille: 'petite' });
