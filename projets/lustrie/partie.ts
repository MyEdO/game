/** La partie de Lustrie (MyEdO/game#6497, #6502, #6503, #6504). La carte, l'équipage,
 * les réserves et la tenue de la colonie vivent dans la sauvegarde du noyau. */
import { jouerLeResultat, refusDesResultats, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from '../../src/hote/partie';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde, type AnySlot, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { flowFromEffects, lancementDuProjet, paquetDuJeu, refusDeSauvegarde, snapshotSave, type ResultatDeLAppel } from '../../src/noyau';
import { colons } from './colons';
import { COLONIE, COTE, LIVRE_DE_LUSTRIE } from './cote';

/** La composition de Lustrie, valeur d'adaptation MyEdO/game#7006 : quatre héros, une réserve, le cœur 5e par défaut,
 *  que le joueur change à l'accueil (MyEdO/game#7000), l'incantation de VDM (`magie-vdm-incantation`, VDM 02 l.5-7), les règles rapides
 *  d'armure (`armure-regles-rapides`, LDB 63 l.95-103), sans privation de sommeil (`voyage-privation-de-sommeil`,
 *  MyEdO/game#5121), les Étapes de la jungle (`voyage-etapes`, Lustria 83) et l'avancement pendant l'interlude
 *  (`interlude-avancement-par-endeavour`, CRB 048 l.45, l.72) ; les libellés d'espèce (MyEdO/game#5232) et le livre de
 *  la colonie (`LIVRE_DE_LUSTRIE`). */
export const JEU = {
  id: 'lustrie', tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null,
  composition: {
    coeur: '5e',
    regles: {
      'magie-vdm-incantation': true, 'armure-regles-rapides': true, 'voyage-privation-de-sommeil': false,
      'interlude-avancement-par-endeavour': true, 'voyage-etapes': true,
    },
    modifications: {
      species: { 'humains-reiklander': { label: 'Humain' }, nains: { label: 'Nain' }, halflings: { label: 'Halfling' } },
    },
    livre: LIVRE_DE_LUSTRIE,
  },
} satisfies JeuOuvert<typeof LIVRE_DE_LUSTRIE> & JeuQuiRelitSesSauvegardes;

const sansPersistance = (): void => {};
const tenue = ({ partie, jetons }: PartieAuGroupe): PartieDeLHote => ({ partie, jetons, lignes: 0, jour: null });

/** La ruine annoncée tombe à l'ouverture de l'interlude. Son annonce disparaît à cet instant.
 * Le drapeau de campagne distingue la destruction de la perte des seuls bâtiments. Lustria 87 l.15. */
export const RUINE = 'lustrie-colonie-detruite';

/** Une semaine par retour, valeur d'adaptation de la campagne (#6504). Lustria 87 l.7 ; LDB 23 l.5. */
export const ouvrirLInterlude = (o: PartieDeLHote): ResultatDeLAppel =>
  o.partie.jouerLeFlowDeScene({
    label: 'Une semaine à la colonie',
    flow: flowFromEffects([
      ...(o.partie.etat().ruinesAnnoncees[COLONIE] ? [{ type: 'setFlag' as const, flag: RUINE, value: true }] : []),
      { type: 'interlude', weeks: 1 },
    ]),
  });

/** Joue toutes les reprises du lancement et s'arrête à la première décision du joueur. */
function jouer(o: PartieDeLHote, resultat: ResultatDeLAppel): void {
  const refus = refusDesResultats(o, jouerLeResultat(o, resultat, null).resultats);
  if (refus) throw new Error(refus);
}

/** La colonie neuve à la graine `graine`, sous le cœur de règles `coeur` que le joueur a choisi (absent : celui du jeu),
 * MyEdO/game#7000. Valeurs d'adaptation du départ (#6497) : 30 CO, 200 Enc. de Bois, la cogue qui a amené les
 * colons avec vingt tonneaux d'eau et 735 rations de biscuits pour son équipage. MDG 14 l.242, l.250. */
export function ouvrir(graine: number, coeur?: unknown): PartieDeLHote {
  const o = tenue(ouvrirAuGroupe(entreesDuJeu(graine, JEU.composition.regles, coeur), JEU, sansPersistance));
  try {
    const { catalogue, forgerUnId } = o.partie.etat();
    const { worldMap, scenes } = paquetDuJeu(COTE);
    const lieu = worldMap?.places.find((p) => p.id === COLONIE);
    if (!lieu) throw new Error('La colonie manque sur la carte de Lustrie.');
    const groupe = colons(o.partie, forgerUnId, catalogue, graine);
    jouer(o, o.partie.lancer({
      ...lancementDuProjet({ worldMap, scenes }, groupe, lieu.scene.id, null),
      bourse: { gold: 30, silver: 0, brass: 0 },
      vessel: {
        vehicleId: 'cogue', morale: { score: 75, lastMoraleWeek: 0, factors: [] },
        wounds: { current: 50, max: 50 }, waterLitres: 2900,
        // Valeur d'adaptation (#2853) : le minimum des voiles de la cogue moins les quatre colons, un inscrit aux rôles essentiels
        // de la Manœuvre, de la Perception et de l'Affalage (`crew-test-types.json`), des mousses pour le reste. MDG 12 l.94 ; MDG 14 l.293-302
        crew: [{ roleId: 'timonier', count: 1 }, { roleId: 'vigie', count: 1 }, { roleId: 'mousse', count: 2 }],
        provisions: [{ vivre: 'ration-biscuits-de-mer', entre: 0, rations: 735 }],
      },
    }));
    jouer(o, o.partie.jouerLeFlowDeScene({
      label: lieu.label,
      flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [
        { op: 'changerDeTenant', lieu: { lieu: { id: COLONIE } }, tenant: { compagnie: 'groupe' } },
        { op: 'apporterDuFret', cargo: { id: 'bois-mer' }, enc: 200 },
      ] }]),
    }));
    jouer(o, ouvrirLInterlude(o));
    return o;
  } catch (erreur) {
    o.partie.fermer();
    throw erreur;
  }
}

export function garder(o: PartieDeLHote, stockage: Stockage | null, date: string, slot: AnySlot = AUTO_SLOT): boolean {
  const etat = o.partie.etat();
  return refusDeSauvegarde(etat, 0) === null && ecrireLaSauvegarde(stockage, JEU, slot, snapshotSave(etat, date));
}

export function reprendre(stockage: Stockage | null, slot: AnySlot = AUTO_SLOT): PartieDeLHote | null {
  const save = lireLaSauvegarde(stockage, JEU, slot);
  return save && tenue(rouvrirLaSauvegarde(save, JEU, sansPersistance));
}
