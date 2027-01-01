/** Ce que l'écran dit d'une infraction : son prix avant l'attaque, le port et l'Activité, et la foi du prêtre à sa fiche.
 *  LDB 40 l.25-31 ; MyEdO/game#7680 */
import { describe, expect, it } from 'vitest';
import { MINUTES_PER_DAY } from '../engine/clock';
import { poserLEtat } from '../engine/poseDesEtats';
import { catalogueDu } from '../engine/catalogueDu';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import type { Jeu } from '../noyau/index';
import { catalogueDuBanc, ouvrirLeBanc } from '../noyau/banc.testkit';
import { auContact, heroDuDuel } from '../noyau/combatDeTest.testkit';
import { attackPlan } from '../noyau/combat/resolution';
import { bancDeLInterlude } from '../noyau/interlude.testkit';
import { testScene } from '../scenes/scene.testkit';
import { choiceStep, openSequence } from '../noyau/rollSeam';
import { zonesDeLEcran } from './ecran/ensemble';
import type { Bouton, Element, Entite } from './elements';
import { zonesDeLaFiche } from './fiche';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { EMPTY_FLOW } from '../engine/flowCore';
import { texteAuJournal } from './journal';
import { fixtureText } from '../i18n/fixtureText';

const zones = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 9, offres: 99, cibles: 9, gestes: 9, entites: 9 }), fenetreADessiner(etat), null, null, []);
const beni = (dieu: string): Combatant['talents'] => [{ talentId: 'beni', spec: dieu, times: 1 }];
const pretre = (dieu: string): Combatant => ({ ...heroDuDuel(), talents: beni(dieu), sinPoints: 2 });
/** Chaque bouton de `es`, ceux de leurs entités et de leurs choix compris. */
const boutons = (es: readonly Element[]): Bouton[] => es.flatMap((e) => (e.type === 'bouton' ? [e] : e.type === 'entite' ? boutons(e.elements) : e.type === 'choix' || e.type === 'liste' ? e.valeurs : []));

describe('l’aperçu d’une attaque', () => {
  const apercu = (dieu: string, loin: boolean) => {
    const banc = ouvrirLeBanc();
    const jouer = banc.getState;
    banc.setState({ party: [pretre(dieu)] });
    jouer().lancerLaScene(testScene());
    jouer().lancerLeCombat('enc-mutants');
    jouer().fenetreValider('debutDuRound');
    banc.abandonner();
    const { H, E, patch } = auContact(jouer());
    if (loin) E.pos = { x: 13, y: 10 };
    poserLEtat(E, 'inconscient', 1, catalogueDu(jouer()), { auteur: null });
    banc.setState({ battle: { ...patch.battle!, movementUsed: loin ? 1 : 0 } });
    if (loin) {
      const plan = attackPlan(jouer, H, E);
      expect(plan.kind, 'témoin').toBe('deplacementEtAttaque');
      if (plan.kind === 'deplacementEtAttaque') banc.setState((s) => ({ battle: { ...s.battle!, preview: { ...plan, targetId: E.id } } }));
    } else jouer().cliquerLeCombattant(E.id);
    const [ligne] = zones(jouer())['combat.apercu'];
    return { genre: jouer().battle!.preview?.kind, prix: ligne.page?.elements.find((e) => e.id === 'infraction'), detail: ligne.detail, armes: ligne.page?.elements.some((e) => e.id === 'arme') };
  };

  it('au contact comme au bout d’un déplacement, il dit le dieu trahi et le Péché', () => {
    expect(apercu('ranald', false)).toMatchObject({ genre: 'attaque', prix: { texte: 'Infraction (Ranald) : 3 Points de Péché', ton: 'alerte' }, detail: 'Infraction (Ranald) : 3 Points de Péché', armes: true });
    expect(apercu('ranald', true)).toMatchObject({ genre: 'deplacementEtAttaque', prix: { texte: 'Infraction (Ranald) : 3 Points de Péché' }, armes: true });
  });
  it('un geste que le dieu admet n’en dit rien', () => {
    expect(apercu('ulric', false)).toMatchObject({ prix: undefined, detail: null });
  });
});

