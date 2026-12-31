/**
 * LES DÉS DE LA DOTATION D'UN ENGAGÉ (#7589) : entré, un pré-tiré ou une fiche de créature joue à la porte un dé par
 * possession imprimée à quantité aux dés, puis un par d10 de sa Richesse de départ. Tenus par un siège, sa fenêtre les
 * montre ; par une compagnie de l'IA, ils tombent dans le geste. LDB 06 l.236, l.258-264 ; EDOC 145 l.376
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { refLabel } from '../data';
import { bourseOf } from '../engine/bourse';
import { gainDeStatut, toBrass } from '../engine/money';
import { makeRNG, rollDice } from '../engine/dice';
import { campOf } from '../engine/relations';
import { CONSCIENCE_PROFESSIONNELLE } from '../engine/gages';
import { statutTenu } from '../engine/social';
import type { Combatant } from '../engine/types';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { testScene } from '../scenes/scene.testkit';
import { effectifDeLaCompagnie } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { PRETIRE_DE_TEST, poserLesPretires } from './creation/pretireDeTest.testkit';
import { influencesLocally } from './netOwnership';
import { refusDeLancer, refusDeRenvoyer } from './compositionDuGroupe';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { Livre } from '../data/schemas/catalogue/composition';

const DE = { n: 1, sides: 10 };
/** Deux prétirés de fixture, chacun à deux possessions et à une Richesse imprimées aux dés. */
const [ANNA, BERT] = ['anna-de-fixture', 'bert-de-fixture'].map((id) => ({
  ...PRETIRE_DE_TEST, id, label: id, trappings: [{ id: 'dague' as const }, { id: 'chiffons' as const, count: { roll: DE } }, { id: 'calotte-de-cuir' as const, count: { roll: DE } }],
}));
const RICHESSE = { n: 4, sides: 10 };

const combien = (h: Combatant, trapping: string) => (h.items ?? []).filter((i) => i.trappingId === trapping).length;
/** Ce que les dés de la dotation ont donné à `h`. */
const recu = (h: Combatant) => ({ chiffons: combien(h, 'chiffons'), calottes: combien(h, 'calotte-de-cuir'), sous: toBrass(bourseOf(h)) });
/** Ce que la dotation de deux engagés donne quand leurs dés tombent sur la graine `graine`, l'un après l'autre. */
function temoin(graine: number) {
  const rng = makeRNG(graine);
  const un = () => ({ chiffons: rollDice(DE, rng), calottes: rollDice(DE, rng), sous: rollDice(RICHESSE, rng) });
  return { recus: [un(), un()], suivant: rng.int(1, 1_000_000) };
}
/** La même dotation quand le premier dé, posé à 10, ne consomme rien du tirage. */
function temoinApresUneFacePosee() {
  const rng = makeRNG(31);
  const un = (chiffons: number) => ({ chiffons, calottes: rollDice(DE, rng), sous: rollDice(RICHESSE, rng) });
  return [un(10), un(rollDice(DE, rng))];
}
const etapes = (banc: Banc) => (banc.getState().pendingCascade?.participants ?? []).map((e) => [e.actorId, e.de?.spec.n, e.de?.spec.sides]);
/** Un banc dont la partie offre les deux prétirés de fixture. */
const bancAuxPretires = (): Banc => {
  poserLesPretires([ANNA, BERT]);
  return ouvrirLeBanc();
};
const recruterLesDeux = (banc: Banc, compagnie?: string) => {
  seedBattleRng(31);
  for (const { id } of [ANNA, BERT]) banc.getState().recruterLeHeros({ pretire: id }, compagnie);
};

