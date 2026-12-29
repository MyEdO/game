/**
 * La galerie des pions (#6435) : chaque race de rendu en homme et en femme sans carrière, puis en soldat (#6485), chaque
 * carrière sur un humain, ou sur le peuple qui seul la prend, groupée par classe, et chaque espèce du plan de bestiaire groupée en races de rendu, corps
 * dessinés et omissions, au moyen d'une créature de l'espèce. Chaque pion naît d'une entité de scène (`ficheDEntite`) et se lit par l'apparence
 * que l'hôte projette (`apparenceDuCombattant`). Montée par `hotes/pions/galerie.ts`, et avec chaque décor du catalogue
 * sur sa case par la planche avant/après (`hotes/pions/avantApres.ts`, #6428).
 */
import { arena, catalogueDu, ficheDEntite, niveauxProlonges, premierNiveau, sourceDeLaGraine, type Catalogue, type SceneEntity } from '../noyau';
import { tenueDeLaCarriere } from '../data/schemas/catalogue/garde-robe';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { carriereOuverteA } from '../data/schemas/catalogue/carrieresAleatoires';
import { apparenceDuCombattant, terrainDeLaScene, type TerrainEnVue } from './projection';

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
const pion = (id: string, libelle: string, ent: Omit<SceneEntity, 'id' | 'kind' | 'pos'>, cat: Catalogue, auPoing = true): PionDeLaGalerie =>
  ({ id, libelle, apparence: apparenceDuCombattant(ficheDEntite({ id: `galerie-${id}`, kind: 'personnage', pos: { x: 0, y: 0 }, ...ent }, () => undefined, sourceDeLaGraine, undefined, cat), cat, auPoing) });

/** L'apparence d'un personnage que rien ne pose en jeu, tel que le décrit `ent` : la troupe d'une scène animée. */
export const figurineDe = (id: string, ent: Pick<Parameters<typeof pion>[2], 'creature' | 'appearance' | 'carrieres' | 'inventaire'>) => pion(id, id, ent, catalogueDu({})).apparence!;

/** `entrees` groupées par la clé que `cle` leur donne, dans l'ordre de leur première apparition. */
function grouper<T>(entrees: readonly T[], cle: (e: T) => string): [string, T[]][] {
  const groupes = new Map<string, T[]>();
  for (const e of entrees) groupes.set(cle(e), [...groupes.get(cle(e)) ?? [], e]);
  return [...groupes];
}

/** L'inventaire d'auteur du soldat de la galerie (#6485) : une `arme-simple`, que son set d'armes tient avec la `dague` de
 *  sa dotation, puis le second set (`ensureDefaultLoadout`), rangé : le `pistolet-ogre` à son rangement `dos` et le
 *  `pistolet` à son rangement `ceinture_d`. */
const ARMES_DU_SOLDAT = { 'arme-simple': true, 'pistolet-ogre': true, pistolet: true } as const;

/** L'arme simple que l'arme du métier d'une tenue (`arme`) habille. */
const ARME_DU_METIER = { 'arme-simple': true } as const;

/** Chaque race de rendu, en homme et en femme : un statbloc nu sous l'espèce de la race ; puis en homme, en `soldat` au
 *  Niveau 1 sur la créature `humain`, sa dotation comprise, avec les armes de `ARMES_DU_SOLDAT` et le Talent qui les
 *  manie par paires. */
function races(cat: Catalogue): SectionDeLaGalerie {
  const liste = collectionDuCatalogue('raceAppearance', cat);
  /** L'espèce de même id que la race, sinon un humain dessiné sous elle. */
  const apparence = (id: string) => (entreeDe('planDeBestiaire', id, cat) ? { species: id } : { species: 'humain', rendu: { id } });
  const sansCarriere = liste.flatMap((r) => SEXES.map(([sex, mot]) =>
    pion(`${r.id}-${mot}`, `${r.label} (${mot})`, { statblock: { type: 'statblock', label: r.label, char: {} }, appearance: { ...apparence(r.id), sex } }, cat)));
  const enSoldat = liste.map((r) =>
    pion(`${r.id}-soldat`, `${r.label} (soldat)`, { creature: { id: 'humain' }, appearance: { ...apparence(r.id), sex: 'M' }, carrieres: { soldat: 1 }, inventaire: ARMES_DU_SOLDAT, combat: { talents: [{ id: 'maniement-de-deux-armes' }] } }, cat));
  return { id: 'races', titre: 'Races de rendu', camp: 'heros', groupes: [{ titre: 'Sans carrière', pions: sansCarriere }, { titre: 'En soldat', pions: enSoldat }] };
}

