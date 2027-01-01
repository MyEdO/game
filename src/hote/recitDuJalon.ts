/** Le récit d’un jalon, d’une taverne et d’une bataille. */
import { deElide, listeEt, nomEtNombre, pluriel, t } from '../i18n';
import { nomDuCamp } from './nomDuCamp';
import { garanti } from '../lib/garanti';
import {
  formatMoney,
  fromBrass,
  libelleDeLaCible,
  ventDuDomaine,
  type CompteDeFlux,
  type EffetDeBataille,
  catalogueDu,
  entreeDe,
  uniteDeScore,
  travelModeLabels,
  allureLabel,
  libelleDeDistance,
  type JalonDeFlux,
  type CampDesigne,
  type IssueDUnCamp,
} from '../noyau/index';
import { nomDuSujet } from './desAuJournal';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { avecSigne } from '../lib/avecSigne';
import { phraseDesRescapes } from './document';
import { exposureLevelSchema } from '../data/schemas/grammaire/valeurs/enums';

/** Le mot des phrases qui tutoient deux camps, le groupe et son adversaire ; tout autre se nomme. */
export const motDuCamp = ({ camp, nom }: CampDesigne): 'groupe' | 'ennemis' | 'nomme' => (camp === 'groupe' ? camp : camp === 'ennemis' && nom === undefined ? camp : 'nomme');

/** L'issue `issue` du groupe, puis celle de chaque autre camp d'une bataille à plus de deux camps. */
const avecLesCamps = (issue: string, camps: readonly IssueDUnCamp[] = []): string => (camps.length
  ? t('journal.jalon.combat.camps', { issue, camps: camps.filter((c) => c.camp !== 'groupe').map((c) => t(`journal.jalon.combat.camp.${c.issue}`, { camp: nomDuCamp(c) })).join(', ') }) : issue);

