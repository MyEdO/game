/**
 * La Haute Magie au catalogue du jeu : apprentissage, prix, Focalisation, Surincantation, surmenage, Marque, petits sorts
 * elfiques. HEPG 35 l.17-57 ; HEPG 36 ; HEPG 37 l.59-103 ; HEPG 38 l.5-45 ; HEPG 39 l.5-17 ; HEPG 41 l.21 ; Lustria 53 l.136 ; #7492
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { aiOvercastPlan } from './combat/incantation';
import { runCombatFlow } from './combat/triggeredTest';
import { risquerLeSurmenage } from './surmenage';
import { purgeClockEffects } from './entretien/horloge';
import { refusDAcquerirLeTalent, refusDAugmentation } from './depenseDePx';
import { marquesDuCombattant } from './marquesDesEtats';
import { arcaneDomainGate } from '../engine/careerSlots';
import { combattantDeTest, FICHE_DE_TEST, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { domainWindDR } from '../engine/domainAttributes';
import { domaineDuLancement, domainesDuLancement, eligibleTalent, focalisationDuDomaine, spellCost } from '../engine/grimoire';
import { castOvercastSurplus, soutenuPartners } from '../engine/testDeMagie';
import { castBlockedBy, prendUnComposant } from '../engine/canauxDeMagie';
import { type CastResult } from '../engine/magic';
import { rollMiscast } from '../engine/miscast';
import { incomingTestLines } from '../engine/ops/passifs';
import { franchiseDuSurmenage, surmenageEncouru } from '../engine/surmenage';
import { drFixe } from '../engine/tests.testkit';
import { sujetEmploye } from '../engine/skills';
import { arcanes, focalisation } from '../engine/plusieursDomaines.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { SpellData } from '../data';
import type { Combatant } from '../engine/types';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';

const VENTS = ['feu', 'cieux', 'metal', 'bete', 'vie', 'lumiere', 'mort', 'ombres'];
const HAUTE = 'haute-magie';
const DEFORGEAGE = 'deforgeage-arcanique';
const ELFIQUES = ['benir-une-fleche', 'apaiser', 'oter-la-salete', 'reveler-la-magie'];

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const sort = (id: string) => garanti(entreeDe('spells', id, cat()), id, 'sort du jeu') as SpellData;
beforeEach(() => { banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true }); });

/** Hallor : haut elfe, Bonus de Force Mentale 8, Haute Magie de niveau 2. HEPG 39 l.17 */
const hallor = (champs: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id: 'w', label: 'Hallor', camp: 'groupe', species: 'hauts-elfes', groups: ['elfe'], characteristics: { 'force-mentale': 80, intelligence: 40, sociabilite: 40 },
  talents: [...arcanes(...VENTS), { talentId: HAUTE, times: 2 }], skills: [focalisation(HAUTE, 10), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }],
  spells: [DEFORGEAGE], fortune: 1, fate: 1, ...champs,
});
const w = () => (g().battle?.combatants ?? g().party).find((c) => c.id === 'w')!;
const etape = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];

