/**
 * Les Rancunes : l'héritier de l'offenseur, la Rancune que tous tiennent, celle qu'un parent reprend, le sang versé et la
 * victoire du Talent qui tient lieu de Rancune, sur des sortes de fixture que portent les Elfes.
 * DPG 21 l.39-49 ; DPG 22 l.11, l.49-55, l.61-73
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { draineEtapes } from './cascade.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { placeDuHeros } from './compagnies';
import { applyEffects, relireLesConditionsDEtat } from './effets/effets';
import { checkBattleOver } from './combat/finDeCombat';
import { franchirLesEtapes } from './paieDesAmbitions';
import { refusDAcquerirLeTalent } from './depenseDePx';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { narratifSchema, type Ambition } from '../data/schemas/defs-scenes/narratif';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ciblesDeRancune, traitsPsyPossedes } from '../engine/psych/ciblesAcquises';
import type { Combatant } from '../engine/types';
import { lireSave, snapshotSave } from './persistance/save';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/sceneNeuve';

const TALENT = 'rancune-ancestrale';
const TRIBU = 'clan-mors';
const px = (amount: number) => [{ op: 'px' as const, amount }];
const sorte = (id: string, regles: object, exemples?: object[]) => ({ id, type: 'sortesDAmbition', label: id, source: sourceDuCoeur('5e'), portee: 'heros', coeurs: { '5e': regles }, ...(exemples ? { exemples } : {}) });
const drapeau = (expr: string): ConditionCondCtx => ({ kind: 'flag', expr });
const SORTES = [
  sorte('grief', { when: { kind: 'race', id: 'haut-elfe', who: 'any' }, places: { auDepart: 5 }, tantQuElleCourt: { trait: { id: 'haine' } }, auSolde: px(10), retenueAuDeces: 10, commune: true, repriseParUnParent: true,
    talents: [{ talent: { id: TALENT }, victoire: { px: 30, pxSurUneTribu: 40 } }] }, [{
    id: 'du-livre', titre: 'du-livre', desc: 'Le récit.', target: { id: 'peau-verte' }, heritiers: [{ when: drapeau('pere-mort'), target: { id: 'mort-vivant' } }],
    etapes: [{ id: 'du-livre-reglee', desc: 'Obtenir réparation.', when: drapeau('du-livre-reglee') }],
  }]),
  sorte('griefs-tus', { aLaPlaceDe: { id: 'grief' }, auSolde: px(5) }),
];
const CAT = catalogueAvec({ 'sortesDAmbition.json': SORTES as never }, { regles: {}, coeur: '5e' });

const ambition = (id: string, champs: object = {}, sorteId = 'grief'): Ambition => ({
  id, titre: id, desc: 'Le récit.', sorte: { id: sorteId }, etapes: [{ id: `${id}-reglee`, desc: 'Obtenir réparation.', when: drapeau(`${id}-reglee`) }], ...champs,
}) as Ambition;
const abattu = (cible: object, min?: number) => ({ kind: 'abattu', target: cible, ...(min ? { min } : {}) });
const AMBITIONS = [
  ambition('affront', { target: { personnage: 'pere' }, heritiers: [{ when: drapeau('pere-mort'), target: { personnage: 'fils' } }, { when: drapeau('fils-mort'), target: { personnage: 'petit-fils' } }] }),
  ambition('vol'), ambition('silence', {}, 'griefs-tus'),
  ambition('meurtre', { target: { personnage: 'chef' }, etapes: [{ id: 'meurtre-reglee', desc: 'Le tuer.', when: abattu({ personnage: 'chef' }) }] }),
  ambition('horde', { target: { id: 'peau-verte' }, etapes: [{ id: 'horde-reglee', desc: 'En tuer deux.', when: abattu({ id: 'peau-verte' }, 2) }] }),
];

/** Le banc au cœur 5e, `e1`, `e2` et `h1`, elfes ceux d'`elfes`. */
function ouvrir(elfes: readonly string[] = ['e1', 'e2']): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ catalogue: CAT, graine: 3, desFixes: true });
  const scene = emptyScene('scene', 12, 12);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'scene', worldMap: null, narratif: { ...emptyNarratif(), ambitions: AMBITIONS }, projet: null });
  for (const id of ['e1', 'e2', 'h1']) recruter(banc, id, elfes.includes(id));
  return banc;
}
function recruter(banc: Banc, id: string, elfe: boolean): void {
  banc.getState().recruterLeHeros(engage(id, undefined, CAT));
  accorder(banc, id, elfe);
}
const accorder = (banc: Banc, id: string, elfe: boolean) => banc.setState((s) => ecrireActeur(s, id, (h) => ({ ...h, progression: '5e' as const, xp: 0, species: elfe ? 'hauts-elfes' : 'humains-reiklander', psychTraits: undefined, talents: h.talents.filter((x) => x.talentId !== 'destinee-5e') } as typeof h)));
const heros = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros;
const prendre = (banc: Banc, qui: string, ...ids: string[]) => { for (const id of ids) banc.getState().fixerLAmbition(id, qui); };
const relire = (banc: Banc) => relireLesConditionsDEtat(banc.getState, banc.setState);
const lever = (banc: Banc, flag: string) => { applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag }]); relire(banc); };
const cibles = (banc: Banc, id: string) => traitsPsyPossedes(heros(banc, id)).filter((p) => p.src?.kind === 'ambition').map((p) => p.cible);
const enPile = (banc: Banc) => banc.getState().objectives.map((o) => [o.porteur && 'heros' in o.porteur ? o.porteur.heros : 'groupe', o.id]);
const xp = (banc: Banc) => banc.getState().party.map((h) => h.xp);

