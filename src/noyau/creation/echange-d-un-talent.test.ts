/** Une Compétence prise à la création à la place d'un Talent tiré, par les gestes de la page des Talents. VDM 03 l.523,
 *  l.600-611 ; #7842 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { t } from '../../i18n';
import { tableDeTalents } from '../../data/schemas/catalogue/creation';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../../data/schemas/catalogue/ids';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import {
  avecLeJetDuTalent, buildHero, newDraft, refusDuBrouillon, speciesTalentChoiceEntries, speciesTalentRandomDrawn, speciesTalentsAcquis, tiragesDeTalentAFaire, tiragesSansUtilisation, validateStep,
  withCareer, withSpecies, type CreatorDraft,
} from './brouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { apresLeGeste, refusDeLaPage, rubriquesDeLaPage, type RubriqueDeCreation } from './vueDeLaCreation';

const HUMAIN = 'humains-reiklander';
const DON = 'psychometrie';
const livre = livreDe(catalogueDuBanc());
const CAT_4E = catalogueDeTest(livre);
const CAT_5E = catalogueDeTest({ ...livre, regles: { 'creation-5e': true } });

type Choix = Extract<RubriqueDeCreation, { genre: 'choix' }>;
const page = (d: CreatorDraft, cat: Catalogue) => rubriquesDeLaPage(d, 'skills.talents', undefined, cat);
const echange = (d: CreatorDraft, cat: Catalogue) => page(d, cat).find((r): r is Choix => r.genre === 'choix' && r.id === `echange/${DON}`);
const etats = (d: CreatorDraft, cat: Catalogue) => page(d, cat).flatMap((r) => (r.id.startsWith('tire/') && r.genre === 'valeur' && r.donnee.genre === 'talent' ? [r.donnee.etat] : []));
/** Joue l'option de rang `rang` de l'échange : 0 le rend, `n` cède le `n`-ième Talent tiré. */
const ceder = (d: CreatorDraft, rang: number, cat: Catalogue) => apresLeGeste(d, echange(d, cat)!.options[rang].geste, cat);

/** Le brouillon d'un humain, ses Talents tirés aux rangées sans utilisation de rangs `rangs` de leur table (0, 1, 2… par défaut). */
function tire(cat: Catalogue, { carriere = 'erudit', espece = HUMAIN, rangs = [0, 1, 2, 3, 4] }: { carriere?: string; espece?: string; rangs?: readonly number[] } = {}): CreatorDraft {
  let d = withCareer(withSpecies(newDraft(3, cat), espece), carriere);
  for (const e of speciesTalentChoiceEntries(d, cat)) d = { ...d, speciesTalentChoices: { ...d.speciesTalentChoices, [e.adresse]: e.options[0] } };
  const possedes = new Set(speciesTalentsAcquis(d, cat).map((r) => r.id));
  return tiragesDeTalentAFaire(d, cat).reduce((b, { adresse, table }, i) => {
    const { entries } = tableDeTalents(table, cat);
    const libres = entries.filter((e) => !e.spec && !possedes.has(e.id) && !poolDeSpecs(entreeDe('talents', e.id, cat)!, cat).length);
    return avecLeJetDuTalent(b, adresse, libres[rangs[i]].min);
  }, d);
}

