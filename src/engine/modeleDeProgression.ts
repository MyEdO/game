/**
 * Modèles de progression par PX : le héros porte sa clé (`Combatant.progression`, absent = `'4e'`), choisie par clé
 * comme `bodyShape` choisit sa table de localisation (`hitLocationByShape`) ; chaque modèle porte en DONNÉE ce qui
 * diverge, chaque lecteur garde un seul corps. LDB 07 ; LDB 23 l.66-72, l.132-136 ; CRB 018 l.19-27, l.67-73 ;
 * CRB 045 ; CRB 048 l.45, l.72, l.214-226 ; CRB 116 l.35 ; LDB 51 l.232-249 ; CRB 076 l.127-138 ; LDB 05 l.793-841 ;
 * CRB 017 l.13-25, l.70
 */
import type { z } from 'zod';
import { garanti } from '../lib/garanti';
import type { coeurSchema } from '../data/schemas/grammaire/valeurs';
import type { FauteDeDonnee } from './fauteDeDonnee';
import type { Combatant, EffectSource } from './types';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { RegleOptionnelleId } from './policy';
import type { PorteurDeDe } from './tables';
import type { OptionalEntry } from './statEntry';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';

/** Un cœur de règles : celui d'une partie (`coeurDeLaPartie`), ou l'édition d'un héros (`cleDeProgression`). #6161 */
export type Coeur = z.output<typeof coeurSchema>;

export type CleDeProgression = Coeur;

/** Le lieu d'un jour de trajet : la route, ou la rivière sur une route fluviale. CRB 076 l.183 */
export type LieuDuJour = 'route' | 'riviere';

/** Le lieu d'un jour sur la route `route` : la rivière sur une route fluviale, la route sinon. CRB 076 l.183 ;
 *  Lustria 83 l.131 */
export const lieuDeLaRoute = (route: { readonly river?: boolean }): LieuDuJour => (route.river ? 'riviere' : 'route');

/** Critère du passage au niveau suivant de la carrière : complétion du niveau (LDB 07 l.124), ou cases cochées depuis
 *  l'entrée au niveau, `seuils[niveau - 1]` (CRB 048 l.45). `cout` : PX du passage. */
export type PassageDeNiveau =
  | { type: 'completion'; cout: number }
  | { type: 'cases'; seuils: readonly number[]; cout: number };

/** Prix du tuteur d'Entraînement avant le doublement d'une Compétence avancée, en sous de cuivre : le coût en PX de
 *  l'Augmentation, plus `des`d`faces` (`des: 0`, sans dé). LDB 23 l.136 ; CRB 048 l.216 */
export type TuteurDEntrainement = { des: number; faces: number };

/** Champs du héros qui portent ses réserves (CRB 116 l.35). */
export interface ChampsDesReserves {
  /** Champ lu pour la Résilience. */
  resilience: 'resilience' | 'fate';
  /** Champ de la Détermination : lu, dépensé, regagné, et réserve que gonfle un `attrMod{resolve}`. */
  determination: 'resolve' | 'fortune';
  /** Champ de la base de la Fortune maximale. */
  baseDeLaFortune: 'fate' | 'fortuneDeBase';
  /** Champ que diminue la perte permanente d'un Point de Résilience. */
  perteDeResilience: 'resilience' | 'fortuneDeBase';
}

/** Les devoirs du rang, faute de Revenus : redescendre d'un Niveau depuis l'un des deux derniers Niveaux de la carrière, ou, au
 *  dernier Niveau de la carrière, le Test de gain quand même, dont l'échec coûte un Standing. */
export type DevoirsDuPouvoir = { type: 'retrogradation' } | { type: 'testDeGain' };

/** Un poste du barème de récompense : des PX fixes, ou une fourchette `[min, max]` dans laquelle le scénario choisit. */
export type Recompense = number | readonly [min: number, max: number];

/** Barème de récompense en PX de la 4e : séance, fin d'aventure, fin de campagne par Performance, et bonus. LDB 51 l.234,
 *  l.242-249 */
const RECOMPENSES_4E = {
  'seance/insuffisante': 75, 'seance/bonne': 100, 'seance/exceptionnelle': 125,
  'finDAventure/insuffisante': 100, 'finDAventure/bonne': 150, 'finDAventure/exceptionnelle': 200,
  'finDeCampagne/insuffisante': 150, 'finDeCampagne/bonne': 200, 'finDeCampagne/exceptionnelle': 250,
  bonus: [25, 50],
  'ambition/courte': 50, // LDB 05 l.795, l.837
  'ambition/longue': 500, // LDB 05 l.799, l.841
} as const satisfies Readonly<Record<string, Recompense>>;

