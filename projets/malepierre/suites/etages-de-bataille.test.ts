// @vitest-environment jsdom
/** La bataille en étages (MyEdO/game#5217) : l'IA change d'étage et tire de l'un à l'autre jusqu'à l'issue ; le joueur
 *  grimpe et saute d'un clic dans l'écran de combat des pions, qui montre chaque combattant à sa hauteur. */
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { jouerLeCombat } from '../../../src/hote/combat';
import { ouvrirLeCombat } from '../../../hotes/pions/ecranDeCombat';
import { cliquer, jouerAuClic, mainPosee } from '../../../hotes/pions/ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { VIE_DE_LA_PAGE } from '../../../hotes/pions/page';
import type { DessinsDeLHote } from '../../../hotes/kit/elements';
import type { Pt } from '../../../src/noyau/monde/path';
import { placeCombatant } from '../../../src/noyau/monde/spawn';
import { RENCONTRE_DE_LA_BATAILLE, sceneDuPaquet } from '../contenu';
import { deuxBandes } from './bandes.testkit';

/** Le tablier rompu de l'Horloge, la case au pied de son échelle, et le palier où elle mène. */
const TABLIER = [10, 11, 12, 13, 14].map((x) => ({ x, y: 5, z: 1 })), PIED_DE_L_ECHELLE = { x: 11, y: 6, z: 0 }, PALIER = TABLIER[1]!;

/** La bataille de l'Horloge à la graine `graine`, `effectif` membres par bande, les premiers du groupe posés sur `cases`. */
function batailleDeLHorloge(graine: number, effectif: number, cases: readonly Required<Pt>[]) {
  const { o, adversaire } = deuxBandes(graine, [effectif, effectif]);
  onTestFinished(() => o.partie.fermer());
  const entree = o.partie.entrer({ scene: sceneDuPaquet('quartier-horloge'), combat: { rencontre: RENCONTRE_DE_LA_BATAILLE, camps: { adverses: [[adversaire]] } } });
  const { battle, scene, catalogue } = o.partie.etat();
  const siens = battle!.combatants.filter((c) => c.camp === 'groupe');
  cases.forEach((ou, i) => placeCombatant(siens[i]!, scene!, ou, catalogue));
  return { o, entree, siens: siens.map((c) => c.id) };
}

describe('menée par l’IA', () => {
  sousLaCadence('auto');

  it('elle va à son issue, des combattants changent d’étage, et un tir part d’un étage à l’autre', () => {
    const { o, entree } = batailleDeLHorloge(6, TABLIER.length, TABLIER);
    const { issue, pas } = jouerLeCombat(o, [entree]);
    const etages = new Map<string, Set<number>>();
    let tirs = 0;
    for (const { plateau, coups } of pas) {
      const etage = new Map(plateau.flatMap((c) => (c.pos ? [[c.id, c.pos[2]] as const] : [])));
      for (const [id, z] of etage) etages.set(id, (etages.get(id) ?? new Set()).add(z));
      tirs += coups.filter((c) => c.genre === 'distance' && etage.has(c.de) && etage.has(c.vers) && etage.get(c.de) !== etage.get(c.vers)).length;
    }
    expect(issue).not.toBe('impasse');
    expect([...etages.values()].filter((z) => z.size > 1).length, 'ceux qui changent d’étage').toBeGreaterThan(0);
    expect(tirs, 'les tirs d’un étage à l’autre').toBeGreaterThan(0);
  }, 120_000);
});

describe('menée par le joueur', () => {
  sousLaCadence('manuel');
  poserLEcranDeJsdom();

  it('un clic sur l’arête monte l’échelle, un autre saute en bas ; le pion se dresse à la hauteur de son étage', () => {
    vi.useFakeTimers();
    onTestFinished(() => { vi.useRealTimers(); });
    const { o, entree, siens: [grimpeur] } = batailleDeLHorloge(3, 1, [PIED_DE_L_ECHELLE]);
    const DESSINS: DessinsDeLHote = {
      icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
      motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
    };
    const ecran = document.createElement('div');
    document.body.replaceChildren(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: o, recus: [entree], dessins: DESSINS, stockage: null, fin: () => {} });
    const racine = ecran.firstElementChild as HTMLElement;
    const geste = (nom: string) => [...racine.querySelectorAll<HTMLElement>('.gestes-d-arete button')].find((b) => b.getAttribute('aria-label')!.startsWith(nom));
    const ou = () => o.partie.etat().battle!.combatants.find((c) => c.id === grimpeur)!.pos!;
    const py = () => Number(racine.querySelector<HTMLElement>(`.pion[data-id="${grimpeur}"]`)!.dataset.py);
    /** Presse « `nom` » au début de chaque tour du grimpeur, puis `choix` à la fenêtre qu'il ouvre, jusqu'à ce qu'il soit à l'étage `z`. */
    const gagner = (z: number, nom: string, choix?: string) => {
      const auDepart = () => mainPosee(racine) && !!geste(nom) && !o.partie.etat().battle!.movementUsed;
      const arrive = () => (ou().z ?? 0) === z;
      for (let tour = 0; tour < 4 && !arrive(); tour++) {
        jouerAuClic(ecran, auDepart);
        cliquer(geste(nom)!);
        vi.runAllTimers();
        if (choix) {
          expect(geste(nom), 'la fenêtre ouverte, le plateau n’offre plus rien').toBeUndefined();
          cliquer([...racine.querySelectorAll('.main [data-jeu]')].find((b) => b.textContent!.includes(choix))!);
        }
        jouerAuClic(ecran, () => arrive() || !!geste(nom));
      }
      expect(arrive(), nom).toBe(true);
    };
    const enBas = py();
    gagner(1, 'Escalader');
    expect(ou()).toMatchObject(PALIER);
    const enHaut = py();
    expect(enHaut).toBeLessThan(enBas);
    gagner(0, 'Sauter en bas', 'Sauter (chute pleine');
    expect(py()).toBeGreaterThan(enHaut);
  }, 120_000);
});
