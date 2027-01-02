/** Rituels des élémentaires, des Fabriqués et du marais-vivant. VDM 12 l.70-133, l.278-327, l.376-394 */
import { stacks } from '../engine/pionsDEtat';
import { COND } from '../engine/etatsNommes';
import { describe, it, expect } from 'vitest';
import { type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { avanceEtapeCascade, draineCascade, poseSansEffet } from './cascade.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { pratiquer } from './interlude.testkit';
import { applyOps } from '../engine/ops';
import { imposerLesD100 } from './battleRng.testkit';
import { jouerLesAppelsEnAttente } from './summonFlow';
import { campOf } from '../engine/relations';
import { gestesDesEffets } from '../engine/gesteOffert';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import {
  ACTIVITE,
  REUSSI,
  MANQUE,
  ouvrir,
  heros,
  objets,
  etape,
  rituelAuJournal,
  jouer,
  surLeTour,
  incanter,
  sortDe,
  refus,
  invoquees,
  mener,
  quitterLeCombat,
  niDuTour,
  drainer,
} from './rituel.testkit';

describe('Les élémentaires incarnés (VDM 12 l.278-327)', () => {
  const MORT = 'invocation-de-l-elementaire-incarne-de-la-mort', JACK = 'invocation-de-jack-des-cendres', BETE = 'invocation-du-predateur-sanglant';
  const COMPOSANT: Record<string, string> = { [MORT]: 'sablier-de-poudre-d-os', [JACK]: 'bois-de-bucher', [BETE]: 'totem-sanglant' };
  const DOMAINE: Record<string, string> = { [MORT]: 'mort', [JACK]: 'feu', [BETE]: 'bete' };
  const SATURE = { saturationLevelId: 'extreme' };
  const EXPLOIT = { 'force-mentale': 95, intelligence: 95 };
  const preparer = (sort: string, o: { interlude?: boolean; magie?: object } = {}) => {
    const ouvert = ouvrir({ sorts: [sort], domaines: [DOMAINE[sort]!], objets: [COMPOSANT[sort]!], interlude: o.interlude ?? false });
    const { banc } = ouvert;
    reglerLaPartie('magie-vdm-environnementale', false);
    banc.setState((s) => ({ scene: { ...s.scene!, magie: o.magie ?? SATURE }, party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, ...EXPLOIT }, wounds: { ...c.wounds, max: 40, current: 40 } })) }) as never);
    return ouvert;
  };

  it.each([MORT, JACK, BETE])('%s : hors combat, elle arrive, se plie au Test opposé, suit le lanceur, vit ses jours, doublés en Saturation Extrême', (sort) => {
    const { banc, id } = preparer(sort);
    banc.actions.focaliserLeSort(id, sort);
    expect(objets(banc, COMPOSANT[sort]!)).toEqual([]);
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, sort);
    drainer(banc, 1, 99);
    const [creature] = invoquees(banc);
    expect(creature?.summon).toMatchObject({ byId: id, spellId: sort });
    expect([banc.getState().battle?.over, creature!.activeEffects?.some((e) => e.allegeance)]).toEqual([{ groupe: 'victoire', ennemis: 'defaite' }, true]);
    const fin = creature!.summon!.expiresAtTime!;
    expect(fin - debut).toBe(9 * 1440);
    quitterLeCombat(banc);
    expect([invoquees(banc).map((c) => [c.id, campOf(c)]), banc.getState().scene!.entities.some((e) => e.id === creature!.id)]).toEqual([[[creature!.id, 'groupe']], true]);

    banc.actions.avancerLeTemps(600);
    drainer(banc, 1, 99);
    expect(invoquees(banc)[0]!.summon!.expiresAtTime).toBe(fin + 300);
    expect(invoquees(banc)[0]!.activeEffects!.find((e) => e.allegeance)!.duration).toMatchObject({ until: fin + 300 });
    banc.setState((s) => ({ scene: { ...s.scene!, magie: {} } }) as never);
    banc.actions.avancerLeTemps(600);
    drainer(banc, 1, 99);
    expect(invoquees(banc)[0]!.summon!.expiresAtTime).toBe(fin + 300);

    const [conge] = gestesDesEffets(heros(banc));
    expect(conge!.effet.label).toBe(dataLabel(sortDe(banc, sort).label));
    banc.actions.jouerLeGesteOffert(id, conge!.id);
    draineCascade(banc.getState);
    expect([invoquees(banc), gestesDesEffets(heros(banc)), banc.getState().scene!.entities.some((e) => e.id === creature!.id)]).toEqual([[], [], false]);
  });

  it('incontrôlée, elle reste hostile, sans congé, et doit attaquer la créature la plus proche', () => {
    const { banc, id } = preparer(MORT);
    banc.actions.focaliserLeSort(id, MORT);
    mener(banc);
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, 'force-mentale': 10 } })) }));
    imposerLesD100(...Array.from({ length: 12 }, () => 50));
    incanter(banc, REUSSI, MORT);
    drainer(banc, 50, 50);
    const [creature] = invoquees(banc);
    expect([campOf(creature!), gestesDesEffets(heros(banc)), JSON.stringify(creature!.activeEffects)]).toEqual(['ennemis', [], expect.stringContaining('"parmi":"tous"')]);
  });

  const ECHECS: [string, (c: Combatant) => unknown, unknown][] = [
    [MORT, (c) => [c.wounds.max - c.wounds.current, stacks(c, COND.aTerre)], [9, 1]],
    [JACK, (c) => stacks(c, COND.enFlammes), 4],
    [BETE, (c) => c.wounds.max - c.wounds.current, 12 - 3],
  ];
  it.each(ECHECS)('%s : l’échec atteint le lanceur, ses compagnons et les personnes à portée, elles seules', (sort, lu, attendu) => {
    const { banc, id } = preparer(sort);
    const compagnon = { ...structuredClone(heros(banc)), id: 'compagnon', focus: undefined, items: [], talents: [], spells: [], characteristics: { ...heros(banc).characteristics, endurance: 30 } } as Combatant;
    const { partyPos, scene } = banc.getState();
    const pnj = (nom: string, dx: number) => ({ id: nom, kind: 'personnage', creature: { id: 'loup' }, pos: { x: partyPos.x + dx, y: partyPos.y } });
    banc.setState((s) => ({ party: [{ ...s.party[0]!, characteristics: { ...s.party[0]!.characteristics, endurance: 30 } }, compagnon], scene: { ...scene!, entities: [...scene!.entities, pnj('pres', 1), pnj('loin', 40)] } }) as never);
    banc.actions.focaliserLeSort(id, sort);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState, 40, () => 99);
    expect(banc.getState().party.map(lu)).toEqual([attendu, attendu]);
    const fiche = (nom: string) => banc.getState().fichesDesPnj.find((f) => f.fiche.id === nom)?.fiche;
    expect([!!fiche('pres') || !banc.getState().scene!.entities.some((e) => e.id === 'pres'), fiche('loin')]).toEqual([true, undefined]);
  });

  it('en Activité, l’échec n’atteint que le lanceur', () => {
    const { banc, id } = preparer(JACK, { interlude: true });
    const compagnon = { ...structuredClone(heros(banc)), id: 'compagnon', items: [], talents: [], spells: [] } as Combatant;
    banc.setState((s) => ({ party: [...s.party, compagnon] }));
    pratiquer(banc.getState, id, ACTIVITE, { spellId: JACK });
    expect(etape(banc)?.kind, 'la menace se dit avant de payer').toBe('menaceDuRituel');
    expect(objets(banc, COMPOSANT[JACK]!)).toHaveLength(1);
    jouer(banc, 'commencer');
    jouer(banc, 'renoncer');
    draineCascade(banc.getState, 40, () => 99);
    expect(banc.getState().party.map((c) => stacks(c, COND.enFlammes))).toEqual([4, 0]);
  });

  it.each([[1, true], [0, false]])('abouti en Activité, il attend la première scène, sa vie comptée de la fin de la semaine : à %i minute de son terme, il vient : %s (VDM 13 l.9)', (reste, vient) => {
    const { banc, id } = preparer(JACK, { interlude: true });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: JACK });
    jouer(banc, 'commencer');
    expect(banc.getState().interlude!.perHero[id]!.site?.id).toBe('saturation-extreme');
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, JACK);
    drainer(banc, 1, 99);
    const [appel] = heros(banc).appelsEnAttente!;
    const jusqua = appel!.opts.jusqua!;
    expect([invoquees(banc), jusqua - debut]).toEqual([[], (8 + 9) * 1440]);
    banc.setState({ interlude: null, gameTime: jusqua - reste, enSceneDepuis: jusqua - reste, screen: 'campaign' });
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    drainer(banc, 1, 99);
    expect([invoquees(banc).map(campOf), heros(banc).appelsEnAttente ?? [], JSON.stringify(banc.getState().journal).includes('invocationDissipee')]).toEqual([vient ? ['groupe'] : [], [], !vient]);
  });
});

