import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { CritDoc, CritEntry, CritEscalation } from '../data/schemas/catalogue/criticals';
import { receiveMedicalAid, tickTraumaEscalation, tickTraumaRecovery, stampCriticalEscalation, echeanceTombee } from './evolutionDesTraumas';
import {
  recoverableTraumas,
  hasRecoverableTrauma,
  hasLimbAwaitingAid,
  recoverDisabledLimb,
  cannotWieldTwoHanded,
  echelleDeMouvement,
  reinjuryBleed,
  removeSurgicalTrauma,
  surgeryTraumas,
  plaieDAmputation,
} from './trauma';
import { resolveCritique } from './critical';
import { lancerDuTableau } from './critical.testkit';
import { hasCondition, tickDurations } from './conditions';
import { releaseConditionLocks, poserLEtat, retirerLEtat } from './poseDesEtats';
import { faitsDe } from './faits';
import { nomDe } from './nom';
import { applyOps } from './ops';
import type { Combatant, Trauma, HitLocation } from './types';
import type { RNG } from './dice';
import { desEnSuite } from './dice.testkit';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { FIN } from './journal.testkit';

const source = { book: 'livre-des-temoins' };
const espaceDuTemoin = catalogueDeTest({
  'stakes.json': [{
    id: 'critique-ligne-test', type: 'stakes', cascade: 'combat', label: 'Conséquence immédiate du témoin',
    template: 'Résoudre le Critique déclaré par la rangée.', form: 'descripteur', entryFromSource: true, source,
  }],
  'traumas.json': [
    { id: 'membre-du-test', type: 'traumas', label: 'Membre limité', desc: 'Membre du témoin.', source,
      amputation: true, ops: [{ op: 'maxWeaponHands', hands: 1 }] },
    { id: 'effet-retarde-du-test', type: 'traumas', label: 'Séquelle retardée', desc: 'Atteinte du témoin après le délai.', source,
      amputation: true, ops: [{ op: 'moveScale', num: 1, den: 2 }] },
  ],
  'etats.json': [
    { id: 'sonne', type: 'etats', label: 'État verrouillable du témoin', marqueCouleur: '#304050', source },
    { id: 'munition-logee', type: 'etats', label: 'Obstacle au soin du témoin', marqueCouleur: '#504030', perStack: true, source },
    { id: 'hemorragique', type: 'etats', label: 'Saignement du témoin', marqueCouleur: '#603040', perStack: true, source },
  ],
});
const membre = idDeFixtureSousCatalogue('trauma', 'membre-du-test', undefined, espaceDuTemoin);
const retardee = idDeFixtureSousCatalogue('trauma', 'effet-retarde-du-test', undefined, espaceDuTemoin);
const perte = idDeFixtureSousCatalogue('trauma', 'perte-du-test', undefined, espaceDuTemoin);
const FINGER_PER_ROUND = { versTraumaId: perte } satisfies NonNullable<CritEscalation['perRound']>;
const FOOT_AFTER_DELAY = { jours: { dice: { n: 1, sides: 8 } }, versTraumaId: retardee } satisfies NonNullable<CritEscalation['apresDelai']>;
const BRAS = { label: 'Bras limité du témoin', drCible: 4, disable: [{ op: 'maxWeaponHands', hands: 1 }], recoveryPenalty: [] } satisfies NonNullable<CritEscalation['medicalAidGate']>;
const JAMBE = { label: 'Jambe limitée du témoin', drCible: 7, disable: [{ op: 'moveScale', num: 1, den: 2 }], recoveryPenalty: [] } satisfies NonNullable<CritEscalation['medicalAidGate']>;
const reouverture = (amount: number) => ({ bleedOnReinjury: { amount, label: 'Plaie ouverte du témoin' } });
const testDePlaie = {
  flow: {
    kind: 'test', test: { difficulty: 'difficile' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'amputer', sequels: [retardee] }] } },
  },
} satisfies NonNullable<CritEntry['amputation']>;

function rangee(id: string, min: number, max: number | null, escalation?: CritEscalation): CritEntry {
  return { id, label: id, min, max, desc: 'Rangée du test.', source, ...(escalation ? { escalation } : {}) };
}