describe('surmenage magique (HEPG 39 l.13-17)', () => {
  /** Hallor dépense `dr` hors combat ; le d100 tombe sur `de`, le rachat est `choix`. */
  function surmener(dr: number, de: number, choix = 'non', champs: SurchargeDeCombattant = {}) {
    banc.setState({ party: [hallor(champs)] });
    risquerLeSurmenage(banc.setState, w(), sort(DEFORGEAGE), dr, cat());
    const vues = draineEtapes(g, 10, (s) => (s.kind === 'surmenage' ? de : undefined), () => choix);
    return vues.map((v) => v.kind);
  }
  const bloque = () => castBlockedBy(w(), 'langue', cat()) !== null;
  /** Porte l'horloge à la minute `a`, ses échéances purgées. */
  const entretenirA = (a: number) => { banc.setState({ gameTime: a }); purgeClockEffects(g, banc.setState); };

  it('11 DR au Bonus 8 : 3 % ; 02 donne deux jours', () => {
    banc.setState({ party: [hallor()] });
    risquerLeSurmenage(banc.setState, w(), sort(DEFORGEAGE), 11, cat());
    expect(etape()).toMatchObject({ kind: 'surmenage', meta: { domaineDuSurmenage: HAUTE, chanceDeSurmenage: 3 } });
    avanceEtapeCascade(g, () => 2);
    draineEtapes(g, 5, undefined, () => 'non');
    const depart = g().gameTime;
    expect([0, 2 * MINUTES_PER_DAY - 1, 2 * MINUTES_PER_DAY].map((minutes) => { entretenirA(depart + minutes); return bloque(); })).toEqual([true, true, false]);
  });

  it('au-dessus de la chance, rien ; dans la franchise, aucun dé', () => {
    expect([surmener(11, 4), bloque()]).toEqual([['surmenage'], false]);
    expect([surmener(8, 1), bloque()]).toEqual([[], false]);
  });

  it('un point de Chance écarte le surmenage, hors combat', () => {
    expect(surmener(11, 2, 'oui')).toEqual(['surmenage', 'choixDeclenche']);
    expect([bloque(), w().fortune, w().fate]).toEqual([false, 0, 1]);
  });

  it('un double est définitif ; seul le Destin le rachète, et la réserve de Chance le suit (LDB 17 l.7)', () => {
    surmener(30, 11);
    expect(bloque()).toBe(true);
    entretenirA(g().gameTime + 4000 * MINUTES_PER_DAY);
    expect(bloque()).toBe(true);
    surmener(30, 11, 'oui');
    expect([bloque(), w().fortune, w().fate]).toEqual([false, 0, 0]);
  });

  it('sans Chance, le rachat ne se paie pas', () => {
    surmener(11, 2, 'oui', { fortune: 0 });
    expect(etape()?.kind).toBe('choixDeclenche');
    draineEtapes(g, 5, undefined, () => 'non');
    expect(bloque()).toBe(true);
  });

  it('un Slann n’y est pas soumis, ni un Sort d’un autre Domaine', () => {
    expect([surmener(40, 1, 'non', { groups: ['hommes-lezards'], species: undefined }), bloque()]).toEqual([[], false]);
    expect([franchiseDuSurmenage(hallor(), HAUTE, cat()), franchiseDuSurmenage(hallor(), 'feu', cat()), surmenageEncouru(hallor(), 'feu', cat())]).toEqual([8, Infinity, undefined]);
  });

  it('le moteur borne ses dépenses à la franchise', () => {
    const lanceur = (groups: string[]) => hallor({ groups, species: undefined, camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, pos: { x: 0, y: 0 }, characteristics: { 'force-mentale': 20, intelligence: 40 } });
    const cibles = [1, 2, 3, 4].map((x) => combattantDeTest({ id: `h${x}`, label: `H${x}`, camp: 'groupe', pos: { x, y: 0 }, armour: { tete: 6, brasG: 6, brasD: 6, corps: 6, jambeG: 6, jambeD: 6 } }));
    const res: CastResult = { cast: true, sl: drFixe(17), niRequired: 9, roll: 1, target: 95, isCritical: false, isFumble: false };
    const cible = (groups: string[]) => aiOvercastPlan(null, lanceur(groups), { targetId: 'h1' }, { ...sort(DEFORGEAGE), surincantation: undefined }, res, cibles, undefined, undefined, cat()).overcast?.targets;
    expect([cible(['hommes-lezards']), cible(['elfe'])]).toEqual([3, 1]);
  });
});

describe('Marque arcanique d’un Sort de Haute Magie (HEPG 41 l.21)', () => {
  it('l’elfe subit 1d10 jours de surmenage à sa place, rachetés de même ; un Slann, la table', () => {
    const issue = (c: Combatant) => rollMiscast('mineure', 0, HAUTE, { tableId: 'miscast-mineure-vdm', roll: 88 }, cat(), surmenageEncouru(c, HAUTE, cat()));
    const marque = garanti(issue(hallor()).testFlow, HAUTE, 'surmenage de la Marque');
    expect(issue(hallor({ groups: ['hommes-lezards'], species: undefined })).testFlow).toBeUndefined();
    const jouer = (choix: string) => {
      banc.setState({ party: [hallor()] });
      runCombatFlow({ get: g, set: banc.setState, target: w(), caster: w(), label: 'Marque' }, marque);
      draineEtapes(g, 5, undefined, () => choix);
      return w();
    };
    const jours = (jouer('non').castPenalties![0].untilTime! - g().gameTime) / (24 * 60);
    expect(jours).toBeGreaterThanOrEqual(1);
    expect(jours).toBeLessThanOrEqual(10);
    expect([jouer('oui').castPenalties ?? [], w().fortune]).toEqual([[], 0]);
  });
});

