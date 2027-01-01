/** LA FAUSSE MONNAIE ENTRE DEUX AVENTURES : graver le moule d'une pièce, puis en battre cinquante et les écouler. Les Activités se
 *  lisent dans la donnée par leur FORME. DSLF 041 l.83-85 ; DSLF 091 l.27-29, l.55-61 ; LDB 57 l.54 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { confirmerLeTestDuFlow, offreALOp, pratiquer, tirerSansEffet } from './interlude.testkit';
import { draineCascade, avanceJusquAuGenre } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { refusDuChoix } from './choixDeFenetre';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { ACTIVITIES } from '../data';
import { garanti } from '../lib/garanti';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Casier } from '../engine/justice';
import { fromBrass, toBrass } from '../engine/money';
import type { Flow } from '../data/schemas/defs-scenes/effets';

const CATALOGUE = catalogueDuBanc();
type Choix = Extract<Flow, { kind: 'choix' }>;
const MATRICE = 'moule';
/** L'Activité dont chaque choix dépend d'un moule : `offre` celle qui le donne, sinon celle qui s'en sert. */
const activite = (offre: boolean) => garanti(ACTIVITIES.find((a) => a.flow?.kind === 'choix' && JSON.stringify(a.flow).includes(`"${MATRICE}-a-`) && offreALOp(a, 'giveTrapping') === offre), String(offre), 'Activité du faussaire');
const [GRAVER, BATTRE] = [activite(true), activite(false)];
const options = (BATTRE.flow as Choix).options;
const [SOUS, PISTOLES, COURONNES, RENONCER] = options.map((o) => o.id);
const mouleDe = (option: string): string => `${MATRICE}-a-${option}`;
const LUI = 'lui';
const ICI = lieuDeTest('ici');

/** Un faussaire de bourse `brass` et de moules `moules`, en interlude dans une ville, ou hors de tout bourg (`desert`). */
function faussaire({ moules = [], brass = 5000, casier, desert }: { moules?: readonly string[]; brass?: number; casier?: Casier; desert?: true } = {}): Banc {
  const h = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'artisan', label: LUI, seed: 41 }), id: LUI, ...(casier ? { casier } : {}) };
  for (const s of [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 10 }, { id: 'escamotage', characteristic: 'dexterite', advances: 10 }] as const) h.skills = [...h.skills.filter((x) => x.id !== s.id), s as never];
  h.items = [...(h.items ?? []), ...moules.map((m) => itemFromTrappingById(mouleDe(m) as never, idsDeTest, undefined, undefined, CATALOGUE)!)];
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 7, desFixes: true, etat: { party: [withBourseMoney(h, fromBrass(brass), idsDeTest)], screen: 'interlude', bank: [] } });
  const service = { id: 'le-marche', label: 'Marché', kind: { id: 'marche' } };
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], regions: [], places: [{ id: ICI, label: 'Ici', pos: { x: 0, y: 0 }, scene: { id: ICI }, ...(desert ? {} : { taille: 3, services: [service] }) }] } as never,
    ...avecLaPosition(s, { lieu: ICI }),
  }));
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const bourse = (banc: Banc): number => toBrass(bourseOf(lui(banc)));
const moules = (banc: Banc): string[] => (lui(banc).items ?? []).flatMap((i) => (i.trappingId?.startsWith(`${MATRICE}-a-`) ? [i.trappingId] : []));
const etape = (banc: Banc) => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]!; };
const offertes = (banc: Banc) => etape(banc).options?.map((o) => o.key);
function choisir(banc: Banc, option: string): void {
  banc.getState().jetRegler('cascade', 'choix', option, etape(banc).id);
  banc.getState().jetValider('cascade');
}
const refus = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'activite', BATTRE.id, LUI)?.motif ?? null;
/** Bat les pièces `option` sur le banc `banc`, chaque Test à l'issue dite ; rend le gain et le casier. */
function battre(banc: Banc, option: string, ...issues: boolean[]): { gain: number; casier: Casier | undefined } {
  const avant = bourse(banc);
  pratiquer(banc.getState, LUI, BATTRE.id);
  choisir(banc, option);
  const [frappe, ...passe] = issues;
  confirmerLeTestDuFlow(banc, frappe, frappe ? 1 : -1);
  for (const reussi of passe) {
    const { id } = avanceJusquAuGenre(banc.getState, 'testOppose');
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', reussi ? 1 : 100, id);
    banc.getState().jetValider('cascade');
  }
  const casier = lui(banc).casier;
  draineCascade(banc.getState);
  return { gain: bourse(banc) - avant, casier };
}

