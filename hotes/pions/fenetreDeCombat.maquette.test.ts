// @vitest-environment jsdom
/** Les fenêtres de jet et de choix du combat, jouées en source vivante, contre les états de leurs maquettes que le même kit
 *  dessine (`hotes/godot/cibles/propositions/sources/maquettes`) : aux mêmes places, des mêmes pièces. #7160 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sousLaCadence } from '../../src/hote/cadence.testkit';
import coupCritique from '../godot/cibles/propositions/sources/maquettes/coup-critique';
import debutDuRound from '../godot/cibles/propositions/sources/maquettes/debut-du-round';
import defense from '../godot/cibles/propositions/sources/maquettes/defense';
import jetAvantLeDe from '../godot/cibles/propositions/sources/maquettes/jet-avant-le-de';
import jetDAttaque from '../godot/cibles/propositions/sources/maquettes/jet-d-attaque';
import maladresse from '../godot/cibles/propositions/sources/maquettes/maladresse';
import destin from '../godot/cibles/propositions/sources/maquettes/sauvetage-par-le-destin';
import { recomputeLoadout } from '../../src/engine/items/armesDuPorteur';
import { loadoutSetSlot } from '../../src/engine/items/lots';
import type { DessinsDeLHote } from '../kit/elements';
import { fenetreDeCombat } from '../kit/tour';
import { activeCombatant, combattantEnVue, type Jeu } from '../../src/noyau/index';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { ouvrirLeCombat } from './ecranDeCombat';
import { jouerAuClic } from './ecranDeCombat.testkit';
import { partieDuScenario } from './partie.testkit';
import { VIE_DE_LA_PAGE } from './page';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i class="visage" data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

/** Les pièces de la fenêtre `jet`, chacune à sa place la plus proche : `<place> <classe>` ; une carte à sa place au tiers
 *  (`reglage`) est la carte de la maquette. */
const pieces = (jet: Element): Set<string> => new Set([...jet.querySelectorAll('[class]')].flatMap((e) => {
  const place = e.closest('[data-place]')?.getAttribute('data-place')?.replace(/-\d+$/, '').replace(/^fenetre\/reglage-tiers$/, 'fenetre/reglage-carte') ?? '';
  return [place, ...[...e.classList].map((c) => `${place} ${c}`)];
}));
const titreDe = (jet: Element) => jet.querySelector('.ruban')!.textContent!;
/** Un Critique n'a de gauche que l'auteur du tour de `etat` en vue et qui ne le subit pas. */
const critiqueSansGauche = (jet: Element, etat: Jeu): boolean => {
  const auTour = etat.battle && activeCombatant(etat.battle);
  const touche = jet.querySelector('[data-place="fenetre/droite"] [data-combattant]')?.getAttribute('data-combattant');
  return titreDe(jet) === 'Blessure critique' && (!auTour || auTour.id === touche || !combattantEnVue(etat, auTour));
};

/** Ce qu'une pièce dit de la partie : son issue, son choix, son refus ; la maquette n'en montre qu'un cas. */
const ETAT_D_UNE_PIECE = / (reussite|echec|gain|perte|vide|nom|armee|allumee|fermee|laiton|fer)$/;
/** Les pièces qu'une situation seule montre : le dé qu'une relance ignore, ce qu'un jet ou un Critique inflige, le prix
 *  d'une arme, la réaction sociale retenue, l'attaque que la Défense ne connaît qu'une fois jetée (#990). */
const SELON_LA_SITUATION = [/ relance$/, /^fenetre\/issue-consequences/, /^fenetre\/reglage-ligne (etiquette|rectangle)$/, /^fenetre\/reglage-pleine/, /^fenetre\/droite-issue/, /^fenetre\/droite-des (sceau|grand)$/];
const communes = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  [...a].filter((p) => !b.has(p) && ![ETAT_D_UNE_PIECE, ...SELON_LA_SITUATION].some((r) => r.test(p)));

const MAQUETTES = [coupCritique, debutDuRound, defense, jetAvantLeDe, jetDAttaque, maladresse, destin].flatMap((m) => m.etats).map((e) => {
  const hote = document.createElement('div');
  hote.innerHTML = fenetreDeCombat(e.zones as never, DESSINS);
  const jet = hote.querySelector('#jet')!;
  return { nom: e.nom, titre: titreDe(jet), pieces: pieces(jet) };
});

sousLaCadence();
poserLEcranDeJsdom();
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

/** Chaque héros de la bataille qui a une Dague la prend en main secondaire : son attaque lui fait choisir son arme. */
function tenirSaDague({ battle }: Jeu): void {
  for (const c of battle!.combatants) {
    const dague = c.camp === 'groupe' && c.items?.find((i) => i.trappingId === 'dague');
    if (!dague) continue;
    loadoutSetSlot(c, c.activeLoadoutId!, 'secondaire', dague.uid);
    recomputeLoadout(c);
  }
}

/** Ce que chaque fenêtre de la rencontre à la graine `graine` a de plus ou de moins que l'état le plus proche de sa
 *  maquette, jusqu'à ce que tous les états attendus soient atteints ; `vues`, les états atteints, `adverses`, les adversaires
 *  qui remplacent les siens. */
function ecartsDeLaRencontre(graine: number, vues: Set<string>, adverses: readonly string[]): string[] {
  const ouverte = partieDuScenario('salle-et-reduit', graine, 'manuel', { adverses });
  tenirSaDague(ouverte.partie.etat());
  const ecran = document.createElement('div');
  document.body.replaceChildren(ecran);
  const ecarts = new Set<string>();
  let close = false;
  ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, fin: () => { close = true; } });
  try {
    jouerAuClic(ecran, () => {
      const jet = ecran.querySelector('.main #jet');
      const etats = jet ? MAQUETTES.filter((m) => m.titre === titreDe(jet).replace(/^(Blessure critique|Coup Critique)$/, 'Coup critique')) : [];
      if (jet && etats.length) {
        const ici = pieces(jet);
        const seul = critiqueSansGauche(jet, ouverte.partie.etat());
        const [proche] = etats.map((m) => ({ nom: m.nom, plus: communes(ici, m.pieces), moins: communes(m.pieces, ici).filter((p) => !seul || !/^fenetre\/gauche( |$)/.test(p)) }))
          .sort((a, b) => a.plus.length + a.moins.length - b.plus.length - b.moins.length);
        vues.add(proche.nom);
        if (proche.plus.length + proche.moins.length) ecarts.add(`${titreDe(jet)} (${proche.nom}) : + ${proche.plus.join(', ')} − ${proche.moins.join(', ')}`);
      }
      return close || ATTENDUS.every((nom) => vues.has(nom));
    });
  } finally {
    ouverte.partie.fermer();
  }
  return [...ecarts];
}

/** Les états de maquette que la rencontre atteint. */
const ATTENDUS = [
  'combat-jet-d-attaque', 'coup-critique', 'debut-du-round', 'defense-avant-le-de', 'jet-avant-le-de-armes', 'jet-de-defense', 'maladresse', 'maladresse-tirage',
  'sauvetage-par-le-destin',
];

it('chaque fenêtre du combat joué pose les pièces de sa maquette à leurs places, ni plus ni moins', () => {
  const vues = new Set<string>();
  expect(ecartsDeLaRencontre(11, vues, ['troll'])).toEqual([]);
  expect([...vues].sort()).toEqual(expect.arrayContaining(ATTENDUS));
}, 60_000);
