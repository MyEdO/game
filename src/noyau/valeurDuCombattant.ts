/**
 * La VALEUR d'un combattant, son danger chiffré en PX, lue sur le combattant stocké, au-dessus du profil standard de
 * l'espèce de référence ; de ses Caractéristiques et Compétences, celles que leur entrée compte (`compteALaValeur`).
 * LDB 05 l.355, l.369 ; LDB 07 l.105, l.107 ; LDB 10 l.382 ; LDB 85 l.342 ; LDB 77 l.9 ; MyEdO/game#5201 ;
 * MyEdO/game#6552 ; MyEdO/game#6609
 */
import type { Combatant } from '../engine/types';
import { CHAR_KEYS } from '../engine/types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer, ligneDuHeros, premierNiveau } from '../data/schemas/catalogue/porteurs';
import { garanti } from '../lib/garanti';
import { estUnHeros } from '../engine/relations';
import { indiceDuTrait, traitsDevantLEquipement } from '../engine/creatureEquip';
import { carrieresAtteintes, coutDuChangement, prixDeLAugmentation, prixDuTalent, type CibleDAugmentation } from '../engine/advancement';
import { modeleDe } from '../engine/modeleDeProgression';
import { domainesRetenus, prixDuSort, sortsRetenus } from '../engine/grimoire';
import { objetsAPrix, valeurDeLObjet } from '../engine/items';
import { PA_PER_CO } from '../engine/money';
import { bonus, caracDeProfil, facteurDesBlessures, maxWounds } from '../engine/characteristics';
import { apportsDesTalents } from '../engine/talentsPossedes';
import { effectiveSize, sizeValeur } from '../engine/size';
import { isSwarm, traitPassiveMods } from '../engine/traits/dispatch';
import { tableTotale } from '../lib/tableTotale';

/** L'espèce dont le profil standard est la référence de la valeur. MyEdO/game#6609 */
export const ESPECE_DE_REFERENCE = 'humains-reiklander';

/** La valeur de `c` en PX, au prorata de ses Blessures quand il en a moins que la référence : qui tombe au premier coup
 *  use peu de ce qu'il sait faire (MyEdO/game#738) ; `undefined` pour un véhicule, un engin ou un objet inanimé. */
export function valeurDuCombattant(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const p = c.porteurDeFiche;
  if (p?.vehicule !== undefined || p?.engin !== undefined || (!p && !estUnHeros(c))) return undefined;
  const ref = profilDeReference(cat);
  const pas = modeleDe(c).pas;
  const parBlessure = prixDuTalent(c, 0) / bonus(ref.endurance ?? 0);
  // Un Talent se compte à son prix (`prixDuTalent`), jamais aussi par ce qu'il ajoute au profil. MyEdO/game#6609
  const { caracteristiques: parTalent } = apportsDesTalents(c.talents, cat);
  const horsTalents = tableTotale(CHAR_KEYS, (k) => caracDeProfil(c, k, cat) - (parTalent[k] ?? 0));
  let px = 0;
  for (const k of CHAR_KEYS) {
    if (entreeDe('characteristics', k, cat)?.compteALaValeur) px += pxDesRangs(c, 'caracteristique', Math.floor(Math.max(0, horsTalents[k] - (ref[k] ?? 0)) / pas), cat);
  }
  const mouvement = c.movement + traitPassiveMods(c.liveTraits, cat).reduce((n, m) => (m.op.op === 'moveMod' ? n + m.op.mod : n), 0);
  px += Math.max(0, mouvement - (ref.M ?? 0)) * prixDuTalent(c, 0);
  for (const s of c.skills) if (entreeDe('skills', s.id, cat)?.compteALaValeur) px += pxDesRangs(c, 'competence', Math.floor(s.advances / pas), cat);
  for (const t of c.talents) for (let n = 0; n < (t.times ?? 1); n++) px += prixDuTalent(c, n);
  px += pxDesSorts(c, cat) + pxDesCarrieres(c, cat);
  const blessures = (maxWounds(horsTalents, effectiveSize(c.size), c.traits, cat) + c.wounds.ecart) * facteurDesBlessures(c.traits, cat);
  px += Math.max(0, blessures - maxWounds(horsTalents, 'moyenne', undefined, cat)) * parBlessure;
  px += valeurDesTraits(c, bonus(horsTalents.force), cat) + valeurDeLaTaille(c, cat) + valeurDeLEquipement(c, cat);
  const profil = p?.presetCreature ?? (p?.ref !== undefined ? entreeDe('creatures', p.ref, cat) : undefined);
  return px * Math.min(1, blessures / maxWounds(tableTotale(CHAR_KEYS, (k) => ref[k] ?? 0), 'moyenne', undefined, cat)) + (profil?.ajustement ?? 0);
}

