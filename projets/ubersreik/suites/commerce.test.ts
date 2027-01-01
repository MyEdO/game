// @vitest-environment jsdom
/** Les échoppes et les services d'Ubersreik, tenus depuis la rue : achat, vente, refus, porte close, repos. MyEdO/game#7263 */
import { afterEach, describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { adresse, promenerLeGroupe } from '../../../hotes/pions/promenade.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { lieuEnVue, TIME_COST, toBrass } from '../../../src/noyau';
import adresses from '../adresses.json';
import { contenu } from '../contenu';
import { partie } from '../partie';
import evenements from '../releve/evenements.json';
import habitants from '../releve/habitants.json';
import { visites } from '../visites';
import { partieRefaite } from './promenade.testkit';

poserLEcranDeJsdom();
sousLaCadence('auto');
type Ville = ReturnType<typeof promenerLeGroupe>;
const ouvertes: Ville[] = [];
const fermer = () => ouvertes.splice(0).forEach((v) => v.fermer());
afterEach(fermer);
const enVille = (label: string, jeu = partie, stockage?: Parameters<typeof promenerLeGroupe>[4]) => {
  fermer();
  const ville = promenerLeGroupe(jeu, contenu, visites, label, stockage);
  ouvertes.push(ville);
  return ville;
};
const rue = (v: Ville) => v.villes.slice(-1)[0].visite.groupe!;
const tenancier = (service: string) => habitants.find((h) => 'service' in h && h.service === service)?.id;
/** Le groupe aborde qui tient `service` au quartier `lieu`. */
const aborder = (v: Ville, lieu: string, service: string) => {
  const groupe = rue(v);
  if (groupe.lieu() !== lieu) groupe.passer(lieu);
  groupe.aborder(tenancier(service), adresse(lieu, service));
  return groupe;
};
const bourse = ({ etat }: Ville) => etat().party.flatMap((h) => h.items ?? []).reduce((n, { money }) => n + (money ? toBrass(money) : 0), 0);
const portes = ({ etat }: Ville, id: string) => etat().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).length;
/** Le bouton ouvert de l'écran dont le geste finit par `verbe`. */
const bouton = ({ section }: Ville, verbe: string) => [...section.querySelectorAll<HTMLButtonElement>('[data-jeu]')].find((b) => {
  const jeu = JSON.parse(b.dataset.jeu!), { type, args } = jeu.suite?.slice(-1)[0] ?? jeu;
  return !b.disabled && b.getAttribute('aria-disabled') !== 'true' && (type === verbe || (type === 'fenetreChoisir' && args[1] === verbe));
});
const presser = (v: Ville, verbe: string) => {
  const b = bouton(v, verbe);
  expect(b, verbe).toBeDefined();
  b!.click();
};
const regarder = ({ section }: Ville, id: string) => section.querySelector<HTMLElement>(`[data-regard*='"${id}"']`)!.click();
const etal = ({ etat }: Ville) => new Map(etat().merchant!.stock.map((x) => [x.id, x.qty]));

describe('Le commerce d’Ubersreik, depuis la rue', () => {
  it('à la Boulangerie des Deux Sœurs, un achat se paie une fois et passe la sauvegarde ; un panier rendu ne coûte rien', () => {
    let v = enVille('Quartier des Marchands');
    const PAIN = 'nourriture-courses-journee', avant = bourse(v);
    aborder(v, 'marchands', 'boulangerie-des-deux-soeurs').repondre('entrer');
    const enRayon = etal(v).get(PAIN)!;
    presser(v, 'ajouterAuPanier');
    presser(v, 'oterDuPanier');
    expect([bourse(v), portes(v, PAIN), etal(v).get(PAIN)], 'le panier rendu').toEqual([avant, 0, enRayon]);
    presser(v, 'payer');
    const apres = [bourse(v), portes(v, PAIN)];
    expect([avant - apres[0], apres[1], etal(v).get(PAIN)]).toEqual([10, 1, enRayon - 1]);
    presser(v, 'fenetreFermer');
    expect([v.section.hidden, rue(v).conversation()?.reponses.map((r) => r.id)], 'on se reparle dans la rue').toEqual([true, ['entrer', 'laisser']]);
    rue(v).repondre('laisser');

    v.villes.slice(-1)[0].quitter();
    v = enVille('Quartier des Marchands', undefined, v.stockage);
    expect([bourse(v), portes(v, PAIN)], 'la partie reprise').toEqual(apres);
    aborder(v, 'marchands', 'boulangerie-des-deux-soeurs').repondre('entrer');
    expect(etal(v).get(PAIN), 'le rayon repris').toBe(enRayon - 1);

    regarder(v, 'vendre');
    presser(v, 'ajouterALaVente');
    presser(v, 'retirerDeLaVente');
    expect(bourse(v), 'le lot repris').toBe(apres[0]);
    presser(v, 'vendre');
    expect(bourse(v), 'la vente').toBeGreaterThan(apres[0]);
  }, 90_000);

  it('une bourse vide est refusée sans rien prendre, et une autre boutique vend une autre gamme', () => {
    const v = enVille('Quartier des Marchands');
    aborder(v, 'marchands', 'boulangerie-des-deux-soeurs').repondre('entrer');
    const pains = [...etal(v).keys()];
    for (let i = 0; bouton(v, 'payer') && i < 9; i++) presser(v, 'payer');
    const reste = bourse(v), ferme = v.section.querySelector<HTMLElement>('[data-touche="Entrée"][aria-disabled=true]')!;
    expect(ferme.textContent).toMatch(/Acheter.*Pas assez d’argent/);
    ferme.click();
    expect(bourse(v)).toBe(reste);
    presser(v, 'fenetreFermer');
    aborder(v, 'artisans', 'apothicairerie-de-cordelia').repondre('entrer');
    const simples = [...etal(v).keys()];
    expect([pains.length > 0, simples.length > 0, simples.filter((id) => pains.includes(id))]).toEqual([true, true, []]);
  }, 90_000);

  it('à la Maison du Pont, l’aubergiste loge le groupe, qui se réveille dans la rue ; une boutique que ses données ferment le dit', () => {
    const v = enVille('Quartier des Artisans', partieRefaite((paquet) => {
      const boulangerie = paquet.worldMap.places.flatMap((p): { id: string }[] => p.services ?? []).find((x) => x.id === 'pains-de-voyage')!;
      Object.assign(boulangerie, { when: { kind: 'flag', expr: 'jamais_leve' }, refus: { texte: 'Le four est froid.' } });
    }));
    const avant = bourse(v), { gameTime } = v.etat();
    const auberge = aborder(v, 'artisans', 'maison-du-pont');
    auberge.repondre('dormir');
    const lit = auberge.conversation()!.reponses.find((r) => r.id === 'nuit/commune')!;
    expect(lit).toMatchObject({ refus: null, marques: [{ genre: 'prix', texte: '1 pistole 10 sous' }] });
    auberge.repondre('nuit/commune');
    expect([avant - bourse(v), v.section.textContent?.includes('Nuit à l’auberge')], 'la nuit se raconte').toEqual([22, true]);
    presser(v, 'fenetreFermer');
    expect(v.etat().gameTime, 'la nuit est passée').not.toEqual(gameTime);

    const close = aborder(v, 'teubrucke', 'pains-de-voyage');
    expect(close.conversation()?.reponses.map((r) => [r.id, r.refus])).toEqual([['entrer', 'Le four est froid.'], ['laisser', null]]);
    close.repondre('entrer');
    expect([v.section.hidden, v.etat().merchant]).toEqual([true, null]);
  }, 90_000);
});