describe('Talents et prix', () => {
  it('Béni d’Isha refuse en nommant chaque condition manquante (HEPG 35 l.37-57)', () => {
    const profane = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', species: 'humains-reiklander', groups: ['humain'], characteristics: { 'force-mentale': 40 } });
    const refus = refusDAcquerirLeTalent(profane, 'beni-d-isha', undefined, cat());
    expect(refus).toMatchObject({ motif: 'progressionRefusee', raison: { motif: 'conditionsManquantes' } });
    const manque = (refus as { raison: { manque: { kind: string; spec?: string }[] } }).raison.manque;
    expect(manque).toHaveLength(5 + 3 * VENTS.length);
    const presque = { ...profane, groups: ['elfe'], characteristics: { ...profane.characteristics, 'force-mentale': 80 }, skills: VENTS.map((v) => focalisation(v, v === 'feu' ? 9 : 10)), talents: [...arcanes(...VENTS), { talentId: 'magie-mineure', times: 1 }], spells: ELFIQUES } as Combatant;
    const reste = (refusDAcquerirLeTalent(presque, 'beni-d-isha', undefined, cat()) as unknown as { raison: { manque: { kind: string; spec?: string }[] } }).raison.manque;
    expect(reste.map((c) => c.kind)).toEqual(['career', 'skill', ...VENTS.map(() => 'sorts')]);
    expect(reste[1]).toMatchObject({ spec: 'feu', advances: 10 });
  });

  it('Haute Magie : 200 puis 400 PX ; un Sort d’Arcane reste à 100 (HEPG 38 l.23-31 ; LDB 10 l.679)', () => {
    const mage = hallor({ characteristics: { intelligence: 10, 'force-mentale': 80 }, spells: [] });
    expect(spellCost(mage, sort('apotheose'), cat())).toBe(200);
    expect(spellCost({ ...mage, spells: [DEFORGEAGE] }, sort('apotheose'), cat())).toBe(200);
    expect(spellCost({ ...mage, spells: [DEFORGEAGE, 'drain-de-magie'] }, sort('apotheose'), cat())).toBe(400);
    const humain = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', species: 'humains-reiklander', characteristics: { intelligence: 30 }, talents: arcanes('feu') });
    expect(spellCost(humain, sort('carreau'), cat())).toBe(100);
  });

  it('la Focalisation de Qhaysh ne dépasse pas la plus faible des huit (HEPG 38 l.9)', () => {
    const mage = hallor({ xp: 9999, skills: [...VENTS.map((v) => focalisation(v, v === 'mort' ? 11 : 20)), focalisation(HAUTE, 10)] });
    const achat = (c: Combatant) => refusDAugmentation(g(), c, { kind: 'competence', competence: { id: 'focalisation', spec: HAUTE } }, true);
    expect(achat({ ...mage, skills: mage.skills.map((s) => (s.spec === HAUTE ? { ...s, advances: 11 } : s)) } as Combatant)).toMatchObject({ raison: { motif: 'plafondDeFocalisation', domaine: { id: 'mort' }, augmentations: 11 } });
    expect(achat(mage)).toBeNull();
  });

  it('un Domaine de plus : 10 et 4 au Mage, 20 et 8 à un autre haut elfe (HEPG 35 l.23)', () => {
    const elfe = (career: string) => hallor({ career, talents: arcanes('feu'), skills: [focalisation('feu', 10)], spells: ['cauteriser'] });
    const refus = (career: string) => arcaneDomainGate(elfe(career), 'cieux', cat());
    expect([refus('mage'), refus('sorcier')]).toMatchObject([{ reason: { motif: 'prevDomain', augmentations: 10, sorts: 4 } }, { reason: { motif: 'prevDomain', augmentations: 20, sorts: 8 } }]);
  });

  it('les Sorts des seuls Slann ne s’ouvrent pas à un elfe (Lustria 53 l.136)', () => {
    expect([eligibleTalent(hallor(), sort('apotheose'), cat())?.kind, eligibleTalent(hallor(), sort('ligne-tellurique'), cat())]).toEqual(['arcane', undefined]);
    expect(eligibleTalent(hallor({ groups: ['hommes-lezards'], species: undefined }), sort('ligne-tellurique'), cat())?.kind).toBe('arcane');
  });
});

