// @vitest-environment jsdom
/** Les courses d'Ubersreik, jouées dans la rue de la première demande au paiement. MyEdO/game#7262 */
import { afterEach, describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { adresse, promenerLeGroupe } from '../../../hotes/pions/promenade.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { toBrass, type LiensDeFiche, type RefDeTenue } from '../../../src/noyau';
import adresses from '../adresses.json';
import { contenu } from '../contenu';
import { partie } from '../partie';
import habitants from '../releve/habitants.json';
import places from '../releve/places.json';
import projet from '../ubersreik-projet.json';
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

/** Le groupe va au quartier `lieu`, y aborde `qui`, et lui donne ses `reponses` l'une après l'autre. */
function parler({ villes, section, etat, refermer }: Ville, lieu: string, qui: string, ...reponses: string[]) {
  const groupe = villes.slice(-1)[0].visite.groupe!;
  if (groupe.lieu() !== lieu) groupe.passer(lieu);
  expect(groupe.lieu(), lieu).toBe(lieu);
  groupe.aborder(qui, qui === 'hanne-du-pilier' ? adresse('dunkelfeucht', 'table-de-hanne') : undefined);
  for (const id of reponses) {
    expect(groupe.conversation()?.reponses.filter((r) => r.refus === null).map((r) => r.id), `${qui}, ${id}`).toContain(id);
    groupe.repondre(id);
    if (!section.hidden && !etat().document) refermer();
  }
  return groupe;
}
const bourse = ({ etat }: Ville) => etat().party.flatMap((h) => h.items ?? []).reduce((n, { money }) => n + (money ? toBrass(money) : 0), 0);
const portes = ({ etat }: Ville, id: string) => etat().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).length;
const objectifs = ({ etat }: Ville) => etat().objectives.map((o) => o.id);

/** La dernière fournée, du four à la barque ; rend ce qu'elle a fait gagner. */
function porterLePain(ville: Ville, chez: string, sousLePont: string) {
  const avant = bourse(ville);
  parler(ville, chez, 'berta', 'panier', 'porter', 'conge');
  parler(ville, sousLePont, 'joss-le-passeur', 'pain', 'conge');
  parler(ville, chez, 'berta', 'paye', 'conge');
  return bourse(ville) - avant;
}

