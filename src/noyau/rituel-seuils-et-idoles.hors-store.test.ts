/** Rituels des Faux croisées et des idoles, et la créature qu’un Rituel vise. VDM 12 l.205-223 ; LSS 55 l.29-59 */
import { poserLInventaire } from '../engine/items/pose';
import { stacks } from '../engine/pionsDEtat';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { draineCascade } from './cascade.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { aiDriven } from './netOwnership';
import { jouerLeRound, testEtendu } from './testEtendu.testkit';
import { jouerLesAppelsEnAttente } from './summonFlow';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { attaqueImposee } from '../engine/tourImpose';
import { purgeClockEffects } from './entretien/horloge';
import { campOf } from '../engine/relations';
import { applyEffects } from './effets/effets';
import { presentsConnus } from './visionDuGroupe';
import { cibleImposee } from './refusDuTour';
import { idDeLaStructure } from '../engine/structures';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { voileDuLieu } from './meteoDuLieu';
import { franchirLeRound } from './ouvertureDuTour.testkit';
import { doorIsOpen, structureIsDown, type Scene } from './monde/scene';
import { garanti } from '../lib/garanti';
import {
  REUSSI,
  MANQUE,
  heros,
  objets,
  etape,
  rituelAuJournal,
  jouer,
  incanter,
  relire,
  lanceurDe,
  refus,
  avecPresents,
  devantLeTombeau,
  devantLeTombeauClos,
  invoquees,
  mener,
} from './rituel.testkit';

describe('La créature d’un Rituel et ce qui le précède (VDM 12 l.205-278, l.348-364)', () => {
  const BETE = 'lier-une-bete-monstrueuse';
  const cles = (b: Banc) => etape(b)?.options?.map((o) => [o.key, o.detail, o.refus?.motif]);

  it('une bête se prend à (Force Mentale) mètres, au NI de ses Blessures, contre une pièce de son espèce', () => {
    const { banc, id } = lanceurDe(BETE);
    heros(banc).characteristics['force-mentale'] = 8;
    avecPresents(banc, ['griffon', 2], ['manticore', 3], ['griffon', 7]);
    expect(refus(banc, BETE)).toBe('paiementEnObjetsRefuse');
    poserLInventaire(heros(banc), [...heros(banc).items!, { ...garanti(itemFromTrappingById('pieces-de-creature', idsDeTest), 'pieces-de-creature', 'objet'), spec: 'griffon' }]);
    banc.actions.focaliserLeSort(id, BETE);
    expect(cles(banc)).toEqual([['griffon-0', 'NI 76', undefined], ['manticore-1', expect.stringMatching(/^NI \d+$/), 'paiementEnObjetsRefuse'], ['renoncer', undefined, undefined]]);
    jouer(banc, 'griffon-0');
    expect([etape(banc)?.label, objets(banc, 'pieces-de-creature')]).toEqual(['Lier une bête monstrueuse : 0 DR focalisés pour un NI de 76', []]);
  });

});

