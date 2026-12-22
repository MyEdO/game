/** La fin de séance à l'écran : ses cases, ce qu'elles valent et ce que chaque édition ouvre. LDB 05 l.793-841 ;
 *  LDB 17 l.81 ; CRB 017 l.23-25, l.70 ; CRB 116 l.35 ; MyEdO/game#7160 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { initialNet } from '../noyau/etat';
import type { Jeu } from '../noyau/index';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import type { Bouton, Element, Entite } from './elements';
import { zonesDeLaSeance } from './seance';

const banc = (party: Combatant[]) => {
  const b = ouvrirLeBanc();
  b.setState({ party, net: { ...initialNet(), gmSeat: 0 }, finDeSeance: { heros: {}, groupe: {} } });
  return b;
};
const heros = (id: Parameters<typeof herosDeScenario>[1], patch: Partial<Combatant> = {}): Combatant => Object.assign(herosDeScenario(idsDeTest, id), patch);
const lire = (etat: Jeu, h: Combatant) => {
  const e = zonesDeLaSeance(etat)['seance.heros']!.find((x) => x.id === `heros/${h.id}`)!;
  const champs = e.elements.filter((x): x is Entite => x.type === 'entite');
  const boutons = (els: Element[]) => els.filter((x): x is Bouton => x.type === 'bouton');
  return {
    gains: e.elements.flatMap((x) => (x.type === 'ligne' && x.id.startsWith('gain/') ? [[x.id, x.texte]] : [])),
    cases: Object.fromEntries(champs.map((c) => [c.id, boutons(c.elements).map((b) => [b.id, b.detail, b.presse])])),
    formulaires: champs.filter((c) => c.elements.some((x) => x.type === 'formulaire')).map((c) => c.id),
    champs,
  };
};

describe('la fin de séance en zones', () => {
  it('aucune zone hors de la fin de séance', () => {
    expect(zonesDeLaSeance(ouvrirLeBanc().getState())).toEqual({});
  });

  it('4e : Motivation et deux Ambitions, chaque case à son gain ; cochées, elles s’additionnent à celles du groupe', () => {
    const h = heros('tueur', { resolve: 0 });
    const b = banc([h]);
    expect(lire(b.getState(), h)).toMatchObject({
      gains: [['gain/px', t('ecran.px', { px: '+0' })]],
      cases: {
        motivation: [['motivation', t('ecran.seance.gain.determination', { n: '+1' }), false]],
        ambitionShort: [['ambitionPersonnelleCourte', t('ecran.px', { px: '+50' }), false]],
        ambitionLong: [['ambitionPersonnelleLongue', t('ecran.px', { px: '+500' }), false]],
      },
      formulaires: [],
    });
    b.getState().fenetreChoisir('finDeSeance', 'motivation', true, h.id);
    b.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleCourte', true, h.id);
    b.getState().fenetreChoisir('finDeSeance', 'ambitionCourte', true);
    const v = lire(b.getState(), h);
    expect(v.gains).toEqual([['gain/px', t('ecran.px', { px: '+100' })], ['gain/determination', t('ecran.seance.gain.determination', { n: '+1' })]]);
    expect(v.formulaires).toEqual(['ambitionShort']);
    expect(zonesDeLaSeance(b.getState())['seance.groupe']!.map((x) => [x.id, x.presse, x.detail])).toEqual([
      ['ambitionCourte', true, t('ecran.seance.aChaqueHeros', { gain: t('ecran.px', { px: '+50' }) })],
      ['ambitionLongue', false, t('ecran.seance.aChaqueHeros', { gain: t('ecran.px', { px: '+500' }) })],
    ]);
  });

  it('ce que l’écran annonce est ce que `fenetreValider` crédite, Homme de main compris', () => {
    const patron = heros('tueur', { xp: 0 });
    const homme = heros('soldat', { xp: 0, patron: patron.id });
    const b = banc([patron, homme]);
    b.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleLongue', true, patron.id);
    b.getState().fenetreChoisir('finDeSeance', 'ambitionCourte', true);
    const vus = zonesDeLaSeance(b.getState())['seance.heros']!.map((e) => e.elements.find((x) => x.id === 'gain/px'));
    b.getState().fenetreValider('finDeSeance');
    const xp = b.getState().party.map((h) => h.xp);
    expect(xp[0]).toBe(550);
    expect(vus.map((l) => l?.type === 'ligne' && l.texte)).toEqual(b.getState().party.filter((_, i) => vus[i]).map((h) => t('ecran.px', { px: `+${h.xp}` })));
  });

  it('5e : une seule Ambition, son progrès et son accomplissement ; ni Motivation ni court terme', () => {
    const h = heros('tueur', { progression: '5e' });
    const v = lire(banc([h]).getState(), h);
    expect(v.cases).toEqual({ ambitionLong: [
      ['ambitionPersonnelleProgres', t('ecran.px', { px: '+50' }), false], ['ambitionPersonnelleLongue', t('ecran.px', { px: '+250' }), false],
    ] });
  });

  it('ce que le héros n’a pas écrit se dit ; la case se décoche par son geste', () => {
    const h = heros('tueur', { motivation: 'La gloire', details: undefined });
    const b = banc([h]);
    const [motivation, court] = lire(b.getState(), h).champs;
    expect(motivation.elements.find((x) => x.id === 'ecrit')).toMatchObject({ texte: 'La gloire' });
    expect(court.elements.find((x) => x.id === 'absent')).toMatchObject({ texte: t('ecran.seance.absent.ambitionShort') });
    b.getState().fenetreChoisir('finDeSeance', 'motivation', true, h.id);
    const bouton = lire(b.getState(), h).champs[0].elements.find((x) => x.id === 'motivation');
    expect(bouton).toMatchObject({ presse: true, jeu: { type: 'fenetreChoisir', args: ['finDeSeance', 'motivation', false, h.id] } });
  });

  it('sans MJ, chaque case est fermée et dit pourquoi', () => {
    const h = heros('tueur');
    const b = banc([h]);
    b.setState({ net: initialNet() });
    for (const x of zonesDeLaSeance(b.getState())['seance.groupe']!) expect(x.refus).toBeTruthy();
  });
});
