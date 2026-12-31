/** La pierre habitée brisée par un geste de la partie : l'esprit s'en libère à la fin de l'appel (`acheverLAppel`), quelle que soit la casse. VDM 77 l.29 */
import { poserLInventaire } from '../engine/items/pose';
import { expect, it } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { findSpellById } from '../data';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import type { Jeu } from './etat';
import { creerPartie, etatInitialDuJeu, type EtatDeJeu, type Intention, type Partie } from './index';

const [ESPRIT, SORT, RITUEL] = ['elementaire-mineur', 'deforgeage-arcanique', 'art-de-la-malediction'];

/** Un mage qui sait `sort`, et tient une pierre où il a lié un esprit, seul objet qu'il porte. */
function mage(sort: string, spec: string): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Mage', seed: 1 });
  h.characteristics = { ...h.characteristics, intelligence: 90, 'force-mentale': 90, initiative: 99, agilite: 99 };
  h.talents = [...h.talents, { talentId: 'magie-des-arcanes', spec, times: 1 }];
  h.skills = [...h.skills, { id: 'focalisation', spec, characteristic: 'force-mentale', advances: 200 }, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 100 }];
  h.spells = [sort];
  h.loadouts = [{ id: 'nu' }];
  h.activeLoadoutId = 'nu';
  poserLInventaire(h, [itemFromTrappingById('rubis-igne', idsDeTest)!]);
  return h;
}

/** Ouvre une partie à ce mage dans la scène d'essai, joue `corps`, et la ferme. */
function avec(heros: Combatant, corps: (partie: Partie, jouer: (type: string, ...args: unknown[]) => void) => void): void {
  const partie = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: [heros], flags: {} } as EtatDeJeu, { graine: 7, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
  const jouer = (type: string, ...args: unknown[]) => void partie.envoyer({ type, args } as unknown as Intention);
  try {
    jouer('lancerLaScene', testScene());
    corps(partie, jouer);
  } finally {
    partie.fermer();
  }
}
const lui = (p: Partie): Combatant => (p.etat().battle?.combatants ?? p.etat().party).find((c) => c.label === 'Mage')!;
const pierre = (p: Partie) => lui(p).items!.find((i) => i.trappingId === 'rubis-igne')!;
const etape = (p: Partie) => { const c = p.etat().pendingCascade; return c?.participants[c.cursor]; };
const lier = (p: Partie) => applyOps(lui(p), [{ op: 'poserLEtatDeLObjet', etat: { id: 'habite' }, esprit: { id: ESPRIT } }] as GameOp[], { catalogue: p.etat().catalogue, auteurId: null, idNeuf: idsDeTest, objet: pierre(p).uid });
/** L'étape courante, chacun de ses gestes envoyé à la partie : le d100 à `de`, le choix à `choix`. */
const avancer = (p: Partie, de: number, choix?: string) => avanceEtapeCascade(() => new Proxy(p.etat(), {
  get: (etat, cle) => { const v = etat[cle as keyof typeof etat]; return typeof v === 'function' ? (...args: unknown[]) => p.envoyer({ type: cle, args } as unknown as Intention) : v; },
}) as unknown as Jeu, () => de, () => choix);
const drainer = (p: Partie, de: number) => { for (let i = 0; i < 60 && etape(p); i++) avancer(p, de); };

it('par un Sort qui détruit un objet magique, dans la mêlée (HEPG 42 l.35)', () => {
  avec(mage(SORT, 'haute-magie'), (p, jouer) => {
    drainer(p, 5);
    jouer('lancerLeCombat', 'enc-mutants');
    drainer(p, 5);
    jouer('fenetreValider', 'debutDuRound');
    drainer(p, 5);
    lier(p);
    const esprits = () => p.etat().battle!.combatants.filter((c) => c.creatureId === ESPRIT).map((c) => c.camp);
    jouer('incanterLeSort', lui(p).id, SORT, lui(p).id);
    if (p.etat().battle!.action === 'incantation') jouer('cliquerLaCase', lui(p).pos, lui(p).id);
    expect([etape(p)?.kind, esprits()]).toEqual(['incantation', []]);
    lesDesA(5, 2, () => drainer(p, 2));
    expect([pierre(p).destroyed, pierre(p).etat, esprits()]).toEqual([true, undefined, ['groupe']]);
  });
});

it('par un Rituel échoué qui la visait (VDM 12 l.50)', () => {
  avec(mage(RITUEL, garanti(findSpellById(RITUEL)!.ritual?.domains, RITUEL, 'Domaines du Rituel')[0]!), (p, jouer) => {
    drainer(p, 5);
    lier(p);
    const esprits = () => p.etat().fichesDesPnj.filter(({ fiche }) => fiche.creatureId === ESPRIT).map(({ fiche }) => fiche.camp);
    jouer('focaliserLeSort', lui(p).id, RITUEL);
    while (etape(p) && etape(p)!.kind !== 'tourDuRituel') avancer(p, 5, etape(p)!.kind === 'objetDuRituel' ? pierre(p).uid : undefined);
    expect([etape(p)?.kind, pierre(p).destroyed, esprits()]).toEqual(['tourDuRituel', undefined, []]);
    avancer(p, 5, 'renoncer');
    drainer(p, 5);
    expect([pierre(p).destroyed, pierre(p).etat, esprits()]).toEqual([true, undefined, ['groupe']]);
  });
});