describe.each([['4e', CAT_4E], ['5e', CAT_5E]] as const)('la Psychométrie contre un Talent tiré, création %s', (_edition, cat) => {
  it('l’échange pris, le héros a la Compétence à 5 et n’a pas le Talent cédé, les autres intacts ; rendu, tout revient', () => {
    const d = brouillonAuxJets(tire(cat), 'presentation', cat);
    const tires = speciesTalentRandomDrawn(d, cat).map((x) => x.ref.id);
    expect(tires.length).toBeGreaterThan(1);
    const offre = echange(d, cat)!;
    expect(offre.sujet).toMatchObject({ genre: 'echange', competence: { id: DON }, points: 5 });
    expect(offre.options.map((o) => [o.genre === 'nom' && o.nom, o.choisie, o.refus])[0]).toEqual([t('crea.vue.aucunEchange'), true, null]);
    expect(offre.options).toHaveLength(tires.length + 1);

    const cede = ceder(d, 2, cat);
    expect(etats(cede, cat)).toEqual(tires.map((_, i) => (i === 1 ? 'abandonne' : null)));
    expect(echange(cede, cat)!.options.map((o) => o.choisie)).toEqual(offre.options.map((_, i) => i === 2));
    expect(refusDuBrouillon(cede, cat)).toBeNull();
    const heros = (x: CreatorDraft) => { const h = buildHero(x, idsDeTest, 'don', cat); return { talents: h.talents.map((y) => y.talentId), don: h.skills.find((s) => s.id === DON)?.advances }; };
    const avant = heros(d);
    expect(avant.don).toBeUndefined();
    expect(heros(cede)).toEqual({ talents: avant.talents.filter((id) => id !== tires[1]), don: 5 });

    const rendu = ceder(cede, 0, cat);
    expect(heros(rendu)).toEqual(avant);
    expect(etats(rendu, cat)).toEqual(tires.map(() => null));
  });

  it('elle ne s’offre qu’une fois un Talent tombé, à un humain, hors du Devin qui l’a de sa carrière', () => {
    expect(echange(withCareer(withSpecies(newDraft(3, cat), HUMAIN), 'erudit'), cat), 'aucun Talent tombé').toBeUndefined();
    expect(echange(tire(cat, { carriere: 'devin' }), cat), 'le Devin').toBeUndefined();
    const autre = tire(cat, { espece: 'halflings' });
    expect([speciesTalentRandomDrawn(autre, cat).length > 0, echange(autre, cat)], 'une autre race qui tire des Talents').toEqual([true, undefined]);
    const devenuDevin = withCareer(ceder(tire(cat), 1, cat), 'devin');
    expect(etats(devenuDevin, cat), 'l’offre cessée, le Talent revient').not.toContain('abandonne');
  });

  it('les jets d’espèce vidés vident l’échange ; relancer le Talent cédé l’efface, un autre le laisse', () => {
    const cede = ceder(tire(cat), 1, cat);
    const [cedee, autre] = speciesTalentRandomDrawn(cede, cat).map((x) => x.adresse);
    expect(withSpecies(cede, 'nains', cat).talentsAbandonnes).toBeUndefined();
    expect(avecLeJetDuTalent(cede, cedee, 1).talentsAbandonnes).toEqual({});
    expect(avecLeJetDuTalent(cede, autre, 1).talentsAbandonnes).toEqual({ [DON]: { adresse: cedee, rang: 0 } });
  });

  it('des points d’Augure ferment l’échange, et un échange tenu refuse les points d’Augure (VDM 03 l.523)', () => {
    const augure = (d: CreatorDraft): CreatorDraft => ({ ...d, speciesPlus5: [{ id: 'augure' }, ...d.speciesPlus5.slice(1)] });
    const d = brouillonAuxJets(tire(cat), 'presentation', cat);
    const incompatible = { motif: 'incompatible', avec: { type: 'skill', id: 'augure' } };
    expect(echange(augure(d), cat)!.options.map((o) => o.refus)).toEqual(echange(d, cat)!.options.map((_, i) => (i ? incompatible : null)));
    const tenu = augure(ceder(d, 1, cat));
    for (const refus of [validateStep(tenu, 'skills', cat), refusDeLaPage(tenu, 'skills.talents', cat)]) expect(refus).toEqual({ motif: 'competencePrise', competence: { id: DON }, raison: incompatible });
  });
});

