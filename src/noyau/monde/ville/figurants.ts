/** LA FIGURE DES HABITANTS SANS FICHE : leur sexe, leur âge, leur corps, leur habit, leur nom et ce qu'ils disent, tirés du seul hachage de leur id dans le peuplement de la ville et le document de leur race. PUR. MyEdO/game#8168 */
import type { Peuplement } from '../../../data/schemas/defs-scenes/peuplement';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { deDeTaille, deDuTableauDeCouleur, documentDeRace, type TableauDeCouleur } from '../../../data/schemas/catalogue/creation';
import { displayLabelForSex } from '../../../data/schemas/catalogue/libelles';
import type { Sexe } from '../../../data/schemas/grammaire/valeurs/apparence';
import type { Couleurs, FormesDeTete } from '../../../data/schemas/grammaire/valeurs/objets';
import type { DiceSpec } from '../../../engine/dice';
import { banqueDUsage } from '../../../engine/names';
import { garanti } from '../../../lib/garanti';
import { hash32, seedStream, tirerAuPoids } from '../../../lib/hash';
import { ARCADES_MARQUEES, JOUES_CREUSES, NEZ_FORT, VISAGE_LONG } from '../../../lib/formesDeTete';
import type { CoiffureEtPieces } from '../../apparence/composition';
import { ligneDeGardeRobe, paletteDesCouleurs, type Palette } from '../../apparence/gardeRobe';
import type { HabitantDeVille } from './gens';

/** Ce qu'une fiche d'habitant dit de qui n'en a pas. */
export interface Figurant extends CoiffureEtPieces {
  id: string;
  nom: string;
  metier: string;
  sexe: Sexe;
  modele: string;
  hauteur: number;
  palette: Palette;
  formesDeTete: FormesDeTete;
  largeurRelative: number;
  teteRelative: number;
  repliques: string[];
}

const MODELES: Readonly<Record<Sexe, string>> = { M: 'homme', F: 'femme' };
const FORMES = [NEZ_FORT, ARCADES_MARQUEES, JOUES_CREUSES, VISAGE_LONG] as const;
/** Le poids le plus fort d'une forme de tête, et sa part chez un enfant. */
const TRAIT_MAX = 0.7, TRAIT_D_ENFANT = 0.3;
/** La carrure la plus étroite, et ce que la plus large y ajoute. */
const CARRURE_MIN = 0.92, ECART_DE_CARRURE = 0.18;
/** Le nombre d’âges d’enfant, de cinq à quatorze ans ; sa part de la taille d'un adulte et la grosseur de sa tête au plus jeune, et ce que chaque année y change. */
const AGES = 10, TAILLE_A_L_AGE_MIN = 0.63, TAILLE_PAR_AN = 0.031, TETE_A_L_AGE_MIN = 1.32, TETE_PAR_AN = -0.02;
/** La part de la taille d'un adulte qu'a déjà le moins grand des jeunes. */
const TAILLE_DE_JEUNE = 0.9;
/** Un adulte sur tant grisonne. */
const GRISONNANT_SUR = 9;
const CHENUS = [{ id: 'cheveux-gris' }, { id: 'cheveux-argent' }, { id: 'cheveux-blancs' }] as const;

/** Au centième. */
const arrondir = (n: number) => Math.round(n * 100) / 100;

/** La vie `cle` du peuplement, et ce qu'elle montre d'elle : sa façade, ou elle-même. */
function vieEtFacade(cle: string, { metiers, situations }: Peuplement) {
  const metier = metiers.find((m) => m.id === cle), vie = garanti(metier ?? situations.find((s) => s.id === cle), cle, 'métier ou situation du peuplement');
  return { vie, vue: metier?.facade ? garanti(metiers.find((m) => m.id === metier.facade), metier.facade, 'façade du peuplement') : vie };
}
/** Ce que dit être qui vit la vie `cle` du peuplement, sous les traits du `modele`. */
export function metierDit(cle: string, modele: string, peuplement: Peuplement): string {
  const { vue } = vieEtFacade(cle, peuplement);
  return displayLabelForSex(modele === MODELES.F ? 'F' : 'M', vue.label, vue.labelF);
}

