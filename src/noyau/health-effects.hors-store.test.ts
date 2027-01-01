/**
 * Effets d'éditeur de SANTÉ rendus authorables (audit jouabilité §B) : imposer la Faim (LDB 18),
 * l'Exposition froid/chaleur (LDB 18), et ouvrir les jeux de taverne (NADJ 54). Chacun s'applique
 * via `applyEffects` et réutilise son moteur PUR existant (provisions / exposure / tavernFlow).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects, runFlow } from './effets/effets';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { applierDe } from './cascade';
import { draineCascade } from './cascade.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { effectiveChar } from '../engine/characteristics';
import type { WorldMap } from './worldMap';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { ItemInstance } from '../engine/types';
import { redigerLEntree } from '../hote/journal';
import { entreeDeGeste } from '../engine/journal';
import { faitsDe, nomDeSource } from '../engine/faits';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { drFixe, verdictFixe, issue } from '../engine/tests.testkit';
import { t } from '../i18n';
import { moralDe, moralDeTest } from '../engine/moralDeTest.testkit';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Les faits de privation du journal du banc (`faitDePrivation`). */
const privationsDuJournal = () => faitsDe(banc.getState().journal).filter((f) => f.genre === 'privation');

beforeEach(() => {
  banc.getState().ensemencerLeTirage(7);
});

describe('Effet inflictHunger (LDB 18 l.335-341)', () => {
  it('1 jour affamé → 1ᵉʳ échec : −10 en Force et en Endurance (via le pool de faim)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    const baseF = effectiveChar(party[0], 'force');
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictHunger', jours: 1, target: 'heros', heroId: party[0].id }]);
    const h = banc.getState().party[0];
    expect(h.hunger?.failures).toBe(1);
    expect(effectiveChar(h, 'force')).toBe(baseF - 10); // 1ᵉʳ échec = −10 F/E (hungerCharPenalties)
  });

  it('2 jours → 2ᵉ échec : Dégâts encaissés (1d10 ignorant les PA, min 1) sur tout le groupe', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
    const before = party.map((h) => h.wounds.current);
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictHunger', jours: 2, target: 'groupe' }]);
    expect(draineCascade(banc.getState, 20, () => 10), 'un dé à la porte par héros').toEqual(['privationDe', 'privationDe']);
    const after = banc.getState().party;
    expect(after[0].hunger?.failures).toBe(2);
    // 2ᵉ échec → au moins 1 Blessure sur chaque héros.
    expect(after[0].wounds.current).toBeLessThan(before[0]);
    expect(after[1].wounds.current).toBeLessThan(before[1]);
  });

  it('le 2ᵉ échec aggrave la Faim, puis le fait de Blessures dit la perte réelle (LDB 18 l.340)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictHunger', jours: 2, target: 'heros', heroId: party[0].id }]);
    draineCascade(banc.getState, 20, () => 1);
    const id = party[0].id;
    expect(faitsDe(banc.getState().journal).filter((f) => f.cible === id && (f.genre === 'privation' || f.genre === 'blessures'))).toEqual([
      { genre: 'privation', cible: id, camp: 'groupe', besoin: 'faim', valeur: 1 },
      { genre: 'blessures', cible: id, camp: 'groupe', valeur: -3 }, // #6093
      { genre: 'privation', cible: id, camp: 'groupe', besoin: 'faim', valeur: 1, aggrave: true },
      { genre: 'blessures', cible: id, camp: 'groupe', valeur: -1 }, // #6093
      { genre: 'blessures', cible: id, camp: 'groupe', valeur: -1, mitigation: { pa: 'ignores', be: 'deduit' } }, // d10 posé à 1, au moins 1 Dégât
    ]);
  });

  it('journalise l’affliction : le 1ᵉʳ échec fait tomber le héros dans la Faim, sans Dégâts (l.340)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictHunger', jours: 1, target: 'heros', heroId: party[0].id }]);
    expect(privationsDuJournal()).toEqual([{ genre: 'privation', cible: party[0].id, camp: 'groupe', besoin: 'faim', valeur: 1 }]);
  });
});

