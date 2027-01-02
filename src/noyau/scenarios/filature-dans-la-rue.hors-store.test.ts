/**
 * Scénario `filature-dans-la-rue` : le Test combiné de la Filature, ses quatre issues à un même dé, son opposition, sa Chance, et le
 * Talent Discret des deux éditions. LDB 12 l.202-208 ; LDB 09 l.190-192 ; LDB 10 l.354 ; CRB 021 l.580
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import { coeurDeLaPartie, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Combatant } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/filature-dans-la-rue';
import { jetsEnVue } from '../jetsEnVue';
import { lancerLeScenario } from '../lancementDeScenario';
import type { CascadeStep } from '../pendings/cascade';

const ISSUES = { suivi: /jusqu’à sa porte/, repere: /on le suit/, perdu: /la foule l’a avalé/, echec: /vous a vus/ };
/** Le héros `h`, ses valeurs de Perception et de Discrétion (Urbaine) posées, sous l'édition de `cat`. */
const ramene = (h: Combatant, perception: number, discretion: number, cat: Catalogue): Combatant => ({
  ...h, ...(coeurDeLaPartie(cat) === '5e' ? { progression: '5e' as const } : {}), skills: [
    { id: 'perception', characteristic: 'initiative', advances: perception - h.characteristics.initiative },
    { id: 'discretion', spec: 'urbaine', characteristic: 'agilite', advances: discretion - h.characteristics.agilite },
  ],
});

/** Le seul `heros` du scénario, ses valeurs posées, suit l'homme `qui`, le dé du Test à `de` et celui de l'adversaire à `adverse`. */
function filer(heros: 'voleur-de-test' | 'espion-de-test', perception: number, discretion: number, { de, adverse = 50, qui = 'commis', cat = catalogueDuBanc(), choix, auDeTombe }: {
  de: number; adverse?: number; qui?: 'commis' | 'mefiant'; cat?: Catalogue; choix?: string; auDeTombe?: (banc: ReturnType<typeof ouvrirLeBanc>, etape: CascadeStep) => void;
}) {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const s = banc.getState;
  const lancement = lancementDuScenario(scenario, idsDeTest, cat);
  lancerLeScenario(s, banc.setState, { ...lancement, party: [ramene(garanti(lancement.party?.find((h) => h.id === heros), heros, 'héros'), perception, discretion, cat)] });
  draineCascade(s);
  let etapes: CascadeStep[] = [];
  lesDesA(5, adverse, () => {
    s().jouerAction('fleuriste', 'parler');
    s().fenetreChoisir('dialogue', 'reponse', qui);
    etapes = draineEtapes(s, 20, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined), () => {
      const p = s().pendingCascade, e = p?.participants[p.cursor];
      if (e?.result) auDeTombe?.(banc, e);
    });
  });
  const journal = JSON.stringify(s().journal);
  return { banc, etapes, issues: Object.entries(ISSUES).flatMap(([cle, dit]) => (dit.test(journal) ? [cle] : [])) };
}

describe('le Test combiné de la Filature', () => {
  it.each([[60, 60, 'suivi'], [60, 30, 'repere'], [30, 60, 'perdu'], [30, 30, 'echec']] as const)('au même dé de 45, Perception %i et Discrétion %i : %s', (p, d, issue) => {
    const { etapes, issues } = filer('voleur-de-test', p, d, { de: 45 });
    expect([etapes.length, issues]).toEqual([1, [issue]]);
  });

  it('contre l’homme qui brouille ses pistes, chaque lecture s’oppose pour elle-même au jet adverse', () => {
    const contre = (p: number, d: number) => {
      const vainqueurs: unknown[] = [];
      const { issues } = filer('voleur-de-test', p, d, {
        de: 21, adverse: 11, qui: 'mefiant', auDeTombe: (banc) => vainqueurs.push(...jetsEnVue(banc.getState()).map((j) => j.oppose && j.oppose.gagnante)),
      });
      return [issues, vainqueurs];
    };
    expect([contre(90, 90), contre(90, 40), contre(40, 90), contre(40, 40)])
      .toEqual([[['suivi'], [1]], [['repere'], [null]], [['perdu'], [null]], [['echec'], [0]]]);
  });
});

it('la Chance relance le seul dé, et les deux lectures avec lui', () => {
  const lues: unknown[] = [];
  const { issues } = filer('voleur-de-test', 60, 60, {
    de: 95,
    auDeTombe: (banc, e) => {
      const lecture = () => banc.getState().pendingCascade?.participants.flatMap((x) => (x.id === e.id ? [x.result] : []))[0];
      lues.push(lecture());
      lesDesA(5, 12, () => banc.getState().jetRelancer('cascade', e.id));
      lues.push(lecture());
    },
  });
  expect(lues).toMatchObject([{ roll: 95, success: false, secondeLecture: { success: false } }, { roll: 12, success: true, secondeLecture: { success: true } }]);
  expect(issues).toEqual(['suivi']);
});

describe('le Talent Discret', () => {
  it('en 4e, un Test simple de la plus haute des deux : réussi ou manqué tout entier', () => {
    const joue = (p: number, d: number, de: number) => {
      const { etapes, issues } = filer('espion-de-test', p, d, { de });
      return [etapes.map((e) => [e.teste && 'skill' in e.teste ? e.teste.skill?.id : undefined, e.second]), issues];
    };
    expect(joue(30, 60, 45)).toEqual([[['discretion', undefined]], ['suivi']]);
    expect(joue(60, 30, 45)).toEqual([[['perception', undefined]], ['suivi']]);
    expect(joue(30, 60, 75)).toEqual([[['discretion', undefined]], ['echec']]);
  });

  it('en 5e, la seule Discrétion ratée laisse choisir : suivre repéré, ou perdre l’homme sans être vu', () => {
    const cat = catalogueDuJeu5e();
    const joue = (p: number, d: number, choix?: string) => {
      const { etapes, issues } = filer('espion-de-test', p, d, { de: 45, cat, choix });
      return [etapes.map((e) => e.options?.map((o) => o.key)), issues];
    };
    expect(joue(60, 30, 'premiereSeule')).toEqual([[undefined, ['premiereSeule', 'secondeSeule']], ['repere']]);
    expect(joue(60, 30, 'secondeSeule')).toEqual([[undefined, ['premiereSeule', 'secondeSeule']], ['perdu']]);
    expect(joue(30, 60)).toEqual([[undefined], ['perdu']]);
  });
});
