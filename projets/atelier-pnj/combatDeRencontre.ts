/** Une rencontre de l'Atelier des PNJ jouée ou mesurée : la partie ouverte sur sa scène, la cadence qu'elle tient selon qui
 *  dirige chaque camp, le bilan de N combats, les survivants d'une issue. MyEdO/game#5706, #6541, #6546, #6549 */
import { bilanDesCombats, combatParReprise, type BilanDesCombats, type IssueDuCombat, type PertesDuCamp } from '../../src/hote/combat';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirLeLancement, type EntreesDeLEntete, type PartieOuverte } from '../../src/hote/partie';
import { isOutOfAction, offreDuRoleDeMJ, preferenceDef, type Cadence, type ResultatDeLAppel, type Scene } from '../../src/noyau';
import { catalogue, entreesJetables, JEU_DE_L_ATELIER } from './atelier';
import type { CampDeLAtelier } from './mesPnj';

/** Ouvre sur les `entrees` la rencontre `combat` de la scène `scene`, sans héros : ses membres alliés du camp du groupe.
 *  MyEdO/game#6549 */
const lancer = (scene: Scene, combat: string, entrees: EntreesDeLEntete): PartieOuverte =>
  ouvrirLeLancement(entrees, JEU_DE_L_ATELIER, () => ({ party: [], scene, projet: null, combatDirect: combat }), () => {});

/** La cadence d'une rencontre où le joueur dirige les camps d'`aLaMain` : Auto donne les alliés à l'IA, toute autre au
 *  joueur, à la sienne (`combat-cadence`). */
function cadenceDeLaRencontre({ groupe }: Record<CampDeLAtelier, boolean>): Cadence {
  const choisie = preferenceDef('combat-cadence')!.get() as Cadence;
  return !groupe ? 'auto' : choisie === 'auto' ? 'manuel' : choisie;
}

/** Le joueur dirige-t-il les alliés du combat ouvert, à la cadence qu'il y a prise ? */
export const alliesALaMain = (): boolean => preferenceDef('combat-cadence')!.get() !== 'auto';

/** Les cadences d'une rencontre, celle qu'elle tient (`cadenceDeLaRencontre`) et ce qu'elle fait. */
export function choixDeLaCadence(aLaMain: Record<CampDeLAtelier, boolean>): { tenue: Cadence; offres: [string, string][]; aide: string } {
  const { libelles, aides } = preferenceDef('combat-cadence')!;
  const tenue = cadenceDeLaRencontre(aLaMain);
  return { tenue, offres: Object.entries(libelles!), aide: aides![tenue] };
}

/** Ouvre à la graine `graine` la rencontre `combat` de la scène `scene` (`lancer`), aux dés fixés des préférences
 *  (`entreesDuJeu`) et à la cadence de `cadenceDeLaRencontre`, chaque camp tenu par le joueur ou par l'IA (`aLaMain`) :
 *  les ennemis reviennent au siège de la page au rôle de MJ que le noyau offre
 *  (`offreDuRoleDeMJ`). Rend la partie, que l'appelant ferme à l'issue, et les résultats
 *  de ses appels. MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
export function ouvrirLaRencontre(scene: Scene, combat: string, graine: number, aLaMain: Record<CampDeLAtelier, boolean>): { partie: PartieDeLHote; recus: ResultatDeLAppel[] } {
  const o = lancer(scene, combat, { ...entreesDuJeu(graine, JEU_DE_L_ATELIER.composition.regles), cadence: cadenceDeLaRencontre(aLaMain) });
  const recus = [o.lancement];
  if (aLaMain.ennemis) {
    const { net } = o.partie.etat();
    const auSiege = offreDuRoleDeMJ(net).choix.find((c) => c.siege === net.mySeat);
    if (auSiege) recus.push(o.partie.envoyer(auSiege.intention));
  }
  return { partie: { ...o, lignes: 0, jour: null }, recus };
}

/** Le bilan de N combats d'une rencontre (`BilanDesCombats`), ses issues lues pour le camp allié, ses pertes par camp, et
 *  ces combats, ce qui s'y est écrit compris (`joues`). */
