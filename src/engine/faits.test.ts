/**
 * LES FAITS APPLIQUÉS (#4574 lot 3) : ce que rend `applyOps` pour la classe des Blessures, de l'Avantage, des États, de
 * la Corruption et de l'argent est une entrée `fait` par fait, nommée par sa cible ; les faits sont le contrat positif de
 * chaque genre. Leur phrase est celle de l'hôte (`src/hote/faits-rediges.hors-store.test.ts`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from './idsDeTest.testkit';
import type { Combatant, Weapon } from './types';
import type { OpsCtx } from './ops/contexte';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { syncDerivedConditions } from './conditions';
import { poserLEtat } from './poseDesEtats';
import { type Applique, type FaitApplique, estUnGain, faitsDe, gainsSommes } from './faits';
import { nomDe, poserLeNommeur } from './nom';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';
import { desDuTest, deFixe } from './dice.testkit';
import { poserLInventaire } from './items/pose';
import { COND } from './etatsNommes';


function heros(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 35 },
    wounds: blessuresDeBase(20, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 2, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], items: [], diseases: [],
    ...p,
  }) as Combatant;
}
const ctx = (x: Partial<OpsCtx> = {}): OpsCtx => ({ idNeuf: idsDeTest, auteurId: null, now: 0, ...x });
const EPEE = { label: 'Épée', type: 'melee', damage: { flat: 4, plusBF: true }, qualities: [], reach: 'Moyenne' } as unknown as Weapon;
const appliquer = (ops: GameOp[], c = heros(), x: Partial<OpsCtx> = {}, rng = desDuTest): Applique => opsAuxDes(c, ops, ctx(x), rng);
const sur = { cible: 'h', camp: 'groupe' } as const;

/** `source` : ce qui applique le lot (`sourceDuLot`) que la ligne nomme, argument de rendu jamais porté par le fait ; `sorti` : l'État
 *  dont la sortie joue le dernier fait, que sa ligne nomme. */
interface Cas { nom: string; jouer: () => Applique; faits: FaitApplique[]; source?: { libelle: string }; sorti?: string }

