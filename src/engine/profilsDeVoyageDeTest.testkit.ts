/**
 * Les profils de voyage d'une fixture (MyEdO/game#6498), posés par le seam du catalogue (`catalogueDeTest`), leurs ids
 * frappés par `idDeFixtureSousCatalogue`, chacun tirant la météo d'Étape des quatre saisons du calendrier hors les deux
 * saisons :
 * - l'Empire, par défaut : groupe lent (Mouvement ≤ 3) + la règle `voyage-etapes-groupe-lent`, puis tous en selle à
 *   Mouvement ≥ 6 : moitié (EDOC 08 l.25) ; le décalage de latitude de la région (EDOC 08 l.62-66) ;
 * - la jungle : groupe lent + 1, puis Mouvement ≥ 6 : − 1 (la forme de Lustria 83 l.15) ;
 * - l'ajout d'abord et la moitié d'abord : en selle, + 1 et moitié, dans un ordre puis dans l'autre ;
 * - l'orientation intermédiaire et l'orientation difficile : sans modificateur, le Test d'Orientation au départ, qui retire
 *   une Étape à sa réussite, à la Difficulté d'EDOC 08 l.27 puis à celle de Lustria 83 l.17 ;
 * - le Test avancé au départ : le même Test sur une Compétence avancée, le Pistage, que nul ne tente sans l'avoir apprise ;
 * - à part (`LIVRE_DES_DEUX_SAISONS`), les deux saisons : sans modificateur, la météo d'Étape tirée de deux saisons de
 *   fixture bornées au jour, la forme de Lustria 83 l.21, et ces saisons ;
 * - à part (`CALENDRIER_DE_FIXTURE`), les quatre saisons du calendrier, leurs débuts et leur froid déclarés ;
 * - à part (`LIVRE_DE_LA_CARTE`), l'orientation à la carte : le Test au départ, Accessible quand le groupe porte la carte de
 *   fixture du trajet (EDOC 08 l.163), et cette carte.
 */
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { saisonSchema } from '../data/schemas/grammaire/valeurs';
import type { ProfilDeVoyage, SaisonDeMeteo, Season } from './travelStages';
import type { DiceSpec } from './dice';

const VIDE = catalogueDeTest({});

/** L'id de profil de voyage `id` d'une fixture. */
const profilDeTest = (id: string) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE);

export const EMPIRE = profilDeTest('empire-de-fixture');
export const JUNGLE = profilDeTest('jungle-de-fixture');
export const AJOUT_D_ABORD = profilDeTest('ajout-d-abord-de-fixture');
export const MOITIE_D_ABORD = profilDeTest('moitie-d-abord-de-fixture');
export const ORIENTATION_INTERMEDIAIRE = profilDeTest('orientation-intermediaire-de-fixture');
export const ORIENTATION_DIFFICILE = profilDeTest('orientation-difficile-de-fixture');
export const TEST_AVANCE_AU_DEPART = profilDeTest('test-avance-au-depart-de-fixture');
export const ORIENTATION_A_LA_CARTE = profilDeTest('orientation-a-la-carte-de-fixture');
export const DEUX_SAISONS = profilDeTest('deux-saisons-de-fixture');
/** Les deux saisons de fixture du profil `DEUX_SAISONS`. */
export const SAISON_SECHE = idDeFixtureSousCatalogue('saisonDeMeteo', 'seche-de-fixture', undefined, VIDE);
export const SAISON_INONDEE = idDeFixtureSousCatalogue('saisonDeMeteo', 'inondee-de-fixture', undefined, VIDE);
/** La carte de fixture, dont le sujet est un lieu de la carte du monde (`lieuxDeLaCarte`). */
export const CARTE_DE_FIXTURE = idDeFixtureSousCatalogue('trapping', 'carte-de-fixture', undefined, VIDE);

const source = { book: 'ennemi-dans-l-ombre-compagnon', page: 31 };
const saisons = saisonSchema.options;
type Modificateur = ProfilDeVoyage['modificateurs'][number];
const lent: Modificateur['quand'] = { kind: 'mouvementDuGroupe', op: '<=', value: 3 };
const ajoutDuGroupeLent: Modificateur = { quand: lent, effet: { ajoute: { rule: 'voyage-etapes-groupe-lent' } } };
const moitie: Modificateur = { quand: { kind: 'all', of: [{ kind: 'groupeEnSelle' }, { kind: 'mouvementDuGroupe', op: '>=', value: 6 }] }, effet: { divise: 2 } };
const unEnSelle: Modificateur = { quand: { kind: 'groupeEnSelle' }, effet: { ajoute: 1 } };
const moitieEnSelle: Modificateur = { quand: { kind: 'groupeEnSelle' }, effet: { divise: 2 } };
/** Le Test au départ de la Compétence `skill` à la Difficulté `difficulty` : une Étape de moins à sa réussite, rien à son
 *  échec. */
