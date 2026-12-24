/**
 * L'intrigue qu'un paquet offre à ses lieux (Effet `intriguer`, `prendreLOffre`), menée par le joueur : l'amorce, les actes,
 * leur tactique et leurs dés. HEPG 51 ; HEPG 52 l.11-15 ; MyEdO/game#7489
 */
import { expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { poserLesDes } from '../engine/desDesTests.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { campagneDuJeu, type BuiltinCampaign } from './campagneLivree';
import { poserLaCampagne } from './campagne.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { relireLesConditionsDEtat } from './combatEffects';
import { avecLaPosition } from './compagnies';
import type { Jeu } from './etat';
import { bourse } from './interlude.testkit';
import { contratsOuverts, refusDeLOffreDuService } from './lieuFlow';

/** Une intrigue de paquet : les profils de ses compagnies, la carrière de l'intrigant, le lieu et le service où elle s'offre, sa taverne, son amorce,
 *  l'objectif qu'elle pose, et ce qu'il paie, en sous. */
interface IntrigueDePaquet {
  campagne: BuiltinCampaign; profils: Jeu['profilsDeCompagnie']; catalogue?: Catalogue; coeur: Coeur; carriere: string;
  lieu: string; service: string; taverne: { lieu: string; service: string }; amorce: string; objectif: string; paye: number;
}

const HEROS = 'intrigant';

/** Le banc du paquet à son départ, le groupe réduit à l'intrigant. */
function ouvrirAuLieu({ campagne, profils, catalogue, coeur, carriere }: IntrigueDePaquet): Banc {
  const banc = ouvrirLeBanc({ graine: 7489, desFixes: true, etat: { profilsDeCompagnie: profils }, ...(catalogue ? { catalogue } : {}) });
  const heros = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: carriere, label: 'Intrigant', seed: 7489, id: HEROS }, banc.getState().catalogue);
  for (const [id, characteristic] of [['charme', 'sociabilite'], ['ragot', 'sociabilite'], ['intuition', 'initiative'], ['perception', 'initiative']] as const) {
    heros.skills = [...heros.skills.filter((s) => s.id !== id), { id, characteristic, advances: 40 }];
  }
  banc.actions.fixerLeGroupe([coeur === '5e' ? { ...heros, progression: coeur } : heros]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(campagne))).toBeNull();
  return banc;
}

/** Joue les étapes ouvertes, la persuasion par Charme, sans contrecoup ni complication, puis relit les objectifs. */
function jouerLaSuite(banc: Banc): void {
  for (let i = 0; i < 40 && banc.getState().pendingCascade; i++) {
    const { participants, cursor } = banc.getState().pendingCascade!;
    const etape = participants[cursor];
    const charme = etape?.voies && Object.keys(etape.voies).find((v) => v.includes('charme'));
    if (charme) banc.getState().jetRegler('cascade', 'voie', charme, etape.id);
    avanceEtapeCascade(banc.getState, (e) => (e.kind === 'contrecoupDIntrigue' ? 100 : e.kind === 'complicationDIntrigue' ? 1 : undefined));
  }
  relireLesConditionsDEtat(banc.getState, banc.setState);
}

/** L'intrigue `x` offerte par son paquet : menée à bien, elle paie et se ferme ; démasquée, elle échoue et se ferme ; aucune
 *  compagnie de l'IA ne la prend. */
export function verifierLIntrigueDuPaquet(x: IntrigueDePaquet): void {
  const aller = (banc: Banc, lieu: string) => banc.setState((s) => ({ ...avecLaPosition(s, { lieu: lieuDeTest(lieu) }), screen: 'campaign' }));
  const prendre = (banc: Banc, service: string, offre: string, d100 = 1): void => {
    poserLesDes({ intuition: [d100, 99], perception: d100, ragot: d100, charme: d100 });
    banc.actions.prendreLOffre(etablissementDeTest(service), offre);
    jouerLaSuite(banc);
  };
  const refus = (banc: Banc, service: string, offre: string) => refusDeLOffreDuService(banc.getState(), etablissementDeTest(service), offre);
  const fermee = { motif: 'accesReserve' };

  it('les leviers se découvrent sur place et à la taverne, la cible répond au bout de deux jours, l’objectif paie, et l’affaire se ferme', () => {
    const banc = ouvrirAuLieu(x);
    aller(banc, x.taverne.lieu);
    expect(refus(banc, x.taverne.service, 'se-renseigner'), 'sans affaire').toMatchObject(fermee);
    aller(banc, x.lieu);
    expect(contratsOuverts(banc.getState(), lieuDeTest(x.lieu), banc.getState().compagnieDuGroupe), 'rien pour l’IA').toEqual([]);
    expect(refus(banc, x.service, 'persuader')).toEqual({ motif: 'sansIntrigue' });
    prendre(banc, x.service, x.amorce);
    const intrigue = () => banc.getState().objectives.find((o) => o.id === x.objectif)?.intrigue;
    aller(banc, x.taverne.lieu);
    prendre(banc, x.taverne.service, 'se-renseigner');
    expect(Object.keys(intrigue()?.connus ?? {}).sort()).toEqual(intrigue()?.leviers.map((l) => l.id).sort());
    aller(banc, x.lieu);
    prendre(banc, x.service, 'persuader');
    prendre(banc, x.service, 'sonder');
    expect(intrigue()?.reponse?.devinee).toBeDefined();
    const avant = bourse(banc, HEROS);
    banc.actions.avancerLHorloge(48 * 60);
    jouerLaSuite(banc);
    expect([banc.getState().objectifsSoldes.map((o) => o.id), bourse(banc, HEROS) - avant]).toEqual([[x.objectif], x.paye]);
    expect(refus(banc, x.service, x.amorce)).toMatchObject(fermee);
  }, 60_000);

  it('démasqué en observant, l’intrigant voit l’affaire échouer et se fermer, sa réputation entachée', () => {
    const banc = ouvrirAuLieu(x);
    aller(banc, x.lieu);
    prendre(banc, x.service, x.amorce);
    prendre(banc, x.service, 'observer', 99);
    expect(banc.getState().objectives.filter((o) => o.id === x.objectif)).toEqual([]);
    expect(refus(banc, x.service, x.amorce)).toMatchObject(fermee);
    expect(banc.getState().party[0].activeEffects?.map((e) => e.effectId)).toEqual(['reputation-entachee']);
  }, 60_000);
}
