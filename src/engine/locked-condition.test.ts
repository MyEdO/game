import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant, ConditionLocks, ConditionUnlock, ItemInstance } from './types';
import type { Condition, Flow } from './flowCore';
import { hasCondition } from './conditions';
import { stacks } from './pionsDEtat';
import { isConditionLocked, raisonVerrouEtat, releaseConditionLocks, hasSurgeryLockedCondition, poserLEtat, retirerLEtat } from './poseDesEtats';
import { t } from '../i18n';
import { humanizeRefus } from '../noyau/codex/refus';
import { applyOps } from './ops';
import { spellOps } from './flowCore';
import { miscastTableRows } from './miscast';
import { tirerAuDe } from './miscast.testkit';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { schema as etatsSchema } from '../data/schemas/defs/combat/etats';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { conditionLockCtx } from './actorView';
import { evalCondition } from './conditionsDuFlux';
import { flattenFlow } from './flowCore';
import { itemFromTrappingById } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';
import { desDuTest } from './dice.testkit';
import { poserLesBlessures } from './characteristics';

const documents = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(documents);

function ajouter(c: Combatant, id: string, valeur = 1, verrou?: ConditionLocks, catalogue = cat): void {
  poserLEtat(c, id, valeur, catalogue, { auteur: null, pose: { ...verrou } });
}

/** Toutes les rangées de Blessure critique, les 8 documents-tables confondus (LDB + Aux Armes) —
 *  la lecture ne nomme aucune famille : un 9ᵉ tableau y entre sans une ligne. */
const rangees = () => (cat['criticals.json'] ?? []).flatMap((d) => d.entries);

function mk(): Combatant {
  return blessuresSurLeProfil({
    id: 'x', name: 'X', camp: 'groupe', characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    conditions: [], activeEffects: [], skills: [], talents: [], traits: [], weapons: [], armour: [],
    wounds: blessuresDeBase(10), advantage: elanFixe(0),
  }) as unknown as Combatant;
}

const noHemo: Condition = { kind: 'compare', subject: { who: 'target', etat: 'hemorragique' }, op: '==', value: 0 };

describe('Verrou d’État de Critique — lockedUntil (LDB 18)', () => {
  it('Aveuglé verrouillé tant qu’un Hémorragique subsiste : retirerLEtat inerte', () => {
    const c = mk();
    poserLEtat(c, 'hemorragique', 2, cat, { auteur: null });
    ajouter(c, 'aveugle', 1, { lockedUntil: noHemo });
    expect(isConditionLocked(c.conditions.find((x) => x.id === 'aveugle')!, c, cat)).toBe(true);
    retirerLEtat(c, 'aveugle', 1, cat); // auto-dissipation / soin : bloqué
    expect(hasCondition(c, 'aveugle', cat)).toBe(true);
  });

  it('une fois les Hémorragique éliminés, l’Aveuglé se déverrouille et part', () => {
    const c = mk();
    poserLEtat(c, 'hemorragique', 1, cat, { auteur: null });
    ajouter(c, 'aveugle', 1, { lockedUntil: noHemo });
    retirerLEtat(c, 'hemorragique', 1, cat); // Hémorragique = 0
    expect(isConditionLocked(c.conditions.find((x) => x.id === 'aveugle')!, c, cat)).toBe(false);
    retirerLEtat(c, 'aveugle', 1, cat);
    expect(hasCondition(c, 'aveugle', cat)).toBe(false);
  });

  it('sans lockedUntil : aucun verrou (comportement inchangé)', () => {
    const c = mk();
    ajouter(c, 'sonne', 2);
    retirerLEtat(c, 'sonne', 1, cat);
    expect(stacks(c, 'sonne', cat)).toBe(1);
  });
});