/** La phrase du jalon de flux `j`. */
export function texteDuJalon(j: JalonDeFlux): string {
  switch (j.flux) {
    case 'combat':
      switch (j.moment) {
        case 'ouverture': return t('journal.jalon.combat.ouverture');
        case 'round': return t('journal.jalon.combat.round', { round: j.round });
        case 'cloture': return avecLesCamps(t(`journal.jalon.combat.cloture.${j.issue}`), j.camps);
        case 'alliance': case 'rupture': return t(`journal.jalon.combat.${j.moment}`, { camps: listeEt([j.camp, ...j.avec].map(nomDuCamp)) });
        case 'evenement': return t('journal.jalon.combat.evenement', { nom: j.nom, texte: j.texte });
        case 'reserve': return t(`journal.jalon.combat.reserve.${motDuCamp(j.camp)}`, { camp: nomDuCamp(j.camp), noms: listeEt(j.membres.map((m) => m.nom)) });
        case 'bilan': return [
          avecLesCamps(t(`journal.jalon.combat.bilan.${j.issue}`, { adversaires: listeEt(j.adversaires.map(nomEtNombre)) }), j.camps),
          ...(j.horsDeCombat.length ? [t('journal.jalon.combat.bilan.horsDeCombat', { noms: listeEt(j.horsDeCombat.map((h) => h.nom)) })] : []),
          ...(j.morts.length ? [t('journal.jalon.combat.bilan.morts', { noms: listeEt(j.morts.map((h) => h.nom)) })] : []),
        ].join(' ');
        default: { const jamais: never = j; return jamais; }
      }
    case 'interlude': return t('journal.jalon.interlude.ouverture', { semaines: j.semaines, s: pluriel(j.semaines) });
    case 'repos': return j.jours > 1 ? t('journal.jalon.repos.ouverture.jours', { jours: j.jours }) : t('journal.jalon.repos.ouverture.nuit');
    case 'voyage':
      switch (j.moment) {
        case 'depart': {
          const m = j.moyen;
          const params = { vers: j.vers.nom, distance: libelleDeDistance(j.distance) };
          if ('mode' in m) {
            const mode = travelModeLabels()[m.mode].toLowerCase();
            return m.allure
              ? t('journal.jalon.voyage.depart.allure', { ...params, mode, allure: allureLabel(m.allure).toLowerCase() })
              : t('journal.jalon.voyage.depart', { ...params, mode });
          }
          if (m.eaux !== 'mer') return t(`journal.jalon.voyage.depart.${m.eaux}`, { ...params, navire: m.navire.nom });
          return m.jours === undefined
            ? t('journal.jalon.voyage.depart.mer', { ...params, navire: m.navire.nom })
            : t('journal.jalon.voyage.depart.mer.rapide', { ...params, navire: m.navire.nom, jours: m.jours });
        }
        case 'reprise': return t('journal.jalon.voyage.reprise');
        case 'retard': return t('journal.jalon.voyage.retard');
        case 'rencontreInevitable': return t('journal.jalon.voyage.rencontreInevitable', { rencontre: j.rencontre.nom });
        case 'interruption': return j.rapide ? t('journal.jalon.voyage.interruption.rapide') : t('journal.jalon.voyage.interruption', { vers: j.vers.nom });
        case 'arrivee': {
          const lieu = j.lieu.nom;
          if (j.eaux === 'mer') return j.jours === undefined ? t('journal.jalon.voyage.arrivee.mer', { lieu }) : t('journal.jalon.voyage.arrivee.mer.rapide', { lieu, jours: j.jours });
          return t(j.eaux ? `journal.jalon.voyage.arrivee.${j.eaux}` : 'journal.jalon.voyage.arrivee', { lieu });
        }
        case 'ecrasement': return j.lieu ? t('journal.jalon.voyage.ecrasement', { lieu: j.lieu.nom }) : t('journal.jalon.voyage.ecrasement.surPlace');
        default: { const jamais: never = j; return jamais; }
      }
    case 'naufrage': return j.moment === 'ouverture'
      ? t('journal.jalon.naufrage.ouverture')
      : phraseDesRescapes(j.rescapes.map((r) => r.nom), j.rivage.nom);
    case 'poursuite':
      if (j.moment === 'ouverture') {
        if ('parObstacles' in j) return t('journal.jalon.poursuite.ouverture.obstacles', { camp: t(j.role === 'fleeing' ? 'pursuit.openFleeing' : 'pursuit.openPursuing') });
        const params = { distance: j.distance, evasion: j.evasion };
        return 'enMer' in j
          ? t('journal.jalon.poursuite.ouverture.mer', params)
          : t('journal.jalon.poursuite.ouverture', { ...params, camp: t(j.role === 'fleeing' ? 'pursuit.openFleeing' : 'pursuit.openPursuing') });
      }
      return 'enMer' in j ? t(`journal.jalon.poursuite.mer.${j.issue}`) : t(`journal.jalon.poursuite.${j.issue}.${j.role}`);
    case 'prisme': return t('journal.jalon.prisme.pose', { de: ventDuDomaine(j.de.id, catalogueDuProcessus()) ?? j.de.id, vers: ventDuDomaine(j.vers.id, catalogueDuProcessus()) ?? j.vers.id });
    case 'sequence': return t('journal.jalon.sequence.borne', { tours: j.tours });
    case 'jeuDeTaverne':
      switch (j.moment) {
        case 'potVide': return t('journal.jalon.jeuDeTaverne.potVide');
        case 'cloture': return texteDeLaClotureDeTaverne(j);
        case 'arret':
          switch (j.cause) {
            case 'sousLaTable': case 'effondrement': return t(`journal.jalon.jeuDeTaverne.arret.${j.cause}`, { nom: j.joueur.nom });
            case 'plusDeMiseur': return t('tavern.potPlusDeJoueurs');
            default: { const jamais: never = j; return jamais; }
          }
        default: { const jamais: never = j; return jamais; }
      }
    case 'detroit': return t('journal.jalon.detroit.courant', { detroit: j.detroit.nom, n: j.milles, s: pluriel(Math.abs(j.milles)) });
    case 'tourbillon': return t('journal.jalon.tourbillon.ouverture', { tourbillon: j.tourbillon.nom, cible: j.cible });
    case 'sceneDeBataille': {
      const scene = libelleDeLaCible(j.scene);
      if (j.moment === 'ouverture') return t('journal.jalon.sceneDeBataille.ouverture', { scene });
      return j.issue === 'victoire'
        ? t('journal.jalon.sceneDeBataille.cloture.victoire', { scene, touches: j.touches, neutralises: j.neutralises })
        : t('journal.jalon.sceneDeBataille.cloture.defaite', { scene, touches: j.touches });
    }
    case 'batailleDeMasse': {
      if (j.issue === 'egalite') return t('journal.jalon.batailleDeMasse.cloture.egalite');
      const [vainqueur, vaincu] = j.issue === 'allie' ? [j.allie.nom, j.ennemi.nom] : [j.ennemi.nom, j.allie.nom];
      return t(j.detruite ? 'journal.jalon.batailleDeMasse.cloture.detruite' : 'journal.jalon.batailleDeMasse.cloture.superieure', { vainqueur, vaincu });
    }
    case 'corruption': return j.test === 'exposition'
      ? t('journal.jalon.corruption.exposition', { name: j.porteur.nom, level: libelleDeValeur(exposureLevelSchema, j.niveau) })
      : t('journal.jalon.corruption.seuil', { name: j.porteur.nom, de: deElide(nomDuSujet(j.sujet)) });
    default: { const jamais: never = j; return jamais; }
  }
}

