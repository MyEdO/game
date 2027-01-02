/**
 * #7465 — le Rituel « Créer un familier », joué par ses gestes : ses choix avant tout paiement, son NI, son réceptacle, ses
 * sacrifices, la naissance du familier et l'échec. VDM 12 l.27-35, l.137-173, VDM 13 l.13 ; VDM 82 l.23-30, VDM 83 l.25
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { fenetreADessiner } from '../hote/gestes';
import { t } from '../i18n';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { candidatsDuSlot, designationsFor, refKey, skillSlots } from '../engine/careerSlots';
import { bonus, effectiveChar } from '../engine/characteristics';
import { createHero } from '../engine/character';
import { sortsDissipables } from './combat/incantation';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { canauxDuDomaine, itemFromTrappingById } from '../engine/items/gabarit';
import { focusSkillFor } from '../engine/magic';
import { estNeeEnPersonnage, type Possession } from '../engine/possession';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { nourri } from '../engine/privation.testkit';
import { avanceEtapeCascade, draineCascade, poseSansEffet, naitreDOffice } from './cascade.testkit';
import { clore, pratiquer } from './interlude.testkit';
import { laBeteHorsRencontre } from './monde/spawn';
import type { CascadeStep } from './pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { sleepParty } from './restFlow';
import { refusDuRituel } from './rituelFlow';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLInventaire } from '../engine/items/pose';

type Bete = Possession & { nature: 'bete' };

const RITUEL = 'creer-un-familier';
const ACTIVITE = 'accomplir-un-rituel';
const COMBAT = 'familier-de-combat';
const POUVOIR = 'familier-de-pouvoir';
const SORTS = 'familier-de-sorts';
const TOUTES = [COMBAT, POUVOIR, SORTS];
const OBJET = 'baton-de-combat';
const NI = 45;
const REUSSI = 5;
const DR = 7;
const MANQUE = 97;

/** Un sorcier des Domaines `domaines`, ou de la seule Magie du Chaos (`chaos`), qui sait le Rituel et ne porte que `objets`. */
function ouvrir(o: { domaines?: string[]; chaos?: string; interlude?: boolean; sorts?: string[]; objets?: string[]; familiers?: number } = {}): Banc {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Mage', seed: 1 });
  const domaines = o.domaines ?? (o.chaos ? [] : ['feu']);
  h.characteristics = { ...h.characteristics, intelligence: 60, 'force-mentale': 60 };
  h.skills = [
    ...h.skills.filter((s) => s.id !== 'focalisation' && s.id !== 'langue'),
    ...[...new Set([...domaines.flatMap((d) => canauxDuDomaine(d)), ...(o.chaos ? ['dhar'] : [])])].map((spec) => ({ id: 'focalisation', spec, characteristic: 'force-mentale' as const, advances: 35 })),
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 },
  ];
  h.talents = [
    ...h.talents, ...domaines.map((spec) => ({ talentId: 'magie-des-arcanes', spec, times: 1 })),
    ...(o.chaos ? [{ talentId: 'magie-du-chaos', spec: o.chaos, times: 1 }] : []),
  ];
  h.spells = o.sorts ?? [RITUEL];
  poserLInventaire(h, (o.objets ?? [OBJET]).map((x) => ({ ...garanti(itemFromTrappingById(x, idsDeTest), x, 'objet'), ...(x === 'grimoire' ? { sortsEcrits: [RITUEL] } : {}) })));
  Object.assign(h, { fate: 2, resilience: 2 });
  const banc = ouvrirLeBanc({ graine: 13, desFixes: true, etat: { party: [nourri(h)] } });
  banc.actions.lancerLaScene(testScene());
  naitreDOffice(banc.getState);
  banc.setState({ possessions: Array.from({ length: o.familiers ?? 0 }, (_, i): Possession => (
    { uid: `ancien-${i}`, nature: 'bete', ownerId: h.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: COMBAT } })) });
  if (o.interlude) {
    banc.actions.ouvrirLInterlude(3);
    draineCascade(banc.getState, 200, poseSansEffet);
  }
  return banc;
}

