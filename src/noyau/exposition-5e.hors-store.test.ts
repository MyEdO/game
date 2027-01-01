/** CRB 037 l.55-67 ; #6164 c.7652158286 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { effectiveChar } from '../engine/characteristics';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition, perteSansCritique} from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { deMax, deMin, deSelonLaPlage } from '../engine/dice.testkit';
import { LIVRE_D_EXPOSITION } from '../engine/expositionDeTest.testkit';
import { applyExposureFailure, drDExposition, exposureFailureRank, fixerLEcheanceDExposition } from '../engine/exposure';
import { applyHealWounds } from '../engine/healing';
import { avantageDuTest } from '../engine/reverseToken';
import { getTestPolicy } from '../engine/testPolicy';
import { cibleDuTest, cibleMesuree } from '../engine/tests';
import type { CharKey, Combatant, ItemInstance } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { draineEtapes, draineCascade, jeteursDe } from './cascade.testkit';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { rollBatchParticipant } from './jetDeLEtape';
import { exposureWaveBand, nextExposureWave } from './nightBands';
import { applyEffects } from './effets/effets';
import { faitsDe } from '../engine/faits';
import { nomDe } from '../engine/nom';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';
import { garanti } from '../lib/garanti';
import { COND } from '../engine/etatsNommes';

const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
const documents = {
  ...base,
  'regles.json': [...(base['regles.json'] ?? []), ...LIVRE_D_EXPOSITION['regles.json']],
  'skills.json': LIVRE_D_EXPOSITION['skills.json'],
  'stakes.json': [['exposition-nocturne', 'core-rulebook-5e'], ['exposition-delestage', 'livre-de-base']].map(([id, book]) => ({
    id, type: 'stakes' as const, label: id, cascade: 'nuit' as const, template: 'Résister.', form: 'descripteur' as const,
    source: { book, page: 170 },
  })),
} satisfies LivreDeTest;
const catalogue = composer(documents, { coeur: '5e', regles: { 'combat-mort-subite': 'off', 'exposition-dissipation-heures': 24 } });
const resistance = cibleDuTest(30, undefined, 0, getTestPolicy(catalogue));
const solde = (h: Combatant, characteristic: CharKey) => avantageDuTest(h, { characteristic }, 19, resistance, catalogue)?.solde ?? 0;
const heros = () => blesseDeTest(4, { id: 'h', camp: 'groupe', progression: '5e', fate: 0, characteristics: { endurance: 30, intelligence: 40 } });
const armure = (equipped: boolean): ItemInstance => ({ uid: 'a', label: 'Armure de test', kind: 'armor', pa: 8, enc: 3, qualities: [], equipped });

function installer(h: Combatant) {
  const { getState: get, setState: set } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  set({ party: [h], battle: null, scene: null });
  return { get, set, porteur: () => get().party[0] };
}

describe('Exposition et privations au cœur 5e', () => {
  it('le délai court dès la chute à zéro, y compris si le Test est résolu à l’aube', () => {
    const h = heros();
    const { get, porteur } = installer(h);
    applyExposureFailure(h, 3, deMax.int(1, 10), 'froid', get().gameTime, catalogue, perteSansCritique(catalogue), 120);
    get().avancerLHorloge(59);
    expect(porteur().dead).toBeFalsy();
    get().avancerLHorloge(1);
    expect(porteur().dead).toBe(true);
  });

  it.each([[30, 180], [9, 0]])('le délai peut être épuisé à la résolution (Endurance %i, %i minutes)', (endurance, minutes) => {
    const h = heros();
    h.characteristics.endurance = endurance;
    applyExposureFailure(h, 3, deMax.int(1, 10), 'chaleur', 480, catalogue, perteSansCritique(catalogue), minutes);
    expect(h.dead).toBe(true);
  });

  it.each([1, 100])('le camp tente son abri avant la mort par le froid, d100 = %i', (de) => {
    const cat = catalogueDuJeu5e();
    const h = heros();
    const compagnon = blesseDeTest(10, { id: 'a', camp: 'groupe', progression: '5e', fate: 0, characteristics: { endurance: 40, intelligence: 70 } });
    const scene = emptyScene('scene-test', 10, 10);
    scene.meteo = { temps: { id: 'neige' } };
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    set({ scene, party: [compagnon, h], battle: null, gameTime: 22 * 60 });
    for (const rang of [1, 2, 3]) applyExposureFailure(h, rang, deMax.int(1, 10), 'froid', get().gameTime, cat, perteSansCritique(cat));
    get().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    for (const c of get().party) get().fenetreChoisir('repos', 'pitance', 'rien', c.id);
    get().fenetreValider('repos');
    expect(get().gameTime).toBe(22 * 60);
    const etapes = draineEtapes(get, 60, () => de);
    expect(etapes.filter((e) => e.kind.startsWith('campement')).map((e) => [e.kind, jeteursDe(e)]), 'le Test du camp avant l’aube, sans Résistance (CRB 030 l.31)').toEqual([['campement', ['a']]]);
    expect(stacks(garanti(get().party.find((c) => c.id === 'a'), 'a', 'campeur'), COND.extenue) > 0, 'son matériel compensé par les DR du Test réussi, Exténué à l’aube sans lui').toBe(de === 100);
    expect(!!get().party.find((c) => c.id === h.id)?.dead).toBe(de === 100);
    expect(get().gameTime).toBeGreaterThan(22 * 60);
  });

  for (const volet of ['froid', 'chaleur'] as const) {
    it(`${volet} — le second échec élargit la portée du premier, le troisième ignore les PA`, () => {
      const h = heros();
      poserLInventaire(h, [armure(true)]);
      const echec = () => applyExposureFailure(h, exposureFailureRank(h, volet, catalogue), deMin.int(1, 10), volet, 0, catalogue, perteSansCritique(catalogue));
      echec();
      expect(solde(h, 'dexterite')).toBe(volet === 'froid' ? -1 : 0);
      expect(solde(h, 'intelligence')).toBe(volet === 'chaleur' ? -1 : 0);
      expect(solde(h, 'endurance')).toBe(0);
      echec();
      expect(solde(h, 'dexterite')).toBe(-1);
      expect(solde(h, 'intelligence')).toBe(-1);
      expect(avantageDuTest(h, { skill: { id: 'resistance' } }, 19, resistance, catalogue)).toMatchObject({ roll: 91, solde: -1 });
      expect(stacks(h, 'extenue', catalogue)).toBe(volet === 'chaleur' ? 2 : 0);
      expect(effectiveChar(h, 'intelligence', catalogue)).toBe(40);
      expect(echec().wounds).toBe(1);
      expect(h.wounds.current).toBe(3);
    });

    it(`${volet} — zéro PB, Inconscient sans critique puis mort après BE heures malgré les soins`, () => {
      const h = heros();
      const { get, porteur } = installer(h);
      poserLInventaire(h, [armure(true)]);
      const t = get().gameTime;
      const r = applyExposureFailure(h, 3, deMax.int(1, 10), volet, t, catalogue, perteSansCritique(catalogue));
      expect(r.wounds).toBe(7);
      expect(hasCondition(h, 'inconscient', catalogue)).toBe(true);
      expect(faitsDe(r.log).filter((f) => f.genre === 'etat' && f.id === 'inconscient'), 'l’Inconscient dit par son fait').toMatchObject([{ genre: 'etat', cible: h.id, id: 'inconscient', valeur: 1 }]);
      expect(r.log.slice(-1), 'puis l’échéance').toEqual([{ sorte: 'fait', fait: { genre: 'privation', cible: h.id, camp: 'groupe', besoin: volet, valeur: 0, heuresAvantMort: 3 }, nom: nomDe(h) }]);
      expect(h.criticalWounds ?? 0).toBe(0);
      const peril = h.activeEffects!.find((e) => e.perilDExposition);
      expect(peril?.duration).toEqual({ scale: 'clock', until: t + 180 });
      peril!.effectId = 'intemperies-du-camp';
      expect(applyHealWounds(h, 2, [], {}, catalogue)).toBe(2);
      fixerLEcheanceDExposition(h, t + 30, catalogue);
      get().avancerLHorloge(179);
      expect(porteur().dead).toBeFalsy();
      get().avancerLHorloge(1);
      expect(porteur().dead).toBe(true);
    });
  }

  it('une protection même brève écarte le danger, le répit seul dissipe les Désavantages', () => {
    const h = heros();
    const { get, porteur } = installer(h);
    const t = get().gameTime;
    applyExposureFailure(h, 1, deMax.int(1, 10), 'froid', t, catalogue, perteSansCritique(catalogue));
    applyExposureFailure(h, 3, deMax.int(1, 10), 'froid', t, catalogue, perteSansCritique(catalogue));
    h.activeEffects!.push({ label: 'Abri magique', bonus: 0, weatherImmune: true, duration: { scale: 'clock', until: t + 10 } });
    get().avancerLHorloge(180);
    expect(porteur().dead).toBeFalsy();
    expect(solde(porteur(), 'agilite')).toBe(-1);
    get().avancerLHorloge(21 * 60 + 1);
    expect(solde(porteur(), 'agilite')).toBe(0);
  });

  it.each([['chaleur', false], ['froid', true]] as const)('une protection contre la seule chaleur, péril de %s : mort %s (DPG 34 l.201)', (volet, mort) => {
    const h = heros();
    const { get, porteur } = installer(h);
    const t = get().gameTime;
    applyExposureFailure(h, 3, deMax.int(1, 10), volet, t, catalogue, perteSansCritique(catalogue));
    h.activeEffects!.push({ label: 'Fournaise', bonus: 0, passive: [{ op: 'weatherWard', volet: 'chaleur' }], duration: { scale: 'clock', until: t + 600 } });
    get().avancerLHorloge(180);
    expect(!!porteur().dead).toBe(mort);
  });

  it('la faim et la soif cumulent leurs Désavantages sans baisser le profil', () => {
    const h = heros();
    h.hunger = { days: 2, tests: 1, failures: 1 };
    h.thirst = { days: 1, tests: 1, failures: 1 };
    expect(solde(h, 'force')).toBe(-1);
    expect(solde(h, 'sociabilite')).toBe(-1);
    expect(solde(h, 'agilite')).toBe(0);
    h.hunger.failures++;
    h.thirst.failures++;
    expect(solde(h, 'agilite')).toBe(-2);
    expect(effectiveChar(h, 'endurance', catalogue)).toBe(30);
  });

  /** CRB 100 l.46 ; CRB 037 l.57-59 */
  it('au repos, un couchage dans le paquetage ajoute 2 DR contre le froid à chaque vague', () => {
    const h = heros();
    const sac: ItemInstance = {
      uid: 's', kind: 'misc', label: 'Duvet de test', equipped: false, enc: 1, qualities: [], capabilities: { couchage: true },
    };
    const manteau = { ...sac, uid: 'm', label: 'Manteau de test', equipped: true, capabilities: { weatherProtection: true } };
    poserLInventaire(h, [manteau, sac, { ...sac, uid: 'bis' }]);
    expect(drDExposition(h, 'froid', catalogueDuJeu5e(), true)).toMatchObject([{ label: sac.label, dr: 2 }]);
    expect(drDExposition(h, 'chaleur', catalogueDuJeu5e())).toMatchObject([{ dr: 1 }]);
    const bande = (auRepos?: boolean) => exposureWaveBand([h], {
      route: 'exposition-nocturne', volet: 'froid', difficulte: 'intermediaire', vagues: 2, etape: null, auRepos,
      stake: stakeRef('nuit', 'exposition-nocturne', undefined, catalogue),
    }, catalogue).bande[0];
    const scene = bande().participants![0];
    expect(scene.modsDR ?? []).toEqual([]);
    const jet = deSelonLaPlage(() => 41);
    const sansRepos = rollBatchParticipant(scene, jet);
    const premiere = bande(true);
    for (const vague of [premiere, nextExposureWave(installer(h).get, premiere)[0]]) {
      const ligne = vague.participants![0];
      expect(ligne.modsDR).toMatchObject([{ label: sac.label, dr: 2 }]);
      expect(rollBatchParticipant(ligne, jet)).toMatchObject({ target: sansRepos.target, sl: sansRepos.sl + 2 });
    }
    expect(drDExposition(h, 'chaleur', catalogue, true)).toMatchObject([{ dr: 1 }]);
    expect(drDExposition(h, 'froid', composer(documents, { coeur: '4e', regles: {} }), true)).toEqual([]);
    poserLInventaire(h, [{ ...sac, capabilities: { placesDAbri: 4 } }]);
    expect(drDExposition(h, 'froid', catalogue, true)).toEqual([]);
  });

  it('la chaleur accorde 1 DR sans armure portée et laisse le paquetage après un échec', () => {
    const h = heros();
    poserLInventaire(h, [armure(true)]);
    expect(drDExposition(h, 'chaleur', catalogue)).toEqual([]);
    poserLInventaire(h, [armure(false)]);
    expect(drDExposition(h, 'chaleur', catalogue)).toMatchObject([{ dr: 1 }]);
    expect(drDExposition(h, 'froid', catalogue)).toEqual([]);
    const { get, set, porteur } = installer(h);
    applyEffects(get, set, [{ type: 'exposureNight', kind: 'chaleur', count: 2, target: 'groupe' }]);
    expect(draineCascade(get, 10, () => 99)).not.toContain('exposition-delestage');
    expect(exposureFailureRank(porteur(), 'chaleur', catalogue)).toBe(3);
    expect(porteur().items).toHaveLength(1);
  });
});