function table(jeu: CritDoc['jeu'], localisation: CritDoc['localisation'], entries: CritEntry[]): CritDoc {
  return { id: `criticals-${jeu}-${localisation}`, type: 'criticals', jeu, localisation, label: 'Table du témoin', source,
    die: { n: 1, sides: 8 }, entries };
}

const livre = livreDe(espaceDuTemoin);
const cat = catalogueDeTest({
  ...livre,
  'traumas.json': [
    ...(livre['traumas.json'] ?? []),
    { id: 'amputation-plaie', type: 'traumas', label: 'Plaie opérable du témoin', desc: 'Plaie ouverte du témoin.', source, amputation: true, needsSurgery: true },
    { id: perte, type: 'traumas', label: 'Perte locale du témoin', desc: 'Perte cumulable sur un seul membre.', source,
      cumul: { portee: 'localisation', escalade: { atLeast: 4, versTraumaId: membre, mode: 'remplace' } } },
  ],
  'criticals.json': [
    table('ldb', 'bras', [
      rangee('perte-ldb', 1, 2, { perRound: FINGER_PER_ROUND }), rangee('aide-bras-ldb', 3, 4, { medicalAidGate: BRAS }),
      rangee('reouverture-bras-ldb', 5, 6, reouverture(3)), rangee('reouverture-forte-bras-ldb', 7, 8, reouverture(5)),
    ]),
    table('ldb', 'jambe', [
      { ...rangee('delai-ldb', 1, 2, { apresDelai: FOOT_AFTER_DELAY }), amputation: testDePlaie }, rangee('aide-jambe-ldb', 3, 5, { medicalAidGate: JAMBE }),
      rangee('reouverture-jambe-ldb', 6, 8, reouverture(4)),
    ]),
    table('ldb', 'corps', [rangee('reouverture-corps-ldb', 1, 4, reouverture(3)), rangee('reouverture-forte-corps-ldb', 5, 8, reouverture(5))]),
    table('aa', 'bras', [
      rangee('perte-aa', 1, 2, { perRound: FINGER_PER_ROUND }), rangee('aide-bras-aa', 3, 5, { medicalAidGate: BRAS }),
      rangee('reouverture-bras-aa', 6, 7, reouverture(6)), rangee('sans-reouverture-aa', 8, null),
    ]),
    table('aa', 'jambe', [
      rangee('aide-jambe-aa', 1, 4, { medicalAidGate: JAMBE }), rangee('reouverture-jambe-aa', 5, 8, reouverture(6)),
      { ...rangee('delai-aa', 9, null, { apresDelai: FOOT_AFTER_DELAY }), amputation: testDePlaie },
    ]),
    table('aa', 'corps', [rangee('reouverture-corps-aa', 1, 4, reouverture(6)), rangee('reouverture-forte-corps-aa', 5, null, reouverture(7))]),
  ],
});

const C = (over: Partial<Combatant> = {}) => combattantDeTest({ camp: 'groupe', wounds: blessuresDeBase(10), ...over });
const plaie = (loc: HitLocation, extra: Partial<Trauma> = {}): Trauma => ({ ...plaieDAmputation(loc, cat), uid: `plaie-${loc}`, ...extra });
const seq = (vals: number[]): RNG => desEnSuite(vals, { boucle: true });