/** Le peuple qui seul prend la carrière `id` : une de ses `races` ou l'espèce à qui elle est ouverte (`carriereOuverteA`), l'humain
 *  avant toutes, et l'humain sans aucune. */
function peupleDe(id: string, cat: Catalogue): string {
  const carriere = entreeDe('careers', id, cat);
  if (!carriere) return 'humain';
  const ouvertes = collectionDuCatalogue('species', cat).filter((sp) => carriereOuverteA(carriere, sp, cat)).map((sp) => sp.refChar.id);
  const races: readonly string[] = ouvertes.length ? ouvertes : carriere.races ?? [];
  return races.includes('humain') ? 'humain' : races.find((race) => entreeDe('planDeBestiaire', race, cat)) ?? 'humain';
}

/** Même modèle de carrière pour la galerie et les figurants anonymes des décors : son premier Niveau, après chaque carrière
 *  qu'elle prolonge (`niveauxProlonges`), sous le peuple, le sexe et les couleurs du `porteur` de sa tenue, sinon sous son peuple
 *  (`peupleDe`) ; l'arme de son métier au poing, ou ses armes rangées sans elle. */
export function pionDeCarriere(id: string, cat: Catalogue = catalogueDu({})) {
  const carrieres = { ...Object.fromEntries(niveauxProlonges({}, id, cat).map((l) => [l.carriere.id, l.niveau])), [id]: premierNiveau(id, cat)?.niveau ?? 1 };
  const tenue = tenueDeLaCarriere(id, undefined, cat);
  return pion(id, entreeDe('careers', id, cat)?.label ?? id, {
    creature: { id: 'humain' }, appearance: { species: peupleDe(id, cat), ...tenue?.porteur }, carrieres,
    ...(tenue?.arme ? { inventaire: ARME_DU_METIER } : {}),
  }, cat, tenue?.arme !== undefined);
}

/** Chaque carrière, à son premier Niveau, groupée par classe. */
function carrieres(cat: Catalogue): SectionDeLaGalerie {
  const groupes = grouper(collectionDuCatalogue('careers', cat), (c) => c.class.id).map(([classe, liste]) => ({
    titre: entreeDe('classes', classe, cat)?.label ?? classe,
    pions: liste.map((c) => pionDeCarriere(c.id, cat)),
  }));
  return { id: 'carrieres', titre: 'Carrières', camp: 'heros', groupes };
}

/** Le titre du groupe d'une espèce du plan : la base humanoïde, un corps dessiné de la garde-robe, ou son omission. */
const groupeDeLEspece = (e: EntreeDuDataset<'planDeBestiaire'>): string => (e.race ? 'Race de rendu' : e.corps ? 'Corps dessinés' : 'Omises');

/** Chaque espèce du plan de bestiaire, au moyen de la première créature de cette espèce. */
function especes(cat: Catalogue): SectionDeLaGalerie {
  const creatures = collectionDuCatalogue('creatures', cat);
  const groupes = grouper(collectionDuCatalogue('planDeBestiaire', cat), groupeDeLEspece).map(([titre, liste]) => ({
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

/** Un décor de la galerie : l'id de son entrée de `props.json`, son libellé, et la case où il se pose seul. */
export interface DecorDeLaGalerie {
  readonly id: string;
  readonly libelle: string;
  readonly terrain: TerrainEnVue;
}

/** Chaque décor du catalogue, seul sur une arène d'une case (`terrainDeLaScene`). */
export const decorsDeLaGalerie = (cat: Catalogue = catalogueDu({})): DecorDeLaGalerie[] => collectionDuCatalogue('props', cat).map((p) => {
  const base = arena({ id: `galerie-${p.id}`, label: p.label, w: 1, h: 1 }, cat);
  return { id: p.id, libelle: p.label, terrain: terrainDeLaScene({ ...base, entities: [...base.entities, { id: 'decor', kind: 'prop', decor: { id: p.id }, pos: { x: 0, y: 0 } }] }, cat) };
});