describe('Les Faux croisées (VDM 12 l.205-223)', () => {
  const FAUX = 'les-faux-croisees', PORTE = '0:7,10:E', NORD = '0:7,8:E';
  const cles = (b: Banc) => etape(b)?.options?.map((o) => o.key);
  const pret = (...presentes: [string, number, number][]) => {
    const ouvert = lanceurDe(FAUX, [['art', 'gravure'], ['calme', '']], ['outils-professionnels-graveur']);
    heros(ouvert.banc).skills.find((k) => k.id === 'focalisation' && k.spec === 'mort')!.advances = 200;
    devantLeTombeau(ouvert.banc, ...presentes);
    return ouvert;
  };
  const graver = (b: Banc) => { jouerLeRound(b, 12); jouerLeRound(b, 9); };
  const accomplir = (b: Banc, id: string) => {
    b.actions.focaliserLeSort(id, FAUX);
    graver(b);
    mener(b);
    incanter(b, REUSSI, FAUX);
    draineCascade(b.getState);
  };
  /** Le héros, mort-vivant, veut passer le seuil depuis l'ouest, au d100 `de`. */
  const passer = (b: Banc, de: number, ...traits: string[]) => {
    b.setState((s) => ({ partyPos: { x: 6, y: 10 }, party: s.party.map((c) => ({ ...c, wounds: { ...c.wounds, current: c.wounds.max }, traits: ['mort-vivant', ...traits].map((id) => ({ id })) })) }) as never);
    b.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities.filter((e) => e.kind !== 'personnage') } }));
    b.actions.deplacerLeGroupe({ x: 7, y: 10 });
    draineCascade(b.getState, 20, (e) => (e.target == null ? undefined : de));
    return { x: b.getState().partyPos.x, extenue: stacks(heros(b), 'extenue'), perdues: heros(b).wounds.max - heros(b).wounds.current };
  };

  it('se refuse sans mort-vivant, sans porte entre lui et le lanceur, et sans outils', () => {
    const { banc } = pret(['loup', 10, 10]);
    expect(refus(banc, FAUX)).toBe('rituelSansCreature');
    avecPresents(banc, ['zombie', 1]);
    expect(refus(banc, FAUX)).toBe('rituelSansPortail');
    devantLeTombeau(banc, ['zombie', 10, 10]);
    expect(refus(banc, FAUX)).toBeUndefined();
    poserLInventaire(heros(banc), []);
    expect(refus(banc, FAUX)).toBe('conditionDeLancement');
  });

  it('la porte se choisit d’abord, puis l’une des créatures qui sont derrière elle, au NI de sa Force Mentale ou de sa Force ; la gravure se fait avant le premier tour', () => {
    const { banc, id } = pret(['zombie', 9, 10], ['vampire', 10, 10], ['zombie', 9, 6], ['zombie', 5, 10]);
    banc.actions.focaliserLeSort(id, FAUX);
    expect(etape(banc)?.kind).toBe('portailDuRituel');
    const [porte, nord] = [PORTE, NORD].map((k) => cles(banc)!.find((x) => x.startsWith(k))!);
    expect([porte, nord, cles(banc)!.length]).toEqual([expect.any(String), expect.any(String), 3]);
    expect(etape(banc)!.options!.map((o) => o.label)).toContain('Porte ouverte, Est');
    jouer(banc, porte);
    expect([etape(banc)?.kind, cles(banc), etape(banc)!.options![0]!.detail]).toEqual(['creatureDuRituel', ['zombie-0', 'vampire-1', 'renoncer'], 'NI 30']);
    jouer(banc, 'zombie-0');
    expect(testEtendu(banc.getState())).toMatchObject({ drCible: 20, teste: { skill: { id: 'art', spec: 'gravure' } } });
    graver(banc);
    expect(etape(banc)?.label).toBe('Les Faux croisées : 0 DR focalisés pour un NI de 30');
  });

  it('la tombe close se grave sans qu’on voie ce qui y dort ; le Rituel aboutit sans ligne de vue', () => {
    const { banc, id } = pret();
    devantLeTombeauClos(banc, ['zombie', 9, 10], ['zombie', 10, 10]);
    expect(refus(banc, FAUX)).toBeUndefined();
    banc.actions.focaliserLeSort(id, FAUX);
    expect(etape(banc)?.options?.map((o) => [o.key, o.label])[0]).toEqual(['zombie-0', 'Ce qui dort derrière']);
    jouer(banc, 'zombie-0');
    graver(banc);
    mener(banc);
    incanter(banc, REUSSI, FAUX);
    draineCascade(banc.getState);
    expect((banc.getState().scene!.zonesPosees ?? []).map((z) => z.tiles)).toEqual(Array(2).fill([expect.objectContaining({ x: 7, y: 10 })]));
  });

  it('une créature vue avant que les portes se ferment garde son nom', () => {
    const { banc, id } = pret(['zombie', 9, 10], ['zombie', 10, 10]);
    applyEffects(banc.getState, banc.setState, [10, 8].map((y) => ({ type: 'setDoor' as const, x: 7, y, side: 'E' as const, open: false })));
    expect(presentsConnus(banc.getState()).map((c) => c.id)).toEqual([id]);
    banc.actions.focaliserLeSort(id, FAUX);
    expect(etape(banc)?.options?.[0]).toMatchObject({ key: 'zombie-0', label: 'zombie' });
  });

  it('chaque Round, le Calme raté coûte 1 Blessure que rien ne réduit', () => {
    const { banc, id } = pret(['zombie', 10, 10]);
    const avant = heros(banc).wounds.current;
    banc.actions.focaliserLeSort(id, FAUX);
    graver(banc);
    jouer(banc, 'focaliser');
    expect(etape(banc)?.target).toBeDefined();
    jouer(banc, undefined, MANQUE);
    jouer(banc);
    expect(heros(banc).wounds.current).toBe(avant - 1);
    jouer(banc, 'focaliser');
    jouer(banc, undefined, 1);
    expect(heros(banc).wounds.current).toBe(avant - 1);
  });

  it('manqué, l’entité s’éveille et attaque le groupe', () => {
    const { banc, id } = pret(['zombie', 10, 10]);
    banc.actions.focaliserLeSort(id, FAUX);
    graver(banc);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    expect(banc.getState().battle?.combatants.map((c) => [c.id, campOf(c)])).toContainEqual(['zombie-0', 'ennemis']);
  });

  it('réussi, la gravure reste, passe la sauvegarde, et arrête hors du combat qui rate son Test : Exténué jusqu’à l’aube, ou des Blessures à un Fabriqué', () => {
    const { banc: premier, id } = pret(['zombie', 10, 10]);
    accomplir(premier, id);
    const banc = relire(premier);
    const zones = () => banc.getState().scene!.zonesPosees ?? [];
    expect(zones().map((z) => [z.tiles, z.duration.scale])).toEqual(Array(2).fill([[expect.objectContaining({ x: 7, y: 10 })], 'permanent']));
    const rate = passer(banc, 99);
    expect([rate.x, rate.extenue > 2, rate.perdues]).toEqual([6, true, 0]);
    expect(heros(banc).conditions.find((c) => c.id === 'extenue')).toBeDefined();
    const encore = passer(banc, 99);
    expect(encore.extenue, 'chaque essai s’ajoute').toBeGreaterThan(rate.extenue + 2);
    const fabrique = passer(banc, 99, 'fabrique');
    expect([fabrique.x, fabrique.extenue, fabrique.perdues > 2]).toEqual([6, encore.extenue, true]);
    expect(passer(banc, 1).x).toBe(7);
  });
});

