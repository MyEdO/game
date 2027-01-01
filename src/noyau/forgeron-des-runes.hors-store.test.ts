/** Le Forgeron des runes : sa création, l'achat de ses runes et le Maxi de Magie des runes. DPG 20 l.741-769 ;
 *  DPG 21 l.147-173 ; DPG 32 l.17 ; MyEdO/game#7464 */
import { talentMaxById } from '../engine/acquisitionTalents';
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { createHero } from '../engine/character';
import { refKey, talentMaxLabel } from '../engine/careerSlots';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { entrainementOptions, learnableTalents } from '../engine/apprentissage';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { humanizeRefus } from './codex/refus';
import { refusDAcquerirLeTalent } from './depenseDePx';
import { buildAdvancementView } from './monde/advancement';
import { HORS_COMBAT } from './monde/planDuNiveau';
import { refusDApprentissage } from './verdictsDInterlude/apprentissage';

/** Le catalogue du jeu, une rune de chaque sorte sans `dr` : elle ne se trouve que sur un objet. */
const SANS_DR = ['rune-de-decoupe', 'rune-maitresse-de-gromril'];
const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest({
  ...livre,
  'qualities.json': livre['qualities.json']!.map((q) => (SANS_DR.includes(q.id) ? { ...q, rune: { ...q.rune, dr: undefined } } : q)),
});
const MAGIE = 'magie-des-runes';
const MAITRESSES = 'magie-des-runes-maitresses';
const FORGE = 'forgeage-de-runes';
const runes = collectionDuCatalogue('qualities', cat).filter((q) => q.rune);
const gravables = (majeure: boolean) => runes.filter((q) => q.rune!.dr !== undefined && !!q.rune!.majeure === majeure).map((q) => q.id).sort();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); banc.recomposer(cat); });

const apprenti = (over: Partial<Combatant> = {}, careerTalent: { id: string; spec?: string } = { id: 'infatigable' }): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'forgeron-des-runes', label: 'Kragg', seed: 7464, careerTalent }, cat);
  return { ...h, xp: 5000, characteristics: { ...h.characteristics, intelligence: 21, 'force-mentale': 39 }, ...over };
};
const soldat = (speciesId: string) => createHero({ idNeuf: idsDeTest, speciesId, careerId: 'soldat', label: speciesId, seed: 7464 }, cat);
const heros = () => banc.getState().party[0];
const connues = (talent: string) => heros().talents.filter((t) => t.talentId === talent).map((t) => t.spec);
const acheter = (id: string, spec: string) => banc.getState().acheterLeTalent(heros().id, { id, spec });
const offertes = (h: Combatant, talent: string) => buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, h).talents
  .flatMap((r) => r.options?.map((o) => o.refKey) ?? (r.talentId === talent ? [refKey(r.talentId, r.spec)] : []))
  .filter((k) => k.startsWith(`${talent}|`)).map((k) => k.slice(talent.length + 1)).sort();