describe('Les courses d’Ubersreik', () => {
  it('le pain de Berta ouvre la table de Hanne, reprise en chemin sans doubler ni le panier ni la paie', () => {
    let ville = enVille('Quartier des Marchands');
    const PAIN = 'panier-de-la-derniere-fournee', avant = bourse(ville);
    const fermee = parler(ville, 'dunkelfeucht', 'hanne-du-pilier');
    expect(ville.villes[0].dits.slice(-1)[0]).toBe('Seule la barque de Joss mène au pilier du milieu, et il ne prend que ceux qu’il connaît.');
    expect([fermee.conversation(), fermee.dedans()]).toEqual([null, undefined]);
    parler(ville, 'marchands', 'berta', 'panier', 'porter', 'conge');
    expect([portes(ville, PAIN), objectifs(ville)]).toEqual([1, ['derniere-fournee']]);

    ville.villes.slice(-1)[0].quitter();
    ville = enVille('Quartier des Marchands', undefined, ville.stockage);
    expect([portes(ville, PAIN), objectifs(ville)], 'la partie reprise').toEqual([1, ['derniere-fournee']]);
    expect(parler(ville, 'marchands', 'berta').conversation()?.reponses.map((r) => r.id), 'pas de second panier').toEqual(['conge']);
    parler(ville, 'marchands', 'berta', 'conge');

    parler(ville, 'dunkelfeucht', 'joss-le-passeur', 'pain', 'conge');
    expect(portes(ville, PAIN)).toBe(0);
    parler(ville, 'marchands', 'berta', 'paye', 'conge');
    expect([bourse(ville) - avant, objectifs(ville)]).toEqual([24, []]);
    expect(parler(ville, 'marchands', 'berta').conversation()?.reponses.map((r) => r.id), 'payés une fois').toEqual(['conge']);
    parler(ville, 'marchands', 'berta', 'conge');

    const chezHanne = parler(ville, 'dunkelfeucht', 'hanne-du-pilier');
    expect([chezHanne.dedans(), chezHanne.conversation()?.orateur?.id]).toEqual(['table-de-hanne', 'hanne-du-pilier']);
    chezHanne.repondre('conge');
    parler(ville, 'dunkelfeucht', 'joss-le-passeur');
    expect(chezHanne.dedans(), 'de retour sur la berge').toBeUndefined();
  }, 90_000);

  it('le sel de la Grise se quitte par les douanes ou se débarque de nuit, et la visiteuse de Niemberg apprend où est son frère', () => {
    const ville = enVille('Quartier des Marchands');
    porterLePain(ville, 'marchands', 'dunkelfeucht');
    parler(ville, 'morgenseite', 'hedwig', 'cherche', 'aider', 'conge');
    parler(ville, 'marktplatz', 'ruprecht', 'wendel', 'conge');
    parler(ville, 'teubrucke', 'elsa', 'barge', 'aider', 'conge');
    parler(ville, 'teubrucke', 'konrad', 'bordereau', 'conge');
    parler(ville, 'marchands', 'falk', 'sel', 'prendre', 'conge');
    expect(portes(ville, 'sac-de-sel-egare')).toBe(1);
    parler(ville, 'dunkelfeucht', 'joss-le-passeur', 'monter');
    const pilier = parler(ville, 'dunkelfeucht', 'wendel', 'soeur', 'promettre', 'conge');
    expect(pilier.dedans()).toBe('table-de-hanne');
    parler(ville, 'dunkelfeucht', 'hanne-du-pilier', 'conclave', 'attendre', 'conge');
    parler(ville, 'teubrucke', 'konrad', 'sac');
    expect([ville.section.hidden, ville.etat().document], 'la quittance se lit').toMatchObject([false, { documentId: 'quittance-des-quais' }]);
    ville.refermer();
    ville.refermer();
    expect(ville.section.hidden, 'rangée, la rue revient').toBe(true);
    ville.villes.slice(-1)[0].visite.groupe!.repondre('conge');
    const avant = bourse(ville);
    parler(ville, 'teubrucke', 'elsa', 'remettre', 'conge');
    expect(bourse(ville) - avant).toBe(48);
    parler(ville, 'morgenseite', 'hedwig', 'mensonge', 'conge');
    expect([bourse(ville) - avant, objectifs(ville)]).toEqual([60, []]);
    expect(ville.etat().flags).toMatchObject({ hedwig_croit: true, sel_quitte: true });
  }, 90_000);

  it('le linge de Trude se ramasse dans n’importe quel ordre', () => {
    const ville = enVille('La Marktplatz');
    parler(ville, 'teubrucke', 'trude', 'draps', 'collecter', 'conge');
    for (const [lieu, qui] of [['morgenseite', 'hedwig'], ['artisans', 'carla-satrioli'], ['marktplatz', 'hilde']]) parler(ville, lieu, qui, 'linge', 'conge');
    expect(portes(ville, 'ballot-de-linge')).toBe(3);
    const avant = bourse(ville);
    parler(ville, 'teubrucke', 'trude', 'rendre', 'conge');
    expect([bourse(ville) - avant, portes(ville, 'ballot-de-linge'), objectifs(ville)]).toEqual([24, 0, []]);
  }, 90_000);

  it('une course se transpose à d’autres quartiers par ses seules données', () => {
    const ville = enVille('La Marktplatz', partieRefaite((paquet) => {
      const scene = (id: string) => paquet.scenes.find((s) => s.id === `rencontre-${id}`) as unknown as { entities: { id: string; pos: object }[]; dialogues: { id: string }[] };
      const demenager = (qui: string, dialogues: string[], de: string, vers: string, pos: object) => {
        const [quittee, prise] = [scene(de), scene(vers)];
        prise.entities.push({ ...quittee.entities.find((e) => e.id === qui)!, pos });
        prise.dialogues.push(...quittee.dialogues.filter((d) => dialogues.includes(d.id)));
        quittee.entities = quittee.entities.filter((e) => e.id !== qui);
        quittee.dialogues = quittee.dialogues.filter((d) => !dialogues.includes(d.id));
      };
      demenager('berta', ['berta'], 'marchands', 'artisans', { x: 14, y: 15 });
      demenager('joss-le-passeur', ['joss', 'joss-cede', 'joss-refuse'], 'dunkelfeucht', 'teubrucke', { x: 9, y: 7 });
    }));
    expect(porterLePain(ville, 'artisans', 'teubrucke')).toBe(24);
  }, 90_000);

  it('qui donne une course dans la rue passe ses journées au quartier où le groupe le trouve', () => {
    const parAdresse = new Map(adresses.map((a) => [a.id, a])), parPlace = new Map(places.map((p) => [p.id, p]));
    const quartier = (ref: RefDeTenue) => {
      if ('adresse' in ref) return parAdresse.get(ref.adresse)!.lieu;
      const { x, z } = parPlace.get((ref as { place: string }).place)!;
      return adresses.filter((a) => a.lieu).reduce((p, a) => (Math.hypot(a.arrivee.x - x, a.arrivee.z - z) < Math.hypot(p.arrivee.x - x, p.arrivee.z - z) ? a : p)).lieu;
    };
    /** Où va l'habitant : à son ouvrage, et là où sa fiche le fait sortir. */
    const lieux = ({ emploi, habitudes = {} }: LiensDeFiche) => [...(emploi && 'ou' in emploi ? emploi.ou : emploi && 'tournee' in emploi ? emploi.tournee : []), ...Object.values(habitudes).flat()];
    const scenesDuLieu = (p: { services?: object[] }) => [p, ...(p.services ?? [])].map((q) => (q as { scene?: { id?: string } }).scene);
    const lieuDeLaScene = new Map(projet.worldMap.places.flatMap((p) => scenesDuLieu(p).map((q) => [q?.id, p.id] as const)));
    const enRue = projet.scenes.flatMap((s) => (s.entities as { id: string; kind: string }[]).filter((e) => e.kind === 'personnage' && habitants.some((h) => h.id === e.id)).map((e) => [e.id, lieuDeLaScene.get(s.id)] as const));
    expect(enRue.length).toBeGreaterThan(0);
    expect(enRue.map(([id]) => [id, [...new Set(lieux(habitants.find((h) => h.id === id) as unknown as LiensDeFiche).map(quartier))]]))
      .toEqual(enRue.map(([id, lieu]) => [id, [lieu]]));
  });
});