/** Pose un jet DÉTERMINISTE sur chaque rangée de l'étape COURANTE puis valide (aucun RNG en jeu). */
function commitRows(results: { roll: number; target: number; sl: number; success: boolean }[]): void {
  const pc = banc.getState().pendingCascade!;
  const st = pc.participants[pc.cursor];
  const participants = st.participants!.map((p, k) => ({ ...p, result: { ...results[k], ...issue(results[k].sl, results[k].success) } }));
  banc.setState({ pendingCascade: { ...pc, participants: pc.participants.map((x, i) => (i === pc.cursor ? { ...x, participants } : x)) } });
  banc.getState().jetValider('cascade');
}

/** L'étape courante de la cascade ouverte. */
const current = () => { const pc = banc.getState().pendingCascade!; return pc.participants[pc.cursor]; };

describe('Effet exposureNight (LDB 18 l.324-332) — BANDE influençable par VAGUE (#1117 L3)', () => {
  it('froid → UNE bande (la 1ʳᵉ vague) portant le nombre TOTAL de vagues, une rangée par héros, AUCUN jet résolu', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party, pendingCascade: null, journal: [] });
    banc.getState().ensemencerLeTirage(3); // graine dont les jets échoueraient s'ils roulaient inline
    const beforeW = banc.getState().party[0].wounds.current;
    applyEffects(banc.getState, banc.setState, [{ type: 'exposureNight', kind: 'froid', count: 4, target: 'heros', heroId: party[0].id }]);
    const pc = banc.getState().pendingCascade;
    expect(pc).not.toBeNull(); // le jet est DIFFÉRÉ en modale, pas roulé en boucle
    const bands = pc!.participants.filter((s) => s.kind === 'exposition-nocturne');
    expect(bands).toHaveLength(1); // UNE fenêtre ouverte : la vague 0 (les suivantes se construisent après)
    expect(bands[0].meta?.waves).toBe(4); // les 4 Tests RAW sont déclarés, pas perdus
    expect(bands[0].participants!.map((p) => p.id)).toEqual([party[0].id]);
    expect(bands[0].participants!.every((p) => p.result == null)).toBe(true); // rien résolu → rien de subi encore
    expect(bands[0].meta?.kind).toBe('froid');
    expect(banc.getState().party[0].wounds.current).toBe(beforeW); // aucune Blessure encaissée en silence
  });

  it('chaleur → bande taguée kind "chaleur" ; SANS Possession lourde, la CONSÉQUENCE d’un échec pose Exténué + journal chaleur (l.328)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party, pendingCascade: null, journal: [] });
    poserLInventaire(banc.getState().party[0], []); // aucune Possession lourde → conséquence IMMÉDIATE
    applyEffects(banc.getState, banc.setState, [{ type: 'exposureNight', kind: 'chaleur', count: 1, target: 'groupe' }]);
    const band = current();
    expect(band.kind).toBe('exposition-nocturne');
    expect(band.meta?.kind).toBe('chaleur');
    const row = band.participants![0];
    commitRows([{ roll: 99, target: row.target, sl: drFixe(-5), success: verdictFixe(false) }]);
    const h = banc.getState().party[0];
    expect((h.conditions ?? []).some((c) => c.id === 'extenue')).toBe(true);
    expect(privationsDuJournal()).toEqual([{ genre: 'privation', cible: h.id, camp: 'groupe', besoin: 'chaleur', valeur: 1 }]);
  });
});

