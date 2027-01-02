import { degreDuCiel, severiteDExposition, temperatureDuCiel } from '../../engine/ciel';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, Weapon, Difficulty, ShipPoste, ItemInstance } from '../../engine/types';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { ev, prolonger } from '../combatLog';
import { enJet } from '../../engine/toucheResolue';
import { groupeDeLArme } from '../../data/schemas/catalogue/objets';
import { dataLabel } from '../../data/schemas/dataLabel';
import { chambrePleine, loadRegister, objetSourceDeLArme } from '../../engine/weaponLoad';
import { loadedAmmo, unloadWeapon } from '../../engine/items/munitions';
import { consumeAmmo } from '../../engine/items/inventaire';
import { catalogueDu } from '../../engine/catalogueDu';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bearingPostes, postesPretsAFaireFeu } from '../monde/shipBattery';
import { jourDeVoyageActif, meteoDuLieu } from '../meteoDuLieu';
import type { MeteoDuLieu } from '../meteoDuLieu';
import {
  weatherRangedUseless,
  weatherPowderUseless,
  weatherLightningNervous,
} from '../../engine/travelStages';
import { abritesDeLExposition, exposureTestCount } from '../../engine/exposure';
import type { ExposureKind, ExposureSeverity } from '../../engine/exposure';
import { groupeAPoudre } from '../../engine/weaponGroup';
import { inBattleId } from '../monde/combatants';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { effrayerDuBruit } from './entreeDansLAura';
import type { EntreeDuJournal } from '../../engine/journal';
import type { JeuAvecCatalogue } from './arme';

/** « Plein air » réussi à l'Étape du jour : la nuit n'a pas d'Exposition due au mauvais temps (EDOC 053 l.15). */
export function nuitDispenseeParPleinAir(get: Get<JeuAvecCatalogue>): boolean {
  return jourDeVoyageActif(get().travelPlan)?.pleinAir === true;
}

/** L'Exposition de la nuit du groupe : sévérité, volet et Difficulté de la température du lieu (`meteoDuLieu`), ceux que ses
 *  tentes abritent (`abritesDeLExposition`) et le nombre de Tests de qui l'est ou non ; en mer, la journée les a joués
 *  (`jouerLaTemperatureDuJour`). #2533 c.6071899887 ; LDB 18 l.326 ; MDG 63 l.43-65 */
export function expositionDeLaNuit(get: Get<JeuAvecCatalogue>): {
  severite: ExposureSeverity; abrites: string[]; tests: (abrite: boolean) => number; temperature?: { id: Id<'temperature'>; volet: ExposureKind; difficulte: Difficulty };
} {
  const catalogue = catalogueDu(get());
  const abrites = abritesDeLExposition(get().party, catalogue);
  const id = get().travelPlan?.sea || nuitDispenseeParPleinAir(get) ? undefined : temperatureDuCiel(meteoDuLieu(get()), catalogue);
  const severite = severiteDExposition({ temperature: id }, catalogue);
  if (!id || severite === 'clement') return { severite, abrites, tests: () => 0 };
  const def = degreDuCiel('temperature', id, catalogue);
  return {
    severite, abrites, tests: (abrite) => exposureTestCount(severite, abrite, catalogue),
    temperature: def.exposure && { id, volet: def.exposure, difficulte: def.difficulty ?? DIFFICULTE_PAR_DEFAUT },
  };
}

/** Pose sur chaque combattant de `entrants`, à son entrée en combat, le ciel que subit le lieu (`meteoDuLieu`), source de
 *  `Combatant.ciel` ; rien sans combat, ni sous un lieu qui n'en a pas. EDOC 052 l.33 ; MDG 63 l.26 */
export function estamperLeCiel(get: Get, set: SetFn, entrants: readonly string[]): void {
  const battle = get().battle;
  const ciel = meteoDuLieu(get()).subi;
  if (battle && ciel) set({ battle: { ...battle, combatants: battle.combatants.map((c) => (entrants.includes(c.id) ? { ...c, ciel } : c)) } });
}

/** Le temps `temps` gâte-t-il la poudre de `objet`, que son état n'en abrite pas (`etatsDObjet.aLAbri`) ? EDOC 052 l.33 ; ISS 14 l.19 */
const poudreGateeParLeTemps = (temps: NonNullable<MeteoDuLieu['temps']>, objet: Pick<ItemInstance, 'etat'> | undefined, cat: Catalogue): boolean =>
  weatherPowderUseless(temps, cat) && !entreeDe('etatsDObjet', objet?.etat?.id, cat)?.aLAbri;

/** Le temps `temps` rend-il l'arme à distance `arme`, faite de `objet`, inutilisable : toute arme (`weatherRangedUseless`), ou la poudre
 *  (`poudreGateeParLeTemps`). EDOC 052 l.29, l.33, l.78 */
export function tirEmpecheParLeTemps(temps: MeteoDuLieu['temps'], arme: Weapon | ItemInstance, objet: ItemInstance | undefined, cat: Catalogue): boolean {
  return temps !== undefined && (weatherRangedUseless(temps, cat) || (poudreGateeParLeTemps(temps, objet, cat) && groupeAPoudre(groupeDeLArme(arme, cat), cat) && !enJet(arme, cat)));
}

