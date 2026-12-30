/** La visée d'une coque choisie par l'hôte texte (#7491) : la charrette du livre visée aux roues se renverse, ses occupants
 *  à terre ; un emplacement qu'elle n'a pas se refuse et rien ne s'écrit. EDOC 07 l.314, l.334-343 */
import { personnagesDeScene } from '../../src/noyau/monde/acteurDeScene';
import { afterEach, describe, expect, it } from 'vitest';
import { fermerLaTable, table, verbe } from './hote.testkit';
import { lireLeFichier, rejouer } from './partieTexte';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import type { FabriqueDId } from '../../src/engine/fabriqueDId';
import { recomputeLoadout } from '../../src/engine/items/armesDuPorteur';
import type { Combatant } from '../../src/engine/types';
import type { Jeu } from '../../src/noyau/etat';
import { arena } from '../../src/noyau/mapSpec';
import { avecRencontres } from '../../src/noyau/monde/encounterAuthoring';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';
import { groupeDeScenario } from '../../src/scenes/test-scenarios/_heros';
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';
import { attaqueEnCours } from '../../src/noyau/combat/attaqueEnCours';
import { idDeLAttaque } from '../../src/noyau/attaque.testkit';

const COQUE = 'enemy-enc-0';
const OCCUPANT = 'enemy-enc-1';
/** Le chasseur de scénario, sa fronde en main. */
function frondeur(idNeuf: FabriqueDId): Combatant {
  const [h] = groupeDeScenario(idNeuf, 'chasseur');
  const { uid } = h.items!.find((i) => i.trappingId === 'fronde')!;
  h.loadouts = [{ id: 'fronde', main: uid }];
  h.activeLoadoutId = 'fronde';
  recomputeLoadout(h);
  return h;
}

const SCENARIO: TestScenario = {
  id: 'charrette-visee', order: 0, autoCombat: 'enc', category: 'rendu', icon: 'scenario/galerie',
  title: 'Charrette visée', tests: 'Viser les roues', partyNote: 'Un tireur, une charrette',
  construire: (idNeuf) => ({
    party: [frondeur(idNeuf)],
    scene: avecRencontres(arena({ id: 'cour', label: 'Cour', w: 20, h: 14, heroStart: { x: 3, y: 6 } }), [{
      id: 'enc',
      enemies: [
        { vehicule: { id: 'charrette' }, pos: { x: 8, y: 6 }, label: 'Charrette', equipage: personnagesDeScene(OCCUPANT) },
        { creature: { id: 'humain' }, pos: { x: 15, y: 11 }, label: 'Charretier' },
      ],
    }]),
  }),
};
const CATALOGUE = catalogueDeLaPartie([SCENARIO]);

afterEach(fermerLaTable);

/** L'état que rejoue le fichier `texte`, lu par `lire`. */
function lireLeTexte<T>(texte: string, lire: (etat: Jeu) => T): T {
  const { entete, gestes } = lireLeFichier(CATALOGUE, contenuDuCommun.campagnes, texte);
  const r = rejouer(CATALOGUE, contenuDuCommun.campagnes, contenuDuCommun, entete, gestes);
  try {
    return lire(r.partie.etat());
  } finally {
    r.partie.fermer();
  }
}

describe('viser une charrette par l’hôte texte', () => {
  it('l’offre se lit, un emplacement étranger se refuse, les roues visées la renversent', { timeout: 120_000 }, () => {
    const t = table(undefined, [SCENARIO]);
    const n = t.nouvelle(SCENARIO.id, { graine: 7, desFixes: true });
    expect(n.erreur, n.texte).toBeNull();
    const jouer = (...gestes: Parameters<typeof t.jouer>) => {
      const r = t.jouer(...gestes);
      expect(r.erreur, r.texte).toBeNull();
      return r;
    };
    const cascade = () => lireLeTexte(t.fichier(), (s) => s.pendingCascade?.participants[s.pendingCascade.cursor] ?? null);
    const jouerLesEtapes = () => {
      for (let e = cascade(), n = 0; e; e = cascade(), n++) {
        expect(n, 'la suite d’étapes se referme').toBeLessThan(20);
        if (e.de && !e.de.result) jouer(verbe('jetLancer', 'cascadeTirage'));
        jouer(verbe('jetValider', 'cascade'));
      }
    };
    jouerLesEtapes();
    jouer(verbe('fenetreValider', 'debutDuRound'));
    const { x, y } = lireLeTexte(t.fichier(), (s) => s.battle!.combatants.find((c) => c.id === COQUE)!.pos!);
    jouer(verbe('cliquerLaCase', { x, y }, COQUE, { confirm: true }));
    const coup = () => lireLeTexte(t.fichier(), idDeLAttaque);
    const avant = t.fichier();
    const refus = t.jouer(verbe('jetRegler', 'cascade', 'localisation', 'greement', coup()));
    expect(refus.erreur, refus.texte).not.toBeNull();
    expect(refus.texte).toContain('roues');
    expect(t.fichier()).toBe(avant);
    jouer(verbe('jetRegler', 'cascade', 'localisation', 'roues', coup()));
    expect(lireLeTexte(t.fichier(), (s) => attaqueEnCours(s))).toMatchObject({ emplacement: { id: 'roues' }, location: null });
    jouer(verbe('jetLancer', 'cascade', coup()), verbe('jetImposerLeResultat', 'cascade', 11, coup()), verbe('jetValider', 'cascade'));
    jouerLesEtapes();
    const { coque, occupant } = lireLeTexte(t.fichier(), (s) => {
      const de = (id: string) => s.battle!.combatants.find((c) => c.id === id)!;
      return { coque: de(COQUE), occupant: de(OCCUPANT) };
    });
    expect(coque.critEntriesSuffered).toEqual(['vehicule-renverse']);
    expect(coque.conditions.map((e) => e.id)).toContain('vehicule-hors-d-usage');
    expect(occupant.wounds.current, 'la chute d’1 m').toBeLessThan(occupant.wounds.max);
  });
});