beforeEach(() => resetSceneRegistry());

describe('le moule d’une pièce (DSLF 041 l.83)', () => {
  it('réussi, il reste au faussaire ; raté, rien ; le moule qu’il a ne se grave plus', () => {
    const graver = (reussi: boolean) => {
      const banc = faussaire({ moules: [SOUS] });
      pratiquer(banc.getState, LUI, GRAVER.id);
      const cles = offertes(banc);
      choisir(banc, PISTOLES);
      confirmerLeTestDuFlow(banc, reussi, reussi ? 0 : -1);
      draineCascade(banc.getState);
      return [cles, moules(banc)];
    };
    expect([graver(true), graver(false)]).toEqual([
      [[PISTOLES, COURONNES, RENONCER], [mouleDe(SOUS), mouleDe(PISTOLES)]],
      [[PISTOLES, COURONNES, RENONCER], [mouleDe(SOUS)]],
    ]);
  });
});

describe('battre de la fausse monnaie (DSLF 041 l.83-85)', () => {
  it('se refuse sans moule, ou loin de tout marché ; seules s’offrent les pièces dont il a le moule', () => {
    expect([refus(faussaire()), refus(faussaire({ moules: [SOUS], desert: true })), refus(faussaire({ moules: [SOUS] }))].map((m) => m === null)).toEqual([false, false, true]);
    const banc = faussaire({ moules: [SOUS, COURONNES] });
    pratiquer(banc.getState, LUI, BATTRE.id);
    expect(offertes(banc)).toEqual([SOUS, COURONNES, RENONCER]);
  });

  it.each([[0, 50, 13, 'grave'], [1, 600, 150, 'odieux'], [2, 12000, 3000, 'odieux']] as const)('pièce %i : 50 pièces contre le quart de leur valeur en métal, et un délit de la somme (DSLF 091 l.29)', (rang, valeur, metal, gravite) => {
    const option = options[rang].id;
    expect(battre(faussaire({ moules: [option] }), option, true)).toEqual({ gain: valeur - metal, casier: expect.objectContaining({ gravite }) });
  });

  it('sans de quoi payer le métal, la pièce ne s’offre pas : il n’a plus qu’à renoncer', () => {
    const banc = faussaire({ moules: [COURONNES], brass: 2999 });
    pratiquer(banc.getState, LUI, BATTRE.id);
    expect([banc.getState().pendingCascade, bourse(banc), lui(banc).casier]).toEqual([null, 2999, undefined]);
  });

  it('ratées, elles passent au Test opposé d’Escamotage ; vues, elles ne valent rien, et le marchand ne crie pas', () => {
    const [passees, vues] = [battre(faussaire({ moules: [PISTOLES] }), PISTOLES, false, true), battre(faussaire({ moules: [PISTOLES] }), PISTOLES, false, false)];
    expect([passees.gain, vues.gain]).toEqual([450, -150]);
    expect([passees, vues].map((r) => [r.casier?.gravite, r.casier?.flagrant])).toEqual([['odieux', undefined], ['odieux', undefined]]);
  });

  it('un récidiviste vu est dénoncé, au grand jour', () => {
    expect(battre(faussaire({ moules: [PISTOLES], casier: { gravite: 'mineur' } }), PISTOLES, false, false)).toEqual({ gain: -150, casier: expect.objectContaining({ gravite: 'odieux', flagrant: true }) });
  });
});