describe('#166/#167 — Aide Médicale reçue (LDB 18 l.303-309) : flag partagé, un fait par acte', () => {
  const aide = { genre: 'aideMedicale', cible: 'c', camp: 'groupe', valeur: 1 };
  const gate = (): Trauma => plaie('brasD', { awaitingMedicalAid: true, perRound: FINGER_PER_ROUND });
  const ctx = { catalogue: cat, auteurId: null, idNeuf: idsDeTest };
  it('receiveMedicalAid lève awaitingMedicalAid sur TOUTES les séquelles en attente, et le dit une fois', () => {
    const c = C({ traumas: [gate(), plaie('corps', { awaitingMedicalAid: true })] });
    const a = receiveMedicalAid(c);
    expect(c.traumas!.every((t) => !t.awaitingMedicalAid)).toBe(true);
    expect(faitsDe(a)).toEqual([aide]);
    expect(a.map((e) => e.sorte)).toEqual(['fait']);
  });
  it('receiveMedicalAid : rien si rien n’attend', () => {
    const c = C({ traumas: [plaie('brasD')] });
    expect(receiveMedicalAid(c)).toEqual([]);
  });
  it.each([
    ['heal (sort ou prière)', [{ op: 'heal', amount: 2 }]],
    ['healCaster (soin du lanceur)', [{ op: 'healCaster', amount: 2 }]],
    ['aideMedicale (bandage, cataplasme)', [{ op: 'aideMedicale' }]],
  ] as const)('l’op %s lève le flag et dit exactement une Aide Médicale', (_nom, ops) => {
    const c = C({ wounds: blessuresDeBase(10, 3), traumas: [gate()] });
    const faits = faitsDe(applyOps(c, [...ops], ctx));
    expect(c.traumas!.every((t) => !t.awaitingMedicalAid)).toBe(true);
    expect(faits.filter((f) => f.genre === 'aideMedicale')).toEqual([aide]);
  });
  it('un effet qui durait tant que la séquelle se délie en silence, puis finit une fois à son terme (AA 55 l.19)', () => {
    const c = C({ traumas: [{ uid: 'trauma-1', label: 'Cassure nette', location: 'brasD' }] });
    c.activeEffects = [{ label: 'Gantelet verrouillé', bonus: 0, duration: { scale: 'rounds', left: 0 }, tantQue: { sequelles: ['trauma-1'] } }];
    expect(applyOps(c, [{ op: 'aideMedicale' }], ctx), 'délier ne change rien de visible').toEqual([]);
    expect(c.activeEffects.map((e) => e.tantQue)).toEqual([undefined]);
    expect(tickDurations(c, cat).journal, 'une seule fin d’effet, au terme').toEqual([FIN(c, 'Gantelet verrouillé')]);
    expect(c.activeEffects).toEqual([]);
  });
});

describe('#167 — « Main ouverte » : 1 doigt de plus par Round sans Aide Médicale (AA 46 l.59 / LDB)', () => {
  it('chaque tick perd un doigt ; 4 doigts → main tranchée ; l’escalade se coupe alors', () => {
    const c = C({ traumas: [plaie('brasD', { awaitingMedicalAid: true, perRound: FINGER_PER_ROUND })] });
    expect(tickTraumaEscalation(c, cat), 'le Round dit la séquelle qu’il ajoute par son fait').toMatchObject([
      { sorte: 'fait', fait: { genre: 'sequelle', cible: c.id, fiches: [{ fiche: perte, unites: 1 }], localisation: 'brasD', valeur: 1 } },
    ]);
    for (let r = 0; r < 2; r++) tickTraumaEscalation(c, cat);
    const fingers = c.traumas!.find((t) => t.traumaId === perte);
    expect(fingers?.count).toBe(3);
    expect(c.traumas!.some((t) => t.traumaId === membre)).toBe(false);
    tickTraumaEscalation(c, cat); // 4e doigt → main tranchée
    expect(c.traumas!.some((t) => t.traumaId === membre)).toBe(true);
    expect(c.traumas!.some((t) => t.traumaId === perte)).toBe(false);
    const stump = c.traumas!.find((t) => t.traumaId === 'amputation-plaie');
    expect(stump?.perRound).toBeFalsy();
    expect(stump?.awaitingMedicalAid).toBeFalsy();
  });
  it('Aide Médicale reçue AVANT le 4e Round stoppe l’escalade (le membre est sauvé)', () => {
    const c = C({ traumas: [plaie('brasD', { awaitingMedicalAid: true, perRound: FINGER_PER_ROUND })] });
    tickTraumaEscalation(c, cat); // 1 doigt
    receiveMedicalAid(c); // soin
    tickTraumaEscalation(c, cat); // plus rien
    tickTraumaEscalation(c, cat);
    expect(c.traumas!.find((t) => t.traumaId === perte)?.count).toBe(1);
    expect(c.traumas!.some((t) => t.traumaId === membre)).toBe(false);
  });
  it('une main déjà amputée sur l’AUTRE bras ne coupe PAS une escalade « Main ouverte » fraîche', () => {
    // brasD : ancienne amputation de main (crit antérieur). brasG : escalade « Main ouverte » fraîche.
    const c = C({ traumas: [
      { uid: 't1', label: 'Main tranchée (brasD)', traumaId: membre, location: 'brasD', desc: 'x', ops: [{ op: 'maxWeaponHands', hands: 1 }] },
      plaie('brasG', { awaitingMedicalAid: true, perRound: FINGER_PER_ROUND }),
    ] });
    for (let r = 0; r < 3; r++) tickTraumaEscalation(c, cat);
    // L'escalade de brasG doit avoir progressé malgré la main amputée de brasD.
    expect(c.traumas!.find((t) => t.traumaId === perte && t.location === 'brasG')?.count).toBe(3);
    const stumpG = c.traumas!.find((t) => t.traumaId === 'amputation-plaie' && t.location === 'brasG');
    expect(stumpG?.perRound).toEqual(FINGER_PER_ROUND); // toujours en escalade (pas coupée par brasD)
    expect(stumpG?.awaitingMedicalAid).toBe(true);
    tickTraumaEscalation(c, cat); // 4e doigt sur brasG → main tranchée sur brasG
    expect(c.traumas!.some((t) => t.traumaId === membre && t.location === 'brasG')).toBe(true);
    expect(c.traumas!.find((t) => t.traumaId === 'amputation-plaie' && t.location === 'brasG')?.perRound).toBeFalsy();
  });
});