describe('Les Fabriqués, les élémentaires mineurs et le marais-vivant (VDM 12 l.70-133, l.370, l.376-394)', () => {
  const FABRIQUER = 'creer-un-fabrique', MARAIS = 'materialiser-le-marais-vivant', LIER = 'lier-un-esprit-a-une-pierre-de-pouvoir';
  const GOLEM = 'golem-d-essai';
  // Une troisième sorte, ajoutée en donnée. VDM 12 l.82
  poserLeDataset('spells', (livre) => livre.map((s) => (s.id !== FABRIQUER ? s : { ...s, ritual: { ...s.ritual, sortes: [...s.ritual!.sortes!, {
    id: GOLEM, label: 'Golem', ni: { divide: 2, round: 'superieur' }, composants: [{ objet: { id: 'matiere-organique' }, count: 1 }],
    effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'summon', creature: { id: 'bete-des-marais' }, count: 1, camp: 'lanceur' }] } },
  }] } })) as never);
  const EXPLOIT = { 'force-mentale': 95, intelligence: 95, force: 40, endurance: 40 };
  const COMPOSANTS: Record<string, string[]> = { [FABRIQUER]: ['corps-de-fabrique'], [MARAIS]: ['coeur-de-pierre', 'matiere-organique'], [LIER]: ['rubis-igne'] };
  const pret = (sort: string, o: { interlude?: boolean; magie?: object; objets?: string[]; sorts?: string[]; domaines?: string[] } = {}) => {
    const ouvert = ouvrir({ sorts: [sort, ...o.sorts ?? []], domaines: o.domaines ?? ['vie'], objets: o.objets ?? COMPOSANTS[sort]!, interlude: o.interlude ?? false });
    reglerLaPartie('magie-vdm-environnementale', false);
    ouvert.banc.setState((s) => ({ scene: { ...s.scene!, magie: o.magie ?? {} }, party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, ...EXPLOIT }, wounds: { ...c.wounds, max: 40, current: 40 } })) }) as never);
    return ouvert;
  };
  const cles = (b: Banc) => etape(b)?.options?.filter((o) => !o.refus).map((o) => o.key);
  const chars = (b: Banc) => { const c = heros(b).characteristics; return [c.force, c.endurance]; };
  /** Le choix `sorte`, puis chaque Trait de `traits`, puis le premier tour. */
  const choisir = (b: Banc, sorte: string, ...traits: string[]) => { jouer(b, sorte); traits.forEach((x) => jouer(b, x)); jouer(b, 'commencer'); surLeTour(b); };
  const aboutir = (b: Banc, sort: string, invocateur = 1, creature = 99) => { mener(b); incanter(b, REUSSI, sort); drainer(b, invocateur, creature); };
  const changerDeScene = (b: Banc) => { b.actions.entrerDansLaScene({ ...testScene(), id: 'ailleurs' }); draineCascade(b.getState); };

  it('le Fabriqué : ses Traits se choisissent avant de payer, le NI suit, une Taille à la fois ; il garde le groupe d’une scène à l’autre', () => {
    const { banc, id } = pret(FABRIQUER);
    banc.actions.focaliserLeSort(id, FABRIQUER);
    expect([etape(banc)?.kind, cles(banc), etape(banc)?.options?.map((o) => o.detail)]).toEqual(['sorteDuRituel', ['fabrique', 'elementaire-mineur', 'renoncer'], ['NI 60', 'NI 120', 'NI 30', undefined]]);
    jouer(banc, 'fabrique');
    expect([etape(banc)?.kind, cles(banc)!.length, niDuTour(banc)]).toEqual(['traitsDuRituel', 20, 60]);
    jouer(banc, 'brutal');
    jouer(banc, 'taille-enorme');
    expect(niDuTour(banc)).toBe(125);
    jouer(banc, 'taille-petite');
    expect([niDuTour(banc), objets(banc, 'corps-de-fabrique').length]).toEqual([55, 1]);
    jouer(banc, 'commencer');
    expect([niDuTour(banc), objets(banc, 'corps-de-fabrique').length]).toEqual([55, 0]);
    aboutir(banc, FABRIQUER);
    const [fabrique] = invoquees(banc);
    expect([fabrique!.creatureId, campOf(fabrique!), fabrique!.summon!.expiresAtTime, fabrique!.size, fabrique!.traits!.some((x) => x.id === 'brutal')]).toEqual(['fabrique-par-magie', 'groupe', undefined, 'petite', true]);
    expect([fabrique!.characteristics.force, fabrique!.wounds.max]).toEqual([25, 9]);
    changerDeScene(banc);
    expect([invoquees(banc).map((c) => c.id), banc.getState().scene!.entities.some((e) => e.id === fabrique!.id)]).toEqual([[fabrique!.id], true]);
  });

  it('un Fabriqué exige son corps ; l’épreuve manquée coûte à jamais le point que le joueur désigne', () => {
    const nu = pret(FABRIQUER, { objets: [] });
    nu.banc.actions.focaliserLeSort(nu.id, FABRIQUER);
    expect(cles(nu.banc)).toEqual(['elementaire-mineur', 'renoncer']);
    const { banc, id } = pret(FABRIQUER);
    banc.actions.focaliserLeSort(id, FABRIQUER);
    choisir(banc, 'fabrique');
    jouer(banc, 'focaliser');
    while (!etape(banc)?.options) jouer(banc, undefined, etape(banc)!.kind === 'focalisation' ? REUSSI : MANQUE);
    expect(cles(banc)).toEqual(['force', 'endurance']);
    jouer(banc, 'endurance');
    draineCascade(banc.getState, 1);
    expect(chars(banc)).toEqual([40, 39]);
  });

  it('une troisième sorte ajoutée en donnée se joue sans code', () => {
    const { banc, id } = pret(FABRIQUER, { objets: ['matiere-organique'] });
    banc.actions.focaliserLeSort(id, FABRIQUER);
    expect(cles(banc)).toEqual(['elementaire-mineur', GOLEM, 'renoncer']);
    jouer(banc, GOLEM);
    expect(objets(banc, 'matiere-organique')).toEqual([]);
    expect(niDuTour(banc)).toBe(30);
    aboutir(banc, FABRIQUER);
    expect(invoquees(banc).map((c) => c.creatureId)).toEqual(['bete-des-marais']);
  });

  it.each([[{}, 9], [{ saturationLevelId: 'elevee' }, 18], [{ saturationLevelId: 'extreme' }, 18]])('l’élémentaire mineur sous %j : NI doublé, sans corps, empreint du Vent du lanceur, maîtrisé il obéit %i jours', (magie, jours) => {
    const { banc, id } = pret(FABRIQUER, { objets: [], magie });
    banc.actions.focaliserLeSort(id, FABRIQUER);
    jouer(banc, 'elementaire-mineur');
    expect(cles(banc)!.filter((k) => k.startsWith('taille'))).toEqual([]);
    jouer(banc, 'brutal');
    expect(niDuTour(banc)).toBe(130);
    jouer(banc, 'commencer');
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, FABRIQUER);
    drainer(banc, 1, 99);
    if (banc.getState().battle) quitterLeCombat(banc);
    const [mineur] = invoquees(banc);
    expect([campOf(mineur!), mineur!.size, mineur!.traits!.some((x) => x.id === 'magique'), mineur!.traits!.some((x) => x.id === 'brutal'), JSON.stringify(mineur).includes('empreint-de-ghyran'), mineur!.wounds.max]).toEqual(['groupe', 'petite', true, true, true, 9]);
    banc.actions.avancerLeTemps(8 * 1440);
    drainer(banc, 1, 99);
    const fin = invoquees(banc)[0]!.summon!.expiresAtTime!;
    if (jours === 9) expect(fin - debut).toBe(9 * 1440); else expect(fin - debut).toBeGreaterThan(9 * 1440);
  });

  it.each([[1, 'parti'], [2, 'attaque'], [3, 'obeit']])('incontrôlé, l’élémentaire mineur tire son issue : %i, il %s (VDM 12 l.96)', (de, issue) => {
    const { banc, id } = pret(FABRIQUER, { objets: [] });
    banc.actions.focaliserLeSort(id, FABRIQUER);
    choisir(banc, 'elementaire-mineur');
    mener(banc);
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, 'force-mentale': 10 } })) }));
    imposerLesD100(...Array.from({ length: 12 }, () => (de - 0.5) * 100 / 3 + 0.5));
    incanter(banc, REUSSI, FABRIQUER);
    draineCascade(banc.getState);
    const vivants = invoquees(banc).filter((c) => !c.dead);
    const lu = vivants.map((c) => [campOf(c), JSON.stringify(c.activeEffects ?? []).includes('"parmi":"tous"')]);
    expect(lu).toEqual({ parti: [], attaque: [['ennemis', true]], obeit: [['groupe', false]] }[issue]);
  });

  it('le marais-vivant : son lieu, son cœur et sa matière exigés ; il sert, dure le double en Saturation Extrême, et se congédie', () => {
    const SATURE = { saturationLevelId: 'extreme' };
    expect([pret(MARAIS), pret(MARAIS, { magie: SATURE, objets: ['matiere-organique'] }), pret(MARAIS, { magie: SATURE, objets: ['coeur-de-pierre'] })].map((o) => refus(o.banc, MARAIS))).toEqual(['conditionDeLancement', 'paiementEnObjetsRefuse', 'paiementEnObjetsRefuse']);
    const { banc, id } = pret(MARAIS, { magie: SATURE });
    banc.actions.focaliserLeSort(id, MARAIS);
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, MARAIS);
    drainer(banc, 1, 99);
    const [bete] = invoquees(banc);
    expect([bete!.creatureId, campOf(bete!), bete!.summon!.expiresAtTime! - debut, objets(banc, 'coeur-de-pierre')]).toEqual(['bete-des-marais', 'groupe', 9 * 1440, []]);
    banc.actions.avancerLeTemps(600);
    expect(invoquees(banc)[0]!.summon!.expiresAtTime! - debut).toBe(9 * 1440 + 300);
    changerDeScene(banc);
    expect(invoquees(banc).map((c) => c.id)).toEqual([bete!.id]);
    const [conge] = gestesDesEffets(heros(banc));
    banc.actions.jouerLeGesteOffert(id, conge!.id);
    draineCascade(banc.getState);
    expect(invoquees(banc)).toEqual([]);
  });

  it.each([[1, [39, 40]], [2, [40, 39]]])('le marais-vivant : l’épreuve manquée ôte un point tiré au d2 (%i), et l’échec rend le cœur seul', (de, attendu) => {
    const { banc, id } = pret(MARAIS, { magie: { saturationLevelId: 'elevee' } });
    banc.actions.focaliserLeSort(id, MARAIS);
    jouer(banc, 'focaliser');
    for (let n = 0; n < 9 && etape(banc)?.kind !== 'tourDuRituel'; n++) avanceEtapeCascade(banc.getState, (e) => (e.kind === 'focalisation' ? REUSSI : e.target != null ? MANQUE : de));
    expect(chars(banc)).toEqual(attendu);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    expect([objets(banc, 'coeur-de-pierre').length, objets(banc, 'matiere-organique').length, rituelAuJournal(banc)]).toEqual([1, 0, 1]);
  });

  it('en Activité, le Fabriqué attend la première scène, puis suit le groupe', () => {
    const { banc, id } = pret(FABRIQUER, { interlude: true });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: FABRIQUER });
    expect(etape(banc)?.options?.map((o) => o.detail).slice(0, 2)).toEqual(['NI 30', 'NI 60']);
    choisir(banc, 'fabrique');
    aboutir(banc, FABRIQUER);
    expect([invoquees(banc), heros(banc).appelsEnAttente?.length]).toEqual([[], 1]);
    banc.setState({ interlude: null, screen: 'campaign' });
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    drainer(banc, 1, 99);
    expect(invoquees(banc).map((c) => [c.creatureId, campOf(c)])).toEqual([['fabrique-par-magie', 'groupe']]);
  });

  it('en Activité, le marais-vivant se choisit une Saturation, puis attend la première scène', () => {
    const { banc, id } = pret(MARAIS, { interlude: true });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: MARAIS });
    expect([etape(banc)?.kind, cles(banc)]).toEqual(['siteDuRituel', expect.arrayContaining(['saturation-elevee', 'saturation-extreme'])]);
    jouer(banc, 'saturation-elevee');
    aboutir(banc, MARAIS);
    expect(heros(banc).appelsEnAttente).toHaveLength(1);
    banc.setState((s) => ({ interlude: null, screen: 'campaign', enSceneDepuis: s.gameTime }));
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    drainer(banc, 1, 99);
    expect(invoquees(banc).map((c) => [c.creatureId, campOf(c)])).toEqual([['bete-des-marais', 'groupe']]);
  });

  it.each([false, true])('« Lier un esprit » exige l’élémentaire mineur, l’enferme et le retire, l’interlude à %s', (interlude) => {
    const { banc, id } = pret(FABRIQUER, { objets: ['rubis-igne'], sorts: [LIER] });
    const pierre = () => heros(banc).items!.find((i) => i.trappingId === 'rubis-igne')!;
    applyOps(heros(banc), [{ op: 'poserLEtatDeLObjet', etat: { id: 'receptacle' } }], { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: banc.getState().forgerUnId, label: 'Réceptacle', objet: pierre().uid });
    expect(refus(banc, LIER)).toBe('rituelSansCreature');
    banc.actions.focaliserLeSort(id, FABRIQUER);
    choisir(banc, 'elementaire-mineur');
    aboutir(banc, FABRIQUER);
    if (banc.getState().battle) quitterLeCombat(banc);
    expect(invoquees(banc)).toHaveLength(1);
    if (interlude) { banc.actions.ouvrirLInterlude(3); draineCascade(banc.getState, 200, poseSansEffet); pratiquer(banc.getState, id, ACTIVITE, { spellId: LIER }); } else banc.actions.focaliserLeSort(id, LIER);
    aboutir(banc, LIER);
    expect([pierre().etat, invoquees(banc).filter((c) => !c.dead)]).toEqual([{ id: 'habite', esprit: 'elementaire-mineur', vieDeLEsprit: expect.objectContaining({ minutes: expect.any(Number) }) }, []]);
  });
});
