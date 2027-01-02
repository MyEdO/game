/**
 * LES FIGURANTS (MyEdO/game#7801) : ceux qu'une page montre debout sans que la partie en tienne la fiche, les hommes d'une troupe, un chef,
 * une voix du conseil, un captif. Chacun a l'id de sa créature ou de sa carrière et son rang parmi les siens : le même id rend toujours
 * la même personne, deux rangs en rendent deux. PUR.
 */
import {
  catalogueDu,
  creatureMontree,
  ficheDEntite,
  metierDeLaRecrue,
  niveauxProlonges,
  premierNiveau,
  sourceDeLaGraine,
  type Catalogue,
  type Combatant,
  type Jeu,
  type SceneEntity,
} from '../noyau';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { carriereSousLEdition } from '../data/schemas/catalogue/carrieresAleatoires';
import { tableTotale } from '../lib/tableTotale';

const FIGURANT = 'figurant';
type Modele = 'creature' | 'carriere';

/** L'id du figurant `rang` de la créature, ou de la carrière, `id`. */
export const figurant = (modele: Modele, id: string, rang: string | number = 0): string => [FIGURANT, modele, id, rang].join('/');

/** Ceux qu'une page montre d'une troupe de `nombre` : tous s'ils sont peu, un de plus par dizaine, `AU_PLUS` au plus. */
const TOUS = 3, AU_PLUS = 6;
export const foule = (id: string, nombre: number): string[] =>
  Array.from({ length: Math.min(nombre, TOUS + Math.floor(nombre / 10), AU_PLUS) }, (_, k) => figurant('creature', id, k));

/** Une carrière, à son premier Niveau, après chacune de celles qu'elle prolonge, sur la créature `humain`. */
export const enCarriere = (id: string, cat: Catalogue): Pick<SceneEntity, 'creature' | 'carrieres'> => ({
  creature: { id: 'humain' }, carrieres: { ...Object.fromEntries(niveauxProlonges({}, id, cat).map((l) => [l.carriere.id, l.niveau])), [id]: premierNiveau(id, cat)?.niveau ?? 1 },
});

/** `c` tête nue. */
const teteNue = (c: Combatant): Combatant => ({ ...c, items: c.items?.map((i) => (i.locs?.includes('tete') && i.locs.length === 1 ? { ...i, equipped: false } : i)) });

/** Le figurant d'id `cle` dans la partie `etat`, un homme de troupe sur deux tête nue ; `undefined` : cet id n'en désigne aucun. */
export function figurantDId(cle: string, etat: Parameters<typeof catalogueDu>[0]): Combatant | undefined {
  const [genre, modele, id, rang] = cle.split('/');
  if (genre !== FIGURANT) return undefined;
  const cat = catalogueDu(etat);
  const fiche = ficheDEntite({ id: cle, kind: 'personnage', pos: { x: 0, y: 0 }, ...(modele === 'carriere' ? enCarriere(id, cat) : { creature: { id } }) }, () => undefined, sourceDeLaGraine, undefined, cat);
  return modele === 'creature' && Number(rang) % 2 === 1 ? teteNue(fiche) : fiche;
}

const RECRUE = 'recrue-montree/';
/** L'id sous lequel un écran montre, aux couleurs de la faction `faction`, la recrue du métier `metier` du profil de compagnie `profil`. */
export const idDeRecrueMontree = (faction: string, profil: string, metier: string): string => `${RECRUE}${faction}/${profil}/${metier}`;

/** La recrue d'id `id` (`idDeRecrueMontree`) que lèverait la partie `etat` : la créature de son métier, sinon sa carrière au premier Niveau, sous sa faction, la tenue et les armes que dit son
 *  profil ; `undefined` : cet id n'en désigne aucune. MyEdO/game#5215 */
export function recrueMontree(id: string, etat: Pick<Jeu, 'profilsDeCompagnie'> & Parameters<typeof catalogueDu>[0]): Combatant | undefined {
  if (!id.startsWith(RECRUE)) return undefined;
  const [faction, profil, metier] = id.slice(RECRUE.length).split('/'), cat = catalogueDu(etat);
  const r = etat.profilsDeCompagnie[profil]?.recrues.find((x) => metierDeLaRecrue(x, cat) === metier);
  if (!r) return undefined;
  if (entreeDe('creatures', metier, cat)) return creatureMontree(metier, id, cat);
  if ('fiche' in r) return undefined;
  const couleurs = entreeDe('factions', faction, cat), { sex, tenue, apparencesObjets } = r.apparence ?? {};
  return ficheDEntite({
    id, kind: 'personnage', pos: { x: 0, y: 0 }, ...enCarriere(carriereSousLEdition(r.carriere, cat) ?? r.carriere, cat), ...(couleurs ? { faction: { id: couleurs.id } } : {}),
    appearance: { ...(sex ? { sex } : {}), ...(tenue ? { habit: { id: tenue } } : {}), ...(apparencesObjets ? { apparencesObjets } : {}) },
    inventaire: tableTotale(Object.keys(apparencesObjets ?? {}), () => true),
  }, () => undefined, sourceDeLaGraine, undefined, cat);
}
