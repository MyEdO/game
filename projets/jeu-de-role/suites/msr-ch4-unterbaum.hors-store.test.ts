/**
 * « Mort sur le Reik », chapitre 4 : Kemperbad, le Stir, les Chutes Jumelles, le gué et Unterbaum (MSR, pages 54 à 58), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import {
  abattre,
  agir,
  banc,
  contre,
  depuis,
  dialogue,
  duo,
  entite,
  get,
  heureDuJour,
  jouerLaCampagne,
  lancer,
  lire,
  naviguer,
  objectifs,
  offertes,
  passer,
  passerLaNuit,
  repondre,
  sonner,
  sous,
  suivre,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { constaterLesMisesHorsDeCombat } from '../../../src/noyau/combat/finDeCombat';
import { applyEffects } from '../../../src/noyau/effets/effets';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, QUAIS = 'kemperbad-les-quais', VILLE = 'kemperbad-la-ville', ECLUSE = 'grande-ecluse-du-stir', RAVIN = 'ravin-du-stir', CHUTES = 'chutes-jumelles', AUBERGE = 'auberge-des-chutes', GUE = 'gue-de-la-narn', VILLAGE = 'unterbaum', NARN = 'haute-narn';
const EN_ROUTE = { 'edo-ch9-clos': true, 'msr-ch1-clos': true, 'msr-ch2-clos': true, 'msr-ch3-clos': true };
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
const refus = () => JSON.stringify(get().refus);
const portes = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((x) => x.trappingId === id).length;
/** Une partie avancée jusqu'à la scène `scene`, à l'heure `heure`, sa page d'arrivée lue. */
function a(scene: string, flags: Record<string, boolean> = {}, heure = 12, membres = duo()): void {
  lancer(membres, scene, { ...EN_ROUTE, ...flags }); sonner(heure); unPas(); lire();
}

describe('Kemperbad, au retour (MSR, pages 54 et 55)', () => {
  it('la Main Pourpre veut un petit mot : berné, menaçant, ou envolé', () => {
    a(QUAIS); if (!su('pourpre-aborde')) unPas(); while (dialogue() && dialogue() !== 'msr-kemp-en-prive') { lire(); unPas(); }
    expect([dialogue(), su('pourpre-aborde')]).toEqual(['msr-kemp-en-prive', true]); repondre('ecouter'); repondre('bluff', 1); expect([dialogue(), su('ch4-pourpre-berne')]).toEqual(['msr-kemp-berne', true]); repondre('fin'); expect(entite('adepte-de-kemperbad')).toBeUndefined();
  });

  it('le retenir ameute le quai ; la Garde prend la moitié et la nuit', () => {
    a(QUAIS, { 'msr-kemp-meche': true }); while (dialogue() !== 'msr-kemp-en-prive') { lire(); unPas(); }
    suivre('ecouter', 'mort'); expect(dialogue()).toBe('msr-kemp-et-l-argent'); repondre('saisir'); repondre('battre'); abattre('debardeur-de-kemperbad-1', 'debardeur-de-kemperbad-2', 'debardeur-de-kemperbad-3'); expect(dialogue()).toBe('msr-kemp-la-patrouille');
    const avant = sous(); repondre('expliquer', RATE); expect(dialogue()).toBe('msr-kemp-l-amende'); repondre('fin'); expect([sous() <= Math.ceil(avant / 2) + 2, heureDuJour(), su('ch4-pourpre-menace')]).toEqual([true, 7, true]);
  });

  it('personne ne parle des Collines, sauf la greffière', () => {
    a(VILLE, { 'msr-pourpre-aborde': true }); for (const qui of ['marchande-de-la-halle', 'herboriste-de-kemperbad', 'armurier-de-kemperbad']) { voir(qui); expect(offertes()).toContain('collines'); repondre('collines'); lire(); }
    voir('mercenaire-de-la-demi-lune'); suivre('collines', 'guide'); expect(offertes()).toContain('mille'); repondre('fin');
    voir('soeur-greffiere'); repondre('collines'); expect(dialogue()).toBe('msr-kemp-haut-collines-steriles');
  });

  it('qui a les cartes de Dagmar sans avoir fini les Crêtes trouve le chemin au rayon du haut', () => {
    a(VILLE, { 'msr-ch3-clos': false, 'msr-pourpre-aborde': true }); const demander = () => { voir('soeur-greffiere'); return offertes(); }; expect(demander()).not.toContain('etoile'); repondre('fin');
    applyEffects(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: 'msr-cartes-de-dagmar' } }]); lire(); for (let i = 0; i < 3 && get().pendingLoot; i++) get().fenetreFermer('butin'); expect(demander()).toContain('etoile'); repondre('etoile'); expect([dialogue(), su('ch4-collines-connues')]).toEqual(['msr-kemp-haut-le-rayon-du-haut', true]);
  });
});

