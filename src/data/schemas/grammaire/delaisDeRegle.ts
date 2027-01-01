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
  forceDuTraitre: nombreNonNul, forcePourUneTreve: nombreNonNul, forcePourUnTribut: nombreNonNul, premierPas: nombre, hommesUnSur: nombreNonNul, soldeAuMoinsSous: nombre,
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
  hommesUnSur: { label: 'Hommes versés : un sur', hint: 'La part des siens qu’une compagnie donne à chaque versement en hommes, un au moins' },
  soldeAuMoinsSous: { label: 'Versement au moins (sous)', hint: 'Ce que vaut au moins une semaine de solde versée ou offerte, en sous de cuivre' },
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
  fauxRapportPct: pourCent, decouverteParSemaine: nommerChamps(z.strictObject({ guet: pourCent, sans: pourCent }), { guet: { label: 'Sous un Guet (%)' }, sans: { label: 'Sans Guet (%)' } }),
}), {
  drDeLaPoursuite: { label: 'DR de la poursuite', hint: 'Le DR où un Test raté met l’ennemi sur les traces de l’éclaireur' },
  drSansNouvelle: { label: 'DR sans nouvelle', hint: 'Le DR où un Repérage raté ne rapporte rien' },
  cransDUneAutreRace: { label: 'Crans d’une autre Race', hint: 'Les crans de Difficulté que coûte à l’infiltré une place où nul homme n’est de sa Race' },
  hommesPourEclairer: { label: 'Hommes pour éclairer', hint: 'Les hommes debout sans lesquels une compagnie que le jeu mène garde tous les siens' },
  partDUneNouvelle: { label: 'Part d’une nouvelle', hint: 'La part dont une garnison change pour qu’on en parle' },
  partsDuMensonge: { label: 'Nombres faussés', hint: 'Ce que vaut une garnison dont on ment ou se trompe, en part de ce qu’elle est' },
  fauxRapportPct: { label: 'Faux rapport (%)', hint: 'De combien un éclaireur trompé se trompe au plus sur le nombre, en plus ou en moins' },
  decouverteParSemaine: { label: 'Complice découvert par semaine' },
});

