/** La rencontre tirée au hasard de l'Atelier des PNJ : les milieux où tirer une bande (`tirerUneBande`), et la valeur d'un
 *  camp dont on la vise. MyEdO/game#6553 */
import { candidatsDesMilieux, type Candidat } from '../../src/noyau';
import { brouillonSuiviNeuf, tirageDuHasard } from './magie';
import {
  catalogue,
  entreesDuCodex,
  faconPJ,
  identifie,
  personnageDuProfil,
  profilDeLEspece,
  valeurDuPersonnage,
  type Choix,
  type Scene,
  type SceneEntity,
} from './atelier';
import type { CampDeLAtelier } from './mesPnj';

/** Les profils à tirer dans le milieu `milieu` : `candidatsDesMilieux`. */
export const candidatsDuMilieu = (milieu: string): Candidat[] => candidatsDesMilieux([milieu], catalogue());

/** Les milieux du Compendium où se trouve au moins un profil à tirer (`candidatsDuMilieu`). */
export const milieuxATirer = (): Choix[] =>
  entreesDuCodex('milieux').filter((m) => candidatsDuMilieu(m.id).length).map(({ id, label }) => ({ id, label }));

/** La valeur du camp `camp` de la rencontre `combat` de la scène `scene` : la somme de celles de ses membres
 *  (`valeurDuPersonnage`), un membre sans valeur ne comptant pas. */
export function valeurDuCamp(scene: Scene, combat: string | null, camp: CampDeLAtelier): number {
  const membres = scene.encounters.find((r) => r.id === combat)?.members ?? [];
  return membres.filter((m) => (m.camp ?? 'ennemis') === camp).reduce((somme, m) => {
    const ent = scene.entities.find((e) => e.id === m.entityId.id);
    return somme + ((ent && valeurDuPersonnage(ent)) ?? 0);
  }, 0);
}

/** L'effectif du groupe de Personnages Joueurs neufs que vise une rencontre sans allié : celui des campagnes. */
const GROUPE_NEUF = 4;

/** Un groupe de `GROUPE_NEUF` Personnages Joueurs neufs, tirés au hasard (`tirageDuHasard`) sur les graines `graine`,
 *  `graine + 1`… et créés à leur premier Niveau, nommés. */
export const groupeNeuf = (graine: number): SceneEntity[] => Array.from({ length: GROUPE_NEUF }, (_, i) => {
  const { espece, carriere, divinite, sexe } = tirageDuHasard(graine + i, {});
  const base = personnageDuProfil(profilDeLEspece(espece)!);
  return identifie(faconPJ(base, brouillonSuiviNeuf(espece, carriere, graine + i, undefined, divinite), { [carriere]: 1 }), sexe, graine + i);
});

/** La valeur d'un groupe neuf (`groupeNeuf`) de graine `graine`. */
export const valeurDUnGroupeNeuf = (graine: number): number => groupeNeuf(graine).reduce((somme, p) => somme + (valeurDuPersonnage(p) ?? 0), 0);
