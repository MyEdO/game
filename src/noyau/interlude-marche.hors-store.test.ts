/**
 * Le droit personnel issu du jet « What a Bargain! » et son achat par l'échoppe de l'intermède.
 * CRB 044 l.23 ; CRB 047 l.41.
 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { effetActif } from '../engine/conditions';
import { EFFET_DU_RABAIS_D_INTERMEDE } from '../engine/effetsActifs';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { draineCascade } from './cascade.testkit';
import { etatInitialDuJeu } from './etat';
import { poseSansEffet } from './interlude.testkit';
import { interludeEnVue } from './interludeEnVue';
import { contexteDAchat, devisDuPanier, prixDeLigne } from './merchantFlow';
import { marchandEnVue } from './marchandEnVue';
import { emptyScene } from './monde/scene';
import { creerPartie, type EntreesDeLaPartie, type Partie } from './partie';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { tableDIntermede } from './verdictsDInterlude';
import type { PlaceService } from './worldMap';

const LIEU = 'bourg';
const FORGE = { id: 'forge', kind: { id: 'forgeron' }, label: 'Forge du Bourg' } satisfies PlaceService;
const TITULAIRE = 'titulaire-du-rabais';
const PAYEUR = 'payeur-du-panier';

function preparerLaPartie(services: PlaceService[] = [FORGE], progression: '4e' | '5e' = '5e') {
  const entrees: EntreesDeLaPartie = {
    graine: 7, catalogue: composerLeJeu({ 'marche-mode': 'sans-disponibilite' }),
    cadence: 'manuel', desFixes: true, persisterLeHeros: () => {},
  };
  const party = [TITULAIRE, PAYEUR].map((id) => withBourseMoney(createHero({
    idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: progression === '5e' ? 'soldat-5e' : 'soldat', label: id,
    id, seed: 7, progression: progression === '5e' ? progression : undefined,
  }), { gold: 100, silver: 0, brass: 0 }, idsDeTest));
  const partie = creerPartie({
    ...etatInitialDuJeu(), screen: 'campaign', party, lieu: LIEU, scene: emptyScene('place', 2, 2), lieuOuvert: true,
    worldMap: { id: 'carte', label: 'Carte', routes: [], places: [
      { id: LIEU, label: 'Bourg', pos: { x: 0, y: 0 }, taille: 4, scene: { id: 'place' }, services },
    ] },
  }, entrees);
  return { partie, entrees };
}

function tirerLeRabais(partie: Partie) {
  partie.etat().ouvrirLInterlude(1);
  draineCascade(partie.etat, 200, (etape) => {
    if (!etape.table || etape.id !== `interlude-event-${TITULAIRE}`) return poseSansEffet(etape);
    return tableDIntermede(etape.table.tableId).entries.find((r) => r.id === 'what-a-bargain')!.min;
  });
}

function titulaire(partie: Partie) {
  return partie.etat().party.find((h) => h.id === TITULAIRE)!;
}

const droit = (partie: Partie) => effetActif(titulaire(partie), EFFET_DU_RABAIS_D_INTERMEDE);

describe('rabais personnel du marché d’intermède', () => {
  it('reprend le choix et le droit depuis une save, puis débite le devis du payeur désigné', () => {
    const { partie: premiere, entrees } = preparerLaPartie();
    let partie = premiere;
    try {
      tirerLeRabais(partie);
      expect(droit(partie)).toBeDefined();
      expect(effetActif(partie.etat().party.find((h) => h.id === PAYEUR)!, EFFET_DU_RABAIS_D_INTERMEDE)).toBeUndefined();
      partie.envoyer({ type: 'ouvrirLaBoutique', args: [FORGE.id] });
      const s = partie.etat();
      const m = s.merchant!;
      const contexte = contexteDAchat(s, m);
      const ligne = m.stock.find(({ id, qty }) => {
        const plein = prixDeLigne(m, id, contexte.ent, contexte.party);
        const demi = prixDeLigne(m, id, contexte.ent, contexte.party, 0.5);
        return qty >= 2 && plein !== null && demi !== null && toBrass(demi) > 0 && toBrass(demi) < toBrass(plein);
      })!;
      expect(ligne).toBeDefined();
      const id = ligne.id;
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'beneficiaireDuRabais', TITULAIRE] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', id] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', id] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'articleAuRabais', id] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payeur', PAYEUR] });
      expect(partie.etat().merchant?.cart).toEqual([{ id, qty: 2 }]);
      expect(partie.etat().merchant?.selectionRabais).toEqual({ beneficiaireId: TITULAIRE, articleId: id });
      const normal = prixDeLigne(m, id, contexte.ent, contexte.party)!;
      const reduit = prixDeLigne(m, id, contexte.ent, contexte.party, 0.5)!;
      const total = toBrass(normal) + toBrass(reduit);

      const texte = exporterLaSauvegarde(snapshotSave(partie.etat(), '2026-11-30T00:00:00Z'));
      const lue = lireSave(texte, null);
      expect(typeof lue).toBe('object');
      if (typeof lue === 'string') throw new Error(lue);
      const reprise = chargerLaSave(lue);
      partie.fermer();
      partie = creerPartie(reprise.etat, { ...entrees, graine: reprise.graine });
      const repris = partie.etat().merchant!;
      expect(droit(partie)).toBeDefined();
      expect(devisDuPanier(repris, contexteDAchat(partie.etat(), repris)).rabaisApplique)
        .toEqual({ beneficiaireId: TITULAIRE, articleId: id });
      expect(toBrass(marchandEnVue(partie.etat())!.panier.total)).toBe(total);
      const argentDuPayeur = () => toBrass(bourseOf(partie.etat().party.find((h) => h.id === PAYEUR)!));
      const avant = argentDuPayeur();
      const argentDuTitulaire = toBrass(bourseOf(titulaire(partie)));

      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });

      expect(avant - argentDuPayeur()).toBe(total);
      expect(toBrass(bourseOf(titulaire(partie)))).toBe(argentDuTitulaire);
      expect(droit(partie)).toBeUndefined();
      expect(partie.etat().merchant?.selectionRabais).toBeUndefined();
      expect(partie.etat().merchant?.pendingDistribution).toHaveLength(2);
    } finally {
      partie.fermer();
    }
  });

  it.each([true, false])('expire en passant aux Activités (échoppe ouverte au lieu : %s)', (avecEchoppe) => {
    const { partie } = preparerLaPartie(avecEchoppe ? [FORGE] : []);
    try {
      tirerLeRabais(partie);
      if (avecEchoppe) {
        expect(partie.etat().interlude?.phase).toBe('achats');
        expect(droit(partie)).toBeDefined();
        partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      }
      expect(partie.etat().interlude?.phase).toBe('activities');
      expect(droit(partie)).toBeUndefined();
    } finally {
      partie.fermer();
    }
  });
});

/** Les deux éditions déclarent leurs propres facteurs. La récolte ne sort pas du lieu cartographié. */
describe('conditions du marché pour la prochaine aventure', () => {
  const ALIMENT = 'nourriture-courses-journee';
  const BOISSON = 'biere-pinte';
  const LIMITE = 'cimeterre';
  const EXOTIQUE = 'miroir-a-main';
  const PREMIER = 'marchand-du-bourg';
  const SECOND = 'autre-marchand-du-bourg';

  function monterLeMarche(edition: '4e' | '5e', services = [FORGE], argentDuPayeur?: number, mj = false) {
    const { partie, entrees } = preparerLaPartie(services, edition);
    const scene = structuredClone(partie.etat().scene!);
    scene.ambientLight = 'jour';
    scene.entities.push({
      id: 'homonyme', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 },
      usable: { actions: [{ id: 'commercer', label: 'Offre sans commerce', flow: EMPTY_FLOW, minutes: 1 }] },
    });
    scene.entities.push(...[PREMIER, SECOND].map((id, x) => ({
      id, kind: 'personnage' as const, creature: { id: 'humain' }, pos: { x, y: 0 },
      merchant: { archetype: { id: 'armurier' }, settlement: 'village' as const, rayon: [ALIMENT, BOISSON, LIMITE, EXOTIQUE], buyMarkup: 1 },
    })));
    const copie = snapshotSave(partie.etat(), '2026-11-30T00:00:00Z');
    partie.fermer();
    const etat = chargerLaSave(copie).etat;
    const party = etat.party.map((h) => h.id === PAYEUR && argentDuPayeur !== undefined
      ? withBourseMoney(h, fromBrass(argentDuPayeur), idsDeTest) : h);
    return creerPartie({ ...etat, party, scene, net: { ...etat.net, ...(mj ? { gmSeat: 0 } : {}) } }, entrees);
  }

  function tirer(partie: Partie, source: string, cible: 'personnage' | 'region') {
    partie.etat().ouvrirLInterlude(1);
    draineCascade(partie.etat, 200, (etape) => {
      if (!etape.table || etape.kind !== (cible === 'region' ? 'evenementRegional' : 'evenementDInterlude')) return poseSansEffet(etape);
      return tableDIntermede(etape.table.tableId).entries.find((r) => r.id === source)!.min;
    });
  }

  function quotiteDuStock(partie: Partie, marchand: string) {
    return Object.fromEntries(partie.etat().merchantStocks[marchand].stock.map(({ id, qty }) => [id, qty]));
  }

  it.each([
    ['4e', 'meteo-defavorable', 'personnage', 12],
    ['5e', 'inclement-weather', 'region', 15],
    ['5e', 'local-crop-failure', 'region', 20],
  ] as const)('%s, %s : pose un seul facteur pour les aliments puis le purge à l’intermède suivant', (edition, source, cible, prix) => {
    const partie = monterLeMarche(edition);
    try {
      tirer(partie, source, cible);
      const avant = partie.etat();
      expect(avant.modificateursDuMarcheDIntermede).toHaveLength(1);
      expect(avant.modificateursDuMarcheDIntermede[0]?.source).toBe(source);
      const lue = lireSave(exporterLaSauvegarde(snapshotSave(avant, '2026-11-30T00:00:00Z')), null);
      if (typeof lue === 'string') throw new Error(lue);
      expect(chargerLaSave(lue).etat.modificateursDuMarcheDIntermede).toEqual(lue.data.modificateursDuMarcheDIntermede);
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ALIMENT] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', BOISSON] });
      const s = partie.etat();
      expect(toBrass(marchandEnVue(s)!.panier.total)).toBe(prix + 3);
      if (source === 'local-crop-failure') {
        const commerceHorsLieu = { ...s.merchant!, entityId: 'hors-du-bourg' };
        const hors = { ...s, lieu: null, scene: emptyScene('hors-du-bourg', 2, 2) };
        expect(toBrass(devisDuPanier(commerceHorsLieu, contexteDAchat(hors, commerceHorsLieu)).total)).toBe(13);
        const carte = s.worldMap!;
        const memeScene = { ...s, lieu: 'autre-bourg', worldMap: {
          ...carte, places: [...carte.places, { ...carte.places[0], id: 'autre-bourg' }],
        } };
        expect(toBrass(devisDuPanier(s.merchant!, contexteDAchat(memeScene, s.merchant!)).total)).toBe(13);
      }
      partie.envoyer({ type: 'fenetreFermer', args: ['marchand'] });
      partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      expect(partie.etat().modificateursDuMarcheDIntermede).toHaveLength(1);
      partie.etat().ouvrirLInterlude(1);
      expect(partie.etat().modificateursDuMarcheDIntermede).toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  function ouvrirParLInterlude(partie: Partie, marchand: string) {
    const ouverture = interludeEnVue(partie.etat())?.achats?.find((a) => a.id === `scene/${marchand}`);
    expect(ouverture?.refus).toBeNull();
    if (ouverture?.geste.verbe !== 'jouerAction') throw new Error(`offre absente : ${marchand}`);
    const [entite, action] = ouverture.geste.args;
    if (typeof entite !== 'string' || typeof action !== 'string') throw new Error(`offre invalide : ${marchand}`);
    partie.envoyer({ type: 'jouerAction', args: [entite, action] });
  }

  it('propose le rabais à l’étal au payeur qui n’a que la moitié du prix', () => {
    const partie = monterLeMarche('5e', [], 5);
    try {
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      expect(partie.etat().merchant).toBeNull();
      tirerLeRabais(partie);
      expect(partie.etat().interlude?.phase).toBe('achats');
      const heure = partie.etat().gameTime;
      expect(interludeEnVue(partie.etat())?.achats?.map((a) => a.id)).not.toContain('scene/homonyme');
      partie.envoyer({ type: 'jouerAction', args: ['homonyme', 'commercer'] });
      expect(partie.etat().gameTime).toBe(heure);
      expect(partie.etat().merchant).toBeNull();
      ouvrirParLInterlude(partie, PREMIER);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payeur', PAYEUR] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ALIMENT] });
      expect(partie.etat().merchant?.cart).toEqual([]);

      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'beneficiaireDuRabais', TITULAIRE] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'articleAuRabais', ALIMENT] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ALIMENT] });
      expect(toBrass(marchandEnVue(partie.etat())!.panier.total)).toBe(5);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });

      expect(toBrass(bourseOf(partie.etat().party.find((h) => h.id === PAYEUR)!))).toBe(0);
      expect(partie.etat().merchant?.pendingDistribution).toHaveLength(1);
      expect(droit(partie)).toBeUndefined();
    } finally {
      partie.fermer();
    }
  });

  it('garde la phase d’achats pendant le réassort du marchand de scène', () => {
    const partie = monterLeMarche('5e', [], undefined, true);
    try {
      tirerLeRabais(partie);
      ouvrirParLInterlude(partie, PREMIER);
      expect(partie.etat().pendingCascade?.purpose).toBe('test');
      expect(partie.etat().pendingCascade?.participants[0]?.kind).toBe('stockDuMarchand');
      partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      expect(partie.etat().interlude?.phase).toBe('achats');
      expect(droit(partie)).toBeDefined();
    } finally {
      partie.fermer();
    }
  });

  it('améliore un cran non exotique sur le stock frais et respecte celui qui existe', () => {
    const partie = monterLeMarche('5e');
    try {
      partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      const ancien = partie.etat().merchantStocks[PREMIER];
      expect(quotiteDuStock(partie, PREMIER)).toMatchObject({ [LIMITE]: 1, [EXOTIQUE]: 1 });
      partie.envoyer({ type: 'fenetreFermer', args: ['marchand'] });
      tirer(partie, 'glorious-weather', 'region');
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      expect(partie.etat().merchantStocks[PREMIER]).toEqual(ancien);
      expect(partie.etat().merchant?.stock).toEqual(ancien.stock);
      partie.envoyer({ type: 'fenetreFermer', args: ['marchand'] });
      partie.envoyer({ type: 'jouerAction', args: [SECOND, 'commercer'] });
      expect(quotiteDuStock(partie, SECOND)).toMatchObject({ [LIMITE]: 2, [EXOTIQUE]: 1 });
    } finally {
      partie.fermer();
    }
  });
});
