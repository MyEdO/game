/**
 * LE CARACTÈRE DES COMPAGNONS (MyEdO/game#7915) : sous leur règle optionnelle, le trait et la manie que porte qui s'engage à
 * gages, et le lien qui le noue à un autre engagé de la compagnie d'un siège ; et ce qui distingue un mercenaire d'un autre
 * (AA 74 l.95-234), que son engagement lui fait vivre. Tirés à la graine de la partie, comme le
 * candidat lui-même, et gardés sur sa fiche (`Combatant.tirages`). GMB 36 l.154-209 ; GMI 01 l.38-64
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { TirageDuGenerateur } from '../data/schemas/grammaire/generateur';
import { rangeeNommee } from '../data/schemas/catalogue/effectTables';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeNarration } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { maxBy } from '../engine/pick';
import type { Combatant } from '../engine/types';
import { prendreLaVariante } from '../engine/varianteDeProfil';
import { t } from '../i18n';
import { tableSpec } from './tableDEtape';
import { garanti } from '../lib/garanti';
import { vivantsDe } from './besoinsDeCompagnie';
import { placeDuHeros } from './compagnies';
import type { IdDeCompagnie } from './designations';
import { applyEffects } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { etapeTue, rangeesDuTirage, type RangeeDuTirage } from './engendrer';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { etapesSansDe, tirageDeLEtape, auxDes } from './generateur';
import { sansCommandement } from './lieutenants';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { ecrireActeur } from './monde/combatants';
import { recevoirLesObjetsDuCatalogue, seServirDe } from './remiseDObjets';
import { sourceDeLaGraine } from './rollSeam';
import { estTenueParUnSiege } from './sieges';

type Partie = Pick<Jeu, 'suiteDesBrouillons'> & Partial<CatalogueDeLaPartie>;
type Generateur = EntreeDuDataset<'generateurs'>;

const REGLE = 'caractere-des-compagnons';

/** Les générateurs tirés sur un héros : ceux qui le lient à un autre (`lie`), ou ceux de sa seule personne. */
const generateursDuHeros = (cat: Catalogue, lie: boolean): Generateur[] =>
  collectionDuCatalogue('generateurs', cat).filter(({ sortie }) => sortie.genre === 'heros' && (sortie.avec === true) === lie);

/** Le tirage de `gen` à la graine de la partie, sous la clé `cle`. */
function tirageALaGraine(s: Partie, gen: Generateur, cle: string): TirageDuGenerateur {
  const cat = catalogueDu(s);
  const de = sourceDeLaGraine(`${gen.id}/${s.suiteDesBrouillons.graine}/${cle}`);
  const suite = (des: TirageDuGenerateur['des']): TirageDuGenerateur['des'] => {
    const [etape] = etapesSansDe(gen, des, cat);
    return etape ? suite({ ...des, [etape.id]: de(tableSpec(tirageDeLEtape(etape, auxDes(gen, des, cat).rangees, cat), cat), dataLabel(etape.label)) }) : des;
  };
  return { generateur: { id: gen.id }, des: suite({}) };
}

/** Les générateurs d'un engagé : ceux de la personne d'un héros sous la règle des compagnons, et ceux des seuls engagés
 *  (`aGages`) sous la leur. AA 74 l.95-234 */
const generateursDeLEngage = (cat: Catalogue): Generateur[] =>
  generateursDuHeros(cat, false).filter(({ sortie }) => sortie.genre === 'heros' && regle(sortie.aGages ? sortie.rule.id : REGLE, cat));

/** Le caractère de la personne de clé `cle` ; rien, règles éteintes. */
export function caractereTire(s: Partie, cle: string): { tirages?: TirageDuGenerateur[] } {
  const tirages = generateursDeLEngage(catalogueDu(s)).map((gen) => tirageALaGraine(s, gen, cle));
  return tirages.length ? { tirages } : {};
}

/** Les rangées du caractère que porte `c`, dans l'ordre de ses étapes, celles que leur générateur tait exceptées
 *  (`etapeTue`) ; aucune de ses liens. PUR. */
export const caractereDe = (c: Pick<Combatant, 'tirages'>, cat: Catalogue): RangeeDuTirage[] =>
  (c.tirages ?? []).filter(({ avec }) => avec === undefined).flatMap((tirage) => {
    const gen = entreeDe('generateurs', tirage.generateur.id, cat);
    return gen?.sortie.genre === 'heros' ? rangeesDuTirage(gen, tirage, (etape) => !etapeTue(gen.sortie, etape), cat) : [];
  });