const mage = (b: Banc) => b.getState().party[0]!;
const etape = (b: Banc): CascadeStep | undefined => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const genre = (b: Banc) => etape(b)?.kind;
const jouer = (b: Banc, choix?: string, de = REUSSI) => avanceEtapeCascade(b.getState, (e) => (e.target != null ? de : undefined), () => choix);
const cles = (b: Banc) => etape(b)!.options!.map((x) => x.key);
const option = (b: Banc, cle: string) => garanti(etape(b)!.options!.find((x) => x.key === cle), cle, 'option');
const objets = (b: Banc, id = OBJET) => (mage(b).items ?? []).filter((i) => i.trappingId === id);
const familiers = (b: Banc) => b.getState().possessions.filter((p): p is Bete => p.nature === 'bete' && !p.uid.startsWith('ancien'));
const echecs = (b: Banc) => b.getState().journal.filter((e) => e.sorte === 'incantation' && e.issue.genre === 'rituelEchoue').length;
const activites = (b: Banc) => b.getState().interlude?.perHero[mage(b).id]?.left;
/** Le NI que dit l'étape de choix, ou le tour. */
const niDit = (b: Banc) => Number(/NI (?:de )?(\d+)/.exec(String(etape(b)!.label))![1]);
const niOption = (b: Banc, cle: string) => Number(/NI (\d+)/.exec(String(option(b, cle).detail))![1]);

const lancer = (b: Banc) => {
  if (b.getState().interlude) pratiquer(b.getState, mage(b).id, ACTIVITE, { spellId: RITUEL });
  else b.actions.incanterLeSort(mage(b).id, RITUEL);
};
/** Choisit la catégorie, puis le réceptacle : un objet du sac, ou une idée. */
function choisir(b: Banc, categorie: string, receptacle: 'objet' | 'idee' = 'objet'): void {
  expect(genre(b)).toBe('categorieDuRituel');
  jouer(b, categorie);
  if (genre(b) === 'domaineDuRituel') jouer(b, cles(b)[0]);
  expect(genre(b)).toBe('receptacleDuRituel');
  jouer(b, receptacle === 'idee' ? 'idee' : objets(b)[0].uid);
  expect(genre(b)).toBe('traitsDuRituel');
}
const commencer = (b: Banc, ...sacrifices: string[]) => {
  jouer(b, 'commencer');
  for (const cle of sacrifices) { expect(genre(b)).toBe('choixDeclenche'); jouer(b, cle); }
  expect(genre(b)).toBe('tourDuRituel');
};
const [BLESSURE, DESTIN, RESILIENCE] = ['blessures', 'destin', 'resilience'];
const incanter = (b: Banc, de = REUSSI) => {
  jouer(b, 'incanter');
  jeterLIncantation(b.getState());
  b.actions.jetImposerLeResultat('cascade', de, idDeLIncantation(b.getState()));
  b.actions.jetValider('cascade');
};
/** Focalise le NI dit, incante, et garde les choix de naissance proposés. */
function aboutir(b: Banc): Bete {
  for (let n = Math.ceil(niDit(b) / DR); n > 0; n--) { jouer(b, 'focaliser'); jouer(b); expect(genre(b)).toBe('tourDuRituel'); }
  incanter(b);
  expect(genre(b)).toBe('cederAuFamilier');
  jouer(b, 'rien');
  jouer(b, 'garder');
  draineCascade(b.getState);
  return garanti(familiers(b)[0], RITUEL, 'familier');
}
const intact = (b: Banc) => ({ fate: mage(b).fate, resilience: mage(b).resilience, max: mage(b).wounds.max, objets: mage(b).items!.map((i) => i.uid), activites: activites(b), focus: mage(b).focus });