describe('les tirages voisins d’un Talent cédé, création 4e (LDB 05 l.484)', () => {
  const cat = CAT_4E;
  it('le double d’un Talent cédé n’est plus déjà possédé et n’offre plus sa relance ; il reste acquis', () => {
    const d = tire(cat, { rangs: [0, 0, 1, 2, 3] });
    const relances = (x: CreatorDraft) => page(x, cat).filter((r) => r.id.startsWith('relance/')).length;
    const [double] = speciesTalentRandomDrawn(d, cat);
    expect([etats(d, cat).slice(0, 2), relances(d)]).toEqual([[null, 'dejaPossede'], 1]);
    const cede = ceder(d, 1, cat);
    expect([etats(cede, cat).slice(0, 2), relances(cede)]).toEqual([['abandonne', null], 0]);
    expect(speciesTalentsAcquis(cede, cat).filter((r) => r.id === double.ref.id)).toHaveLength(1);
    const cedeLeDouble = ceder(d, 2, cat);
    expect([etats(cedeLeDouble, cat).slice(0, 2), relances(cedeLeDouble)]).toEqual([[null, 'abandonne'], 0]);
  });

  it('un Talent cédé n’attend plus son utilisation', () => {
    const base = withCareer(withSpecies(newDraft(3, cat), HUMAIN), 'erudit');
    const [{ adresse, table }] = tiragesDeTalentAFaire(base, cat);
    const jet = tableDeTalents(table, cat).entries.find((e) => tiragesSansUtilisation(avecLeJetDuTalent(base, adresse, e.min), cat).length)!.min;
    const d = avecLeJetDuTalent(base, adresse, jet);
    const cede = ceder(d, 1, cat);
    expect([tiragesSansUtilisation(cede, cat), page(cede, cat).some((r) => r.id === `utilisation/${adresse}`)]).toEqual([[], false]);
    expect(page(ceder(cede, 0, cat), cat).some((r) => r.id === `utilisation/${adresse}`)).toBe(true);
  });

  it('changer l’option « A ou B » qui portait le tirage cédé efface l’échange', () => {
    const base = withCareer(withSpecies(newDraft(3, cat), 'humains-middenland'), 'erudit');
    const e = speciesTalentChoiceEntries(base, cat).find((x) => x.options.some((o) => 'table' in o))!;
    const option = (d: CreatorDraft, table: boolean) => apresLeGeste(d, page(d, cat).find((r): r is Choix => r.genre === 'choix' && r.id === `option/${e.adresse}`)!.options[e.options.findIndex((o) => 'table' in o === table)].geste, cat);
    const surLaTable = option(base, true);
    const a = tiragesDeTalentAFaire(surLaTable, cat).find((x) => x.adresse.startsWith(e.adresse))!;
    const cede = ceder(avecLeJetDuTalent(surLaTable, a.adresse, 1), 1, cat);
    expect(cede.talentsAbandonnes).toEqual({ [DON]: { adresse: a.adresse, rang: 0 } });
    expect(option(cede, false).talentsAbandonnes).toEqual({});
  });

  it('changer l’option « A ou B » qui rendait un tirage doublon lui rend son premier jet : l’échange pris contre la relance ne tient plus', () => {
    const base = withCareer(withSpecies(newDraft(3, cat), HUMAIN), 'erudit');
    const [e] = speciesTalentChoiceEntries(base, cat);
    const option = (d: CreatorDraft, k: number) => apresLeGeste(d, page(d, cat).find((r): r is Choix => r.genre === 'choix' && r.id === `option/${e.adresse}`)!.options[k].geste, cat);
    const premiere = option(base, 0);
    const [{ adresse, table }] = tiragesDeTalentAFaire(premiere, cat);
    const { entries } = tableDeTalents(table, cat);
    const desOptions = e.options.flatMap((o) => ('id' in o ? [o.id] : []));
    const dansLOption = entries.find((x) => x.id === desOptions[0])!;
    const relance = entries.find((x) => !desOptions.includes(x.id) && !speciesTalentsAcquis(premiere, cat).some((r) => r.id === x.id))!;
    const cede = ceder(avecLeJetDuTalent(avecLeJetDuTalent(premiere, adresse, dansLOption.min), adresse, relance.min), 1, cat);
    expect(speciesTalentRandomDrawn(cede, cat).map((x) => [x.ref.id, x.rang, x.abandonne])).toEqual([[relance.id, 1, true]]);

    const change = option(cede, 1);
    expect(speciesTalentRandomDrawn(change, cat).map((x) => [x.ref.id, x.rang, x.abandonne])).toEqual([[dansLOption.id, 0, false]]);
    expect(echange(change, cat)!.options.map((o) => o.choisie)).toEqual([true, false]);
    const heros = buildHero(brouillonAuxJets(change, 'presentation', cat), idsDeTest, 'don', cat);
    expect([heros.talents.some((x) => x.talentId === dansLOption.id), heros.skills.some((x) => x.id === DON)]).toEqual([true, false]);
  });

  it('un Talent tiré deux fois au-delà de son Maxi ne se cède pas, ni le double ni l’original ; un autre se cède (LDB 10 l.18 ; VDM 03 l.600)', () => {
    let d = withCareer(withSpecies(newDraft(3, cat), HUMAIN), 'erudit');
    const [e] = speciesTalentChoiceEntries(d, cat);
    d = { ...d, speciesTalentChoices: { [e.adresse]: e.options[0] } };
    const [a, b, c] = tiragesDeTalentAFaire(d, cat);
    const jet = (id: string) => tableDeTalents(a.table, cat).entries.find((x) => x.id === id)!.min;
    const deux = avecLeJetDuTalent(avecLeJetDuTalent(d, a.adresse, jet('guerrier-ne')), c.adresse, jet('costaud'));
    const plein = brouillonAuxJets(avecLeJetDuTalent(deux, b.adresse, jet('guerrier-ne')), 'presentation', cat);
    const max = { motif: 'talentMax' };
    expect(etats(plein, cat)).toEqual([null, 'auMaxi', null]);
    for (const rang of [0, 1, 2, 3]) expect(echange(ceder(plein, rang, cat), cat)!.options.map((o) => o.refus), `échange ${rang} pris`).toEqual([null, max, max, null]);
    expect(refusDuBrouillon(ceder(plein, 3, cat), cat)).toBeNull();

    const avant = ceder(deux, 1, cat);
    expect(echange(avant, cat)!.options.map((o) => o.refus), 'avant le double').toEqual([null, null, null]);
    const tenu = brouillonAuxJets(avecLeJetDuTalent(avant, b.adresse, jet('guerrier-ne')), 'presentation', cat);
    for (const refus of [validateStep(tenu, 'skills', cat), refusDeLaPage(tenu, 'skills.talents', cat)]) expect(refus).toEqual({ motif: 'competencePrise', competence: { id: DON }, raison: max });
  });
});