const orientation = (difficulty: 'intermediaire' | 'difficile', skill = 'orientation'): NonNullable<ProfilDeVoyage['orientation']> => ({
  kind: 'test', test: { skill: { id: skill }, difficulty },
  reussite: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'etapes', n: -1 }] } },
  echec: { kind: 'sequence', etapes: [] },
});

/** Le document des profils de la fixture ; l'Empire est le profil par défaut. */
export const LIVRE_DES_PROFILS = {
  'profils-de-voyage.json': [
    { type: 'profils-de-voyage', id: EMPIRE, label: 'Empire', source, parDefaut: true, modificateurs: [ajoutDuGroupeLent, moitie], saisons, decalageDeLatitude: true },
    { type: 'profils-de-voyage', id: JUNGLE, label: 'Jungle', source, saisons, modificateurs: [
      { quand: lent, effet: { ajoute: 1 } },
      { quand: { kind: 'mouvementDuGroupe', op: '>=', value: 6 }, effet: { ajoute: -1 } },
    ] },
    { type: 'profils-de-voyage', id: AJOUT_D_ABORD, label: 'Ajout d’abord', source, saisons, modificateurs: [unEnSelle, moitieEnSelle] },
    { type: 'profils-de-voyage', id: MOITIE_D_ABORD, label: 'Moitié d’abord', source, saisons, modificateurs: [moitieEnSelle, unEnSelle] },
    { type: 'profils-de-voyage', id: ORIENTATION_INTERMEDIAIRE, label: 'Orientation intermédiaire', source, saisons, modificateurs: [], orientation: orientation('intermediaire') },
    { type: 'profils-de-voyage', id: ORIENTATION_DIFFICILE, label: 'Orientation difficile', source, saisons, modificateurs: [], orientation: orientation('difficile') },
    { type: 'profils-de-voyage', id: TEST_AVANCE_AU_DEPART, label: 'Test avancé au départ', source, saisons, modificateurs: [], orientation: orientation('intermediaire', 'pistage') },
  ],
} satisfies LivreDeTest;

type RangeesDeSaison = readonly SaisonDeMeteo['entries'][number][];

/** Une saison de fixture qui s'ouvre au jour `debut`, froide si `froide`, et tire `entries` à son dé `die`. */
const saisonDeFixture = (id: string, debut: SaisonDeMeteo['debut'], entries: RangeesDeSaison, die: DiceSpec = { n: 1, sides: 10 }, froide?: true): SaisonDeMeteo => ({
  id, label: `Saison ${id}`, debut, provenanceDuDebut: { maison: 'Saison de fixture.' }, ...(froide ? { froide } : {}), die, entries: [...entries],
});

/** Le profil à deux saisons, et ses saisons de fixture à ajouter à celles de `weather.json` : la sèche s'ouvre le 17
 *  Sommerzeit (index 4) et tire le Temps sec, l'inondée le 17 Ulriczeit (index 10) et tire la Pluie. Lustria 83 l.21 */
export const LIVRE_DES_DEUX_SAISONS = {
  profil: { type: 'profils-de-voyage', id: DEUX_SAISONS, label: 'Deux saisons', source, saisons: [SAISON_SECHE, SAISON_INONDEE], modificateurs: [] },
  saisons: [
    saisonDeFixture(SAISON_SECHE, { month: 4, day: 17 }, [{ min: 1, max: null, weather: { id: 'sec' } }]),
    saisonDeFixture(SAISON_INONDEE, { month: 10, day: 17 }, [{ min: 1, max: null, weather: { id: 'pluie' } }]),
  ],
} as const satisfies { profil: NonNullable<LivreDeTest['profils-de-voyage.json']>[number]; saisons: readonly SaisonDeMeteo[] };