/** EERC 100 l.63 ; LDB 09 l.91 ; EDO 74 l.9 ; MSR 22 l.21 ; EERC 108 l.17-23 */
export const valeursDuConseilSchema = nommerChamps(z.strictObject({
  statutDuSeigneur: statutSchema, statutDuConseiller: statutSchema, statutDUnOuvrier: statutSchema, valeurDeCaracteristique: nombre, valeurDeCompetence: nombre, tentatives: nombreNonNul, electionJours: duree, propositionJours: duree, humeurDeRenvoi: z.number().int(),
}), {
  statutDuSeigneur: { label: 'Statut d’un seigneur' },
  statutDuConseiller: { label: 'Statut d’un conseiller', hint: 'Celui qu’il faut aussi pour briguer un siège' },
  statutDUnOuvrier: { label: 'Statut d’un ouvrier des rues', hint: 'Celui qui fixe ce que la ville le paie par jour' },
  valeurDeCaracteristique: { label: 'Caractéristiques d’un notable' },
  valeurDeCompetence: { label: 'Compétences d’un notable' },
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
export const valeursDeLEscarmoucheSchema = nommerChamps(z.strictObject({ poidsDUnDefenseur: nombreNonNul, hommesAuPlateau: nombre, roundsDUnSiege: nombreNonNul, saisonsDeLaMilice: z.array(saisonSchema) }), {
  poidsDUnDefenseur: { label: 'Poids d’un défenseur', hint: 'Les assaillants que vaut un défenseur derrière une enceinte qu’ils n’ont pas de quoi forcer' },
  hommesAuPlateau: { label: 'Hommes au plateau', hint: 'Par camp, au plus ; au-delà, la rencontre se résume' },
  roundsDUnSiege: { label: 'Rounds d’un siège', hint: 'Les Rounds de bataille que dure au plus l’assaut d’une place' },
  saisonsDeLaMilice: { label: 'Saisons de la milice', hint: 'Celles où elle prend les armes' },
});

/** ADE II 27 l.42 */
export const hommesDuPartantSchema = nommerChamps(z.strictObject({ partPct: pourCent, parDRPct: pourCent, auMoinsPct: pourCent }), {
  partPct: { label: 'Part à 0 DR (%)', hint: 'La part de ses hommes qui suit un chef dont le Test réussit de justesse' },
  parDRPct: { label: 'Par DR (%)', hint: 'Ce que chaque DR ajoute ou ôte à cette part' },
  auMoinsPct: { label: 'Au moins (%)' },
});

/** LDB 15 l.90-94, l.115 ; CRB 032 l.83, l.112 ; AA 83 l.118-123 */
export const valeursDeLaPoursuiteSchema = nommerChamps(z.strictObject({
  auPlusPres: nombreNonNul, avanceConfortable: nombreNonNul, auPlusLoin: nombreNonNul, semee: nombreNonNul, avanceSousLeCoup: nombreNonNul, avanceSansCoup: nombreNonNul,
  drDuCoupRecu: nombre, drDeLaGene: z.number().int().nonpositive(), drDecisifs: nombreNonNul,
}), {
  auPlusPres: { label: 'Distance au plus près', hint: 'Celle d’une proie presque à portée au départ' },
  avanceConfortable: { label: 'Distance confortable', hint: 'Celle d’une proie qui a pris de l’avance au départ' },
  auPlusLoin: { label: 'Distance au plus loin', hint: 'Celle d’une proie presque hors de portée au départ' },
  semee: { label: 'Distance qui sème', hint: 'Celle où les poursuivants ont perdu leur proie' },
  avanceSousLeCoup: { label: 'Avance sous le coup', hint: 'La Distance de départ de qui fuit un combat et y reçoit l’attaque gratuite' },
  avanceSansCoup: { label: 'Avance sans le coup', hint: 'La Distance de départ de qui s’esquive, ou que son adversaire poursuit sans le frapper' },
  drDuCoupRecu: { label: 'DR du coup reçu', hint: 'Ce que l’attaque gratuite subie ajoute au Test de la fuite, à la poursuite complexe' },
  drDeLaGene: { label: 'DR de la gêne', hint: 'Ce que perd à la manche suivante un coureur gêné' },
  drDecisifs: { label: 'DR décisifs', hint: 'Ceux qui finissent une poursuite par Obstacles, et ceux qui laissent du temps au suivant' },
});

/** LDB 15 l.76 */
export const allongeDuSautSchema = nommerChamps(z.strictObject({ aLaReussiteCm: nombre, parDRCm: nombreNonNul, auPlusM: nombreNonNul }), {
  aLaReussiteCm: { label: 'À la réussite (cm)', hint: 'Ce qu’un Test réussi ajoute au saut sans Test' },
  parDRCm: { label: 'Par DR (cm)' },
  auPlusM: { label: 'Au plus (m)', hint: 'Le plus long saut qu’on tente au-delà du saut sans Test' },
});

/** DSLF 084 l.9-22 */
export const paliersDuGuetSchema = nommerChamps(z.strictObject({ renfortPct: nombreNonNul, creuxPct: pourCent }), {
  renfortPct: { label: 'Guet renforcé (%)', hint: 'La part de son complet où un Guet est plus présent, et au-delà de laquelle il ne reçoit plus d’homme' },
  creuxPct: { label: 'Guet dégarni (%)', hint: 'La part de son complet sous laquelle un Guet est bien moins présent, et ne cède plus d’homme' },
});

/** Le plus haut D10 de chaque rang de qualité. DSLF 052 l.13-18 */
export const seuilsDeQualiteSchema = listeSansCle(z.array(z.number().int().min(1).max(10)).length(5));

const qualiteDuSejour = nommerChamps(z.strictObject({ prixPct: nombre, courantePct: pourCent }), {
  prixPct: { label: 'Prix (%)', hint: 'La part du prix listé des chambres et des repas' },
  courantePct: { label: 'Courante galopante (%)', hint: 'Le risque d’y être exposé qu’apporte un repas' },
});
const chambreDAuberge = nommerChamps(z.strictObject({ lits: nombreNonNul, prixPct: nombre }), {
  lits: { label: 'Lits' },
  prixPct: { label: 'Prix (%)', hint: 'La part du prix d’une chambre privée' },
});

/** LDB 66 l.5, l.28 ; TAV 18 l.29-31 */
export const nuitALAubergeSchema = nommerChamps(z.strictObject({
  qualities: nommerChamps(z.strictObject({ pietre: qualiteDuSejour, normale: qualiteDuSejour, grande: qualiteDuSejour }), { pietre: { label: 'Piètre' }, normale: { label: 'Normale' }, grande: { label: 'Grande' } }),
  chambres: nommerChamps(z.strictObject({ chambre: chambreDAuberge, grande: chambreDAuberge, belle: chambreDAuberge }), { chambre: { label: 'Chambre privée' }, grande: { label: 'Grande chambre' }, belle: { label: 'Belle chambre' } }),
}), {
  qualities: { label: 'Qualité du séjour' },
  chambres: { label: 'Chambres' },
});
