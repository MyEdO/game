/**
 * Les places d'une sorte d'Ambition (`sortesDAmbition.json`) et le Trait qu'elle fait tenir tant qu'elle court, sur des
 * sortes de fixture : qui la porte (`when`), avec quoi elle ne se cumule pas (`exclusiveDe`), combien son porteur en prend
 * (`places`), au départ, par séance et au-delà, et son Trait (`tantQuElleCourt`).
 * DPG 22 l.7, l.33, l.39-49, l.55-67 ; MyEdO/game#7318
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { placeDuHeros } from './compagnies';
import { applyEffects, relireLesConditionsDEtat } from './effets/effets';
import { carnetEnVue } from './campagne';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { narratifSchema, type Ambition } from '../data/schemas/defs-scenes/narratif';
import { schema as sortesSchema } from '../data/schemas/defs/personnages/sortesDAmbition';
import { traitsPsyPossedes } from '../engine/psych/ciblesAcquises';
import { fortuneMax } from '../engine/talentEffects';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import { lireSave, snapshotSave } from './persistance/save';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/sceneNeuve';

const px = (amount: number) => [{ op: 'px' as const, amount }];
const nain = (who: 'any' | 'majorite'): ConditionCondCtx => ({ kind: 'race', id: 'nain', who });
const sorte = (id: string, portee: 'heros' | 'groupe', regles: object) => ({ id, type: 'sortesDAmbition', label: id, source: sourceDuCoeur('5e'), portee, coeurs: { '5e': regles } });

const SORTES = [
  sorte('rancune', 'heros', { when: nain('any'), exclusiveDe: ['ambition-longue'], places: { auDepart: 3, parSeance: 1, auDela: 1 }, tantQuElleCourt: { trait: { id: 'animosite' } }, auSolde: px(25), retenueAuDeces: 25 }),
  sorte('rancune-de-sang', 'heros', { aLaPlaceDe: { id: 'rancune' }, places: { auDepart: 1 }, tantQuElleCourt: { trait: { id: 'haine' } }, auSolde: px(50), retenueAuDeces: 50 }),
  sorte('rancune-du-groupe', 'groupe', { when: nain('majorite'), exclusiveDe: ['ambition-de-groupe-longue'], places: { auDepart: 3 }, tantQuElleCourt: { trait: { id: 'animosite' }, when: nain('any') }, auSolde: px(25), retenueAuDeces: 25 }),
];
const CAT = catalogueAvec({ 'sortesDAmbition.json': SORTES as never }, { regles: {}, coeur: '5e' });

const ambition = (id: string, sorteId: string, cible?: object): Ambition => ({
  id, titre: id, desc: 'Le récit.', sorte: { id: sorteId }, ...(cible ? { target: cible } : {}),
  etapes: [{ id: `${id}-reglee`, desc: 'Obtenir réparation.', when: { kind: 'flag', expr: `${id}-reglee` } }],
}) as Ambition;
const ELFE = { id: 'elfe' };
const AMBITIONS = [
  ambition('gloire', 'ambition-longue'),
  ambition('insulte', 'rancune', { personnage: 'ralfa' }), ambition('vol', 'rancune', ELFE), ambition('mepris', 'rancune', ELFE), ambition('barbe', 'rancune', ELFE), ambition('hache', 'rancune'),
  ambition('frere', 'rancune-de-sang', { personnage: 'gobelin' }), ambition('oncle', 'rancune-de-sang', { personnage: 'gobelin' }),
  ambition('forteresse', 'rancune-du-groupe', { personnage: 'baron' }), ambition('tresor', 'ambition-de-groupe-longue'),
];

/** Le banc au cœur 5e, le nain `n1`, `h1` et `h2`, nains eux aussi selon `nains`. */
function ouvrir(nains: readonly string[] = ['n1']): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ catalogue: CAT });
  const scene = emptyScene('scene', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'scene', worldMap: null, narratif: { ...emptyNarratif(), ambitions: AMBITIONS }, projet: null });
  const ids = ['n1', 'h1', 'h2'];
  for (const id of ids) banc.getState().recruterLeHeros(engage(id, undefined, CAT));
  banc.setState((s) => ecrireActeur(s, ids, (h) => ({ ...h, progression: '5e' as const, xp: 0, species: nains.includes(h.id) ? (h.id === 'n1' ? 'nains' : 'nains-altdorf') : 'humains-reiklander', psychTraits: undefined, fortune: fortuneMax(h, CAT) } as typeof h)));
  return banc;
}
const heros = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros;
const prendre = (banc: Banc, qui: string | undefined, ...ids: string[]) => { for (const id of ids) banc.getState().fixerLAmbition(id, qui); };
const relire = (banc: Banc) => relireLesConditionsDEtat(banc.getState, banc.setState);
const regler = (banc: Banc, id: string) => { applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: `${id}-reglee` }]); relire(banc); };
const finDeSeance = (banc: Banc) => { applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]); };
/** Les entrées que `geste` écrit au journal. */
const ecrites = (banc: Banc, geste: (banc: Banc) => void) => { const entrees = capterLesEntrees(banc); geste(banc); return entrees; };
const enCours = (banc: Banc, qui: string) => banc.getState().objectives.filter((o) => (o.porteur && 'heros' in o.porteur ? o.porteur.heros : 'groupe') === qui).map((o) => o.id.replace('-reglee', ''));
/** Chaque place du porteur `qui` : sa sorte, ce que la suivante coûte, et ce qu'elle offre. */
const places = (banc: Banc, qui: string) => carnetEnVue(banc.getState()).choix.filter((c) => (c.heros?.id ?? 'groupe') === qui).map((c) => [c.place.id, c.prochaine, c.offertes.map((o) => o.ambition.id)]);
const traits = (banc: Banc, id: string) => traitsPsyPossedes(heros(banc, id)).filter((p) => p.src?.kind === 'ambition').map((p) => [p.type, p.cible, p.src?.id]);

