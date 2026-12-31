/** Les déplacements du groupe, son départ, et qui le mène. */
import { type Brouillon, type Seance, auJourLeJour, entamee, etat, joueurDe, quitter, table } from './seance';
import { vueDeGestion } from '../partieDeGestion';
import { calculer, jouerLeTour, ordonner, poserLeCoup, prendre, tenter } from './tour';
import { departEnScene, enScene, sansChemin } from '../../../src/hote/enScene';
import { semaineNeuve } from '../../../src/hote/bilanDeLaSemaine';
import { t } from '../../../src/i18n';
import { type CoupJoue, jouerLeJeu } from '../../../src/hote/jouerLeJeu';
import { jeuDuClicDeScene } from '../ecranDeScene';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import type { ServiceDeVisite } from '../../immersion/immersion';
import type { Bouton } from '../../../src/hote/elements';
import { combatOuvert } from '../combatALEcran';
import { rendre } from './rendu';
import type { coeurARouvrir } from '../../../src/hote/groupe';

/** Le groupe est-il arrivé à la case `pos`, sans que rien ne l'ait retenu en chemin ? */
const arrive = (seance: Seance, pos: { x: number; y: number }): boolean => {
  const s = etat(seance);
  return s.partyPos.x === pos.x && s.partyPos.y === pos.y && !s.dialogue && !s.battle && !vueDeGestion(table(seance), seance.panneau, () => null).disposition;
};
export const marcher = (seance: Seance, cible: { x: number; y: number; z: number }, id?: string) => tenter(seance, () => {
  const passant = id === undefined ? undefined : enScene(etat(seance))?.porteurs.find((p) => p.id === id && p.devant);
  const [ou, qui] = passant ? [passant.devant!, undefined] : [cible, id];
  const surPlace = !!passant && arrive(seance, ou);
  if (!surPlace && sansChemin(etat(seance), ou, qui)) throw new Error(t('ecran.enScene.sansChemin'));
  seance.aborde = id ?? null;
  if (!surPlace) poserLeCoup(seance, jouerLeJeu(table(seance), jeuDuClicDeScene(NOM_DE_VERBE.cliquerLaCase)(ou, qui), seance.panneau));
  if (passant && arrive(seance, ou)) poserLeCoup(seance, jouerLeJeu(table(seance), passant.jeu, seance.panneau));
});
export const consulter = (seance: Seance, lieu: string, service: string): ReturnType<ServiceDeVisite> => {
  const active = seance.balade;
  if (!active || active.lieu !== lieu || seance.joueur.lieu() !== lieu) return { refus: 'Cet établissement est dans un autre quartier. Rejoignez-le avec le groupe depuis la carte.' };
  const { disposition, zones } = vueDeGestion(seance.o, seance.panneau, () => null);
  const entite = zones['fenetre.corps'].find((e) => e.id === 'service/' + service);
  if (disposition !== 'ecranDuLieu' || entite?.type !== 'entite') {
    return { refus: 'Cet établissement ne propose aucun service au groupe pour le moment.' };
  }
  const offres = entite.elements
    .filter((b): b is Bouton => b.type === 'bouton' && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.prendreLOffre)
    .map(({ id, libelle, refus, jeu }) => ({
      id, libelle, refus,
      prendre: () => {
        if (refus !== null || seance.balade !== active || !seance.section.hidden) return;
        tenter(seance, () => {
          active.controle.suspendre(true);
          seance.section.hidden = false;
          if (seance.joueur.lieu() !== lieu) throw new Error('Le groupe a quitté ce quartier.');
          poserLeCoup(seance, jouerLeJeu(seance.o, jeu, seance.panneau));
        });
      },
    }));
  return offres.length ? { offres } : { refus: 'Aucune offre n’est disponible dans cet établissement.' };
};
/** Joue `agir`, le départ du groupe, sous le voile, puis résout le tour ; un départ qui se prépare ouvre d'abord ses
 *  préparatifs, dont la validation repasse ici. MyEdO/game#7827 */