/** Le début et le froid de chaque saison du calendrier d'une fixture (`saisonSchema`), déclarés par la fixture et jamais
 *  lus à `weather.json` : le printemps, froid, s'ouvre le 20 Vorhexen (index 11), l'été le 1er Pflugzeit (2), au
 *  lendemain de Mitterfruhl, l'automne le 5 Vorgeheim (5) et l'hiver, froid, le 12 Brauzeit (8). Un jour intercalaire
 *  tombe dans la saison de la veille (`periodeALaDate`) : Mitterfruhl reste au printemps, et l'époque (Hexenstag,
 *  minute 0) y tombe. */
export const CALENDRIER_DE_FIXTURE = {
  printemps: { debut: { month: 11, day: 20 }, froide: true },
  ete: { debut: { month: 2, day: 1 } },
  automne: { debut: { month: 5, day: 5 } },
  hiver: { debut: { month: 8, day: 12 }, froide: true },
} as const satisfies Record<Season, { debut: SaisonDeMeteo['debut']; froide?: true }>;

/** Les quatre saisons du calendrier de fixture (`CALENDRIER_DE_FIXTURE`), chacune tirant `entries` au dé `die`. */
export const saisonsDuCalendrierDeFixture = (entries: RangeesDeSaison, die?: DiceSpec): SaisonDeMeteo[] =>
  saisonSchema.options.map((id) => {
    const { debut, ...froid } = CALENDRIER_DE_FIXTURE[id];
    return saisonDeFixture(id, debut, entries, die, 'froide' in froid ? froid.froide : undefined);
  });

/** Les douze mois d'un calendrier de fixture, de 30 jours chacun, sous lesquels se jugent les débuts de
 *  `CALENDRIER_DE_FIXTURE` (`jourDuCalendrierSchema`). */
export const MOIS_DE_FIXTURE: NonNullable<LivreDeTest['calendarMonths.json']> = Array.from({ length: 12 }, (_, i) => ({
  id: `mois-${i}`, type: 'calendarMonths', label: `Mois ${i}`, days: 30, source,
}));

/** Le catalogue `cat`, les saisons de sa météo remplacées par celles du calendrier de fixture, qui tirent le Beau temps :
 *  la saison d'une date se lit au calendrier de la fixture. */
export const avecLeCalendrierDeFixture = (cat: Catalogue): Catalogue => {
  const { regles, ...documents } = livreDe(cat);
  return composer({ ...documents, 'weather.json': { ...cat['weather.json'], seasons: saisonsDuCalendrierDeFixture([{ min: 1, max: null, weather: { id: 'beau' } }]) } }, { regles: regles ?? {} });
};

/** Le profil à la carte : le Test d'Orientation ou de Savoir du lieu au départ, Intermédiaire, Accessible quand le groupe
 *  porte la carte de fixture du trajet ; et la carte, à poser au catalogue avec lui. EDOC 08 l.27, l.163 */
export const LIVRE_DE_LA_CARTE = {
  profil: {
    type: 'profils-de-voyage', id: ORIENTATION_A_LA_CARTE, label: 'Orientation à la carte', source, saisons, modificateurs: [],
    orientation: {
      kind: 'test', test: { skill: { id: 'orientation' }, ou: [{ skill: { id: 'savoir' }, duTrajet: true }], difficulty: 'intermediaire', difficultyBy: [{ cond: { kind: 'hasItem', objet: { id: CARTE_DE_FIXTURE }, duTrajet: true }, difficulty: 'accessible' }] },
      reussite: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'etapes', n: -1 }] } },
      echec: { kind: 'sequence', etapes: [] },
    },
  },
  carte: { id: CARTE_DE_FIXTURE, type: 'trappings', label: 'Carte de fixture', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, specsSource: 'lieuxDeLaCarte' },
} as const satisfies { profil: NonNullable<LivreDeTest['profils-de-voyage.json']>[number]; carte: NonNullable<LivreDeTest['trappings.json']>[number] };

/** Le catalogue `cat`, ses profils de voyage remplacés par ceux de la fixture. */
export const avecLesProfils = (cat: Catalogue): Catalogue => {
  const { regles, ...documents } = livreDe(cat);
  return composer({ ...documents, ...LIVRE_DES_PROFILS }, { regles: regles ?? {} });
};

/** Le profil `id` de la fixture, lu sous `cat` (`avecLesProfils`). */
export const profilDe = (id: string, cat: Catalogue): ProfilDeVoyage => garanti(entreeDe('profilsDeVoyage', id, cat), id, 'profil de voyage de fixture');