describe('du lancement à la bête née (VDM 12 l.137-173)', () => {
  it.each(TOUTES.flatMap((c) => [[c, false], [c, true]] as const))('%s, Activité %s : né, à son maître, sous son Domaine', (categorie, interlude) => {
    const b = ouvrir({ interlude });
    const avant = intact(b);
    lancer(b);
    expect(cles(b)).toEqual([...TOUTES, 'renoncer']);
    choisir(b, categorie);
    jouer(b, 'vol');
    expect(intact(b)).toEqual(avant);
    commencer(b, DESTIN);
    expect(niDit(b)).toBe(interlude ? 33 : 65);
    expect([objets(b).length, mage(b).fate, activites(b)]).toEqual([0, 1, interlude ? avant.activites! - 1 : undefined]);
    const ne = aboutir(b);
    expect(estNeeEnPersonnage(ne)).toBe(true);
    expect(ne).toMatchObject({ ref: { id: categorie }, ownerId: mage(b).id, learnedTraits: ['vol'], valeursDesTraitsAppris: { vol: 20 } });
    expect(ne.corps!.talents!.map((x) => x.talentId)).toContain('empreint-d-aqshy');
    expect([echecs(b), mage(b).focus, incantationEnCours(b.getState())]).toEqual([0, undefined, null]);
  });
});

describe('le titre de la fenêtre', () => {
  it('« Rituel » du premier choix à l’Incantation, puis la naissance sous le sien, dont chaque choix d’arme', () => {
    const b = ouvrir();
    const titre = () => fenetreADessiner(b.getState())?.titre;
    lancer(b);
    expect(titre()).toBe('Rituel');
    choisir(b, COMBAT);
    commencer(b, DESTIN);
    expect(titre()).toBe('Rituel');
    for (let n = Math.ceil(niDit(b) / DR); n > 0; n--) { jouer(b, 'focaliser'); expect(titre()).toBe('Rituel'); jouer(b); }
    jouer(b, 'incanter');
    expect([incantationEnCours(b.getState()) !== null, titre()]).toEqual([true, 'Rituel']);
    jeterLIncantation(b.getState());
    b.actions.jetImposerLeResultat('cascade', REUSSI, idDeLIncantation(b.getState()));
    b.actions.jetValider('cascade');
    const naissance = 'Naissance de Familier de combat';
    expect([genre(b), titre()]).toEqual(['cederAuFamilier', naissance]);
    jouer(b, 'rien');
    jouer(b, 'choisir');
    let choix = 0;
    for (; genre(b) === 'choixDeNaissance'; choix++) { expect(titre()).toBe(naissance); jouer(b, etape(b)!.defaultChoice!); }
    expect(choix).toBeGreaterThan(3);
    let des = 0;
    for (; genre(b) === 'naissance'; des++) { expect(titre()).toBe(naissance); jouer(b); }
    expect(des).toBeGreaterThan(9);
    expect([b.getState().pendingCascade, b.getState().suspendedCascades]).toEqual([null, []]);
  });
});

