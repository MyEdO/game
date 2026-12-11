/**
 * La partie du noyau ouverte par l'hôte en cadence automatique, la pompe de ses jetons programmés, et la fenêtre qui
 * tient la main : son drive, à défaut sa validation, à défaut le choix que le roguelite tranche.
 */
import { redigerLEntree } from '../../../../src/hote/journal';
import { areneDuCombat, jouerLeCombat, RENCONTRE_DE_L_ARENE, type CampsDuCombat, type IssueDuCombat } from '../../../../src/hote/combat';
import type { LotAuSol, RencontreClose } from '../../../../src/hote/rencontre';
import { chargerLesPreferences } from '../../../../src/hote/preferences';
import type { JeuQuiSauvegarde } from '../../../../src/hote/sauvegardes';
import type { Stockage } from '../../../../src/lib/stockage';
import { NOM_DE_VERBE } from '../../../../src/hote/verbes.generated';
import {
  nouvellesEntrees,
  ouvrirAuGroupe,
  ouvrirLeLancement,
  rouvrirLaSauvegarde,
  type JeuOuvert,
  type PartieAuGroupe,
  type PartieOuverte as PartieDuLancement,
} from '../../../../src/hote/partie';
import {
  cleDuGeste,
  effacerLesSurcharges,
  emptyNarratif,
  fenetreDuJeu,
  fermeturesDeLaFenetre,
  FORMAT_DES_CONTENUS_DE_PROJET,
  type Intention,
  type EntreeEnScene,
  type SaveGame,
  type Scene,
  snapshotSave,
  type RegleOptionnelleId,
  type RuleValue,
  stepInteraction,
  surchargerUneSaisie,
  surchargesHorsPartie,
  VERBE_DE_CHOIX,
  VERBE_DE_REGLAGE,
  VERBE_DE_VALIDATION,
  verbeDeJetDe,
  type Combatant,
  type FenetreDuJeu,
  type FlowDeScene,
  type GesteDuJeu,
  type Jeu,
  PREFERENCES,
  preferenceDef,
} from '../../../../src/noyau';
import { LIVRE_DU_ROGUELITE } from './livre';
import { carteDuHameau } from './hameau';
import { composerLeJeu } from '../../../../src/hote/catalogue';

export type PartieOuverte = PartieDuLancement['partie'];
export type Resultat = PartieDuLancement['lancement'];
type Lancement = Parameters<typeof ouvrirLeLancement>[2];

/** Les lignes qu'un résultat écrit au journal, celles du journal et le texte des évènements. */
export const lignesDuJournal = (r: Resultat): string[] =>
  r.journal.flatMap((l) => { const t = redigerLEntree(l.de === 'journal' ? l.entree : l.evenement.entree); return t ? [t] : []; });

/** Une partie ouverte par `ouvrirEnAuto`. `envoyer` joue une intention et en file les jetons ; `pomper` reprend les
 *  jetons en file et joue la fenêtre qui tient la main jusqu'à ce qu'il n'y ait plus rien à jouer. */
export interface PartieEnAuto {
  partie: PartieOuverte;
  recevoir: (r: Resultat) => void;
  envoyer: (type: string, args: readonly unknown[]) => void;
  pomper: () => void;
  /** Joue le premier geste de la fenêtre qui tient la main que `choisi` retient (`fenetreDuJeu`), s'il y en a un. */
  jouerDansLaFenetre: (choisi: (g: GesteDuJeu) => boolean) => void;
}

/** Pose hors partie les règles de la composition du roguelite (`JEU_DU_ROGUELITE`), aux `ecarts` près (une mesure qui compare le jeu avec et sans une règle), à la
 *  place des règles posées avant (`surchargerUneSaisie`) : le démarrage du roguelite, avant toute recrue. */
export function poserLesReglesDuRoguelite(ecarts: Readonly<Record<string, RuleValue>> = {}): void {
  effacerLesSurcharges();
  for (const [id, valeur] of Object.entries({ ...JEU_DU_ROGUELITE.composition.regles, ...ecarts })) surchargerUneSaisie(id as RegleOptionnelleId, valeur);
}

/** Le nombre de héros qu'engage chaque partie du roguelite, posé à son ouverture (`ouvrirLaPartieAuto`). MyEdO/game#4947 */
export const TAILLE_DU_GROUPE = 4;

