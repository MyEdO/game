/** L'assaut d'un lieu clos (`MapPlace.assaut`), joué par l'IA dans ses deux camps sur le plateau de son enceinte, pour les
 *  suites des projets. MyEdO/game#7566, MyEdO/game#7594 */
import { exporterLaSauvegarde, type Jeu, type SaveGame } from '../noyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { PartieDeCampagne } from './partieDeCampagne';
import { jouerLesGestesAttendus } from './rencontre';
import { ouvrirLaRencontre } from './tour';

type CompagnieDeDepart = NonNullable<SaveGame['data']['compagnies']>[number];

/** L'assaut du lieu `lieu` à la graine de tour `graine` : `camps` prépare la sauvegarde de départ et y désigne les
 *  compagnies assaillantes puis celles qui défendent, toutes amenées au lieu. */
interface AssautDeTest { lieu: IdDeLieu; graine: number; camps: (save: SaveGame) => readonly [CompagnieDeDepart[], CompagnieDeDepart[]] }

/** L'assaut `assaut` d'une partie neuve de `jeu`, joué jusqu'à la chute d'une porte, ou la fin de la bataille : son issue,
 *  son round, celui où une porte n'a plus de Blessures (`porteAZero`), sa scène, et l'effectif de chaque camp. */
export function jouerUnAssaut({ contenu, ouvrir, sauver, recharger }: PartieDeCampagne, { lieu, graine, camps }: AssautDeTest) {
  const neuve = ouvrir(1);
  const save = JSON.parse(exporterLaSauvegarde(sauver(neuve, '2026-01-01T00:00:00.000Z'))) as SaveGame;
  neuve.partie.fermer();
  const enPresence = camps(save);
  const ici = { lieu };
  const [assaillants, defenseurs] = enPresence.map((camp) => camp.map((c) => c.id));
  save.data.compagnies = save.data.compagnies!.map((c) => ([...assaillants, ...defenseurs].includes(c.id) ? { ...c, position: ici } : c));
  save.data.tourDeCampagne = { ...save.data.tourDeCampagne!, graine, rencontres: [{ lieu: ici, camps: [assaillants, defenseurs], fait: 0 }] };
  const o = recharger(save);
  const derivee = ouvrirLaRencontre(o, contenu);
  try {
    const portes = ({ battle }: Jeu) => battle!.combatants.filter((c) => c.bodyShape === 'structure');
    const intactes = portes(derivee.partie.etat()).length;
    let porteAZero: number | undefined;
    const forcee = (e: Jeu) => {
      if (e.battle && portes(e).some((c) => c.wounds.current <= 0)) porteAZero ??= e.battle.round;
      return !!e.battle && !e.battle.over && portes(e).length < intactes;
    };
    const arret = jouerLesGestesAttendus(derivee, [derivee.lancement], {}, (e) => (forcee(e) ? { issue: 'porteForcee' } : e.battle?.over ? { issue: e.battle.over } : null), forcee);
    const { battle, scene } = derivee.partie.etat();
    return { round: battle?.round, porteAZero, scene: scene!.id, effectifs: enPresence.map((camp) => camp.reduce((n, c) => n + c.reserve.length, 0)), issue: 'fin' in arret ? arret.fin.issue : arret };
  } finally {
    derivee.partie.fermer();
    o.partie.fermer();
  }
}