/** Barème de récompense en PX de la 5e. CRB 076 l.129-138 */
const RECOMPENSES_5E = {
  survie: 50, pnjSauve: [10, 25], information: [10, 25], antagoniste: [10, 25], objectifMineur: [10, 25],
  objectifPrincipal: [25, 100], serieDAventures: [100, 200],
  'ambition/progres': 50, // CRB 017 l.23
  'ambition/accomplie': 250, // CRB 017 l.25
} as const satisfies Readonly<Record<string, Recompense>>;

/** Un poste du barème de récompense, d'une édition ou de l'autre. */
export type PosteDeRecompense = keyof typeof RECOMPENSES_4E | keyof typeof RECOMPENSES_5E;

/** Le terme de `Formula` qui lit un poste du barème sur le modèle du référent ; `valeur` choisit dans la fourchette. */
export interface TermeDeBareme { bareme: PosteDeRecompense; valeur?: number }

/** Les cases du groupe de la fin de séance (`ChoixDesFenetres.finDeSeance`, sans rangée). */
export type AxeDuGroupe = 'ambitionCourte' | 'ambitionLongue';
/** Les cases de chaque héros de la fin de séance (`ChoixDesFenetres.finDeSeance`, rangée du héros). */
export type AxeDuHerosDeLaSeance = 'ambitionPersonnelleCourte' | 'ambitionPersonnelleProgres' | 'ambitionPersonnelleLongue' | 'motivation';

/** Ce que rapporte une case cochée de la fin de séance : un poste fixe du barème, des Points de Destin, ou des Points
 *  de Détermination regagnés. LDB 05 l.795-841 ; LDB 17 l.81 ; CRB 017 l.23-25, l.70 */
export type RecompenseDeSeance = TermeDeBareme | { destin: number } | { determination: number };

/** La case de la fin de séance que récompense chaque champ d'historique du héros : un champ n'est ouvert que si le
 *  modèle du héros porte sa case. LDB 05 l.795-799 ; LDB 17 l.81 ; CRB 017 l.13 ; CRB 116 l.35 */
export const CASE_DU_CHAMP_D_HISTORIQUE = {
  ambitionShort: 'ambitionPersonnelleCourte', ambitionLong: 'ambitionPersonnelleLongue', motivation: 'motivation',
} as const satisfies Readonly<Record<string, AxeDuHerosDeLaSeance>>;

/** Un champ d'historique du héros (`CASE_DU_CHAMP_D_HISTORIQUE`). */
export type ChampDHistorique = keyof typeof CASE_DU_CHAMP_D_HISTORIQUE;

/** D'où viennent les espèces : `species.json`, ou les entrées de `especesCrb.json`, chacune surchargeant l'espèce de
 *  même id (`especeDuModele`), ses langues à `pointsDesLangues` ; `variation`, la variation d'une Caractéristique de
 *  base d'espèce (`variationDEspece`) : celle du profil que la base retranche de 10, ou la base plus 2d10. */
export type EspecesDuModele = ({ type: 'ldb' } | { type: 'crb'; pointsDesLangues: number }) & { variation: 'profil' | 'base' };