/** La valeur en PX de la bande `membres` : la somme de `valeurDuCombattant` de ses vivants, ceux sans valeur à 0.
 *  MyEdO/game#7430 */
export const valeurDeLaBande = (membres: readonly Combatant[], cat: Catalogue): number =>
  membres.reduce((px, c) => (c.dead ? px : px + (valeurDuCombattant(c, cat) ?? 0)), 0);

/** Les Caractéristiques du profil standard de `ESPECE_DE_REFERENCE`. */
function profilDeReference(cat: Catalogue) {
  const espece = garanti(entreeDe('species', ESPECE_DE_REFERENCE, cat), ESPECE_DE_REFERENCE, 'espèce de référence');
  return garanti(entreeDe('creatures', espece.profilStandard?.id, cat), ESPECE_DE_REFERENCE, 'profil standard').char;
}

/** Les PX des `rangs` premières Augmentations de `kind` au modèle de `c` ; au-delà d'une table fermée, chaque rang au prix
 *  du dernier. */
function pxDesRangs(c: Combatant, kind: CibleDAugmentation['kind'], rangs: number, cat: Catalogue): number {
  let px = 0;
  let dernier = 0;
  for (let rang = 0; rang < rangs; rang++) px += (dernier = prixDeLAugmentation(c, kind, rang, cat) ?? dernier);
  return px;
}

/** Les PX des sorts retenus de `c` (`sortsRetenus`), chacun au prix qu'il coûte après ceux qui le précèdent (`prixDuSort`). */
function pxDesSorts(c: Combatant, cat: Catalogue): number {
  const connus: string[] = [];
  let px = 0;
  for (const id of sortsRetenus({ ...c, spells: [...new Set(c.spells)] })) {
    const sort = entreeDe('spells', id, cat);
    if (!sort) continue;
    px += prixDuSort(c, sort, connus, cat, domainesRetenus(c, id)[connus.filter((x) => x === id).length]) ?? 0;
    connus.push(id);
  }
  return px;
}

/** Les PX des carrières de `c` : chaque passage de Niveau, chaque entrée de Niveau de plus prise à un même rang
 *  (`ligneDuHeros`), au coût du passage, et chaque entrée en carrière après la première, au changement d'un Niveau validé.
 *  LDB 07 l.118, l.137, l.144 ; CRB 048 l.45, l.72 ; #7492 */
function pxDesCarrieres(c: Combatant, cat: Catalogue): number {
  const etapes = Object.entries(carrieresAtteintes(c));
  const classe = (id: string) => entreeDe('careers', id, cat)?.class.id;
  return etapes.reduce((px, [id, niveau], i) =>
    px + (niveau - (premierNiveau(id, cat)?.level ?? 1) + ligneDuHeros(c, id, cat).length - levelsForCareer(id, cat).length) * modeleDe(c).passage.cout
      + (i === 0 ? 0 : coutDuChangement(c, true, classe(id) === classe(etapes[i - 1][0]))), 0);
}

/** La valeur des Traits de `c` devant son équipement (`traitsDevantLEquipement`) : pour chacun, la `valeur` de son entrée,
 *  par point d'Indice au-delà du Bonus de Force pour un Indice BF inclus, jamais sous 0. */
function valeurDesTraits(c: Combatant, bf: number, cat: Catalogue): number {
  return traitsDevantLEquipement(c.traits ?? [], c.items ?? [], undefined, cat).reduce((px, t) => {
    const def = entreeDe('traits', t.id, cat);
    if (!def?.valeur) return px;
    const points = def.indice ? indiceDuTrait(t) - (def.bfInclus ? bf : 0) : 0;
    return px + Math.max(0, def.valeur.base + (def.valeur.parPoint ?? 0) * points);
  }, 0);
}

/** La valeur de la Taille de `c` (`sizeValeur`), aucune pour une Nuée. LDB 85 l.253 */
const valeurDeLaTaille = (c: Combatant, cat: Catalogue): number => (isSwarm(c.traits, cat) ? 0 : sizeValeur(cat)[effectiveSize(c.size)] ?? 0);

/** La valeur de l'équipement de `c` en couronnes (`objetsAPrix`, `valeurDeLObjet`). */
const valeurDeLEquipement = (c: Combatant, cat: Catalogue): number =>
  objetsAPrix(c, cat).reduce((sc, i) => sc + valeurDeLObjet(i, cat), 0) / PA_PER_CO;