/** Les libellés d'espèce du roguelite. MyEdO/game#5232, MyEdO/game#4947 */
const MODIFICATIONS_DU_ROGUELITE = {
  species: { 'humains-reiklander': { label: 'Humain' }, nains: { label: 'Nain' }, halflings: { label: 'Halfling' } },
} satisfies NonNullable<JeuOuvert['composition']['modifications']>;

/** La déclaration que partagent la partie neuve et la lecture de son emplacement. MyEdO/game#5251
 *  Sa composition : les règles optionnelles du noyau que le roguelite pose aussi hors partie à son démarrage
 *  (`poserLesReglesDuRoguelite`), sous lesquelles il calcule hors partie et chacune de ses parties s'ouvre
 *  (`ouvrirLaPartieAuto`) : création, combat, hameau et épreuve. MyEdO/game#4947.
 *  `creation-5e` : CRB 005, `src/noyau/creation/procedure.ts` ; `magie-vdm-incantation` : VDM 02 l.5-7,
 *  `src/engine/magic.ts` ; `armure-regles-rapides` : LDB 63 l.95-103, MyEdO/game#4966 ; `voyage-privation-de-sommeil`
 *  écartée : un jour sans nuit de repos, une salle ou un jour au hameau, n'est pas une nuit blanche, MyEdO/game#5121 ;
 *  `interlude-avancement-par-endeavour` écartée : le roguelite n'a pas d'intermède, ses héros montent au retour.
 *  CRB 048 l.45, l.72. MyEdO/game#5277. Son livre (`LIVRE_DU_ROGUELITE`) : les sortes des établissements du hameau,
 *  MyEdO/game#5479. */
export const JEU_DU_ROGUELITE = {
  id: 'grisefosse', tailleDuGroupe: TAILLE_DU_GROUPE, formatDuContenu: FORMAT_DES_CONTENUS_DE_PROJET.roguelite, successionDuPatron: null, offreLesPretires: true, tientUneReserve: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null,
  composition: {
    regles: {
      'creation-5e': true, 'magie-vdm-incantation': true, 'armure-regles-rapides': true, 'voyage-privation-de-sommeil': false,
      'interlude-avancement-par-endeavour': false,
    },
    modifications: MODIFICATIONS_DU_ROGUELITE,
    livre: LIVRE_DU_ROGUELITE,
  },
} satisfies JeuOuvert<typeof LIVRE_DU_ROGUELITE> & JeuQuiSauvegarde;
const PILOTAGE = { cadence: 'auto', desFixes: false } as const;

/** Pose les préférences du joueur que `stockage` garde, chacune à son défaut sans valeur gardée
 *  (`chargerLesPreferences`) : la partie de `o` tient la cadence et les dés fixés du joueur le temps d'un combat joué dans
 *  l'écran de combat. Rend la reprise de ses automates quand la cadence change (`Partie.reprendreLaCadence`), `null` sinon. */
export function poserLesPreferencesDuJoueur(o: PartieAuGroupe, stockage: Stockage | null): Resultat | null {
  const cadence = preferenceDef('combat-cadence')!;
  const avant = cadence.get();
  for (const p of PREFERENCES) p.set(p.default);
  chargerLesPreferences(stockage);
  return cadence.get() === avant ? null : o.partie.reprendreLaCadence();
}

/** Rend à la partie sa cadence et ses dés fixés (`PILOTAGE`), sous lesquels le roguelite joue hors de l'écran de combat
 *  (`poserLesPreferencesDuJoueur`). */
export function reprendreLePilotage(): void {
  preferenceDef('combat-cadence')!.set(PILOTAGE.cadence);
  preferenceDef('des-fixes')!.set(PILOTAGE.desFixes);
}
const sansPersistance = (): void => {};

/** La partie neuve, sur les scènes `scenesDeSejour` et la carte du hameau (`carteDuHameau`), ou rouverte, sa carte
 *  revenue de la save, avec son catalogue et ses dés. */
export function ouvrirLaPartieDuRoguelite(entree: { graine: number; scenesDeSejour: Scene[] } | { save: SaveGame }): PartieAuGroupe {
  if ('save' in entree) return rouvrirLaSauvegarde(entree.save, JEU_DU_ROGUELITE, sansPersistance, 0, PILOTAGE);
  const { graine, scenesDeSejour } = entree;
  const campaignDoc = { scenes: scenesDeSejour, startSceneId: scenesDeSejour[0].id, narratif: emptyNarratif(), projet: null };
  const worldMap = carteDuHameau(composerLeJeu(JEU_DU_ROGUELITE.composition));
  return ouvrirAuGroupe(nouvellesEntrees({ graine, regles: JEU_DU_ROGUELITE.composition.regles, ...PILOTAGE }), JEU_DU_ROGUELITE, sansPersistance, 0, { campaignDoc, worldMap });
}