export interface ModeleDeProgression {
  especes: EspecesDuModele;
  /** Points ajoutés à la valeur par Augmentation. */
  pas: number;
  /** Coût de la prochaine prise d'un Talent : `base + parPrise × prises déjà faites`. */
  coutDuTalent: { base: number; parPrise: number };
  /** Talents de carrière achetables : ceux du niveau courant, ou ceux des niveaux ≤ courant. */
  porteeDesTalents: 'niveau' | 'cumul';
  /** Augmentation hors carrière : coefficient du coût, et Compétences avancées ouvertes à la dépense de PX. */
  horsCarriere: { coefficient: number; competencesAvancees: boolean };
  passage: PassageDeNiveau;
  /** Changement de carrière : base selon le niveau courant validé ou non, surcoût d'une autre Classe, descente
   *  volontaire dans la même carrière. */
  changement: { complete: number; incomplet: number; autreClasse: number; descente: boolean };
  /** Les règles optionnelles `progression-mentor` et `progression-saut-de-niveau` s'appliquent-elles ? */
  reglesOptionnelles: boolean;
  /** La règle optionnelle `conserver-les-apparences` s'applique-t-elle ? */
  conserverLesApparences: boolean;
  /** Entraînement : tuteur, et coefficient de son prix pour une Compétence avancée. */
  entrainement: { tuteur: TuteurDEntrainement; avancee: number };
  /** Apprentissage d'un Talent hors carrière : Test, Talent absent seul, tuteur `des`d`faces` pistoles d'argent par
   *  tranche de `parTranche` PX du Talent (`null` : un seul tirage). */
  apprentissage: { test: boolean; premierNiveauSeul: boolean; tuteur: { des: number; faces: number; parTranche: number | null } };
  reserves: ChampsDesReserves;
  /** L'intermède : `soinComplet`, toutes les Blessures rendues à son ouverture ; `pieceSansRevenus`, sans Revenus, une
   *  seule pièce de son Échelon remise à la clôture sous la règle `argent-a-gaspiller` ; `devoirsDuPouvoir`, ce que coûte de négliger les Revenus en haut de
   *  sa carrière ; `tableDuPersonnage`, l'id de la table d'événements (`tables.json`) tirée pour lui ; `tableRegionale`,
   *  l'id de la table tirée une fois pour le groupe à l'ouverture, avant les siennes, s'il en est une ; `faveurRompue`, ce que coûte de rompre une Faveur due : un Niveau
 *  de carrière (sous `faveur-rumeur-se-repand`) ou un Échelon de Statut ; `devoirElfique`, l'Activité que le membre du
 *  Groupe `groupe` doit à l'ouverture : sous la règle optionnelle `sousRegle`, sauf sous `saufSousRegle`, pour `semainesMin` semaines au moins ; `source`, la règle qui le porte. */
  intermede: { soinComplet: boolean; pieceSansRevenus: boolean; devoirsDuPouvoir: DevoirsDuPouvoir; tableDuPersonnage: string; tableRegionale?: string; faveurRompue: 'niveau' | 'echelon'; devoirElfique: { source: EffectSource; groupe: string; sousRegle?: RegleOptionnelleId; saufSousRegle?: RegleOptionnelleId; semainesMin?: number } };
  /** Le voyage : `tablesDuJour`, par lieu du jour (la route ou la rivière), les ids des tables de rencontre (`tables.json`)
   *  qu'un jour de trajet y tire, aucune à un lieu absent ; `cadence`, le dé tiré chaque jour, dont la face de la route
   *  fait survenir la rencontre, sous la règle optionnelle `regle` quand elle est nommée. */
  voyage: { tablesDuJour: Readonly<Partial<Record<LieuDuJour, readonly IdsParEspace['tables.json'][]>>>; cadence: PorteurDeDe & { regle?: RegleOptionnelleId } };
  /** Le barème de récompense en PX de l'édition. */
  recompenses: Readonly<Partial<Record<PosteDeRecompense, Recompense>>>;
  /** Ce que rapporte l'Ambition accomplie, personnelle ou de groupe, au solde de sa dernière étape ; une partie de cette
   *  édition passe alors ses séances sans fenêtre. Absent : la fin de séance la récompense, à sa fenêtre.
   *  MyEdO/game#7315 */
  accomplissement?: Readonly<{ personnelle: RecompenseDeSeance; groupe: RecompenseDeSeance }>;
  /** Les cases que la fin de séance ouvre au héros, et ce que chacune lui rapporte ; une case absente est fermée. */
  finDeSeance: Readonly<Partial<Record<AxeDuGroupe | AxeDuHerosDeLaSeance, RecompenseDeSeance>>>;
  /** La case du groupe d'une Ambition de groupe, selon son terme (`Ambition.groupe`) : le groupe en porte une par case. */
  caseDuTermeDeGroupe: Readonly<Record<AxeDuGroupe, AxeDuGroupe>>;
}