describe('les choix d’avant paiement', () => {
  it.each<[string, Parameters<typeof ouvrir>[0], string[] | undefined]>([
    ['feu', {}, TOUTES], ['necromancie', { domaines: ['necromancie'] }, [COMBAT, POUVOIR]], ['demonologie', { domaines: ['demonologie'] }, TOUTES],
    ['sorcellerie', { domaines: ['sorcellerie'] }, undefined], ['magie-naturelle', { domaines: ['magie-naturelle'] }, undefined],
    ['Magie du Chaos', { chaos: 'tzeentch' }, TOUTES],
  ])('Domaine %s : ses catégories, une seule ne se demande pas (VDM 82 l.23-30)', (_, o, attendues) => {
    const b = ouvrir(o);
    lancer(b);
    if (attendues) expect([genre(b), cles(b)]).toEqual(['categorieDuRituel', [...attendues, 'renoncer']]);
    else expect([genre(b), etape(b)!.meta!.rituel!.familier!.creature]).toEqual(['receptacleDuRituel', POUVOIR]);
  });

  it('un lanceur de seule Magie du Chaos crée sous la Démonologie (maison)', () => {
    const b = ouvrir({ chaos: 'tzeentch' });
    lancer(b);
    choisir(b, SORTS);
    commencer(b, DESTIN);
    expect(Object.values(aboutir(b).corps!.careerSlotChoices![SORTS])).toEqual(expect.arrayContaining([refKey('focalisation', 'dhar'), refKey('magie-des-arcanes', 'demonologie')]));
  });

  it('plusieurs Domaines : celui qui admet la catégorie se choisit, un seul ne se demande pas (VDM 83 l.25)', () => {
    const b = ouvrir({ domaines: ['feu', 'necromancie', 'mort'] });
    lancer(b);
    jouer(b, SORTS);
    expect([genre(b), cles(b)]).toEqual(['domaineDuRituel', ['feu', 'mort', 'renoncer']]);
    jouer(b, 'mort');
    expect(etape(b)!.meta!.rituel!.domaine).toBe('mort');
    const seul = ouvrir({ domaines: ['necromancie', 'mort'] });
    lancer(seul);
    jouer(seul, SORTS);
    expect([genre(seul), etape(seul)!.meta!.rituel!.domaine]).toEqual(['receptacleDuRituel', 'mort']);
  });

  it('le sac : un choix par sorte d’objet, le moins cher d’abord, le porté en dernier, sans la Bourse', () => {
    const b = ouvrir({ objets: [OBJET, 'grimoire', OBJET] });
    b.actions.equiperLObjet(objets(b)[0].uid, true);
    poserLInventaire(mage(b), [...mage(b).items!, { ...garanti(itemFromTrappingById(OBJET, idsDeTest), OBJET, 'objet'), uid: 'pris', destroyed: true }]);
    lancer(b);
    jouer(b, COMBAT);
    const [porte, libre] = objets(b);
    expect(cles(b)).toEqual([libre.uid, objets(b, 'grimoire')[0].uid, 'idee', 'renoncer']);
    expect(cles(b)).not.toContain(porte.uid);
    expect(option(b, libre.uid).detail).toBe('NI 45, 2 dans le sac');
    expect(option(b, 'idee').detail).toBe('NI 90');
  });

  it('sac vide : l’idée, sans la demander', () => {
    const b = ouvrir({ objets: [] });
    lancer(b);
    jouer(b, COMBAT);
    expect([genre(b), niDit(b)]).toEqual(['traitsDuRituel', 90]);
  });

  it('le seul grimoire dont le Rituel se lit n’est pas son réceptacle', () => {
    const b = ouvrir({ sorts: [], objets: ['grimoire', OBJET] });
    lancer(b);
    jouer(b, COMBAT);
    expect(option(b, objets(b, 'grimoire')[0].uid).refus).toMatchObject({ motif: 'grimoireRefuse' });
    expect(option(b, objets(b)[0].uid).refus).toBeUndefined();
  });

  it.each(['categorieDuRituel', 'domaineDuRituel', 'receptacleDuRituel', 'traitsDuRituel'])('renoncer à l’étape %s ne coûte rien et n’est pas un échec', (vise) => {
    const b = ouvrir({ domaines: ['feu', 'mort'], interlude: true });
    const avant = intact(b);
    lancer(b);
    while (genre(b) !== vise) jouer(b, cles(b)[0]);
    jouer(b, 'renoncer');
    expect([etape(b), intact(b), echecs(b), familiers(b)]).toEqual([undefined, avant, 0, []]);
  });

  it('un réceptacle parti avant « Commencer » se rechoisit, un Point parti referme le Rituel sans rien coûter', () => {
    const b = ouvrir({ objets: [OBJET, 'grimoire'] });
    lancer(b);
    choisir(b, COMBAT);
    poserLInventaire(mage(b), objets(b, 'grimoire'));
    jouer(b, 'commencer');
    expect([genre(b), objets(b, 'grimoire').length]).toEqual(['receptacleDuRituel', 1]);
    jouer(b, 'idee');
    mage(b).dead = true;
    jouer(b, 'commencer');
    expect([etape(b), mage(b).fate, echecs(b)]).toEqual([undefined, 2, 0]);
  });

  it('se sauvegarde au milieu des choix et après le paiement, et reprend', () => {
    const b = ouvrir({ interlude: true });
    lancer(b);
    choisir(b, SORTS, 'idee');
    jouer(b, 'taille-minuscule');
    chargerSurLeBanc(b, sauverLeBanc(b));
    expect([genre(b), niDit(b), etape(b)!.meta!.rituel!.familier, etape(b)!.meta!.rituel!.traits]).toEqual(['traitsDuRituel', 35, { creature: SORTS, receptacle: null }, [{ id: 'taille', arg: 'minuscule' }]]);
    commencer(b, RESILIENCE);
    chargerSurLeBanc(b, sauverLeBanc(b));
    expect(aboutir(b).corps!.size).toBe('minuscule');
    expect(mage(b).resilience).toBe(1);
  });
});

