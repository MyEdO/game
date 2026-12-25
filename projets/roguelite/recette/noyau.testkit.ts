/** Parties jetables et stockage en mémoire pour les tests du roguelite. */
import { vi } from 'vitest';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { arena, creerPartie, etatInitialDuJeu, gestesDExploration, TIME_COST, type Catalogue, type Combatant, type Scene } from '../../../src/noyau';
import { composerLeJeu } from '../../../src/hote/catalogue';
import type { Coeur } from '../src/noyau';
import { ouvrirLeLancement } from '../../../src/hote/partie';
import { conduireLEpreuve, type Epreuve, type IssueDEpreuve } from '../src/noyau/epreuve';
import { HAMEAU, jouerAuHameau, releverLeHameau, sceneDeLaPlace, type Geste, type IssueAuHameau, type Place } from '../src/noyau/hameau';
import { JEU_DU_ROGUELITE, ouvrirEnAuto, type PartieOuverte } from '../src/noyau/partie';

export function installerLeStockageDuBanc() {
  const memoire = stockageEnMemoire();
  vi.stubGlobal('localStorage', memoire);
  return memoire;
}

export function auHameau(groupe: readonly Combatant[], gestes: readonly Geste[], graine: number, place: Place = HAMEAU): IssueAuHameau {
  const scene = sceneDeLaPlace('hameau', place);
  const journal: string[] = [];
  const pilote = ouvrirEnAuto(graine, () => ({ party: groupe.map((h) => structuredClone(h)), scene, projet: null }), composerLeJeu(JEU_DU_ROGUELITE.composition), releverLeHameau(journal));
  try { return jouerAuHameau(pilote, gestes, journal); } finally { pilote.partie.fermer(); }
}

export function ouvrirLeBancDuHameau(groupe: readonly Combatant[]) {
  const scene = sceneDeLaPlace('hameau', HAMEAU);
  return ouvrirLeLancement(
    { graine: 1, regles: JEU_DU_ROGUELITE.composition.regles, cadence: 'auto', desFixes: false },
    JEU_DU_ROGUELITE,
    () => ({ party: groupe.map((c) => structuredClone(c)), scene, projet: null }),
    () => {},
  );
}

const ENTITE = 'epreuve';

/** LDB 13 l.13 */
function sceneDeLEpreuve(epreuve: Epreuve): Scene {
  const scene = arena({ id: 'epreuve', label: epreuve.label, w: 8, h: 8, heroStart: { x: 2, y: 4 } });
  scene.entities.push({ id: ENTITE, kind: 'prop', decor: { id: 'caisse' }, pos: { x: 3, y: 4 }, label: epreuve.label,
    usable: { actions: [{ id: ENTITE, label: epreuve.label, temps: { minutes: TIME_COST.combatRound }, flow: epreuve.flux }] } });
  return scene;
}

/** L'épreuve `epreuve` tentée au geste d'exploration par le groupe `groupe`, sans Soutien comme au jeu
 *  (`jouerLEpreuveDans`), sous le catalogue `cat`. EDOC 08 l.27 */
export function jouerLEpreuve(groupe: readonly Combatant[], epreuve: Epreuve, graine: number, cat: Catalogue = composerLeJeu(JEU_DU_ROGUELITE.composition)): IssueDEpreuve {
  const scene = sceneDeLEpreuve({ ...epreuve, flux: { ...epreuve.flux, test: { ...epreuve.flux.test, noSupport: true } } });
  let partie: PartieOuverte | undefined;
  try {
    return conduireLEpreuve(
      epreuve,
      (ecouter) => {
        const pilote = ouvrirEnAuto(graine, () => ({ party: groupe.map((h) => structuredClone(h)), scene, projet: null }), cat, ecouter);
        partie = pilote.partie;
        return pilote;
      },
      ({ partie, envoyer }) => {
        const action = gestesDExploration(partie.etat()).find((g) =>
          g.gestes.some(({ args }) => args[0] === ENTITE && args[1] === ENTITE));
        for (const { verbe, args } of action?.gestes ?? []) envoyer(verbe, args);
      },
    );
  } finally { partie?.fermer(); }
}

/** Une partie vide ouverte en cadence automatique sous le catalogue `cat` (`ouvrirEnAuto`). */
export function ouvrirLeBancDesRegles(cat: Catalogue): PartieOuverte {
  const scene = arena({ id: 'regles', label: 'Règles', w: 4, h: 4 });
  return ouvrirEnAuto(1, () => ({ party: [], scene, projet: null }), cat).partie;
}

/** Une partie du seul `c`, sous les règles du jeu au cœur `coeur` (absent : celui du jeu). */
export function ouvrirLeBancDesAchats(c: Combatant, coeur: Coeur = JEU_DU_ROGUELITE.composition.coeur) {
  return creerPartie({ ...etatInitialDuJeu(), party: [structuredClone(c)], flags: {} }, {
    graine: 7, catalogue: composerLeJeu({ ...JEU_DU_ROGUELITE.composition, coeur }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {},
  });
}