describe('Exposition CHALEUR — annulation par délestage d’une Possession lourde (LDB 18 l.330)', () => {
  const heavyItem: ItemInstance = { uid: 'sac-1', label: 'Grand sac à dos', kind: 'misc', qualities: [], equipped: true, enc: 3 };

  it('avec une Possession lourde : AUCUNE conséquence immédiate ni ligne au journal, un CHOIX qui nomme l’objet est inséré', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party, pendingCascade: null, journal: [] });
    poserLInventaire(banc.getState().party[0], [heavyItem]);
    applyEffects(banc.getState, banc.setState, [{ type: 'exposureNight', kind: 'chaleur', count: 1, target: 'groupe' }]);
    const band = current();
    const row = band.participants![0];
    commitRows([{ roll: 99, target: row.target, sl: drFixe(-5), success: verdictFixe(false) }]);
    const h = banc.getState().party[0];
    expect((h.conditions ?? []).some((c) => c.id === 'extenue')).toBe(false); // choix non encore rendu, rien n'a été tranché
    expect(h.items).toHaveLength(1); // objet toujours en inventaire, rien n'a été jeté
    expect(banc.getState().journal).toEqual([]);
    const choix = current();
    expect({ kind: choix.kind, actorId: choix.actorId, label: choix.label, options: choix.options }).toEqual({
      kind: 'exposition-delestage', actorId: h.id, label: t('step.possessionLourde'),
      options: [{ key: 'jeter', label: t('opt.jeter', { quoi: 'Grand sac à dos' }) }, { key: 'garder', label: t('opt.garderPaquetage') }],
    });
  });

  it('« jeter » : retire l’objet, ANNULE le Test (aucune escalade)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party, pendingCascade: null, journal: [] });
    const h = banc.getState().party[0];
    poserLInventaire(h, [heavyItem]);
    const choice = { id: 'e0-drop', kind: 'exposition-delestage', actorId: h.id, chosen: 'jeter' } as unknown as import('./pendings/cascade').CascadeStep;
    const out = applierDe('exposition-delestage')!(banc.getState, banc.setState, choice, h, { steps: [choice], index: 0 });
    expect(h.items).toHaveLength(0); // délestée
    expect((h.conditions ?? []).some((c) => c.id === 'extenue')).toBe(false); // Test ANNULÉ, pas subi
    expect(faitsDe((out && out.applique) ?? []), 'l’objet jeté se dit par EXACTEMENT un fait de possession négatif')
      .toEqual([expect.objectContaining({ genre: 'possession', cible: h.id, valeur: -1 })]);
  });

  it('« garder » : conserve l’objet, la conséquence de l’échec s’applique normalement', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party, pendingCascade: null, journal: [] });
    const h = banc.getState().party[0];
    poserLInventaire(h, [heavyItem]);
    const choice = { id: 'e0-drop', kind: 'exposition-delestage', actorId: h.id, chosen: 'garder' } as unknown as import('./pendings/cascade').CascadeStep;
    const out = applierDe('exposition-delestage')!(banc.getState, banc.setState, choice, h, { steps: [choice], index: 0 });
    expect(h.items).toHaveLength(1); // conservé
    expect((h.conditions ?? []).some((c) => c.id === 'extenue')).toBe(true); // 1ᵉʳ échec chaleur (l.328)
    expect(faitsDe((out && out.applique) ?? []).filter((f) => f.genre === 'privation')).toEqual([{ genre: 'privation', cible: h.id, camp: 'groupe', besoin: 'chaleur', valeur: 1 }]);
  });

  it('escalade : la vague SUIVANTE se construit APRÈS le délestage — l’échec annulé ne compte pas dans son rang', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party, pendingCascade: null, journal: [] });
    poserLInventaire(banc.getState().party[0], [heavyItem]);
    applyEffects(banc.getState, banc.setState, [{ type: 'exposureNight', kind: 'chaleur', count: 2, target: 'groupe' }]);
    const wave0 = current();
    commitRows([{ roll: 99, target: wave0.participants![0].target, sl: drFixe(-5), success: verdictFixe(false) }]);
    // Le choix est courant : on JETTE → l'échec de la vague 0 est annulé, et ce choix déclenche la vague 1.
    expect(current().kind).toBe('exposition-delestage');
    banc.getState().jetRegler('cascade', 'choix', 'jeter', current().id);
    banc.getState().jetValider('cascade');
    const wave1 = current();
    expect(wave1.kind).toBe('exposition-nocturne');
    expect(wave1.meta?.wave).toBe(1);
    banc.setState({ journal: [] });
    commitRows([{ roll: 88, target: wave1.participants![0].target, sl: drFixe(-4), success: verdictFixe(false) }]);
    // Ce 2ᵉ Test GENUINE est donc le 1ᵉʳ échec RÉEL (l.328 : −10 Int/FM + Exténué), PAS le 2ᵉ.
    expect(privationsDuJournal()).toEqual([{ genre: 'privation', cible: party[0].id, camp: 'groupe', besoin: 'chaleur', valeur: 1 }]);
  });
});