describe('#167 — « Pied écrasé » : perte du pied si pas de Chirurgie sous 1d10 jours (AA 46 l.110 / LDB)', () => {
  it('le décompte expire sans Chirurgie → séquelle permanente du membre inférieur posée', () => {
    const c = C({ traumas: [plaie('jambeD', { amputateAfterDays: 3, amputateSequel: retardee })] });
    tickTraumaRecovery(c, 1, () => {}, cat);
    expect(c.traumas!.find((t) => t.traumaId === 'amputation-plaie')?.amputateAfterDays).toBe(2);
    const log = tickTraumaRecovery(c, 2, () => {}, cat); // échéance atteinte
    expect(log.filter((e) => e.sorte === 'fait' && e.fait.genre === 'sequelle'), 'le membre perdu, dit par le fait de sa séquelle')
      .toMatchObject([{ sorte: 'fait', fait: { genre: 'sequelle', cible: c.id, fiches: [{ fiche: retardee, unites: 1 }], localisation: 'jambeD', valeur: 1 } }]);
    const seqT = c.traumas!.find((t) => t.traumaId === retardee);
    expect(seqT).toBeTruthy();
    expect(seqT!.ops?.some((o) => o.op === 'moveScale')).toBe(true);
    // La plaie subsiste (moignon à opérer) mais sans décompte d’escalade.
    expect(c.traumas!.find((t) => t.traumaId === 'amputation-plaie')?.amputateAfterDays).toBeUndefined();
  });
  it('Chirurgie AVANT l’échéance (plaie retirée) → pas d’amputation du pied', () => {
    const c = C({ traumas: [plaie('jambeD', { amputateAfterDays: 3, amputateSequel: retardee })] });
    removeSurgicalTrauma(c, surgeryTraumas(c)[0].uid);
    const log = tickTraumaRecovery(c, 5, () => {}, cat);
    expect(log.filter((e) => e.sorte === 'fait' && e.fait.genre === 'sequelle'), 'aucune séquelle posée').toEqual([]);
    expect(c.traumas!.some((t) => t.traumaId === retardee)).toBe(false);
  });
});