describe('le Forgeron des runes (DPG 20 l.741-769)', () => {
  it('un nain naît Apprenti avec la Rune de Pierre pour Talent de carrière', () => {
    const h = apprenti({}, { id: MAGIE, spec: 'rune-de-pierre' });
    expect(h.talents).toContainEqual({ talentId: MAGIE, spec: 'rune-de-pierre', times: 1 });
    expect(h.items?.map((i) => i.trappingId)).toEqual(expect.arrayContaining(['outils-professionnels-forgeron', 'plastron', 'jupe-de-mailles', 'heaume-ouvert']));
  });

  it('l’Apprenti n’achète que la Rune de Pierre', () => {
    banc.setState({ party: [apprenti()] });
    expect(offertes(heros(), MAGIE)).toEqual(['rune-de-pierre']);
    acheter(MAGIE, 'rune-de-pierre');
    acheter(MAGIE, 'rune-de-fer');
    expect(connues(MAGIE)).toEqual(['rune-de-pierre']);
    expect(heros().xp).toBe(4900);
  });

  it('au Niveau 2, il choisit parmi les runes ordinaires qui ont des DR, jusqu’à BInt + BFM (DPG 21 l.165-173)', () => {
    banc.setState({ party: [apprenti({ careerLevel: 2 })] });
    expect(offertes(heros(), MAGIE)).toEqual(gravables(false));
    expect(talentMaxById(heros(), MAGIE, undefined, cat)).toBe(5);
    acheter(MAGIE, gravables(true)[0]);
    acheter(MAGIE, SANS_DR[0]);
    expect(connues(MAGIE)).toEqual([]);
    const six = gravables(false).slice(0, 6);
    for (const rune of six) acheter(MAGIE, rune);
    expect(connues(MAGIE)).toEqual(six.slice(0, 5));
    expect(heros().xp).toBe(5000 - 1500);
  });

  it('une rune déjà apprise ne se rachète pas : la prise suivante en apprend une neuve (DPG 21 l.173)', () => {
    banc.setState({ party: [apprenti({ careerLevel: 2 })] });
    acheter(MAGIE, 'rune-de-fer');
    acheter(MAGIE, 'rune-de-fer');
    expect(heros().talents.filter((t) => t.talentId === MAGIE)).toEqual([{ talentId: MAGIE, spec: 'rune-de-fer', times: 1 }]);
    expect(heros().xp).toBe(4900);
    expect(refusDAcquerirLeTalent(heros(), MAGIE, 'rune-de-fer', cat)).toMatchObject({ raison: { motif: 'talentMax' } });
    acheter(MAGIE, 'rune-de-pierre');
    expect(connues(MAGIE)).toEqual(['rune-de-fer', 'rune-de-pierre']);
  });

  it('au Niveau 3, il choisit une rune maîtresse, jusqu’à son BFM (DPG 21 l.149-155)', () => {
    banc.setState({ party: [apprenti({ careerLevel: 3 })] });
    expect(offertes(heros(), MAITRESSES)).toEqual(gravables(true));
    expect(talentMaxById(heros(), MAITRESSES, undefined, cat)).toBe(3);
    acheter(MAITRESSES, gravables(true)[0]);
    acheter(MAITRESSES, gravables(false)[0]);
    acheter(MAITRESSES, SANS_DR[1]);
    expect(connues(MAITRESSES)).toEqual([gravables(true)[0]]);
  });

  it('un tuteur n’enseigne les runes et leur forge qu’aux apprentis du métier : le Forgeron des runes, présent ou passé (DPG 32 l.17 ; LDB 23 l.66)', () => {
    const enseignees = (h: Combatant, talent: string) => learnableTalents(h, cat).filter((o) => o.id === talent).map((o) => o.spec).sort();
    const secrets = (h: Combatant) => [enseignees(h, MAGIE), enseignees(h, MAITRESSES), entrainementOptions(h, cat).some((o) => o.id === FORGE)];
    expect(secrets(soldat('nains'))).toEqual([[], [], false]);
    expect(secrets(soldat('humains-reiklander'))).toEqual([[], [], false]);

    banc.setState({ party: [apprenti()] });
    const deSaCarriere = ['rune-de-pierre'];
    expect(secrets(heros())).toEqual([gravables(false).filter((r) => !deSaCarriere.includes(r)), gravables(true), false]);
    banc.getState().changerDeCarriere(heros().id, 'soldat', 1);
    expect(heros().career).toBe('soldat');
    expect(secrets(heros())).toEqual([gravables(false), gravables(true), true]);
  });

  it('le refus dit que le secret ne se transmet qu’aux apprentis', () => {
    const forge = { id: FORGE, characteristic: 'dexterite' as const, advances: 5 };
    banc.setState({ party: [{ ...soldat('nains'), xp: 5000, skills: [...soldat('nains').skills, forge] }] });
    banc.getState().acheterLaCompetence(heros().id, { id: FORGE });
    expect(heros()).toMatchObject({ xp: 5000, skills: expect.arrayContaining([forge]) });
    const refus = [
      refusDApprentissage(banc.getState(), heros().id, 'learn', refKey(MAGIE, 'rune-de-fer')),
      buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, heros()).skills.find((x) => x.skill.id === FORGE)!.refus,
    ];
    for (const r of refus) {
      expect(r).toMatchObject({ motif: 'progressionRefusee', raison: { motif: 'secretDuMetier' } });
      expect(humanizeRefus(r!, cat)).toContain('le secret ne s’en transmet qu’aux apprentis du métier');
    }
  });

  it('les Talents des nains se ferment aux autres races, et la Compétence tenue ne s’y augmente plus, sans retirer ce qui est tenu (DPG 21 l.5, l.37)', () => {
    const reserves = ['defi-a-la-magie', 'feu-de-la-forge', 'inepuisable', 'longue-memoire'];
    const appris = (h: Combatant) => learnableTalents(h, cat).map((o) => o.id).filter((id) => reserves.includes(id)).sort();
    const [nain, humain] = [soldat('nains'), soldat('humains-reiklander')];
    expect([appris(nain), appris(humain)]).toEqual([reserves, []]);

    const tenant = { ...humain, career: 'forgeron-des-runes', careerLevel: 2, xp: 5000, talents: [...humain.talents, { talentId: MAGIE, spec: 'rune-de-fer', times: 1 }], skills: [...humain.skills, { id: FORGE, characteristic: 'dexterite' as const, advances: 5 }] };
    banc.setState({ party: [tenant] });
    acheter(MAGIE, 'rune-de-pierre');
    banc.getState().acheterLaCompetence(heros().id, { id: FORGE });
    expect(heros()).toMatchObject({ xp: 5000, talents: tenant.talents, skills: tenant.skills });
    const vue = buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, heros());
    const refus = [vue.talents.find((x) => x.talentId === 'feu-de-la-forge')!.refus, vue.skills.find((x) => x.skill.id === FORGE)!.refus];
    expect(refus.map((x) => x && humanizeRefus(x, cat))).toEqual([expect.stringContaining('son espèce ne l’apprend jamais'), expect.stringContaining('son espèce ne l’apprend jamais')]);
  });

  it('un humain Forgeron, restrictions levées, naît sans la Compétence ni les Talents des nains', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'forgeron-des-runes', label: 'Hans', seed: 7464, careerTalent: { id: MAGIE, spec: 'rune-de-pierre' } }, cat);
    expect(h.skills.map((x) => x.id)).not.toContain(FORGE);
    expect(h.talents.some((x) => x.talentId === MAGIE)).toBe(false);
  });

  it('le Maxi se lit en clair', () => {
    expect(talentMaxLabel({ parSpecialisation: 1, sum: [{ bonusOf: 'intelligence' }, { bonusOf: 'force-mentale' }] })).toBe('Bonus d’Intelligence + Bonus de Force Mentale, 1 par spécialisation');
  });
});
