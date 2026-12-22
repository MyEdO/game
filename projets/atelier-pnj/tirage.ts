/** La rencontre tirée au hasard de l'Atelier des PNJ : les profils du bestiaire qui se trouvent dans un milieu, chacun sa
 *  valeur et son peuple, la bande qu'on en tire sous une valeur visée, et la valeur d'un camp dont on la vise. Le tirage
 *  ne lit aucun groupe de joueurs : la valeur visée est son argument. MyEdO/game#6553 */
import { memoParIdentite } from '../../src/lib/memoParIdentite';
import { entreeDe, groupsFor, isNamed, racesDe, tirerUn, trouveDans, type Catalogue, type RNG } from '../../src/noyau';
import {
  brouillonSuiviNeuf,
  catalogue,
  entreesDuCodex,
  especesDuProfil,
  faconPJ,
  personnageDuProfil,
  profilDeLEspece,
  profilsDuBestiaire,
  tirageDuHasard,
  valeurDuPersonnage,
  type Choix,
  type Equipe,
  type Scene,
} from './atelier';

/** Un profil à tirer : son id au bestiaire, sa valeur (`valeurDuPersonnage`), son peuple. */
export interface Candidat { profil: string; valeur: number; peuple: string }

/** Combien de bandes se tirent au plus pour approcher la valeur visée : valeur d'adaptation de l'atelier. */
const ESSAIS = 20;
/** La part de la valeur visée sous laquelle une bande se retire : valeur d'adaptation de l'atelier. */
const PART_SUFFISANTE = 0.8;

/** Une bande tirée sur `rng` parmi `candidats` : le premier à chance égale, les suivants de même parmi son peuple, tant
 *  qu'un profil tient dans ce qui reste de `valeur` et la bande dans `effectifMax`. */
function essai(rng: RNG, candidats: readonly Candidat[], valeur: number, effectifMax: number): Candidat[] {
  const bande: Candidat[] = [];
  let offerts = candidats;
  let reste = valeur;
  while (bande.length < effectifMax) {
    offerts = offerts.filter((c) => c.valeur <= reste);
    const tire = tirerUn(offerts, rng);
    if (!tire) break;
    if (!bande.length) offerts = offerts.filter((c) => c.peuple === tire.peuple);
    bande.push(tire);
    reste -= tire.valeur;
  }
  return bande;
}

/** La bande tirée sur `rng` parmi `candidats`, sa valeur au plus `valeur` et son effectif au plus `effectifMax` : la
 *  première qui atteint `PART_SUFFISANTE` de `valeur`, sinon la plus proche en `ESSAIS` tirages ; chaque profil et son
 *  effectif, le premier tiré en tête ; vide si aucun ne tient sous `valeur`. MyEdO/game#6553 */
export function tirerUneBande(rng: RNG, candidats: readonly Candidat[], { valeur, effectifMax }: { valeur: number; effectifMax: number }): { profil: string; effectif: number }[] {
  let bande: Candidat[] = [];
  let atteinte = 0;
  for (let i = 0; i < ESSAIS && atteinte < valeur * PART_SUFFISANTE; i++) {
    const tiree = essai(rng, candidats, valeur, effectifMax);
    const somme = tiree.reduce((s, c) => s + c.valeur, 0);
    if (somme > atteinte) [bande, atteinte] = [tiree, somme];
  }
  return [...new Set(bande.map((c) => c.profil))].map((profil) => ({ profil, effectif: bande.filter((c) => c.profil === profil).length }));
}

/** Le peuple du profil `c` : la Race de ses Groupes (`racesDe`), avec sa catégorie du Codex quand il désigne une espèce de
 *  création (`especesDuProfil`), dont les profils sont des métiers ; sans Race, son corps dessiné et sa catégorie. */
const peupleDe = (c: NonNullable<ReturnType<typeof entreeDe<'creatures'>>>, cat: Catalogue): string => {
  const race = racesDe(groupsFor({ creature: c }, cat), cat)[0];
  return race && !especesDuProfil(personnageDuProfil(c.id)).length ? race : `${race ?? c.appearance?.species}/${c.folder}`;
};

/** Les profils non nommés du bestiaire qui ont un milieu et une valeur positive, chacun ses milieux : chiffrés à la
 *  première lecture, une fois par catalogue. */
const profilsAMilieu = memoParIdentite((cat: Catalogue): (Candidat & { milieux: readonly string[] })[] => profilsDuBestiaire().flatMap(({ id }) => {
  const c = entreeDe('creatures', id, cat)!;
  if (!c.milieux || isNamed(c)) return [];
  const valeur = valeurDuPersonnage(personnageDuProfil(id)) ?? 0;
  return valeur > 0 ? [{ profil: id, valeur, peuple: peupleDe(c, cat), milieux: c.milieux }] : [];
}));

/** Les profils à tirer dans le milieu `milieu` : ceux qui s'y trouvent, ou dans l'un de ses parents (`trouveDans`). */
export const candidatsDuMilieu = (milieu: string): Candidat[] =>
  profilsAMilieu(catalogue()).filter((c) => trouveDans([milieu], c.milieux, catalogue()));

/** Les milieux du Compendium où se trouve au moins un profil à tirer (`candidatsDuMilieu`). */
export const milieuxATirer = (): Choix[] =>
  entreesDuCodex('milieux').filter((m) => candidatsDuMilieu(m.id).length).map(({ id, label }) => ({ id, label }));

/** La valeur du camp `camp` de la rencontre `combat` de la scène `scene` : la somme de celles de ses membres
 *  (`valeurDuPersonnage`), un membre sans valeur ne comptant pas. */
export function valeurDuCamp(scene: Scene, combat: string | null, camp: Equipe): number {
  const membres = scene.encounters.find((r) => r.id === combat)?.members ?? [];
  return membres.filter((m) => (m.side ?? 'ennemi') === camp).reduce((somme, m) => {
    const ent = scene.entities.find((e) => e.id === m.entityId.id);
    return somme + ((ent && valeurDuPersonnage(ent)) ?? 0);
  }, 0);
}

/** L'effectif du groupe de Personnages Joueurs neufs que vise une rencontre sans allié : celui des campagnes. */
const GROUPE_NEUF = 4;

/** La valeur d'un groupe de `GROUPE_NEUF` Personnages Joueurs neufs, tirés au hasard (`tirageDuHasard`) sur les graines
 *  `graine`, `graine + 1`… et créés à leur premier Niveau. */
export const valeurDUnGroupeNeuf = (graine: number): number => Array.from({ length: GROUPE_NEUF }, (_, i) => {
  const { espece, carriere, divinite } = tirageDuHasard(graine + i, {});
  const base = personnageDuProfil(profilDeLEspece(espece)!);
  return valeurDuPersonnage(faconPJ(base, brouillonSuiviNeuf(espece, carriere, graine + i, undefined, divinite), { [carriere]: 1 })) ?? 0;
}).reduce((a, b) => a + b, 0);