describe('Verrou d’acte de soin — unlockBy (LDB 18 : medicalAid / surgery / magic)', () => {
  const withLock = (cond: string, unlockBy: ConditionUnlock): Combatant => {
    const c = mk();
    poserLEtat(c, cond, 1, cat, { auteur: null, pose: { ...{ unlockBy } } });
    return c;
  };

  it('unlockBy verrouille l’État : retirerLEtat (récupération naturelle) inerte tant qu’il tient', () => {
    const c = withLock('sonne', 'medicalAid');
    expect(isConditionLocked(c.conditions[0], c, cat)).toBe(true);
    retirerLEtat(c, 'sonne', 1, cat); // auto-dissipation / récupération par Round : bloquée
    expect(hasCondition(c, 'sonne', cat)).toBe(true);
  });

  // Matrice croisée : chaque verrou n’est levé QUE par le bon acte (et magie ⊇ Aide Médicale).
  const ACTS: ConditionUnlock[] = ['medicalAid', 'surgery', 'magic', 'priere'];
  const lifts: Record<ConditionUnlock, ConditionUnlock[]> = {
    medicalAid: ['medicalAid', 'magic'], // magie compte comme Aide Médicale (LDB 18 l.309)
    surgery: ['surgery'],
    magic: ['magic'],
    priere: ['priere'], // CRB 065 l.56
  };
  for (const lock of ACTS) {
    for (const act of ACTS) {
      const shouldLift = lifts[lock].includes(act);
      it(`verrou ${lock} ${shouldLift ? 'LEVÉ' : 'INTACT'} par l’acte ${act}`, () => {
        const c = withLock('aveugle', lock);
        const log = releaseConditionLocks(c, act, cat);
        expect(hasCondition(c, 'aveugle', cat)).toBe(!shouldLift);
        expect(log.length > 0).toBe(shouldLift);
        if (!shouldLift) expect(isConditionLocked(c.conditions[0], c, cat)).toBe(true); // toujours verrouillé
      });
    }
  }

  it('hasSurgeryLockedCondition : vrai ssi un État porte unlockBy surgery', () => {
    expect(hasSurgeryLockedCondition(withLock('hemorragique', 'surgery'))).toBe(true);
    expect(hasSurgeryLockedCondition(withLock('sonne', 'medicalAid'))).toBe(false);
  });

  it('op condition { unlockBy } : figée sur l’instance par applyOps ; un soin de sort (magie) la lève', () => {
    const c = mk();
    applyOps(c, [{ op: 'condition', id: { id: 'inconscient' }, value: 1, unlockBy: 'medicalAid' }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest, label: 'Critique' });
    expect(c.conditions.find((x) => x.id === 'inconscient')!.unlockBy).toBe('medicalAid');
    // Soin d’un SORT (ctx.sourceSpellId) = magie ⊇ Aide Médicale → l’op heal lève le verrou medicalAid.
    applyOps(c, [{ op: 'heal', amount: 1 }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest, label: 'Bénédiction', sourceSpellId: 'benediction-soin' });
    expect(hasCondition(c, 'inconscient', cat)).toBe(false);
  });

  it('op heal SANS sort (potion/objet) = Aide Médicale : lève medicalAid mais PAS un verrou surgery', () => {
    const c = mk();
    poserLEtat(c, 'hemorragique', 1, cat, { auteur: null, pose: { ...{ unlockBy: 'surgery' } } });
    ajouter(c, 'sonne', 1, { unlockBy: 'medicalAid' });
    applyOps(c, [{ op: 'heal', amount: 1 }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest, label: 'Potion' }); // pas de sourceSpellId → medicalAid
    expect(hasCondition(c, 'sonne', cat)).toBe(false); // verrou medicalAid levé
    expect(hasCondition(c, 'hemorragique', cat)).toBe(true); // verrou surgery INTACT
    expect(isConditionLocked(c.conditions.find((x) => x.id === 'hemorragique')!, c, cat)).toBe(true);
  });
});

