/**
 * Interlude « Entre deux aventures » (LDB 22-23) : ouverture (événements d100, Activités =
 * min(3, semaines)), clôture (« Avec le pouvoir », Argent à gaspiller, Revenus, le temps passe),
 * Effet d'éditeur `interlude`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyEffects } from './combatEffects';
import { devisDeCloture, evenementDuJet } from './verdictsDInterlude';
import { placeDuHeros, reserveDuGroupe } from './compagnies';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { gagesHebdo, semaineCourante } from '../engine/gages';
import { faitsDe } from '../engine/faits';
import { engage } from './creation/engagement.testkit';
import { carriereDeLEngagement } from './creation/engagement';
import { t } from '../i18n';
import { toBrass, fromBrass } from '../engine/money';
import { partyMoneyTotal, creditBourse, drainGroup } from './bourseFlow';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { species } from '../data';
import { setDataset, resetData } from '../data/overrides';
import { entreeDeDonnee } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { actorStatus, statutTenu } from '../engine/social';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Événement d'un héros, dé EXIGÉ : sans l'option « Dés fixés », le dé tombe à l'ouverture (#942 L7)
 *  — un `evenement` absent ici signifierait un tirage resté en attente, jamais un défaut de type. La rangée se lit sur la
 *  table que l'Événement porte. */
function eventOf(st: { evenement?: { tableId: string; roll: number } }) {
  expect(st.evenement, 'dé d’Événement non tiré à l’ouverture').toBeDefined();
  return evenementDuJet(st.evenement!.tableId, st.evenement!.roll);
}

