/**
 * « Mort sur le Reik », chapitre 3 : le sentier, la mine et la tour d'Etelka Herzen (MSR, pages 45 à 53), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import {
  abattre,
  agir,
  aller,
  apprend,
  banc,
  combattant,
  contre,
  derniere,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  heros,
  heureDuJour,
  jouerLaCampagne,
  jouerLesTests,
  lancer,
  lire,
  objectifs,
  offertes,
  px,
  repondre,
  sonner,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, GRIS = 'grissenwald', SENTIER = 'sentier-des-cretes', CRETES = 'cretes-noires', MINE = 'mine-des-cretes-noires', TOUR = 'tour-d-etelka', ETAGE = 'tour-d-etelka-etage';
const EN_ROUTE = { 'edo-ch9-clos': true, 'msr-ch1-clos': true, 'msr-ch2-clos': true }, AU_CALME = { 'msr-cretes-guet-regle': true, 'msr-tour-garde-regle': true };
const NORD = [...[1, 2, 3, 4].map((i) => `gobelin-nord-${i}`), ...[1, 2, 3, 4, 5].map((i) => `loup-nord-${i}`)];
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
const refus = () => JSON.stringify(get().refus);
const portes = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((x) => x.trappingId === id).reduce((n, x) => n + (x.qty ?? 1), 0);
/** Une partie avancée jusqu'à la scène `scene`, à l'heure `heure`, sa page d'arrivée lue. */
function a(scene: string, flags: Record<string, boolean> = {}, heure = 12, membres = duo()): void {
  lancer(membres, scene, { ...EN_ROUTE, ...flags }); sonner(heure); unPas(); lire();
}

describe('le sentier (MSR, page 45)', () => {
  it('Durak : deux essais, une potion, ou la main', () => {
    a(SENTIER); apprend('guerison'); const xp = px(); aller(16, 11); expect(dialogue()).toBe('msr-sentier-mourant'); repondre('soigner', RATE); expect([dialogue(), su('gobelins-connus')]).toEqual(['msr-sentier-coule', true]); repondre('encore', 1);
    expect([dialogue(), su('ch3-durak-sauve'), gagnes(xp)]).toEqual(['msr-sentier-sauve', true, get().party.map(() => 25)]); repondre('fin'); expect(entite('durak-dimholt')).toBeUndefined();
    a(SENTIER); aller(16, 11); expect(offertes()).not.toContain('potion'); repondre('soigner', RATE); repondre('encore', RATE); expect([dialogue(), su('ch3-durak-sauve'), su('durak-regle')]).toEqual(['msr-sentier-mort', false, true]);
  });

  it('les loups dans la boue, puis deux kilomètres de montée', () => {
    a(SENTIER, { 'msr-durak-regle': true }); contre('les-traces'); agir('les-traces', 'regarder'); jouerLesTests(1); expect([dialogue(), su('gobelins-connus')]).toEqual(['msr-sentier-loups', true]); lire(); aller(15, 28); repondre('monter'); expect(ou()).toBe(CRETES);
  });
});

describe('les Crêtes Noires (MSR, pages 45 et 46)', () => {
  it('le guetteur dort de jour ; on passe, on l’attrape, ou il crie', () => {
    a(CRETES); aller(29, 14); expect(dialogue()).toBe('msr-cretes-guet-couche'); repondre('passer', 1); expect(su('cretes-guet-regle')).toBe(true);
    a(CRETES); aller(29, 14); repondre('silence', RATE); expect(dialogue()).toBe('msr-cretes-caillou'); repondre('armes'); abattre('guetteur-des-cretes'); expect([dialogue(), su('cretes-guet-regle')]).toEqual(['msr-cretes-le-chemin', true]);
    a(CRETES, {}, 22); aller(29, 14); expect(dialogue()).toBe('msr-cretes-guet-debout'); repondre('frapper'); tomber(); expect([ou(), su('tour-alertee')]).toEqual([SENTIER, true]);
  });

  it('à minuit, ils partent ; à cinq heures, ils rentrent', () => {
    a(CRETES, { 'msr-cretes-guet-regle': true }); toucher('les-buissons', 'attendre'); jouerLesTests(1); expect(dialogue()).toBe('msr-cretes-rassemblement'); repondre('bouger'); expect([su('gobelins-partis'), heureDuJour()]).toEqual([true, 0]); lire();
    get().quitterLaScene(MINE); unPas(); lire(); aller(19, 12); expect(dialogue()).toBe('msr-mine-nord-absents'); lire();
    get().quitterLaScene(ETAGE); unPas(); lire(); aller(16, 20); expect(dialogue()).toBeUndefined(); sonner(5); unPas(); expect(dialogue()).toBe('msr-etage-ils-rentrent'); repondre('filer'); expect([ou(), su('gobelins-partis'), su('nuit-sans-raid')]).toEqual([CRETES, false, true]);
    a(CRETES, { 'msr-cretes-guet-regle': true, 'msr-nuit-sans-raid': true }); toucher('les-buissons', 'attendre'); jouerLesTests(1); expect(dialogue()).toBe('msr-cretes-nuit-au-gite'); lire(); expect(su('nuit-sans-raid')).toBe(false);
    lancer(duo(), CRETES, { ...EN_ROUTE }); sonner(2); unPas(); expect([dialogue(), su('gobelins-partis')]).toEqual(['msr-cretes-de-raid', true]);
  });

  it('deux poutres enlevées enferment la mine', () => {
    a(CRETES, { ...AU_CALME, 'msr-gutbag-regle': true }); const xp = px(); toucher('entree-de-la-mine', 'traverses'); repondre('tirer', RATE); expect(dialogue()).toBe('msr-cretes-tient-encore'); repondre('encore'); repondre('tirer', 1);
    expect([dialogue(), su('mine-bouchee'), su('ch3-gobelins-finis'), gagnes(xp), objectifs()]).toEqual(['msr-cretes-bouchee', true, true, get().party.map(() => 75), expect.arrayContaining(['msr-ch3-retour'])]); lire();
    get().jouerAction('entree-de-la-mine', 'entrer'); expect(refus()).toContain('on gratte');
  });
});