describe('Données — verrous & escapeStrength câblés (RAW)', () => {
  it('Critique Tête « En plein front » (46-50) : l’op Aveuglé porte lockedUntil == 0 Hémorragique', () => {
    const entry = rangees().find((e) => e.id === 'en-plein-front')! as { ops?: { op: string; id?: { id: string }; lockedUntil?: unknown }[] };
    const aveugleOp = entry.ops!.find((o) => o.op === 'condition' && o.id?.id === 'aveugle')!;
    expect(aveugleOp.lockedUntil).toEqual(noHemo);
  });

  it('Critique Corps « Hémorragie interne » (97-99) : l’op Hémorragique porte unlockBy surgery', () => {
    const entry = rangees().find((e) => e.id === 'hemorragie-interne')! as { ops?: { op: string; id?: { id: string }; unlockBy?: string }[] };
    const op = entry.ops!.find((o) => o.op === 'condition' && o.id?.id === 'hemorragique')!;
    expect(op.unlockBy).toBe('surgery');
  });

  it('Critiques « Aide Médicale » (œil/thorax/clavicule/épaule/genou) : unlockBy medicalAid (LDB + jumeaux AA)', () => {
    type Op = { op: string; id?: { id: string }; unlockBy?: string };
    const opsOf = (id: string, cond: string): Op | undefined => {
      const e = rangees().find((x) => x.id === id)!;
      // L'effet peut vivre dans l'effet IMMÉDIAT ou dans la branche `echec` du nœud `test` de la rangée.
      return [...((e.ops ?? []) as Op[]), ...(spellOps(e.test?.echec, 'target') as unknown as Op[])]
        .find((o) => o.op === 'condition' && o.id?.id === cond);
    };
    // œil (Aveuglé), thorax (Sonné), clavicule (Inconscient) — LDB + jumeaux AA aa-tete-41/aa-corps-91/aa-corps-96.
    expect(opsOf('blessure-majeure-a-l-il', 'aveugle')!.unlockBy).toBe('medicalAid');
    expect(opsOf('cage-thoracique-perforee', 'sonne')!.unlockBy).toBe('medicalAid');
    expect(opsOf('clavicule-cassee', 'inconscient')!.unlockBy).toBe('medicalAid');
    expect(opsOf('aa-tete-41', 'aveugle')!.unlockBy).toBe('medicalAid');
    expect(opsOf('aa-corps-91', 'sonne')!.unlockBy).toBe('medicalAid');
    expect(opsOf('aa-corps-96', 'inconscient')!.unlockBy).toBe('medicalAid');
    expect(opsOf('aa-corps-111', 'hemorragique')!.unlockBy).toBe('surgery');
    // Épaule luxée / Genou démis (Sonné « jusqu’à Aide Médicale ») — LDB + jumeaux AA.
    expect(opsOf('epaule-luxee', 'sonne')!.unlockBy).toBe('medicalAid');
    expect(opsOf('genou-demis', 'sonne')!.unlockBy).toBe('medicalAid'); // dans resist.onFail
    expect(opsOf('aa-bras-96', 'sonne')!.unlockBy).toBe('medicalAid');
    expect(opsOf('aa-jambe-96', 'sonne')!.unlockBy).toBe('medicalAid');
  });

  it('Imparfaite « Tenue indisciplinée » (LDB 46) : Empêtré avec Force d’évasion 1d10×5', () => {
    // Adressée PAR ID stable (le libellé est de l'affichage — et il est HOMONYME entre les jeux LDB et VDM).
    const ligne = miscastTableRows('miscast-mineure', cat).find((e) => e.id === 'mineure-tenue-indisciplinee');
    if (!ligne) throw new Error('ligne « mineure-tenue-indisciplinee » absente de miscast-mineure');
    const { ops } = tirerAuDe('mineure', ligne.min, cat);
    expect(ops.find((o) => o.op === 'condition')).toMatchObject({ id: { id: 'empetre' } });
    // Résolution du 1d10×5 (multiple de 5, borné 5..50) via applyOps.
    for (let i = 0; i < 20; i++) {
      const c = mk();
      opsAuxDes(c, structuredClone(ops), { auteurId: null, catalogue: cat, idNeuf: idsDeTest, label: 'Tenue indisciplinée' }, desDuTest);
      const inst = c.conditions.find((x) => x.id === 'empetre')!;
      const force = inst.pionsLies![0].entrave!.escapeStrength!;
      expect(force % 5).toBe(0);
      expect(force).toBeGreaterThanOrEqual(5);
      expect(force).toBeLessThanOrEqual(50);
    }
  });
});