/** Les Activités qu'ôtent les ops de la ligne tirée. LDB 22 l.52, l.87, l.123 */
const perteDe = (ev: ReturnType<typeof evenementDuJet>): number => -ev.ops.reduce((n, o) => n + (o.op === 'activitesDIntermede' ? o.delta : 0), 0);
describe('Interlude — flux start/end', () => {
  beforeEach(() => {
    const a = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    const b = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 2 });
    banc.setState({ party: [a, b] });
    banc.getState().lancerLaScene(testScene());
    creditBourse(banc.getState, banc.setState, banc.getState().party[0].id, fromBrass(1000)); // bourse perso de départ (#531)
    banc.getState().ensemencerLeTirage(11);
  });

  it('ouvrirLInterlude : événements tirés par héros, Activités = min(3, semaines), écran dédié', () => {
    banc.getState().ouvrirLInterlude(2);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    const itl = banc.getState().interlude!;
    expect(itl).toBeTruthy();
    expect(banc.getState().screen).toBe('interlude');
    const states = Object.values(itl.perHero);
    expect(states).toHaveLength(2);
    for (const [heroId, st] of Object.entries(itl.perHero)) {
      expect(st.evenement?.roll).toBeGreaterThanOrEqual(1);
      expect(st.evenement?.roll).toBeLessThanOrEqual(100);
      const ev = eventOf(st);
      // Activités : 2 semaines → 2, moins l'éventuelle perte d'événement (cohérence roll↔ops).
      expect(st.left).toBe(Math.max(0, 2 - perteDe(ev)));
      // Le journal désigne la rangée tirée pour le héros.
      const nom = nomDe(banc.getState().party.find((h) => h.id === heroId)!);
      expect(banc.getState().journal).toContainEqual(entreeDeDonnee({ category: 'effectTableRows', id: ev.id }, { nature: 'evenementDuHeros', nom }));
    }
  });

  it('ouvrirLInterlude : 5 semaines → max 3 Activités (« maximum de trois », LDB 23 l.5)', () => {
    banc.getState().ouvrirLInterlude(5);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    for (const st of Object.values(banc.getState().interlude!.perHero)) {
      const ev = eventOf(st);
      expect(st.left).toBe(Math.max(0, 3 - perteDe(ev)));
    }
  });

  it('la validation de l’interlude : Argent à gaspiller (bourse → Revenus seuls) sous sa règle, retour campagne, le temps passe', () => {
    reglerLaPartie('argent-a-gaspiller', true);
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    const itl = banc.getState().interlude!;
    const heroId = Object.keys(itl.perHero)[0];
    itl.perHero[heroId].revenueBrass = 120; // Revenus simulés (l'Activité arrive en P2)
    const t0 = banc.getState().gameTime;
    banc.getState().fenetreValider('interlude');
    expect(banc.getState().interlude).toBeNull();
    expect(banc.getState().screen).toBe('campaign');
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(120); // tout le reste a été gaspillé, seuls les Revenus perso subsistent
    expect(banc.getState().gameTime).toBeGreaterThan(t0); // 7 jours de repos écoulés
    retablirLaPartie('argent-a-gaspiller');
  });

  // #897 : `ouvrirLInterlude` reconstruit `perHero` À NEUF (`InterludeState.perHero`, doc ci-dessus) —
  // un Artisanat/Rituel en cours doit donc vivre AILLEURS pour survivre à la clôture. Sonde chiffrée :
  // entamer (mutation directe, comme `craftStart`/`openRitualFocus`), clôturer, rouvrir, constater la
  // reprise au MÊME point (`Combatant.craft`/`Combatant.ritual`, `engine/types.ts`).
  it('#897 : un Artisanat/Rituel en cours SURVIT à la clôture ET à la réouverture d’un interlude', () => {
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    const h = banc.getState().party[0];
    h.craft = { trappingId: 'dague', tier: 'bronze', avail: 'commune', atouts: [], defauts: [], drDone: 3, drTarget: 5, difficulty: 'accessible' };
    h.ritual = { spellId: 'graver-une-pierre-d-ogham', drDone: 7, drTarget: 25 };
    banc.getState().fenetreValider('interlude');
    expect(banc.getState().interlude).toBeNull(); // clôture EFFECTIVE (`interlude` reconstruit à neuf au prochain `ouvrirLInterlude`)
    expect(banc.getState().party[0].craft).toEqual({ trappingId: 'dague', tier: 'bronze', avail: 'commune', atouts: [], defauts: [], drDone: 3, drTarget: 5, difficulty: 'accessible' });
    expect(banc.getState().party[0].ritual).toEqual({ spellId: 'graver-une-pierre-d-ogham', drDone: 7, drTarget: 25 });
    banc.getState().ouvrirLInterlude(1); // réouverture : `perHero` neuf, `craft`/`ritual` restent au héros
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    expect(banc.getState().party[0].craft?.drDone).toBe(3);
    expect(banc.getState().party[0].ritual?.drDone).toBe(7);
  });

  it('sous la règle `argent-a-gaspiller`, la clôture NOURRIT le groupe (LDB 23 l.17) — pas de famine sur 3 semaines', () => {
    reglerLaPartie('argent-a-gaspiller', true);
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    const before = banc.getState().party.map((h) => h.wounds.current);
    banc.getState().fenetreValider('interlude'); // 21 jours — sans le couvert, la Faim RAW tuerait le groupe
    const party = banc.getState().party;
    party.forEach((h, i) => expect(h.wounds.current, h.label).toBeGreaterThanOrEqual(before[i]));
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'privation'), 'aucune privation').toEqual([]);
    expect(party.map((h) => h.hunger?.tests ?? 0), 'aucun Test de Faim').toEqual(party.map(() => 0));
    retablirLaPartie('argent-a-gaspiller');
  });

  it('« Avec le pouvoir » : Niveau 3 sans Revenus → retombe au Niveau 2 (LDB 23 l.33)', () => {
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    const hero = banc.getState().party[0];
    hero.careerLevel = 3;
    banc.getState().fenetreValider('interlude');
    expect(banc.getState().party[0].careerLevel).toBe(2);
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'niveauDeCarriere')).toEqual([
      { genre: 'niveauDeCarriere', cible: hero.id, camp: 'groupe', valeur: -1, niveau: 2, raison: 'sansRevenus' },
    ]);
  });

  it.each([[true, 3], [false, 2]])('Tueur de Niveau 3 sans Revenus, dispense %s → Niveau %i (LSS 50 l.29)', (dispense, niveau) => {
    banc.recomposer(catalogueDuBanc({ 'interlude-tueur-sans-devoirs': dispense }));
    const tueur = createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'tueur', label: 'T', seed: 3 });
    tueur.careerLevel = 3;
    banc.setState({ party: [tueur], interlude: null });
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState);
    banc.getState().fenetreValider('interlude');
    expect(banc.getState().party[0].careerLevel).toBe(niveau);
  });

  it('Effet d’éditeur interlude : applyEffects ouvre l’interlude', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'interlude', weeks: 2 }]);
    expect(banc.getState().interlude?.weeks).toBe(2);
    expect(banc.getState().screen).toBe('interlude');
  });

  it('en combat : refusé', () => {
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    expect(banc.getState().interlude).toBeNull();
  });

  it('règle interlude-actif OFF : l’effet interlude est ignoré silencieusement', () => {
    banc.recomposer(catalogueDuBanc({ 'interlude-actif': false }));
    applyEffects(banc.getState, banc.setState, [{ type: 'interlude', weeks: 2 }]);
    expect(banc.getState().interlude).toBeNull();
  });

  it('interlude-devoir-elfique (défaut) : un elfe ≥3 semaines perd 1 Activité (devoir)', () => {
    const elf = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'E', seed: 3 });
    elf.species = 'hauts-elfes';
    banc.setState({ party: [elf], interlude: null });
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    const st = banc.getState().interlude!.perHero[elf.id];
    const ev = eventOf(st);
    expect(st.left).toBe(Math.max(0, 3 - perteDe(ev) - 1)); // −1 devoir elfique
  });

  it('interlude-devoir-elfique OFF : l’elfe garde son Activité', () => {
    banc.recomposer(catalogueDuBanc({ 'interlude-devoir-elfique': false }));
    const elf = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'E', seed: 3 });
    elf.species = 'hauts-elfes';
    banc.setState({ party: [elf], interlude: null });
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    const st = banc.getState().interlude!.perHero[elf.id];
    const ev = eventOf(st);
    expect(st.left).toBe(Math.max(0, 3 - perteDe(ev))); // pas de devoir
  });

  it('le devoir suit le groupe `elfe` de l’espèce (`grantGroups`), pas son id : groupe retiré → pas de devoir', () => {
    setDataset('species', species.map((s) => (s.id === 'hauts-elfes' ? { ...s, grantGroups: s.grantGroups.filter((g) => g !== 'elfe') } : s)));
    banc.recomposerSurLaBase();
    const elf = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'E', seed: 3 });
    elf.species = 'hauts-elfes';
    banc.setState({ party: [elf], interlude: null });
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState);
    const st = banc.getState().interlude!.perHero[elf.id];
    const ev = eventOf(st);
    resetData();
    expect(st.left).toBe(Math.max(0, 3 - perteDe(ev)));
  });
});