describe('la grammaire', () => {
  const ajoutees = (entrees: unknown) => parserSousCatalogue(sortesSchema, entrees, CAT);
  const refus = (id: string, portee: 'heros' | 'groupe', regles: object) => JSON.stringify(ajoutees([sorte(id, portee, { auSolde: px(25), ...regles })]).error?.issues.map((i) => i.path.slice(1).join('.')));

  it('les sortes de fixture et leur narratif se lisent', () => {
    expect([ajoutees(SORTES).error?.issues, parserSousCatalogue(narratifSchema, { ...emptyNarratif(), ambitions: AMBITIONS }, CAT).error?.issues]).toEqual([undefined, undefined]);
  });

  it('une sorte sans édition, un prix sur le groupe, un Trait sans Cible, une règle de place hors de sa place : refusés', () => {
    expect(JSON.stringify(ajoutees([{ ...sorte('vide', 'heros', {}), coeurs: {} }]).error?.issues)).toContain('aucune édition');
    expect(refus('g', 'groupe', { places: { auDepart: 3, auDela: 1 } })).toBe('["coeurs.5e.places.auDela"]');
    expect(refus('t', 'heros', { tantQuElleCourt: { trait: { id: 'frenesie' } } })).toBe('["coeurs.5e.tantQuElleCourt.trait"]');
    expect(refus('p', 'heros', { aLaPlaceDe: { id: 'rancune' }, exclusiveDe: ['ambition-longue'], places: { auDepart: 1, parSeance: 1 } })).toBe('["coeurs.5e.exclusiveDe","coeurs.5e.places.parSeance"]');
  });

  it('la Cible se tait quand l’offenseur est inconnu (DPG 22 l.13), et se refuse sous une sorte sans Trait', () => {
    const fautes = (a: Ambition) => parserSousCatalogue(narratifSchema, { ...emptyNarratif(), ambitions: [a] }, CAT).error?.issues.map((i) => i.path.join('.'));
    expect([fautes(ambition('x', 'rancune')), fautes(ambition('x', 'ambition-longue', ELFE))]).toEqual([undefined, ['ambitions.0.target']]);
  });
});

