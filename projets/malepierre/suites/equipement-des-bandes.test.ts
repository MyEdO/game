/** Ce que chaque bande de Mordheim a en propre (MyEdO/game#5215) : l'équipement que seule vend la forge de son quartier et
 *  ce qu'il fait, les règles de ses unités, la bourse dont elle part. */
import { afterEach, describe, expect, it } from 'vitest';
import { apercuDeLEngagement, engagementDeLaRecrue, entreeDe, fabriqueLocale, fenetreDuJeu, type Combatant, type Id } from '../../../src/noyau';
import { collectionDuCatalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { trappingsEnVente } from '../../../src/data/schemas/catalogue/objets';
import { idDuMetier } from '../../../src/data/schemas/catalogue/libelles';
import { combattantDeTest } from '../../../src/engine/combattantDeTest.testkit';
import { parseRefKey } from '../../../src/engine/careerSlots';
import { itemFromTrappingById } from '../../../src/engine/items/gabarit';
import { trappingDuCatalogue } from '../../../src/engine/items/naissance';
import { weaponFromItem } from '../../../src/engine/items/lots';
import { effectivePsychTraits, isPsychImmune } from '../../../src/engine/psychology';
import { effectiveWeapon } from '../../../src/engine/weaponDamage';
import { chefDeGuerreDe } from '../../../src/noyau/monde/commandTeam';
import { freeAttackSourcesOf } from '../../../src/noyau/triggeredEffects';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { PROFILS } from '../contenu';
import { COMPOSITION, type Bande } from '../livre';
import { JEU, leverLaBande, partie as PARTIE } from '../partie';
import { ouvrirLaCampagne } from './bandes.testkit';

const CATALOGUE = composerLeJeu(COMPOSITION);
/** Par bande : ce que nul autre établissement de la cité ne vend. */
const EN_PROPRE: Partial<Record<Bande, readonly string[]>> = {
  'soeurs-de-sigmar': ['marteau-de-sigmar', 'fouet-d-acier', 'livre-saint'],
  repurgateurs: ['fer-a-braise', 'marteau-des-sorcieres'],
  'clan-eshin': ['griffes-de-poing', 'lame-suintante', 'etoile-de-malepierre', 'pistolet-a-malepierre', 'poudre-et-balles-en-malepierre'],
  'morts-vivants': ['livre-des-morts'],
  'peaux-vertes': ['boulet-et-chaine', 'champignons-de-folie'],
};
const AVEC_FORGE: readonly Bande[] = ['mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes', 'clan-eshin', 'morts-vivants', 'peaux-vertes'];

let ouverte: PartieDeLHote | undefined;
afterEach(() => {
  ouverte?.partie.fermer();
  ouverte = undefined;
});

describe('la forge de chaque bande', () => {
  sousLaCadence('auto');

  it.each(AVEC_FORGE)('« %s » : la sienne vend tout son étal, à un prix', (id) => {
    const o = (ouverte = ouvrirLaCampagne(1, [id]));
    leverLaBande(o, 1);
    const jusqua = (cle: string | null) => jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (cle && fenetreDuJeu(s)?.cle === cle ? true : null));
    jusqua(null);
    const s = o.partie.etat();
    const lieu = s.worldMap!.places.find((p) => p.compagnies?.some((c) => c.faction?.id === id))!;
    const forge = entreeDe('lieuxServices', lieu.services!.find((x) => x.id === 'forge')!.kind.id, s.catalogue)!;
    const { rayon } = entreeDe('merchants', forge.merchantArchetype!.id, s.catalogue)!;
    expect(rayon).toEqual(expect.arrayContaining([...(EN_PROPRE[id] ?? [])]));
    if (!s.lieuOuvert) auSiege(o, 'ouvrirLeLieu');
    auSiege(o, 'prendreLOffre', ['forge', 'entrer']);
    jusqua('marchand');
    const vendus = new Set(o.partie.etat().merchant!.stock.filter((l) => l.qty > 0).map((l) => parseRefKey(l.id).id));
    const offerts = new Set<string>(trappingsEnVente(s.catalogue).map((x) => x.id));
    expect(rayon!.filter((x) => offerts.has(x) && !vendus.has(x)), 'au rayon, jamais en vente').toEqual([]);
    expect((EN_PROPRE[id] ?? []).filter((x) => !vendus.has(x)), 'en propre, jamais en vente').toEqual([]);
  }, 60_000);

  it('ce qu’une bande a en propre ne se vend chez aucun autre marchand', () => {
    for (const [id, objets] of Object.entries(EN_PROPRE)) for (const objet of objets) {
      expect(entreeDe('trappings', objet, CATALOGUE)!.horsCommerce, `${id} : ${objet}`).toBe(true);
      const vendeurs = collectionDuCatalogue('merchants', CATALOGUE).filter((m) => m.rayon?.some((x) => (x as string) === objet) || JSON.stringify(m.curated ?? []).includes(`"${objet}"`));
      expect(vendeurs.map((m) => m.id), objet).toHaveLength(1);
    }
  });
});

