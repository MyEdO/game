/**
 * GOUVERNER UNE VILLE EN SCÈNE (MyEdO/game#7769 ; MyEdO/game#7801) : ceux que chaque service montre debout, sa feuille et ses gestes
 * (`gouvernerEnScene`), au conseil d'une ville où un héros siège. EERC 100 l.63 ; MSR 04 l.327 ; EDOC 05 l.238-240
 */
import { describe, expect, it } from 'vitest';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import type { EtatDeVille } from '../noyau/etat';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { A, B, jouerLesOps } from '../noyau/tourDeCampagne.testkit';
import { deJours, enSaison, fermer, garnison, groupeDe, guet, milice, partie, sousLesFactionsDeTest, veille } from '../bancDeLaGarde.testkit';
import type { TenueAuCommerce } from './commerce';
import { dits, voies, vus } from './domaineEnScene.testkit';
import { gouvernerEnScene } from './villeGouvernee';

sousLesFactionsDeTest();

const SEMAINE = deJours(8);
const CONSEIL: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [
  { id: 'marchands', label: 'Les marchands', corps: 'Guilde', poids: 3, pourvu: 'election', ouvertA: [{ id: 'citadins' as never }], penchants: { commerce: 2 } },
  { id: 'temple', label: 'Le temple', pourvu: 'fonction', penchants: { foi: 2, humbles: 1 } },
] };
const ELU: EtatDeVille = { caisse: 1e6, tenus: { marchands: [{ id: 'mira' }] }, affaires: { 'regler-le-guet': { echeance: 1e9 } } };

/** La page de la ville A à l'état `ville`, sous le gouvernement `g`, ce que la page y tient `tenue` compris ; Mira est en `ou`. */
function page(ville: EtatDeVille, tenue: TenueAuCommerce = {}, { g = CONSEIL, ou = A }: { g?: Gouvernement; ou?: typeof A } = {}) {
  const party = [{ ...heros('mira', 40, []), career: 'marchand', careerLevel: 2 } as never];
  const o = enSaison(partie({ [A]: milice(40, guet(10, garnison(4))) }, { sous: SEMAINE, tenants: { [A]: GUILDE }, guets: { [A]: veille(10) }, gouvernements: { [A]: g }, party }), 'ete', SEMAINE);
  return fermer(o, () => {
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: ou } } } as never);
    return gouvernerEnScene({ ...o.partie.etat(), villes: { [A]: ville } }, tenue);
  });
}
const auService = (...args: Parameters<typeof page>) => page(...args)!;
const gestes = ({ feuille }: ReturnType<typeof auService>) => feuille.gestes!.map((b) => [b.libelle, b.refus]);

describe('la ville à gouverner en scène', () => {
  it('ailleurs qu’en ville gouvernée, aucune page', () => {
    expect(page(ELU, {}, { ou: B })).toBeNull();
  });

  it('les affaires : l’issue regardée se choisit, le vote se joue au pied ; ce qui l’a emporté sans élu est refusé', () => {
    const lue = auService(ELU, { service: 'affaires', voie: 'plus-d-hommes' });
    expect(voies(lue).map((b) => [b.libelle, b.presse])).toEqual([['Plus d’hommes au Guet', true], ['Moins d’hommes au Guet', false], ['Ne rien changer', false]]);
    expect(gestes(lue)).toEqual([['Plus d’hommes au Guet', null]]);
    expect(gestes(auService({ caisse: 1e6, affaires: ELU.affaires! }))).toEqual([['Moins d’hommes au Guet', 'Ce héros n’a pas de voix ici.']]);
    expect(dits(auService({ caisse: 0 }))).toEqual(['Rien à trancher en ce moment.']);
  });

  it('les voix : le conseil debout, où en est la décision et ce qu’il en faut, ou le seigneur qui décide ; les façons de peser', () => {
    const lues = (g: Gouvernement) => auService(ELU, { service: 'voix', sujet: { choisi: 'affaire/regler-le-guet', voie: 'moins-d-hommes' } }, { g });
    expect(vus(lues(CONSEIL)).map(([nom, , n]) => [nom, n])).toEqual([['Les marchands', 1], ['mira', 1], ['Le temple', 1]]);
    expect(lues(CONSEIL).comptes![0]).toMatchObject({ nom: 'Moins d’hommes au Guet', valeur: '3 voix', mesure: { nom: 'Il en faut 3', dit: '3 / 4' } });
    expect(lues({ ...CONSEIL, seigneur: { label: 'Le Baronnet' } }).faits).toContainEqual(expect.stringContaining('Le Baronnet'));
    expect(voies(auService(ELU, { service: 'voix' })).map((b) => b.libelle)).toEqual(['Convaincre', 'Faire pression', 'Soudoyer', 'Mentir', 'Parler à tout le conseil']);
  });

  it('les charges : le siège regardé, l’exigence, et qui se présente ; en élection, ses voix pour et contre', () => {
    const libre = auService({ caisse: 0 }, { service: 'charges' });
    expect(vus(libre)).toEqual([['Les marchands', 'À prendre', 1], ['Le temple', 'Pris', 1]]);
    expect([libre.feuille.sous, libre.feuille.scores!.map((x) => x.valeur), dits(libre)[0]]).toEqual(['Guilde · Élu', ['3 voix', 'Argent 3'], 'Ouvert à Citadins']);
    expect(gestes(libre)).toEqual([[expect.stringContaining('se présente'), null]]);
    const election = auService({ caisse: 0, scrutins: { marchands: { echeance: 1e9, candidat: { id: 'mira' }, dites: { temple: 'elire' } } } }, { service: 'charges' });
    expect(election.comptes!.map((c) => [c.nom, c.mesure!.nom, c.mesure!.dit])).toEqual([[expect.any(String), 'Il en faut 3', '1 / 4'], ['Un autre candidat', 'Il en faut 3', '0 / 4']]);
  });

  it('la ville : son humeur, sa caisse, ses règles ; l’élu propose un changement', () => {
    const lue = auService(ELU, { service: 'ville', choisi: 'regle/regler-l-impot', voie: 'impot-haut' });
    expect(lue.debout.map((x) => x.mesure?.nom)).toEqual(['Popularité', 'Hommes au poste', undefined]);
    expect(lue.comptes!.map((c) => c.id)).toEqual(['caisse', 'entrees', 'sorties']);
    expect(lue.feuille.sujets!.map((x) => [x.nom, x.tenu])).toEqual([['L’impôt', true], ['Le Guet', false], ['Les portes', false], ['Les rues', false]]);
    expect(gestes(lue)).toEqual([['Un impôt haut', null]]);
  });
});
