/** Les possessions et la bourse du personnage. */
import { ficheDuCombattant, ficheEditee, type SceneEntity, BOURSE_TRAPPING_ID, type Money, type ObjetDAuteur } from '../../src/noyau';
import { aLaGraine, catalogue, ficheDuPersonnage, NARRATIF, parcoursDuPersonnage } from './atelier';

/** L'objet d'auteur `id` de `ent` changé par `changer` (`InventaireDAuteur`), retiré s'il rend `undefined`. */
function aLObjet(ent: SceneEntity, id: string, changer: (v: ObjetDAuteur | undefined) => ObjetDAuteur | undefined): SceneEntity {
  const { [id]: v, ...autres } = ent.inventaire ?? {};
  const neuf = changer(v);
  const inventaire = neuf === undefined ? autres : { ...autres, [id]: neuf };
  const { inventaire: _i, ...reste } = ent;
  return Object.keys(inventaire).length ? { ...reste, inventaire } : reste;
}
/** L'objet d'auteur `v` à `nombre` exemplaires (unités d'une munition), son port et sa somme gardés. */
function auNombre(v: ObjetDAuteur | undefined, nombre: number): ObjetDAuteur {
  const objet = typeof v === 'object' ? v : { ...(v ? { porte: true as const } : {}) };
  return { ...objet, count: nombre };
}

/** Une possession du PNJ telle que sa fiche la compte (`ficheDuCombattant`) : l'objet du catalogue (`id`) ou le texte
 *  hors catalogue (`texte`), son nom, son nombre, si l'auteur l'écrit (`inventaire`, `objetsLibres`). MyEdO/game#5816 */
export interface PossessionDuPersonnage { id?: string; texte?: string; libelle: string; nombre: number; deLAuteur: boolean }

/** Les possessions de la fiche de `ent`, l'objet de la Bourse à part (`bourseDuPersonnage`), chacune une fois avec son
 *  nombre ; `[]` s'il est refusé. MyEdO/game#5816 */
export function possessionsDuPersonnage(ent: SceneEntity): PossessionDuPersonnage[] {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return [];
  const toutes = new Map<string, PossessionDuPersonnage>();
  for (const p of ficheDuCombattant(c, () => undefined, catalogue())!.possessions) {
    if (p.argent) continue;
    const id = p.renvoi?.categorie === 'trappings' ? p.renvoi.id : undefined;
    const cle = id ? `id:${id}` : `texte:${p.libelle}`;
    const deja = toutes.get(cle);
    if (deja) deja.nombre += p.nombre;
    else toutes.set(cle, { ...(id ? { id } : { texte: p.libelle }), libelle: p.libelle, nombre: p.nombre, deLAuteur: id ? id in (ent.inventaire ?? {}) : (ent.objetsLibres ?? []).some((l) => l.texte === p.libelle) });
  }
  return [...toutes.values()];
}

/** `ent` aux objets hors catalogue `libres`, retirés vides. */
function auxObjetsLibres(ent: SceneEntity, libres: NonNullable<SceneEntity['objetsLibres']>): SceneEntity {
  const { objetsLibres: _l, ...reste } = ent;
  return libres.length ? { ...reste, objetsLibres: libres } : reste;
}
/** L'objet hors catalogue `texte` à `n` exemplaires. */
const libre = (texte: string, n: number) => ({ texte, ...(n > 1 ? { count: { fixed: n } } : {}) });

/** `ent` qui tient la possession `p` à `n` exemplaires (unités d'une munition), au moins un : l'objet d'auteur du
 *  catalogue qui redéfinit celui que sa fiche tient, ou l'objet hors catalogue. MyEdO/game#5816 */
export function aLaQuantite(ent: SceneEntity, p: Pick<PossessionDuPersonnage, 'id' | 'texte'>, n: number): SceneEntity {
  const k = Math.max(1, Math.trunc(n) || 1);
  if (p.id) return aLObjet(ent, p.id, (v) => auNombre(v, k));
  return auxObjetsLibres(ent, (ent.objetsLibres ?? []).map((l) => (l.texte === p.texte ? libre(l.texte, k) : l)));
}

