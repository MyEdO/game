// @vitest-environment jsdom
/** Les secours de Skeggi (`ReglageDuTour.secours`) : un groupe à terre se réveille chez quelqu'un, soigné, et s'acquitte de ce qu'il doit
 *  avec ou sans argent. MyEdO/game#7967 */
import { describe, expect, it } from 'vitest';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import type { Effect } from '../../../src/data/schemas/defs-scenes/effets';
import { bourseDeLaCompagnie, fenetreDuJeu, flowFromEffects, idDeLieuSchema, lieuDuGroupe, paquetDuJeu, toBrass } from '../../../src/noyau';
import { enScene } from '../../../src/hote/enScene';
import { finDeCampagneEnScene } from '../../../src/hote/recit';
import type { Get, Set } from '../../../src/noyau/flowTypes';
import { sortiesDIssueDeCombat } from '../../../src/noyau/issueDeCombat';
import { contenu, partie } from '../skeggi';
import { MALADIES_DE_TEST } from '../../../src/engine/maladie.testkit';
import { poserLeDataset } from '../../../src/data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const PAQUET = paquetDuJeu(contenu.campagnes[0]);
type JoueurDeSkeggi = ReturnType<typeof ouvrirLaPartieJoueur>;

/** La partie neuve d'un héros prêt, sa bourse vidée s'il est `sansLeSou`, à terre au lieu `lieu`, dans son site s'il y est entré (`auSite`), et ce qui se présente alors joué. */
function aTerre(lieu: string, sansLeSou: boolean, lire: (j: JoueurDeSkeggi) => void, auSite = false, avant: readonly Effect[] = []): void {
  const j = ouvrirLaPartieJoueur(partie, { depart: PAQUET.worldMap!.places[0].id, graine: 1 });
  try {
    j.prendre(partie.prets[0].id, null);
    const ici = PAQUET.worldMap!.places.find((p) => p.id === idDeLieuSchema.parse(lieu))!;
    j.o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === ici.scene.id)! });
    const venir = { type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: ici.id } } }] };
    j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([venir] as Effect[]) });
    if (auSite) j.o.partie.envoyer({ type: 'entrerAuSite', args: [] });
    const s = j.o.partie.etat();
    j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([
      ...avant,
      ...(sansLeSou ? [{ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: -10_000 } }] }] : []),
      { type: 'ops', on: 'groupe', ops: [{ op: 'contractDisease', disease: { id: 'purulence-de-test' } }, { op: 'wounds', amount: s.party[0].wounds.current }, { op: 'condition', id: { id: 'inconscient' }, value: 1 }] },
    ] as Effect[]) });
    j.sansDecision(null);
    lire(j);
  } finally {
    j.o.partie.fermer();
  }
}

/** Les réponses ouvertes de la conversation, jouées une à une par la dernière, jusqu'à sa fin. */
function finirLaConversation(j: JoueurDeSkeggi): number {
  for (let n = 0; n < 10; n++) {
    const vue = enScene(j.o.partie.etat())?.conversation;
    if (!vue) return n;
    const reponse = vue.reponses.filter((r) => !r.refus).pop()!;
    j.o.partie.envoyer(reponse.jeu as Parameters<typeof j.o.partie.envoyer>[0]);
  }
  return Infinity;
}

describe('les secours de Skeggi', () => {
  it.each([
    ['pahuax', 'cast-away', 'willsen-reveil', false], ['ruines-de-la-rive', 'cast-away', 'willsen-reveil', true],
    ['la-concession', 'swamp-town', 'anneliese-reveil', false], ['port-reaver', 'port-reaver', 'oda-reveil', true],
    ['quartier-des-marchands', 'taudis', 'asa-reveil', true],
    ['santa-magritta', 'santa-magritta', 'berenguela-reveil', true], ['les-sargasses', 'nouvelle-bechafen', 'diogo-reveil', false],
    ['nouvelle-bechafen', 'nouvelle-bechafen', 'diogo-reveil', true], ['la-pointe-de-la-lustrie', 'la-pointe-de-la-lustrie', 'maud-reveil', false],
    ['tlaxtlan', 'santa-magritta', 'berenguela-reveil', false], ['quetza', 'nouvelle-bechafen', 'diogo-reveil', true],
  ])('un groupe à terre à %s se réveille à %s, dans la conversation %s, et en sort debout, guéri ; sans le sou : %s', (lieu, abri, dialogue, sansLeSou) => aTerre(lieu, sansLeSou, (j) => {
    const s = j.o.partie.etat;
    expect(lieuDuGroupe(s())?.id).toBe(abri);
    expect(s().dialogue?.dialogue.id).toBe(dialogue);
    expect(s().party.map((h) => [h.wounds.current > 0, h.conditions, h.diseases ?? []])).toEqual([[true, [], []]]);
    if (sansLeSou) expect(toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe))).toBe(0);
    expect(finirLaConversation(j)).toBeLessThan(10);
    expect(s().partyWiped).toBeFalsy();
  }));

  it('un groupe à terre dans le site qu’il visitait n’y est plus à son réveil', () => aTerre('pahuax', false, (j) => {
    const s = j.o.partie.etat;
    expect([s().site, Object.keys(s().sitesVisites ?? {})]).toEqual([null, ['pahuax']]);
    finirLaConversation(j);
    expect(enScene(s())?.conversation ?? null).toBeNull();
  }, true));

  it('un groupe à terre dans les Sargasses ne retrouve pas son bateau pris dans les algues', () => aTerre('les-sargasses', false, (j) => {
    expect(j.o.partie.etat().flags.pris_dans_les_algues ?? false).toBe(false);
  }, false, [{ type: 'setFlag', flag: 'pris_dans_les_algues' }]));

  it('un groupe mort au combat y finit son histoire : l’écran de sa fin, et rien d’autre à jouer', () => {
    const j = ouvrirLaPartieJoueur(partie, { depart: PAQUET.worldMap!.places[0].id, graine: 1 });
    const s = j.o.partie.etat;
    try {
      j.prendre(partie.prets[0].id, null);
      let apres = { ...s(), party: s().party.map((h) => ({ ...h, dead: true })) };
      sortiesDIssueDeCombat((() => apres) as unknown as Get, ((patch) => { apres = { ...apres, ...(typeof patch === 'function' ? patch(apres) : patch) }; }) as Set).defaite();
      expect(fenetreDuJeu(apres)?.cle).toBe('aneantissement');
      expect(finDeCampagneEnScene(apres)).not.toBeNull();
    } finally {
      j.o.partie.fermer();
    }
  });
});
