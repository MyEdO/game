/**
 * LES DÉS DU PLAN DE CARRIÈRE (#7589) : l'offre d'un Talent « au choix » et les sorts inclus d'un Talent de lanceur tombent
 * à la porte juste avant l'achat qui en dépend, la face de la graine d'avance. Dés fixés éteints, le plan se suit d'un
 * trait ; allumés, chaque dé attend et le plan reprend après lui. À l'engagement, les dés vont au brouillon.
 * MyEdO/game#6622 ; LDB 10 l.109, l.623, l.711
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { battleRng } from './battleRng';
import { buildHero } from './creation/choixDuBrouillon';
import { newDraft, withCareer, withSpecies, type CreatorDraft } from './creation/tiragesDuBrouillon';
import { brouillonAuxJets } from './creation/remplir.testkit';
import { auxDesDuPlan, herosDeLEngagement, jetsDuPlan, niveauDeLEngagement, verdictDEngagement } from './creation/engagement';
import { planDuNiveau, porterAuNiveau, porterParLeBudget } from './monde/planDuNiveau';
import { effectifDeLaCompagnie } from './compagnies';
import { refusDeRenvoyer } from './compositionDuGroupe';
import { jouerPourLIA } from './piloteDeCascade';
import { sourceDeLaGraine } from './rollSeam';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import { fabriqueLocale } from '../engine/fabriqueDId';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';

const SANS_ARGENT = { gold: 0, silver: 0, brass: 0 };
const brouillon = (carriere: string): CreatorDraft =>
  brouillonAuxJets(withCareer(withSpecies({ ...newDraft(4242), procedure: '4e' }, 'humains-reiklander'), carriere), 'presentation');
/** Un héros de la carrière `carriere` au niveau 1, sans les Talents que son plan y prend, à `xp` PX. */
const heros = (carriere: string, xp: number, id = 'h1'): Combatant => {
  const c = buildHero(brouillon(carriere), fabriqueLocale(id), id);
  return { ...c, xp, spells: [], talents: c.talents.filter((x) => !['beni', 'magie-mineure'].includes(x.talentId)) };
};
const aDesFixes = <T>(corps: () => T): T => {
  const avant = desFixes();
  setDesFixes(true);
  try { return corps(); } finally { setDesFixes(avant); }
};

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();
const membre = (id = 'h1') => g().party.find((h) => h.id === id)!;
const enAttente = (): CascadeStep | undefined => g().pendingCascade?.participants[g().pendingCascade!.cursor];
const spec = (c: Combatant, id: string) => c.talents.find((x) => x.talentId === id)?.spec;
const acquis = ({ xp, spells, talents, charAdvances, skills, careerLevel }: Combatant) => ({ xp, spells, talents, charAdvances, skills, careerLevel });
/** Joue chaque dé du plan qui attend, sa face posée par `face`, celle de la graine sans elle ; rend les étapes jouées. */
function jouerLesDes(face: (x: CascadeStep) => number | undefined = () => undefined): CascadeStep[] {
  const joues: CascadeStep[] = [];
  while (g().pendingCascade && joues.length < 60) {
    const x = enAttente();
    if (x) joues.push(x);
    avanceEtapeCascade(g, (e) => face(e));
  }
  return joues;
}
/** Le héros `c` après son plan suivi, dés fixés éteints. */
function suiviDUnTrait(c: Combatant): Combatant {
  const b = ouvrirLeBanc();
  b.setState({ party: [c] });
  b.getState().suivreLePlanDuHeros(c.id);
  return b.getState().party[0];
}

describe('dés fixés éteints', () => {
  it.each(['nonne', 'alchimiste'])('le plan de %s se suit d’un trait aux faces de la graine, ses dés au journal, sans toucher au dé du combat', (carriere) => {
    const c = heros(carriere, 3000);
    banc.setState({ party: [c] });
    const graine = battleRng().graine();
    const entrees = capterLesEntrees(banc);
    g().suivreLePlanDuHeros('h1');
    expect(g().pendingCascade).toBeNull();
    expect(battleRng().graine()).toBe(graine);
    const attendu = porterParLeBudget({ ...c, xp: 0 }, { px: 3000, argent: SANS_ARGENT }, fabriqueLocale('p'), sourceDeLaGraine);
    expect(membre().careerLevel).toBeGreaterThan(1);
    expect(membre().talents.map((x) => [x.talentId, x.spec])).toEqual(attendu.talents.map((x) => [x.talentId, x.spec]));
    expect(membre().spells).toEqual(attendu.spells);
    expect(entrees.filter((e) => e.sorte === 'de').length).toBeGreaterThan(0);
  });

  it('un Talent que les PX ne paient pas ne jette aucun dé', () => {
    banc.setState({ party: [heros('nonne', 50)] });
    const entrees = capterLesEntrees(banc);
    g().suivreLePlanDuHeros('h1');
    expect(entrees.filter((e) => e.sorte === 'de')).toEqual([]);
    expect([membre().xp, g().refus?.raison.motif]).toEqual([50, 'pxInsuffisantsDuHeros']);
  });
});