/**
 * CONTEXTE du verrou — une seule projection d'acteur (`conditionLockCtx` → `buildActorView`), la MÊME
 * que celle des Flows. Un verrou qui compare autre chose que les États du porteur (une
 * Caractéristique, ses PB, sa Taille) s'évaluait FAUX en silence avant #1599 : la vue tronquée ne
 * portait que `target.conditions`.
 */
describe('le verrou s’évalue contre la vue COMPLÈTE du porteur (#1599)', () => {
  const forceAuMoins30: Condition = { kind: 'compare', subject: { who: 'target', characteristic: 'force' }, op: '>=', value: 30 };

  it('verrou sur une CARACTÉRISTIQUE : verrouillé tant qu’elle n’atteint pas le seuil', () => {
    const c = mk();
    c.characteristics.force = 20;
    ajouter(c, 'sonne', 1, { lockedUntil: forceAuMoins30 });
    expect(isConditionLocked(c.conditions[0], c, cat), 'Force 20 : le verrou doit TENIR').toBe(true);
    retirerLEtat(c, 'sonne', 1, cat);
    expect(hasCondition(c, 'sonne', cat)).toBe(true);
    c.characteristics.force = 35;
    expect(isConditionLocked(c.conditions[0], c, cat), 'Force 35 : le verrou doit TOMBER').toBe(false);
    retirerLEtat(c, 'sonne', 1, cat);
    expect(hasCondition(c, 'sonne', cat)).toBe(false);
  });

  it('lève un verrou sur une immunité déclarée dans le catalogue du porteur', () => {
    const id = 'immunite-du-verrou';
    const immunite = entreeDe('traits', 'immunite', cat)!;
    expect(entreeDe('traits', id, cat)).toBeUndefined();
    const catalogueAvecImmunite = catalogueDeTest({
      ...documents,
      'traits.json': [...(documents['traits.json'] ?? []), { ...immunite, id }],
    });

    const jouer = (catalogue: typeof cat) => {
      const c = mk();
      c.traits = [{ id, arg: 'poison' }];
      ajouter(c, 'sonne', 1, { lockedUntil: { kind: 'has', who: 'target', what: 'immunity', ref: { id: 'poison' } } }, catalogue);
      retirerLEtat(c, 'sonne', 1, catalogue);
      return hasCondition(c, 'sonne', catalogue);
    };
    expect([jouer(catalogueAvecImmunite), jouer(cat), jouer(catalogueAvecImmunite)]).toEqual([false, true, false]);
  });

  it('pose la cicatrice du catalogue après le retrait du dernier État associé', () => {
    const id = 'cicatrice-du-temoin';
    const fiche = entreeDe('traumas', 'cicatrice-spectaculaire', cat)!;
    expect(entreeDe('traumas', id, cat)).toBeUndefined();
    const catalogueAvecCicatrice = (label: string) => catalogueDeTest({
      ...documents,
      'traumas.json': [...(documents['traumas.json'] ?? []), { ...fiche, id, label }],
    });
    const jouer = (catalogue: typeof cat) => {
      const c = mk();
      c.criticalWounds = 1;
      c.traumas = [{ uid: 'trauma-1', label: 'Blessure', location: 'corps', onHealGrant: { whenClear: ['sonne'], scar: id } }];
      ajouter(c, 'sonne', 1, undefined, catalogue);
      retirerLEtat(c, 'sonne', 1, catalogue);
      expect(c.criticalWounds).toBe(0);
      expect(c.traumas?.map((t) => t.traumaId)).toEqual([id]);
      return c.traumas?.[0]?.label;
    };
    const a = catalogueAvecCicatrice('Cicatrice claire');
    const b = catalogueAvecCicatrice('Cicatrice sombre');
    expect([jouer(a), jouer(b), jouer(a)]).toEqual(['Cicatrice claire', 'Cicatrice sombre', 'Cicatrice claire']);
  });

  it('verrou sur les PB du porteur (`woundsCurrent`) : lu, jamais rabattu à 0', () => {
    const c = mk();
    poserLesBlessures(c, { ...c.wounds, current: 2 });
    const pbPleins: Condition = { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 10 };
    ajouter(c, 'a-terre', 1, { lockedUntil: pbPleins });
    expect(isConditionLocked(c.conditions[0], c, cat)).toBe(true);
    poserLesBlessures(c, { ...c.wounds, current: 10 });
    expect(isConditionLocked(c.conditions[0], c, cat)).toBe(false);
  });
});