describe('la dotation d’un engagé se tire à la porte (#7589)', () => {
  it('deux recrues d’un siège : une fenêtre, leurs dés dans l’ordre des entrées, rien de donné avant qu’ils ne tombent', () => {
    const banc = bancAuxPretires();
    recruterLesDeux(banc);
    const desDe = (id: string) => Array.from({ length: 2 + RICHESSE.n }, () => [idDuPretire(id), 1, 10]);
    expect(etapes(banc)).toEqual([...desDe(ANNA.id), ...desDe(BERT.id)]);
    expect(banc.getState().pendingCascade!.participants.slice(0, 2).map((e) => e.label), 'le dé se dit à part').toEqual(['chiffons', 'calotte-de-cuir'].map((id) => refLabel('trappings', { id })));
    expect(banc.getState().party.map(recu)).toEqual([{ chiffons: 0, calottes: 0, sous: 0 }, { chiffons: 0, calottes: 0, sous: 0 }]);
    draineEtapes(banc.getState, 50);
    const { recus, suivant } = temoin(31);
    expect(banc.getState().party.map(recu)).toEqual(recus);
    expect(battleRng().int(1, 1_000_000), 'le tirage du jeu en est au même point').toBe(suivant);
  });

  it('deux recrues d’une compagnie de l’IA : aucune fenêtre, les mêmes dés, au même point du tirage', () => {
    const profil: ProfilDeCompagnie<Livre> = { effectif: 2, periode: 60, recompense: { bareme: 'seance/bonne' }, recrues: [{ fiche: { ref: BETE_DE_FIXTURE } }] };
    // Sans la Conscience professionnelle, dont l'escroc quitte sa compagnie. AA 74 l.186-206
    const catalogue = () => catalogueAvec(LIVRE_DE_LA_BETE, { regles: { [CONSCIENCE_PROFESSIONNELLE]: false } });
    const banc = ouvrirLeBanc({ catalogue: catalogue(), etat: { profilsDeCompagnie: { bande: profil } } });
    banc.getState().creerLaCompagnie('Bande', 'bande');
    const { id } = banc.getState().compagnies.find((c) => c.label === 'Bande')!;
    poserLesPretires([ANNA, BERT]);
    banc.recomposer(catalogue());
    recruterLesDeux(banc, id);
    expect(banc.getState().pendingCascade).toBeNull();
    const { recus, suivant } = temoin(31);
    expect(effectifDeLaCompagnie(banc.getState(), id).map(recu)).toEqual(recus);
    expect(battleRng().int(1, 1_000_000), 'le tirage du jeu en est au même point').toBe(suivant);
  });

  it('un dé posé fait la quantité et la somme, versée une seule fois, dite au journal', () => {
    const banc = bancAuxPretires();
    recruterLesDeux(banc);
    draineEtapes(banc.getState, 50, () => 3);
    expect(banc.getState().party.map(recu)).toEqual([{ chiffons: 3, calottes: 3, sous: 12 }, { chiffons: 3, calottes: 3, sous: 12 }]);
    const verses = banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' ? [[e.fait.cible, e.fait.valeur]] : []));
    expect(verses).toEqual([ANNA, BERT].map(({ id }) => [idDuPretire(id), 12]));
  });

  it('une fiche de créature à parcours joue les d10 de son Statut ; sans parcours, aucun', () => {
    const catalogue = catalogueAvec(LIVRE_DE_LA_BETE);
    const banc = ouvrirLeBanc({ catalogue });
    const { tier, standing } = statutTenu({ career: 'soldat', careerLevel: 2 }, catalogue);
    const { de, unite } = gainDeStatut(tier, standing);
    banc.getState().recruterLeHeros({ fiche: { ref: BETE_DE_FIXTURE } });
    expect([banc.getState().pendingCascade, toBrass(bourseOf(banc.getState().party[0]))]).toEqual([null, 0]);
    banc.getState().recruterLeHeros({ fiche: { ref: BETE_DE_FIXTURE, parcours: { carrieres: { soldat: 2 } } } });
    expect(draineEtapes(banc.getState, 50, () => 3)).toHaveLength(de.n);
    const verses = banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' ? [e.fait.valeur] : [])).filter(Boolean);
    expect(verses).toEqual([toBrass({ gold: 0, silver: 0, brass: 0, [unite]: 3 * de.n })]);
  });

  it('la bourse d’une créature à parcours est la somme de ses dés, une seule fois', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueAvec(LIVRE_DE_LA_BETE) });
    banc.getState().recruterLeHeros({ fiche: { ref: BETE_DE_FIXTURE, parcours: { carrieres: { soldat: 2 } } } });
    expect(toBrass(bourseOf(banc.getState().party[0]))).toBe(0);
    draineEtapes(banc.getState, 50, () => 3);
    const verses = banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' ? [Number(e.fait.valeur)] : []));
    expect(toBrass(bourseOf(banc.getState().party[0]))).toBe(verses.reduce((a, b) => a + b, 0));
  });

  it('la créature engagée est un héros du groupe : son camp, son siège et ses dés (#7589)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueAvec(LIVRE_DE_LA_BETE) });
    banc.getState().recruterLeHeros({ fiche: { ref: BETE_DE_FIXTURE, parcours: { carrieres: { soldat: 2 } } } });
    const [h] = banc.getState().party;
    expect([h.camp, campOf(h)]).toEqual(['groupe', 'groupe']);
    expect(banc.getState().pendingCascade?.participants[0].actorId).toBe(h.id);
    expect(influencesLocally(banc.getState(), h.id)).toBe(true);
  });

  it('un brouillon porte ses dés tombés : sa Richesse se verse sans étape', () => {
    const banc = ouvrirLeBanc();
    banc.getState().recruterLeHeros(engage('a'));
    expect([banc.getState().pendingCascade, toBrass(bourseOf(banc.getState().party[0])) > 0]).toEqual([null, true]);
  });

  it('tant qu’un dé attend, le groupe ne se lance pas et le héros ne se renvoie pas', () => {
    const banc = bancAuxPretires();
    recruterLesDeux(banc);
    const verdicts = () => [refusDeLancer(banc.getState()), refusDeRenvoyer(banc.getState(), idDuPretire(ANNA.id))];
    expect(verdicts()).toEqual([{ motif: 'mainTenue' }, { motif: 'mainTenue' }]);
    draineEtapes(banc.getState, 50);
    expect(verdicts()).toEqual([null, null]);
  });
});