describe('qui porte une sorte, et ce qu’elle exclut', () => {
  it('ouverte au seul nain ; le groupe, à plus de la moitié de nains', () => {
    const banc = ouvrir();
    expect([places(banc, 'n1').map(([p]) => p), places(banc, 'h1').map(([p]) => p), places(banc, 'groupe').map(([p]) => p)]).toEqual([['ambition-longue', 'rancune'], ['ambition-longue'], ['ambition-de-groupe-longue']]);
    expect(places(ouvrir(['n1', 'h1']), 'groupe').map(([p]) => p)).toEqual(['ambition-de-groupe-longue', 'rancune-du-groupe']);
  });

  it('la moitié ne suffit pas, et un Homme de main ne compte pas (DPG 22 l.7, l.59)', () => {
    const banc = ouvrir(['n1', 'h1']);
    const offreAuGroupe = () => places(banc, 'groupe').map(([p]) => p).some((p) => String(p) === 'rancune-du-groupe');
    banc.getState().recruterLeHeros(engage('h3', undefined, CAT));
    banc.setState((s) => ecrireActeur(s, 'h3', (h) => ({ ...h, species: 'humains-reiklander' })));
    expect(offreAuGroupe(), 'deux nains sur quatre').toBe(false);
    banc.setState((s) => ecrireActeur(s, 'h2', (h) => ({ ...h, patron: 'n1' })));
    expect(offreAuGroupe(), 'deux nains sur trois').toBe(true);
    banc.setState((s) => ecrireActeur(s, 'h1', (h) => ({ ...h, patron: 'n1' })));
    expect(offreAuGroupe(), 'un nain sur deux').toBe(false);
  });

  it('dans les deux sens, tant que l’une court', () => {
    const banc = ouvrir();
    prendre(banc, 'n1', 'insulte');
    expect(places(banc, 'n1').map(([p]) => p)).toEqual(['rancune']);
    const autre = ouvrir();
    prendre(autre, 'n1', 'gloire');
    prendre(autre, 'n1', 'insulte');
    expect([enCours(autre, 'n1'), autre.getState().refus?.raison]).toEqual([['gloire'], { motif: 'ambitionNonOfferte' }]);
    regler(autre, 'gloire');
    expect(places(autre, 'n1').map(([p]) => p), 'accomplie, elle ne court plus').toEqual(['rancune']);
  });
});