/**
 * VERROU PAR CONSTRUCTION à la donnée : un sujet que le contexte de verrou ne GARANTIT pas (drapeau de
 * scène, horloge, bourse…) est refusé AU PARSE, nominativement — jamais évalué faux en silence.
 */
describe('la donnée ne peut pas authorer un verrou sur un sujet non garanti (#1599)', () => {
  it('les verrous `lockedUntil` LIVRÉS passent tous la porte', () => {
    const verrous = rangees().flatMap((e) => JSON.stringify(e).match(/"lockedUntil"/g) ?? []);
    expect(verrous.length, 'plus aucun verrou `lockedUntil` en donnée : la garde ne mesure rien').toBeGreaterThan(0);
    for (const e of rangees()) {
      for (const op of (e as { ops?: unknown[] }).ops ?? []) {
        const o = op as Record<string, unknown>;
        if (o.op !== 'condition' || o.lockedUntil == null) continue;
        expect(parserSousCatalogue(gameOpSchema, o, cat).success, `verrou refusé sur « ${String(e.id)} »`).toBe(true);
      }
    }
  });

  it('un verrou sur l’immunité à la Psychologie ou le terrain d’élection du porteur, que sa vue porte, passe le parse', () => {
    for (const lockedUntil of [{ kind: 'immunitePsychologique', who: 'target' }, { kind: 'horsDeSonTerrain' }]) {
      const res = parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'sonne' }, lockedUntil }, cat);
      expect(res.success ? [] : res.error.issues.map((i) => i.message), lockedUntil.kind).toEqual([]);
    }
  });

  it('un verrou sur un DRAPEAU de scène est REFUSÉ, en nommant la famille fautive', () => {
    const res = parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'sonne' }, lockedUntil: { kind: 'flag', expr: 'porte-ouverte' } }, cat);
    expect(res.success).toBe(false);
    expect(res.success ? '' : res.error.issues.map((i) => i.message).join('\n')).toContain('« flag »');
  });

  it('un verrou sur l’HORLOGE est REFUSÉ, même imbriqué dans un `all`', () => {
    const res = parserSousCatalogue(gameOpSchema, {
      op: 'condition', id: { id: 'sonne' },
      lockedUntil: { kind: 'all', of: [noHemo, { kind: 'time', window: { afterHour: 6 } }] },
    }, cat);
    expect(res.success).toBe(false);
    expect(res.success ? '' : res.error.issues.map((i) => i.message).join('\n')).toContain('« time »');
  });
});

/**
 * VERROU DE TYPE (`EtatData.lockedUntil`, etats.json) : même algèbre, même contexte et donc MÊME porte
 * de parse que le verrou d'instance — il vaut pour TOUTE instance de l'État, quelle que soit sa cause.
 */
