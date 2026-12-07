/**
 * La galerie des pions (#6435) : chaque race de rendu en homme et en femme sans carrière, chaque carrière sur un humain
 * groupée par classe, et chaque espèce du plan de bestiaire groupée par race de rendu, famille de corps ou omission, au
 * moyen d'une créature de l'espèce. Chaque pion naît d'une entité de scène (`ficheDEntite`) et se lit par l'apparence
 * que l'hôte projette (`apparenceDuCombattant`). Montée par `hotes/pions/galerie.ts`.
 */
import { catalogueDu, ficheDEntite, type Catalogue, type SceneEntity } from '../noyau';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { familleDeCorpsSchema } from '../data/schemas/defs/planDeBestiaire';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { apparenceDuCombattant } from './projection';

/** Un pion de la galerie : l'id de ce qu'il montre, son libellé et son apparence ; `null` : une espèce sans créature. */
export interface PionDeLaGalerie {
  readonly id: string;
  readonly libelle: string;
  readonly apparence: ReturnType<typeof apparenceDuCombattant> | null;
}

/** Un groupe de pions sous son titre. */
export interface GroupeDeLaGalerie {
  readonly titre: string;
  readonly pions: readonly PionDeLaGalerie[];
}

/** Une section de la galerie : ses groupes, et le camp sous lequel ses pions se tournent. */
export interface SectionDeLaGalerie {
  readonly id: 'races' | 'carrieres' | 'especes';
  readonly titre: string;
  readonly camp: 'heros' | 'ennemi';
  readonly groupes: readonly GroupeDeLaGalerie[];
}

const SEXES = [['M', 'homme'], ['F', 'femme']] as const;

/** Le pion de l'entité de scène `ent`, un personnage sans case. */
const pion = (id: string, libelle: string, ent: Omit<SceneEntity, 'id' | 'kind' | 'pos'>, cat: Catalogue): PionDeLaGalerie =>
  ({ id, libelle, apparence: apparenceDuCombattant(ficheDEntite({ id: `galerie-${id}`, kind: 'personnage', pos: { x: 0, y: 0 }, ...ent }, () => undefined, undefined, cat)) });

/** `entrees` groupées par la clé que `cle` leur donne, dans l'ordre de leur première apparition. */
function grouper<T>(entrees: readonly T[], cle: (e: T) => string): [string, T[]][] {
  const groupes = new Map<string, T[]>();
  for (const e of entrees) groupes.set(cle(e), [...groupes.get(cle(e)) ?? [], e]);
  return [...groupes];
}

/** Chaque race de rendu, en homme et en femme : un statbloc nu sous l'espèce de la race. */
function races(cat: Catalogue): SectionDeLaGalerie {
  const pions = collectionDuCatalogue('raceAppearance', cat).flatMap((r) => SEXES.map(([sex, mot]) =>
    pion(`${r.id}-${mot}`, `${r.label} (${mot})`, { statblock: { type: 'statblock', label: r.label, char: {} }, appearance: { species: r.id, sex } }, cat)));
  return { id: 'races', titre: 'Races de rendu', camp: 'heros', groupes: [{ titre: 'Sans carrière', pions }] };
}

/** Chaque carrière, au Niveau 1, sur la créature `humain`, groupée par classe. */
function carrieres(cat: Catalogue): SectionDeLaGalerie {
  const groupes = grouper(collectionDuCatalogue('careers', cat), (c) => c.class.id).map(([classe, liste]) => ({
    titre: entreeDe('classes', classe, cat)?.label ?? classe,
    pions: liste.map((c) => pion(c.id, c.label, { creature: { id: 'humain' }, carrieres: { [c.id]: 1 } }, cat)),
  }));
  return { id: 'carrieres', titre: 'Carrières', camp: 'heros', groupes };
}

/** Le titre du groupe d'une espèce du plan : la base humanoïde, sa famille de corps, ou son omission. */
const familleDeLEspece = (e: EntreeDuDataset<'planDeBestiaire'>): string =>
  e.race ? 'Race de rendu' : e.famille ? `Corps : ${libelleDeValeur(familleDeCorpsSchema, e.famille)}` : 'Omises';

/** Chaque espèce du plan de bestiaire, au moyen de la première créature de cette espèce. */
function especes(cat: Catalogue): SectionDeLaGalerie {
  const creatures = collectionDuCatalogue('creatures', cat);
  const groupes = grouper(collectionDuCatalogue('planDeBestiaire', cat), familleDeLEspece).map(([titre, liste]) => ({
    titre,
    pions: liste.map((e) => {
      const creature = creatures.find((c) => c.appearance?.species === e.id);
      const libelle = `${e.label}${e.race ? ` (${entreeDe('raceAppearance', e.race.id, cat)?.label ?? e.race.id})` : ''}`;
      return creature ? pion(e.id, `${libelle} — ${creature.label}`, { creature: { id: creature.id } }, cat) : { id: e.id, libelle: `${libelle} — aucune créature`, apparence: null };
    }),
  }));
  return { id: 'especes', titre: 'Espèces du plan de bestiaire', camp: 'ennemi', groupes };
}

/** Les sections de la galerie. */
export const sectionsDeLaGalerie = (cat: Catalogue = catalogueDu({})): SectionDeLaGalerie[] => [races(cat), carrieres(cat), especes(cat)];