/** La règle « encombrement » de la suite : sans rangée au cœur 4e, sa variante 5e pose la source de Désavantage. */
const REGLE_D_ENCOMBREMENT = {
  id: 'encombrement', type: 'regles', label: 'Surcharge de test', desc: 'Règle de test.', source: { book: 'livre-de-base', page: 293 },
  variants: [{
    when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 299 },
    rangees: [{ id: 'resister-a-l-extenue', label: 'Surcharge de test', sens: 'desavantage', famille: 'circonstance' }],
  }],
} satisfies NonNullable<LivreDeTest['regles.json']>[number];

describe('Exposition à la chaleur d’un porteur Surchargé (CRB 085 l.34 ; CRB 037 l.59)', () => {
  const livre = { ...documents, 'regles.json': [...documents['regles.json'].filter((r) => r.id !== 'encombrement'), REGLE_D_ENCOMBREMENT] } satisfies LivreDeTest;
  const sous = (coeur: '4e' | '5e') => composer(livre, { coeur, regles: {} });
  const surcharge = (): Combatant => {
    const h = heros();
    poserLInventaire(h, [{ uid: 'lest', label: 'Lest de test', kind: 'misc', enc: 40, qualities: [], equipped: false }]);
    return h;
  };
  const sources = (h: Combatant, volet: 'froid' | 'chaleur', coeur: '4e' | '5e') => exposureWaveBand([h], {
    route: 'exposition-nocturne', volet, difficulte: 'intermediaire', vagues: 1, etape: null,
    stake: stakeRef('nuit', 'exposition-nocturne', undefined, sous(coeur)),
  }, sous(coeur)).bande[0].participants!.flatMap((p) => cibleMesuree(p).sources ?? []);

  it('cœur 5e : le Test de chaleur du Surchargé porte le Désavantage de sa règle ; ni le froid, ni le porteur léger', () => {
    expect(sources(surcharge(), 'chaleur', '5e')).toMatchObject([{ sens: 'desavantage', cause: 'regles/encombrement/resister-a-l-extenue' }]);
    expect(sources(surcharge(), 'froid', '5e')).toEqual([]);
    expect(sources(heros(), 'chaleur', '5e')).toEqual([]);
  });

  it('cœur 4e : le Test de chaleur du Surchargé ne porte aucune source', () => {
    expect(sources(surcharge(), 'chaleur', '4e')).toEqual([]);
  });
});