/** La phrase de la partie de taverne close `j` : le jeu, ses camps, l'issue, et le score dans la forme jouée (`partie`)
 *  ou l'abandon du joueur. NADJ 54 l.11 */
function texteDeLaClotureDeTaverne(j: Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }>): string {
  const { joueur: mien, adversaire: sien } = j.resultat.dr;
  const { rounds } = j.resultat;
  const who = j.joueur.nom;
  const p = j.partie;
  let score: string;
  switch (p.forme) {
    case 'pot': score = t('tavern.potFinal', {
      manches: rounds, mise: formatMoney(fromBrass(p.mise)), s: pluriel(rounds),
      soldes: listeEt(p.soldes.map(({ joueur, montant }) => t(montant > 0 ? 'tavern.potSoldeGagne' : montant < 0 ? 'tavern.potSoldePerd' : 'tavern.potSoldeNul', { who: joueur.nom, montant: formatMoney(fromBrass(Math.abs(montant))) }))),
    }); break;
    case 'torchon': score = t('tavern.torchonFinal', { mien, sien, lancers: rounds, sm: pluriel(mien), sl: pluriel(rounds) }); break;
    case 'equipe': score = t('tavern.equipeFinal', { mien, sien, tours: rounds, sm: pluriel(mien), st: pluriel(rounds) }); break;
    case 'camps': case 'volee': {
      const unite = 'auxPoints' in p ? t('tavern.unitePoint', { s: pluriel(mien) }) : uniteDeScore(garanti(entreeDe('tavernGames', j.jeu.id, catalogueDu({})), j.jeu.id, 'jeu de taverne'), mien);
      score = p.forme === 'camps'
        ? t('tavern.sideFinal', { mien, sien, tours: rounds, unite, st: pluriel(rounds) })
        : t('tavern.volleyFinal', { mien, sien, manches: rounds, unite, sm: pluriel(rounds) });
      break;
    }
    case 'etendu': score = t('tavern.extendedDetail', { mien, sien, rounds, s: pluriel(rounds) }); break;
    case 'oppose': score = p.departage
      ? t('tavern.departageDetail', { mien, sien, departage: t('sequence.departageUnites', p.departage) })
      : t('tavern.opposedDetail', { mien, sien }); break;
    default: { const jamais: never = p; return jamais; }
  }
  const texte = !j.abandon ? score : rounds > 0 ? t('tavern.abandonDetail', { who, detail: score }) : t('tavern.abandonSeul', { who });
  const issue = t(j.resultat.winner === 'joueur' ? 'tavern.issueWon' : j.resultat.winner === 'adversaire' ? 'tavern.issueLost' : 'tavern.issueTie');
  return t('tavern.finDePartie', { jeu: libelleDeLaCible(j.jeu), who, adversaire: j.adversaire.nom, issue, texte });
}

/** La phrase de l'effet de bataille `e`. */
export function texteDeLEffetDeBataille(e: EffetDeBataille): string {
  const amount = avecSigne(e.amount);
  switch (e.target) {
    case 'might': return t('mbf.outMight', { side: t(e.side === 'allie' ? 'mbf.sideAlly' : 'mbf.sideEnemy'), amount });
    case 'startMight': return t('mbf.outStartMight', { side: t(e.side === 'allie' ? 'mbf.sideAlly' : 'mbf.sideEnemy'), amount });
    case 'allyTestMod': return t('mbf.outAllyTestMod', { amount });
    case 'firstRoundBonus': return t('mbf.outFirstRound', { amount });
    case 'planningBonus': return t('mbf.outPlanning', { amount });
    default: { const jamais: never = e; return jamais; }
  }
}

/** La sanction du lanceur que déclare le jeu de taverne `jeu`, lue dans son entrée déclarée. NADJ 64 l.7 */
export const sanctionDuJeu = (jeu: Extract<CompteDeFlux, { quoi: 'sanction' }>['jeu']) => garanti(entreeDe('tavernGames', jeu.id, catalogueDu({}))?.throwerPenalty, jeu.id, 'sanction du jeu');