describe('combien son porteur en prend', () => {
  it('trois au départ, dont une de sang, toutes gardées ; la suivante coûte un Point de Chance à la séance d’après', () => {
    const banc = ouvrir();
    const max = fortuneMax(heros(banc, 'n1'), CAT);
    expect(places(banc, 'n1')[1]).toEqual(['rancune', 0, ['insulte', 'vol', 'mepris', 'barbe', 'hache', 'frere', 'oncle']]);
    prendre(banc, 'n1', 'insulte', 'frere');
    expect(places(banc, 'n1')).toEqual([['rancune', 0, ['vol', 'mepris', 'barbe', 'hache']]]);
    prendre(banc, 'n1', 'vol');
    expect([enCours(banc, 'n1'), places(banc, 'n1')]).toEqual([['insulte', 'frere', 'vol'], [['rancune', 1, ['mepris', 'barbe', 'hache']]]]);
    prendre(banc, 'n1', 'mepris');
    expect(heros(banc, 'n1').fortune, 'rien avant la séance suivante').toBe(max);
    const entrees = ecrites(banc, finDeSeance);
    expect([heros(banc, 'n1').fortune, heros(banc, 'h1').fortune]).toEqual([max - 1, fortuneMax(heros(banc, 'h1'), CAT)]);
    expect(entrees.map((e) => ('fait' in e ? e.fait : null))).toContainEqual(expect.objectContaining({ genre: 'reserve', cible: 'n1', champ: 'fortune', valeur: -1 }));
    finDeSeance(banc);
    expect(heros(banc, 'n1').fortune, 'le récap puis l’interlude, à la même minute : une seule séance').toBe(max - 1);
    prendre(banc, 'n1', 'barbe');
    finDeSeance(banc);
    expect(places(banc, 'n1')[0]?.[1], 'celle prise entre les deux est de la séance qui s’ouvre').toBe(1);
    banc.setState((s) => ({ gameTime: s.gameTime + 60 }));
    finDeSeance(banc);
    expect(heros(banc, 'n1').fortune, 'la séance d’après').toBe(max);
  });

  it('une Rancune que le scénario pose ne compte pas parmi celles du départ', () => {
    const banc = ouvrir();
    applyEffects(banc.getState, banc.setState, [{ type: 'poserAmbition', ambitionId: 'insulte', heroId: 'n1' }]);
    expect(places(banc, 'n1')).toEqual([['rancune', 0, ['vol', 'mepris', 'barbe', 'hache', 'frere', 'oncle']]]);
    prendre(banc, 'n1', 'vol', 'mepris', 'barbe');
    expect(places(banc, 'n1')[0]?.[1]).toBe(1);
  });

  it('une par séance ensuite, de sang ou non ; au-delà, pas plus que la Chance qu’il a', () => {
    const banc = ouvrir();
    prendre(banc, 'n1', 'insulte');
    finDeSeance(banc);
    expect(places(banc, 'n1')).toEqual([['rancune', 0, ['vol', 'mepris', 'barbe', 'hache', 'frere', 'oncle']]]);
    banc.setState((s) => ecrireActeur(s, 'n1', (h) => ({ ...h, fortune: 1 })));
    prendre(banc, 'n1', 'frere', 'oncle', 'vol');
    expect([enCours(banc, 'n1'), places(banc, 'n1')]).toEqual([['insulte', 'frere', 'oncle'], [['rancune', null, []]]]);
  });

  it('le groupe en prend trois, toutes gardées, puis plus aucune sans part de séance', () => {
    const banc = ouvrir(['n1', 'h1']);
    prendre(banc, undefined, 'forteresse');
    finDeSeance(banc);
    expect([enCours(banc, 'groupe'), places(banc, 'groupe')]).toEqual([['forteresse'], [['rancune-du-groupe', null, []]]]);
  });

  it('les Ambitions prises se relisent à la sauvegarde', () => {
    const banc = ouvrir();
    prendre(banc, 'n1', 'insulte', 'vol', 'mepris', 'barbe');
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-16T00:00:00Z')), null);
    expect(typeof lue === 'string' ? lue : lue.data.ambitionsPrises).toEqual([...['insulte', 'vol', 'mepris'].map((a) => ({ ambition: a, porteur: { heros: 'n1' } })), { ambition: 'barbe', porteur: { heros: 'n1' }, chance: 1 }]);
  });

  it('la sauvegarde refuse une Ambition prise par un héros sans place, sans Chance ou close dans l’avenir', () => {
    const banc = ouvrir();
    const save = snapshotSave(banc.getState(), '2026-12-16T00:00:00Z');
    const refusee = (prise: object) => typeof lireSave(JSON.stringify({ ...save, data: { ...save.data, ambitionsPrises: [prise] } }), null, CAT) === 'string';
    expect([{ ambition: 'vol' }, { ambition: 'vol', porteur: { heros: 'n1' }, chance: 1, fin: 0 }, { ambition: 'vol', porteur: { heros: 'absent' } }, { ambition: 'vol', chance: 0 }, { ambition: 'vol', fin: 1e9 }].map(refusee))
      .toEqual([false, false, true, true, true]);
  });
});