describe('#166/#167 — câblage DONNÉE→plaie (stampCriticalEscalation) + entrées de tables', () => {
  it('stamp pose l’escalade périodique et le verrou d’aide sur la plaie', () => {
    const traumas = [plaie('brasD')];
    stampCriticalEscalation(traumas, { perRound: FINGER_PER_ROUND }, 'brasD', C({}), undefined, undefined, cat);
    expect(traumas[0].perRound).toEqual(FINGER_PER_ROUND);
    expect(traumas[0].awaitingMedicalAid).toBe(true);
  });
  it('stamp laisse le dé de délai à la porte et pose la référence de séquelle', () => {
    const traumas = [plaie('jambeD')];
    stampCriticalEscalation(traumas, { apresDelai: FOOT_AFTER_DELAY }, 'jambeD', C({}), undefined, undefined, cat);
    expect(traumas[0]).toMatchObject({ joursDus: { echeance: 'perteDuMembre', de: FOOT_AFTER_DELAY.jours.dice }, amputateSequel: retardee });
    echeanceTombee(traumas[0], 7);
    expect(traumas[0].amputateAfterDays).toBe(7);
    expect(traumas[0].joursDus).toBeUndefined();
  });
  it.each(['ldb', 'aa'] as const)('le jeu %s arme la perte périodique déclarée par la rangée', (jeu) => {
    const res = resolveCritique(jeu, C(), 'brasD', { forcedRoll: lancerDuTableau(jeu, 'brasD', seq([2]), cat) }, cat);
    expect(res.critique.rangee.id).toBe(`perte-${jeu}`);
    expect(res.traumas).toContainEqual(expect.objectContaining({
      traumaId: 'amputation-plaie', location: 'brasD', perRound: { versTraumaId: perte }, awaitingMedicalAid: true,
    }));
  });
  it.each([['ldb', 2, 0, 2], ['aa', 4, 1, 14]] as const)('le jeu %s transmet le dé de délai sans intercaler de Test', (jeu, de, overkill, jet) => {
    const res = resolveCritique(jeu, C(), 'jambeD', { forcedRoll: lancerDuTableau(jeu, 'jambeD', desEnSuite([de]), cat), overkill }, cat);
    expect(res).toMatchObject({ naturel: de, roll: jet, critique: { rangee: { id: `delai-${jeu}` } } });
    expect(res.testFlow).toMatchObject({
      kind: 'test', test: { difficulty: 'difficile' },
      echec: { effet: { ops: [{ op: 'amputer', localisation: 'jambeD', sequels: [retardee] }] } },
    });
    expect(res.traumas).toContainEqual(expect.objectContaining({
      traumaId: 'amputation-plaie', location: 'jambeD', joursDus: { echeance: 'perteDuMembre', de: FOOT_AFTER_DELAY.jours.dice }, amputateSequel: retardee,
    }));
  });
});

