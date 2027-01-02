import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { oupsTable } from '../data/schemas/catalogue/oups';
import { describe, it, expect } from 'vitest';
import { RANGEES_DE_REGLE, TESTS_DE_REGLE, type RegleChiffree, type RegleATest } from './ruleRefs';
import { rangeesEnVigueur, testDeRegle, type RangeeEnVigueur } from './reglesChiffrees';
import { composer, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import type { Difficulty, SensDuJeton } from './types';
import { findTraitById, findQualityById, findTalentById, findSpellById } from '../data';


/**
 * Les valeurs chiffrées LUES en donnée, confrontées au LIVRE (#1173), sous chaque cœur (#1816) : chaque rangée en
 * vigueur de chaque règle chiffrée, et chaque valeur d'entité, porte le nombre imprimé à sa réf. `LIVRE` dit les
 * rangées sous le cœur 4e, `CRB` celles des règles que le CRB republie, sous le cœur 5e ; ensemble, elles couvrent
 * EXACTEMENT le vocabulaire `RANGEES_DE_REGLE` : une rangée neuve y entre avec sa valeur du livre.
 */
type Attendu = { mod: number; echelle?: 'dr' | 'source' | 'bande'; sens?: SensDuJeton; seuil?: number; plafond?: number; plafondMetres?: number; ref: string };
type TableDuCoeur = { [R in RegleChiffree]?: Partial<Record<(typeof RANGEES_DE_REGLE)[R][number], Attendu>> };

const CAT_4E: Catalogue = composer(BIBLIOTHEQUE, { regles: {} });
const CAT_5E: Catalogue = composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' });

const LIVRE: Required<TableDuCoeur> = {
  'conduite-de-coque': {
    pas: { mod: 0, echelle: 'bande', seuil: 1, ref: 'SWC 05 l.31-45' },
    trot: { mod: -1, echelle: 'dr', seuil: 5, ref: 'SWC 05 l.31-45' },
    'petit-galop': { mod: -2, echelle: 'dr', seuil: 9, ref: 'SWC 05 l.31-45' },
    galop: { mod: -3, echelle: 'dr', seuil: 13, ref: 'SWC 05 l.31-45' },
    'ventre-a-terre': { mod: -4, echelle: 'dr', seuil: 17, ref: 'SWC 05 l.31-45' },
  },
  'objet-d-un-autre-domaine': { 'domaine-non-pratique': { mod: -1, echelle: 'dr', ref: 'VDM 72 l.19' } },
  'lieu-de-l-entretien-du-navire': {
    'en-mer': { mod: -20, ref: 'MDG 80 l.39-43' },
    'chantier-specialise': { mod: 20, ref: 'MDG 80 l.39-43' },
  },
  'cout-de-la-guerre': {
    'demi-solde': { mod: -10, ref: 'ADE II 27 l.42' },
    'solde-impayee': { mod: -20, ref: 'ADE II 27 l.42' },
  },
  'depenses-d-avantage': { 'effort-supplementaire': { mod: 10, seuil: 2, ref: 'AA 84 l.35' } },
  'charge-en-avantage-de-groupe': { 'premier-test-de-corps-a-corps': { mod: 10, ref: 'AA 84 l.89' } },
  'affamer-une-place': {
    'vivres-epuises': { mod: -10, ref: 'ADE II 27 l.42' },
    'garnison-affamee': { mod: -20, ref: 'ADE II 27 l.42' },
  },
  'bras-de-fer-en-ville': {
    'plus-nombreux': { mod: 1, echelle: 'dr', ref: 'DSLF 060 l.51' },
    'deux-fois-plus-nombreux': { mod: 2, echelle: 'dr', ref: 'DSLF 060 l.51' },
  },
  'repousser-les-vents': {
    'tenue-inappropriee': { mod: -1, echelle: 'dr', ref: 'LDB 46 l.153' },
  },
  viser: { viser: { mod: 20, ref: 'LDB 14 l.52-86' } },
  'viser-une-localisation': {
    localisation: { mod: -20, ref: 'LDB 14 l.52-86' },
    'vehicule-en-marche': { mod: -20, ref: 'EDOC 047 l.5 ; SWC 05 l.49' },
  },
  'superiorite-numerique': {
    'deux-contre-un': { mod: 20, seuil: 2, ref: 'LDB 14 l.108' },
    'trois-contre-un': { mod: 40, seuil: 3, ref: 'LDB 14 l.108' },
  },
  'tirer-dans-le-tas': {
    'petit-groupe': { mod: 20, seuil: 3, ref: 'LDB 14 l.104' },
    'groupe-important': { mod: 40, seuil: 7, ref: 'LDB 14 l.104' },
    foule: { mod: 60, seuil: 13, ref: 'LDB 14 l.104' },
  },
  'sur-la-defensive': { 'sur-la-defensive': { mod: 20, ref: 'LDB 13 l.110' } },
  'attaque-de-flanc-ou-de-dos': { 'flanc-ou-dos': { mod: 20, ref: 'LDB 14 l.52-86' } },
  fuite: { 'dos-tourne': { mod: 20, ref: 'LDB 15 l.63-66' } },
  'tir-en-mouvement': { 'tir-en-mouvement': { mod: -10, ref: 'LDB 14 l.52-86' } },
  'tir-en-vol': { 'tir-en-vol': { mod: -20, ref: 'LDB 85 l.439' } },
  'tir-indirect': { 'cible-hors-de-vue': { mod: -30, ref: 'DPG 27 l.38' } },
  'tir-dans-un-combat-au-corps-a-corps': { 'tir-dans-la-melee': { mod: -20, ref: 'LDB 14 l.114' } },
  'cible-en-contrebas': { 'en-contrebas': { mod: -10, ref: 'LDB 14 l.52-86' } },
  'cible-sous-couverture': {
    imparfaite: { mod: -10, ref: 'LDB 14 l.52-86' },
    moyenne: { mod: -20, ref: 'LDB 14 l.52-86' },
    totale: { mod: -30, ref: 'LDB 14 l.52-86' },
  },
  'taille-cible-au-tir': {
    minuscule: { mod: -30, ref: 'LDB 14 l.116-129' },
    tresPetite: { mod: -20, ref: 'LDB 14 l.116-129' },
    petite: { mod: -10, ref: 'LDB 14 l.116-129' },
    moyenne: { mod: 0, ref: 'LDB 14 l.116-129' },
    grande: { mod: 20, ref: 'LDB 14 l.116-129' },
    enorme: { mod: 40, ref: 'LDB 14 l.116-129' },
    monstrueuse: { mod: 60, ref: 'LDB 14 l.116-129' },
  },
  'tir-sous-la-pluie': { pluie: { mod: -10, ref: 'EDOC 052 l.29' } },
  'tir-sous-la-pluie-diluvienne': { 'pluie-diluvienne': { mod: -20, ref: 'EDOC 052 l.33' } },
  'tirer-dans-les-vapeurs': { 'vapeurs-persistantes': { mod: -20, ref: 'Lustria 83 l.48' } },
  'attaquer-sous-les-averses': { averses: { mod: -10, ref: 'Lustria 83 l.52' } },
  'combat-monte': {
    'cible-plus-petite': { mod: 20, ref: 'LDB 14 l.178' },
    'cibler-le-cavalier': { mod: -10, ref: 'LDB 14 l.179' },
  },
  'esquive-montee': { 'esquive-montee': { mod: -20, ref: 'LDB 14 l.182' } },
  'plate-forme-de-combat': { 'cible-plus-petite': { mod: 2, echelle: 'dr', ref: 'SWC 05 l.157' } },
  'plate-forme-d-un-tank': { 'arme-longue': { mod: 20, ref: 'EW 20 l.54' } },
  'possession-pas-a-sa-taille': { 'possession-pas-a-sa-taille': { mod: -20, ref: 'ADE II 12 l.108' } },
  'cible-dissimulee': {
    penombre: { mod: -20, ref: 'LDB 14 l.75' },
    noir: { mod: -30, ref: 'LDB 14 l.85' },
    'combat-rapproche-dans-le-noir': { mod: -20, ref: 'LDB 14 l.79' },
    'regard-dans-le-noir': { mod: -30, ref: 'LSS 38 l.43' },
    invisible: { mod: -3, echelle: 'dr', ref: 'VDM 75 l.447' },
  },
  'adversaire-invisible': { reperer: { mod: -10, ref: 'VDM 75 l.447' } },
  'climat-extreme': { 'climat-extreme': { mod: -20, ref: 'LDB 14 l.76' } },
  'neige-eau-terrain-difficile': {
    profond: { mod: -30, ref: 'LDB 14 l.82' },
    'esquive-en-terrain-profond': { mod: -30, ref: 'LDB 14 l.82' },
  },
  'espace-clos': {
    'allonge-superieure': { mod: -20, ref: 'LDB 14 l.74' },
    'parade-allonge-superieure': { mod: -20, ref: 'LDB 14 l.74' },
  },
  empoignade: {
    'avantage-le-plus-faible': { mod: 20, ref: 'LDB 14 l.167' },
    'avantage-le-plus-fort': { mod: 10, ref: 'LDB 14 l.167' },
  },
  'portee-d-une-arme': {
    'bout-portant': { mod: 40, plafond: 0.1, ref: 'LDB 62 l.198-204' },
    courte: { mod: 20, plafond: 0.5, ref: 'LDB 62 l.198-204' },
    moyenne: { mod: 0, plafond: 1, ref: 'LDB 62 l.198-204' },
    longue: { mod: -10, plafond: 2, ref: 'LDB 62 l.198-204' },
    extreme: { mod: -30, plafond: 3, ref: 'LDB 62 l.198-204' },
  },
  'main-secondaire': {
    'main-secondaire': { mod: -20, ref: 'LDB 14 l.78' },
    'parade-main-secondaire': { mod: -20, ref: 'LDB 14 l.78' },
  },
  'retenue-du-gantelet-verrouille': { retenue: { mod: -20, ref: 'AA 55 l.15' } },
  'taille-modificateurs-en-combat': { 'plus-petit': { mod: 10, ref: 'LDB 85 l.366' } },
  'defense-contre-les-grosses-creatures': {
    'ecart-1': { mod: -2, echelle: 'dr', seuil: 1, ref: 'LDB 85 l.370' },
    'ecart-2': { mod: -4, echelle: 'dr', seuil: 2, ref: 'LDB 85 l.370' },
    'ecart-3': { mod: -6, echelle: 'dr', seuil: 3, ref: 'LDB 85 l.370' },
    'ecart-4': { mod: -8, echelle: 'dr', seuil: 4, ref: 'LDB 85 l.370' },
    'ecart-5': { mod: -10, echelle: 'dr', seuil: 5, ref: 'LDB 85 l.370' },
    'ecart-6': { mod: -12, echelle: 'dr', seuil: 6, ref: 'LDB 85 l.370' },
  },
  'allonge-longueur-d-arme': { 'arme-plus-longue': { mod: -10, ref: 'LDB 62 l.170' } },
  'equipe-incomplete-machine-de-guerre': { 'equipe-incomplete': { mod: -20, ref: 'ADE II 29 l.124' } },
  'nacelle-instable': { tir: { mod: -10, ref: 'DPG 29 l.38' } },
  'servants-manquants': { 'par-servant': { mod: -10, ref: 'DPG 27 l.7' } },
  'embuscade-de-hors-la-loi': { reperage: { mod: 2, echelle: 'dr', ref: 'DSLF 099 l.9' } },
  avantage: { 'par-point': { mod: 10, ref: 'LDB 14 l.213' } },
  'allure-forcee-attelage': { 'par-km': { mod: -10, ref: 'EDOC 044 l.48' } },
  'faim-et-soif': { 'test-suivant': { mod: -10, ref: 'LDB 18 l.336' } },
  exposition: {},
  soutien: {},
  desengagement: {},
  encombrement: {},
  statut: {
    mendicite: { mod: 10, ref: 'LDB 08 l.63' },
    'charme-au-dessus': { mod: 10, ref: 'LDB 08 l.57' },
    'charme-au-dessous': { mod: -10, ref: 'LDB 08 l.57' },
    'standing-au-dessus': { mod: 10, ref: 'LDB 08 l.57' },
    'standing-au-dessous': { mod: -10, ref: 'LDB 08 l.57' },
    'intimidation-au-dessus': { mod: 10, ref: 'LDB 08 l.73' },
    'ragot-autre-echelon': { mod: -10, ref: 'LDB 08 l.77' },
    'commandement-deux-echelons': { mod: 20, ref: 'LDB 08 l.83' },
    'commandement-un-echelon': { mod: 10, ref: 'LDB 08 l.83' },
  },
};

const CRB: TableDuCoeur = {
  /** CRB 099 l.9 */
  'objet-d-un-autre-domaine': {},
  statut: {
    'commandement-au-dessus': { mod: 0, echelle: 'source', sens: 'avantage', ref: 'CRB 028 l.82' },
    'intimidation-or': { mod: 0, echelle: 'source', sens: 'avantage', ref: 'CRB 028 l.80' },
    'deux-echelons': { mod: -2, echelle: 'dr', ref: 'CRB 028 l.78' },
    'un-echelon': { mod: -1, echelle: 'dr', ref: 'CRB 028 l.78' },
  },
  exposition: {
    'sans-armure': { mod: 1, echelle: 'dr', ref: 'CRB 037 l.59' },
    couchage: { mod: 2, echelle: 'dr', ref: 'CRB 100 l.46' },
  },
  'faim-et-soif': { 'test-suivant': { mod: -1, echelle: 'dr', ref: 'CRB 037 l.63' } },
  'portee-d-une-arme': {
    'bout-portant': { mod: 2, echelle: 'dr', plafondMetres: 4, ref: 'CRB 036 l.158 ; CRB 086 l.126' },
    courte: { mod: 1, echelle: 'dr', plafond: 0.5, ref: 'CRB 036 l.158' },
    moyenne: { mod: 0, echelle: 'dr', plafond: 1, ref: 'CRB 036 l.158' },
    longue: { mod: -1, echelle: 'dr', plafond: 2, ref: 'CRB 036 l.158' },
    extreme: { mod: -2, echelle: 'dr', plafond: 3, ref: 'CRB 036 l.158' },
  },
  viser: { viser: { mod: 1, echelle: 'dr', ref: 'CRB 036 l.160' } },
  'viser-une-localisation': {
    localisation: { mod: -2, echelle: 'dr', ref: 'CRB 036 l.179' },
    'vehicule-en-marche': { mod: -2, echelle: 'dr', ref: 'EDOC 047 l.5 ; CRB 036 l.179' },
  },
  'superiorite-numerique': {
    'deux-contre-un': { mod: 1, echelle: 'dr', seuil: 2, ref: 'CRB 036 l.167' },
    encercle: { mod: 2, echelle: 'dr', ref: 'CRB 036 l.167' },
  },
  'sur-la-defensive': { 'sur-la-defensive': { mod: 2, echelle: 'dr', ref: 'CRB 034 l.43' } },
  'tir-en-mouvement': { 'tir-en-mouvement': { mod: -1, echelle: 'dr', ref: 'CRB 036 l.161' } },
  'tir-en-vol': { 'tir-en-vol': { mod: -2, echelle: 'dr', ref: 'CRB 115 l.110' } },
  'cible-en-contrebas': {
    'en-hauteur': { mod: 1, echelle: 'dr', ref: 'CRB 036 l.169' },
    'en-contrebas': { mod: -1, echelle: 'dr', ref: 'CRB 036 l.171' },
  },
  'main-secondaire': {
    'main-secondaire': { mod: -2, echelle: 'dr', ref: 'CRB 036 l.170' },
    'parade-main-secondaire': { mod: -2, echelle: 'dr', ref: 'CRB 086 l.246' },
  },
  'cible-sous-couverture': { 'couvert-ou-a-terre': { mod: -1, echelle: 'dr', ref: 'CRB 036 l.159' } },
  'cible-dissimulee': {
    penombre: { mod: -1, echelle: 'dr', ref: 'CRB 036 l.160' },
    noir: { mod: -3, echelle: 'dr', ref: 'CRB 036 l.160' },
    obscurite: { mod: 0, echelle: 'source', sens: 'desavantage', ref: 'CRB 024 l.31' },
    invisible: { mod: -3, echelle: 'dr', ref: 'VDM 75 l.447' },
  },
  'tir-dans-un-combat-au-corps-a-corps': { 'tir-dans-la-melee': { mod: 0, echelle: 'source', sens: 'desavantage', ref: 'CRB 036 l.203' } },
  'tirer-dans-le-tas': { groupe: { mod: 0, echelle: 'source', sens: 'avantage', seuil: 6, ref: 'CRB 036 l.199' } },
  desengagement: { 'en-surnombre': { mod: 0, echelle: 'source', sens: 'desavantage', ref: 'CRB 035 l.49' } },
  encombrement: { 'resister-a-l-extenue': { mod: 0, echelle: 'source', sens: 'desavantage', ref: 'CRB 085 l.34' } },
  'climat-extreme': { 'climat-extreme': { mod: -3, echelle: 'dr', ref: 'CRB 036 l.160' } },
  'neige-eau-terrain-difficile': {
    profond: { mod: -1, echelle: 'dr', ref: 'CRB 036 l.167' },
    boue: { mod: -1, echelle: 'dr', ref: 'CRB 036 l.167' },
  },
  'espace-clos': {
    'allonge-moyenne': { mod: -1, echelle: 'dr', ref: 'CRB 036 l.168' },
    'allonge-superieure': { mod: -2, echelle: 'dr', ref: 'CRB 036 l.168' },
  },
  'taille-cible-au-tir': {
    'plus-grand': { mod: 1, echelle: 'dr', ref: 'CRB 036 l.157' },
    monstrueux: { mod: 2, echelle: 'dr', ref: 'CRB 036 l.157' },
    'plus-petit': { mod: -1, echelle: 'dr', ref: 'CRB 036 l.157' },
  },
  'tir-sous-la-pluie': { pluie: { mod: -2, echelle: 'dr', ref: 'CRB 036 l.160' } },
  'tir-sous-la-pluie-diluvienne': { 'pluie-diluvienne': { mod: -2, echelle: 'dr', ref: 'CRB 036 l.160' } },
  soutien: { aide: { mod: 0, echelle: 'source', sens: 'avantage', ref: 'CRB 024 l.144' } },
  'defense-contre-les-grosses-creatures': { 'ecart-1': { mod: -2, echelle: 'dr', seuil: 1, ref: 'CRB 115 l.230' } },
  'allonge-longueur-d-arme': { 'parade-arme-plus-longue': { mod: 1, echelle: 'dr', ref: 'CRB 086 l.47 ; CRB 036 l.144' } },
  'combat-monte': {
    'cible-plus-petite': { mod: 0, echelle: 'source', sens: 'avantage', ref: 'CRB 036 l.240' },
    'cibler-le-cavalier': { mod: 0, echelle: 'source', sens: 'desavantage', ref: 'CRB 036 l.241' },
    'monture-non-dressee': { mod: 0, echelle: 'source', sens: 'desavantage', ref: 'CRB 032 l.55 ; CRB 115 l.354 ; CRB 036 l.242' },
  },
  'esquive-montee': { 'esquive-montee': { mod: 0, echelle: 'source', sens: 'desavantage', ref: 'CRB 036 l.244' } },
};

const lue = (r: RangeeEnVigueur): Omit<Attendu, 'ref'> => ({
  mod: r.mod, echelle: r.echelle === 'valeur' ? undefined : r.echelle, sens: r.rangee.sens, seuil: r.rangee.seuil, plafond: r.rangee.plafond, plafondMetres: r.rangee.plafondMetres,
});

function confronter(table: TableDuCoeur, cat: Catalogue): void {
  for (const regle of Object.keys(table) as RegleChiffree[]) {
    const attendues = table[regle] as Record<string, Attendu>;
    it(`${regle} : rangées et valeurs du livre`, () => {
      const lues = rangeesEnVigueur(entreeDe('regles', regle, cat)!, cat);
      expect(lues.map((r) => r.id)).toEqual(Object.keys(attendues));
      for (const r of lues) {
        const { ref, ...a } = attendues[r.id];
        expect(lue(r), `${regle}/${r.id} — ${ref}`).toEqual({ echelle: undefined, sens: undefined, seuil: undefined, plafond: undefined, plafondMetres: undefined, ...a });
      }
    });
  }
}

describe('règles chiffrées — la donnée porte le nombre du livre, sous le cœur 4e', () => confronter(LIVRE, CAT_4E));
describe('règles chiffrées — la donnée porte le nombre du CRB, sous le cœur 5e', () => confronter(CRB, CAT_5E));

it('les deux tables couvrent exactement le vocabulaire des rangées', () => {
  for (const regle of Object.keys(RANGEES_DE_REGLE) as RegleChiffree[]) {
    const couvertes = new Set([...Object.keys(LIVRE[regle]), ...Object.keys(CRB[regle] ?? {})]);
    expect([...couvertes].sort(), regle).toEqual([...RANGEES_DE_REGLE[regle]].sort());
  }
});

/** Les clés `champ` de la fiche `id` de `regles.json` livré, sa base et toutes ses variantes, indépendamment du cœur. */
function clesDeLaFiche(id: string, champ: 'rangees' | 'tests'): string[] | undefined {
  const fiche = (BIBLIOTHEQUE['regles.json'] as readonly EntreeDuDataset<'regles'>[]).find((f) => f.id === id);
  return fiche && [...new Set([fiche, ...(fiche.variants ?? [])].flatMap((f) => ((f[champ as 'rangees'] ?? []) as { id: string }[]).map((c) => c.id)))].sort();
}

it.each([['rangees', RANGEES_DE_REGLE], ['tests', TESTS_DE_REGLE]] as const)(
  'chaque règle du vocabulaire porte dans regles.json, base et variantes, exactement ses clés de %s',
  (champ, vocabulaire) => {
    for (const [id, cles] of Object.entries(vocabulaire)) expect(clesDeLaFiche(id, champ), id).toEqual([...cles].sort());
  },
);

/**
 * Les Tests NOMMÉS lus en donnée, confrontés au LIVRE (#1173), sous chaque cœur (#1816) : compétence et Difficulté
 * imprimées à la réf. `LIVRE_TESTS` couvre le vocabulaire `TESTS_DE_REGLE` sous le cœur 4e, hors la garde de la Focalisation,
 * la poursuite du désengagé, l'intimidation d'un groupe et la rame forcée, qu'il n'offre pas (CRB 070 l.59 ; CRB 021 l.510 ; CRB 037 l.35 ; CRB 032 l.69), `CRB_TESTS` les Tests que le CRB republie ou ajoute, sous le cœur 5e.
 */
type TestAttendu = { skill: string; difficulty: Difficulty; ref: string };
type TestsDuCoeur = { [R in RegleATest]?: Partial<Record<(typeof TESTS_DE_REGLE)[R][number], TestAttendu>> };

const LIVRE_TESTS: Required<Omit<TestsDuCoeur, 'garde-de-la-focalisation' | 'desengagement' | 'intimider-en-combat' | 'forcer-la-rame'>> = {
  course: { courir: { skill: 'athletisme', difficulty: 'accessible', ref: 'LDB 15 l.41' } },
  chute: { tenter: { skill: 'athletisme', difficulty: 'accessible', ref: 'LDB 15 l.82' } },
  'tomber-d-une-monture': {
    'cavalier-surpris': { skill: 'chevaucher', difficulty: 'facile', ref: 'AA 69 l.23' },
    'cavalier-sonne': { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'AA 69 l.23' },
    'monture-surprise': { skill: 'chevaucher', difficulty: 'facile', ref: 'AA 69 l.25' },
    'monture-empetree': { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'AA 69 l.31' },
    's-accrocher': { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'AA 69 l.29' },
    'remarquer-la-chute': { skill: 'perception', difficulty: 'accessible', ref: 'AA 69 l.11' },
  },
  'juger-le-dressage': { juger: { skill: 'dressage', difficulty: 'intermediaire', ref: 'AA 68 l.5' } },
  'reperer-un-defaut': { evaluer: { skill: 'evaluation', difficulty: 'intermediaire', ref: 'LDB 60 l.42' }, metier: { skill: 'metier', difficulty: 'intermediaire', ref: 'LDB 60 l.42' } },
  'diriger-la-monture': { diriger: { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'AA 67 l.15' } },
  'calmer-la-monture': { calmer: { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'AA 67 l.48' } },
  'cavalerie-de-choc': { esquiver: { skill: 'esquive', difficulty: 'intermediaire', ref: 'AA 68 l.23' } },
  saut: {
    'avec-elan': { skill: 'athletisme', difficulty: 'accessible', ref: 'LDB 15 l.76' },
    'sans-elan': { skill: 'athletisme', difficulty: 'intermediaire', ref: 'LDB 15 l.76' },
  },
  'sauter-en-marche': {
    'meme-allure': { skill: 'athletisme', difficulty: 'intermediaire', ref: 'EDOC 047 l.19' },
    'allure-differente': { skill: 'athletisme', difficulty: 'difficile', ref: 'EDOC 047 l.21' },
    'monture-nerveuse': { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'EDOC 047 l.19' },
    'monture-montee': { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'EDOC 047 l.19' },
  },
  eperonner: { esquiver: { skill: 'esquive', difficulty: 'intermediaire', ref: 'EW 18 l.37' } },
  'grimper-sur-un-engin': { grimper: { skill: 'athletisme', difficulty: 'intermediaire', ref: 'EW 19 l.13' } },
  'traine-au-sol': { 'sortir-son-pied': { skill: 'esquive', difficulty: 'intermediaire', ref: 'EDOC 043 l.45' } },
  escalade: { echelle: { skill: 'escalade', difficulty: 'accessible', ref: 'LDB 15 l.55 ; CRB 032 l.13' } },
  fuite: { 'touche-en-fuyant': { skill: 'calme', difficulty: 'intermediaire', ref: 'LDB 15 l.66' } },
  'calme-d-approche': {
    'se-rapprocher': { skill: 'calme', difficulty: 'intermediaire', ref: 'LDB 21 l.27' },
    'source-se-rapproche': { skill: 'calme', difficulty: 'intermediaire', ref: 'LDB 21 l.27' },
  },
  'interruption-de-focalisation': { maintenir: { skill: 'calme', difficulty: 'difficile', ref: 'LDB 46 l.147' } },
  'influences-corruptrices': {
    physique: { skill: 'resistance', difficulty: 'intermediaire', ref: 'LDB 19 l.29' },
    spirituelle: { skill: 'calme', difficulty: 'intermediaire', ref: 'LDB 19 l.29' },
  },
  corrompu: { contenir: { skill: 'resistance', difficulty: 'intermediaire', ref: 'LDB 19 l.70' } },
  'double-journee': { tenir: { skill: 'resistance', difficulty: 'difficile', ref: 'DSLF 116 l.7' } },
  'ignorer-la-peur': { ignorer: { skill: 'calme', difficulty: 'accessible', ref: 'LDB 10 l.1047' } },
  'reperer-les-vents': { reperer: { skill: 'perception', difficulty: 'facile', ref: 'LDB 46 l.184' } },
  trauma: {
    cauchemars: { skill: 'calme', difficulty: 'facile', ref: 'LDB 21 l.95' },
    'ambition-aneantie': { skill: 'calme', difficulty: 'accessible', ref: 'ADE II 33 l.7' },
  },
  'blessures-critiques': {
    chirurgie: { skill: 'guerison', difficulty: 'intermediaire', ref: 'LDB 10 l.182 ; CRB 038 l.88' },
    reeducation: { skill: 'guerison', difficulty: 'accessible', ref: 'LDB 18 l.120, l.179 ; CRB 038 l.142, l.192' },
    'infection-apres-chirurgie': { skill: 'resistance', difficulty: 'accessible', ref: 'LDB 10 l.182' },
  },
  'lieu-de-l-entretien-du-navire': { 'reparer-un-critique': { skill: 'metier', difficulty: 'difficile', ref: 'MDG 80 l.43' } },
  'prevenir-le-scorbut': { 'a-la-soupe-de-chou': { skill: 'resistance', difficulty: 'facile', ref: 'MDG 75 l.29' } },
  'temps-de-voyage': { 'marche-forcee': { skill: 'resistance', difficulty: 'intermediaire', ref: 'LDB 51 l.195' } },
  'bras-de-fer-en-ville': {
    initier: { skill: 'intimidation', difficulty: 'intermediaire', ref: 'LDB 09 l.273 ; LDB 12 l.166' },
    'tenir-tete': { skill: 'calme', difficulty: 'intermediaire', ref: 'LDB 09 l.273 ; LDB 12 l.166' },
  },
  'cout-de-la-guerre': { retenir: { skill: 'commandement', difficulty: 'intermediaire', ref: 'ADE II 27 l.42' } },
  'peser-sur-un-conseil': {
    charme: { skill: 'charme', difficulty: 'accessible', ref: 'EERC 100 l.63' },
    intimidation: { skill: 'intimidation', difficulty: 'accessible', ref: 'EERC 100 l.63' },
    subornation: { skill: 'subornation', difficulty: 'intermediaire', ref: 'LDB 09 l.539 ; LDB 12 l.148' },
    mensonge: { skill: 'charme', difficulty: 'intermediaire', ref: 'CRB 028 l.38 ; LDB 12 l.166' },
  },
  'parler-en-public': { conseil: { skill: 'charme', difficulty: 'accessible', ref: 'LDB 09 l.91-93 ; EERC 100 l.63' } },
  'prisonniers-de-guerre': {
    enroler: { skill: 'commandement', difficulty: 'intermediaire', ref: 'LDB 09 l.124 ; LDB 12 l.166 (maison)' },
    refuser: { skill: 'calme', difficulty: 'intermediaire', ref: 'LDB 09 l.124 ; LDB 12 l.166 (maison)' },
  },
  'affamer-une-place': {
    retenir: { skill: 'commandement', difficulty: 'intermediaire', ref: 'ADE II 27 l.42' },
    sommer: { skill: 'intimidation', difficulty: 'intermediaire', ref: 'LDB 09 l.273 ; LDB 12 l.166 (maison)' },
    'tenir-bon': { skill: 'calme', difficulty: 'intermediaire', ref: 'LDB 09 l.273 ; LDB 12 l.166 (maison)' },
  },
  diplomatie: { negocier: { skill: 'charme', difficulty: 'intermediaire', ref: 'CRB 028 l.150-152 (maison)' } },
  'loyaute-des-chefs': {
    suivre: { skill: 'commandement', difficulty: 'intermediaire', ref: 'ADE II 27 l.42 (maison)' },
    parler: { skill: 'charme', difficulty: 'intermediaire', ref: 'LDB 09 l.87 ; LDB 12 l.9 (maison)' },
  },
  'compagnies-franches': {
    commander: { skill: 'commandement', difficulty: 'intermediaire', ref: 'ADE II 27 l.42 (maison)' },
    defier: { skill: 'corps-a-corps', difficulty: 'intermediaire', ref: 'AU2 55 l.83 (maison)' },
  },
  'chasse-a-l-homme': {
    sommer: { skill: 'intimidation', difficulty: 'tresDifficile', ref: 'DSLF 104 l.19' },
    'sommer-sous-termes-favorables': { skill: 'intimidation', difficulty: 'intermediaire', ref: 'DSLF 104 l.19' },
    'refuser-de-se-rendre': { skill: 'calme', difficulty: 'intermediaire', ref: 'DSLF 104 l.19 ; LDB 12 l.166 (maison)' },
    poursuivre: { skill: 'athletisme', difficulty: 'intermediaire', ref: 'DSLF 104 l.17 ; LDB 12 l.166 (maison)' },
    fuir: { skill: 'athletisme', difficulty: 'intermediaire', ref: 'DSLF 104 l.17 ; LDB 12 l.166 (maison)' },
  },
  'embuscade-de-hors-la-loi': {
    reperer: { skill: 'perception', difficulty: 'intermediaire', ref: 'DSLF 099 l.9' },
    guetter: { skill: 'discretion', difficulty: 'intermediaire', ref: 'DSLF 099 l.9' },
    barrer: { skill: 'piegeage', difficulty: 'intermediaire', ref: 'DSLF 099 l.9' },
    'eviter-en-selle': { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'DSLF 099 l.9' },
    'eviter-en-voiture': { skill: 'conduite-d-attelage', difficulty: 'intermediaire', ref: 'DSLF 099 l.9' },
  },
  'eclaireurs-en-campagne': {
    approcher: { skill: 'discretion', difficulty: 'intermediaire', ref: 'ADE II 28 l.46 (maison)' },
    observer: { skill: 'perception', difficulty: 'intermediaire', ref: 'ADE II 28 l.46' },
  },
  'suivre-une-bande': {
    pister: { skill: 'pistage', difficulty: 'accessible', ref: 'DSLF 118 l.65' },
    'se-cacher': { skill: 'discretion', difficulty: 'intermediaire', ref: 'DSLF 118 l.65 ; LDB 12 l.166 (maison)' },
  },
  detroussement: {
    menacer: { skill: 'intimidation', difficulty: 'intermediaire', ref: 'DSLF 099 l.19 ; LDB 12 l.166 (maison)' },
    'tenir-bon': { skill: 'calme', difficulty: 'intermediaire', ref: 'DSLF 099 l.19 ; LDB 12 l.166 (maison)' },
  },
  poursuite: {
    'a-pied': { skill: 'athletisme', difficulty: 'intermediaire', ref: 'LDB 15 l.92' },
    'en-selle': { skill: 'chevaucher', difficulty: 'intermediaire', ref: 'LDB 15 l.92' },
    'a-l-attelage': { skill: 'conduite-d-attelage', difficulty: 'intermediaire', ref: 'LDB 15 l.92' },
  },
  'guerison-des-blessures': {
    'aide-medicale': { skill: 'guerison', difficulty: 'intermediaire', ref: 'LDB 18 l.304-310 ; CRB 038 l.82 (maison)' },
    recuperer: { skill: 'resistance', difficulty: 'accessible', ref: 'LDB 18 l.294' },
  },
  'traitement-des-maladies': { 'protection-du-soignant': { skill: 'guerison', difficulty: 'intermediaire', ref: 'LDB 09 l.265, l.269 (maison)' } },
  'creation-d-artefact': {
    enchanter: { skill: 'savoir', difficulty: 'tresDifficile', ref: 'ADE II 21 l.94' },
    'achever-la-magie': { skill: 'savoir', difficulty: 'intermediaire', ref: 'ADE II 21 l.104' },
    'achever-l-ouvrage': { skill: 'metier', difficulty: 'intermediaire', ref: 'ADE II 21 l.104' },
  },
  serrures: {
    loquet: { skill: 'crochetage', difficulty: 'accessible', ref: 'LDB 09 l.172' },
    classique: { skill: 'crochetage', difficulty: 'intermediaire', ref: 'LDB 09 l.173' },
    securisee: { skill: 'crochetage', difficulty: 'complexe', ref: 'LDB 09 l.174' },
    coffre: { skill: 'crochetage', difficulty: 'difficile', ref: 'LDB 09 l.175' },
    blindee: { skill: 'crochetage', difficulty: 'tresDifficile', ref: 'LDB 09 l.176' },
  },
  'sort-de-contact': { toucher: { skill: 'corps-a-corps', difficulty: 'intermediaire', ref: 'LDB 46 l.108' } },
};

const CRB_TESTS: TestsDuCoeur = {
  desengagement: { poursuivre: { skill: 'athletisme', difficulty: 'intermediaire', ref: 'CRB 021 l.510' } },
  'interruption-de-focalisation': { maintenir: { skill: 'calme', difficulty: 'difficile', ref: 'CRB 070 l.65' } },
  'garde-de-la-focalisation': { garder: { skill: 'resistance', difficulty: 'accessible', ref: 'CRB 070 l.59' } },
  'forcer-la-rame': { forcer: { skill: 'ramer', difficulty: 'intermediaire', ref: 'CRB 032 l.69' } },
  chute: { tenter: { skill: 'athletisme', difficulty: 'intermediaire', ref: 'CRB 032 l.43' } },
  'intimider-en-combat': { 'un-groupe': { skill: 'intimidation', difficulty: 'difficile', ref: 'CRB 037 l.35' } },
  'guerison-des-blessures': {
    'aide-medicale': { skill: 'guerison', difficulty: 'intermediaire', ref: 'LDB 18 l.304-310 ; CRB 038 l.82 (maison)' },
    recuperer: { skill: 'resistance', difficulty: 'accessible', ref: 'CRB 038 l.13' },
    'traiter-l-infection': { skill: 'guerison', difficulty: 'complexe', ref: 'CRB 038 l.31' },
    'plaie-ouverte': { skill: 'resistance', difficulty: 'accessible', ref: 'CRB 038 l.31' },
    infection: { skill: 'resistance', difficulty: 'tresFacile', ref: 'CRB 039 l.173' },
    'infection-purulente': { skill: 'resistance', difficulty: 'facile', ref: 'CRB 039 l.173' },
  },
  'traitement-des-maladies': { 'protection-du-soignant': { skill: 'guerison', difficulty: 'intermediaire', ref: 'CRB 039 l.201' } },
  serrures: {
    loquet: { skill: 'crochetage', difficulty: 'accessible', ref: 'CRB 027 l.163-170' },
    classique: { skill: 'crochetage', difficulty: 'intermediaire', ref: 'CRB 027 l.163-170' },
    securisee: { skill: 'crochetage', difficulty: 'complexe', ref: 'CRB 027 l.163-170' },
    coffre: { skill: 'crochetage', difficulty: 'difficile', ref: 'LDB 09 l.175 (maison)' },
    blindee: { skill: 'crochetage', difficulty: 'tresDifficile', ref: 'CRB 027 l.163-170' },
  },
};

describe.each([
  { coeur: '4e', table: LIVRE_TESTS as TestsDuCoeur, cat: CAT_4E },
  { coeur: '5e', table: CRB_TESTS, cat: CAT_5E },
])('tests nommés — la donnée porte la compétence et la Difficulté du livre, sous le cœur $coeur', ({ table, cat }) => {
  for (const regle of Object.keys(table) as RegleATest[]) {
    const attendus = table[regle] as Record<string, TestAttendu>;
    it(`${regle} : tests et Difficultés du livre`, () => {
      expect(entreeDe('regles', regle, cat)?.tests?.map((t) => t.id)).toEqual(Object.keys(attendus));
      for (const [cle, a] of Object.entries(attendus)) {
        const t = testDeRegle(regle, cle as never, cat);
        expect({ skill: t.skill?.id, difficulty: t.difficulty }, `${regle}/${cle} — ${a.ref}`).toEqual({ skill: a.skill, difficulty: a.difficulty });
      }
    });
  }
});

it('les deux tables couvrent exactement le vocabulaire des Tests', () => {
  for (const regle of Object.keys(TESTS_DE_REGLE) as RegleATest[]) {
    const couverts = new Set([...Object.keys((LIVRE_TESTS as TestsDuCoeur)[regle] ?? {}), ...Object.keys(CRB_TESTS[regle] ?? {})]);
    expect([...couverts].sort(), regle).toEqual([...TESTS_DE_REGLE[regle]].sort());
  }
});

/** Cherche, dans une entrée de donnée, l'op `op` (où qu'elle soit nichée). */
function opDe(entree: unknown, op: string): Record<string, unknown> | undefined {
  if (Array.isArray(entree)) for (const x of entree) { const t = opDe(x, op); if (t) return t; }
  else if (entree && typeof entree === 'object') {
    const o = entree as Record<string, unknown>;
    if (o.op === op) return o;
    for (const v of Object.values(o)) { const t = opDe(v, op); if (t) return t; }
  }
  return undefined;
}

describe('valeurs chiffrées des entités — la donnée porte le nombre du livre', () => {
  it('Nuée : +40 au tir contre elle (LDB 85 l.253) ; Parasité : −10 en mêlée (LDB 85 l.257)', () => {
    expect(findTraitById('nuee')?.passive).toContainEqual({ op: 'incomingAttackMod', mode: 'distance', amount: 40 });
    expect(findTraitById('parasite')?.passive).toContainEqual({ op: 'incomingAttackMod', mode: 'melee', amount: -10 });
  });
  it('Salve : −10 par tir suivant (AA 79 l.36) ; Arme d’équipe : −10 par Défaut redoublé (MDG 58 l.25)', () => {
    expect(findQualityById('salve')?.capabilities?.salvo).toEqual({ parTirSuivant: -10 });
    expect(findQualityById('arme-d-equipe')?.capabilities?.crewedTeam).toBe(-10);
  });
  it('Maniement de deux armes : −10 aux défenses après la double frappe (LDB 10 l.769)', () => {
    expect(findTalentById('maniement-de-deux-armes')?.combat?.dualStrikeDefense).toBe(-10);
  });
  it('N’écoutez point la Sorcière : −20 au Test de Langue (Magick) (LDB 43 l.145)', () => {
    expect(opDe(findSpellById('n-ecoutez-point-la-sorciere'), 'castWard')?.mod).toBe(-20);
  });
  it('Oups ! 41-60 : −10 à l’Action du prochain Round (LDB 14 l.26)', () => {
    expect(oupsTable(catalogueDuProcessus()).find((e) => e.kind === 'actionPenalty')).toMatchObject({ min: 41, max: 60, ops: [{ op: 'testMod', amount: -10 }] });
  });
});