export const prendreLaRoute = (seance: Seance, agir: () => void) => seance.voile.passer(() => {
  seance.ouvert = null;
  prendre(seance, () => calculer(seance, function* () {
    seance.voyageDepuis = seance.journal.length;
    if (auJourLeJour(seance)) {
      seance.routeDepuis = { lieu: seance.joueur.lieu(), minute: etat(seance).gameTime };
      seance.vecue = semaineNeuve(etat(seance));
    }
    agir();
    if (!auJourLeJour(seance)) seance.joueur.tenirLesAutres(seance.panneau).forEach((c) => poserLeCoup(seance, c));
    if (!etat(seance).preparation && etat(seance).tourDeCampagne) yield* jouerLeTour(seance);
  }));
});
/** Joue `mener`, l'ordre du groupe, puis finit la semaine, en ligne celle de ce joueur ; ses autres compagnies tiennent. MyEdO/game#7875 */
export const ordonnerLeGroupe = (seance: Seance, mener: () => void) => {
  if (!seance.tableEnLigne) return prendreLaRoute(seance, mener);
  tenter(seance, mener);
  if (seance.refus === null && !etat(seance).preparation) ordonner(seance, seance.tableEnLigne);
};
/** Mène le groupe vers le lieu `lieu` : dans sa ville sur-le-champ, sous le voile, ailleurs par son ordre
 *  (`ordonnerLeGroupe`). MyEdO/game#7827 ; MyEdO/game#7875 */
const partir = (seance: Seance, lieu: string) => {
  const d = departEnScene(etat(seance), lieu);
  if (!d || seance.voile.tenu()) return;
  const { refus } = d;
  if (refus !== null) return tenter(seance, () => { throw new Error(refus); });
  const mener = () => poserLeCoup(seance, seance.joueur.partir(lieu, seance.panneau));
  if (!d.surLeChamp) return ordonnerLeGroupe(seance, mener);
  seance.voile.passer(() => {
    seance.ouvert = null;
    // Dans la ville, l'arrivée se voit : la scène montre le nouveau lieu, pas les pas du groupe.
    tenter(seance, () => {
      mener();
      seance.depuis = seance.journal.length;
    });
  });
};
/** Met à la scène du départ qui y vient, `mene` par le joueur. */
const tenirLeDepart = (seance: Seance, { coup, brouillon }: { coup: CoupJoue; brouillon: Brouillon }) => {
  poserLeCoup(seance, coup);
  if (seance.heritage) seance.heritage.brouillon = brouillon;
};
export const prendreLePret = (seance: Seance, id: string) => tenter(seance, () => {
  tenirLeDepart(seance, seance.joueur.prendre(id, seance.panneau));
  seance.pret = id;
  seance.enComposition = null;
});
/** Le héros du brouillon `brouillon` tient la scène, au volet `volet` de sa composition ; un nom que le joueur n'écrit
 *  pas se tire, le `noms`-ième. */
export const composer = (seance: Seance, brouillon: Brouillon, volet: 'peuple' | 'metier', noms = seance.enComposition?.noms ?? 0) => {
  tenirLeDepart(seance, seance.joueur.menerPar(brouillon.label || !noms ? brouillon : seance.joueur.sousUnAutreNom(brouillon, noms), seance.panneau));
  seance.enComposition = { brouillon, heros: etat(seance).party[0], volet, ouvert: true, noms };
};
/** Mène le groupe hors de sa scène vers le lieu `lieu` : à pied jusqu'à la sortie qui y mène, d'où il part (`partir`)
 *  si rien ne l'a retenu en chemin ; sur-le-champ depuis la carte. MyEdO/game#7827 */
export const sortir = (seance: Seance, lieu: string) => {
  const d = departEnScene(etat(seance), lieu);
  const seuil = seance.ouvert || !d || d.refus !== null ? undefined : enScene(etat(seance))?.sorties.find((x) => x.depart.lieu === d.par);
  if (!seuil || sansChemin(etat(seance), seuil.pos)) return partir(seance, lieu);
  marcher(seance, seuil.pos);
  if (combatOuvert() || seance.calculDu || !arrive(seance, seuil.pos)) return;
  seance.grandeScene.aLArrivee(() => partir(seance, lieu));
};
/** Quitte la composition du groupe, une fois l'abandon confirmé quand le groupe entamé n'est pas gardé. */
export const laisser = (seance: Seance) => {
  seance.abandon = !seance.engagee && entamee(seance);
  if (seance.abandon) rendre(seance);
  else quitter(seance);
};
/** Rouvre la partie neuve sous le cœur `coeur` pour la faction `faction`, à la graine que rend `demande`, dont le refus
 *  se dit ; rien si elle l'a déjà. */
export const rouvrir = (seance: Seance, demande: ReturnType<typeof coeurARouvrir>, coeur: ReturnType<typeof seance.joueur.coeur>, faction: string | undefined) => {
  if (!demande) return;
  if ('refus' in demande) throw new Error(demande.refus);
  seance.balade?.controle.fermer();
  seance.o.partie.fermer();
  seance.joueur = joueurDe(seance, { depart: seance.depart, graine: demande.graine, coeur, factions: faction === undefined ? undefined : [faction] });
  ({ o: seance.o } = seance.joueur);
  seance.panneau = null;
  seance.journal.length = seance.enVisite.length = 0;
};
