/**
 * GOUVERNER UNE VILLE EN ZONES (MyEdO/game#7769) : les services, les textes et les gestes que `zonesDeLaVille` donne au gabarit `commerce`,
 * au conseil d'une ville où un héros siège. EERC 100 l.63 ; MSR 04 l.327 ; EDOC 05 l.238-240
 */
import { describe, expect, it } from 'vitest';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import type { EtatDeVille } from '../noyau/etat';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { A, B, jouerLesOps } from '../noyau/tourDeCampagne.testkit';
import { deJours, enSaison, fermer, garnison, groupeDe, guet, milice, partie, sousLesFactionsDeTest, veille } from '../bancDeLaGarde.testkit';
import type { TenueAuCommerce } from './commerce';
import type { Bouton, Element, Entite } from './elements';
import { zonesDeLaVille } from './villeGouvernee';

sousLesFactionsDeTest();

const SEMAINE = deJours(8);
const CONSEIL: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [
  { id: 'marchands', label: 'Les marchands', corps: 'Guilde', poids: 3, pourvu: 'election', ouvertA: [{ id: 'citadins' as never }], penchants: { commerce: 2 } },
  { id: 'temple', label: 'Le temple', pourvu: 'fonction', penchants: { foi: 2, humbles: 1 } },
] };
const ELU: EtatDeVille = { caisse: 1e6, tenus: { marchands: [{ id: 'mira' }] }, affaires: { 'regler-le-guet': { echeance: 1e9 } } };

/** Les zones de la ville A à l'état `ville`, sous le gouvernement `g`, ce que la page y tient `tenue` compris ; Mira est en `ou`. */
function zones(ville: EtatDeVille, tenue: TenueAuCommerce = {}, { g = CONSEIL, ou = A }: { g?: Gouvernement; ou?: typeof A } = {}) {
  const party = [{ ...heros('mira', 40, []), career: 'marchand', careerLevel: 2 } as never];
  const o = enSaison(partie({ [A]: milice(40, guet(10, garnison(4))) }, { sous: SEMAINE, tenants: { [A]: GUILDE }, guets: { [A]: veille(10) }, gouvernements: { [A]: g }, party }), 'ete', SEMAINE);
  return fermer(o, () => {
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: ou } } } as never);
    return zonesDeLaVille({ ...o.partie.etat(), villes: { [A]: ville } }, tenue);
  });
}
const service = (z: ReturnType<typeof zones>, id: string): Entite => z!['commerce.services']!.find((x) => x.id === id)!;
const gestes = (e: Entite) => e.page!.elements.filter((x): x is Bouton => x.type === 'bouton').map((b) => [b.libelle, b.refus]);
const voies = (e: Entite) => e.page!.elements.flatMap((x) => (x.type === 'choix' ? x.valeurs : []));
/** Ce que dit un élément : son texte, ou son libellé et sa valeur. */
const dit = (e: Element): string => (e.type === 'ligne' ? e.texte : e.type === 'puce' ? `${e.libelle} ${e.valeur}`.trim() : e.type === 'jauge' ? `${e.libelle} ${e.texte}` : e.type === 'entite' ? `${e.nom} : ${e.elements.map(dit).join(', ')}` : '');
const dits = (es: readonly Element[]) => es.map(dit).filter(Boolean);

describe('la ville à gouverner en zones', () => {
  it('ailleurs qu’en ville gouvernée, aucune zone', () => {
    expect(zones(ELU, {}, { ou: B })).toBeNull();
  });

  it('les affaires : l’issue regardée se choisit, le vote se joue au pied ; ce qui l’a emporté sans élu est refusé', () => {
    const lue = service(zones(ELU, { service: 'affaires', voie: 'plus-d-hommes' }), 'affaires');
    expect(voies(lue).map((b) => [b.libelle, b.presse])).toEqual([['Plus d’hommes au Guet', true], ['Moins d’hommes au Guet', false], ['Ne rien changer', false]]);
    expect(gestes(lue)).toEqual([['Plus d’hommes au Guet', null]]);
    expect(gestes(service(zones({ caisse: 1e6, affaires: ELU.affaires! }), 'affaires'))).toEqual([['Moins d’hommes au Guet', 'Ce héros n’a pas de voix ici.']]);
    expect(dits(service(zones({ caisse: 0 }), 'affaires').page!.elements)).toContain('Rien à trancher en ce moment.');
  });

  it('les voix : la décision, ce qu’il en faut, ou le seigneur qui décide ; les façons de peser', () => {
    const tete = (g: Gouvernement) => dit(service(zones(ELU, { service: 'voix', sujet: { choisi: 'affaire/regler-le-guet', voie: 'moins-d-hommes' } }, { g }), 'voix').elements[0]);
    expect(tete(CONSEIL)).toBe('Moins d’hommes au Guet : Le Guet, Voix pour 3 / 4, Il en faut 3');
    expect(tete({ ...CONSEIL, seigneur: { label: 'Le Baronnet' } })).toContain('Décide Le Baronnet');
    expect(voies(service(zones(ELU, { service: 'voix' }), 'voix')).map((b) => b.libelle)).toEqual(['Convaincre', 'Faire pression', 'Soudoyer', 'Mentir', 'Parler à tout le conseil']);
  });

  it('les charges : le siège tenu, l’exigence, et qui se présente ; en élection, ses voix pour et contre', () => {
    const libre = service(zones({ caisse: 0 }), 'charges');
    expect(dits(libre.page!.elements)).toEqual(expect.arrayContaining(['Les marchands : Élu, À prendre', 'Le temple : Attaché à une fonction, Pris', 'Ouvert à Citadins', 'Statut exigé Argent 3']));
    expect(gestes(libre)).toEqual([[expect.stringContaining('se présente'), null]]);
    const election = service(zones({ caisse: 0, scrutins: { marchands: { echeance: 1e9, candidat: { id: 'mira' }, dites: { temple: 'elire' } } } }), 'charges');
    expect(dits(election.elements)).toEqual([expect.stringContaining('1 / 4, Il en faut 3'), 'Un autre candidat : Que le conseil préfère, Ses appuis 0 / 4']);
  });

  it('la ville : son humeur, sa caisse, ses règles ; l’élu propose un changement', () => {
    const lue = service(zones(ELU, { service: 'ville', choisi: 'regle/regler-l-impot', voie: 'impot-haut' }), 'ville');
    expect(dits(lue.elements)).toEqual([expect.stringContaining('Popularité'), expect.stringContaining('Guet et rues')]);
    expect(dits(lue.page!.elements)).toEqual(expect.arrayContaining([expect.stringContaining('Le Guet : Déjà au conseil, 10 sur 10'), 'Les portes : Marchandises, Libres', 'Les rues : 16 ouvriers, Tenues']));
    expect(gestes(lue)).toEqual([['Un impôt haut', null]]);
  });
});