describe('la fiche', () => {
  const fiche = (dieu: string, objet?: string) => {
    const banc = ouvrirLeBanc();
    const h = { ...pretre(dieu), items: [itemFromTrappingById('chemise-de-mailles', idsDeTest, undefined, undefined, catalogueDuBanc())!] };
    banc.setState({ party: [h], battle: null });
    return zonesDeLaFiche(banc.getState(), { porteur: h.id, ...(objet === undefined ? {} : { objet: objet === 'mailles' ? h.items[0].uid : objet }) });
  };

  it('dit le culte, qui ouvre sa page, les Points de Péché et le prix de chaque commandement reconnu', () => {
    const cat = catalogueDuBanc();
    const { commandements = [], penitences = [] } = entreeDe('gods', 'taal', cat)!;
    const actes = [...penitences, ...entreeDe('regles', 'actes-de-foi', cat)!.actesDeFoi!.penitencesDeTousLesCultes];
    const prix = (n: number) => `${n} Point${n > 1 ? 's' : ''} de Péché`;
    expect([commandements.length > 0, penitences.length > 0, actes.length > penitences.length], 'témoin : ses commandements, ses pénitences, celles de tout culte').toEqual([true, true, true]);
    const foi = fiche('taal')['fiche.sections'].find((s) => s.id === 'section/prieres')!.elements.filter((e) => e.id.startsWith('foi/'));
    expect(foi.map((e) => e.type === 'puce' && [e.id, e.libelle, e.valeur])).toEqual([
      ['foi/culte', 'Culte', 'Taal'], ['foi/peche', 'Points de Péché', '2'],
      ...commandements.map((k) => [`foi/commandement/${k.id}`, k.label, prix(k.peche)]),
      ...actes.map((a) => [`foi/penitence/${a.id}`, a.label, null]),
    ]);
    const puces = foi.flatMap((e) => (e.type === 'puce' ? [e] : []));
    expect(puces.every((p) => p.apercu && p.jeu), 'chaque puce de la foi se survole et s’ouvre').toBe(true);
    const dits = puces[0].apercu!.lignes!;
    expect(dits).toContainEqual(expect.objectContaining({ nom: 'Commandements reconnus', valeur: commandements.map((k) => `${k.label} (${prix(k.peche)})`).join(' ; ') }));
    expect(dits.some((l) => l.valeur.includes(actes.map((a) => a.label).join(' ; ')))).toBe(true);
    expect(boutons(fiche('taal', 'foi/peche')['fiche.objet']).map((b) => b.jeu)).toContainEqual({ compendium: { geste: 'suivre', categorie: 'characteristics', id: 'peche' } });
    expect(boutons(fiche('taal', 'foi/culte')['fiche.objet']).map((b) => b.jeu)).toContainEqual({ compendium: { geste: 'suivre', categorie: 'gods', id: 'taal' } });
  });

  it('dit la Pénitence de la semaine faite, et ce que lève chaque Pénitence due', () => {
    const banc = ouvrirLeBanc();
    const h = { ...pretre('taal'), actesReconnus: { 'gods/taal/penitence': 0 } };
    applyOps(h, [{ op: 'suppressTalents', talents: [{ id: 'beni' }], penitences: 1 }, { op: 'suppressTalents', talents: [{ id: 'invocation' }], penitences: 2 }], { auteurId: null, idNeuf: idsDeTest, label: 'Excommunication' });
    const dits = (gameTime: number) => {
      banc.setState({ party: [h], battle: null, gameTime });
      return zonesDeLaFiche(banc.getState(), { porteur: h.id })['fiche.sections'].find((s) => s.id === 'section/prieres')!.elements
        .flatMap((e) => (e.type === 'puce' && /^foi\/(semaine|due)/.test(e.id) ? [[e.libelle, e.valeur]] : []));
    };
    const dues = [['Béni', 'jusqu’à la prochaine Pénitence achevée'], ['Invocation', 'jusqu’à 2 Pénitences achevées']];
    expect(dits(1)).toEqual([['Pénitence de la semaine', 'Suivante dès le 8 Nachhexen 2512 CI'], ...dues]);
    expect(dits(30 * MINUTES_PER_DAY)).toEqual(dues);
  });

  it('« Porter » dit au détail ce que l’objet coûterait', () => {
    const porter = (dieu: string) => boutons(fiche(dieu, 'mailles')['fiche.objet']).find((b) => b.id === 'porter')!.detail;
    expect([porter('taal'), porter('sigmar')]).toEqual(['Infraction (Taal) : 1 Point de Péché', null]);
  });
});