describe('verrou de TYPE — une instance NUE de l’État en hérite', () => {
  it('À Terre à 0 Blessure : `retirerLEtat` est inerte, et se lève dès 1 Blessure regagnée', () => {
    expect(entreeDe('etats', 'a-terre', cat)!.lockedUntil, 'la donnée ne porte plus le verrou : la sonde ne mesure rien').toBeDefined();
    const c = mk();
    poserLesBlessures(c, { ...c.wounds, current: 0 });
    ajouter(c, 'a-terre', 1); // pose NUE : aucun verrou d'instance
    expect(isConditionLocked(c.conditions[0], c, cat)).toBe(true);
    retirerLEtat(c, 'a-terre', 1, cat);
    expect(hasCondition(c, 'a-terre', cat), 'À Terre retiré à 0 Blessure (LDB 18 l.15)').toBe(true);
    poserLesBlessures(c, { ...c.wounds, current: 1 });
    expect(isConditionLocked(c.conditions[0], c, cat)).toBe(false);
    retirerLEtat(c, 'a-terre', 1, cat);
    expect(hasCondition(c, 'a-terre', cat)).toBe(false);
  });

  // La raison rendue est celle du verrou QUI TIENT : à 5 Blessures, le verrou de TYPE d'À Terre est
  // TOMBÉ — dire « il faut regagner au moins 1 Blessure » serait FAUX.
  it('verrou d’INSTANCE sur un État qui porte AUSSI un verrou de type : la raison est celle de l’instance', () => {
    const c = mk();
    poserLesBlessures(c, { ...c.wounds, current: 5 });
    poserLEtat(c, 'hemorragique', 1, cat, { auteur: null });
    ajouter(c, 'a-terre', 1, { lockedUntil: noHemo });
    const inst = c.conditions.find((x) => x.id === 'a-terre')!;
    expect(isConditionLocked(inst, c, cat), 'l’Hémorragique tient encore : l’État est verrouillé').toBe(true);
    expect(raisonVerrouEtat(inst, c, cat), 'la raison est celle du verrou d’instance, jamais celle du TYPE à 5 Blessures').toEqual({ motif: 'etatVerrouille' });
    // TÉMOIN — à 0 Blessure, sans verrou d'instance, c'est bien la raison du TYPE qui est rendue.
    const d = mk();
    poserLesBlessures(d, { ...d.wounds, current: 0 });
    ajouter(d, 'a-terre', 1);
    expect(raisonVerrouEtat(d.conditions[0], d, cat)).toEqual({ motif: 'verrouDeLEtat', etat: { id: 'a-terre' } });
  });

  it('un État posé jusqu’à la fin de la rencontre attend l’Aide Médicale, et son verrou le dit (LDB 18 l.53)', () => {
    const c = mk();
    poserLEtat(c, 'sonne', 1, cat, { duree: { finDeRencontre: true } });
    expect(raisonVerrouEtat(c.conditions[0], c, cat)).toEqual({ motif: 'verrouJusquALaFinDeLaRencontre', acte: 'medicalAid' });
  });

  it('la donnée ne peut pas authorer un verrou de TYPE sur un sujet non garanti', () => {
    const res = parserSousCatalogue(etatsSchema, [{
      id: 'x', type: 'etats', label: 'X', desc: 'x', source: { book: 'livre-de-base', page: 1 },
      lockedUntil: { kind: 'flag', expr: 'porte-ouverte' },
    }], cat);
    expect(res.success).toBe(false);
    expect(res.success ? '' : res.error.issues.map((i) => i.message).join('\n')).toContain('« flag »');
  });
});

/**
 * Le verrou de TYPE (`lockedUntil`) est la DONNÉE du verrou ; `lockedReason` n'en est que le libellé,
 * chacun authorable SEUL au Codex. Sans libellé, le moteur rend la raison générique (`refus.etatVerrouille`).
 * Un soin de Détermination NUL, lui, se dit par l'absence du champ (`LDB 17 l.61`).
 */