describe('Éveiller une idole (LSS 55 l.29-59)', () => {
  const IDOLE = 'eveiller-l-idole', SITE = { phenomena: [{ id: 'idole-de-mork', case: { x: 6, y: 10 } }] };
  const cles = (b: Banc) => etape(b)?.options?.map((o) => [o.key, o.detail]);
  const pret = (magie: object = SITE) => {
    const ouvert = lanceurDe(IDOLE, [['resistance', ''], ['commandement', '']]), { banc } = ouvert;
    reglerLaPartie('magie-vdm-environnementale', false);
    heros(banc).skills.find((k) => k.id === 'focalisation' && k.spec === 'waaagh-mineure')!.advances = 400;
    banc.setState((s) => ({ scene: { ...s.scene!, magie } }) as never);
    return ouvert;
  };
  const eveiller = (b: Banc, id: string, ...tailles: string[]) => {
    b.actions.focaliserLeSort(id, IDOLE);
    for (const x of tailles) jouer(b, x);
    jouer(b, 'commencer');
    for (let n = 0; n < 1 + tailles.length; n++) mener(b);
    incanter(b, REUSSI, IDOLE);
    draineCascade(b.getState);
    return invoquees(b)[0]!;
  };
  const lieu = (b: Banc) => (b.getState().scene!.magie?.phenomena ?? []).filter((o) => (o.des ?? 0) <= b.getState().gameTime).map((o) => o.id);
  const vue = (b: Banc) => b.getState().fichesDesPnj.map((f) => f.fiche).find((c) => c.creatureId === 'idole-sauvage' && !c.dead);
  /** Une partie où le chaman est mort, au premier tirage de sa table qui rend `issue`. */
  const chamanMort = (issue: (b: Banc) => boolean, avant: (b: Banc) => void = () => {}) => {
    for (let graine = 1; graine < 40; graine++) {
      const { banc, id } = pret();
      eveiller(banc, id);
      avant(banc);
      banc.actions.ensemencerLeTirage(graine);
      heros(banc).dead = true;
      constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
      draineCascade(banc.getState);
      if (issue(banc)) return { banc, id };
    }
    throw new Error('issue jamais tirée');
  };
  /** Les jours de rage qu'il reste à l'Idole. */
  const jours = (b: Banc) => vue(b)?.activeEffects?.flatMap((e) => (e.flowAtExpiry && e.duration.scale === 'clock' ? [(e.duration.until - b.getState().gameTime) / 1440] : []))[0];

  it('exige une effigie ; la Taille se choisit contre 100, 200 ou 400 de NI', () => {
    expect(refus(pret({}).banc, IDOLE)).toBe('conditionDeLancement');
    const { banc, id } = pret();
    expect(refus(banc, IDOLE)).toBeUndefined();
    banc.actions.focaliserLeSort(id, IDOLE);
    expect([etape(banc)?.kind, cles(banc)]).toEqual(['traitsDuRituel', [
      ['commencer', expect.stringContaining('NI 100')], ['taille-enorme', expect.stringContaining('NI 200')], ['taille-monstrueuse', expect.stringContaining('NI 400')], ['renoncer', undefined]]]);
  });

  it('chaque Round, la Résistance ratée ôte 1 point de Force ou d’Endurance, au choix du chaman', () => {
    const { banc, id } = pret(), avant = { ...heros(banc).characteristics };
    banc.actions.focaliserLeSort(id, IDOLE);
    jouer(banc, 'commencer');
    jouer(banc, 'focaliser');
    jouer(banc, undefined, MANQUE);
    expect(etape(banc)?.options?.map((o) => o.key)).toEqual(['force', 'endurance']);
    jouer(banc, 'endurance');
    expect([heros(banc).characteristics.force, heros(banc).characteristics.endurance]).toEqual([avant.force, avant.endurance - 1]);
  });

  it('réussi, l’Idole de la Taille voulue se dresse dans son camp, agit d’elle-même, et l’effigie n’est plus là ; manqué, rien', () => {
    const rate = pret();
    rate.banc.actions.focaliserLeSort(rate.id, IDOLE);
    jouer(rate.banc, 'commencer');
    jouer(rate.banc, 'renoncer');
    expect([invoquees(rate.banc), lieu(rate.banc), rituelAuJournal(rate.banc)]).toEqual([[], ['idole-de-mork'], 1]);
    const { banc, id } = pret();
    const idole = eveiller(banc, id, 'taille-enorme');
    expect([idole.creatureId, idole.size, campOf(idole), idole.aiControlled, lieu(banc)]).toEqual(['idole-sauvage', 'enorme', 'groupe', true, []]);
  });

  it('chaque Round de combat, le Commandement réussi du chaman la met sous sa main pour ce Round ; raté, elle suit son humeur', () => {
    for (const [de, libre] of [[1, false], [MANQUE, true]] as const) {
      const { banc, id } = pret();
      const idole = eveiller(banc, id);
      banc.actions.lancerLeCombat('enc-mutants');
      draineCascade(banc.getState, 40, (e) => (e.target != null && e.actorId === id ? de : undefined));
      const enJeu = banc.getState().battle!.combatants.find((c) => c.id === idole.id)!;
      expect([aiDriven(banc.getState(), enJeu), de]).toEqual([libre, de]);
    }
  });

  it('le Commandement ne vaut que pour son Round : au suivant, raté, elle est rendue à son humeur', () => {
    const { banc, id } = pret(), idole = eveiller(banc, id);
    const joue = (de: number) => { draineCascade(banc.getState, 40, (e) => (e.target != null && e.actorId === id ? de : undefined)); return aiDriven(banc.getState(), banc.getState().battle!.combatants.find((c) => c.id === idole.id)!); };
    banc.actions.lancerLeCombat('enc-mutants');
    const guidee = joue(1);
    if (banc.getState().pendingRoundStart) banc.actions.fenetreValider('debutDuRound');
    franchirLeRound(banc, banc.getState().battle!.order);
    expect([guidee, joue(MANQUE), banc.getState().battle!.round]).toEqual([false, true, 2]);
  });

  /** Deux Idoles éveillées l'une après l'autre par le même chaman. */
  const deuxIdoles = () => {
    const { banc, id } = pret();
    eveiller(banc, id);
    banc.setState((s) => ({ scene: { ...s.scene!, magie: SITE } }) as never);
    eveiller(banc, id);
    expect(invoquees(banc)).toHaveLength(2);
    return { banc, id };
  };

  it('deux Idoles : un Commandement par Idole, qui ne guide que la sienne', () => {
    const { banc, id } = deuxIdoles();
    banc.actions.lancerLeCombat('enc-mutants');
    const des = [1, MANQUE];
    let tests = 0;
    draineCascade(banc.getState, 40, (e) => (e.target != null && e.actorId === id ? des[tests++] : undefined));
    const conduites = banc.getState().battle!.combatants.filter((c) => c.creatureId === 'idole-sauvage').map((c) => aiDriven(banc.getState(), c));
    expect([tests, conduites.sort()]).toEqual([2, [false, true]]);
  });

  it('deux Idoles : à la mort du chaman, la table se tire une fois pour chacune, et chaque dé se lit au journal', () => {
    const { banc } = deuxIdoles(), avant = banc.getState().journal.length;
    heros(banc).dead = true;
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    draineCascade(banc.getState);
    const des = banc.getState().journal.slice(avant).filter((e) => e.sorte === 'de' && String(e.libelle).includes('Réaction de l’idole sauvage'));
    expect(des).toHaveLength(2);
  });

  /** Le premier Round d'un combat où le chaman rate son Commandement, l'Idole près d'un `obstacle`, au premier tirage de son humeur entre `min` et `max`. */
  const humeur = (min: number, max: number, obstacle: (x: number, y: number) => object) => {
    for (let graine = 1; graine < 40; graine++) {
      const { banc, id } = pret(), idole = eveiller(banc, id);
      banc.actions.ensemencerLeTirage(graine);
      banc.actions.lancerLeCombat('enc-mutants');
      const { x, y } = banc.getState().battle!.combatants.find((c) => c.id === idole.id)!.pos!;
      banc.setState((s) => ({ scene: { ...s.scene!, ...obstacle(x, y) } }) as never);
      draineCascade(banc.getState, 40, (e) => (e.target != null && e.actorId === id ? MANQUE : undefined));
      const log = banc.getState().battle!.log.map((l) => l.entree), [tire] = log.filter((e) => e.sorte === 'de').slice(-1);
      if (tire?.sorte === 'de' && tire.total >= min && tire.total <= max) return { scene: banc.getState().scene!, dit: log.some((e) => e.sorte === 'narration' && String(e.texte).includes('vole en éclats')) };
    }
    throw new Error('humeur jamais tirée');
  };
  const porteClose = (x: number, y: number) => ({ walls: [{ x: x - 1, y, side: 'E', door: true, closed: true }] });

  it('livrée à elle-même, elle fracasse ce qui l’entoure : la porte close, le décor cassable, rien d’autre (LSS 55 l.45)', () => {
    const porte = humeur(5, 7, porteClose), passe = (s: Scene) => doorIsOpen(s, s.walls![0]!) || structureIsDown(s, s.walls![0]!);
    expect([passe(porte.scene), porte.dit]).toEqual([true, true]);
    const decor = humeur(5, 7, (x, y) => ({ entities: [['cloture', 1], ['fontaine', 2], ['cloture', 9]].map(([id, d], i) => ({ id: `decor-${i}`, kind: 'prop', decor: { id }, pos: { x: x + Number(d), y } })) }));
    expect([decor.scene.entities.map((e) => e.id), decor.dit]).toEqual([['decor-1', 'decor-2'], true]);
    const calme = humeur(1, 4, porteClose);
    expect([passe(calme.scene), calme.dit]).toEqual([false, false]);
  });

  it('à la mort du chaman, hors combat : elle s’effondre, ou se rassied en effigie, dont le prochain éveil coûte moitié moins', () => {
    const detruite = chamanMort((b) => !vue(b) && !lieu(b).length);
    expect([invoquees(detruite.banc).filter((c) => !c.dead), lieu(detruite.banc)]).toEqual([[], []]);
    const { banc, id } = chamanMort((b) => !vue(b) && lieu(b).length > 0);
    expect([invoquees(banc).filter((c) => !c.dead), lieu(banc)]).toEqual([[], ['idole-de-gork']]);
    heros(banc).dead = false;
    banc.actions.focaliserLeSort(id, IDOLE);
    expect(cles(banc)!.slice(0, 3).map(([, d]) => /NI (\d+)/.exec(String(d))![1])).toEqual(['50', '100', '200']);
  });

  it.each([['jours', 1], ['mois', 33]])('elle rage 1d10 %s, s’en prend au plus proche, puis se rassied', (_unite, pas) => {
    const { banc } = chamanMort((b) => { const n = jours(b); return n !== undefined && (n <= 10) === (pas === 1); });
    const rage = jours(banc)!;
    expect([rage % pas, rage <= 10 * pas, vue(banc)!.activeEffects?.some((e) => e.passive?.some((o) => o.op === 'tourImpose' && o.geste === 'attaquer' && o.parmi === 'tous')), lieu(banc)])
      .toEqual([0, true, true, []]);
    banc.setState((s) => ({ gameTime: s.gameTime + rage * 1440 }));
    purgeClockEffects(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect([vue(banc), lieu(banc)]).toEqual([undefined, ['idole-de-gork']]);
  });

  /** L'Idole qu'une rage retourne contre le groupe, hors combat, après `avant` ; son combat ouvert. */
  const enRage = (avant: (banc: Banc, idole: { x: number; y: number }) => void) => {
    const { banc } = chamanMort((b) => jours(b) !== undefined, (b) => b.setState((s) => ({ party: [...s.party, { ...structuredClone(s.party[0]!), id: 'temoin', label: 'Témoin', spells: [] }] })));
    const idole = vue(banc)!;
    avant(banc, banc.getState().scene!.entities.find((e) => e.id === idole.id)!.pos);
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    draineCascade(banc.getState);
    const combat = () => banc.getState().battle!.combatants;
    return { banc, combat, enJeu: () => combat().find((c) => c.id === idole.id)! };
  };

  it('en rage, elle se retourne contre le groupe et, à chaque Round, abat la Structure enrôlée qui l’avoisine (LSS 55 l.45, l.57-58)', () => {
    const { banc, combat, enJeu } = enRage((b, { x, y }) => b.setState((s) => ({ scene: { ...s.scene!, walls: [{ x: x - 1, y, side: 'E', structure: 'mur-en-bois' }, { x: x - 4, y, side: 'E', structure: 'mur-en-bois' }] } }) as never));
    const debout = () => banc.getState().scene!.walls!.map((w) => [!structureIsDown(banc.getState().scene!, w), combat().some((c) => c.id === idDeLaStructure(w))]);
    expect([campOf(enJeu()), attaqueImposee(enJeu(), banc.getState().catalogue)]).toEqual(['ennemis', expect.objectContaining({ parmi: 'tous', proiesDAbord: true })]);
    if (banc.getState().pendingRoundStart) banc.actions.fenetreValider('debutDuRound');
    draineCascade(banc.getState);
    franchirLeRound(banc, banc.getState().battle!.order);
    draineCascade(banc.getState);
    expect(debout()).toEqual([[false, false], [true, true]]);
  });

  it('en rage, elle vise la plus proche de ses proies avant une créature plus proche (LSS 55 l.45)', () => {
    const { banc, enJeu, combat } = enRage(() => {});
    const { catalogue, battle } = banc.getState(), { x, y } = enJeu().pos!, humain = combat().find((c) => c.id === 'temoin')!;
    const loup = spawnEnemy({ ref: 'loup' }, 'loup', { x: x + 1, y }, sourceDeLaGraine);
    banc.setState({ battle: { ...battle!, combatants: [...combat().map((c) => (c.id === humain.id ? { ...c, pos: { x: x + 4, y } } : c)), loup] } } as never);
    expect(cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), enJeu()), enJeu(), catalogue)?.id).toBe(humain.id);
  });

  it('possédée, elle prend l’Intelligence et la Force Mentale du chaman, dont le joueur la mène', () => {
    const { banc } = chamanMort((b) => vue(b)?.characteristics.intelligence === heros(b).characteristics.intelligence);
    const { intelligence, 'force-mentale': fm } = heros(banc).characteristics;
    const { characteristics, aiControlled } = vue(banc)!;
    expect([characteristics.intelligence, characteristics['force-mentale'], aiControlled]).toEqual([intelligence, fm, undefined]);
  });
});

