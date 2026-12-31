/** Les runes naines aux karaks de Chroniques (MyEdO/game#7464) : un maître qui enseigne sans salaire, l'Enclume du Destin à la
 *  scène du lieu, la forge qui n'y doit rien, et le chef de la garnison seul armé de runes. DPG 26 l.41-43 ; DPG 32 l.77 ; DPG 33 l.7, l.37 ; LSS 23 l.17-29 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { avecLaPosition } from '../../../src/noyau/compagnies';
import { outiller, pratiquer, tirerSansEffet, activiteOuverte, issueDActivite, idDeLActivite } from '../../../src/noyau/interlude.testkit';
import { offresDInterlude, refusDePrendreLOffre } from '../../../src/noyau/lieuFlow';
import { spawnEnemy } from '../../../src/noyau/monde/spawn';
import { sourceSansDe } from '../../../src/noyau/rollSeam';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { paquetDuJeu } from '../../../src/noyau';
import { cleDuTalentAApprendre } from '../../../src/engine/apprentissage';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { createHero } from '../../../src/engine/character';
import { itemFromTrappingById } from '../../../src/engine/items/gabarit';
import { etablissementDeTest, lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { fromBrass, toBrass } from '../../../src/engine/money';
import { drFixe, verdictFixe } from '../../../src/engine/tests.testkit';
import type { Combatant } from '../../../src/engine/types';
import { projeter } from '../../../hotes/texte/vue';
import { boutonsDuVerbe } from '../../../src/hote/ecran.testkit';
import { chroniques, contenu } from '../contenu';

const KARAKS = [['karak-azgaraz'], ['karak-ziflin']] as const;
const [FORGE, MAITRE] = [etablissementDeTest('forgeron'), 'maitre-des-runes'];
const [TALENT, DECOUPE, TRANCHANT] = ['magie-des-runes', 'rune-de-decoupe', 'rune-de-tranchant'];

const heros = (speciesId: string, careerId: string, label: string): Combatant =>
  withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId, careerId, label, seed: 7464, careerTalent: careerId === 'forgeron-des-runes' ? { id: 'infatigable' } : undefined }), xp: 5000 }, fromBrass(20_000), idsDeTest);
/** Un Forgeron des runes nain, outillé, une épée au sac. */
const graveur = (): Combatant => {
  const h = outiller(heros('nains', 'forgeron-des-runes', 'Graveur'), 'outils', 'forgeron');
  return { ...h, items: [...h.items!, itemFromTrappingById('epee', idsDeTest)!] };
};

/** Le groupe `party`, mené par un humain, aux achats d'un interlude au lieu `lieu`, seule compagnie de la carte. */
function auxAchats(lieu: string, party: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  banc.actions.fixerLeGroupe([heros('humains-reiklander', 'soldat', 'Meneur'), ...party]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(chroniques))).toBeNull();
  banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id === s.compagnieDuGroupe) }));
  banc.setState((s) => ({ ...avecLaPosition(s, { lieu: lieuDeTest(lieu) }), screen: 'interlude' }));
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  expect(banc.getState().interlude!.phase).toBe('achats');
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[1];
const offert = (banc: Banc) => offresDInterlude(banc.getState()).filter((o) => o.offre.id === MAITRE).length;
/** Le graveur apprend la rune de découpe, et ce que le tuteur lui a coûté. */
function apprendre(banc: Banc): number {
  banc.actions.fenetreValider('interlude');
  const avant = toBrass(bourseOf(lui(banc)));
  pratiquer(banc.getState, lui(banc).id, 'learn', { talentId: cleDuTalentAApprendre({ id: TALENT, spec: DECOUPE }), tuteur: 5 });
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 10, success: verdictFixe(true), sl: drFixe(1) }));
  banc.actions.jetValider('cascade');
  draineCascade(banc.getState);
  expect(lui(banc).talents).toContainEqual({ talentId: TALENT, spec: DECOUPE, times: 1 });
  return avant - toBrass(bourseOf(lui(banc)));
}
/** Ce que l'Enclume du Destin donne à la première séance de la gravure de Découpe, engagée sur l'épée du graveur. */
function enclume(banc: Banc): number[] {
  const epee = lui(banc).items!.find((i) => i.trappingId === 'epee')!;
  pratiquer(banc.getState, lui(banc).id, 'graver-une-rune', { itemUid: epee.uid, qualites: [DECOUPE] });
  pratiquer(banc.getState, lui(banc).id, 'graver-une-rune');
  return activiteOuverte(banc.getState())!.mods.filter((m) => m.ref?.id === 'enclume-du-destin').map((m) => m.value);
}