describe('etats.json — verrou de type sans libellé, et soin de Détermination', () => {
  const etat = (extra: Record<string, unknown>) => ([{
    id: 'x', type: 'etats', label: 'X', desc: 'x', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#ffffff', ...extra,
  }]);
  const pbPleins = { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 } as const;

  it('chaque champ du verrou s’authore SEUL, et un verrou sans libellé rend la raison générique', () => {
    expect(parserSousCatalogue(etatsSchema, etat({ lockedUntil: pbPleins }), cat).success).toBe(true);
    expect(parserSousCatalogue(etatsSchema, etat({ lockedReason: 'parce que' }), cat).success).toBe(true);
    const sansLibelle = catalogueDeTest({
      ...documents,
      'etats.json': documents['etats.json']?.map((etat) =>
        etat.id === 'sonne' ? { ...etat, lockedUntil: pbPleins } : etat),
    });
    const c = mk();
    poserLesBlessures(c, { ...c.wounds, current: 0 });
    ajouter(c, 'sonne', 1, undefined, sansLibelle);
    const inst = c.conditions.find((x) => x.id === 'sonne')!;
    expect(isConditionLocked(inst, c, sansLibelle), 'le verrou de TYPE tient, libellé ou non').toBe(true);
    const raison = raisonVerrouEtat(inst, c, sansLibelle);
    expect(raison).toEqual({ motif: 'verrouDeLEtat', etat: { id: 'sonne' } });
    expect(humanizeRefus(raison!, sansLibelle)).toBe(t('refus.etatVerrouille'));
    // TÉMOIN — l'État qui PORTE son libellé authoré rend celui-là, jamais le générique.
    const d = mk();
    poserLesBlessures(d, { ...d.wounds, current: 0 });
    ajouter(d, 'a-terre', 1);
    const libelle = raisonVerrouEtat(d.conditions[0], d, cat);
    expect(libelle).toEqual({ motif: 'verrouDeLEtat', etat: { id: 'a-terre' } });
    expect(humanizeRefus(libelle!, cat)).toBe(entreeDe('etats', 'a-terre', cat)!.lockedReason);
  });

  it('un soin de Détermination nul ou fractionnaire est refusé', () => {
    expect(parserSousCatalogue(etatsSchema, etat({ resolveHeals: 1 }), cat).success).toBe(true);
    expect(parserSousCatalogue(etatsSchema, etat({ resolveHeals: 0 }), cat).success, '0 n’est pas un soin : l’absence du champ le dit').toBe(false);
    expect(parserSousCatalogue(etatsSchema, etat({ resolveHeals: 1.5 }), cat).success).toBe(false);
  });
});

/** `compare` lit, sur la vue du porteur, la valeur d'une Compétence et ce qu'il porte (Armure du corps, meilleure arme,
 *  armes à poudre). LDB 09 l.17, l.25, l.30 ; LDB 63 l.13 ; LDB 62 l.133 ; LDB 14 l.34 */
