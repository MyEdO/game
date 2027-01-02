/** Se comprendre avec les Skinks : l'interprète qu'on engage, le lettré du temple du fleuve, et les quatre maîtres des métiers du continent. MyEdO/game#8116 */
import { describe, expect, it } from 'vitest';
import { possesses } from '../../../src/engine/skills';
import { enScene } from '../../../src/hote/enScene';
import { propositionDe, refusDeProposerUnAccord, seComprennent } from '../../../src/noyau/accords';
import { partie } from '../skeggi';
import { avec, conteur } from './conteur.testkit';

const QUARTIER = 'skeggi-quartier-des-etrangers', CAMP = 'skeggi-camp-des-skinks', TOUR = 'skeggi-tour-d-eriksson';
const SKINKS = 'reseau-skink-d-hexoatl';

const reponses = (s: Parameters<Parameters<typeof avec>[1]>[1]) => enScene(s())!.conversation!.reponses.map((x) => x.id);

describe('l’interprète', () => {
  it('sans lui, le groupe n’est compris qu’au temple du fleuve ; avec lui, partout, et l’on salue Oxitla par écrit', () => avec(partie.prets[0].id, (j, s) => {
    const { parler, clore } = conteur(j, s, 'envie_riche');
    const compris = (lieu: string) => {
      const etat = s();
      const { compagnieDuGroupe } = etat;
      return seComprennent({ ...etat, etats: { ...etat.etats, 'la-concession': 'fondee' }, compagnies: etat.compagnies.map((c) => (c.id === compagnieDuGroupe ? { ...c, position: { lieu: lieu as never } } : c)) }, compagnieDuGroupe, SKINKS as never);
    };
    expect([compris('camp-des-skinks'), compris('temple-du-fleuve')]).toEqual([false, true]);
    parler(CAMP, 'oxitla');
    expect(reponses(s)).not.toContain('r-signe');
    clore();
    parler(QUARTIER, 'interprete', 'r-engage', 'r1');
    clore();
    expect(s().party.map((h) => possesses(h, { id: 'langue', spec: 'saurien' }, s().catalogue))).toEqual([false, true]);
    expect([compris('camp-des-skinks'), compris('temple-du-fleuve')]).toEqual([true, true]);
    parler(CAMP, 'oxitla', 'r-signe', 'r9');
    parler(CAMP, 'oxitla');
    expect(reponses(s)).not.toContain('r-signe');
  }));
});

describe('la trêve', () => {
  it('se demande sans troupe quand on se bat ; sans interprète, personne ne l’entend', () => avec(partie.prets[0].id, (j, s) => {
    const { parler, clore } = conteur(j, s, 'envie_riche');
    const refus = () => {
      const { compagnieDuGroupe: groupe, ...etat } = s();
      const hostile = { ...etat, compagnieDuGroupe: groupe, reputations: { ...etat.reputations, [groupe]: { [SKINKS]: { score: 1, depuis: etat.gameTime } } } };
      return refusDeProposerUnAccord(hostile, groupe, propositionDe(groupe, SKINKS as never, 'treve' as never, true))?.motif ?? null;
    };
    expect(refus()).toBe('neSeComprennentPas');
    parler(QUARTIER, 'interprete', 'r-engage', 'r1');
    clore();
    expect(refus()).toBe(null);
  }));
});

describe('les métiers du continent', () => {
  it.each([
    [QUARTIER, 'interprete', ['r-embauche'], 'interprete'],
    [TOUR, 'elsabeth', ['r-survie'], 'survivaliste'],
    ['cast-away-salle', 'willsen', ['r-defricher'], 'defricheur'],
    ['chez-remedios', 'remedios', ['r-embauche'], 'oracle'],
  ] as const)('%s, %s apprend le métier une seule fois', (scene, dialogue, dites, carriere) => avec(partie.prets[0].id, (j, s) => {
    const { parler, clore, flow } = conteur(j, s, 'envie_riche');
    flow({ type: 'setFlag', flag: 'candidats_juges' });
    parler(scene, dialogue, ...dites);
    clore();
    expect(s().party[0].passagesOuverts).toEqual({ [carriere]: 1 });
    parler(scene, dialogue);
    expect(reponses(s)).not.toContain(dites[0]);
  }));

  it('Elsabeth confie son travail aux Itinérants comme aux Ruraux, et le leur paie', () => avec(partie.prets[0].id, (j, s) => {
    const { parler, clore, flow } = conteur(j, s, 'envie_riche');
    parler(TOUR, 'elsabeth');
    expect(reponses(s)).not.toContain('r-metier');
    clore();
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'entrerEnCarriere', carrieres: ['messager-5e'] }] });
    expect(s().party[0].career).toBe('messager-5e');
    parler(TOUR, 'elsabeth', 'r-metier', 'r1');
    const affaire = () => s().objectives.some((o) => o.id === 'le-metier-ruraux');
    expect(affaire()).toBe(true);
    parler('skeggi-fermes', 'la-piste-de-la-bete', 'b');
    clore();
    const xp = s().party[0].xp!;
    parler(TOUR, 'elsabeth', 'r-metier-b');
    expect([affaire(), s().party[0].xp! - xp, s().party[0].passagesOuverts]).toEqual([false, 25, { 'messager-5e': 2 }]);
  }));
});