describe('incantation et Focalisation', () => {
  it('le Domaine d’un lancement tient après un Talent de plus (HEPG 35 l.29)', () => {
    const avant = hallor({ talents: arcanes('feu', 'cieux'), spells: ['masquer-l-esprit'] });
    const apres = { ...avant, talents: [...avant.talents, { talentId: HAUTE, times: 1 }] } as Combatant;
    expect(domaineDuLancement(hallor(), sort(DEFORGEAGE), cat())).toBe(HAUTE);
    const choc = sort('carreau');
    expect(domainesDuLancement(apres, choc, cat())).toEqual(domainesDuLancement(avant, choc, cat()));
  });

  it('une dissipation se soutient par tout Domaine partagé, pas par le seul premier (LDB 46 l.165 ; HEPG 35 l.23)', () => {
    const lanceur = (id: string, ...domaines: string[]) => hallor({ id, talents: arcanes(...domaines) });
    const [seul, autre] = [lanceur('b', 'cieux', 'vie'), lanceur('c', 'mort')];
    expect(soutenuPartners(lanceur('a', 'feu', 'vie'), [seul, autre], cat()).map((c) => c.id)).toEqual(['b']);
  });

  it('le niveau du Talent s’ajoute au surplus d’un Sort lancé (HEPG 38 l.21)', () => {
    const res = { cast: true, sl: 12, niRequired: 9, isCritical: false, isFumble: false } as unknown as CastResult;
    const surplus = (r: CastResult) => castOvercastSurplus(sort('cauteriser'), r, undefined, hallor(), cat());
    expect([surplus(res), surplus({ ...res, surplusDuTalent: 2 })]).toEqual([3, 5]);
  });

  it('aucun composant ne protège la Haute Magie (HEPG 39 l.7)', () => {
    expect([prendUnComposant(sort(DEFORGEAGE), cat()), prendUnComposant(sort('cauteriser'), cat())]).toEqual([false, true]);
  });

  it('un profil à seule Focalisation (Qhaysh) canalise tout Vent (HEPG 38 l.11)', () => {
    const pnj = hallor({ skills: [focalisation(HAUTE, 30)] });
    expect(VENTS.map((v) => focalisationDuDomaine(pnj, v, cat())?.spec)).toEqual(VENTS.map(() => HAUTE));
    expect(focalisationDuDomaine({ ...pnj, skills: [focalisation('feu', 30)] }, 'cieux', cat())).toBeUndefined();
  });

  it('les Vents affaiblis : −1 DR dès deux, −2 dès cinq, à la seule Focalisation (HEPG 38 l.7)', () => {
    const dr = (test: 'focalisation' | 'incantation', ...circonstances: NonNullable<Parameters<typeof domainWindDR>[2]>) => domainWindDR({ domain: { id: HAUTE } }, test, circonstances, cat());
    const RARES = ['milieu-sec', 'ville', 'lieu-sans-mort', 'voyage-vers-equateur', 'brise-legere'] as const;
    expect(dr('focalisation'), 'Hysh seul').toBe(0);
    expect([dr('focalisation', 'ville'), dr('focalisation', ...RARES)]).toEqual([-1, -2]);
    expect([dr('incantation', ...RARES), dr('focalisation', 'tour', 'metaux-abondants')]).toEqual([0, 1]);
  });
});

