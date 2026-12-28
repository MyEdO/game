/** L'hôte texte dit d'une infraction l'acte, le dieu et le prix à côté de chaque réponse, et la foi du prêtre à sa fiche.
 *  LDB 40 l.25-31, l.100 ; MyEdO/game#7680 */
import { afterEach, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { mettreUneZoneEnPose, ouvrirUneInfraction, PRIX_DU_NAIN } from '../../src/scenes/infractionDeTest.testkit';
import { HEROS, scenario } from '../../src/scenes/test-scenarios/pretre-et-commandements';
import { departagerLInitiative, fermerLaTable, table, verbe } from './hote.testkit';
import { offresDeLaBarre, SANS_PISTE } from '../../src/hote/geste';
import { projeter, rendreLaFiche, rendreLaVue, rendreLesOffres } from './vue';

it('la vue dit chaque option et ce qu’elle engage', () => {
  const banc = ouvrirLeBanc();
  ouvrirUneInfraction(banc);
  expect(rendreLaVue(projeter(banc.getState(), 0, 0))).toEqual(expect.arrayContaining([
    'renoncer = Renoncer · Le geste est abandonné, sans Point de Péché.', `persister = Persister · ${PRIX_DU_NAIN}`,
  ]));
});

it('la fiche dit le dieu, les Points de Péché, les commandements et leur prix, les actes de pénitence, et rien d’un profane', () => {
  const banc = ouvrirLeBanc();
  ouvrirUneInfraction(banc);
  const fiche = rendreLaFiche(banc.getState(), HEROS.sigmar)!.join(' ').replace(/\s+/g, ' ');
  expect(fiche).toContain('Culte Sigmar · Points de Péché 0');
  expect(fiche).toContain('Commandements reconnus : S’en prendre à un Nain (2 Points de Péché)');
  expect(fiche).toContain('Tuer un serviteur du Chaos');
  expect(rendreLaFiche(banc.getState(), 'enemy-enc-commandements-0')!.join(' ')).not.toContain('Culte');
});

it('la zone en pose, l’outil des offres dit ses deux sorties et leur verbe (LDB 47 l.15, l.28)', () => {
  const banc = ouvrirLeBanc({ desFixes: true });
  mettreUneZoneEnPose(banc);
  const dites = rendreLesOffres(banc.getState(), offresDeLaBarre(banc.getState(), SANS_PISTE), { toutes: false }).join('\n');
  expect(dites).toContain('Renoncer au sort (il est perdu)');
  expect(dites).toContain('jetAnnuler');
  expect(dites).not.toContain('fin-de-tour');
});

afterEach(fermerLaTable);

it('la zone en pose sur une scène à cases, ses outils disent les sorties et les cases où elle se pose ; le geste dit la pose (LDB 47 l.15)', () => {
  const COMETE = 'comete-a-deux-queues';
  const seul = { ...scenario, id: 'comete-a-poser', construire: (...a: Parameters<typeof scenario.construire>) => {
    const { party, ...reste } = scenario.construire(...a);
    const pretre = party.find((h) => h.id === HEROS.sigmar)!;
    return { ...reste, party: [{ ...pretre, spells: [COMETE], talents: [...pretre.talents, { talentId: 'invocation', spec: 'sigmar', times: 1 }], skills: pretre.skills.map((k) => (k.id === 'priere' ? { ...k, advances: 170 } : k)) }] };
  } };
  const t = table(undefined, [seul]);
  t.nouvelle(seul.id, { graine: 7 });
  departagerLInitiative(t);
  t.jouer(verbe('fenetreValider', 'debutDuRound'));
  t.jouer(verbe('incanterLeSort', HEROS.sigmar, COMETE), verbe('jetLancer', 'cascade', `incantation-${HEROS.sigmar}-0`), verbe('jetValider', 'cascade'));
  const offres = t.lire('offres');
  expect([offres.erreur, offres.lignes.map((l) => l.split(' ')[0])]).toEqual([null, ['retour-zone', 'renoncement-zone']]);
  expect(t.lire('cases').lignes[0], 'chaque case de la scène de 12 sur 11').toBe('zones : pose 132');
  const posee = t.jouer(verbe('cliquerLaCase', { x: 11, y: 0 }));
  expect([posee.lignes[0], posee.texte.includes('renoncement-zone')]).toEqual(['appliqué : cliquerLaCase', false]);
  expect(t.lire('cases').lignes[0]).not.toContain('pose');
});
