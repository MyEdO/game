/** La carte de Huatl, Ambition de groupe des compagnies de Skeggi : la rumeur du Naufragé la révèle au carnet, un pillage
 *  connu ouvre la vente du cartographe, qui n'en vend qu'une ; vendue à une rivale, le groupe rachète le brouillon.
 *  Lustria 81 l.20 ; CRB 017 l.68, l.70 ; MyEdO/game#7312, MyEdO/game#7315 */
import { describe, expect, it } from 'vitest';
import { idDeLieuSchema, type RaisonDuRefus } from '../../../src/noyau';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { carnetEnVue } from '../../../src/noyau/campagne';
import { offresDesObjets } from '../../../src/noyau/lieuFlow';
import { avecLaCompagnieSauvee, leGroupeALaTour, rechargerAvec, verserAuGroupe } from './skeggi.testkit';

const AMBITION = 'trouver-une-carte';
const CARTE = 'carte-de-huatl';
const QUARTIER = idDeLieuSchema.parse('quartier-des-etrangers');

type Partie = ReturnType<typeof leGroupeALaTour>;

/** La partie `x` rechargée, le groupe au lieu `lieu`. */
const allerA = (x: Partie, lieu: string): Partie =>
  rechargerAvec(x, (data) => avecLaCompagnieSauvee(data, data.compagnieDuGroupe!, (c) => ({ ...c, position: { lieu: idDeLieuSchema.parse(lieu) } })));

/** Prend l'offre `offre` de l'établissement `etablissement` pour le groupe, au prix écrit ; rend son refus, `null`
 *  si elle est prise. */
function prendre(x: Partie, etablissement: string, offre: string): RaisonDuRefus | null {
  x.partie.envoyer({ type: 'prendreLOffre', args: [etablissement, offre] } as never);
  const refus = x.partie.etat().refus?.raison ?? null;
  draineCascade(() => x.partie.etat(), 30, undefined, () => 'acheter');
  return refus;
}

/** Les offres du cartographe ouvertes au groupe qui donnent la carte sans Test. */
const vente = (x: Partie) => offresDesObjets(x.partie.etat(), QUARTIER, x.partie.etat().compagnieDuGroupe, [CARTE]).map((o) => o.offre.id);

/** Les Ambitions que le carnet offre au groupe. */
const offertesAuGroupe = (x: Partie) => carnetEnVue(x.partie.etat()).choix.filter((c) => c.heros === undefined).flatMap((c) => c.offertes.map((o) => o.ambition.id));

/** Le groupe de deux à la tour d'Eriksson, l'or de Pahuax pillé par une autre compagnie, puis au Naufragé où il écoute la rumeur
 *  et se fixe l'Ambition au carnet. */
function lAmbitionFixee(): Partie {
  const x = allerA(leGroupeALaTour(2), 'cast-away');
  expect(offertesAuGroupe(x), 'sans la rumeur, rien au carnet').not.toContain(AMBITION);
  expect(prendre(x, 'cast-away', 'rumeur-de-huatl')).toBeNull();
  expect(offertesAuGroupe(x)).toContain(AMBITION);
  x.partie.envoyer({ type: 'fixerLAmbition', args: [AMBITION] } as never);
  return allerA(x, QUARTIER);
}

describe('la carte de Huatl', () => {
  it('un héros seul entend la rumeur sans qu’une Ambition de groupe s’offre à lui', () => {
    const x = allerA(leGroupeALaTour(), 'cast-away');
    try {
      expect(prendre(x, 'cast-away', 'rumeur-de-huatl')).toBeNull();
      expect(x.partie.etat().party).toHaveLength(1);
      expect(offertesAuGroupe(x)).toEqual([]);
    } finally { x.partie.fermer(); }
  }, 60_000);

  it('le groupe l’achète au cartographe : l’Ambition est accomplie, un point de Destin à son héros, et la vente se ferme', () => {
    const demunie = lAmbitionFixee();
    expect(vente(demunie), 'la bourse du départ n’y suffit pas').toEqual([]);
    const x = verserAuGroupe(demunie, 20);
    try {
      const destin = () => x.partie.etat().party[0]!.fate ?? 0;
      const avant = destin();
      expect(vente(x)).toEqual(['acheter-la-carte']);
      expect(prendre(x, 'cartographe', 'acheter-la-carte')).toBeNull();
      const [ligne] = x.partie.etat().pendingLoot!.gear;
      x.partie.envoyer({ type: 'fenetreChoisir', args: ['butin', 'ligne', ligne!.uid, x.partie.etat().party[0]!.id] } as never);
      expect(x.partie.etat().party[0]!.items?.some((i) => i.trappingId === CARTE)).toBe(true);
      expect(destin()).toBe(avant + 1);
      expect(vente(x)).toEqual([]);
    } finally { x.partie.fermer(); }
  }, 60_000);

  it('la carte partie chez une rivale : le groupe n’a plus que le brouillon, plus cher', () => {
    const x = rechargerAvec(lAmbitionFixee(), (data) => ({
      ...data, etats: { ...data.etats, 'carte-du-cartographe': 'partie' },
      party: data.party.map((h) => ({ ...h, items: h.items!.map((i) => (i.money ? { ...i, money: { ...i.money, gold: 100 } } : i)) })),
    }));
    try {
      const prix = (id: string) => Number(x.partie.etat().worldMap!.places.find((p) => p.id === QUARTIER)!.services![0]!.offres!.find((o) => o.id === id)!.price!.montant.brass);
      expect(vente(x)).toEqual(['racheter-le-brouillon']);
      expect(prix('racheter-le-brouillon')).toBeGreaterThan(prix('acheter-la-carte'));
    } finally { x.partie.fermer(); }
  }, 60_000);
});