describe('Intermède — toutes les Blessures rendues à l’ouverture en 5e (CRB 044 l.19)', () => {
  it('le héros 5e repart plein, le héros 4e garde ses Blessures', () => {
    const blesse = (label: string, seed: number) => {
      const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed });
      return { ...h, wounds: { ...h.wounds, current: 1 } };
    };
    banc.setState({ party: [{ ...blesse('Cinq', 1), progression: '5e' as const }, blesse('Quatre', 2)] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().ensemencerLeTirage(11);
    banc.getState().ouvrirLInterlude(1);
    const [cinq, quatre] = banc.getState().party;
    expect(cinq.wounds.current).toBe(cinq.wounds.max);
    expect(quatre.wounds.current).toBe(1);
  });

  it('la réserve de la compagnie du groupe repart pleine en 5e, blessée en 4e ; l’ouverture règle ses gages de la semaine (CRB 101 l.17 ; LDB 75 l.5)', () => {
    const blesse = (label: string, seed: number) => {
      const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed });
      return { ...h, wounds: { ...h.wounds, current: 1 } };
    };
    const chef = withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Chef', seed: 3 }), progression: '5e' as const }, { gold: 20, silver: 0, brass: 0 }, idsDeTest);
    const cinq = { ...blesse('Réserve cinq', 4), progression: '5e' as const };
    const quatre = blesse('Réserve quatre', 5);
    banc.setState({ party: [chef] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().ensemencerLeTirage(11);
    const main = { ...blesse('Homme de main', 6), progression: '5e' as const, gages: { payeeJusqua: semaineCourante(banc.getState()) } };
    const [c] = banc.getState().compagnies;
    banc.setState({ compagnies: [{ ...c, reserve: [cinq, quatre, main].map((heros) => ({ heros, lieu: null })) }] });
    const reserve = () => reserveDuGroupe(banc.getState()).map((m) => m.heros);

    banc.getState().ouvrirLInterlude(1);
    expect(reserve().map((h) => h.wounds.current)).toEqual([cinq.wounds.max, 1, main.wounds.max]);
    expect(reserve().find((h) => h.id === main.id)?.gages, 'les gages de la semaine réglés dès l’ouverture').toEqual({ payeeJusqua: main.gages.payeeJusqua + 1 });

    draineCascade(banc.getState);
    const devis = devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! });
    expect(devis.jours, 'une semaine d’interlude, huit jours (CRB 038 l.214)').toBe(8);
    banc.getState().fenetreValider('interlude');
    draineCascade(banc.getState);
    const s = banc.getState();
    expect(s.interlude).toBeNull();
    expect(s.gameTime, 'la semaine passée jusqu’à la reprise du devis').toBe(devis.reprise);
    expect(semaineCourante(s), 'une semaine franchie').toBeGreaterThan(main.gages.payeeJusqua);
    expect(reserve().find((h) => h.id === main.id)?.gages, 'les gages de la semaine réglés').toEqual({ payeeJusqua: semaineCourante(s) });
  });
});