describe('le NI (VDM 12 l.11, l.139-173, VDM 13 l.13)', () => {
  const auxTraits = (o: Parameters<typeof ouvrir>[0] = {}, receptacle: 'objet' | 'idee' = 'objet') => { const b = ouvrir(o); lancer(b); choisir(b, COMBAT, receptacle); return b; };

  it.each([['amphibie', 20], ['foulee', 10], ['infravision', 5], ['protection', 30], ['sans-odorat', -5], ['sans-parole', -10], ['taille-minuscule', -10], ['taille-tresPetite', -5], ['vol', 20]])('%s : %i, annoncé, pris, puis défait', (cle, delta) => {
    const b = auxTraits();
    expect([niDit(b), niOption(b, cle)]).toEqual([NI, NI + delta]);
    jouer(b, cle);
    expect([niDit(b), niOption(b, 'commencer'), niOption(b, cle)]).toEqual([NI + delta, NI + delta, NI]);
    jouer(b, cle);
    expect(niDit(b)).toBe(NI);
  });

  it('le Trait sans effet en jeu le dit avant d’être pris et pris, lui seul (VDM 12 l.169)', () => {
    const b = auxTraits();
    const muets = () => cles(b).filter((cle) => String(option(b, cle).detail).endsWith(` · ${t('ecran.progression.sansEffet')}`));
    expect(muets()).toEqual(['sans-odorat']);
    jouer(b, 'sans-odorat');
    expect(muets()).toEqual(['sans-odorat']);
  });

  it('plusieurs Traits se cumulent, les deux Tailles s’excluent', () => {
    const b = auxTraits();
    for (const cle of ['vol', 'protection', 'taille-minuscule', 'taille-tresPetite']) jouer(b, cle);
    expect(etape(b)!.meta!.rituel!.traits).toEqual([{ id: 'vol', value: 20 }, { id: 'protection', value: 10 }, { id: 'taille', arg: 'tresPetite' }]);
    expect(niDit(b)).toBe(NI + 20 + 30 - 5);
  });

  it.each<[string, string[]]>([[COMBAT, ['sans-bras']], [POUVOIR, []], [SORTS, ['sans-parole']]])('%s : refuse le manque qui lui ôte son office (%j), offre les autres (VDM 12 l.168-170)', (categorie, refuses) => {
    const b = ouvrir();
    lancer(b);
    choisir(b, categorie);
    for (const cle of ['sans-bras', 'sans-odorat', 'sans-parole']) {
      expect(option(b, cle).refus, cle).toEqual(refuses.includes(cle) ? { motif: 'traitContraireAuFamilier', trait: { id: cle }, creature: { id: categorie } } : undefined);
    }
    if (!refuses.includes('sans-bras')) expect(niOption(b, 'sans-bras')).toBe(NI - 10);
  });

  it.each<[string, Parameters<typeof ouvrir>[0], 'objet' | 'idee', number]>([
    ['plein', {}, 'objet', 65],
    ['idée', {}, 'idee', 130],
    ['second', { familiers: 1 }, 'objet', 100],
    ['troisième, idée', { familiers: 2 }, 'idee', 200],
    ['idée, Activité', { interlude: true }, 'idee', 65],
    ['Activité, à l’entier supérieur', { interlude: true }, 'objet', 33],
    ['grimoire', { sorts: [], objets: ['grimoire', OBJET] }, 'objet', 260],
    ['second, idée, grimoire, Activité', { sorts: [], objets: ['grimoire', OBJET], familiers: 1, interlude: true }, 'idee', 400],
  ])('%s, avec Vol : le même au choix, au tour et au Test', (_, o, receptacle, attendu) => {
    const b = auxTraits(o, receptacle);
    jouer(b, 'vol');
    expect(niDit(b)).toBe(attendu);
    commencer(b, ...Array<string>(o?.familiers ? 2 : 1).fill(DESTIN));
    expect(niDit(b)).toBe(attendu);
    jouer(b, 'focaliser');
    expect(etape(b)!.extendedDrTarget).toBe(attendu);
  });

  it('un familier détruit, ou celui d’un autre, ne compte pas', () => {
    const b = ouvrir({ familiers: 2 });
    b.setState((s) => ({ possessions: s.possessions.map((p, i): Possession => (i ? { ...p, ownerId: 'autre' } : { ...p, destroyed: true })) }));
    lancer(b);
    expect(niDit(b)).toBe(NI);
  });
});

