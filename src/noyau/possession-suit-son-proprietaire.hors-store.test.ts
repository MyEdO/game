/**
 * Une possession qui suit son propriétaire (`avec-son-proprietaire`) voyage avec la compagnie de sa place
 * (`compagnieDeLaPossession`, `porteurLocalise`) : celle d'un réserviste d'une autre compagnie n'est pas « ici ».
 * MyEdO/game#5474
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { ciblesDEmbarquement, refusDAcces } from './possessionsFlow';
import { betesHorsRencontre } from './monde/combatants';
import { porteurLocalise } from './monde/carrier';
import { refusDePoser } from './objetsAuSol';
import { itemFromTrappingById } from '../engine/items';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { possessionLabel, type PossessionInput } from '../engine/possession';
import { t } from '../i18n';
import { testScene } from '../scenes/test-fixture';

const AVEC = { kind: 'avec-son-proprietaire' } as const;
const bete = (ownerId: string, id: string): PossessionInput => ({ ownerId, nature: 'bete', ref: { id }, location: AVEC, items: [] });
const barge = (ownerId: string): PossessionInput => ({
  ownerId, nature: 'navire', vehicleId: 'barge-fluviale', location: AVEC, items: [],
  naval: { morale: { score: 0, lastMoraleWeek: 0, factors: [] } },
} as unknown as PossessionInput);

/** Un engagé `g` au groupe, un réserviste `r` de la compagnie « Candidats » ; `g` a un cheval et une dague, `r` une
 *  mule qui porte une corde, et une barge. */
function bancDeDeuxCompagnies() {
  const banc = ouvrirLeBanc({ etat: { tientUneReserve: true } });
  banc.getState().creerLaCompagnie('Candidats');
  const candidats = banc.getState().compagnies.find((c) => c.id !== banc.getState().compagnieDuGroupe)!.id;
  banc.getState().recruterLeHeros(engage('g'));
  banc.getState().recruterLeHeros(engage('r'), candidats);
  banc.actions.lancerLaScene(testScene());
  const cheval = banc.actions.ajouterLaPossession(bete('g', 'cheval'));
  const mule = banc.actions.ajouterLaPossession({ ...bete('r', 'mule'), items: [itemFromTrappingById('corde', idsDeTest)!] });
  const navire = banc.actions.ajouterLaPossession(barge('r'));
  const dague = itemFromTrappingById('dague', idsDeTest)!;
  banc.actions.ajouterLaPossession({ ...bete('g', 'poney'), items: [dague] });
  return { banc, candidats, cheval, mule, navire, dague };
}

const possession = (banc: ReturnType<typeof ouvrirLeBanc>, uid: string) => banc.getState().possessions.find((p) => p.uid === uid)!;

describe('une possession suit la compagnie de son propriétaire (MyEdO/game#5474)', () => {
  it('la mule d’un réserviste de « Candidats » n’est pas ici : ni accessible, ni destinataire, ni bête hors rencontre, ni posable au sol', () => {
    const { banc, cheval, mule, dague } = bancDeDeuxCompagnies();
    const s = banc.getState();
    const laMule = possession(banc, mule);
    expect(refusDAcces(s, possession(banc, cheval))).toBeNull();
    expect(refusDAcces(s, laMule)).toBe(t('pos.ailleurs', { chose: possessionLabel(laMule) }));
    const poney = s.possessions.find((p) => p.items.some((i) => i.uid === dague.uid))!.uid;
    const cibles = gestesDeLObjet(s, poney, dague.uid)!.donner!.choix.map(({ cible }) => (cible.kind === 'heros' ? cible.hero.id : cible.possession.uid));
    expect(cibles).toEqual(['g', cheval]);
    expect(betesHorsRencontre(s).map((c) => c.id).sort()).toEqual([cheval, poney].sort());
    const corde = laMule.items[0];
    expect(refusDePoser(s, corde.uid)).toBe(t('pf.poserHorsDuGroupe', { from: possessionLabel(laMule), item: corde.label }));
    expect(refusDePoser(s, dague.uid)).toBeNull();
  });

  it('le cheval d’un engagé ne s’embarque pas sur la barge d’un réserviste d’une autre compagnie', () => {
    const { banc, cheval } = bancDeDeuxCompagnies();
    expect(ciblesDEmbarquement(banc.getState(), cheval)).toEqual({ cibles: [], refus: t('pos.aucunNavire') });
  });

  it('renvoyer le dernier membre de « Candidats » laisse sa mule nulle part', () => {
    const { banc, mule } = bancDeDeuxCompagnies();
    banc.getState().renvoyerLeHeros('r');
    const s = banc.getState();
    const laMule = possession(banc, mule);
    expect(laMule.ownerId).toBe('r');
    expect(porteurLocalise(s, { kind: 'possession', possession: laMule }).location).toBeNull();
    expect(refusDAcces(s, laMule)).toBe(t('pos.ailleurs', { chose: possessionLabel(laMule) }));
  });

  it('changer de compagnie emmène la mule sans réécrire les possessions', () => {
    const { banc, mule } = bancDeDeuxCompagnies();
    const avant = banc.getState().possessions;
    banc.getState().changerDeCompagnie('r', banc.getState().compagnieDuGroupe);
    const s = banc.getState();
    expect(s.possessions).toBe(avant);
    expect(porteurLocalise(s, { kind: 'possession', possession: possession(banc, mule) }).location).toEqual({ kind: 'avec', compagnie: s.compagnieDuGroupe });
    expect(refusDAcces(s, possession(banc, mule))).toBeNull();
  });
});