describe('la mine (MSR, pages 46 et 47)', () => {
  it('trois dortoirs vidés, et la menace s’arrête avec leur chef', () => {
    a(CRETES, { ...AU_CALME, 'msr-gutbag-regle': true, 'msr-mine-est-vide': true, 'msr-mine-ouest-vide': true }); toucher('entree-de-la-mine', 'entrer'); expect(offertes()).toEqual(['lanterne', 'entrer', 'fin']); repondre('lanterne'); expect(ou()).toBe(MINE); unPas(); lire();
    const xp = px(); aller(19, 12); expect(dialogue()).toBe('msr-mine-nord-endormis'); repondre('silence', 1); abattre(...NORD); expect([dialogue(), su('mine-videe'), su('ch3-gobelins-finis'), gagnes(xp)]).toEqual(['msr-mine-silence', true, true, get().party.map(() => 75)]);
  });

  it('le wagonnet réveille tout le monde ; battus, ils se réveillent dedans', () => {
    a(MINE); contre('le-wagonnet'); agir('le-wagonnet', 'pousser'); repondre('deux', 1); expect([dialogue(), su('mine-reveillee')]).toEqual(['msr-mine-il-roule', true]); lire();
    aller(24, 18); expect(dialogue()).toBe('msr-mine-est-debout'); repondre('entrer'); tomber(); unPas(); expect([ou(), dialogue()]).toEqual([MINE, 'msr-mine-au-frais']);
  });

  it('cinq nains passent devant, et restent chez eux', () => {
    a(MINE, { 'msr-escorte-naine': true, 'msr-mine-est-vide': true, 'msr-mine-ouest-vide': true }); aller(19, 12); expect(offertes()).toEqual(['nains', 'reculer']); repondre('nains'); expect(combattant('mineur-de-l-escorte-1').camp).toBe('groupe'); abattre(...NORD); expect(dialogue()).toBe('msr-mine-rendue'); repondre('fin'); expect(su('escorte-naine')).toBe(false);
  });
});

