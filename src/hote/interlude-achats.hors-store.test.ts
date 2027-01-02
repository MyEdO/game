import { describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { ditParLAppel } from '../noyau/banc.testkit';
import { creerPartie, type Partie } from '../noyau/partie';
import { validerLeLotDeDes } from '../noyau/cargaison.testkit';
import { tirerSansEffet } from '../noyau/interlude.testkit';
import { placeServiceMerchantId, type PlaceService } from '../noyau/worldMap';
import { composerLeJeu } from './catalogue';
import { zonesDeLEcran } from './ecran/ensemble';
import type { Bouton, Element } from './elements';
import { envoyerLIntention, intentionDuGeste, lireGeste } from './geste';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from '../noyau/compagnies';
import { etatInitialDuJeu } from '../noyau/etatInitial';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const LIEU = lieuDeTest('bourg');
const FORGE = { id: etablissementDeTest('forge'), kind: { id: 'forgeron' }, label: 'Forge du Bourg' } satisfies PlaceService;
const FORGE_FERMEE = {
  id: etablissementDeTest('forge-fermee'), kind: { id: 'forgeron' }, label: 'Forge de la Guilde',
  when: { kind: 'flag', expr: 'invitation-de-la-guilde' }, refus: { texte: 'Réservée aux membres de la guilde.' },
} satisfies PlaceService;

function auBourg(progression: '4e' | '5e', services: PlaceService[]): Partie {
  const carriere = progression === '5e' ? 'soldat-5e' : 'soldat';
  const hero = withBourseMoney(createHero({
    idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: carriere, label: 'Porteur', seed: 7, progression: progression === '5e' ? progression : undefined,
  }), { gold: 100, silver: 0, brass: 0 }, idsDeTest);
  return creerPartie({
    ...etatInitialDuJeu(), screen: 'campaign', party: [hero], ...avecLaPosition(etatInitialDuJeu(), { lieu: LIEU }), scene: emptyScene('place', 2, 2), lieuOuvert: true,
    worldMap: { id: 'carte', label: 'Carte', routes: [], places: [
      { id: LIEU, label: 'Bourg', pos: { x: 0, y: 0 }, taille: 4, scene: { id: 'place' }, services },
    ] },
  }, { graine: 7, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
}

function rendre(partie: Partie) {
  const s = partie.etat();
  const fenetre = fenetreADessiner(s);
  const projection = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  return { fenetre, zones: zonesDeLEcran(s, projection, fenetre, null, null, []) };
}

const bouton = (elements: Element[], libelle: string) => elements.find((e): e is Bouton => e.type === 'bouton' && e.libelle === libelle)!;
const jouer = (partie: Partie, action: Bouton) => envoyerLIntention(partie, intentionDuGeste(partie.etat(), lireGeste(action.jeu)));

/** LDB 23 l.15 ; CRB 044 l.21-25 */
describe('achats d’interlude depuis l’écran de jeu', () => {
  it.each(['4e', '5e'] as const)('en %s, le groupe profite de l’échoppe entre l’événement et ses Activités', (edition) => {
    const partie = auBourg(edition, [FORGE, FORGE_FERMEE]);
    try {
      expect(rendre(partie).fenetre?.disposition).toBe('ecranDuLieu');
      partie.etat().ouvrirLInterlude(1);
      partie.envoyer({ type: 'ouvrirLaBoutique', args: [FORGE.id] });
      expect(partie.etat().merchant).toBeNull();
      tirerSansEffet(partie.etat);

      const { fenetre, zones } = rendre(partie);
      const avant = partie.etat();
      const hero = avant.party[0];
      const bourse = toBrass(bourseOf(hero));
      const budget = avant.interlude!.perHero[hero.id].left;
      expect(fenetre?.disposition).toBe('interlude');
      expect(avant.interlude?.phase).toBe('achats');
      expect(zones['fenetre.corps'].some((e) => e.id === 'repit/cloture')).toBe(false);
      expect(bouton(zones['fenetre.corps'], FORGE_FERMEE.label).refus).toBe(FORGE_FERMEE.refus.texte);
      expect(bouton(zones['fenetre.gestes'], 'Passer aux Activités')).toBeDefined();
      const revenus = edition === '5e' ? 'revenus-5e' : 'revenus';
      partie.envoyer({ type: 'fenetreChoisir', args: ['interlude', 'activite', revenus, hero.id] });
      expect(partie.etat().interlude?.perHero[hero.id].composition).toBeUndefined();

      jouer(partie, bouton(zones['fenetre.corps'], FORGE.label));
      validerLeLotDeDes(partie.etat);
      const magasin = partie.etat().merchant!;
      expect(rendre(partie).fenetre?.disposition).toBe('marchand');
      const etal = rendre(partie).zones['fenetre.corps'].flatMap((e) => (e.type === 'entite' && e.id.startsWith('etal/') ? e.elements : [])).filter((b) => b.type !== 'bouton' || !b.id.startsWith('facture/'));
      expect([etal.length > 0, etal.every((b) => b.type === 'bouton' && !!b.apercu?.pied)], 'chaque article de l’étal : l’aperçu de son entrée, sa source au pied').toEqual([true, true]);
      expect(magasin.entityId).toBe(placeServiceMerchantId({ lieu: LIEU, etablissement: FORGE.id }));
      partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      expect(partie.etat().interlude?.phase).toBe('achats');

      const article = magasin.stock.find((l) => l.qty > 0)!;
      const nombreDansLeSac = () => (partie.etat().party[0]?.items ?? []).filter((i) => i.trappingId === article.id).length;
      const ancienNombre = nombreDansLeSac();
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', article.id] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });
      expect(toBrass(bourseOf(partie.etat().party[0]))).toBeLessThan(bourse);
      const fermer = rendre(partie).zones['fenetre.gestes'].find((e): e is Bouton =>
        e.type === 'bouton' && 'type' in e.jeu && e.jeu.type === 'fenetreFermer')!;
      jouer(partie, fermer);
      expect(partie.etat().merchant).toBeNull();
      expect(nombreDansLeSac()).toBe(ancienNombre + 1);
      expect(partie.etat().interlude?.perHero[hero.id].left).toBe(budget);

      jouer(partie, bouton(rendre(partie).zones['fenetre.gestes'], 'Passer aux Activités'));
      expect(partie.etat().interlude?.phase).toBe('activities');
      const refus = partie.envoyer({ type: 'ouvrirLaBoutique', args: [FORGE.id] });
      expect(partie.etat().merchant).toBeNull();
      expect(ditParLAppel(partie, refus)).toEqual({ journal: [], refus: { motif: 'horsDesAchatsDInterlude' } });
      partie.envoyer({ type: 'fenetreChoisir', args: ['interlude', 'activite', revenus, hero.id] });
      expect(partie.etat().interlude?.perHero[hero.id].composition?.activite).toBe(revenus);
    } finally {
      partie.fermer();
    }
  });

  it.each([['sans échoppe', []], ['échoppe fermée', [FORGE_FERMEE]]] as const)('%s : l’interlude passe directement aux Activités', (_cas, services) => {
    const partie = auBourg('5e', [...services]);
    try {
      partie.etat().ouvrirLInterlude(1);
      tirerSansEffet(partie.etat);
      expect(partie.etat().interlude?.phase).toBe('activities');
      expect(bouton(rendre(partie).zones['fenetre.gestes'], 'Clore l’interlude')).toBeDefined();
    } finally {
      partie.fermer();
    }
  });
});
