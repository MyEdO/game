/**
 * Scénario `accueil-selon-le-statut` (MyEdO/game#7489) : la fiche du lieu, l'entrée au salon et le Calme de ses gens, ce qu'ils
 * refusent au héros haï, l'écart que des habits loués réduisent, et la sortie. GMB 33 l.19-43 ; LDB 21 l.9, l.19-21, l.39
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { auStatut } from '../../engine/auStatut.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { StatusTier } from '../../engine/money';
import { TALENT_D_ETIQUETTE } from '../../engine/ruleRefs';
import type { Combatant } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/accueil-selon-le-statut';
import { accueilDuGroupe, refusDInteragir } from '../accueil';
import { TEST_DE_SCENE } from '../effets/testDuFlux';
import { lancerLeScenario } from '../lancementDeScenario';
import { lieuEnVue } from '../lieuEnVue';
import type { CascadeStep } from '../pendings/cascade';
import { estDeLAccueil } from '../monde/accueil';
import { ficheDuPnjDeScene } from '../monde/sceneNpc';

const [NOBLE, SOLDAT, VOLEUR] = ['noble-de-test', 'soldat-de-test', 'voleur-de-test'];

/** La partie du scénario sous `cat`, son groupe remplacé par `party` s'il est donné, et les gestes qu'on y joue. */
function lancer(cat: Catalogue = catalogueDuBanc(), party?: Combatant[]) {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const s = () => banc.getState();
  const lancement = lancementDuScenario(scenario, idsDeTest, cat);
  lancerLeScenario(s, banc.setState, party ? { ...lancement, party } : lancement);
  draineCascade(s);
  let gestes = 0;
  const jouer = (geste: () => void, d100 = 50) => {
    gestes++;
    let ouvertes: CascadeStep[] = [];
    lesDesA(5, d100, () => { geste(); ouvertes = draineEtapes(s); });
    return ouvertes;
  };
  return {
    banc, s, jouer, gestes: () => gestes,
    entrer: (d100?: number) => {
      jouer(() => s().ouvrirLeLieu());
      jouer(() => s().fenetreChoisir('ecranDuLieu', 'entrer', 'porte-du-salon'), d100);
    },
  };
}
type Partie = ReturnType<typeof lancer>;
/** L'accueil que la fiche du lieu ouvert dit de chaque héros touché. */
const fiche = ({ s }: Partie) => garanti(lieuEnVue(s()), 'rue-de-l-hotel', 'écran du lieu').services.flatMap((sv) => sv.visiteurs.map((v) => [v.id, v.traits.join(), v.ecart, v.etiquette !== null]));
/** Combien de Traits d'accueil porte chaque personne du salon. */
const accueils = ({ s }: Partie) => ['dame', 'cadet', 'valet'].map((id) => (ficheDuPnjDeScene(s(), id, accueilDuGroupe(s()))?.psychTraits ?? []).filter(estDeLAccueil).length);
/** Les accueils faits aux héros à l'entrée, dits au journal : qui, comment, à qui. */
const dits = (banc: Banc) => banc.getState().journal.flatMap((e) => (e.sorte === 'geste' && 'cible' in e.geste && ['insulter', 'toiser'].includes(e.geste.verbe) ? [`${e.geste.verbe} ${e.geste.cible!.id}`] : []));
const repondre = (p: Partie, reponse: string, d100?: number) => p.jouer(() => p.s().fenetreChoisir('dialogue', 'reponse', reponse), d100);

describe('en 4e', () => {
  it('le chemin nominal : la fiche, l’entrée et son Calme, la conversation et l’échoppe ouvertes à trois, la sortie, en sept gestes', () => {
    const p = lancer();
    const { s, jouer, banc } = p;
    jouer(() => s().ouvrirLeLieu());
    expect(fiche(p)).toEqual([[SOLDAT, 'Animosité', 2, true], [VOLEUR, 'Haine', 3, true]]);
    jouer(() => s().fenetreChoisir('ecranDuLieu', 'entrer', 'porte-du-salon'), 99);
    expect(s().scene?.entities.some((e) => e.id === 'dame')).toBe(true);
    expect(dits(banc)).toEqual([`insulter ${SOLDAT}`, `insulter ${SOLDAT}`, `insulter ${VOLEUR}`, `insulter ${VOLEUR}`]);
    expect(accueils(p)).toEqual([2, 2, 0]);
    jouer(() => s().jouerAction('dame', 'parler'));
    expect(s().dialogue?.speakerId).toBe('dame');
    expect(repondre(p, 'complimenter', 5).map((e) => [e.kind, e.actorId])).toEqual([[TEST_DE_SCENE, NOBLE]]);
    jouer(() => s().jouerAction('cadet', 'commercer'));
    expect(s().merchant?.entityId).toBe('cadet');
    jouer(() => s().fenetreFermer('marchand'));
    jouer(() => s().cliquerLaCase({ x: 0, y: 3 }));
    expect(s().scene?.entities.some((e) => e.id === 'loueur')).toBe(true);
    expect(accueilDuGroupe(s())).toBeNull();
    expect(p.gestes()).toBe(7);
  });

  it('le voleur seul : la dame et le cadet refusent parole et commerce, le valet non', () => {
    const p = lancer();
    for (const id of [NOBLE, SOLDAT]) p.jouer(() => p.s().renvoyerLeHeros(id));
    expect(p.s().party.map((h) => h.id)).toEqual([VOLEUR]);
    p.entrer();
    expect(refusDInteragir(p.s(), 'dame')).toMatchObject({ motif: 'refuseDInteragir', psychologie: { id: 'haine' } });
    p.jouer(() => p.s().jouerAction('dame', 'parler'));
    p.jouer(() => p.s().jouerAction('cadet', 'commercer'));
    expect([p.s().dialogue, p.s().merchant]).toEqual([null, null]);
    p.jouer(() => p.s().jouerAction('valet', 'parler'));
    expect(p.s().dialogue?.speakerId).toBe('valet');
  });

  it('des habits loués ramènent l’écart à la seule étiquette', () => {
    const p = lancer();
    p.jouer(() => p.s().jouerAction('loueur', 'parler'));
    repondre(p, 'louer');
    p.jouer(() => p.s().ouvrirLeLieu());
    expect(fiche(p)).toEqual([[SOLDAT, 'Préjugé', 1, true], [VOLEUR, 'Préjugé', 1, true]]);
  });
});

it('en 5e, un cran d’écart ne vaut rien : ni ligne à la fiche, ni Calme ; deux, l’Animosité', () => {
  const cat = catalogueDuJeu5e();
  const heros = (id: string, tier: StatusTier): Combatant => ({
    ...auStatut({ tier, standing: 1 }, cat), id, label: id, progression: '5e' as never, talents: [{ talentId: TALENT_D_ETIQUETTE, spec: 'nobles', times: 1 }] as never,
  });
  const p = lancer(cat, [heros('un-noble', 'or'), heros('un-bourgeois', 'argent'), heros('un-gueux', 'bronze')]);
  p.jouer(() => p.s().ouvrirLeLieu());
  expect(fiche(p)).toEqual([['un-gueux', 'Animosité', 2, false]]);
  p.jouer(() => p.s().fenetreChoisir('ecranDuLieu', 'entrer', 'porte-du-salon'), 1);
  expect(dits(p.banc)).toEqual(['toiser un-gueux', 'toiser un-gueux']);
});
