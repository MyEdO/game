/** Les gestes de la promenade du groupe : ce que sa séance prête à la ville qu'il parcourt, et où ses pas le mènent. MyEdO/game#7142, MyEdO/game#7254 */
import type { Jeu } from '../../../src/hote/elements';
import type { AdresseDeVille } from '../../immersion/immersion';
import type { GroupeEnVisite } from '../groupeEnVille';
import { carnetDeLaVille, ecrireAuCarnet } from '../../../src/hote/carnetDeVisite';
import { SANS_TENANCIER, conversationParSujet, departEnScene, enScene, serviceQuiSOffre } from '../../../src/hote/enScene';
import { jouerLeJeu } from '../../../src/hote/jouerLeJeu';
import { t } from '../../../src/i18n';
import { combatOuvert } from '../combatALEcran';
import { LAISSER, type GroupeQuiParle } from '../parolesEnVille';
import { tenirLaPromenade } from './promenade';
import { rendre } from './rendu';
import { marcher } from './route';
import { type Seance, etat } from './seance';
import { garder, poserLeCoup, tenter } from './tour';

type Jouer = (seance: Seance, jeu: Jeu) => void;

/** La conversation du groupe ; l'habitant `tenu` à l'établissement ouvert qu'il tient l'accueille de ses propres mots. */
const conversation = (seance: Seance, tenu = false): ReturnType<GroupeQuiParle['conversation']> => {
  const s = etat(seance), c = enScene(s, seance.aborde)?.conversation;
  const accueille = tenu && !!c && !s.dialogue && !seance.sujet && !!seance.aborde?.startsWith(SANS_TENANCIER) && c.reponses.length > 1;
  return c ? { ...conversationParSujet(c, seance.sujet), ...(accueille ? { replique: null } : {}) } : null;
};

/** Le groupe va à l'habitant `qui` si la scène où il se tient l'a ; vrai s'il l'a. */
const allerA = (seance: Seance, qui: string | undefined): boolean => {
  const present = etat(seance).scene?.entities.find((e) => e.id === qui && e.kind === 'personnage');
  if (present) marcher(seance, { ...present.pos, z: present.z ?? 0 }, qui);
  return !!present;
};

/** Le groupe aborde l'habitant `qui` à sa place, dans la scène où il se tient ou dans celle du quartier, sinon à l'établissement de son `adresse`, dont
 *  il passe la porte s'il en a une ; sans `qui`, l'établissement que nul ne tient. */
const aborder = (seance: Seance, qui: string | undefined, adresse: AdresseDeVille | undefined) => {
  if (allerA(seance, qui)) return;
  const lieu = seance.joueur.lieu(), sortie = lieu === undefined ? null : departEnScene(etat(seance), lieu);
  if (sortie) {
    tenter(seance, () => poserLeCoup(seance, jouerLeJeu(seance.o, sortie.jeu, seance.panneau)));
    if (allerA(seance, qui)) return;
  }
  if (!adresse?.service) return;
  if (adresse.lieu !== lieu) return seance.balade?.controle?.annoncer(t('ecran.visite.autreQuartier'));
  const porte = etat(seance).scene?.entities.find((e) => e.etablissement?.id === adresse.service);
  if (porte) {
    marcher(seance, { ...porte.pos, z: porte.z ?? 0 }, porte.id);
    allerA(seance, qui);
    return;
  }
  tenter(seance, () => {
    seance.aborde = SANS_TENANCIER + adresse.service;
    poserLeCoup(seance, seance.joueur.ouvrirLeLieu(seance.panneau));
  });
};

/** Le groupe donne la réponse `id`. */
const repondre = (seance: Seance, id: string, jouer: Jouer) => {
  const dite = conversation(seance)?.reponses.find((r) => r.id === id);
  if (!dite || dite.refus !== null) return;
  if ('sujet' in dite.jeu) {
    seance.sujet = dite.jeu.sujet;
    return rendre(seance);
  }
  if (id === LAISSER) seance.aborde = null;
  jouer(seance, dite.jeu);
};

/** Le groupe franchit à pied la limite du quartier `lieu`, s'il est dans sa ville. */
const passer = (seance: Seance, lieu: string) => {
  const d = departEnScene(etat(seance), lieu), reste = seance.joueur.lieu();
  if (!d?.surLeChamp || d.refus !== null) return seance.balade?.controle?.annoncer(d?.refus ?? t('ecran.visite.horsDAtteinte'));
  tenter(seance, () => {
    poserLeCoup(seance, seance.joueur.partir(lieu, seance.panneau));
    seance.depuis = seance.journal.length;
  });
  const ici = seance.joueur.lieu();
  if (ici !== reste) seance.balade?.controle?.annoncer(etat(seance).worldMap!.places.find((p) => p.id === ici)!.label);
};

/** Ce que la séance prête à la visite de la ville `ville` : le lieu du groupe et le carnet que garde sa partie, en ligne celui de cette promenade. */
function groupeEnVisite(seance: Seance, ville: string, jouer: Jouer): GroupeEnVisite {
  let carnet = carnetDeLaVille(seance.o.partie.etat(), ville), tenu = false;
  return {
    lieu: () => seance.joueur.lieu(),
    dedans() {
      const { scene, worldMap } = etat(seance);
      return worldMap?.places.find((p) => p.id === seance.joueur.lieu())?.services?.find((x) => x.scene && x.scene.id === scene?.id)?.id;
    },
    carnet: () => carnet,
    noter(neuf) {
      carnet = { ...carnet, ...neuf };
      if (seance.tableEnLigne) return;
      jouerLeJeu(seance.o, ecrireAuCarnet(seance.o.partie.etat(), ville, neuf), seance.panneau);
      garder(seance);
    },
    passer: (lieu) => passer(seance, lieu),
    conversation: () => conversation(seance, tenu),
    aborder(qui, adresse) {
      tenu = qui !== undefined;
      aborder(seance, qui, adresse);
    },
    sOffre: ({ lieu, service }) => lieu === seance.joueur.lieu() && service !== undefined && serviceQuiSOffre(etat(seance), service),
    repondre: (id) => repondre(seance, id, jouer),
    suivre: (relire) => { if (seance.balade) seance.balade.relire = relire; },
  };
}

/** Mène le groupe dans la ville de son lieu, que la page lui montre à pied ; `jouer` : le geste d'une réponse. */
export const ouvrirLaPromenade = (seance: Seance, jouer: Jouer) => {
  if (seance.balade || !seance.destination || !seance.promenade || combatOuvert()) return;
  const { scenario } = seance.destination;
  seance.balade = {
    controle: null, scenario, dit: null, groupe: groupeEnVisite(seance, scenario, jouer),
    relire: () => {}, reprendreLaPage: () => tenter(seance, () => {}),
  };
  seance.aborde = null;
  tenirLaPromenade(seance);
};