/** L'arme `id` du catalogue. */
const arme = (id: string) => weaponFromItem(itemFromTrappingById(id, fabriqueLocale('arme'), undefined, undefined, CATALOGUE)!, undefined, undefined, undefined, CATALOGUE);

it('le marteau de Sigmar frappe plus fort les Possédés et les morts-vivants, et eux seuls', () => {
  const marteau = arme('marteau-de-sigmar');
  const face = (groups: string[]) => (effectiveWeapon(marteau, { cible: combattantDeTest({ groups } as never) } as never, CATALOGUE).damage as { flat: number }).flat;
  expect([face(['possedes']) - face([]), face(['mort-vivant']) - face([])]).toEqual([1, 1]);
});

it('le fouet d’acier frappe qui charge sa porteuse', () => {
  const porteuse = combattantDeTest({ items: [{ ...itemFromTrappingById('fouet-d-acier', fabriqueLocale('arme'), undefined, undefined, CATALOGUE)!, equipped: true }] } as never);
  expect(freeAttackSourcesOf(porteuse, trappingDuCatalogue(CATALOGUE), undefined, CATALOGUE).flatMap((x) => x.effects.map((e) => e.trigger))).toContain('onCharged');
});

describe('les règles propres de ses unités', () => {
  /** L'unité de métier `metier` que recrute la bande `id`. */
  const unite = (id: Bande, metier: string): Combatant => {
    const { partie } = (ouverte = ouvrirLaCampagne(1, [id]));
    const s = partie.etat();
    const heros = PROFILS[`recrues-${id}`]!.recrues.map((r, i) => apercuDeLEngagement(engagementDeLaRecrue(partie, s, r, i, id as Id<'faction'>)!, { ...s, prochainId: s.prochainId + i }, fabriqueLocale(`recrue-${i}`)));
    return heros.find((h) => idDuMetier(h, s.catalogue) === metier)!;
  };

  it.each(['capitaine-repurgateur', 'repurgateur-5e'])('« %s » hait les lanceurs de sorts', (metier) => {
    const h = unite('repurgateurs', metier);
    expect(effectivePsychTraits(h, CATALOGUE).filter((x) => x.type === 'haine').map((x) => x.cible)).toContain('lanceurs-de-sorts');
  });

  it('le flagellant n’a peur de rien', () => {
    expect(isPsychImmune(unite('repurgateurs', 'flagellant-5e'), undefined, CATALOGUE)).toBe(true);
  });

  it.each(AVEC_FORGE.concat('bande-de-mordheim'))('« %s » : son meneur, et lui seul, tient les siens devant la Peur', (id) => {
    const { partie } = (ouverte = ouvrirLaCampagne(1, [id]));
    const s = partie.etat();
    const menent = PROFILS[`recrues-${id}`]!.recrues.map((r, i) => apercuDeLEngagement(engagementDeLaRecrue(partie, s, r, i, id as Id<'faction'>)!, { ...s, prochainId: s.prochainId + i }, fabriqueLocale(`recrue-${i}`))!)
      .map((h) => !!chefDeGuerreDe(h, s.catalogue, 'resiste'));
    expect([menent[0], menent.filter(Boolean).length]).toEqual([true, 1]);
  });

  it('le Possédé est du Groupe que vise le marteau', () => {
    expect(entreeDe('creatures', 'possede', CATALOGUE)!.grantGroups).toContain('possedes');
  });

  it('les Sœurs comptent trois prêtresses au plus sous leur Matriarche, les Possédés deux mutants et trois gors', () => {
    const combien = (id: Bande, metier: string) => PROFILS[`recrues-${id}`]!.recrues.filter((r) => ('fiche' in r ? r.fiche.ref : r.plan) === metier).length;
    expect([combien('soeurs-de-sigmar', 'pretre-guerrier-de-sigmar'), combien('culte-des-possedes', 'mutant'), combien('culte-des-possedes', 'gor')]).toEqual([3, 2, 3]);
  });
});

it('Marienburg part avec un cinquième de couronnes de plus, dit avant le chef et versé avec lui', () => {
  const bourse = (id: Bande) => {
    const joueur = ouvrirLaPartieJoueur(PARTIE, { graine: 1, factions: [id] });
    ouverte = joueur.o;
    const { argent } = joueur.comptes();
    joueur.o.partie.fermer();
    ouverte = undefined;
    return argent.gold;
  };
  expect([bourse('bande-de-mordheim'), bourse('mercenaires-de-marienburg')]).toEqual([JEU.richesseDeDepartDeCompagnie!.gold, 66]);
});