describe('le sacrifice (VDM 12 l.147, l.153)', () => {
  const payes = (dons: string[], familiers = 0) => {
    const b = ouvrir({ familiers });
    const max = mage(b).wounds.max;
    lancer(b);
    choisir(b, COMBAT);
    commencer(b, ...dons);
    return { b, perdus: [max - mage(b).wounds.max, 2 - mage(b).fate!, 2 - mage(b).resilience!] };
  };

  it.each([[BLESSURE, [1, 0, 0]], [DESTIN, [0, 1, 0]], [RESILIENCE, [0, 0, 1]]])('un Point (%s) : %j', (cle, perdus) => {
    expect(payes([cle]).perdus).toEqual(perdus);
  });

  it.each([[[BLESSURE, DESTIN], [1, 1, 0]], [[RESILIENCE, BLESSURE], [1, 0, 1]], [[DESTIN, DESTIN], [0, 2, 0]], [[BLESSURE, BLESSURE], [2, 0, 0]]])('deux Points pour un second familier (%j) : %j', (dons, perdus) => {
    expect(payes(dons, 1).perdus).toEqual(perdus);
  });

  it('la Blessure reste perdue après un achat d’Endurance, des nuits, un intermède et une sauvegarde', () => {
    const temoin = ouvrir();
    const { b } = payes([BLESSURE]);
    jouer(b, 'renoncer');
    draineCascade(b.getState);
    for (const x of [temoin, b]) {
      mage(x).xp = 5000;
      const be = bonus(effectiveChar(mage(x), 'endurance'));
      for (let n = 0; n < 10; n++) x.actions.acheterLaCaracteristique(mage(x).id, 'endurance');
      expect(bonus(effectiveChar(mage(x), 'endurance'))).toBe(be + 1);
      sleepParty(x.getState, x.setState, 3, { fedDaily: 'offert' });
      x.actions.ouvrirLInterlude(3);
      draineCascade(x.getState, 200, poseSansEffet);
      clore(x);
    }
    chargerSurLeBanc(b, sauverLeBanc(b));
    expect(mage(b).wounds.max).toBe(mage(temoin).wounds.max - 1);
  });

  it('la Blessure n’est pas un Sort qui dure : rien à dissiper, elle reste perdue', () => {
    const { b } = payes([BLESSURE]);
    const max = mage(b).wounds.max;
    aboutir(b);
    expect(sortsDissipables(b.getState()).map((d) => d.spellId)).toEqual([]);
    b.actions.dissiperLeSort(mage(b).id, RITUEL, mage(b).id);
    draineCascade(b.getState);
    expect(mage(b).wounds.max).toBe(max);
  });

  it('refuse quand la somme des Points manque, les réserves et les Blessures mêlées, avant toute dépense', () => {
    const b = ouvrir({ familiers: 1 });
    const sort = entreeDe('spells', RITUEL, b.getState().catalogue)!;
    const refus = (max: number, fate: number, resilience: number) => {
      const m = mage(b);
      return refusDuRituel(b.getState(), { ...m, fate, resilience, wounds: { ...m.wounds, max: max as typeof m.wounds.max } }, sort)?.motif ?? null;
    };
    expect([refus(1, 0, 0), refus(1, 1, 0), refus(2, 0, 0)]).toEqual(Array(3).fill('blessuresInsuffisantes'));
    expect([refus(1, 2, 0), refus(1, 1, 1), refus(2, 0, 1), refus(3, 0, 0)]).toEqual([null, null, null, null]);
    b.setState({ possessions: [] });
    expect([refus(1, 0, 0), refus(2, 0, 0), refus(1, 0, 1)]).toEqual(['blessuresInsuffisantes', null, null]);
  });

  it('un Domaine sans familier : refusé', () => {
    const b = ouvrir({ domaines: ['gueule'] });
    lancer(b);
    expect([b.getState().refus?.raison.motif, etape(b)]).toEqual(['rituelSansFamilier', undefined]);
  });
});

