/**
 * LE TIRAGE D'UN GÉNÉRATEUR COMPOSÉ (`generateurs.json`) : ses étapes dans l'ordre, chacune lue sur sa table du catalogue
 * passé, et le PNJ de scène ou l'établissement de la carte qu'elles composent. PUR, à RNG injecté, comme
 * `rollTableStep`. MyEdO/game#7489
 */
import { lireLaTable, plageNaturelle, roulerDe, type TableStepDef } from './cascade';
import type { CascadeTableDecl } from './pendings';
import type { SceneEntity } from './monde/scene';
import type { PlaceService, ReposDAuberge } from './worldMap';
import { makeRNG, type RNG } from '../engine/dice';
import { montantAuPct } from '../engine/money';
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
type GenerateurDEtablissement = Generateur & { sortie: Extract<Generateur['sortie'], { genre: 'etablissement' }> };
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

/** Le tirage de `gen` : chaque étape à son dé de `des`, sinon jeté sur `rng` ; ses rangées, lues au catalogue `cat`.
 *  Une étape facultative que sa condition (`si`) écarte n'a ni dé ni rangée. */
export function tirer(gen: Generateur, rng: RNG, cat: Catalogue, des: Des = {}): { des: Des; rangees: Rangees } {
  const tires: Des = {};
  const rangees: Record<string, string> = {};
  for (const etape of gen.etapes) {
    if (etape.si && !etape.si.rangees.includes(rangees[etape.si.etape.id])) continue;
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

/** Les fautes des dés `des` qu'un auteur impose à `gen` : une étape que `gen` n'a pas, un dé que la table de son étape ne
 *  jette pas ; les tables d'une étape ont le même dé (`generateurs.ts`, `src/data/schemas/defs`). */
export function fautesDesDesImposes(gen: Generateur, des: Des, cat: Catalogue): FauteDEntite[] {
  const { rangees } = tirer(gen, makeRNG(0), cat);
  return Object.entries(des).flatMap(([id, de]) => {
    const chemin = ['tirage', 'des', id];
    const etape = gen.etapes.find((e) => e.id === id);
    if (!etape) return [{ chemin, message: `« ${gen.label} » n’a pas d’étape « ${id} »` }];
    const { min, max } = plageNaturelle(tableDuCatalogue(tirageDeLEtape(etape, rangees, cat).tableId, cat).die);
    return de < min || de > max ? [{ chemin, message: `étape « ${etape.label} » : dé ${de} hors de sa table (${min} à ${max})` }] : [];
  });
}

/** Les rangées qu'un auteur peut imposer à l'étape `etape`, chacune sous le plus petit dé naturel qui la tire : aucune
 *  quand une étape antérieure en choisit la table ou en modifie le dé. */
export function rangeesImposables(etape: Etape, cat: Catalogue): { id: string; de: number }[] {
  if (etape.tirage.sur !== 'table' || etape.mod) return [];
  const { die, rows } = tableDuCatalogue(etape.tirage.table.id, cat);
  const { min, max } = plageNaturelle(die);
  return rows.map((r) => ({ id: r.id, de: Math.max(r.min, min) })).filter(({ de }, i) => de <= Math.min(rows[i].max, max));
}

/** Le tirage durable `tirage` de `gen` relu à ses dés seuls, ou ses fautes : chaque étape tirée qui n'y a pas son dé. */
export function relire(gen: Generateur, tirage: TirageDuGenerateur, cat: Catalogue): ReturnType<typeof tirer> | { fautes: FauteDEntite[] } {
  const lu = tirer(gen, makeRNG(0), cat, tirage.des);
  const sansDe = gen.etapes.filter((e) => lu.des[e.id] !== undefined && tirage.des[e.id] === undefined);
  return sansDe.length ? { fautes: sansDe.map((e) => ({ chemin: ['tirage', 'des', e.id], message: `étape « ${e.label} » sans dé` })) } : lu;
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
  const lu = relire(gen, tirage, cat);
  if ('fautes' in lu) return lu;
  const { des, rangees } = lu;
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

/** L'établissement `service` devenu celui que `tirage` tire de `gen` sous `cat`, ou ses fautes : son nom, son repos et ses
 *  offres, composés dans l'ordre des apports de la sortie. Ce que l'auteur a écrit d'autre reste. MyEdO/game#7489 */
export function etablissementTire(service: PlaceService, gen: GenerateurDEtablissement, tirage: TirageDuGenerateur, cat: Catalogue): { service: PlaceService } | { fautes: FauteDEntite[] } {
  const { sorte, nom, offres: repertoire, apports } = gen.sortie;
  if (service.kind.id !== sorte.id) return { fautes: [{ chemin: ['kind'], message: `« ${gen.label} » tire un établissement de la sorte « ${sorte.id} », pas « ${service.kind.id} »` }] };
  const lu = relire(gen, tirage, cat);
  if ('fautes' in lu) return lu;
  const { des, rangees } = lu;
  let posees: string[] = [];
  let prixPct = 0;
  let rest: ReposDAuberge | undefined;
  for (const { etape, parRangee } of apports) {
    const apport = parRangee[rangees[etape.id]];
    if (!apport) continue;
    const echangees = posees.flatMap((id) => {
      const vers = apport.remplace?.[id];
      return vers === undefined ? [id] : vers === null ? [] : [vers];
    });
    posees = [...new Set([...echangees, ...(apport.offres ?? [])])];
    prixPct += apport.prixPct ?? 0;
    const couchages = [rest, apport.rest].flatMap((r) => (r?.couchages ? [r.couchages] : []));
    if (apport.rest) rest = { ...rest, ...apport.rest, ...(couchages.length ? { couchages: couchages.flat() } : {}) };
  }
  const offres = posees.map((id) => {
    const offre = garanti(repertoire.find((o) => o.id === id), id, 'offre du répertoire');
    const brass = offre.prix?.montant.brass;
    return offre.prix && typeof brass === 'number' ? { ...offre, prix: { ...offre.prix, montant: { brass: montantAuPct(brass, prixPct) } } } : offre;
  });
  const { tableId } = tirageDeLEtape(garanti(gen.etapes.find((e) => e.id === nom.id), nom.id, 'étape du nom'), rangees, cat);
  const enseigne = findEffectTableById(tableId, cat).entries.find((r) => r.id === rangees[nom.id]);
  return {
    service: {
      ...sansLesCles(service, (cle) => cle === 'rest' || cle === 'offres')!,
      label: garanti(enseigne, rangees[nom.id], 'rangée du nom').label,
      ...(rest ? { rest } : {}),
      ...(offres.length ? { offres } : {}),
      tirage: { generateur: tirage.generateur, des },
    },
  };
}