/** L'instantané de la partie et des règles de son catalogue ouvert. */
export function sauvegarderLaPartieDuRoguelite(o: PartieAuGroupe, date: string): SaveGame {
  const s = o.partie.etat();
  return snapshotSave(s, date);
}

/** Entre dans une scène de la même partie et joue ses automates jusqu'à ce qu'ils rendent la main. */
export function entrerEnAuto(o: PartieAuGroupe, entree: EntreeEnScene, ecouter: (r: Resultat) => void): PartieEnAuto {
  const p = piloterLaPartie(o, ecouter);
  p.recevoir(p.partie.entrer(entree));
  p.pomper();
  return p;
}

function choixDuRoguelite(f: FenetreDuJeu, s: Jeu): Intention | null {
  // LDB 17 l.67
  if (f.cle === 'renier') return { type: VERBE_DE_CHOIX, args: ['renier', 'renier', false] } as unknown as Intention;
  if (f.cle !== 'cascade') return null;
  const fermetures = fermeturesDeLaFenetre(s, f);
  const validation = f.gestes.find((g) =>
    g.flux === 'cascade' && verbeDeJetDe(g.verbe) === 'valider' && !fermetures.get(cleDuGeste(g)),
  );
  if (validation) return intentionDuGeste(validation);

  const etape = f.etape;
  if (!etape || stepInteraction(etape) !== 'choix' || etape.chosen != null || etape.defaultChoice == null) return null;
  const reglage = f.gestes.find((g) =>
    g.verbe === VERBE_DE_REGLAGE && g.flux === 'cascade' && g.reglage === 'choix' && !fermetures.get(cleDuGeste(g)),
  );
  return reglage ? { type: VERBE_DE_REGLAGE, args: ['cascade', 'choix', etape.defaultChoice, etape.id] } : null;
}

/** Plafond de tours de `pomper` : une partie qui rend toujours la main s'arrête plutôt que de boucler. */
const PLAFOND_DE_POMPE = 200;

/** Ouvre la partie du noyau en cadence automatique à la graine `graine` sur ce que `lancement` construit
 *  (`ouvrirLeLancement`, `src/hote/partie.ts`), sous ce que déclare le roguelite (`JEU_DU_ROGUELITE`) sans contenu de projet, sous les règles
 *  posées hors partie (`surchargesHorsPartie`), que l'hôte compose dans son catalogue. */
function ouvrirLaPartieAuto(graine: number, lancement: Lancement): PartieDuLancement {
  return ouvrirLeLancement({ graine, regles: surchargesHorsPartie(), cadence: 'auto', desFixes: false }, { ...JEU_DU_ROGUELITE, formatDuContenu: null }, lancement, () => {});
}

/** Les lots que les héros ont laissés au sol pendant la rencontre (`LotAuSol` : on lâche ce qu'on tient en tombant
 *  Inconscient, l'arme de jet lancée) : le groupe vainqueur les reprend avant que la partie jetable ne se ferme, chaque
 *  pièce dans la main où elle était avant la rencontre (`avant`). MyEdO/game#5251 */
function ramasser(avant: readonly Combatant[], apres: Combatant[], auSol: readonly LotAuSol[]): Combatant[] {
  return apres.map((c) => {
    const a = avant.find((x) => x.id === c.id);
    const perdues = auSol.filter((l) => l.porteur === c.id).flatMap((l) => l.objets);
    if (!a || !perdues.length) return c;
    const revient = (uid?: string | null) => !!uid && perdues.some((i) => i.uid === uid);
    const loadouts = (c.loadouts ?? []).map((l) => {
      const la = (a.loadouts ?? []).find((x) => x.id === l.id);
      return la ? { ...l, main: l.main ?? (revient(la.main) ? la.main : l.main), secondaire: l.secondaire ?? (revient(la.secondaire) ? la.secondaire : l.secondaire) } : l;
    });
    return { ...c, items: [...(c.items ?? []), ...perdues], loadouts };
  });
}