describe('petits sorts elfiques et Sorts à deux Vents (HEPG 36 ; HEPG 37)', () => {
  /** Hallor lance `id` sur `cible`, l'incantation réussie, le Test du lanceur au dé `de`. */
  function lancer(id: string, cible: SurchargeDeCombattant, de: number, choix = 'non') {
    banc.setState({ party: [hallor({ spells: [id], talents: [...arcanes(...VENTS), { talentId: 'magie-mineure', times: 1 }] }), combattantDeTest({ id: 'cible', label: 'Cible', camp: 'groupe', ...cible })] });
    g().incanterLeSort('w', id, 'cible');
    jeterLIncantation(g());
    const pc = incantationEnCours(g())!;
    reglerLIncantation(banc.setState, { result: { ...pc.result!, cast: true, sl: drFixe(0), isCritical: false, isFumble: false } });
    g().jetValider('cascade');
    const vues = draineEtapes(g, 20, (s) => (s.kind === 'testDeclenche' ? de : undefined), () => choix);
    return { vues, cible: () => g().party.find((c) => c.id === 'cible')!, lanceur: w };
  }
  const EFFRAYE: SurchargeDeCombattant = { psychState: [{ type: 'frenesie', active: true }] as never };

  it('Apaiser : le lanceur jette le Test, la cible perd sa Frénésie (HEPG 36 l.29)', () => {
    const reussi = lancer('apaiser', EFFRAYE, 1);
    expect(reussi.vues.filter((v) => v.kind === 'testDeclenche').map((v) => v.actorId)).toEqual(['w']);
    expect(reussi.cible().psychState ?? []).toEqual([]);
    expect(lancer('apaiser', EFFRAYE, 99).cible().psychState).toHaveLength(1);
  });

  it('Purifier le corps : le Test de Résistance du lanceur, puis le poison ou la maladie (HEPG 37 l.87)', () => {
    const POISON: SurchargeDeCombattant = { conditions: [{ id: 'empoisonne', value: 2 }] as never };
    expect(lancer('purifier-le-corps', POISON, 1, 'poison').cible().conditions.map((c) => c.id), 'guéri du Poison, Exténué (LDB 16 l.78)').toEqual(['extenue']);
    expect(lancer('purifier-le-corps', POISON, 99, 'poison').cible().conditions.map((c) => c.id)).toEqual(['empoisonne']);
  });

  it('Masquer l’esprit : −30 à l’Intuition, et aux seuls Sorts qui lisent les pensées (HEPG 37 l.71)', () => {
    const cible = lancer('masquer-l-esprit', {}, 1).cible();
    expect(incomingTestLines(cible, { skill: { id: 'intuition' } }, undefined, cat()).surLaCible.map((l) => l.value)).toEqual([-30]);
    expect(cible.activeEffects?.flatMap((e) => (e.castWard ? [[e.castWard.mod, !!e.castWard.sorts?.length]] : []))).toEqual([[-30, true]]);
  });

  it('Parler aux animaux : le Charme dresse la seule cible, pour le seul lanceur (HEPG 37 l.101)', () => {
    const { cible, lanceur } = lancer('parler-aux-animaux', {}, 1);
    const dresser = (c: Combatant, adversaire?: Combatant) => sujetEmploye(c, { skill: { id: 'emprise-sur-les-animaux' }, adversaire }, cat()).skill?.id;
    const charmeur = (c: Combatant) => ({ ...c, skills: [...c.skills, { id: 'charme', characteristic: 'sociabilite', advances: 60 }] }) as Combatant;
    expect([dresser(charmeur(lanceur()), cible()), dresser(charmeur(lanceur())), dresser(charmeur(cible()), cible())]).toEqual(['charme', 'emprise-sur-les-animaux', 'emprise-sur-les-animaux']);
  });

  it('la marque d’un effet durable garde la couleur du Domaine où le Sort fut lancé (HEPG 35 l.29)', () => {
    const effet = (domaine: string) => ({ label: 'x', bonus: 0, duration: { scale: 'permanent' as const }, source: { kind: 'sort' as const, id: 'masquer-l-esprit' }, spell: { spellId: 'masquer-l-esprit', ni: 4, casterId: 'w', label: 'x', domaine } });
    const couleur = (domaine: string) => marquesDuCombattant(hallor({ activeEffects: [effet(domaine)] as never }), null, () => hallor(), cat())[0].couleur;
    expect([couleur('mort'), couleur('ombres')]).toEqual([entreeDe('domains', 'mort', cat())!.couleur, entreeDe('domains', 'ombres', cat())!.couleur]);
  });
});