describe('Effet inflictThirst (LDB 18 l.338, miroir de la Faim)', () => {
  it('1 jour assoiffé → 1ᵉʳ échec : −10 Intelligence/FM/Sociabilité (via le pool de soif)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    const baseInt = effectiveChar(party[0], 'intelligence');
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictThirst', jours: 1, target: 'heros', heroId: party[0].id }]);
    const h = banc.getState().party[0];
    expect(h.thirst?.failures).toBe(1);
    expect(effectiveChar(h, 'intelligence')).toBe(baseInt - 10);
  });

  it('2 jours → 2ᵉ échec : Dégâts encaissés (1d10 ignorant les PA, min 1) sur tout le groupe', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
    const before = party.map((h) => h.wounds.current);
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictThirst', jours: 2, target: 'groupe' }]);
    expect(draineCascade(banc.getState, 20, () => 10), 'un dé à la porte par héros').toEqual(['privationDe', 'privationDe']);
    const after = banc.getState().party;
    expect(after[0].thirst?.failures).toBe(2);
    expect(after[0].wounds.current).toBeLessThan(before[0]);
    expect(after[1].wounds.current).toBeLessThan(before[1]);
  });

  it('journalise l’affliction : le 1ᵉʳ échec fait tomber le héros dans la Soif, sans Dégâts (l.338)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictThirst', jours: 1, target: 'heros', heroId: party[0].id }]);
    expect(privationsDuJournal()).toEqual([{ genre: 'privation', cible: party[0].id, camp: 'groupe', besoin: 'soif', valeur: 1 }]);
  });
});

describe('Effet inflictPsychology (Peur/Terreur scénique, LDB 21) — BANDE INFLUENÇABLE', () => {
  it('ouvre UNE bande (une fenêtre pour la règle mise en jeu) à une RANGÉE par héros, AUCUN jet résolu (jamais silencieux)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
    banc.setState({ party, pendingCascade: null, journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictPsychology', kind: 'peur', indice: 2, label: 'Une ombre glaçante', target: 'groupe' }]);
    const pc = banc.getState().pendingCascade;
    expect(pc).not.toBeNull();
    const steps = pc!.participants.filter((s) => s.kind === 'psychologieDeRencontre');
    expect(steps).toHaveLength(1); // UNE entrée de règle = UNE bande (plus une étape par héros)
    expect(steps[0].participants?.map((p) => p.id)).toEqual(party.map((h) => h.id));
    expect(steps[0].participants?.every((p) => p.result == null)).toBe(true);
    expect(steps[0].psychologieDeRencontre?.kind).toBe('peur');
    expect(steps[0].psychologieDeRencontre?.indice).toBe(2);
  });

  it('kind terreur → bande taguée terreur, une seule rangée quand un seul héros est ciblé', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party, pendingCascade: null, journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictPsychology', kind: 'terreur', indice: 3, label: 'Un spectre hurlant', target: 'heros', heroId: party[0].id }]);
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.psychologieDeRencontre?.kind).toBe('terreur');
    expect(step.participants?.map((p) => p.id)).toEqual([party[0].id]);
  });
});

describe('Effet setVessel (navire de campagne, MDG 59-81)', () => {
  beforeEach(() => banc.setState({ vessel: undefined }));

  it('dote le groupe du navire choisi (state.vessel posé, Moral par défaut, coque intacte)', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'cogue' } }]);
    const v = banc.getState().vessel;
    expect(v?.vehicleId).toBe('cogue');
    expect(moralDe(v).score).toBe(75); // la base de la jauge (nouvel équipage)
    expect(v?.wounds).toBeUndefined(); // coque intacte (aucun hullMax authoré)
    expect(banc.getState().journal).toEqual([entreeDeGeste(null, { verbe: 'prendreLeNavire', navire: { id: v!.uid, nom: 'Cogue' } })]);
  });

  it('Moral et coque INITIAUX authorés sont appliqués', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'cogue' }, morale: 60, hullMax: 50, hullCurrent: 20 }]);
    const v = banc.getState().vessel;
    expect(moralDe(v).score).toBe(60);
    expect(v?.wounds).toEqual({ current: 20, max: 50 });
  });

  it('ref invalide (véhicule non-navire / inexistant) → no-op (aucun navire posé)', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'charrette' } }]); // pas de facette ship
    expect(banc.getState().vessel).toBeUndefined();
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'zzz-inconnu' } }]);
    expect(banc.getState().vessel).toBeUndefined();
  });

  it('saboteurDR authoré initial (#214) est posé sur le navire de campagne', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'cogue' }, saboteurDR: -3 }]);
    expect(banc.getState().vessel?.saboteurDR).toBe(-3);
  });

  it('#241 — waterLitres authoré initial est posé sur le navire de campagne, clampé à ≥0', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'cogue' }, waterLitres: -10 }]);
    expect(banc.getState().vessel?.waterLitres).toBe(0);
    banc.setState({ vessel: undefined });
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'cogue' }, waterLitres: 200 }]);
    expect(banc.getState().vessel?.waterLitres).toBe(200);
  });

  it('#230 — nom d\'instance authoré : posé sur le navire ET interpolé au journal', () => {
    banc.setState({ journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'cogue' }, label: 'Le Cormoran' }]);
    expect(banc.getState().vessel?.label).toBe('Le Cormoran');
    expect(banc.getState().journal.map((l) => redigerLEntree(l))).toEqual([expect.stringContaining('Le Cormoran')]);
  });

  it('#230 — sans nom d\'instance : name absent, le journal porte le label du TYPE', () => {
    banc.setState({ journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'cogue' } }]);
    expect(banc.getState().vessel?.label).toBeUndefined();
    expect(banc.getState().journal.map((l) => redigerLEntree(l))).toEqual([expect.stringContaining(entreeDe('vehicles', 'cogue', catalogueDuProcessus())!.label)]);
  });
});