/** Le lieu d'un combat : sa lumière, son terrain et sa lisière (`CampsDuCombat`). */
type LieuDuCombat = Pick<CampsDuCombat, 'lumiere' | 'terrain' | 'lisiere'> & { lumiere: string };

/** Joue le combat du `groupe` contre les créatures `ennemis` (ids du Bestiaire) à la graine `graine`, par la capacité
 *  commune de combat (`areneDuCombat`, `jouerLeCombat`) dans la partie ouverte (`ouvrirLaPartieAuto`), au `lieu` : sous
 *  sa lumière (id d'un `lightLevels`, sans laquelle le premier jour de l'arène tomberait de nuit), sur son terrain (id
 *  d'un terrain ; sans lui, celui de l'arène), entourée de sa lisière. La `victoire` octroie ce qu'elle porte au groupe vainqueur, qui reprend ce
 *  qu'il a laissé au sol (`ramasser`). */
export function combattreEnAuto(groupe: readonly Combatant[], ennemis: readonly string[], graine: number, lieu: LieuDuCombat = { lumiere: 'jour' }, victoire?: FlowDeScene): IssueDuCombat {
  const scene = areneDuCombat({ effectif: groupe.length, adversaires: ennemis.map((id) => ({ creature: { id } })), lumiere: lieu.lumiere, terrain: lieu.terrain, lisiere: lieu.lisiere, victoire });
  const o = ouvrirLaPartieAuto(graine, () => ({ party: groupe.map((h) => structuredClone(h)), scene, projet: null, combatDirect: RENCONTRE_DE_L_ARENE }));
  try {
    const issue = jouerLeCombat(o, [o.lancement], { choisir: choixDuRoguelite });
    return issue.issue === 'victoire' ? { ...issue, groupe: ramasser(groupe, issue.groupe, issue.auSol) } : issue;
  } finally {
    o.partie.fermer();
  }
}

/** Les adversaires de la salle entrent dans la partie de la compagnie, et la victoire y joue son Flow : rend le résultat
 *  de l'entrée, que l'écran du combat ne reprend pas. */
export function entrerEnCombat(o: PartieAuGroupe, ennemis: readonly string[], lieu: LieuDuCombat, victoire?: FlowDeScene): Resultat {
  const etat = o.partie.etat();
  const arene = areneDuCombat({ effectif: etat.party.length, adversaires: ennemis.map((id) => ({ creature: { id } })), lumiere: lieu.lumiere, terrain: lieu.terrain, lisiere: lieu.lisiere });
  const scene = { ...arene, id: etat.forgerUnId('scene') };
  return o.partie.entrer({ scene, combat: { rencontre: RENCONTRE_DE_L_ARENE, onVictory: victoire } });
}

/** Le ramassage qui suit la rencontre close de la partie de la compagnie : le groupe vainqueur reprend les lots que ses
 *  héros ont laissés au sol (`RencontreClose.auSol`), chaque pièce dans la main de la panoplie où elle était à l'appel ;
 *  rien après une défaite. */
export function ramassageDesLots(o: PartieAuGroupe): (close: RencontreClose) => void {
  const panopliesAvant = new Map(o.partie.etat().party.map((h) => [
    h.id, (h.loadouts ?? []).map(({ id, main, secondaire }) => ({ id, main, secondaire })),
  ]));
  return (close) => {
    if (close.issue !== 'victoire') return;
    const pilote = piloterLaPartie(o, () => {});
    for (const lot of close.auSol) {
      const { battle, scene: sceneCourante } = o.partie.etat();
      const decor = sceneCourante?.entities.find((e) => e.id === lot.decor);
      const [objet] = lot.objets;
      if (battle || !decor || !objet) continue;
      pilote.envoyer(NOM_DE_VERBE.cliquerLaCase, [{ ...decor.pos, z: decor.z }]);
      pilote.pomper();

      const apresMarche = o.partie.etat();
      if (apresMarche.battle) continue;
      const porteurAvant = apresMarche.party.find((h) => h.id === lot.porteur);
      const uidsAvant = new Set(porteurAvant?.items?.map((i) => i.uid));
      pilote.envoyer(NOM_DE_VERBE.ramasserLObjet, [lot.decor, objet.uid, lot.porteur]);
      pilote.pomper();

      const porteur = o.partie.etat().party.find((h) => h.id === lot.porteur);
      const uidsRecus = new Set(lot.objets
        .filter(({ uid }) => !uidsAvant.has(uid) && porteur?.items?.some((i) => i.uid === uid))
        .map((i) => i.uid));
      for (const avant of panopliesAvant.get(lot.porteur) ?? []) {
        for (const main of ['main', 'secondaire'] as const) {
          const uid = avant[main];
          if (!uid || !uidsRecus.has(uid)) continue;
          const panoplie = o.partie.etat().party.find((h) => h.id === lot.porteur)?.loadouts?.find((l) => l.id === avant.id);
          if (!panoplie || panoplie[main]) continue;
          const autre = panoplie[main === 'main' ? 'secondaire' : 'main'];
          if (autre === uid || (main === 'main' && autre && autre !== avant.secondaire)) continue;
          pilote.envoyer(NOM_DE_VERBE.garnirLaPanoplie, [lot.porteur, panoplie.id, main, uid]);
          pilote.pomper();
        }
      }
    }
  };
}