describe('l’offenseur mort, son héritier (DPG 22 l.53)', () => {
  it('le Trait suit le dernier héritier dont la Condition est vraie', () => {
    const banc = ouvrir();
    prendre(banc, 'e1', 'affront');
    relire(banc);
    expect(cibles(banc, 'e1')).toEqual(['@pere']);
    lever(banc, 'pere-mort');
    expect(cibles(banc, 'e1')).toEqual(['@fils']);
    lever(banc, 'fils-mort');
    expect(cibles(banc, 'e1')).toEqual(['@petit-fils']);
  });

  it('la rune de Rancune se renomme contre l’offenseur du moment (DPG 34 l.53)', () => {
    const banc = ouvrir(), renommables = () => ciblesDeRancune(heros(banc, 'e1'), CAT);
    expect(renommables()).toEqual([]);
    prendre(banc, 'e1', 'affront');
    relire(banc);
    lever(banc, 'pere-mort');
    expect(renommables()).toEqual(['@fils']);
  });

  it('refusés : un héritier sans Cible, et celui que sa mort ne règle pas quand celle de la Cible règle', () => {
    const fautes = (a: Ambition) => parserSousCatalogue(narratifSchema, { ...emptyNarratif(), ambitions: [a] }, CAT).error?.issues.map((i) => i.path.join('.'));
    const heritiers = [{ when: abattu({ personnage: 'chef' }), target: { personnage: 'fils' } }];
    const tue = (quand: object) => ambition('x', { target: { personnage: 'chef' }, heritiers, etapes: [{ id: 'x-reglee', desc: 'x', when: quand }] });
    expect(fautes(ambition('x', { heritiers }))).toEqual(['ambitions.0.heritiers']);
    expect(fautes(tue(abattu({ personnage: 'chef' })))).toEqual(['ambitions.0.heritiers.0.target']);
    expect(fautes(tue(abattu({ personnage: 'fils' })))).toBeUndefined();
    expect(fautes(tue({ kind: 'any', of: [abattu({ personnage: 'chef' }), abattu({ personnage: 'fils' })] }))).toBeUndefined();
  });
});

describe('celle que tous tiennent paie aussi les autres (DPG 22 l.67)', () => {
  it('au carnet de tous les elfes : chacun la sienne, l’humain une fois', () => {
    const banc = ouvrir();
    prendre(banc, 'e1', 'vol');
    prendre(banc, 'e2', 'vol');
    lever(banc, 'vol-reglee');
    expect(xp(banc)).toEqual([10, 10, 10]);
  });

  it('le premier à l’accomplir mort ou parti, l’humain n’est pas payé une seconde fois', () => {
    const seconde = (sortir: (banc: Banc) => void) => {
      const banc = ouvrir();
      prendre(banc, 'e1', 'vol');
      prendre(banc, 'e2', 'vol');
      franchirLesEtapes(banc.getState, banc.setState, [{ id: 'vol-reglee', porteur: { heros: 'e1' } }]);
      const apres = heros(banc, 'h1').xp;
      sortir(banc);
      lever(banc, 'vol-reglee');
      return [apres, heros(banc, 'e2').xp, heros(banc, 'h1').xp];
    };
    expect(seconde((banc) => banc.setState((s) => ecrireActeur(s, 'e1', (h) => ({ ...h, dead: true }))))).toEqual([10, 10, 10]);
    expect(seconde((banc) => banc.getState().renvoyerLeHeros('e1'))).toEqual([10, 10, 10]);
  });

  it('sa compagnie, et elle seule : le groupe resté ailleurs ne reçoit rien', () => {
    const banc = ouvrir(['e1']);
    recruter(banc, 'h2', false);
    prendre(banc, 'e1', 'vol');
    banc.getState().creerLaCompagnie('Bande du bourg');
    const autre = garanti(banc.getState().compagnies.find((c) => c.id !== banc.getState().compagnieDuGroupe), 'Bande du bourg', 'compagnie').id;
    for (const id of ['e1', 'h2']) { banc.getState().mettreEnReserve(id); banc.getState().changerDeCompagnie(id, autre); }
    franchirLesEtapes(banc.getState, banc.setState, [{ id: 'vol-reglee', porteur: { heros: 'e1' } }]);
    expect(['e1', 'h2', 'h1'].map((id) => heros(banc, id).xp)).toEqual([10, 10, 0]);
  });

  it('au carnet d’un seul des deux, ou d’une sorte qui ne le dit pas : l’humain ne reçoit rien', () => {
    const banc = ouvrir();
    prendre(banc, 'e1', 'vol', 'silence');
    prendre(banc, 'e2', 'silence');
    lever(banc, 'vol-reglee');
    expect(xp(banc)).toEqual([10, 0, 0]);
    lever(banc, 'silence-reglee');
    expect(xp(banc)).toEqual([15, 5, 0]);
  });
});

