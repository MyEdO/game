/**
 * LE MANUEL D'UNE CAMPAGNE (MyEdO/game#7827) : ce qu'un paquet dit devient ses chapitres, une condition se lit par ce qui la
 * remplit, une conversation se suit de numéro en numéro. Paquets CONSTRUITS.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { emptyNarratif } from '../../../src/noyau/monde/campaignNarratif';
import { COMMANDES } from '../../../hotes/kit/commandes';
import { chapitresDeLaCampagne } from './chapitres';
import { emptyScene } from '../../../src/noyau/monde/sceneNeuve';

type Paquet = Parameters<typeof chapitresDeLaCampagne>[0];

const poser = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
const REPONSES = [
  { id: 'demander', label: '« Que cherchez-vous ? »', next: { id: 'suite' }, flow: poser('interroge') },
  { id: 'insister', label: '« Encore ? »', when: { kind: 'flag', expr: 'interroge' }, price: { montant: { brass: 24 }, payeur: 'groupe' } },
];

/** Un Bourg où Ada tient conversation, et la piste du Fort. */
function paquet({ reponses = REPONSES, origines }: { reponses?: readonly unknown[]; origines?: readonly unknown[] } = {}): Paquet {
  const rue = { ...emptyScene('rue', 6, 6), desc: 'Une rue boueuse.', entities: [{ id: 'ada', kind: 'personnage', pos: { x: 1, y: 1 }, label: 'Ada', dialogueId: { id: 'accueil' } }],
    dialogues: [{ id: 'accueil', start: { id: 'debut' }, nodes: [{ id: 'debut', desc: 'Ada lève les yeux.', choix: reponses }, { id: 'suite', desc: 'Un frère perdu.', choix: [] }] }] };
  return {
    scenes: [rue, emptyScene('cour', 6, 6)],
    worldMap: { places: [{ id: 'bourg', label: 'Le Bourg', scene: { id: 'rue' } }, { id: 'fort', label: 'Le Fort', scene: { id: 'cour' } }], routes: [{ id: 'piste', a: { id: 'bourg' }, b: { id: 'fort' }, km: 12 }] },
    narratif: { ...emptyNarratif(), ...(origines && { origines }) },
  } as unknown as Paquet;
}
const chapitres = (p: Paquet) => new Map(chapitresDeLaCampagne(p, catalogueDuProcessus()).map((c) => [c.id, c]));

describe('le manuel d’une campagne', () => {
  it('donne au joueur les commandes de l’écran, les lieux, leurs gens et les chemins', () => {
    const lus = chapitres(paquet());
    for (const { touche, usage } of Object.values(COMMANDES)) expect(lus.get('commandes')!.corps).toContain(`**${touche}** : ${usage}`);
    const lieux = lus.get('lieux')!;
    expect(lieux.partie).toBe('joueur');
    for (const dit of ['### Le Bourg', 'Une rue boueuse.', '**Dehors** : Ada', 'Fort (12 km)']) expect(lieux.corps).toContain(dit);
  });

  it('suit la conversation de numéro en numéro, la condition dite par la réplique qui la remplit, le prix avec elle', () => {
    const { partie, corps } = chapitres(paquet()).get('solution-bourg')!;
    expect(partie).toBe('solution');
    expect(corps).toContain('- « Que cherchez-vous ? » : allez au **2**');
    expect(corps).toMatch(/- « Encore \? » \*\(après « Que cherchez-vous \? » ; coûte [^)]+\)\*/);
    expect(corps).toContain('**2**\n\nUn frère perdu.');
  });

  it('nomme la marque qu’une condition attend et que rien ne pose', () => {
    expect(() => chapitres(paquet({ reponses: [{ id: 'x', label: 'X', when: { kind: 'flag', expr: 'orpheline' } }] }))).toThrow('orpheline');
  });

  it('dit une origine, et qui elle réserve ; sans origine, aucun chapitre', () => {
    expect(chapitres(paquet()).has('origines')).toBe(false);
    const { corps } = chapitres(paquet({ origines: [{ id: 'o', titre: 'Le naufrage', desc: 'La côte.', lieu: { id: 'fort' }, when: { kind: 'flag', expr: 'interroge' } }] })).get('origines')!;
    for (const dit of ['### Le naufrage', 'La côte.', 'Fort', '**Ouverte à qui remplit ceci :** après « Que cherchez-vous ? » (Ada)']) expect(corps).toContain(dit);
  });
});