describe('la tour d’Etelka (MSR, pages 48 à 51)', () => {
  it('un chapeau, deux captifs, une cuisinière et de la colle hystérique', () => {
    lancer(duo(), TOUR, EN_ROUTE); sonner(12); unPas(); expect(dialogue()).toBe('msr-tour-garde-assoupi'); repondre('passer', 1); expect(dialogue()).toBe('msr-tour-chapeau'); lire();
    aller(22, 11); expect(dialogue()).toBe('msr-tour-placard'); suivre('delier', 'fin'); expect([su('tour-placard-ouvert'), entite('gurda')]).toEqual([true, undefined]);
    aller(13, 6); expect(dialogue()).toBe('msr-tour-elle-cuisine'); suivre('suite', 'homme', 'ou', 'suite'); expect([su('ch3-piste-d-etelka'), objectifs()]).toEqual([true, expect.arrayContaining(['msr-ch3-etelka'])]);
    suivre('escorte', 'fin'); expect([su('boulette-en-ville'), entite('boulette-a-la-cuisine')]).toEqual([true, undefined]);
  });

  it('la nuit, elle est sous son lit ; insultée, elle tourne le dos', () => {
    a(TOUR, AU_CALME, 23); aller(13, 6); expect(dialogue()).toBe('msr-tour-cuisine'); lire(); aller(22, 6); suivre('sortir', 'dessous', 'suite', 'complice'); repondre('fin'); expect(su('boulette-fachee')).toBe(true);
    voir('boulette-sous-le-lit'); expect(offertes()).toEqual(['fin']);
    a(TOUR, AU_CALME, 12, [heros('Un', 1, 'voleur', 'halflings'), heros('Deux', 2, 'soldat')]); aller(13, 6); repondre('suite'); suivre('mootland', 'suite'); expect(offertes()).not.toContain('mootland');
  });

  it('les deux salons, leurs torches et leurs flèches ; les miroirs, de nuit', () => {
    a(TOUR, AU_CALME); aller(10, 13); expect(dialogue()).toBe('msr-tour-ouest-couches'); repondre('silence', 1); abattre(...[1, 2, 3, 4].map((i) => `gobelin-du-salon-ouest-${i}`)); lire(); contre('les-torches'); agir('les-torches', 'prendre'); expect(get().pendingLoot).toBeTruthy(); get().fenetreFermer('butin');
    a(TOUR, AU_CALME, 23); toucher('l-escalier', 'monter'); expect(dialogue()).toBe('msr-tour-miroirs'); repondre('armes'); abattre(...[1, 2, 3, 4].map((i) => `gobelin-du-salon-ouest-${i}`)); lire(); toucher('l-escalier', 'monter'); expect(ou()).toBe(ETAGE);
  });

  it('pendant le raid, quatre blessés à la moitié de leurs Blessures', () => {
    a(TOUR, { ...AU_CALME, 'msr-gobelins-partis': true }, 2); aller(10, 13); expect(dialogue()).toBe('msr-tour-ouest-blesses'); repondre('entrer'); expect(combattant('gobelin-du-salon-ouest-1').wounds.current).toBe(7); tomber(); expect(ou()).toBe(SENTIER);
  });

  it('le bureau : la porte, l’ours, le grimoire, la lettre', () => {
    a(ETAGE); aller(19, 9); expect(dialogue()).toBe('msr-etage-serrure'); repondre('forcer', RATE); repondre('encore'); repondre('forcer', 1); expect(su('etage-bureau-ouvert')).toBe(true); lire(); aller(22, 9); expect(dialogue()).toBe('msr-etage-ours'); lire();
    toucher('les-livres-d-etelka', 'chercher'); repondre('prendre'); expect(portes('grimoire')).toBe(1); lire(); contre('le-bureau'); agir('le-bureau', 'forcer'); jouerLesTests(1); repondre('prendre'); expect([dialogue(), su('ch3-piste-d-etelka'), portes('potion-de-guerison')]).toEqual(['msr-etage-lettre', true, 1]);
  });

  it('Gutbag perd un Round, puis supplie ; son butin ouvre le coffre', () => {
    a(ETAGE, { 'msr-mine-videe': true }); aller(16, 19); expect(dialogue()).toBe('msr-etage-robe'); suivre('attendre', 'armes'); expect(combattant('gutbag-dans-la-chambre').conditions?.some((x) => x.id === 'surpris')).toBe(true); const xp = px(); abattre('gutbag-dans-la-chambre');
    expect(dialogue()).toBe('msr-etage-supplie'); suivre('livrer', 'suite', 'fin'); expect([su('gutbag-livre'), su('gutbag-regle'), su('ch3-gobelins-finis'), gagnes(xp), portes('msr-bouclier-de-gutbag')]).toEqual([true, true, true, get().party.map(() => 75), 1]);
    contre('le-coffre-d-etelka'); agir('le-coffre-d-etelka', 'cle'); const avant = sous(); repondre('prendre'); expect(sous() - avant).toBe(7845); repondre('chercher', RATE); repondre('encore'); repondre('chercher', 1); expect([dialogue(), portes('msr-bague-a-la-couronne-rouge')]).toEqual(['msr-etage-rivet', 1]);
  });

  it('le portrait se reconnaît si l’on a vu sa cape au bord du Reik', () => {
    a(ETAGE, { 'msr-gutbag-regle': true, 'msr-ch3-etelka-apercue': true }); toucher('le-portrait', 'regarder'); expect(dialogue()).toBe('msr-etage-reconnue');
    apprend('crochetage'); lire(); contre('le-coffre-d-etelka'); agir('le-coffre-d-etelka', 'crocheter'); jouerLesTests(1); expect(su('etage-coffre')).toBe(true); derniere(); toucher('descente', 'descendre'); expect(ou()).toBe(TOUR); expect(banc.getState().scene!.id).not.toBe(GRIS);
  });
});