describe('Effet adjustVessel (#233 — patch PARTIEL du navire de campagne, ≠ setVessel)', () => {
  beforeEach(() => banc.setState({ vessel: undefined }));

  it('le nom et le sabotage changés se disent au nom d’avant, chacun par son fait ; inchangés, ils se taisent (#6861)', () => {
    banc.setState({ journal: [], vessel: { uid: 'navire-1', vehicleId: 'cogue', label: 'Le Cormoran', jauges: moralDeTest(), saboteurDR: -2 } });
    const ajuster = () => applyEffects(banc.getState, banc.setState, [{ type: 'adjustVessel', label: 'La Sirène', saboteurDR: 0 }]);
    ajuster();
    ajuster();
    expect(banc.getState().journal.map((e) => redigerLEntree(e))).toEqual([
      'Le Cormoran s’appelle désormais « La Sirène ».', 'La Sirène : sabotage des Tests d’équipage +2 DR (0) (Ajuster le navire).',
    ]);
  });

  it('patch d\'un SEUL champ (saboteurDR) → Humeur de Manann/coque/Moral/nom/équipage INTACTS', () => {
    banc.setState({
      vessel: {
        uid: 'navire-1', vehicleId: 'cogue',
        label: 'Le Cormoran',
        wounds: { current: 10, max: 30 },
        jauges: { ...moralDeTest({ score: 60, semaine: 2, notes: ['maladie-fait-rage'] }), 'humeur-de-manann': { score: 5, appliques: { 'petit-sacrifice': 5 } } },
        saboteurDR: -2,
        crew: [{ role: 'timonier', count: 1 }],
      },
    });
    applyEffects(banc.getState, banc.setState, [{ type: 'adjustVessel', saboteurDR: 0 }]);
    const v = banc.getState().vessel!;
    expect(v.saboteurDR).toBe(0);
    expect(v.label).toBe('Le Cormoran');
    expect(v.wounds).toEqual({ current: 10, max: 30 });
    expect(v.jauges).toEqual({ ...moralDeTest({ score: 60, semaine: 2, notes: ['maladie-fait-rage'] }), 'humeur-de-manann': { score: 5, appliques: { 'petit-sacrifice': 5 } } });
    expect(v.crew).toEqual([{ role: 'timonier', count: 1 }]);
  });

  it('saboteurDR hors [-5,0] → clampé (MDG 72 l.40-42)', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() } });
    applyEffects(banc.getState, banc.setState, [{ type: 'adjustVessel', saboteurDR: -9 }]);
    expect(banc.getState().vessel?.saboteurDR).toBe(-5);
  });

  it('patch hullCurrent seul (coque déjà endommagée) → max préservé', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), wounds: { current: 10, max: 30 } } });
    applyEffects(banc.getState, banc.setState, [{ type: 'adjustVessel', hullCurrent: 25 }]);
    expect(banc.getState().vessel?.wounds).toEqual({ current: 25, max: 30 });
  });

  it('patch hullCurrent seul (coque encore intacte) → max du navire', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest() } });
    applyEffects(banc.getState, banc.setState, [{ type: 'adjustVessel', hullCurrent: 1 }]);
    const coque = banc.getState().vessel?.wounds;
    expect(coque?.current).toBe(1);
    expect(coque?.max).toBeGreaterThan(1);
  });

  it('#241 — patch waterLitres seul → posé, clampé à ≥0, reste des champs INTACT', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), saboteurDR: -2 } });
    applyEffects(banc.getState, banc.setState, [{ type: 'adjustVessel', waterLitres: -5 }]);
    expect(banc.getState().vessel?.waterLitres).toBe(0);
    expect(banc.getState().vessel?.saboteurDR).toBe(-2);
  });

  it('patch morale seul → score changé, dernier recalcul et facteurs notés préservés', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest({ semaine: 3, notes: ['maladie-fait-rage'] }) } });
    applyEffects(banc.getState, banc.setState, [{ type: 'adjustVessel', morale: 20 }]);
    expect(moralDe(banc.getState().vessel)).toEqual(moralDe({ jauges: moralDeTest({ score: 20, semaine: 3, notes: ['maladie-fait-rage'] }) }));
  });
});