export const MODELES_DE_PROGRESSION: Readonly<Record<CleDeProgression, ModeleDeProgression>> = {
  '4e': {
    especes: { type: 'ldb', variation: 'profil' }, // LDB 04 l.91 ; LDB 05 l.337 ; LDB 77 l.108, l.110
    pas: 1, // LDB 07 l.47
    coutDuTalent: { base: 100, parPrise: 100 }, // LDB 07 l.105
    porteeDesTalents: 'niveau', // LDB 07 l.103
    horsCarriere: { coefficient: 2, competencesAvancees: true }, // LDB 07 l.91
    passage: { type: 'completion', cout: 100 }, // LDB 07 l.118, l.124
    changement: { complete: 100, incomplet: 200, autreClasse: 100, descente: true }, // LDB 07 l.118, l.137, l.144
    reglesOptionnelles: true, // LDB 07 l.89, l.140
    conserverLesApparences: true, // LDB 08 l.93-101
    entrainement: { tuteur: { des: 1, faces: 10 }, avancee: 2 }, // LDB 23 l.136
    apprentissage: { test: true, premierNiveauSeul: false, tuteur: { des: 2, faces: 10, parTranche: 100 } }, // LDB 23 l.66-72
    reserves: { resilience: 'resilience', determination: 'resolve', baseDeLaFortune: 'fate', perteDeResilience: 'resilience' }, // LDB 17 l.9-81
    intermede: { soinComplet: false, pieceSansRevenus: false, devoirsDuPouvoir: { type: 'retrogradation' }, tableDuPersonnage: 'tableau-des-evenements', faveurRompue: 'niveau', devoirElfique: { source: { kind: 'regleOptionnelle', id: 'interlude-devoir-elfique' }, groupe: 'elfe', sousRegle: 'interlude-devoir-elfique', semainesMin: 3 } }, // LDB 22 l.5 ; LDB 23 l.5, l.33, l.54-56, l.141
    voyage: { tablesDuJour: { route: ['peripeties'] }, cadence: { die: { n: 1, sides: 10 } } }, // LDB 51 l.208
    recompenses: RECOMPENSES_4E,
    finDeSeance: {
      ambitionPersonnelleCourte: { bareme: 'ambition/courte' }, ambitionPersonnelleLongue: { bareme: 'ambition/longue' },
      ambitionCourte: { bareme: 'ambition/courte' }, ambitionLongue: { bareme: 'ambition/longue' }, motivation: { determination: 1 },
    }, // LDB 05 l.795, l.799, l.837, l.841 ; LDB 17 l.81
    caseDuTermeDeGroupe: { ambitionCourte: 'ambitionCourte', ambitionLongue: 'ambitionLongue' }, // LDB 05 l.837, l.841
  },
  '5e': {
    especes: { type: 'crb', pointsDesLangues: 30, variation: 'base' }, // CRB 006 l.5 ; CRB 008 l.55 ; CRB 014 l.5
    pas: 5, // CRB 045 l.15
    coutDuTalent: { base: 100, parPrise: 0 }, // CRB 045 l.60
    porteeDesTalents: 'cumul', // CRB 045 l.58
    horsCarriere: { coefficient: 2, competencesAvancees: false }, // CRB 018 l.69
    passage: { type: 'cases', seuils: [10, 12, 14], cout: 100 }, // CRB 048 l.45
    changement: { complete: 100, incomplet: 100, autreClasse: 100, descente: false }, // CRB 048 l.72
    reglesOptionnelles: false,
    conserverLesApparences: false, // CRB 028 l.64-70
    entrainement: { tuteur: { des: 0, faces: 10 }, avancee: 2 }, // CRB 048 l.216
    apprentissage: { test: false, premierNiveauSeul: true, tuteur: { des: 4, faces: 10, parTranche: null } }, // CRB 048 l.224-226
    reserves: { resilience: 'fate', determination: 'fortune', baseDeLaFortune: 'fortuneDeBase', perteDeResilience: 'fortuneDeBase' }, // CRB 116 l.35 ; CRB 025 l.15
    intermede: { soinComplet: true, pieceSansRevenus: true, devoirsDuPouvoir: { type: 'testDeGain' }, tableDuPersonnage: 'evenements-de-personnage', tableRegionale: 'evenements-regionaux', faveurRompue: 'echelon', devoirElfique: { source: { kind: 'regle', id: 'devoir-de-yenlui-5e' }, groupe: 'elfe', saufSousRegle: 'yenlui' } }, // CRB 044 l.19, l.21-22 ; CRB 046 l.5 ; CRB 047 l.5 ; CRB 048 l.19, l.35-37, l.176, l.206
    voyage: { tablesDuJour: { route: ['rencontres-de-route'], riviere: ['rencontres-de-riviere'] }, cadence: { die: { n: 1, sides: 10 }, regle: 'voyage-rencontres-du-jour' } }, // CRB 076 l.183
    recompenses: RECOMPENSES_5E,
    accomplissement: { personnelle: { bareme: 'ambition/accomplie' }, groupe: { destin: 1 } }, // CRB 017 l.25, l.70
    finDeSeance: { ambitionPersonnelleProgres: { bareme: 'ambition/progres' } }, // CRB 017 l.23
    caseDuTermeDeGroupe: { ambitionCourte: 'ambitionLongue', ambitionLongue: 'ambitionLongue' }, // CRB 017 l.68, l.70 ; MyEdO/game#7020
  },
};