describe('le Stir (MSR, page 55)', () => {
  it('deux couronnes, ou quatre heures au cabestan', () => {
    a(ECLUSE); const barre = get().scene!.entities.find((e) => e.kind === 'prop' && e.decor.id === 'barre-de-navire')!.id; contre(barre); get().jouerAction(barre, 'partir'); expect(get().worldMapOpen).toBe(true); get().fenetreFermer('carteDuMonde'); depuis(ECLUSE); get().partirEnVoyage('route-ecluse-ravin', 'barge-fluviale', { classeId: 'pont' }); expect([get().travelPlan, refus()]).toEqual([null, expect.stringContaining('fermée')]);
    voir('eclusiere-du-stir'); suivre('pousser', 'faire', 'fin'); expect([dialogue(), su('ch4-ecluse-payee'), heureDuJour()]).toEqual(['msr-ecluse-ouvert', true, 16]);
  });

  it('les mégalithes rendent un mutant nerveux ; le cheval porte une carte', () => {
    lancer(duo(), RAVIN, EN_ROUTE); unPas(); suivre('suite', 'passer'); expect([dialogue(), su('ch4-sous-les-pierres')]).toEqual(['msr-ravin-passees', false]); repondre('suite'); expect(dialogue()).toBe('msr-ravin-cheval'); lire();
    toucher('le-cheval', 'fouiller'); for (let i = 0; i < 3 && get().pendingLoot; i++) get().fenetreFermer('butin'); expect([dialogue(), portes('msr-carte-de-la-couronne-rouge'), portes('msr-vetements-d-etelka')]).toEqual(['msr-ravin-bat', 1, 1]); lire(); get().jouerAction('le-cheval', 'fouiller'); expect(refus()).toContain('plus rien');
  });
});

describe('les Chutes Jumelles (MSR, pages 56 et 57)', () => {
  it('Astrit mène à Unterbaum ; ensuite, on connaît l’escalier', () => {
    a(CHUTES); contre('la-grotte-d-astrit'); get().jouerAction('la-grotte-d-astrit', 'monter'); expect(refus()).toContain('Astrit'); voir('astrit'); repondre('collines'); repondre('suivre'); expect(dialogue()).toBe('msr-chutes-escalier'); repondre('suite'); expect([ou(), su('astrit-amie')]).toEqual([VILLAGE, true]);
  });

  it('l’auberge, le radeau, et le bas des écluses', () => {
    a(CHUTES); toucher('les-ecluses', 'a-pied'); expect(ou()).toBe(AUBERGE); unPas(); lire(); voir('uta-freikruger'); expect(offertes()).toEqual(['table', 'lit', 'unterbaum', 'collines', 'fin']); suivre('unterbaum', 'collines'); lire();
    voir('jake'); repondre('passer'); repondre('fin'); expect(ou()).toBe(GUE);
    a(AUBERGE); voir('jake'); repondre('bateau'); expect(dialogue()).toBe('msr-grondantes-a-pied'); lire(); toucher('le-haut-des-ecluses', 'descendre'); expect(ou()).toBe(CHUTES);
  });

  it('le gué : debout, puis emporté sans corde', () => {
    a(GUE); toucher('le-gue-du-sud', 'traverser'); expect(offertes()).not.toContain('corde'); repondre('sans', 1); expect(dialogue()).toBe('msr-gue-passe-sud'); repondre('fin'); expect(ou()).toBe(GUE);
    a(GUE); const destins = () => get().party.reduce((n, h) => n + (h.fate ?? 0), 0), avant = destins(); toucher('le-gue-du-sud', 'traverser'); repondre('sans', RATE); get().party.forEach(() => { constaterLesMisesHorsDeCombat(get, banc.setState); get().fenetreChoisir('destin', 'issue', 'survivre'); }); expect(dialogue()).toBe('msr-gue-passe-sud'); expect(destins()).toBe(avant - get().party.length); expect(get().party.map((h) => h.wounds.current)).toEqual(get().party.map(() => 1));
  });
});

