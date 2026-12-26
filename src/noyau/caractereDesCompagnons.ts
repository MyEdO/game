/**
 * LE CARACTÈRE DES COMPAGNONS (MyEdO/game#7915) : sous leur règle optionnelle, le trait et la manie que porte qui s'engage à
 * gages, et le lien qui le noue à un autre engagé de la compagnie d'un siège. Tirés à la graine de la partie, comme le
 * candidat lui-même, et gardés sur sa fiche (`Combatant.tirages`). GMB 36 l.154-209 ; GMI 01 l.38-64
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { TirageDuGenerateur } from '../data/schemas/grammaire/generateur';
import { catalogueDu } from '../engine/catalogueDu';
import { makeRNG } from '../engine/dice';
import { entreeDeNarration } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { maxBy } from '../engine/pick';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { tableSpec } from './cascade';
import { vivantsDe } from './besoinsDeCompagnie';
import type { IdDeCompagnie } from './designations';
import { rangeesDuTirage, type RangeeDuTirage } from './engendrer';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { etapesSansDe, tirageDeLEtape, tirer } from './generateur';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { ecrireActeur } from './monde/combatants';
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
    return etape ? suite({ ...des, [etape.id]: de(tableSpec(tirageDeLEtape(etape, tirer(gen, makeRNG(0), cat, des).rangees, cat), cat), dataLabel(etape.label)) }) : des;
  };
  return { generateur: { id: gen.id }, des: suite({}) };
}

/** Le caractère de la personne de clé `cle` ; rien, règle éteinte. */
export const caractereTire = (s: Partie, cle: string): { tirages?: TirageDuGenerateur[] } =>
  (regle(REGLE, catalogueDu(s)) ? { tirages: generateursDuHeros(catalogueDu(s), false).map((gen) => tirageALaGraine(s, gen, cle)) } : {});

/** Les rangées du caractère que porte `c`, dans l'ordre de ses étapes ; aucune de ses liens. PUR. */
export const caractereDe = (c: Pick<Combatant, 'tirages'>, cat: Catalogue): RangeeDuTirage[] =>
  (c.tirages ?? []).filter(({ avec }) => avec === undefined).flatMap((tirage) => {
    const gen = entreeDe('generateurs', tirage.generateur.id, cat);
    return gen?.sortie.genre === 'heros' ? rangeesDuTirage(gen, tirage, () => true, cat) : [];
  });

/** Donne à l'engagé `id` de la compagnie `compagnie` le caractère qu'il n'a pas, et le lie à l'engagé vivant de cette
 *  compagnie qui a le moins de liens, si un siège la tient et qu'il n'en a aucun ; dit le lien au journal. */
export function nouerLeCompagnon(get: Get, set: Set, id: string, compagnie: IdDeCompagnie): void {
  const s = get();
  const { catalogue: cat } = s;
  const engages = vivantsDe(s, compagnie).filter((h) => h.gages);
  const heros = engages.find((h) => h.id === id);
  if (!heros || !regle(REGLE, cat)) return;
  const portes = heros.tirages ?? [];
  const siens = [...portes, ...(caractereTire(s, id).tirages ?? []).filter((x) => !portes.some((y) => y.generateur.id === x.generateur.id))];
  const liens = (h: Combatant): number => engages.flatMap((x) => (x.tirages ?? []).filter(({ avec }) => avec !== undefined && (x === h || avec === h.id))).length;
  const autre = estTenueParUnSiege(s, compagnie) && !liens(heros) ? maxBy(engages.filter((h) => h !== heros), (h) => -liens(h))?.item : undefined;
  const noues = autre ? generateursDuHeros(cat, true).map((gen) => ({ gen, tirage: { ...tirageALaGraine(s, gen, `${id}/${autre.id}`), avec: autre.id } })) : [];
  set((etat) => ecrireActeur(etat, id, (h) => ({ ...h, tirages: [...siens, ...noues.map(({ tirage }) => tirage)] })));
  if (autre) get().ecrireAuJournal(noues.flatMap(({ gen, tirage }) => rangeesDuTirage(gen, tirage, () => true, cat)).map(({ libelle }) => entreeDeNarration(t('recrutement.lien', { un: nomDe(heros), autre: nomDe(autre), lien: libelle }))));
}
