/**
 * LES VALEURS D'UNE RÈGLE (`regles.json`) : les durées, les parts et les seuils que le moteur lit dans sa fiche, du livre ou de son arbitrage (`maison`).
 * LDB 23 l.5 ; LDB 54 l.84-86 ; AA 21 l.5, l.261-263 ; ADE II 27 l.42, ADE II 28 l.21, l.46 ; DSLF 086 l.11 ; MDG 75 l.29 ; EERC 100 l.63 ; MSRC 40 l.269
 */
import { z } from 'zod';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps } from './meta';
import { saisonSchema } from './valeurs/meteo';
import { statutSchema } from './valeurs/recolte';

const duree = z.number().int().nonnegative();
const dureeNonNulle = z.number().int().positive();
const nombre = z.number().int().nonnegative();
const nombreNonNul = z.number().int().positive();
const pourCent = z.number().int().min(0).max(100);

/** Les Activités d'un personnage par semaine, et leur plafond par période. LDB 23 l.5 ; CRB 048 l.5 */
export const rythmeDesActivitesSchema = nommerChamps(z.strictObject({ parSemaine: duree, plafond: duree }), {
  parSemaine: { label: 'Par semaine' },
  plafond: { label: 'Au plus par période' },
});

/** Les jours de résistance où une garnison consent à chaque condition. EERC 102 l.45 */
const redditionSchema = nommerChamps(z.strictObject({ libreSortie: z.number().int(), prisonniers: z.number().int(), pillage: z.number().int() }), {
  libreSortie: { label: 'En libre sortie' },
  prisonniers: { label: 'Prisonnière' },
  pillage: { label: 'Au pillage' },
});

/** AA 21 l.261-263 ; ADE II 27 l.42 */
export const valeursDuSiegeSchema = nommerChamps(z.strictObject({ reserveJours: duree, faimJours: dureeNonNulle, pillageSemaines: duree, redditionJours: redditionSchema, secoursJours: duree, assautJours: duree, maladiePct: pourCent, maladieHiverPct: pourCent }), {
  reserveJours: { label: 'Vivres en réserve (jours)', hint: 'Les jours de vivres que garde une place close pour ses hommes' },
  faimJours: { label: 'Jours sans vivres', hint: 'Ceux au bout desquels une garnison se rend ou se disperse' },
  pillageSemaines: { label: 'Butin du pillage (semaines)', hint: 'Les semaines de solde de la garnison que le vainqueur tire de la ville' },
  redditionJours: { label: 'Reddition (jours)', hint: 'Les jours qu’une garnison peut encore tenir quand elle accepte chaque condition ; sous zéro, des jours de faim' },
  secoursJours: { label: 'Secours en marche (jours)', hint: 'Les jours que la garnison croit tenir de plus quand des secours approchent' },
  assautJours: { label: 'Assaut à craindre (jours)', hint: 'Les jours qu’elle croit tenir de moins devant un assiégeant qui peut l’emporter d’assaut' },
  maladiePct: { label: 'Maladie du camp (%)', hint: 'La part des assiégeants en nombre que la maladie prend chaque semaine' },
  maladieHiverPct: { label: 'Maladie du camp en hiver (%)' },
});