describe('Effet leaveVessel (le groupe n’a plus de navire de campagne, #7704)', () => {
  const ABORD = () => ({ uid: 'navire-1', vehicleId: 'barge-fluviale', label: 'Le Héron', jauges: moralDeTest(), wounds: { current: 7, max: 30 }, crew: [{ role: 'timonier' as const, count: 1 }] });
  const quitter = (devenir: 'perdu' | 'a-quai', possessions: object[] = []) => {
    banc.setState({ vessel: ABORD(), possessions: possessions as never, journal: [], party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) });
    applyEffects(banc.getState, banc.setState, [{ type: 'leaveVessel', devenir }]);
    return banc.getState();
  };

  it('perdu : plus de navire, rien au registre', () => {
    const { vessel, possessions, journal } = quitter('perdu');
    expect([vessel, possessions]).toEqual([null, []]);
    expect(journal.map((e) => redigerLEntree(e))).toEqual([expect.stringContaining('n’a plus son navire : Le Héron')]);
  });

  it('à quai : au registre, dans son état, sans équipage', () => {
    const { vessel, possessions, journal } = quitter('a-quai');
    expect(vessel).toBeNull();
    expect(possessions).toEqual([expect.objectContaining({ uid: 'navire-1', nature: 'navire', label: 'Le Héron', wounds: { current: 7, max: 30 } })]);
    expect(possessions[0]).not.toHaveProperty('crew');
    expect(journal.map((e) => redigerLEntree(e))).toEqual([expect.stringContaining('laisse le navire à quai : Le Héron')]);
  });

  it.each(['perdu', 'a-quai'] as const)('%s : la bête qui le halait lâche ses traits', (devenir) => {
    const mule = { uid: 'mule', ownerId: 'a', nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [], corps: { station: 'attelage' } };
    const bete = quitter(devenir, [mule]).possessions.find((p) => p.uid === 'mule');
    expect(bete).toBeDefined();
    expect((bete as { corps?: { station?: string } }).corps?.station).toBeUndefined();
  });
});