describe('#166 — « Épaule luxée »/« Genou démis » : membre désactivé → Test étendu de Guérison (AA 46 l.57/109 / LDB)', () => {
  it('stamp `medicalAidGate` POUSSE une séquelle « membre désactivé » (pas de plaie chirurgicale) à la localisation', () => {
    const traumas: Trauma[] = []; // Épaule luxée n’engendre PAS d’amputation → aucune plaie chirurgicale préalable
    stampCriticalEscalation(traumas, {
      medicalAidGate: { label: 'Épaule luxée (bras perdu)', disable: [{ op: 'maxWeaponHands', hands: 1 }], drCible: 6, recoveryPenalty: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -10 }] },
    }, 'brasD', C({}), undefined, undefined, cat);
    expect(traumas).toHaveLength(1);
    const t = traumas[0];
    expect(t.location).toBe('brasD');
    expect(t.drCible).toBe(6);
    expect(t.awaitingMedicalAid).toBe(true);
    expect(t.ops).toEqual([{ op: 'maxWeaponHands', hands: 1 }]);
    expect(t.recoveryPenalty).toEqual([{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -10 }]);
  });

  it('le membre désactivé grève passivement (bras → 2 mains impossibles ; jambe → Mouvement ÷2)', () => {
    const arm = C({ traumas: [{ uid: 't2', label: 'x', location: 'brasD', awaitingMedicalAid: true, drCible: 6, ops: [{ op: 'maxWeaponHands', hands: 1 }] }] });
    expect(cannotWieldTwoHanded(arm, cat)).toBe(true);
    const leg = C({ traumas: [{ uid: 't3', label: 'x', location: 'jambeD', awaitingMedicalAid: true, drCible: 6, ops: [{ op: 'moveScale', num: 1, den: 2 }] }] });
    expect(echelleDeMouvement(leg, cat).reduit).toBe(0.5);
  });

  it('récupération BLOQUÉE tant que l’Aide Médicale n’est pas reçue, puis débloquée (LDB 18 l.120/179)', () => {
    const c = C({ traumas: [{ uid: 't4', label: 'x', location: 'brasD', awaitingMedicalAid: true, drCible: 6, recoveryPenalty: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -10 }] }] });
    expect(hasLimbAwaitingAid(c)).toBe(true);
    expect(hasRecoverableTrauma(c)).toBe(false); // le Test étendu demeure indisponible avant l’Aide Médicale
    receiveMedicalAid(c);
    expect(hasLimbAwaitingAid(c)).toBe(false);
    expect(recoverableTraumas(c)).toHaveLength(1);
  });

  it('`recoverDisabledLimb` retire la séquelle et rend sa `recoveryPenalty` (posée par l’appelant, 1d10 j)', () => {
    const c = C({ traumas: [
      { uid: 't5', label: 'Genou démis (jambe perdue)', location: 'jambeD', drCible: 6, ops: [{ op: 'moveScale', num: 1, den: 2 }], recoveryPenalty: [{ op: 'testMod', characteristic: 'agilite', amount: -10, movementOnly: true }, { op: 'moveScale', num: 1, den: 2 }] },
    ] });
    const { penalty, log } = recoverDisabledLimb(c, 't5');
    expect(c.traumas).toHaveLength(0); // le membre désactivé est retiré (usage récupéré)
    expect(penalty).toEqual([{ op: 'testMod', characteristic: 'agilite', amount: -10, movementOnly: true }, { op: 'moveScale', num: 1, den: 2 }]);
    expect(log, 'le critique sans fiche se nomme par sa marque').toEqual([{ sorte: 'fait', nom: nomDe(c), fait: { genre: 'sequelle', cible: c.id, camp: 'groupe', fiches: [{ marque: 'Genou démis (jambe perdue)' }], localisation: 'jambeD', valeur: -1 } }]);
  });

  // #193 — « Tests effectués avec ce bras » (LDB/AA) : `recoverDisabledLimb` scope le `testMod{characteristic:'capacite-de-combat'}`
  // à la main RÉELLE du membre (convention DROITIER, MÊME donnée pour brasD/brasG).
  it("`recoverDisabledLimb` injecte `weaponHand` sur un `testMod{characteristic:'capacite-de-combat'}` selon la Localisation (brasD → main, brasG → off)", () => {
    const cD = C({ traumas: [{ uid: 't6', label: 'x', location: 'brasD', drCible: 6, recoveryPenalty: [{ op: 'testMod', characteristic: 'capacite-de-combat', amount: -10 }] }] });
    expect(recoverDisabledLimb(cD, 't6').penalty).toEqual([{ op: 'testMod', characteristic: 'capacite-de-combat', amount: -10, weaponHand: 'main' }]);
    const cG = C({ traumas: [{ uid: 't7', label: 'x', location: 'brasG', drCible: 6, recoveryPenalty: [{ op: 'testMod', characteristic: 'capacite-de-combat', amount: -10 }] }] });
    expect(recoverDisabledLimb(cG, 't7').penalty).toEqual([{ op: 'testMod', characteristic: 'capacite-de-combat', amount: -10, weaponHand: 'secondaire' }]);
  });

  it('Sonné « jusqu’à Aide Médicale » (Épaule luxée/Genou démis) : `unlockBy:medicalAid` le retient, l’Aide le retire', () => {
    const c = C({ traumas: [{ uid: 't8', label: 'x', location: 'brasD', awaitingMedicalAid: true, drCible: 6 }] });
    poserLEtat(c, 'sonne', 1, cat, { pose: { unlockBy: 'medicalAid' } });
    retirerLEtat(c, 'sonne', 1, cat); // récupération d’État normale : INERTE (verrouillé)
    expect(hasCondition(c, 'sonne', cat)).toBe(true);
    releaseConditionLocks(c, 'medicalAid', cat); // Aide reçue → l’acte retire l’État
    expect(hasCondition(c, 'sonne', cat)).toBe(false);
  });

  it.each([
    ['aa', 'brasD', 4, 'bras', 4], ['aa', 'jambeD', 3, 'jambe', 7],
    ['ldb', 'brasD', 4, 'bras', 4], ['ldb', 'jambeD', 4, 'jambe', 7],
  ] as const)('le jeu %s au membre %s porte la désactivation et sa cible de récupération', (jeu, location, de, zone, drCible) => {
    const res = resolveCritique(jeu, C(), location, { forcedRoll: lancerDuTableau(jeu, location, seq([de]), cat) }, cat);
    expect(res.critique.rangee.id).toBe(`aide-${zone}-${jeu}`);
    expect(res.traumas).toEqual([expect.objectContaining({
      location, drCible, awaitingMedicalAid: true,
      ops: zone === 'bras' ? [{ op: 'maxWeaponHands', hands: 1 }] : [{ op: 'moveScale', num: 1, den: 2 }],
    })]);
  });
});

