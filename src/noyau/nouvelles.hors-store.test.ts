/**
 * LES NOUVELLES QU'ON RACONTE (MyEdO/game#7917) : les derniers faits du tour, par sujet, la plus récente d'abord, sans
 * secret, sans ce que le groupe a fait, une par chose changée ; et la phrase de chacune.
 */
import { describe, expect, it } from 'vitest';
import type { FaitDuTour } from '../engine/journal';
import { raconter, repliqueDite } from '../hote/nouvelles';
import { t } from '../i18n';
import { ouvrirLeBanc } from './banc.testkit';
import { avecLaPosition } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { nouvellesDuMonde } from './nouvelles';
import { COMPTOIR, RUINES, carteAuSite, poserLaTableDesSites } from './sites.testkit';
import { premierTour } from './tourDeCampagne/reglage';
import { REGLAGE } from './tourDeCampagne.testkit';

poserLaTableDesSites();

type SansNumero = FaitDuTour extends infer F ? (F extends FaitDuTour ? Omit<F, 'numero'> : never) : never;
const ICI = COMPTOIR;
const [BOURG, RUINE, TOUR] = [{ id: 'bourg', nom: 'Le Bourg' }, { id: RUINES, nom: 'Les Ruines' }, { id: 'tour', nom: 'La tour du guet' }];
const [LIGUE, GUILDE] = [{ id: 'ligue', nom: 'Les Ligueurs' }, { id: 'guilde', nom: 'La guilde des tanneurs' }];

/** L'état du groupe au tour 5, l'archive `faits` écrite, chacun au tour de son rang (`tour`, 5 à défaut) ; `cache` : les ruines hors de son brouillard. */
function monde(faits: readonly (SansNumero & { tour?: number })[], cache = false) {
  const carte = carteAuSite({});
  const banc = ouvrirLeBanc({ etat: { reglageDuTour: REGLAGE, worldMap: cache ? { ...carte, places: carte.places.map((p) => (p.id === RUINES ? { ...p, when: { kind: 'not', of: { kind: 'always' } } } : p)) } : carte } });
  banc.getState().recruterLeHeros(engage('h1'));
  banc.setState((s) => ({
    ...avecLaPosition(s, { lieu: ICI }), tourDeCampagne: { ...premierTour(s.gameTime, 1), numero: 5 },
    faitsDuTour: faits.map(({ tour = 5, ...fait }, rang) => ({ rang, fait: { ...fait, numero: tour } as FaitDuTour })),
  }));
  return banc.getState();
}
const prise = (lieu: typeof BOURG, tenant = LIGUE) => ({ genre: 'prise' as const, lieu, tenant });
const surLaRoute = { genre: 'embuscade' as const, bande: LIGUE, proie: GUILDE, route: [BOURG, TOUR] as const, issue: 'detroussement' as const };

describe('les nouvelles du monde (MyEdO/game#7917)', () => {
  it('chaque sujet a les siennes, la plus récente d’abord, deux au plus', () => {
    const s = monde([prise(BOURG), surLaRoute, prise(TOUR), { genre: 'refugies', lieu: RUINE, depuis: RUINE, vers: BOURG, hommes: 12 }]);
    expect(nouvellesDuMonde(s, ['places']).map((f) => f.genre)).toEqual(['refugies', 'prise']);
    expect(nouvellesDuMonde(s, ['routes']).map((f) => f.genre)).toEqual(['embuscade']);
    expect(nouvellesDuMonde(s, ['travail'])).toEqual([]);
  });

  it('une chose changée deux fois n’a que sa dernière nouvelle, et une vieille nouvelle ne se raconte plus', () => {
    expect(nouvellesDuMonde(monde([prise(BOURG, LIGUE), prise(BOURG, GUILDE)]), ['places'])).toEqual([expect.objectContaining({ tenant: GUILDE })]);
    expect(nouvellesDuMonde(monde([{ ...prise(BOURG), tour: 2 }]), ['places'])).toEqual([]);
  });

  it('ni un lieu que le groupe ignore, ni celui où l’on parle, ni ce que le groupe a fait', () => {
    expect(nouvellesDuMonde(monde([prise({ id: ICI, nom: 'Le Comptoir' })]), ['places'])).toEqual([]);
    expect(nouvellesDuMonde(monde([prise(RUINE)], true), ['places'])).toEqual([]);
    const s = monde([]);
    expect(nouvellesDuMonde({ ...s, faitsDuTour: [{ rang: 0, fait: { ...prise(BOURG, { id: s.compagnieDuGroupe, nom: 'Nous' }), numero: 5 } }] }, ['places'])).toEqual([]);
  });

  it('un contrat que personne n’offre plus ne se raconte pas', () => {
    expect(nouvellesDuMonde(monde([{ genre: 'contrat-offert', contrat: { id: 'garde', nom: 'Monter la garde' }, etablissement: BOURG, lieu: BOURG }]), ['travail'])).toEqual([]);
  });

  it('se dit en une phrase, l’article contracté ou en minuscule', () => {
    const dit = (f: SansNumero) => raconter({ ...f, numero: 5 } as Parameters<typeof raconter>[0]);
    expect(dit(prise(BOURG))).toBe('Le Bourg a changé de mains. C’est aux Ligueurs, maintenant.');
    expect(dit(surLaRoute)).toContain('sur la route du Bourg à la tour du guet.');
    expect(dit({ genre: 'accord', suite: 'conclu', accord: { id: 'paix', nom: 'Paix' }, par: LIGUE, envers: GUILDE })).toMatch(/^Les Ligueurs et la guilde des tanneurs se sont mis d’accord\./);
  });

  it('suit la réplique du nœud ; sans nouvelle, l’interlocuteur le dit ; sans demande, rien', () => {
    expect(repliqueDite({ replique: '*Il se tait.*', nouvelles: { sujet: 'routes', faits: [] } })).toBe(`*Il se tait.*\n\n${t('nouvelle.aucune.routes')}`);
    expect(repliqueDite({ replique: '« Bonjour. »', nouvelles: null })).toBe('« Bonjour. »');
  });
});