describe('dés fixés allumés', () => {
  it('le dé du Talent attend au siège du monde, la face de la graine d’avance ; la laisser rend les achats de la graine', () => aDesFixes(() => {
    const c = heros('nonne', 3000);
    banc.setState({ party: [c] });
    const apercu = planDuNiveau(c, sourceDeLaGraine).find((x) => x.genre === 'talent');
    g().suivreLePlanDuHeros('h1');
    expect(enAttente()).toMatchObject({ kind: 'planDeCarriereDe', worldOwner: true });
    expect(membre().xp, 'rien d’acheté avant le dé').toBe(3000);
    const joues = jouerLesDes();
    expect(joues.length).toBeGreaterThan(1);
    expect(apercu).toMatchObject({ ref: { id: 'beni', spec: spec(membre(), 'beni') } });
    setDesFixes(false);
    expect(acquis(membre())).toEqual(acquis(suiviDUnTrait(c)));
  }));

  it('une face posée achète un autre Talent, et le plan reprend jusqu’au bout', () => aDesFixes(() => {
    const c = heros('nonne', 3000);
    banc.setState({ party: [c] });
    g().suivreLePlanDuHeros('h1');
    const premier = enAttente()!;
    const autre = premier.de!.forcedRoll === 1 ? 2 : 1;
    jouerLesDes((x) => (x.id === premier.id ? autre : undefined));
    setDesFixes(false);
    const graine = suiviDUnTrait(c);
    expect(spec(membre(), 'beni')).not.toBe(spec(graine, 'beni'));
    expect(spec(membre(), 'invocation')).toBe(spec(membre(), 'beni'));
    expect([membre().careerLevel, membre().xp]).toEqual([graine.careerLevel, graine.xp]);
  }));

  it('le héros dont un dé du plan attend ne se renvoie pas ; un autre, si', () => aDesFixes(() => {
    banc.setState({ party: [heros('nonne', 3000), { ...heros('nonne', 3000), id: 'h2' }] });
    g().suivreLePlanDuHeros('h1');
    expect([refusDeRenvoyer(g(), 'h1'), refusDeRenvoyer(g(), 'h2')]).toEqual([{ motif: 'mainTenue' }, null]);
    jouerLesDes();
    expect(refusDeRenvoyer(g(), 'h1')).toBeNull();
  }));

  it('les sorts inclus : une face posée au premier sort en change la liste, à 0 PX et au même nombre', () => aDesFixes(() => {
    const c = heros('alchimiste', 3000);
    banc.setState({ party: [c] });
    g().suivreLePlanDuHeros('h1');
    const premier = enAttente()!;
    expect(premier.de!.spec.sides).toBeGreaterThan(5);
    const autre = premier.de!.forcedRoll === 1 ? 2 : 1;
    jouerLesDes((x) => (x.id === premier.id ? autre : undefined));
    setDesFixes(false);
    const graine = suiviDUnTrait(c);
    expect(membre().spells).not.toEqual(graine.spells);
    expect([membre().spells?.length, membre().careerLevel, membre().xp]).toEqual([graine.spells?.length, graine.careerLevel, graine.xp]);
  }));

  it('la partie sauvée sous le dé reprend le plan au chargement', () => aDesFixes(() => {
    const c = heros('alchimiste', 3000);
    banc.setState({ party: [c] });
    g().suivreLePlanDuHeros('h1');
    avanceEtapeCascade(g);
    avanceEtapeCascade(g);
    const save = sauverLeBanc(banc);
    banc = ouvrirLeBanc();
    chargerSurLeBanc(banc, save);
    expect(enAttente()?.kind).toBe('planDeCarriereDe');
    jouerLesDes();
    setDesFixes(false);
    expect(acquis(membre())).toEqual(acquis(suiviDUnTrait(c)));
  }));

  it('le pilote IA qui fait suivre leur plan à plusieurs héros les mène tous, l’un après l’autre', () => aDesFixes(() => {
    const [a, b] = [heros('nonne', 3000), heros('nonne', 3000, 'h2')];
    banc.setState({ party: [a, b] });
    for (const { id } of [a, b]) expect(jouerPourLIA(g, id, (actions) => actions.suivreLePlanDuHeros(id))).toBeNull();
    expect(membre('h2').xp).toBe(3000);
    jouerLesDes();
    setDesFixes(false);
    expect([acquis(membre()), acquis(membre('h2'))]).toEqual([a, b].map((c) => acquis(suiviDUnTrait(c))));
  }));
});