describe('le lancement solde les dés d’un héros entré (#7589)', () => {
  it('la dotation d’un pré-tiré : ses dés tombent avant l’état neuf', () => {
    const banc = bancAuxPretires();
    recruterLesDeux(banc);
    banc.getState().jetLancer('cascadeTirage', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().lancerLaScene(testScene());
    expect(banc.getState().party.map(recu)).toEqual(temoin(31).recus);
    expect(banc.getState().pendingCascade?.participants.some((e) => e.actorId === idDuPretire(ANNA.id)) ?? false).toBe(false);
  });

  it('un dé déjà validé compte dans la dotation que le lancement solde', () => {
    const banc = bancAuxPretires();
    recruterLesDeux(banc);
    avanceEtapeCascade(banc.getState, () => 10);
    const temoins = temoinApresUneFacePosee();
    banc.getState().lancerLaScene(testScene());
    expect(banc.getState().party.map(recu)).toEqual(temoins);
  });
});

describe('les dés de la fiche d’une créature engagée (#7589)', () => {
  const MUTANT = { fiche: { ref: 'mutant' } } as const;
  const mutations = (h: Combatant) => (h.mutations ?? []).map((m) => m.id);
  const tirages = (banc: Banc) => banc.getState().journal.filter((e) => e.sorte === 'tirages');

  it('dés fixés éteints : tombés sur place, dits au journal', () => {
    const banc = ouvrirLeBanc();
    banc.getState().recruterLeHeros(MUTANT);
    expect([banc.getState().pendingCascade, banc.getState().party.length, tirages(banc).length]).toEqual([null, 1, 1]);
    expect(mutations(banc.getState().party[0])).toHaveLength(1);
  });

  it('allumés : la recrue attend ses dés, et la face posée fait sa mutation', () => {
    const temoin = ouvrirLeBanc();
    temoin.getState().recruterLeHeros(MUTANT);
    const [sansPose, id] = [mutations(temoin.getState().party[0]), temoin.getState().party[0].id];
    const banc = ouvrirLeBanc({ desFixes: true });
    banc.getState().recruterLeHeros(MUTANT);
    expect([banc.getState().party.length, banc.getState().pendingCascade?.participants[0].kind]).toEqual([0, 'naissance']);
    draineEtapes(banc.getState, 50, (e) => (e.kind === 'naissance' ? (e.de!.forcedRoll === 1 ? 2 : 1) : undefined));
    expect(banc.getState().party.map((h) => h.id)).toEqual([id]);
    expect(mutations(banc.getState().party[0])).not.toEqual(sansPose);
  });

  /** Ce que donne `MUTANT` levé par une compagnie de l'IA, dés fixés allumés, sous un groupe anéanti ou non. */
  const leveParLIA = (partyWiped: boolean) => {
    const profil: ProfilDeCompagnie<Livre> = { effectif: 2, periode: 60, recompense: { bareme: 'seance/bonne' }, recrues: [{ fiche: { ref: 'mutant' } }] };
    const banc = ouvrirLeBanc({ desFixes: true, etat: { profilsDeCompagnie: { bande: profil } } });
    banc.getState().creerLaCompagnie('Bande', 'bande');
    const { id } = banc.getState().compagnies.find((c) => c.label === 'Bande')!;
    banc.setState({ partyWiped });
    banc.getState().recruterLeHeros(MUTANT, id);
    return [banc.getState().pendingCascade, effectifDeLaCompagnie(banc.getState(), id).length, tirages(banc).length];
  };

  it('levée par une compagnie de l’IA : aucune fenêtre, dés fixés allumés, et ses dés au journal', () => {
    expect(leveParLIA(false)).toEqual([null, 1, 1]);
  });

  it('levée par une compagnie de l’IA sous un groupe déjà anéanti : elle entre de même (MyEdO/game#5215)', () => {
    expect(leveParLIA(true)).toEqual([null, 1, 1]);
  });
});