/** Joue sur l'engagé `id` ce que font les rangées de ses tirages des seuls engagés (`aGages`), une fois (`vecu`) : sa
 *  variante (`prendreLaVariante`) et ses possessions, puis leurs opérations ; rien à qui ne commande personne
 *  (`sansCommandement`). AA 74 l.95-234 */
function vivreSonPasse(get: Get, set: Set, id: string): void {
  const { catalogue: cat, forgerUnId, suiteDesBrouillons } = get();
  const heros = garanti(placeDuHeros(get(), id), id, 'engagé').heros;
  const aVivre = (heros.tirages ?? []).flatMap((tirage) => {
    const gen = entreeDe('generateurs', tirage.generateur.id, cat);
    return !tirage.vecu && gen?.sortie.genre === 'heros' && gen.sortie.aGages ? [{ gen, tirage }] : [];
  });
  if (!aVivre.length || sansCommandement(heros, cat)) return;
  const rangees = aVivre.flatMap(({ gen, tirage }) => {
    const tirees = auxDes(gen, tirage.des, cat).rangees;
    return gen.etapes.flatMap((etape) => (tirees[etape.id] === undefined ? [] : rangeeNommee(tirageDeLEtape(etape, tirees, cat).tableId, tirees[etape.id], cat) ?? []));
  });
  const de = sourceDeLaGraine(`variante/${suiteDesBrouillons.graine}/${id}`);
  let change = heros;
  for (const { variante } of rangees) {
    if (!variante) continue;
    change = prendreLaVariante(change, variante, de, t('ref.talentAleatoire'), cat);
    const { heros: dote, objets } = recevoirLesObjetsDuCatalogue(change, (variante.trappings ?? []).map((objet) => ({ ref: { id: objet } })), forgerUnId, cat);
    change = objets.length ? seServirDe(dote, objets, cat) : dote;
  }
  const vecus = new Set(aVivre.map(({ tirage }) => tirage.generateur.id));
  set((s) => ecrireActeur(s, id, () => ({ ...change, tirages: heros.tirages?.map((x) => (vecus.has(x.generateur.id) ? { ...x, vecu: true as const } : x)) })));
  for (const { variante, label } of rangees) if (variante?.ops) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: id, ops: variante.ops, ...(label && { label }) }], undefined, undefined, { heroId: id }));
}

/** Donne à l'engagé `id` de la compagnie `compagnie` le caractère qu'il n'a pas, lui fait vivre son passé (`vivreSonPasse`), et le lie à l'engagé vivant de cette
 *  compagnie qui a le moins de liens, si un siège la tient et qu'il n'en a aucun ; dit le lien au journal. */
export function nouerLeCompagnon(get: Get, set: Set, id: string, compagnie: IdDeCompagnie): void {
  const s = get();
  const { catalogue: cat } = s;
  const engages = vivantsDe(s, compagnie).filter((h) => h.gages);
  const heros = engages.find((h) => h.id === id);
  if (!heros || (!regle(REGLE, cat) && !generateursDeLEngage(cat).length)) return;
  const portes = heros.tirages ?? [];
  const siens = [...portes, ...(caractereTire(s, id).tirages ?? []).filter((x) => !portes.some((y) => y.generateur.id === x.generateur.id))];
  const liens = (h: Combatant): number => engages.flatMap((x) => (x.tirages ?? []).filter(({ avec }) => avec !== undefined && (x === h || avec === h.id))).length;
  const autre = regle(REGLE, cat) && estTenueParUnSiege(s, compagnie) && !liens(heros) ? maxBy(engages.filter((h) => h !== heros), (h) => -liens(h))?.item : undefined;
  const noues = autre ? generateursDuHeros(cat, true).map((gen) => ({ gen, tirage: { ...tirageALaGraine(s, gen, `${id}/${autre.id}`), avec: autre.id } })) : [];
  set((etat) => ecrireActeur(etat, id, (h) => ({ ...h, tirages: [...siens, ...noues.map(({ tirage }) => tirage)] })));
  if (autre) get().ecrireAuJournal(noues.flatMap(({ gen, tirage }) => rangeesDuTirage(gen, tirage, () => true, cat)).map(({ libelle }) => entreeDeNarration(t('recrutement.lien', { un: nomDe(heros), autre: nomDe(autre), lien: libelle }))));
  vivreSonPasse(get, set, id);
}