describe('les dés du plan à l’engagement vont au brouillon', () => {
  const nu = (): CreatorDraft => brouillon('nonne');
  const lever = (d: CreatorDraft, tirage: Parameters<ReturnType<typeof g>['leverLeTirage']>[1]) => g().leverLeTirage(d, tirage);

  it('au niveau 3 : sans eux l’engagement se refuse ; levés, le héros est celui de la graine de son id', () => {
    const h = { id: 'n3', brouillon: nu(), niveau: 3 };
    expect(jetsDuPlan(h).length).toBeGreaterThan(0);
    expect(verdictDEngagement(g(), h)).toEqual({ refus: { motif: 'creationInachevee', reste: 'planDeCarriere' } });
    const graine = battleRng().graine();
    const leve = auxDesDuPlan(h, 'n3', lever);
    expect(battleRng().graine(), 'le dé du combat ne bouge pas').toBe(graine);
    expect(jetsDuPlan(leve)).toEqual([]);
    const bati = herosDeLEngagement(leve, fabriqueLocale('o'));
    const attendu = porterAuNiveau(buildHero(h.brouillon, fabriqueLocale('o'), 'n3'), 3, fabriqueLocale('o'), sourceDeLaGraine);
    expect([bati.talents, bati.spells, bati.careerLevel]).toEqual([attendu.talents, attendu.spells, 3]);
  });

  it('un autre id, un brouillon relu d’une save : les faces font le même héros', () => {
    const leve = auxDesDuPlan({ brouillon: nu(), niveau: 3 }, 'n3', lever);
    const relu = { ...leve, brouillon: JSON.parse(JSON.stringify(leve.brouillon)) as CreatorDraft };
    const [a, b] = [herosDeLEngagement({ ...leve, id: 'n3' }, fabriqueLocale('o')), herosDeLEngagement({ ...relu, id: 'n9' }, fabriqueLocale('o'))];
    expect(b.id).toBe('n9');
    expect([b.talents, b.spells]).toEqual([a.talents, a.spells]);
  });

  it('une face hors de son dé ne passe pas', () => {
    const leve = auxDesDuPlan({ id: 'n3', brouillon: nu(), niveau: 3 }, 'n3', lever);
    const [cle] = Object.keys(leve.brouillon.desDuPlan!.faces);
    const triche = { ...leve, brouillon: { ...leve.brouillon, desDuPlan: { porteur: 'n3', faces: { ...leve.brouillon.desDuPlan!.faces, [cle]: 999 } } } };
    expect(verdictDEngagement(g(), triche)).toEqual({ refus: { motif: 'creationInachevee', reste: 'planDeCarriere' } });
  });

  it('par budget : l’essai du niveau et le héros bâti suivent les mêmes faces, quel que soit l’id', () => {
    for (const px of [800, 1200, 1600, 2500]) {
      const leve = auxDesDuPlan({ brouillon: brouillon('alchimiste'), budget: { px, argent: SANS_ARGENT } }, 'hero-7', lever);
      const bati = herosDeLEngagement(leve, fabriqueLocale('autre'));
      expect(bati.careerLevel).toBe(niveauDeLEngagement(leve));
      expect(bati.spells).toEqual(herosDeLEngagement({ ...leve, id: 'hero-7' }, fabriqueLocale('o')).spells);
    }
  });

  it('la recrue de l’IA entre par budget, ses dés levés aux flux de l’id que la partie lui forge', () => {
    const recrue = { carriere: 'nonne' as const, espece: 'humains-reiklander' as const, budget: { px: 1500, argent: SANS_ARGENT } };
    banc = ouvrirLeBanc({ etat: { profilsDeCompagnie: { couvent: { effectif: 1, recrues: [recrue], periode: 60, recompense: { bareme: 'seance/bonne' } } } } as never });
    g().creerLaCompagnie('Couvent', 'couvent');
    const { id } = g().compagnies[g().compagnies.length - 1];
    g().avancerLeTemps(60);
    const [h] = effectifDeLaCompagnie(g(), id);
    expect(h.careerLevel).toBeGreaterThan(1);
    const tires = g().journal.flatMap((e) => (e.sorte === 'tirages' ? e.entrees : [])).filter((e) => e.sorte === 'de' && /^Sort/.test(String(e.libelle)));
    expect(tires).toHaveLength(1);
    expect(h.spells?.length).toBeGreaterThan(0);
  });
});