describe('#190 — réouverture (bleedOnReinjury) : chaque Dégât à la Localisation → +N Hémorragique, levée par Chirurgie (LDB 18 / AA 42)', () => {
  it('stamp pose une séquelle chirurgicale porteuse de `bleedOnReinjury` à la localisation', () => {
    const traumas: Trauma[] = []; // Blessure béante n’engendre PAS d’amputation → aucune plaie préalable
    stampCriticalEscalation(traumas, { bleedOnReinjury: { amount: 2, label: 'Dégâts artériels' } }, 'corps', C({}), undefined, undefined, cat);
    expect(traumas).toHaveLength(1);
    expect(traumas[0]).toMatchObject({ label: 'Dégâts artériels', location: 'corps', bleedOnReinjury: 2, needsSurgery: true });
  });

  it('reinjuryBleed : nouveau Dégât à la MÊME Localisation → N ; autre Localisation → 0', () => {
    const c = C({ traumas: [{ uid: 't9', label: 'Blessure béante', location: 'brasD', bleedOnReinjury: 1, needsSurgery: true }] });
    expect(reinjuryBleed(c, 'brasD')).toBe(1); // le bras rouvert saigne
    expect(reinjuryBleed(c, 'brasG')).toBe(0); // autre bras : rien
    expect(reinjuryBleed(c, 'corps')).toBe(0); // Dégât non localisé au bras : rien
  });

  it('reinjuryBleed : plusieurs plaies gatées à la même Localisation CUMULENT (RAW ne les fusionne pas)', () => {
    const c = C({ traumas: [
      { uid: 't10', label: 'Blessure béante', location: 'corps', bleedOnReinjury: 1, needsSurgery: true },
      { uid: 't11', label: 'Dégâts artériels', location: 'corps', bleedOnReinjury: 2, needsSurgery: true },
    ] });
    expect(reinjuryBleed(c, 'corps')).toBe(3);
  });

  it('la Chirurgie (removeSurgicalTrauma) retire la plaie → plus de réouverture', () => {
    const c = C({ criticalWounds: 1, traumas: [{ uid: 't12', label: 'Cuisse lacérée', location: 'jambeD', bleedOnReinjury: 1, needsSurgery: true }] });
    expect(reinjuryBleed(c, 'jambeD')).toBe(1);
    removeSurgicalTrauma(c, surgeryTraumas(c)[0].uid);
    expect(reinjuryBleed(c, 'jambeD')).toBe(0);
    expect(c.criticalWounds).toBe(0);
  });

  it.each([
    ['ldb', 'brasG', 5, 3], ['ldb', 'brasD', 8, 5],
    ['ldb', 'corps', 1, 3], ['ldb', 'corps', 7, 5], ['ldb', 'jambeG', 8, 4],
    ['aa', 'brasG', 6, 6], ['aa', 'corps', 2, 6], ['aa', 'corps', 8, 7], ['aa', 'jambeG', 5, 6],
  ] as const)('la rangée %s %s au dé %i pose le montant déclaré %i sur le membre atteint', (jeu, location, de, amount) => {
    const res = resolveCritique(jeu, C(), location, { forcedRoll: lancerDuTableau(jeu, location, seq([de]), cat) }, cat);
    expect(res.traumas).toEqual([expect.objectContaining({ location, bleedOnReinjury: amount, needsSurgery: true })]);
  });

  it('une rangée sans clause n’arme aucune réouverture, sur la même table', () => {
    const res = resolveCritique('aa', C(), 'brasG', { forcedRoll: lancerDuTableau('aa', 'brasG', seq([8]), cat) }, cat);
    expect(res.critique.rangee.id).toBe('sans-reouverture-aa');
    expect(res.traumas.some((t) => t.bleedOnReinjury != null)).toBe(false);
  });
});