describe('le porteur mort (DPG 22 l.73 ; DPG 21 l.39-49)', () => {
  const mourir = (banc: Banc, id: string) => {
    banc.setState((s) => ecrireActeur(s, id, (h) => ({ ...h, xpGagnes: 1000, dead: true, deces: { genre: 'noyade' as const } })));
    relire(banc);
  };
  /** `neuf` remplace `e1` mort, elfe ou non, et répond `reponse` à ce qu'on lui offre ; rend les genres des étapes. */
  const remplacer = (banc: Banc, elfe: boolean, reponse: string) => {
    banc.getState().remplacerLeHeros('e1', engage('neuf', undefined, CAT));
    accorder(banc, 'neuf', elfe);
    relire(banc);
    return draineEtapes(banc.getState, 10, undefined, (e) => (e.options ? reponse : undefined)).map((e) => e.kind);
  };

  it('chaque achat du Talent retient autant qu’une Rancune en cours', () => {
    const banc = ouvrir();
    prendre(banc, 'e1', 'vol');
    banc.setState((s) => ecrireActeur(s, 'e1', (h) => ({ ...h, talents: [{ talentId: TALENT, spec: 'peau-verte', times: 1 }, { talentId: TALENT, spec: 'mort-vivant', times: 1 }] } as typeof h)));
    mourir(banc, 'e1');
    expect(banc.getState().succession.droits.map((d) => [d.don, d.don === 'px' ? d.px : d.don === 'ambitions' ? d.ambitions : d.don])).toEqual([['px', 470], ['ambitions', ['vol']]]);
  });

  it('l’invite nomme le mort', () => {
    const banc = ouvrir();
    banc.setState((s) => ecrireActeur(s, 'e1', (h) => ({ ...h, label: 'Durin' } as typeof h)));
    prendre(banc, 'e1', 'vol');
    mourir(banc, 'e1');
    banc.getState().remplacerLeHeros('e1', engage('neuf', undefined, CAT));
    accorder(banc, 'neuf', true);
    relire(banc);
    expect(JSON.stringify(banc.getState().pendingCascade)).toContain('parent de Durin ?');
  });

  it('un parent reprend ses Rancunes ; un étranger à la famille n’en reprend aucune ; l’offre ne revient pas', () => {
    const parent = ouvrir();
    prendre(parent, 'e1', 'vol', 'affront');
    mourir(parent, 'e1');
    remplacer(parent, true, 'oui');
    expect(enPile(parent)).toEqual([['neuf', 'affront-reglee'], ['neuf', 'vol-reglee']]);
    const etranger = ouvrir();
    prendre(etranger, 'e1', 'vol');
    mourir(etranger, 'e1');
    remplacer(etranger, true, 'non');
    relire(etranger);
    expect([enPile(etranger), etranger.getState().pendingCascade ?? null]).toEqual([[], null]);
  });

  it('la Rancune toute faite de la sorte suit l’héritier, paie en commun et se reprend comme celles du paquet', () => {
    const banc = ouvrir();
    for (const id of ['e1', 'e2']) prendre(banc, id, 'du-livre');
    relire(banc);
    const avant = cibles(banc, 'e1');
    lever(banc, 'pere-mort');
    expect([avant, cibles(banc, 'e1')]).toEqual([['peau-verte'], ['mort-vivant']]);
    const reprise = ouvrir();
    prendre(reprise, 'e1', 'du-livre');
    mourir(reprise, 'e1');
    remplacer(reprise, true, 'oui');
    expect(enPile(reprise)).toEqual([['neuf', 'du-livre-reglee']]);
    lever(banc, 'du-livre-reglee');
    expect(xp(banc)).toEqual([10, 10, 10]);
  });

  it('un humain, à qui la sorte est fermée, n’est pas sollicité', () => {
    const banc = ouvrir();
    prendre(banc, 'e1', 'vol');
    mourir(banc, 'e1');
    expect([remplacer(banc, false, 'oui'), enPile(banc)]).toEqual([[], []]);
  });
});