/** Les Faveurs dues du graveur, leur niveau et leur créancier. */
const dues = (banc: Banc) => (banc.getState().favors ?? []).filter((f) => f.heroId === lui(banc).id && f.sens === 'due').map((f) => [f.niveau, f.owedTo]);
/** Le graveur a composé sa gravure : ce que lui dit de s'engager la page, puis l'hôte texte. */
function annonce(banc: Banc): (string | undefined)[] {
  const { id, items } = lui(banc);
  const choisir = (axe: 'activite' | 'objet' | 'ajouterLaQualite', valeur: string) => banc.actions.fenetreChoisir('interlude', axe, valeur, id);
  choisir('activite', 'graver-une-rune');
  choisir('objet', items!.find((i) => i.trappingId === 'epee')!.uid);
  choisir('ajouterLaQualite', DECOUPE);
  const s = banc.getState();
  const page = boutonsDuVerbe(s, 'fenetreChoisir').find(({ jeu }) => 'args' in jeu && jeu.args[1] === 'pratiquer' && jeu.args[3] === id);
  return [page?.libelle, projeter(s, 0, 0).fenetre?.choixNommes?.find((c) => c.key === `${id} · pratiquer true`)?.label];
}

describe('les runes aux karaks de Chroniques (MyEdO/game#7464)', () => {
  it.each(KARAKS)('à %s, le maître instruit sans salaire le nain d’un meneur humain, qui grave ensuite à l’Enclume, à +20, sans rien devoir', (lieu) => {
    const banc = auxAchats(lieu, [graveur()]);
    expect(offert(banc)).toBe(1);
    banc.actions.prendreLOffre(FORGE, MAITRE);
    draineCascade(banc.getState);
    expect(apprendre(banc)).toBe(0);
    expect(annonce(banc)).toEqual(['Entreprendre', 'Entreprendre']);
    expect(enclume(banc)).toEqual([20]);
    expect(dues(banc)).toEqual([]);
  }, 60_000);

  it('à Altdorf, ni maître ni Enclume : le tuteur se paie et la gravure se fait sans bonus, contre une Faveur Mineure annoncée', () => {
    const banc = auxAchats('altdorf', [graveur()]);
    expect(offert(banc)).toBe(0);
    expect(apprendre(banc)).toBeGreaterThan(0);
    expect(annonce(banc)).toEqual(['Entreprendre · Faveur Mineure due', 'Entreprendre · Faveur Mineure due']);
    expect(dues(banc), 'rien avant l’engagement').toEqual([]);
    expect(enclume(banc)).toEqual([]);
    expect(dues(banc)).toEqual([['mineure', 'Notable d’Altdorf']]);
  }, 60_000);

  it.each([['un humain qui saurait graver', 'humains-reiklander', true], ['un nain qui ne grave pas', 'nains', false]] as const)('le maître n’instruit pas %s', (_, espece, grave) => {
    const h = heros(espece, 'soldat', 'Autre');
    const skills = [...h.skills, ...(grave ? [{ id: 'forgeage-de-runes', characteristic: 'dexterite' as const, advances: 5 }] : [])];
    expect(refusDePrendreLOffre(auxAchats('karak-azgaraz', [{ ...h, skills }]).getState(), FORGE, MAITRE)).not.toBeNull();
  }, 60_000);

  it('dans les garnisons des karaks, le chef seul porte une arme à runes, en main', () => {
    const { places } = paquetDuJeu(chroniques).worldMap!;
    const { catalogue } = ouvrirLeBanc({}).getState();
    const runes = (id: string) => spawnEnemy({ ref: id } as never, id, undefined, sourceSansDe, undefined, catalogue).weapons.flatMap((w) => w.qualities ?? []).map((q) => q.id).filter((q) => q.startsWith('rune-'));
    for (const [lieu] of KARAKS) {
      const { chefs, effectif } = places.find((p) => p.id === lieu)!;
      expect(runes(chefs!.garnison!.id), lieu).toEqual([DECOUPE, TRANCHANT]);
      const autres = [chefs!.milice!.id, ...Object.values(effectif!).flatMap((rang) => rang.map((p) => p.id))];
      expect(autres.flatMap(runes), lieu).toEqual([]);
    }
  }, 60_000);
});