describe('Les établissements d’Ubersreik, depuis la rue', () => {
  it('le tableau d’annonces se lit sans personne en face ; un lieu qui n’a rien à offrir ne se propose pas', () => {
    const v = enVille('La Marktplatz'), groupe = rue(v), tableau = adresse('marktplatz', 'tableau-de-la-marktplatz');
    expect([groupe.sOffre(tableau), groupe.sOffre(adresse('marktplatz', 'guilde-des-medecins')), groupe.sOffre(adresse('marchands', 'boulangerie-des-deux-soeurs'))]).toEqual([true, false, false]);
    groupe.aborder(undefined, tableau);
    expect(groupe.conversation()).toMatchObject({ orateur: null, replique: 'Des annonces sont clouées au panneau.' });
    groupe.repondre('lire-l-avis-des-douanes');
    expect([v.section.hidden, v.etat().document]).toMatchObject([false, { documentId: 'avis-des-douanes' }]);
  }, 60_000);

  it('chaque genre d’établissement offre en rue ce que l’écran de son lieu offre, avec les mêmes refus', () => {
    const v = enVille('Quartier des Marchands'), genres = new Map<string, unknown>();
    for (const { lieu, service } of adresses) {
      if (!lieu || !service || service === 'table-de-hanne') continue;
      if (rue(v).lieu() !== lieu) rue(v).passer(lieu);
      const vu = lieuEnVue({ ...v.etat(), lieuOuvert: true })!.services.find((x) => x.id === service);
      const offerts = vu?.gestes.filter((g) => !g.jamais) ?? [], genre = offerts.map((g) => g.id).join();
      expect(rue(v).sOffre(adresse(lieu, service)), service).toBe(offerts.length > 0);
      if (!offerts.length || genres.has(genre)) continue;
      const groupe = aborder(v, lieu, service);
      genres.set(genre, service);
      expect(new Map(groupe.conversation()!.reponses.filter((r) => r.id !== 'laisser').map((r) => [r.id, r.refus !== null])), service).toEqual(new Map(offerts.map((g) => [g.id, g.refus !== null])));
      groupe.repondre('laisser');
    }
    expect(genres.size).toBeGreaterThan(5);
  }, 90_000);

  it.each([
    ['marktplatz', 'theatre-des-varietes', 'attendre-le-lever-du-rideau', 'pirates-de-la-teufel'],
    ['marktplatz', 'grand-temple-de-sigmar', 'attendre-les-vepres', 'vepres-de-sigmar'],
  ])('à %s, %s fait attendre son prochain événement, à l’heure que la ville lui donne, une fois passée la sauvegarde', (lieu, service, offre, evenement) => {
    let v = enVille('La Marktplatz');
    const { debut, adresse: ou } = evenements.find((e) => e.id === evenement)!, jour = Math.floor(v.etat().gameTime / 1440);
    expect(adresses.find((a) => a.id === ou)).toMatchObject({ lieu, service });
    const { reponses } = aborder(v, lieu, service).conversation()!;
    rue(v).repondre(reponses.find((r) => r.id.includes(offre))!.id);
    const heure = () => [Math.floor(v.etat().gameTime / 1440) - jour, v.etat().gameTime % 1440, rue(v).lieu()];
    const attendue = [0, debut + 2 * TIME_COST.dialogue, lieu];
    expect(heure()).toEqual(attendue);
    v = enVille('La Marktplatz', undefined, v.stockage);
    expect(heure(), 'à la reprise').toEqual(attendue);
  });
});