/** LDB 54 l.84-86 */
export const valeursDesAccordsSchema = nommerChamps(z.strictObject({
  echeanceSemaines: dureeNonNulle, refusSemaines: duree, ruptureSemaines: duree, manquesAdmis: nombreNonNul, pasDEntente: nombreNonNul, doublements: nombre, ententeAcquise: nombre,
  forceDuTraitre: nombreNonNul, forcePourUneTreve: nombreNonNul, forcePourUnTribut: nombreNonNul, premierPas: nombre,
}), {
  echeanceSemaines: { label: 'Échéance (semaines)', hint: 'Les semaines d’un versement à l’autre' },
  refusSemaines: { label: 'Après un refus (semaines)', hint: 'Les semaines où une proposition refusée ne se refait pas' },
  ruptureSemaines: { label: 'Avant de rompre (semaines)', hint: 'Les semaines avant qu’un accord se dénonce, ou qu’une faction trahisse' },
  manquesAdmis: { label: 'Versements manqués', hint: 'Les manques de suite qui valent une trahison' },
  pasDEntente: { label: 'Poids d’un DR (points d’Entente)', hint: 'Ce que vaut aussi un doublement de force de qui propose, ou un ennemi commun en guerre' },
  doublements: { label: 'Doublements de force comptés', hint: 'Au plus' },
  ententeAcquise: { label: 'Entente sans présent', hint: 'L’Entente à partir de laquelle une faction n’accepte plus de présent' },
  forceDuTraitre: { label: 'Force d’un traître', hint: 'Combien de fois plus forte que l’autre est la faction qui trahit' },
  forcePourUneTreve: { label: 'Force qui fait demander une trêve', hint: 'Combien de fois plus forte est l’ennemie à qui une faction la demande' },
  forcePourUnTribut: { label: 'Force qui fait offrir un tribut', hint: 'Combien de fois plus forte est l’ennemie à qui une faction l’offre' },
  premierPas: { label: 'Premier pas (points d’Entente)', hint: 'Ce qu’il faut d’Entente en plus de celle que l’accord demande pour qu’une faction le propose à une compagnie' },
});

/** AA 21 l.5 ; AU2 55 l.83 */
export const delaisDuContratSchema = nommerChamps(z.strictObject({ contratSemaines: dureeNonNulle, prolongationSemaines: duree, defiSemaines: duree, successionSemaines: duree, offreSemaines: duree }), {
  contratSemaines: { label: 'Contrat (semaines)' },
  prolongationSemaines: { label: 'Prolongation (semaines)', hint: 'Les semaines avant la fin du contrat où il se prolonge' },
  defiSemaines: { label: 'Service avant un défi (semaines)', hint: 'Les semaines de service au bout desquelles un héros défie son capitaine' },
  successionSemaines: { label: 'Succession (semaines)', hint: 'Les semaines laissées au groupe pour succéder à un capitaine disparu' },
  offreSemaines: { label: 'Avant l’offre d’une maison noble (semaines)', hint: 'Les semaines de liberté au bout desquelles une maison noble engage la compagnie' },
});

/** DSLF 086 l.11 ; LDB 08 l.115-119 */
export const captiviteSchema = nommerChamps(z.strictObject({ semaines: duree, ranconSemaines: duree, ranconDOrSemaines: duree, parGarde: nombreNonNul }), {
  semaines: { label: 'Attente d’une rançon (semaines)', hint: 'Les semaines au bout desquelles une faction règle le sort d’un captif que nul ne rachète' },
  ranconSemaines: { label: 'Rançon (semaines de revenu)', hint: 'Les semaines de revenu que vaut un captif' },
  ranconDOrSemaines: { label: 'Rançon d’un Statut d’Or (semaines de revenu)' },
  parGarde: { label: 'Captifs par garde', hint: 'Les captifs que garde un homme ; ceux de trop s’échappent' },
});

/** MDG 75 l.29 */
export const scorbutSchema = nommerChamps(z.strictObject({ joursDuMois: dureeNonNulle, joursDeSoupe: dureeNonNulle }), {
  joursDuMois: { label: 'Jours d’un mois', hint: 'Les jours sans vivre frais d’un Test de contraction au suivant' },
  joursDeSoupe: { label: 'Jours de soupe', hint: 'Les jours de soupe de chou fermenté, sur ce mois, qui rendent le Test Facile' },
});

const part = nommerChamps(z.strictObject({ num: dureeNonNulle, den: dureeNonNulle }), { num: { label: 'numérateur' }, den: { label: 'dénominateur' } });

