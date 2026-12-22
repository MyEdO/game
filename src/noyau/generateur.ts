/**
 * LE TIRAGE D'UN GÉNÉRATEUR COMPOSÉ (`generateurs.json`) : ses étapes dans l'ordre, chacune lue sur sa table du catalogue
 * passé, et le PNJ de scène qu'elles composent. PUR, à RNG injecté, comme `rollTableStep`. MyEdO/game#7489
 */
import { lireLaTable, roulerDe, type TableStepDef } from './cascade';
import type { CascadeTableDecl } from './pendings';
import type { SceneEntity } from './monde/scene';
import { makeRNG, type RNG } from '../engine/dice';
import { garanti } from '../lib/garanti';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById, issueDeTable } from '../data/schemas/catalogue/effectTables';
import { deDeLaTableTiree } from '../engine/tables';
import { carriereSousLEdition, tableDeCarrieres } from '../data/schemas/catalogue/carrieresAleatoires';
import { CLES_DU_CORPS, PROFILS_D_AUTEUR, refusDeLEntite, type FauteDEntite } from '../data/schemas/defs-scenes/scene';
import type { TirageDuGenerateur } from '../data/schemas/grammaire/generateur';

type Generateur = EntreeDuDataset<'generateurs'>;
type Etape = Generateur['etapes'][number];
type GenerateurDePnj = Generateur & { sortie: Extract<Generateur['sortie'], { genre: 'pnj' }> };
/** Le dé NATUREL de chaque étape tirée. */
type Des = TirageDuGenerateur['des'];
/** L'id de la rangée tirée par chaque étape. */
type Rangees = Readonly<Record<string, string>>;

/** La valeur que donne à `rangees` la lecture d'une étape. */
const valeurLue = <V>(etape: string, parRangee: Readonly<Record<string, V>>, rangees: Rangees): V =>
  garanti(parRangee[rangees[etape]], `${etape} › ${rangees[etape]}`, 'valeur de la rangée lue');

/** La table que tire l'étape `etape` après les rangées `rangees`, et son modificateur, ramené aux bornes de la table.
 *  LDB 05 l.214 */
export function tirageDeLEtape({ tirage, mod }: Etape, rangees: Rangees, cat: Catalogue): CascadeTableDecl {
  const table = (): string => {
    switch (tirage.sur) {
      case 'table': return tirage.table.id;
      case 'selon': return valeurLue(tirage.etape.id, tirage.tables, rangees).id;
      case 'carrieres': return garanti(entreeDe('species', rangees[tirage.etape.id], cat), rangees[tirage.etape.id], 'espèce tirée').refCareer;
    }
  };
  return { tableId: table(), clamp: 'plage', ...(mod ? { mod: valeurLue(mod.etape.id, mod.parRangee, rangees) } : {}) };
}

/** La table tirable `id` d'une étape, son dé et ses rangées lus à sa collection de `cat`, sans jeu branché.
 *  LDB 04 l.93-101 ; LDB 05 l.214-299 */
function tableDuCatalogue(id: string, cat: Catalogue): TableStepDef {
  const lue = ({ die, entries }: { die: TableStepDef['die']; entries: TableStepDef['rows'] }): TableStepDef => ({ label: id, die, rows: entries, lines: () => [] });
  const races = entreeDe('especesAleatoires', id, cat);
  if (races) return lue({ die: deDeLaTableTiree(races), entries: races.entries });
  if (entreeDe('carrieresAleatoires', id, cat)) return lue(tableDeCarrieres(id, false, cat));
  return lue({ die: effectTableDie(id, cat), entries: garanti(issueDeTable(findEffectTableById(id, cat)), id, 'table tirable').entries });
}