describe('Op `jauge` sur la cible `navire` (MDG 79 l.5-46)', () => {
  const HUMEUR = 'humeur-de-manann';
  const jouer = (o: Extract<GameOp, { op: 'jauge' }>): void => { applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'navire', ops: [o] }]); };
  const compter = (id: string): void => { jouer({ op: 'jauge', jauge: { id: HUMEUR }, facteur: { id } }); draineCascade(banc.getState); };
  const humeur = () => banc.getState().vessel!.jauges![HUMEUR];
  /** Ce que la dernière op a dit au journal. */
  const raison = () => { const e = banc.getState().journal.slice(-1)[0]; return e?.sorte === 'sansObjet' ? e.raison : undefined; };
  beforeEach(() => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() }, journal: [] });
    banc.getState().ensemencerLeTirage(7);
  });

  it('sans navire de campagne : la conséquence perdue se dit, navire absent (#4574)', () => {
    banc.setState({ vessel: undefined });
    compter('petit-sacrifice');
    expect(banc.getState().vessel).toBeUndefined();
    expect(banc.getState().journal).toEqual([{ sorte: 'consequencePerdue', source: { libelle: nomDeSource(undefined) }, absent: 'navire' }]);
  });

  it('un facteur compte une fois : le second ne change rien et le dit (MDG 79 l.7)', () => {
    compter('petit-sacrifice');
    expect(humeur()).toEqual({ score: 5, appliques: { 'petit-sacrifice': 5 } });
    compter('petit-sacrifice');
    expect(humeur()).toEqual({ score: 5, appliques: { 'petit-sacrifice': 5 } });
    expect(raison()).toEqual({ op: 'jauge', jauge: HUMEUR, facteur: 'petit-sacrifice', cause: 'dejaCompte' });
  });

  it('les sacrifices ne se cumulent pas : après un grand, un petit n’ajoute rien et le dit (MDG 79 l.7)', () => {
    compter('grand-sacrifice');
    const { score } = humeur();
    expect(score).toBeGreaterThan(5);
    compter('petit-sacrifice');
    expect(humeur().score).toBe(score);
    expect(raison()).toEqual({ op: 'jauge', jauge: HUMEUR, facteur: 'petit-sacrifice', cause: 'depasse' });
  });

  it('une variation libre s’ajoute sans compter de facteur, et se répète', () => {
    const de = (sign: 1 | -1) => jouer({ op: 'jauge', jauge: { id: HUMEUR }, delta: { sign, dice: { n: 0, sides: 10, plus: 3 } } });
    de(1); de(1);
    expect(humeur()).toEqual({ score: 6 });
    de(-1);
    expect(humeur()).toEqual({ score: 3 });
  });
});

describe('Effet openPort (#93 — MÊME chemin que l’accostage en mer)', () => {
  const worldMap: WorldMap = {
    id: 'm', label: 'Carte',
    places: [
      { id: lieuDeTest('sans-port'), label: 'Village', pos: { x: 0, y: 0 }, scene: { id: 'sc-village' } },
      { id: lieuDeTest('avec-port'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'sc-port' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
    ],
    routes: [],
  };

  beforeEach(() => {
    banc.setState({ worldMap, party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) });
  });

  it('lieu SANS profil de port : aucune relâche à terre en attente (résout directement)', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'openPort', lieu: { id: lieuDeTest('sans-port') } }]);
    expect(banc.getState().pendingShoreLeave).toBeNull();
  });

  it('lieu AVEC profil de port : ouvre `pendingShoreLeave` — MÊME état que l’accostage en mer', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'openPort', lieu: { id: lieuDeTest('avec-port') } }]);
    expect(banc.getState().pendingShoreLeave?.to.id).toBe('avec-port');
  });

  it('placeId inconnu → no-op (aucune casse)', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'openPort', lieu: { id: lieuDeTest('zzz') } }]);
    expect(banc.getState().pendingShoreLeave).toBeNull();
  });
});

describe('Effet openTavernGames (NADJ 54-69)', () => {
  it('option active → ouvre la modale (state tavernGames posé)', () => {
    banc.recomposer(catalogueDuBanc({ 'jeux-de-taverne': true }));
    banc.setState({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 2), tavernGames: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'openTavernGames' }]);
    expect(banc.getState().tavernGames).not.toBeNull();
  });

  it('option éteinte → sans effet (comme interlude désactivé)', () => {
    banc.recomposer(catalogueDuBanc({ 'jeux-de-taverne': false }));
    banc.setState({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 2), tavernGames: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'openTavernGames' }]);
    expect(banc.getState().tavernGames).toBeNull();
  });
});

describe('la source d’un fait posé par une feuille (#4574)', () => {
  const soin = (label?: string): Effect => ({ type: 'ops', on: 'groupe', ops: [{ op: 'gainResource', resource: 'fortune', amount: 1 }], ...(label ? { label } : {}) });

  it('est la feuille qui se nomme, sinon le Flow qui la joue', () => {
    banc.setState({ journal: [], party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) });
    for (const effet of [soin(), soin('Autel')]) runFlow(banc.getState, banc.setState, { kind: 'effet', effet }, 'Prière du soir');
    expect(new Set(banc.getState().journal.flatMap((e) => (e.sorte === 'fait' ? [e.source?.libelle] : [])))).toEqual(new Set(['Prière du soir', 'Autel']));
  });
});