describe('Intermède — les gages des semaines de l’interlude réglés à son ouverture, avant le gaspillage (CRB 044 l.25 ; CRB 101 l.13)', () => {
  beforeEach(() => reglerLaPartie('conscience-professionnelle', false));

  /** Le chef et son homme de main à gages `m`, embauché au geste du noyau, le chef gardant `reste` après l'embauche ;
   *  l'interlude d'une semaine ouvert. Rend la semaine de l'embauche et les faits de gages depuis l'ouverture. */
  function interludeAvecUnHommeDeMain(reste: number) {
    banc.getState().lancerLaScene(testScene());
    banc.getState().recruterLeHeros(engage('chef'));
    drainGroup(banc.getState, banc.setState, fromBrass(toBrass(bourseOf(placeDuHeros(banc.getState(), 'chef')!.heros))));
    creditBourse(banc.getState, banc.setState, 'chef', fromBrass(toBrass(gagesHebdo(statutTenu(carriereDeLEngagement(engage('m'))))) + reste));
    banc.getState().recruterLeHeros(engage('m'), undefined, { aGages: true });
    banc.getState().ensemencerLeTirage(11);
    const semaine = semaineCourante(banc.getState());
    const faits = faitsDe(banc.getState().journal).length;
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState);
    return { semaine, gages: () => faitsDe(banc.getState().journal).slice(faits).filter((f) => f.genre === 'gages') };
  }

  it('le chef a l’argent : la semaine payée à l’ouverture, une fois ; sous la règle `argent-a-gaspiller`, le gaspillage du devis lu avant la validation est celui appliqué', () => {
    reglerLaPartie('argent-a-gaspiller', true);
    const { semaine, gages } = interludeAvecUnHommeDeMain(10_000);
    const hebdo = toBrass(gagesHebdo(actorStatus(placeDuHeros(banc.getState(), 'm')!.heros)));
    expect(placeDuHeros(banc.getState(), 'm')?.heros.gages, 'réglé dès l’ouverture jusqu’à la semaine de la reprise').toEqual({ payeeJusqua: semaine + 1 });
    expect(gages(), 'la paie à l’ouverture').toEqual([expect.objectContaining({ cible: 'm', valeur: hebdo })]);
    const devis = devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! });
    banc.getState().fenetreValider('interlude');
    draineCascade(banc.getState);
    const s = banc.getState();
    expect(s.interlude).toBeNull();
    expect(semaineCourante(s), 'une semaine franchie').toBe(semaine + 1);
    expect(placeDuHeros(s, 'm')?.heros.gages, 'l’homme de main reste').toEqual({ payeeJusqua: semaineCourante(s) });
    expect(gages(), 'une seule paie').toHaveLength(1);
    expect(s.journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.source?.libelle === t('if.gaspillage') ? [[e.fait.cible, e.fait.valeur]] : [])), 'le gaspillage annoncé est le gaspillage appliqué').toEqual(devis.gaspillages.map((g) => [g.heroId, -g.brass]));
    expect(s.party.reduce((n, h) => n + toBrass(bourseOf(h)), 0), 'les bourses brûlées').toBe(0);
    retablirLaPartie('argent-a-gaspiller');
  });

  it('le chef n’a plus rien après l’embauche : l’homme de main part impayé dès l’ouverture', () => {
    const { gages } = interludeAvecUnHommeDeMain(0);
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
    expect(gages()).toEqual([expect.objectContaining({ cible: 'm', valeur: 0, depart: 'impaye' })]);
    expect(banc.getState().interlude?.perHero.m, 'l’homme de main parti ne participe pas').toBeUndefined();
  });
});