/** Les pièces du navire `ship` prêtes à faire feu, celles du bord `side` s'il est dit (`bearingPostes`), que le temps du lieu
 *  laisse tirer (`tirEmpecheParLeTemps`). SOURCE UNIQUE de la bordée. MDG 73 l.73 */
export function piecesQuiTirent(get: Get, ship: Combatant, side?: ShipPoste['side']): ShipPoste[] {
  const cat = catalogueDu(get());
  const { temps } = meteoDuLieu(get());
  return (side ? bearingPostes(ship, side, cat) : postesPretsAFaireFeu(ship, cat)).filter((p) => !tirEmpecheParLeTemps(temps, p.item, p.item, cat));
}

/** À l'entrée en combat de `entrants`, le temps du lieu gâte leur poudre exposée (`poudreGateeParLeTemps`) : la charge de chaque arme à
 *  poudre tenue, dont les munitions en chambre (`chambered`) sont perdues pour qui tire les siennes. EDOC 052 l.33 ; Lustria 83 l.56 */
export function gaterLaPoudreAuDebutDuCombat(get: Get<JeuAvecCatalogue>, set: SetFn, entrants: readonly string[]): void {
  const { battle, campaignNarratif } = get();
  const cat = catalogueDu(get());
  const { temps } = meteoDuLieu(get());
  if (!battle || !temps || !weatherPowderUseless(temps, cat)) return;
  const lignes: { entree: EntreeDuJournal; id: string }[] = [];
  for (const c of battle.combatants) for (const arme of entrants.includes(c.id) ? c.weapons ?? [] : []) {
    if (!groupeAPoudre(groupeDeLArme(arme, cat), cat) || !chambrePleine(c, arme) || !poudreGateeParLeTemps(temps, objetSourceDeLArme(c, arme), cat)) continue;
    const coups = loadRegister(c, arme).chambered ?? 1;
    const charge = loadedAmmo(objetDuNarratif(campaignNarratif, cat), c, arme, cat);
    unloadWeapon(c, arme);
    if (!charge) continue;
    const perdue: EntreeDuJournal[] = [];
    for (let n = 0; n < coups; n++) consumeAmmo(c, charge, perdue, { libelle: dataLabel(degreDuCiel('temps', temps, cat).label) }, cat);
    lignes.push(...perdue.map((entree) => ({ entree, id: c.id })));
  }
  set({ battle: { ...battle, log: prolonger(get(), battle.log, lignes.map(({ entree, id }) => ev('etat', entree, id))) } });
}

/**
 * Éclairs de la pluie diluvienne (EDOC 052 l.33, #341) : à l'OUVERTURE d'un combat sous un temps du lieu
 * (`meteoDuLieu`) qui porte `lightningNervous` en donnée `weather.json`, chaque créature au Trait
 * Nerveux est effrayée UNE fois (une seule ouverture de combat par embuscade). MÊME dispatcher que le coup
 * d'arme à feu (bruits forts) : le tonnerre est un bruit fort → `startleCause:'noise'`, donc une
 * monture Dressée (Guerre) est exemptée par la donnée du Trait Nerveux (aucune branche par-nom ici).
 */
export function startleOnStormAtCombatStart(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle) return;
  const { temps } = meteoDuLieu(get());
  if (!temps || !weatherLightningNervous(temps, get().catalogue)) return;
  effrayerDuBruit(get, set, {}, (entree, id) => { const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [ev('etat', entree, id)]); });
}

/**
 * Le combat VU AVEC l'attaquant à la position qu'il OCCUPERA au moment de frapper.
 *
 * Un geste combiné (Charge, rejoindre-puis-attaquer) s'aperçoit depuis sa case d'ARRIVÉE : les
 * appelants passent un attaquant `{ ...actif, pos: destination }`. Or l'environnement du Test se lit
 * sur `battle.combatants` — Surnombre (`LDB 14 l.108`), Empoignade, occupants de la Ligne de Vue, monture :
 * sans substitution, l'attaquant y reste à sa case de DÉPART et ne se compte pas au contact de sa
 * propre cible, si bien que l'aperçu annonce un palier que le jet contredit (mesuré 2026-08-23,
 * #1411 P2-D : survol « Intermédiaire (+0) », modale « Accessible (+20) »).
 *
 * Substitution PAR ID, à l'identité près : quand l'attaquant EST déjà l'objet du combat, le `battle`
 * repart tel quel (aucune copie, aucun changement de comportement pour les appelants sur place). Sa monture, qui
 * partage sa case, l'y suit. LDB 14 l.177
 */
export function withAttackerAt(battle: BattleState, attacker: Combatant): BattleState {
  const actuel = inBattleId(battle, attacker.id);
  if (!actuel || actuel === attacker) return battle;
  const deplace = (c: Combatant): Combatant => (c.id === attacker.id ? attacker : c.id === attacker.mountId ? { ...c, pos: attacker.pos } : c);
  return { ...battle, combatants: battle.combatants.map(deplace) };
}