/** Ce que pèsent un éclaireur, son échec, et ce qu'on dit d'une garnison. ADE II 28 l.21, l.46 */
export const eclaireursDuTourSchema = nommerChamps(z.strictObject({
  drDeLaPoursuite: z.number().int().negative(), drSansNouvelle: z.number().int().negative(), cransDUneAutreRace: duree, hommesPourEclairer: dureeNonNulle,
  partDUneNouvelle: part, partsDuMensonge: listeSansCle(z.array(part).min(1)),
  decouverteParSemaine: nommerChamps(z.strictObject({ guet: pourCent, sans: pourCent }), { guet: { label: 'Sous un Guet (%)' }, sans: { label: 'Sans Guet (%)' } }),
}), {
  drDeLaPoursuite: { label: 'DR de la poursuite', hint: 'Le DR où un Test raté met l’ennemi sur les traces de l’éclaireur' },
  drSansNouvelle: { label: 'DR sans nouvelle', hint: 'Le DR où un Repérage raté ne rapporte rien' },
  cransDUneAutreRace: { label: 'Crans d’une autre Race', hint: 'Les crans de Difficulté que coûte à l’infiltré une place où nul homme n’est de sa Race' },
  hommesPourEclairer: { label: 'Hommes pour éclairer', hint: 'Les hommes debout sans lesquels une compagnie que le jeu mène garde tous les siens' },
  partDUneNouvelle: { label: 'Part d’une nouvelle', hint: 'La part dont une garnison change pour qu’on en parle' },
  partsDuMensonge: { label: 'Nombres faussés', hint: 'Ce que vaut une garnison dont on ment ou se trompe, en part de ce qu’elle est' },
  decouverteParSemaine: { label: 'Complice découvert par semaine' },
});

/** EERC 100 l.63 ; LDB 09 l.91 ; EDO 74 l.9 ; MSR 22 l.21 ; EERC 108 l.17-23 */
export const valeursDuConseilSchema = nommerChamps(z.strictObject({
  statutDuSeigneur: statutSchema, statutDuConseiller: statutSchema, caracteristique: nombre, competence: nombre, tentatives: nombreNonNul, electionJours: duree, propositionJours: duree, humeurDeRenvoi: z.number().int(),
}), {
  statutDuSeigneur: { label: 'Statut d’un seigneur' },
  statutDuConseiller: { label: 'Statut d’un conseiller', hint: 'Celui qu’il faut aussi pour briguer un siège' },
  caracteristique: { label: 'Caractéristiques d’un notable' },
  competence: { label: 'Compétences d’un notable' },
  tentatives: { label: 'Tentatives', hint: 'Celles au bout desquelles une voix est hostile, et n’écoute plus' },
  electionJours: { label: 'Élection d’un siège (jours)' },
  propositionJours: { label: 'Entre deux propositions (jours)', hint: 'Les jours qu’attend un élu avant de proposer une autre affaire' },
  humeurDeRenvoi: { label: 'Humeur qui destitue', hint: 'L’humeur des habitants à laquelle un élu de la partie remet son siège en jeu' },
});

/** AA 19 l.11 */
export const appelDUnChefSchema = nommerChamps(z.strictObject({ donnesPct: pourCent, gardesPct: pourCent }), {
  donnesPct: { label: 'Hommes donnés (%)', hint: 'La part de ses hommes qu’un chef ami donne' },
  gardesPct: { label: 'Complet gardé (%)', hint: 'La part de son complet que son poste doit garder ensuite' },
});

/** MSRC 40 l.269 */
export const valeursDeLEscarmoucheSchema = nommerChamps(z.strictObject({ poidsDUnDefenseur: nombreNonNul, hommesAuPlateau: nombre, saisonsDeLaMilice: z.array(saisonSchema) }), {
  poidsDUnDefenseur: { label: 'Poids d’un défenseur', hint: 'Les assaillants que vaut un défenseur derrière une enceinte qu’ils n’ont pas de quoi forcer' },
  hommesAuPlateau: { label: 'Hommes au plateau', hint: 'Par camp, au plus ; au-delà, la rencontre se résume' },
  saisonsDeLaMilice: { label: 'Saisons de la milice', hint: 'Celles où elle prend les armes' },
});