describe('ce qu’elle fait tenir tant qu’elle court', () => {
  it('sans Cible connue, aucun Trait ; réglée, elle paie', () => {
    const banc = ouvrir();
    prendre(banc, 'n1', 'hache');
    relire(banc);
    expect(traits(banc, 'n1')).toEqual([]);
    regler(banc, 'hache');
    expect(heros(banc, 'n1').xp).toBe(25);
  });

  it('un Trait par Cible, dit au journal ; réglée, il part avec son affliction, sauf si une autre le tient encore', () => {
    const banc = ouvrir();
    prendre(banc, 'n1', 'insulte', 'vol', 'frere');
    const entrees = ecrites(banc, relire);
    expect(traits(banc, 'n1')).toEqual([['animosite', '@ralfa', 'rancune'], ['animosite', 'elfe', 'rancune'], ['haine', '@gobelin', 'rancune-de-sang']]);
    expect(entrees).toHaveLength(3);
    expect(ecrites(banc, relire), 'relu sans écart').toEqual([]);
    prendre(banc, 'n1', 'mepris');
    regler(banc, 'vol');
    expect([traits(banc, 'n1').length, heros(banc, 'n1').xp], '« mepris » vise les mêmes').toEqual([3, 25]);
    banc.setState((s) => ecrireActeur(s, 'n1', (h) => ({ ...h, psychState: [{ type: 'haine', cible: '@gobelin', active: true }] } as typeof h)));
    regler(banc, 'frere');
    expect([traits(banc, 'n1').map(([type]) => type), heros(banc, 'n1').psychState?.[0]?.active, heros(banc, 'n1').xp]).toEqual([['animosite', 'animosite'], false, 75]);
  });

  it('celle du groupe : aux seuls nains, la paie à tous', () => {
    const banc = ouvrir(['n1', 'h1']);
    prendre(banc, undefined, 'forteresse');
    relire(banc);
    expect(['n1', 'h1', 'h2'].map((id) => traits(banc, id).length)).toEqual([1, 1, 0]);
    regler(banc, 'forteresse');
    expect(['n1', 'h1', 'h2'].map((id) => [traits(banc, id).length, heros(banc, id).xp])).toEqual([[0, 25], [0, 25], [0, 25]]);
  });
});

describe('ce qu’un défunt laisse au prochain héros de son joueur (DPG 22 l.73)', () => {
  const mourir = (banc: Banc, id: string, xpGagnes: number) => {
    banc.setState((s) => ecrireActeur(s, id, (h) => ({ ...h, xpGagnes, dead: true, deces: { genre: 'noyade' as const } })));
    relire(banc);
  };
  const droits = (banc: Banc) => banc.getState().succession.droits.map((d) => [d.sortantId, d.don === 'px' ? d.px : d.don, d.successeurId]);

  it('la moitié des PX qu’il a gagnés, moins chaque Rancune encore en cours, la sienne, celle de sang et celle du groupe ; la réglée ne retient rien', () => {
    const banc = ouvrir(['n1', 'h1']);
    prendre(banc, 'n1', 'insulte', 'vol', 'frere');
    prendre(banc, undefined, 'forteresse');
    regler(banc, 'vol');
    mourir(banc, 'n1', 1001);
    expect(droits(banc)).toEqual([['n1', 400, undefined]]);
    relire(banc);
    expect(droits(banc), 'une seule fois').toHaveLength(1);
  });

  it('jamais moins que rien ; un humain, à qui aucune Rancune ne s’offre, ne laisse rien', () => {
    const banc = ouvrir();
    prendre(banc, 'n1', 'insulte');
    mourir(banc, 'n1', 10);
    mourir(banc, 'h1', 1000);
    expect(droits(banc)).toEqual([['n1', 0, undefined]]);
  });

  it('le remplaçant les reçoit à son premier jeu, et la save garde le droit', () => {
    const banc = ouvrir();
    mourir(banc, 'n1', 300);
    const save = snapshotSave(banc.getState(), '2026-12-16T00:00:00Z');
    expect(lireSave(JSON.stringify(save), null, CAT)).toMatchObject({ data: { succession: { droits: [{ sortantId: 'n1', don: 'px', px: 150 }] } } });
    const depart = engage('neuf', undefined, CAT);
    banc.getState().remplacerLeHeros('n1', depart);
    expect([heros(banc, 'neuf').xp, droits(banc)]).toEqual([150, [['n1', 150, 'neuf']]]);
  });

  it('remplacé, ses Ambitions prises s’oublient et la partie se relit', () => {
    const banc = ouvrir();
    prendre(banc, 'n1', 'insulte');
    mourir(banc, 'n1', 300);
    banc.getState().remplacerLeHeros('n1', engage('neuf', undefined, CAT));
    expect([banc.getState().ambitionsPrises, heros(banc, 'neuf').xp]).toEqual([[], 125]);
    expect(lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-16T00:00:00Z')), null, CAT)).toMatchObject({ data: { ambitionsPrises: [] } });
  });
});