/** Joue sans écran, jusqu'à son issue, le combat entré dans la partie de la compagnie (`entrerEnCombat`), le résultat de
 *  son entrée non repris (`jouerLeCombat`), le roguelite répondant aux choix sans défaut (`choixDuRoguelite`). */
export const jouerLeCombatDansLaPartie = (o: PartieAuGroupe, entree: Resultat): IssueDuCombat => jouerLeCombat(o, [entree], { choisir: choixDuRoguelite });

/** Ouvre la partie (`ouvrirLaPartieAuto`) et en file les jetons de son lancement ; chaque résultat reçu passe d'abord à
 *  `ecouter`. */
export function ouvrirEnAuto(graine: number, lancement: Lancement, ecouter: (r: Resultat) => void = () => {}): PartieEnAuto {
  const { partie, jetons, lancement: premier } = ouvrirLaPartieAuto(graine, lancement);
  const pilote = piloterLaPartie({ partie, jetons }, ecouter);
  pilote.recevoir(premier);
  return pilote;
}

/** Le pilote des jetons et des fenêtres d'une partie ouverte. */
export function piloterLaPartie({ partie, jetons }: PartieAuGroupe, ecouter: (r: Resultat) => void): PartieEnAuto {
  const file: number[] = [];
  const recevoir = (r: Resultat) => { ecouter(r); file.push(...jetons.programmes(r).map((p) => p.id)); };
  const vider = () => { while (file.length) recevoir(jetons.reprendre(file.shift()!)); };
  const envoyer = (type: string, args: readonly unknown[]) => recevoir(partie.envoyer({ type, args } as unknown as Intention));
  const pomper = () => {
    for (let n = 0; n < PLAFOND_DE_POMPE; n++) {
      vider();
      if (!jouerLaFenetre(partie, recevoir)) return;
    }
  };
  const jouerDansLaFenetre = (choisi: (g: GesteDuJeu) => boolean) => {
    const g = fenetreDuJeu(partie.etat() as never)?.gestes.find(choisi);
    if (g) recevoir(partie.envoyer(intentionDuGeste(g)));
  };
  return { partie, recevoir, envoyer, pomper, jouerDansLaFenetre };
}

/** L'intention qui joue le geste `g` d'une fenêtre : son verbe, sur le flux ou la fenêtre qu'il vise. */
const intentionDuGeste = (g: GesteDuJeu): Intention => ({ type: g.verbe, args: g.flux ? [g.flux] : g.fenetre ? [g.fenetre] : [] }) as unknown as Intention;

/** Joue la fenêtre qui tient la main : son drive, à défaut sa validation, si rien ne la ferme
 *  (`fermeturesDeLaFenetre`), à défaut le choix que le roguelite tranche (`choixDuRoguelite`). Faux s'il n'y a rien à
 *  jouer (aucune fenêtre, ou une fenêtre qui attend un autre choix sans défaut). */
function jouerLaFenetre(partie: PartieOuverte, recevoir: (r: Resultat) => void): boolean {
  const s = partie.etat();
  const f = fenetreDuJeu(s);
  if (!f || f.cle === 'marchand') return false;
  const suite = f.drive?.length ? f.drive : f.gestes.filter((g) => g.verbe === VERBE_DE_VALIDATION && !fermeturesDeLaFenetre(s, f).get(cleDuGeste(g)));
  if (suite.length) {
    for (const g of suite) recevoir(partie.envoyer(intentionDuGeste(g)));
    return true;
  }
  const choix = choixDuRoguelite(f, s);
  if (choix) recevoir(partie.envoyer(choix));
  return !!choix;
}