it.each(['renoncer', 'manquer'])('l’échec (%s) : réceptacle et sacrifice perdus, aucun familier (VDM 12 l.149)', (voie) => {
  const b = ouvrir();
  lancer(b);
  choisir(b, COMBAT);
  commencer(b, DESTIN);
  if (voie === 'renoncer') jouer(b, 'renoncer');
  else { jouer(b, 'focaliser'); jouer(b); incanter(b, MANQUE); }
  draineCascade(b.getState);
  expect([objets(b), mage(b).fate, echecs(b), familiers(b)]).toEqual([[], 1, 1, []]);
});

describe('apprendre le Rituel (VDM 12 l.139)', () => {
  const domaines = collectionDuCatalogue('domains', catalogueDuProcessus()).filter((d) => d.formesDeFamilier).map((d) => d.id);
  it.each(domaines)('un sorcier du Domaine %s le paie 250 PX, ou le lit au grimoire', (domaine) => {
    const b = ouvrir({ domaines: [domaine], sorts: [] });
    mage(b).xp = 300;
    b.actions.acheterLeSort(mage(b).id, RITUEL);
    expect([mage(b).spells, mage(b).xp]).toEqual([[RITUEL], 50]);
    const lecteur = ouvrir({ domaines: [domaine], sorts: [], objets: ['grimoire'] });
    lancer(lecteur);
    expect(niDit(lecteur)).toBe(NI * 4);
  });
});

describe('la Focalisation du familier est celle que lisent les sorts de son Domaine (VDM 83 l.25-27)', () => {
  const cat = catalogueDuProcessus();
  const cas = collectionDuCatalogue('domains', cat).flatMap((d) => (d.formesDeFamilier ?? []).map((f) => [d.id, f.creature.id] as const));
  it.each(cas)('%s, %s', (domaine, categorie) => {
    const b = ouvrir({ domaines: [domaine] });
    lancer(b);
    if (genre(b) === 'categorieDuRituel') jouer(b, categorie);
    jouer(b, 'idee');
    commencer(b, DESTIN);
    const c = laBeteHorsRencontre(aboutir(b), cat);
    const sort = garanti(collectionDuCatalogue('spells', cat).find((x) => x.domain?.id === domaine), domaine, 'sort du Domaine');
    for (const x of c.skills.filter((s) => s.id === 'focalisation')) expect(focusSkillFor({ ...c, skills: [x] }, sort)).toBe(x);
    const slots = skillSlots(levelsForCareer(c.career!, cat), 1, cat).filter((s) => s.options.some((o) => o.optionId === 'focalisation'));
    expect(slots).toHaveLength(categorie === COMBAT ? 0 : 1);
    const cle = refKey('focalisation', canauxDuDomaine(domaine, cat)[0]);
    const { [slots[0]?.key]: designee } = designationsFor(c, c.career!, cat);
    if (categorie === SORTS) expect([candidatsDuSlot(slots[0], cat).includes(cle), designee]).toEqual([true, cle]);
    else expect(designee).toBeUndefined();
  });
});