describe('Une créature guidée ajoutée en donnée (LSS 55 l.47)', () => {
  const IDOLE = 'eveiller-l-idole';
  poserLeDataset('spells', (livre) => livre.map((s) => (s.id === IDOLE
    ? { ...s, conditionDeLancement: undefined, ritual: { ...s.ritual, traits: undefined, chaqueRound: undefined }, effects: JSON.parse(JSON.stringify(s.effects).replace('idole-sauvage', 'loup').replace('"commandement"', '"calme"')) } : s)) as never);

  it.each([[1, false], [MANQUE, true]])('un autre Test, au d100 %i, sur une autre créature : livrée à elle-même, %s', (de, libre) => {
    const { banc, id } = lanceurDe(IDOLE, [['calme', '']]);
    banc.actions.focaliserLeSort(id, IDOLE);
    mener(banc);
    incanter(banc, REUSSI, IDOLE);
    draineCascade(banc.getState);
    const [loup] = invoquees(banc);
    banc.actions.lancerLeCombat('enc-mutants');
    draineCascade(banc.getState, 40, (e) => (e.target != null && e.actorId === id ? de : undefined));
    expect([loup?.creatureId, aiDriven(banc.getState(), banc.getState().battle!.combatants.find((c) => c.id === loup!.id)!)]).toEqual(['loup', libre]);
  });
});