const CORPUS: Cas[] = [
  { nom: 'Blessures d’un coup d’arme', jouer: () => appliquer([{ op: 'wounds', amount: 12, weaponHit: true }], heros(), { weapon: EPEE, location: 'corps' }),
    faits: [{ genre: 'blessures', ...sur, valeur: -6 }] },
  { nom: 'Blessures sans atténuation', jouer: () => appliquer([{ op: 'wounds', amount: 3 }]),
    faits: [{ genre: 'blessures', ...sur, valeur: -3, mitigation: 'sans' }] },
  { nom: 'Blessures après PA et BE', jouer: () => appliquer([{ op: 'wounds', amount: 9, ignoreTB: false, ignoreAP: false }]),
    faits: [{ genre: 'blessures', ...sur, valeur: -3, mitigation: { pa: 'touches', be: 'deduit' } }] },
  { nom: 'Blessures après PA seuls', jouer: () => appliquer([{ op: 'wounds', amount: 9, ignoreAP: false }]),
    faits: [{ genre: 'blessures', ...sur, valeur: -7, mitigation: { pa: 'touches', be: 'ignore' } }] },
  { nom: 'Blessures après BE seule', jouer: () => appliquer([{ op: 'wounds', amount: 9, ignoreTB: false }]),
    faits: [{ genre: 'blessures', ...sur, valeur: -5, mitigation: { pa: 'ignores', be: 'deduit' } }] },
  { nom: 'soin', jouer: () => appliquer([{ op: 'heal', amount: 4 }]),
    faits: [{ genre: 'blessures', ...sur, valeur: 4 }] },
  { nom: 'soin plafonné', jouer: () => appliquer([{ op: 'heal', amount: 40 }]),
    faits: [{ genre: 'blessures', ...sur, valeur: 10 }] },
  { nom: 'soin du lanceur', jouer: () => appliquer([{ op: 'healCaster', amount: 3 }], heros({ id: 't', label: 'Cible' }), { caster: heros() }),
    faits: [{ genre: 'blessures', ...sur, valeur: 3 }] },
  { nom: 'vol de vie', jouer: () => appliquer([{ op: 'lifeSteal', num: 1, den: 2 }], heros({ id: 'v', label: 'Victime', camp: 'ennemis' }), { caster: heros(), woundsDealt: 6 }),
    faits: [{ genre: 'blessures', ...sur, valeur: 3, vol: true }] },
  { nom: 'soin qui lève un verrou', jouer: () => {
    const c = heros();
    poserLEtat(c, COND.hemorragique, 1, catalogueDuProcessus(), { auteur: null, pose: { ...{ unlockBy: 'medicalAid' } } });
    return appliquer([{ op: 'heal', amount: 1 }], c);
  }, faits: [{ genre: 'blessures', ...sur, valeur: 1 }, { genre: 'etat', ...sur, id: COND.hemorragique, valeur: -1, verrouLeve: true }, { genre: 'etat', ...sur, id: COND.extenue, valeur: 1 }], sorti: COND.hemorragique },
  { nom: 'gain d’Avantage', jouer: () => appliquer([{ op: 'gainAdvantage', amount: 2 }]),
    faits: [{ genre: 'avantage', unite: 'avantage', ...sur, valeur: 2, total: 2 }] },
  { nom: 'gain d’un Avantage', jouer: () => appliquer([{ op: 'gainAdvantage', amount: 1 }]),
    faits: [{ genre: 'avantage', unite: 'avantage', ...sur, valeur: 1, total: 1 }] },
  { nom: 'Avantage complété', jouer: () => appliquer([{ op: 'topUpAdvantage', amount: 3 }], heros({ advantage: elanFixe(1)})),
    faits: [{ genre: 'avantage', unite: 'avantage', ...sur, valeur: 2, total: 3, complete: true }] },
  { nom: 'État sans durée', jouer: () => appliquer([{ op: 'condition', id: { id: COND.sonne }, value: 2 }]),
    faits: [{ genre: 'etat', ...sur, id: COND.sonne, valeur: 2 }] },
  { nom: 'État en Rounds', jouer: () => appliquer([{ op: 'condition', id: { id: COND.aveugle }, durationRounds: 3 }]),
    faits: [{ genre: 'etat', ...sur, id: COND.aveugle, valeur: 1, duree: { rounds: 3 } }] },
  { nom: 'État d’un Round', jouer: () => appliquer([{ op: 'condition', id: { id: COND.aveugle }, durationRounds: 1 }]),
    faits: [{ genre: 'etat', ...sur, id: COND.aveugle, valeur: 1, duree: { rounds: 1 } }] },
  { nom: 'État en minutes', jouer: () => appliquer([{ op: 'condition', id: { id: COND.empetre }, durationMinutes: 30 }]),
    faits: [{ genre: 'etat', ...sur, id: COND.empetre, valeur: 1, duree: { minutes: 30 } }] },
  { nom: 'État en heures', jouer: () => appliquer([{ op: 'condition', id: { id: COND.empetre }, durationHours: 3 }]),
    faits: [{ genre: 'etat', ...sur, id: COND.empetre, valeur: 1, duree: { minutes: 180 } }] },
  { nom: 'annonce d’un État par Round', jouer: () => appliquer([{ op: 'condition', id: { id: COND.extenue }, perRound: true }], heros(), { label: 'Brume' }),
    faits: [{ genre: 'etat', ...sur, id: COND.extenue, valeur: 0, duree: { parRound: 1 } }], source: { libelle: 'Brume' } },
  { nom: 'annonce d’un État par Round sans libellé', jouer: () => appliquer([{ op: 'condition', id: { id: COND.extenue }, perRound: true, value: 2 }]),
    faits: [{ genre: 'etat', ...sur, id: COND.extenue, valeur: 0, duree: { parRound: 2 } }] },
  { nom: 'État qui dépense l’Avantage', jouer: () => appliquer([{ op: 'condition', id: { id: COND.sonne } }], heros({ advantage: elanFixe(3)})),
    faits: [{ genre: 'etat', ...sur, id: COND.sonne, valeur: 1 }, { genre: 'avantage', unite: 'avantage', ...sur, valeur: -3, total: 0 }] },
  { nom: 'État non cumulable déjà porté', jouer: () => { const c = heros(); poserLEtat(c, COND.aTerre, 1, catalogueDuProcessus()); return appliquer([{ op: 'condition', id: { id: COND.aTerre } }], c); },
    faits: [] },
  { nom: 'État non cumulable déjà porté, en Rounds', jouer: () => { const c = heros(); poserLEtat(c, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null }); return appliquer([{ op: 'condition', id: { id: COND.inconscient }, durationRounds: 2 }], c); },
    faits: [] },
  { nom: 'Avantage dépensé à la perte du tour', jouer: () => appliquer([{ op: 'spendAdvantage' }], heros({ advantage: elanFixe(3)})),
    faits: [{ genre: 'avantage', unite: 'avantage', ...sur, valeur: -3, total: 0 }] },
  { nom: 'État porté', jouer: () => appliquer([{ op: 'condition', id: { id: COND.sonne }, carried: true }], heros(), { label: 'Sort', defaultDurationRounds: 2 }),
    faits: [{ genre: 'etat', ...sur, id: COND.sonne, valeur: 1, porte: {}, duree: { rounds: 2 } }] },
  { nom: 'État porté à durée d’op', jouer: () => appliquer([{ op: 'condition', id: { id: COND.inconscient }, carried: true, durationRounds: 4 }], heros(), { label: 'Contrecoup', defaultDurationRounds: 2 }),
    faits: [{ genre: 'etat', ...sur, id: COND.inconscient, valeur: 1, porte: {}, duree: { rounds: 4 } }] },
  { nom: 'État porté par un effet permanent', jouer: () => {
    const c = heros();
    c.activeEffects = [{ label: 'Forme', effectId: 'forme', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'condition', id: { id: COND.sonne }, value: 1 }] }];
    return appliquer([], c);
  }, faits: [{ genre: 'etat', ...sur, id: COND.sonne, valeur: 1, porte: {} }] },
  { nom: 'État porté qui part avec son effet', jouer: () => {
    const c = heros();
    c.activeEffects = [{ label: 'Forme', effectId: 'forme', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'condition', id: { id: COND.sonne }, value: 1 }] }];
    syncDerivedConditions(c);
    return appliquer([{ op: 'endTransform', tag: 'forme' }], c);
  }, faits: [{ genre: 'effet', ...sur, op: { op: 'endTransform', tag: 'forme' }, valeur: 1 }, { genre: 'etat', ...sur, id: COND.sonne, valeur: -1, porte: {} }, { genre: 'etat', ...sur, id: COND.extenue, valeur: 1 }], sorti: COND.sonne },
  { nom: 'tout l’État retiré', jouer: () => { const c = heros(); poserLEtat(c, COND.extenue, 3, catalogueDuProcessus()); return appliquer([{ op: 'removeCondition', id: { id: COND.extenue }, all: true }], c); },
    faits: [{ genre: 'etat', ...sur, id: COND.extenue, valeur: -3, tous: true }] },
  { nom: 'pions d’État retirés', jouer: () => { const c = heros(); poserLEtat(c, COND.extenue, 3, catalogueDuProcessus()); return appliquer([{ op: 'removeCondition', id: { id: COND.extenue }, value: 2 }], c); },
    faits: [{ genre: 'etat', ...sur, id: COND.extenue, valeur: -2 }] },
  { nom: 'Corruption retirée', jouer: () => appliquer([{ op: 'corruption', amount: -2 }], heros({ corruption: 5 })),
    faits: [{ genre: 'corruption', ...sur, valeur: -2, total: 3 }] },
  { nom: 'Corruption ajoutée', jouer: () => appliquer([{ op: 'corruption', amount: 1 }], heros({ corruption: 2 })),
    faits: [{ genre: 'corruption', ...sur, valeur: 1, total: 3 }] },
  { nom: 'Corruptions ajoutées', jouer: () => appliquer([{ op: 'corruption', amount: 2 }], heros({ corruption: 2 })),
    faits: [{ genre: 'corruption', ...sur, valeur: 2, total: 4 }] },
  { nom: 'argent gagné', jouer: () => appliquer([{ op: 'money', montant: { brass: 250 } }]),
    faits: [{ genre: 'argent', ...sur, valeur: 250 }] },
  { nom: 'argent perdu', jouer: () => {
    const c = heros();
    appliquer([{ op: 'money', montant: { brass: 500 } }], c);
    return appliquer([{ op: 'money', montant: { brass: -30 } }], c, { label: 'Péage' });
  }, faits: [{ genre: 'argent', ...sur, valeur: -30 }], source: { libelle: 'Péage' } },
  { nom: 'objets reçus en nombre tiré', jouer: () => appliquer([{ op: 'giveTrapping', objet: { id: 'ration' }, count: { dice: { n: 1, sides: 10 } } }], heros(), {}, deFixe(7)),
    faits: [{ genre: 'possession', ...sur, objet: { trapping: 'ration', nom: fixtureText('Vivres, 1 jour') }, valeur: 7 }] },
  { nom: 'profil personnalisé reçu', jouer: () => appliquer([{ op: 'giveTrapping', custom: 'Babiole' }]),
    faits: [{ genre: 'possession', ...sur, objet: { custom: fixtureText('Babiole') }, valeur: 1 }] },
];