describe('compare sur une Compétence et sur l’équipement du porteur', () => {
  const vaut = (c: Combatant, subject: Extract<Condition, { kind: 'compare' }>['subject'], value: number): boolean =>
    evalCondition({ kind: 'compare', subject, op: '==', value }, conditionLockCtx(c, cat), cat);
  const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;

  it('une Compétence de Base sans instance vaut sa Caractéristique ; la meilleure spécialisation possédée compte', () => {
    const c = combattantDeTest({ characteristics: { 'capacite-de-combat': 40 } });
    expect(vaut(c, { who: 'target', skill: { id: 'corps-a-corps' } }, 40)).toBe(true);
    c.skills = [{ id: 'corps-a-corps', characteristic: 'capacite-de-combat', spec: 'base', advances: 5 }, { id: 'corps-a-corps', characteristic: 'capacite-de-combat', spec: 'escrime', advances: 12 }];
    expect(vaut(c, { who: 'target', skill: { id: 'corps-a-corps' } }, 52)).toBe(true);
  });

  it('une Compétence Avancée vaut 0 tant qu’elle n’a aucune Augmentation', () => {
    const c = combattantDeTest({ characteristics: { 'capacite-de-tir': 40 }, skills: [{ id: 'projectiles', characteristic: 'capacite-de-tir', spec: 'arc', advances: 0 }] });
    expect(vaut(c, { who: 'target', skill: { id: 'projectiles' } }, 0)).toBe(true);
    c.skills = [{ id: 'projectiles', characteristic: 'capacite-de-tir', spec: 'arc', advances: 3 }];
    expect(vaut(c, { who: 'target', skill: { id: 'projectiles' } }, 43)).toBe(true);
  });

  it('l’Armure du corps somme les pièces portées au corps, ni la tête, ni une pièce rangée, ni l’Armure du Trait', () => {
    const piece = (uid: string, pa: number, locs: ItemInstance['locs'], equipped = true) =>
      ({ uid, label: uid, kind: 'armor', equipped, pa, locs, qualities: [], enc: 0 } as ItemInstance);
    const c = combattantDeTest({ items: [piece('a', 2, ['corps']), piece('b', 1, ['corps', 'brasG']), piece('c', 3, ['tete']), piece('d', 4, ['corps'], false)], traits: [{ id: 'armure', value: 2 }] });
    expect(vaut(c, { who: 'target', field: 'armureDuCorps' }, 3)).toBe(true);
  });

  it('la meilleure arme se lit hors Bonus de Force ; une arme à poudre se compte', () => {
    const c = combattantDeTest({ characteristics: { force: 60 }, weapons: [weaponFromItem(objet('arme-simple'), undefined, undefined, undefined, cat)] });
    expect(vaut(c, { who: 'target', field: 'meilleureArme' }, 4)).toBe(true);
    expect(vaut(c, { who: 'target', field: 'armesAPoudre' }, 0)).toBe(true);
    c.weapons.push(weaponFromItem(objet('arquebuse'), undefined, undefined, undefined, cat));
    expect(vaut(c, { who: 'target', field: 'meilleureArme' }, 9)).toBe(true);
    expect(vaut(c, { who: 'target', field: 'armesAPoudre' }, 1)).toBe(true);
  });

  it('les jours sans manger se lisent sur la faim du porteur, 0 quand il est nourri (CRB 039 l.191)', () => {
    const c = combattantDeTest({});
    expect(vaut(c, { who: 'target', field: 'joursSansManger' }, 0)).toBe(true);
    c.hunger = { days: 2, tests: 0, failures: 0 };
    expect(vaut(c, { who: 'target', field: 'joursSansManger' }, 2)).toBe(true);
  });

  it('la branche d’échec d’une Nausée de banc : Sonné et Souillé pour son porteur nourri, Sonné seul après un jour sans manger (CRB 039 l.191)', () => {
    const etat = (id: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id } }] } });
    const echec: Flow = { kind: 'sequence', etapes: [etat('sonne'), {
      kind: 'si', condition: { kind: 'compare', subject: { who: 'caster', field: 'joursSansManger' }, op: '==', value: 0 }, alors: etat('besmirched'),
    }] };
    const etats = (c: Combatant) => flattenFlow(echec, conditionLockCtx(c, cat), cat).flatMap((e) => e.ops.flatMap((o) => (o.op === 'condition' ? [o.id.id] : [])));
    const porteur = combattantDeTest({});
    const nourri = etats(porteur);
    porteur.hunger = { days: 1, tests: 0, failures: 0 };
    expect([nourri, etats(porteur)]).toEqual([['sonne', 'besmirched'], ['sonne']]);
  });
});
