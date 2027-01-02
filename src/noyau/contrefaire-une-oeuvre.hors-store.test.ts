/** CONTREFAIRE UNE ŒUVRE D'ART : étudier l'original, le copier, vendre la copie pour lui. Les trois Activités se lisent dans la donnée
 *  par leur FORME. DSLF 041 l.95-99 */
import { describe, expect, it } from 'vitest';
import { ACTIVITIES } from '../data';
import { walkFlow } from '../engine/flowCore';
import { bourseOf } from '../engine/bourse';
import { createHero } from '../engine/character';
import type { OuvrageFixe } from '../data/schemas/grammaire/ouvrage';
import { donSelonLesEchecs } from '../engine/ouvrages';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass } from '../engine/money';
import type { Casier } from '../engine/justice';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { refusDuChoix } from './choixDeFenetre';
import { avecLaPosition } from './compagnies';
import { expertDeTest, pratiquer, tirerSansEffet } from './interlude.testkit';

const fixe = (o: unknown): OuvrageFixe | undefined => ((o as OuvrageFixe | undefined)?.cote === 'fixe' ? (o as OuvrageFixe) : undefined);
const COPIER = garanti(ACTIVITIES.find((a) => fixe(a.ouvrage)?.degresDEchec), 'copie', 'Activité dont l’objet dépend des degrés d’échec');
const copie = fixe(COPIER.ouvrage)!;
/** La copie sans défaut, puis celle de chaque palier d'échec. */
const COPIES = [copie.donne!.objet.id, ...copie.degresDEchec!.map((p) => p.objet.id)];
const ETUDIER = garanti(ACTIVITIES.find((a) => a.expert === 'requis' && fixe(a.ouvrage)?.donne && JSON.stringify(copie.when).includes(`"${fixe(a.ouvrage)!.donne!.objet.id}"`)), 'étude', 'Activité qui ouvre la copie');
const ETUDE = fixe(ETUDIER.ouvrage)!.donne!.objet.id;
const VENDRE = garanti(ACTIVITIES.find((a) => a.flow?.kind === 'choix' && JSON.stringify(a.flow).includes(`"payerEnObjets","objet":{"id":"${COPIES[0]}"}`)), 'vente', 'Activité qui vend la copie');
const LUI = 'lui';
const ICI = lieuDeTest('ici');

/** Un faussaire en interlude dans une ville, ces objets sur lui. */
function faussaire(objets: readonly string[], plus: object = {}) {
  const heros = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'artisan', label: LUI, seed: 41 }), id: LUI, ...plus };
  heros.items = [...(heros.items ?? []), ...objets.map((id) => itemFromTrappingById(id as never, idsDeTest)!)];
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { party: [heros], screen: 'interlude', bank: [] } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], regions: [], places: [{ id: ICI, label: 'Ici', pos: { x: 0, y: 0 }, scene: { id: ICI }, taille: 3, richesse: 3 }] } as never,
    ...avecLaPosition(s, { lieu: ICI }),
  }));
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const refus = (objets: readonly string[], activite: string, plus: object = {}) => !!refusDuChoix(faussaire(objets, plus).getState(), 'interlude', 'activite', activite, LUI);

describe('contrefaire une œuvre', () => {
  it('on n’étudie que l’œuvre où un expert mène, on ne copie que celle qu’on a étudiée, on ne vend qu’une copie', () => {
    expect([refus([], ETUDIER.id), refus([], ETUDIER.id, { expertConnu: expertDeTest() }), refus([ETUDE], ETUDIER.id, { expertConnu: expertDeTest() })]).toEqual([true, false, true]);
    expect([refus([], COPIER.id), refus([ETUDE], COPIER.id)]).toEqual([true, false]);
    expect([refus([ETUDE], VENDRE.id), ...COPIES.map((c) => refus([c], VENDRE.id))]).toEqual([true, false, false, false]);
  });

  it('plus la copie compte de degrés d’échec, plus l’acheteur la voit : chaque copie a son Test, toujours plus facile', () => {
    expect([0, 1, 3, 4, 9].map((n) => donSelonLesEchecs(copie, n)!.objet.id)).toEqual([COPIES[0], COPIES[1], COPIES[1], COPIES[2], COPIES[2]]);
    const cible = (objet: string) => {
      const banc = faussaire([objet]);
      pratiquer(banc.getState, LUI, VENDRE.id);
      const regard = garanti(draineEtapes(banc.getState, 60, (e) => (e.kind === 'testDeChacun' ? 100 : undefined)).find((e) => e.kind === 'testDeChacun'), objet, 'regard de l’acheteur');
      return garanti(regard.target, objet, 'cible');
    };
    const [parfaite, hesitante, grossiere] = COPIES.map(cible);
    expect([hesitante - parfaite, grossiere - hesitante]).toEqual([30, 20]);
  });

  it('l’acheteur trompé paie, et l’étude part avec la copie ; l’acheteur averti dénonce le faussaire', () => {
    const vendue = (de: number) => {
      const banc = faussaire([COPIES[0], ETUDE]);
      const avant = toBrass(bourseOf(banc.getState().party[0]));
      pratiquer(banc.getState, LUI, VENDRE.id);
      let casier: Casier | undefined;
      draineCascade(banc.getState, undefined, (e) => ((casier ??= banc.getState().party[0]?.casier), e.kind === 'testDeChacun' ? de : e.de && !e.de.result ? e.de.spec.n * e.de.spec.sides : undefined));
      casier ??= banc.getState().party[0]?.casier;
      const [h] = [...banc.getState().party, ...banc.getState().detenus.map((d) => d.heros)];
      return { gain: toBrass(bourseOf(h)) - avant, garde: (h.items ?? []).filter((i) => i.trappingId === COPIES[0] || i.trappingId === ETUDE).length, gravite: casier?.gravite, flagrant: !!casier?.flagrant };
    };
    expect(vendue(100)).toEqual({ gain: 50 * 240, garde: 0, gravite: 'odieux', flagrant: false });
    expect(vendue(1)).toMatchObject({ gain: 0, garde: 0, gravite: 'odieux', flagrant: true });
  });

  it('chaque copie vendue rend la copie, et elle seule', () => {
    if (VENDRE.flow?.kind !== 'choix') throw new Error('vente sans choix');
    const rendus = VENDRE.flow.options.flatMap((o) => {
      const ids: string[] = [];
      if (o.flow) walkFlow(o.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') for (const op of n.effet.ops) if (op.op === 'payerEnObjets') ids.push(op.objet.id); });
      return ids.length ? [ids] : [];
    });
    expect(rendus).toEqual(COPIES.map((c) => [c, ETUDE]));
  });
});