describe('le bateau va et vient (MSR, pages 54, 55 et 62)', () => {
  it('de Grissenwald à Kemperbad, et des Chutes au Reik, sans condition', () => {
    a(CHUTES, { 'msr-ch4-derniere-clef': true, 'msr-ch4-retour': true }); const barre = get().scene!.entities.find((e) => e.kind === 'prop' && e.decor.id === 'barre-de-navire')!.id; contre(barre); agir(barre, 'partir'); expect([su('ch4-clos'), get().worldMapOpen, objectifs()]).toEqual([true, true, expect.arrayContaining(['msr-ch4-sixieme-clef'])]); get().fenetreFermer('carteDuMonde');
    depuis(CHUTES); naviguer('route-chutes-ravin', RAVIN); lire(); naviguer('route-ravin-ecluse', ECLUSE); lire(); naviguer('route-ecluse-kemperbad', QUAIS);
    a('grissenwald'); depuis('grissenwald'); naviguer('route-wittgenstein-grissenwald-retour', 'le-reik-sous-wittgenstein'); lire(); naviguer('route-kemperbad-wittgenstein-retour', QUAIS); lire(); naviguer('route-tour-kemperbad-retour', 'chantier-de-la-tour');
  });
});

describe('Unterbaum (MSR, pages 57 et 58)', () => {
  it('la soupe, l’histoire, le prêtre, les canoës', () => {
    lancer(duo(), VILLAGE, EN_ROUTE); sonner(9); unPas(); expect(dialogue()).toBe('msr-unterbaum-village'); suivre('suite', 'presse', 'manger'); expect(su('ch4-hotes-d-unterbaum')).toBe(true); suivre('collines', 'ecouter', 'suite', 'suite'); expect(dialogue()).toBe('msr-unterbaum-il-vient');
    repondre('oui'); expect([su('ch4-corrobreth-guide'), objectifs()]).toEqual([true, expect.arrayContaining(['msr-ch4-cuvette'])]); lire(); toucher('les-canoes', 'partir'); expect(dialogue()).toBe('msr-unterbaum-a-l-eau'); repondre('partir'); expect([ou(), heureDuJour()]).toEqual([NARN, 18]);
  });

  it('la guide payée regarde partir le prêtre, et ne parle pas de l’or', () => {
    a(VILLAGE, { 'msr-ch4-hotes-d-unterbaum': true, 'msr-ch4-corrobreth-guide': true, 'msr-guide-de-kemperbad': true }); toucher('les-canoes', 'partir'); expect(dialogue()).toBe('msr-unterbaum-a-l-eau-sans-elle'); repondre('suite'); expect([dialogue(), su('ch4-guide-enfuie')]).toEqual(['msr-unterbaum-a-l-eau', true]);
  });

  it('sans guide, la forêt vous raccompagne', () => {
    a(VILLAGE, { 'msr-ch4-hotes-d-unterbaum': true }); toucher('les-canoes', 'partir'); repondre('partir'); expect(dialogue()).toBe('msr-unterbaum-perdus');
    a(VILLAGE, { 'msr-ch4-hotes-d-unterbaum': true, 'msr-guide-de-kemperbad': true }); toucher('les-canoes', 'partir'); expect(dialogue()).toBe('msr-unterbaum-la-guide'); suivre('partir', 'suite'); expect(dialogue()).toBe('msr-unterbaum-perdus');
  });

  it('trois soirs sur la Narn, et une colline le quatrième', () => {
    a(NARN, { 'msr-ch4-corrobreth-guide': true }, 18); expect(su('narn-au-camp')).toBe(true); contre('les-canoes-tires'); get().jouerAction('les-canoes-tires', 'partir'); expect(refus()).toContain('demain');
    for (const [nuit, soir] of [['nuit-1', 'soir-2'], ['nuit-2', 'soir-3']]) { toucher('le-feu-du-camp', 'camper'); expect(dialogue()).toBe(`msr-narn-${nuit}`); repondre('fin'); passerLaNuit(); toucher('les-canoes-tires', 'partir'); expect(dialogue()).toBe(`msr-narn-${soir}`); lire(); }
  });
});