/** Le tirage de `gen` : chaque étape à son dé de `des`, sinon jeté sur `rng` ; ses rangées, lues au catalogue `cat`. */
export function tirer(gen: Generateur, rng: RNG, cat: Catalogue, des: Des = {}): { des: Des; rangees: Rangees } {
  const tires: Des = {};
  const rangees: Record<string, string> = {};
  for (const etape of gen.etapes) {
    const decl = { ...tirageDeLEtape(etape, rangees, cat), forcedRoll: des[etape.id] };
    const def = tableDuCatalogue(decl.tableId, cat);
    const { roll, id } = lireLaTable(def, decl, roulerDe(decl, def.die, rng), undefined);
    tires[etape.id] = roll;
    rangees[etape.id] = id;
  }
  return { des: tires, rangees };
}

/** Le tirage `des` de `gen` où la seule étape `etape` rejette son dé ; les autres gardent le leur, relu. */
export function relancer(gen: Generateur, des: Des, etape: string, rng: RNG, cat: Catalogue): ReturnType<typeof tirer> {
  const { [etape]: _, ...gardes } = des;
  return tirer(gen, rng, cat, gardes);
}

/** Ce qu'un PNJ tiré ne garde pas de l'entité : ses profils d'auteur et ses corps, et les choix de son ancien parcours. */
const neRestePas = (cle: string): boolean =>
  [...PROFILS_D_AUTEUR, ...CLES_DU_CORPS, 'talentsDeCarriere', 'competencesDeCarriere', 'dotationsDeCarriere'].includes(cle);

/** `objet` sans les clés que retient `part`, `undefined` s'il n'en reste aucune. */
function sansLesCles<T extends object>(objet: T | undefined, part: (cle: string) => boolean): T | undefined {
  const reste = Object.entries(objet ?? {}).filter(([cle]) => !part(cle));
  return reste.length ? Object.fromEntries(reste) as T : undefined;
}

/** L'entité `ent` devenue le PNJ que `tirage` tire de `gen` sous `cat`, ou ses fautes (`refusDeLEntite`) : le profil
 *  standard de son espèce, porté au Niveau tiré de sa carrière, celle de l'édition (`carriereSousLEdition`). Ce que
 *  l'auteur a écrit d'autre reste. EDO 11 l.17-21 ; CRB 013 l.9-13 */
export function avecLePnj(ent: SceneEntity, gen: GenerateurDePnj, tirage: TirageDuGenerateur, cat: Catalogue): { ent: SceneEntity } | { fautes: FauteDEntite[] } {
  const sansDe = gen.etapes.filter((e) => tirage.des[e.id] === undefined);
  if (sansDe.length) return { fautes: sansDe.map((e) => ({ chemin: ['tirage', 'des', e.id], message: `étape « ${e.label} » sans dé` })) };
  const { des, rangees } = tirer(gen, makeRNG(0), cat, tirage.des);
  const { espece, carriere, niveau, sexe } = gen.sortie;
  const tiree = rangees[carriere.id];
  const jouee = carriereSousLEdition(tiree, cat);
  if (!jouee) return { fautes: [{ chemin: ['carrieres'], message: `carrière « ${tiree} » hors de l’édition de la partie` }] };
  const sp = garanti(entreeDe('species', rangees[espece.id], cat), rangees[espece.id], 'espèce tirée');
  const { combat, appearance, ...reste } = sansLesCles(ent, neRestePas)!;
  const auCombat = sansLesCles(combat, (cle) => cle === 'gabarits');
  const pnj: SceneEntity = {
    ...reste,
    ...(auCombat ? { combat: auCombat } : {}),
    creature: { id: garanti(sp.profilStandard, sp.id, 'profil standard').id },
    appearance: { ...sansLesCles(appearance, (cle) => cle === 'tenue'), species: sp.id, sex: valeurLue(sexe.etape.id, sexe.parRangee, rangees) },
    carrieres: { [jouee]: valeurLue(niveau.etape.id, niveau.parRangee, rangees) },
    tirage: { generateur: tirage.generateur, des },
  };
  const fautes = refusDeLEntite(pnj, cat);
  return fautes.length ? { fautes } : { ent: pnj };
}