/** L'apparence, le nom et les répliques de `habitant`, qui n'a pas de fiche ; son métier est sa façade, s'il en a une. */
export function figurantDe({ id, quartier, vie: cle }: Pick<HabitantDeVille, 'id' | 'quartier' | 'vie'>, peuplement: Peuplement, cat: Catalogue): Figurant {
  const { quartiers, tenues, peuples } = peuplement;
  const part = (quoi: string) => seedStream(hash32(id, quoi))(), prendre = <T>(quoi: string, liste: readonly T[]) => liste[Math.floor(part(quoi) * liste.length)];
  const jeter = (quoi: string, { n, sides, fois = 1, plus = 0 }: DiceSpec) => Array.from({ length: n }, (_, i) => 1 + Math.floor(part(`${quoi}/${i}`) * sides)).reduce((a, b) => a + b, 0) * fois + plus;

  const { vie, vue } = vieEtFacade(cle, peuplement);
  const tenue = garanti(tenues.find((t) => t.id === vue.tenue), vue.tenue, 'tenue du peuplement');
  const parts = vie.peuples ?? quartiers.find((q) => q.id === quartier)?.peuples, race = parts ? tirerAuPoids(parts, () => part('peuple')).race.id : peuples[0].race.id;
  const peuple = garanti(peuples.find((p) => p.race.id === race), race, 'peuple du peuplement');
  const sexe = vie.sexe ?? vue.sexe ?? prendre('sexe', ['M', 'F'] as const), { age } = vie;

  const annees = Math.floor(part('age') * AGES), grandi = age === 'enfant' ? TAILLE_A_L_AGE_MIN + TAILLE_PAR_AN * annees : age === 'jeune' ? TAILLE_DE_JEUNE + (1 - TAILLE_DE_JEUNE) * part('age') : 1;
  const teteDeSonPeuple = peuple.teteRelative ?? 1, imberbe = age === 'enfant' || age === 'jeune';
  const coiffures = peuple.coiffures[sexe].filter((c) => !(imberbe && ligneDeGardeRobe('coiffure', c.coiffure?.id, cat)?.auVisage)), coiffure = coiffures.length ? tirerAuPoids(coiffures, () => part('coiffure')).coiffure : undefined;
  const teinte = (tableau: TableauDeCouleur) => {
    const de = jeter(tableau, deDuTableauDeCouleur(tableau, cat)), teintes = documentDeRace(race, cat)[tableau].entries;
    return (teintes.find((r) => r.couleur && de >= r.min && de <= r.max) ?? prendre(tableau, teintes.filter((r) => r.couleur))).couleur;
  };
  const cheveux = age === 'ancien' || (!age && part('grisonne') * GRISONNANT_SUR < 1) ? prendre('chenu', CHENUS) : teinte('cheveux');
  const { reservoirs, nomAuxRangs } = garanti(banqueDUsage(race, sexe, cat), race, 'banque de noms');
  const etoffes: Couleurs = Object.fromEntries(Object.entries(tenue.etoffes).map(([emplacement, teintes]) => [emplacement, prendre(emplacement, teintes)]));
  return {
    id,
    nom: nomAuxRangs(reservoirs.map((r, i) => jeter(`nom/${i}`, { n: 1, sides: r.length }))),
    metier: metierDit(cle, MODELES[sexe], peuplement),
    sexe,
    modele: MODELES[sexe],
    hauteur: arrondir(jeter('taille', deDeTaille(race, cat)) / 100 * (peuple.stature ?? 1) * grandi),
    ...(coiffure && { coiffure }),
    ...prendre('habit', tenue.habits[sexe]),
    palette: garanti(paletteDesCouleurs({ ...etoffes, cheveux, yeux: teinte('yeux') }, cat).palette, id, 'palette'),
    formesDeTete: Object.fromEntries(FORMES.map((forme) => [forme, arrondir(part(forme) * TRAIT_MAX * (age === 'enfant' ? TRAIT_D_ENFANT : 1))])),
    largeurRelative: arrondir((peuple.largeurRelative ?? 1) * (CARRURE_MIN + ECART_DE_CARRURE * part('carrure'))),
    teteRelative: age === 'enfant' ? Math.max(teteDeSonPeuple, arrondir(TETE_A_L_AGE_MIN + TETE_PAR_AN * annees)) : teteDeSonPeuple,
    repliques: [...vie.repliques].sort((a, b) => part(a) - part(b)),
  };
}