it('l’Activité que le dieu réprouve le dit au détail, à son choix et à sa pratique', () => {
  const { banc, id } = bancDeLInterlude();
  banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, talents: beni('shallya') })) }));
  banc.getState().fenetreChoisir('interlude', 'activite', 'tripot', id);
  const heros = Object.values(zones(banc.getState())).flat().find((e): e is Entite => 'type' in e && e.type === 'entite' && e.id === `repit/${id}`)!;
  const dits = boutons(heros.elements).filter((b) => b.detail === 'Infraction (Shallya) : 1 Point de Péché');
  expect(dits.map((b) => (b.id === 'pratiquer' ? b.id : b.libelle))).toHaveLength(2);
});

it('l’offre qu’un effet pousse dans la séquence d’un autre geste titre la fenêtre', () => {
  const banc = ouvrirLeBanc();
  const h = pretre('sigmar');
  banc.setState({ party: [h], battle: null });
  const offre = (kind: 'choixDeclenche' | 'volontaireDeFlux') => {
    banc.setState({ pendingCascade: null });
    openSequence(banc.getState, banc.setState, { title: fixtureText('Attaque'), icon: 'action/attaquer', purpose: 'test',
      steps: [choiceStep({ id: 'offre', kind, actorId: h.id, label: t('codex.fiche.penitences'), options: [{ key: 'oui', label: t('valeur.oui') }, { key: 'non', label: t('valeur.non') }], defaultChoice: 'non' })!] });
    return fenetreADessiner(banc.getState())!.titre;
  };
  expect([offre('choixDeclenche'), offre('volontaireDeFlux')]).toEqual([t('codex.fiche.penitences'), 'Attaque']);
});

it('la garde de Conscience dit sa règle une fois, au survol comme au volet, et le journal nomme le dieu', () => {
  const banc = ouvrirLeBanc();
  const h = heroDuDuel();
  const flow = { kind: 'test' as const, test: { characteristic: 'force-mentale' as const, difficulty: 'accessible' as const }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW };
  const lignes = applyOps(h, [{ op: 'gardeDesCommandements', flow }], { auteurId: null, idNeuf: idsDeTest, caster: pretre('sigmar'), label: 'Bénédiction de Conscience', source: { kind: 'sort', id: 'benediction-de-conscience' }, defaultDurationRounds: 6 });
  banc.setState({ party: [h], battle: null });
  const regle = 'Avant tout geste qui enfreint un commandement (Sigmar), Test de Force Mentale Accessible (+20) ; raté, le geste n’a pas lieu';
  const f = zonesDeLaFiche(banc.getState(), { porteur: h.id, objet: 'garde/0' });
  const garde = Object.values(f).flat().flatMap((e) => ('elements' in e ? e.elements : [e])).find((e) => e.id === 'garde/0' && e.type === 'puce')!;
  expect(garde).toMatchObject({ valeur: 'Sigmar', detail: regle, apercu: { texte: regle } });
  const volet = (f['fiche.objet'][0].page!.elements).flatMap((e) => (e.type === 'ligne' ? [e.texte] : []));
  expect(volet.filter((l) => l.includes('Force Mentale'))).toEqual([regle]);
  expect(lignes.map((l) => texteAuJournal(l, banc.getState()))).toEqual([expect.stringMatching(/ est sous .*Conscience pendant 6 Rounds : avant tout geste qui enfreint un commandement \(Sigmar\), Test/)]);
});