/** La clé du modèle de progression de `hero`. */
export const cleDeProgression = (hero: Pick<Combatant, 'progression'>): CleDeProgression => hero.progression ?? '4e';

/** Le modèle de progression de `hero`. */
export const modeleDe = (hero: Pick<Combatant, 'progression'>): ModeleDeProgression => MODELES_DE_PROGRESSION[cleDeProgression(hero)];

/** Une espèce telle qu'un modèle la joue (`especeDuModele`), avec les Traits facultatifs de son profil sous ce modèle,
 *  seule source de ses variantes (`variantesDeLEspece`). LDB 76 l.45 ; CRB 102 l.13 ; #6003 */
export type EspeceDuModele = EntreeDuDataset<'species'> & { facultatifs: readonly OptionalEntry[] };

/** L'espèce `id` telle que le modèle `cle` la joue : celle de `species.json`, les Facultatifs de son profil standard du
 *  bestiaire, ou surchargée par son entrée d'`especesCrb.json` (sans entrée : absente), ses Optional Traits compris. Une
 *  espèce du CRB n'a ni Résilience ni points supplémentaires de Destin. CRB 006 l.19-29 ; LDB 76 l.45 ; CRB 102 l.13 */
export function especeDuModele(cle: CleDeProgression, id: string, cat: Catalogue): EspeceDuModele | undefined {
  const sp = entreeDe('species', id, cat);
  if (!sp) return undefined;
  switch (MODELES_DE_PROGRESSION[cle].especes.type) {
    case 'ldb': return { ...sp, facultatifs: entreeDe('creatures', sp.profilStandard?.id, cat)?.optionals ?? [] };
    case 'crb': {
      const e = entreeDe('especesCrb', id, cat);
      return e ? {
        ...sp, movement: e.movement, baseChar: e.baseChar, skills: e.skills, talents: e.talents, traits: e.traits, fate: { fate: e.fate, resilience: 0, extra: 0 },
        facultatifs: e.optionals ?? [],
      } : undefined;
    }
  }
}

/** Les postes du barème des deux éditions, dans l'ordre des modèles. */
export const POSTES_DE_RECOMPENSE = [...Object.keys(RECOMPENSES_4E), ...Object.keys(RECOMPENSES_5E)] as PosteDeRecompense[];

/** Le poste `bareme` du barème : sa valeur fixe, ou sa fourchette. */
const recompenseDuPoste = (bareme: PosteDeRecompense): Recompense =>
  garanti(Object.values(MODELES_DE_PROGRESSION).map((m) => m.recompenses[bareme]).find((r) => r !== undefined), bareme, 'poste du barème');

/** Ce qui refuse le terme de barème `terme` : une `valeur` posée sur un poste fixe, ou absente, non entière ou hors de la
 *  fourchette du poste ; `null` s'il est admis. */
export function refusDuTermeDeBareme(terme: TermeDeBareme): FauteDeDonnee | null {
  const r = recompenseDuPoste(terme.bareme);
  if (typeof r === 'number') return terme.valeur === undefined ? null : { motif: 'baremePosteFixe', poste: terme.bareme, px: r };
  return terme.valeur !== undefined && Number.isInteger(terme.valeur) && terme.valeur >= r[0] && terme.valeur <= r[1]
    ? null
    : { motif: 'baremeHorsFourchette', poste: terme.bareme, min: r[0], max: r[1] };
}

/** Les PX du terme de barème `t` pour `hero` : le poste lu sur son modèle, sa `valeur` choisie s'il est une fourchette ; un
 *  poste de l'autre édition vaut 0. */
export function pxDuBareme(hero: Pick<Combatant, 'progression'>, t: TermeDeBareme): number {
  const r = modeleDe(hero).recompenses[t.bareme];
  if (r === undefined) return 0;
  return typeof r === 'number' ? r : garanti(t.valeur, t.bareme, 'valeur choisie dans la fourchette du poste');
}