describe('le sang versé (DPG 22 l.53)', () => {
  type Adversaire = { id: string; groups?: string[]; par?: string; etat?: Partial<Combatant> };
  /** Gagne un combat où chaque adversaire est tombé sous les coups de `par` (défaut `e1`), puis relit. */
  const vaincre = (banc: Banc, ...adversaires: Adversaire[]) => {
    const E = adversaires.map(({ id, groups = [], par = 'e1', etat = { dead: true } }) => combattantDeTest({ id, label: id, camp: 'ennemis', groups, misHorsDeCombatPar: par, ...etat }));
    const combatants = [...banc.getState().party.map((h) => structuredClone(h)), ...E];
    const ordre = combatants.map((c) => c.id);
    banc.setState({ battle: { combatants, order: ordre, baseOrder: ordre, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never });
    expect(checkBattleOver(banc.getState, banc.setState), 'le combat est gagné').toBe(true);
    relire(banc);
  };

  it('tué par un allié du porteur, ou laissé à terre au combat gagné : réglée ; enfui ou tombé de lui-même : non', () => {
    const issue = (a: Partial<Adversaire>) => {
      const banc = ouvrir();
      prendre(banc, 'e1', 'meurtre');
      vaincre(banc, { id: 'chef', ...a });
      return heros(banc, 'e1').xp;
    };
    const aTerre = { conditions: [{ id: 'inconscient', value: 1 }] } as Partial<Combatant>;
    expect([issue({ par: 'h1' }), issue({ etat: aTerre }), issue({ etat: { dead: true, exitReason: 'fuite' } as never }), issue({ par: 'personne' })]).toEqual([10, 10, 0, 0]);
  });

  it('tué par un héros tombé dans le même combat : réglée', () => {
    const banc = ouvrir();
    prendre(banc, 'e2', 'meurtre');
    banc.setState((s) => ecrireActeur(s, 'e1', (h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] } as typeof h)));
    vaincre(banc, { id: 'chef' });
    expect([heros(banc, 'e2').xp, banc.getState().abattus]).toEqual([10, ['chef']]);
  });

  describe('dans un combat du tour de campagne', () => {
    const DEUX = [{ id: 'g1', groups: ['peau-verte'] }, { id: 'g2', groups: ['peau-verte'] }];
    const rapporter = (banc: Banc, ...combats: string[][]) => {
      banc.setState({ combatsRapportes: combats.map((ids) => ids.map((id) => ({ id, groupes: ['peau-verte'] }))) });
      relire(banc);
      return [heros(banc, 'e1').xp, banc.getState().combatsRapportes];
    };
    it('la partie de la rencontre consigne ses abattus sans rien solder', () => {
      const banc = ouvrir();
      prendre(banc, 'e1', 'horde');
      banc.setState({ tourDeCampagne: { numero: 1, trajets: {}, rencontres: [{ route: 'r', minute: 0, camps: [[], []], fait: 0 }] } } as never);
      vaincre(banc, ...DEUX);
      const { abattus, combatsRapportes } = banc.getState();
      expect([heros(banc, 'e1').xp, abattus, combatsRapportes.map((c) => c.map((a) => a.id))]).toEqual([0, ['g1', 'g2'], [['g1', 'g2']]]);
      const lue = lireSave(JSON.stringify({ ...snapshotSave(ouvrir().getState(), '2026-12-23T00:00:00Z') }), null, CAT);
      expect(typeof lue === 'string' ? lue : lue.data.combatsRapportes).toEqual([]);
    });
    it('le monde lit les combats du rapport, chacun pour lui, une fois', () => {
      const [ensemble, separes] = [ouvrir(), ouvrir()];
      prendre(ensemble, 'e1', 'horde');
      prendre(separes, 'e1', 'horde');
      expect([rapporter(ensemble, ['g1', 'g2']), rapporter(separes, ['g1'], ['g2'])]).toEqual([[10, []], [0, []]]);
    });
  });

  it('deux gobelins dans le même combat, jamais un par combat', () => {
    const banc = ouvrir();
    prendre(banc, 'e1', 'horde');
    vaincre(banc, { id: 'g1', groups: ['peau-verte'] });
    vaincre(banc, { id: 'g2', groups: ['peau-verte'] });
    expect(heros(banc, 'e1').xp).toBe(0);
    vaincre(banc, { id: 'g3', groups: ['peau-verte'] }, { id: 'g4', groups: ['peau-verte'] });
    expect(heros(banc, 'e1').xp).toBe(10);
  });

  it('un personnage abattu avant la Rancune le reste, et la save le garde', () => {
    const banc = ouvrir();
    vaincre(banc, { id: 'chef' });
    const save = snapshotSave(banc.getState(), '2026-12-23T00:00:00Z');
    const lue = lireSave(JSON.stringify(save), null, CAT);
    expect(typeof lue === 'string' ? lue : lue.data.abattus).toEqual(['chef']);
    expect(typeof lireSave(JSON.stringify({ ...save, data: { ...save.data, abattus: [3] } }), null, CAT)).toBe('string');
  });

  describe('la victoire notable du Talent (DPG 21 l.47-49)', () => {
    const gagner = (spec: string, ...groupes: string[]) => {
      const banc = ouvrir();
      banc.setState((s) => ecrireActeur(s, 'e1', (h) => ({ ...h, talents: [{ talentId: TALENT, spec, times: 1 }] } as typeof h)));
      vaincre(banc, ...groupes.map((g, i) => ({ id: `x${i}`, groups: [g], par: i % 2 ? 'h1' : 'e1' })));
      return [xp(banc), banc.getState().pendingVictory?.xp];
    };
    it('un abattu de la Cible par héros engagé la paie, au seul porteur, et l’écran de victoire la compte', () => {
      expect(gagner('peau-verte', 'peau-verte', 'peau-verte', 'peau-verte')).toEqual([[30, 0, 0], expect.anything()]);
      expect(gagner('peau-verte', 'peau-verte', 'peau-verte', 'mort-vivant')[0]).toEqual([0, 0, 0]);
    });
    it('deux achats qu’une même victoire vise paient chacun ; la même Cible ne s’achète pas deux fois (DPG 21 l.49)', () => {
      const banc = ouvrir();
      const achats = [{ talentId: TALENT, spec: 'peau-verte', times: 1 }, { talentId: TALENT, spec: TRIBU, times: 1 }];
      banc.setState((s) => ecrireActeur(s, 'e1', (h) => ({ ...h, talents: achats } as typeof h)));
      const achat = (spec: string) => refusDAcquerirLeTalent({ ...heros(banc, 'e1'), species: 'nains' }, TALENT, spec, CAT)?.motif;
      expect([achat('peau-verte'), achat('mort-vivant')]).toEqual(['progressionRefusee', undefined]);
      vaincre(banc, ...['x0', 'x1', 'x2'].map((id) => ({ id, groups: ['peau-verte', TRIBU] })));
      expect(xp(banc)).toEqual([70, 0, 0]);
    });
    it('sur une tribu, l’autre valeur', () => {
      expect(gagner(TRIBU, TRIBU, TRIBU, TRIBU)[0]).toEqual([40, 0, 0]);
    });
  });
});

describe('les sortes du livre (DPG 22 l.31-49, l.61-73 ; DPG 21 l.47-49)', () => {
  const regles = (id: string) => garanti(entreeDe('sortesDAmbition', id, catalogueDuProcessus())?.coeurs['4e'], id, 'sorte au cœur 4e');
  it('25 PX, 50 PX de sang ; trois au départ dont une de sang, une par séance ; ce que chacune retient à la mort', () => {
    const lues = ['rancune', 'rancune-de-sang', 'rancune-de-groupe', 'rancune-de-groupe-de-sang'].map(regles);
    expect(lues.map((r) => [r.auSolde, r.places?.auDepart, r.places?.parSeance, r.retenueAuDeces, r.tantQuElleCourt?.trait.id])).toEqual([
      [px(25), 3, 1, 25, 'animosite'], [px(50), 1, undefined, 50, 'haine'], [px(25), 3, undefined, 25, 'animosite'], [px(50), undefined, undefined, 50, 'haine'],
    ]);
    expect(regles('rancune-de-sang').talents?.map((t) => t.victoire)).toEqual([{ px: 50, pxSurUneTribu: 75 }]);
  });
});