describe('applyOps rend ses faits en entrées', () => {
  it.each(CORPUS.map((c) => [c.nom, c] as const))('%s : ses faits, dans leur ordre', (_nom, cas) => {
    expect(faitsDe(cas.jouer())).toEqual(cas.faits);
  });

  const catalogueDeLaBabiole = () => {
    const source = { book: 'livre-de-base', page: 1 } as const;
    return catalogueDeTest({ 'trappings.json': [{
      id: 'babiole-de-fixture', type: 'trappings', label: 'Babiole de la fixture', accord: 'feminin', categorie: 'trapping', subType: null,
      availability: 'commune', qualities: [], price: { gold: 0, silver: 1, brass: 0 }, source,
    }, {
      id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
      availability: null, qualities: [], price: null, source, unarmed: true, damage: { plusBF: true, flat: 0 },
    }] });
  };

  it('l’un de ses Biens, c’est un achat de la liste des prix : d’une pile d’objets un seul part, d’un carquois un lot de douze (CRB 047 l.69 ; LDB 62 l.113)', () => {
    const catalogue = catalogueDeLaBabiole();
    const c = heros();
    appliquer([{ op: 'giveTrapping', objet: { id: 'babiole-de-fixture' } }], c, { catalogue });
    poserLInventaire(c, c.items!.map((i) => ({ ...i, qty: 5 })));
    const a = appliquer([{ op: 'objetPerdu', tirage: 'plusPrecieux' }], c, { catalogue, label: 'Impayés' });
    expect(a).toEqual([expect.objectContaining({ sorte: 'fait', source: { libelle: 'Impayés' } })]);
    expect(faitsDe(a)).toEqual([{ genre: 'possession', ...sur, objet: { trapping: 'babiole-de-fixture', nom: 'Babiole de la fixture' }, valeur: -1 }]);
    expect(c.items!.map((i) => i.qty)).toEqual([4]);

    const archer = heros();
    poserLInventaire(archer, []);
    appliquer([{ op: 'giveTrapping', objet: { id: 'fleche' } }], archer);
    poserLInventaire(archer, archer.items!.map((i) => ({ ...i, qty: 30 })));
    for (const reste of [18, 6]) {
      expect(faitsDe(appliquer([{ op: 'objetPerdu', tirage: 'auHasard' }], archer))).toMatchObject([{ genre: 'possession', objet: { trapping: 'fleche' }, valeur: -12 }]);
      expect(archer.items!.map((i) => i.qty)).toEqual([reste]);
    }
    expect(faitsDe(appliquer([{ op: 'objetPerdu', tirage: 'auHasard' }], archer)), 'moins d’un lot : tout ce qui reste').toMatchObject([{ valeur: -6 }]);
    expect(archer.items).toEqual([]);
  });

  it('`plusLourds` : les objets les plus lourds partent, l’équipé en dernier, jusqu’à l’Encombrement gardé (Lustria 83 l.120)', () => {
    const c = heros();
    const objet = (uid: string, enc: number, equipped = false) => ({ uid, label: uid, kind: 'misc' as const, qualities: [], enc, equipped });
    poserLInventaire(c, [objet('leger', 1), objet('lourd', 5), objet('moyen', 3), objet('porte', 3, true)]);
    appliquer([{ op: 'objetPerdu', tirage: 'plusLourds', encGarde: 4 }], c);
    expect(c.items!.map((i) => i.uid)).toEqual(['leger', 'porte']);
    appliquer([{ op: 'objetPerdu', tirage: 'plusLourds', encGarde: 4 }], c);
    expect(c.items!.map((i) => i.uid), 'déjà sous l’Encombrement gardé : rien ne part').toEqual(['leger', 'porte']);
    poserLInventaire(c, [{ ...objet('bourse', 0), money: { gold: 1000, silver: 0, brass: 0 } }, objet('leger', 1), { ...objet('jambe', 2, true), subType: 'protheses' }]);
    appliquer([{ op: 'objetPerdu', tirage: 'plusLourds', encGarde: 4 }], c);
    expect(c.items!.map((i) => i.uid), 'la bourse part pour le poids de ses pièces, la prothèse portée ne pèse rien').toEqual(['leger', 'jambe']);
  });

  it('un bien sorti n’est pas un gain, un bien entré en est un', () => {
    const bien = { genre: 'possession', ...sur, objet: { custom: fixtureText('Babiole') } } as const;
    expect([estUnGain({ ...bien, valeur: -1 }), estUnGain({ ...bien, valeur: 2 })]).toEqual([false, true]);
  });

  it('les gains se somment par cible et par objet, les pertes et les autres faits laissés', () => {
    const bien = { genre: 'possession', ...sur, objet: { custom: fixtureText('Babiole') } } as const;
    const autre = { ...bien, cible: 'autre' };
    const argent = { genre: 'argent', ...sur } as const;
    expect(gainsSommes([{ ...bien, valeur: 1 }, { ...argent, valeur: 12 }, { ...bien, valeur: -1 }, { ...autre, valeur: 3 }, { ...bien, valeur: 2 }]))
      .toEqual([{ ...bien, valeur: 3 }, { ...argent, valeur: 12 }, { ...autre, valeur: 3 }]);
  });

  it('l’objet perdu se dit par EXACTEMENT un fait de possession négatif', () => {
    const catalogue = catalogueDeLaBabiole();
    const c = heros();
    appliquer([{ op: 'giveTrapping', objet: { id: 'babiole-de-fixture' } }], c, { catalogue });
    const a = appliquer([{ op: 'objetPerdu', tirage: 'auHasard' }], c, { catalogue });
    expect(faitsDe(a)).toEqual([{ genre: 'possession', ...sur, objet: { trapping: 'babiole-de-fixture', nom: 'Babiole de la fixture' }, valeur: -1 }]);
    expect(c.items).toEqual([]);
  });

  it('chaque fait est une entrée nommée par sa cible, avec le libellé de son lot, ou l’État sorti qui le laisse', () => {
    for (const cas of CORPUS) {
      const faits = cas.jouer().filter((e) => e.sorte === 'fait');
      expect(faits.map((e) => [e.nom, e.source]), cas.nom).toEqual(faits.map((_, i) => ['Cobaye', cas.sorti && i === faits.length - 1 ? { entite: { kind: 'etat', id: cas.sorti } } : cas.source]));
    }
  });

  it('une application imbriquée rend ses faits à l’application qui la contient', () => {
    const faits = faitsDe(appliquer([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'condition', id: { id: COND.aveugle } }] }] }]));
    expect(faits).toEqual([{ genre: 'etat', ...sur, id: COND.aveugle, valeur: 1 }]);
  });

  it('le camp de la cible est figé dans le fait', () => {
    const hostile = faitsDe(appliquer([{ op: 'wounds', amount: 3 }], heros({ id: 'e', camp: 'ennemis' })));
    const neutre = faitsDe(appliquer([{ op: 'wounds', amount: 3 }], heros({ id: 'p', camp: 'neutre' })));
    expect([...hostile, ...neutre]).toEqual([
      { genre: 'blessures', cible: 'e', camp: 'ennemis', valeur: -3, mitigation: 'sans' },
      { genre: 'blessures', cible: 'p', camp: 'neutre', valeur: -3, mitigation: 'sans' },
    ]);
  });

  it('l’entrée nomme la cible par le nommeur posé, jamais par son libellé (#4017)', () => {
    const silhouette = nomDe({ id: 'silhouette', label: 'Silhouette' });
    const avant = poserLeNommeur((id) => (id === 'h' ? silhouette : null));
    try {
      const entrees = appliquer([{ op: 'wounds', amount: 3 }, { op: 'gainAdvantage', amount: 1 }, { op: 'corruption', amount: 1 }]);
      expect(entrees.map((e) => (e.sorte === 'fait' ? [e.fait.genre, e.nom] : null))).toEqual([['blessures', 'Silhouette'], ['avantage', 'Silhouette'], ['corruption', 'Silhouette']]);
    } finally {
      poserLeNommeur(avant);
    }
  });
});
