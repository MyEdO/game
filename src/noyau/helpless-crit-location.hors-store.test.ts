import { projeterLesEtats } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { doAttack } from './combat/enchainement';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #124 — Cible Inconsciente (LDB 16 l.113) : l'attaquant gagne « Je ne faillirai pas ! » SANS
 * dépenser de Résilience. LDB 17 l.68 : « Si vous infligez un Coup Critique, vous pouvez choisir
 * la Localisation atteinte, plutôt que de la laisser au hasard. » `jeterLAttaque` (combat.ts) force
 * déjà succès+Critique ; il ne restait qu'à débloquer le picker de Localisation EXISTANT
 * (réglage `attaque.localisationDuCritique`, gated par `pendingAttack.forcee`) pour l'attaquant qui PILOTE. L'IA
 * (`doAttack`) ne passe jamais par `pendingAttack` : aucun choix, tirage inchangé.
 */
describe('#124 — cible Inconsciente : choix de Localisation (RAW-2 gratuit, LDB 17 l.68)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingAttack: null });
  });

  function setup() {
    const [hero, allie] = ['H', 'A'].map((label) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed: 1 }));
    banc.setState({ party: [hero, allie] }); // l'allié debout : le héros Inconscient ne clôt pas la bataille
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const E = b.combatants.find((c) => c.kind === 'ennemi')!;
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 11, y: 10 }; // adjacent → frappe directe, pas de charge/approche
    E.wounds = blessuresDeBase(30, 30, E);
    E.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    const turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b, turn, movementUsed: 0, movedPreAction: false, acted: false } });
    return { H, E };
  }

  it("attaquant PILOTÉ (joueur) contre une cible Inconsciente : le picker de Localisation existant devient utilisable, et la loc CHOISIE est celle réellement appliquée", () => {
    const { E } = setup();
    projeterLesEtats(E, [{ id: 'inconscient', value: 1 }]);
    E.important = true; // LDB 18 l.44 : hors Mort subite
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    // Débloqué DÈS la déclaration (avant tout jet) : même mécanisme que la Résilience (`pa.forcee`),
    // mais gratuit — cf. LDB 16 l.113 « sans avoir à dépenser un Point de Résilience ».
    expect(banc.getState().pendingAttack?.forcee).toBe(true);
    banc.getState().jetLancer('attaque');
    const pa = banc.getState().pendingAttack!;
    expect(pa.result?.critical).toBe(true); // jeterLAttaque (combat.ts) : Critique déjà forcé (inchangé par #124)
    // AVANT #124, réglage `attaque.localisationDuCritique` était bloqué par le garde `!pa.forcee` (combatSlice.ts) :
    // la Localisation restait un tirage au hasard malgré le Critique forcé.
    banc.getState().jetRegler('attaque', 'localisationDuCritique', 'jambeG');
    expect(banc.getState().pendingAttack!.result!.critLocation).toBe('jambeG');
    const resRef = banc.getState().pendingAttack!.result!; // même objet, muté en place par applyAttackResult
    banc.getState().jetValider('attaque');
    expect(resRef.location).toBe('jambeG'); // la Localisation CHOISIE est celle réellement résolue, pas un re-tirage
  });

  it("l'IA (doAttack) contre une cible Inconsciente : aucun pendingAttack, aucun choix — le tirage RAW par défaut s'applique", () => {
    const { H, E } = setup();
    projeterLesEtats(H, [{ id: 'inconscient', value: 1 }]);
    // PA à 0 partout : évite d'entrer dans la Déviation Critique (LDB 63 l.30, feature DISTINCTE de #124)
    // qui suspendrait aussi — on isole ici le comportement du picker de Localisation.
    H.items = (H.items ?? []).filter((i) => i.kind !== 'armor'); H.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    const before = H.wounds.current;
    doAttack(banc.getState, banc.setState, PASSE, E, H);
    expect(banc.getState().pendingAttack).toBeNull(); // l'IA ne passe jamais par le picker joueur
    // Ses dés se tirent en séquence (Localisation, puis Blessure critique, posée à sa ligne la plus légère).
    draineCascade(banc.getState, 200, (etape) => (etape.kind === 'deviation' ? 1 : undefined));
    const hh = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(hh.wounds.current).toBeLessThan(before); // le coup s'applique quand même (succès+Critique forcés)
  });
});
