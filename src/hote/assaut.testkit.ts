/** L'assaut d'un lieu clos (`MapPlace.assaut`), joué par l'IA dans ses deux camps sur le plateau de son enceinte, pour les
 *  suites des projets. MyEdO/game#7566, MyEdO/game#7594 */
import { exporterLaSauvegarde, type Jeu, type SaveGame } from '../noyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import { ouvrirAuDepartRetenu } from './departsRetenus.testkit';
import type { PartieDeCampagne } from './partieDeCampagne';
import { jouerLesGestesAttendus } from './rencontre';
import { ouvrirLaRencontre } from './tour';

type CompagnieDeDepart = NonNullable<SaveGame['data']['compagnies']>[number];

/** L'assaut du lieu `lieu` à la graine de tour `graine` : `camps` prépare la sauvegarde de départ et y désigne les
 *  compagnies assaillantes puis celles qui défendent, toutes amenées au lieu, et seules en jeu avec celle du groupe. */
interface AssautDeTest { lieu: IdDeLieu; graine: number; camps: (save: SaveGame) => readonly [CompagnieDeDepart[], CompagnieDeDepart[]] }

/** Où en est la porte d'un assaut : le round en cours, et celui où elle n'a plus eu de Blessures. */
interface EtatDeLaPorte { round: number; porteAZero: number | undefined }

/** L'assaut `assaut` d'une partie neuve de `jeu`, joué jusqu'à la chute d'une porte, la fin de la bataille, ou ce que
 *  `prouve` attend de sa porte (issue `prouvee`) : son issue, son round, celui où une porte n'a plus de Blessures
 *  (`porteAZero`), sa scène, et l'effectif de chaque camp. */
export function jouerUnAssaut(campagne: PartieDeCampagne, { lieu, graine, camps }: AssautDeTest, prouve: (p: EtatDeLaPorte) => boolean = () => false) {
  const { contenu, sauver, recharger } = campagne, neuve = ouvrirAuDepartRetenu(campagne)(1);
  const save = JSON.parse(exporterLaSauvegarde(sauver(neuve, '2026-01-01T00:00:00.000Z'))) as SaveGame;
  neuve.partie.fermer();
  const enPresence = camps(save);
  const ici = { lieu };
  const [assaillants, defenseurs] = enPresence.map((camp) => camp.map((c) => c.id));
  save.data.compagnies = save.data.compagnies!.flatMap((c) => {
    const presente = enPresence.flat().find((p) => p.id === c.id);
    return presente ? [{ ...presente, position: ici }] : c.id === save.data.compagnieDuGroupe ? [c] : [];
  });
  const { tourDeCampagne, lignesAuJournal: rang } = save.data;
  const [attaque, defense] = enPresence.map((camp) => camp.map((c) => ({ id: c.id, nom: c.label })));
  save.data.faitsDuTour = [...save.data.faitsDuTour, { rang, fait: { genre: 'rencontre', numero: tourDeCampagne!.numero, minute: save.data.gameTime, lieu: { id: lieu, nom: lieu }, camps: [attaque, defense] } }];
  save.data.lignesAuJournal = rang + 1;
  save.data.tourDeCampagne = { ...tourDeCampagne!, graine, rencontres: [{ lieu: ici, camps: [assaillants, defenseurs], fait: rang }] };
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
    const finie = (e: Jeu) => (forcee(e) ? 'porteForcee' : e.battle?.over ? e.battle.over.groupe : e.battle && prouve({ round: e.battle.round, porteAZero }) ? 'prouvee' : null);
    const arret = jouerLesGestesAttendus(derivee, [derivee.lancement], {}, (e) => { const issue = finie(e); return issue && { issue }; }, (e) => finie(e) !== null);
    const { battle, scene } = derivee.partie.etat();
    return { round: battle?.round, porteAZero, scene: scene!.id, effectifs: enPresence.map((camp) => camp.reduce((n, c) => n + c.reserve.length, 0)), issue: 'fin' in arret ? arret.fin.issue : arret };
  } finally {
    derivee.partie.fermer();
    o.partie.fermer();
  }
}