export type MesureDeLaRencontre = Omit<BilanDesCombats, 'parCamp'> & { parCamp: Record<CampDeLAtelier, PertesDuCamp>; joues: readonly CombatMesure[] };
type CombatMesure = Pick<IssueDuCombat, 'issue' | 'combattants' | 'faits'>;

/** Un combat de la rencontre `combat` de la scène `scene` (`lancer`), en cadence automatique à la graine `graine`, chaque camp
 *  tenu par l'IA. Il rend la main avec `lue` quand `ceder` le dit, sa partie suspendue entre-temps, et la ferme à sa fin comme à son
 *  abandon. MyEdO/game#7945 */
function* combatMesure(scene: Scene, combat: string, graine: number, ceder: () => boolean, lue: MesureDeLaRencontre): Generator<MesureDeLaRencontre, CombatMesure> {
  const o = lancer(scene, combat, entreesJetables(graine));
  try {
    const pas = combatParReprise(o, [o.lancement], {});
    for (;;) {
      const { done, value } = pas.next();
      if (done) return { issue: value.issue, combattants: value.combattants, faits: value.faits };
      if (!ceder()) continue;
      o.partie.suspendre();
      yield lue;
    }
  } finally {
    o.partie.fermer();
  }
}

/** Le bilan (`bilanDesCombats`) de la rencontre `combat` de la scène `scene` (`lancer`) après chacun des `combats`
 *  combats, joués un à un à la demande de l'appelant (`combatMesure`), aux graines `graine`, `graine + 1`… ; les alliés
 *  sont le camp du groupe. Au milieu d'un combat, `ceder` rend la main, le dernier bilan inchangé. MyEdO/game#6546,
 *  MyEdO/game#6549, MyEdO/game#7507 */
export function* mesurerLaRencontre(scene: Scene, combat: string, graine: number, combats: number, ceder: () => boolean = () => false): Generator<MesureDeLaRencontre, void> {
  const joues: CombatMesure[] = [];
  const aucune: PertesDuCamp = { engages: 0, horsDeCombat: 0, morts: 0, fuites: 0 };
  const bilan = (): MesureDeLaRencontre => {
    const { parCamp, ...issuesComptees } = bilanDesCombats(joues, catalogue());
    return { ...issuesComptees, parCamp: { groupe: parCamp.groupe ?? aucune, ennemis: parCamp.ennemis ?? aucune }, joues: [...joues] };
  };
  let lue = bilan();
  while (joues.length < combats) {
    joues.push(yield* combatMesure(scene, combat, graine + joues.length, ceder, lue));
    lue = bilan();
    yield lue;
  }
}

/** Un combattant debout à l'issue d'une rencontre : son nom, ses Blessures restantes sur leur maximum, ses États. */
export interface Survivant { nom: string; blessures: [restantes: number, max: number]; etats: { id: string; valeur: number }[] }

/** Les survivants de chaque camp de la rencontre `issue`, lus sur l'état de chaque combattant de la bataille à sa fin
 *  (`IssueDuCombat.combattants`) : ceux qui ne sont pas hors de combat (`isOutOfAction`), les alliés du camp du groupe.
 *  MyEdO/game#5706 */
export function survivantsDeLaRencontre(issue: IssueDuCombat): Record<CampDeLAtelier, Survivant[]> {
  const debout = (camp: CampDeLAtelier): Survivant[] => issue.combattants.filter((c) => c.camp === camp && !isOutOfAction(c, catalogue()))
    .map((c) => ({ nom: c.label, blessures: [c.wounds.current, c.wounds.max], etats: c.conditions.map((e) => ({ id: e.id, valeur: e.value })) }));
  return { groupe: debout('groupe'), ennemis: debout('ennemis') };
}