/** `ent` qui tient de plus la possession `p` : un exemplaire de plus de celle que sa fiche tient déjà, sinon l'objet
 *  d'auteur du catalogue, porté, ou l'objet hors catalogue. MyEdO/game#5816 */
export function avecLaPossession(ent: SceneEntity, p: Pick<PossessionDuPersonnage, 'id' | 'texte'>): SceneEntity {
  const tenue = possessionsDuPersonnage(ent).find((x) => (p.id ? x.id === p.id : x.texte === p.texte));
  if (tenue) return aLaQuantite(ent, p, tenue.nombre + 1);
  if (p.id) return aLObjet(ent, p.id, () => true);
  return auxObjetsLibres(ent, [...(ent.objetsLibres ?? []), libre(p.texte!, 1)]);
}

/** `ent` sans la possession `p` : ce que son auteur en écrit, et l'objet que sa fiche tient sans lui, à zéro exemplaire.
 *  MyEdO/game#5816, #7800 */
export function sansLaPossession(ent: SceneEntity, { id, texte }: Pick<PossessionDuPersonnage, 'id' | 'texte'>): SceneEntity {
  if (!id) return auxObjetsLibres(ent, (ent.objetsLibres ?? []).filter((l) => l.texte !== texte));
  const sans = aLObjet(ent, id, () => undefined);
  return possessionsDuPersonnage(sans).some((x) => x.id === id) ? aLObjet(sans, id, () => ({ count: 0 })) : sans;
}

/** La bourse de `ent` : la somme que son auteur y écrit (`inventaire`, objet `BOURSE_TRAPPING_ID`), et celle de sa
 *  fiche (`bourseOf`). MyEdO/game#5816 */
export function bourseDuPersonnage(ent: SceneEntity): { ecrite?: Money; fiche: Money } {
  const v = ent.inventaire?.[BOURSE_TRAPPING_ID];
  const r = ficheDuPersonnage(ent);
  return { ...(typeof v === 'object' && v.money ? { ecrite: v.money } : {}), fiche: 'fiche' in r ? r.fiche.bourse : { gold: 0, silver: 0, brass: 0 } };
}

/** `ent` dont la Bourse tient `somme` (`ItemInstance.money`), ou la somme que sa fiche tire si elle est absente.
 *  MyEdO/game#5816 */
export const aLaBourse = (ent: SceneEntity, somme: Money | undefined): SceneEntity => aLObjet(ent, BOURSE_TRAPPING_ID, (v) => {
  const { money: _m, ...objet } = typeof v === 'object' ? v : { ...(v ? { porte: true as const } : {}) };
  const neuf = somme ? { ...objet, money: somme } : objet;
  return Object.keys(neuf).length ? neuf : typeof v === 'object' ? undefined : v;
});

/** Pourquoi la bourse de `ent` ne se tire pas, `undefined` si elle se tire : sans carrière, pas de Statut (EDO 79 l.38).
 *  MyEdO/game#5816 */
export const refusDeTirerLaBourse = (ent: SceneEntity): string | undefined =>
  (Object.keys(parcoursDuPersonnage(ent)).length ? undefined : 'Sans carrière, pas de Statut : saisissez la somme à la main.');

/** La somme que le noyau tire à la bourse de `ent` sur la graine `graine` : celle de la fiche d'un `ent` d'identifiant
 *  marqué de la graine, sans somme d'auteur (`argentDuPnj`, EDO 79 l.38). MyEdO/game#5816 */
export function bourseTiree(ent: SceneEntity, graine: number): Money {
  const r = ficheDuPersonnage(aLaBourse(aLaGraine(ent, graine), undefined));
  return 'fiche' in r ? r.fiche.bourse : { gold: 0, silver: 0, brass: 0 };
}
