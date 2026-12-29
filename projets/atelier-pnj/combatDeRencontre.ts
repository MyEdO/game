/** Une rencontre de l'Atelier des PNJ jouée ou mesurée : la partie ouverte sur sa scène, la cadence qu'elle tient selon qui
 *  dirige chaque camp, le bilan de N combats, les survivants d'une issue. MyEdO/game#5706, #6541, #6546, #6549 */
import { bilanDesCombats, jouerLeCombat, type BilanDesCombats, type IssueDuCombat, type PertesDuCamp } from '../../src/hote/combat';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirLeLancement, type EntreesDeLEntete, type PartieOuverte } from '../../src/hote/partie';
import { isOutOfAction, offreDuRoleDeMJ, preferenceDef, type Cadence, type Equipe, type ResultatDeLAppel, type Scene } from '../../src/noyau';
import { catalogue, dansUnePartieJetable, JEU_DE_L_ATELIER } from './atelier';

/** Ouvre sur les `entrees` la rencontre `combat` de la scène `scene`, sans héros : ses membres alliés du camp du groupe.
 *  MyEdO/game#6549 */
const lancer = (scene: Scene, combat: string, entrees: EntreesDeLEntete): PartieOuverte =>
  ouvrirLeLancement(entrees, JEU_DE_L_ATELIER, () => ({ party: [], scene, projet: null, combatDirect: combat }), () => {});

/** La cadence d'une rencontre où le joueur dirige les camps d'`aLaMain` : Auto donne les alliés à l'IA, toute autre au
 *  joueur, à la sienne (`combat-cadence`). */
function cadenceDeLaRencontre({ allie }: Record<Equipe, boolean>): Cadence {
  const choisie = preferenceDef('combat-cadence')!.get() as Cadence;
  return !allie ? 'auto' : choisie === 'auto' ? 'manuel' : choisie;
}

/** Les cadences d'une rencontre, celle qu'elle tient (`cadenceDeLaRencontre`) et ce qu'elle fait. */
export function choixDeLaCadence(aLaMain: Record<Equipe, boolean>): { tenue: Cadence; offres: [string, string][]; aide: string } {
  const { libelles, aides } = preferenceDef('combat-cadence')!;
  const tenue = cadenceDeLaRencontre(aLaMain);
  return { tenue, offres: Object.entries(libelles!), aide: aides![tenue] };
}

/** Ouvre à la graine `graine` la rencontre `combat` de la scène `scene` (`lancer`), aux dés fixés des préférences
 *  (`entreesDuJeu`) et à la cadence de `cadenceDeLaRencontre`, chaque camp tenu par le joueur ou par l'IA (`aLaMain`) :
 *  les ennemis reviennent au siège de la page au rôle de MJ que le noyau offre
 *  (`offreDuRoleDeMJ`). Rend la partie, que l'appelant ferme à l'issue, et les résultats
 *  de ses appels. MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
export function ouvrirLaRencontre(scene: Scene, combat: string, graine: number, aLaMain: Record<Equipe, boolean>): { partie: PartieDeLHote; recus: ResultatDeLAppel[] } {
  const o = lancer(scene, combat, { ...entreesDuJeu(graine, JEU_DE_L_ATELIER.composition.regles), cadence: cadenceDeLaRencontre(aLaMain) });
  const recus = [o.lancement];
  if (aLaMain.ennemi) {
    const { net } = o.partie.etat();
    const auSiege = offreDuRoleDeMJ(net).choix.find((c) => c.siege === net.mySeat);
    if (auSiege) recus.push(o.partie.envoyer(auSiege.intention));
  }
  return { partie: { ...o, lignes: 0, jour: null }, recus };
}

/** Le bilan de N combats d'une rencontre (`BilanDesCombats`), ses issues lues pour le camp allié, ses pertes par camp, et
 *  ces combats, ce qui s'y est écrit compris (`joues`). */
export type MesureDeLaRencontre = Omit<BilanDesCombats, 'parCamp'> & { parCamp: Record<Equipe, PertesDuCamp>; joues: readonly CombatMesure[] };
type CombatMesure = Pick<IssueDuCombat, 'issue' | 'combattants' | 'faits'>;

/** Le bilan (`bilanDesCombats`) de la rencontre `combat` de la scène `scene` (`lancer`) après chacun des `combats`
 *  combats, joués un à un à la demande de l'appelant, en cadence automatique, aux graines `graine`, `graine + 1`…, chaque
 *  camp tenu par l'IA (`jouerLeCombat`) ; les alliés sont le camp du groupe. MyEdO/game#6546, MyEdO/game#6549,
 *  MyEdO/game#7507 */
export function* mesurerLaRencontre(scene: Scene, combat: string, graine: number, combats: number): Generator<MesureDeLaRencontre, void> {
  let joues: readonly CombatMesure[] = [];
  const aucune: PertesDuCamp = { engages: 0, horsDeCombat: 0, morts: 0 };
  while (joues.length < combats) {
    const { issue, combattants, faits } = dansUnePartieJetable(graine + joues.length, (entrees) => lancer(scene, combat, entrees), (o) => jouerLeCombat(o, [o.lancement]));
    joues = [...joues, { issue, combattants, faits }];
    const { parCamp, ...issuesComptees } = bilanDesCombats(joues, catalogue());
    yield { ...issuesComptees, parCamp: { allie: parCamp.heros ?? aucune, ennemi: parCamp.ennemi ?? aucune }, joues };
  }
}

/** Un combattant debout à l'issue d'une rencontre : son nom, ses Blessures restantes sur leur maximum, ses États. */
export interface Survivant { nom: string; blessures: [restantes: number, max: number]; etats: { id: string; valeur: number }[] }

/** Les survivants de chaque camp de la rencontre `issue`, lus sur l'état de chaque combattant de la bataille à sa fin
 *  (`IssueDuCombat.combattants`) : ceux qui ne sont pas hors de combat (`isOutOfAction`), les alliés du camp du groupe.
 *  MyEdO/game#5706 */
export function survivantsDeLaRencontre(issue: IssueDuCombat): Record<Equipe, Survivant[]> {
  const debout = (kind: 'heros' | 'ennemi'): Survivant[] => issue.combattants.filter((c) => c.kind === kind && !isOutOfAction(c, catalogue()))
    .map((c) => ({ nom: c.label, blessures: [c.wounds.current, c.wounds.max], etats: c.conditions.map((e) => ({ id: e.id, valeur: e.value })) }));
  return { allie: debout('heros'), ennemi: debout('ennemi') };
}
