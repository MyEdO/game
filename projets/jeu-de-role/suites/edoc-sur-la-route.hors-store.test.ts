/**
 * Le Compagnon sur la route (EDOC, pages 43, 86 à 89) : la fuite en diligence, Emmaretta et Klaus, Johann Gespenst, sur le paquet RÉEL.
 * Aucune donnée de fixture. #694
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre, aller, apprend, banc, dialogue, duo, entite, ferme, gagnes, get, heureDuJour, jouerLaCampagne, lancer, objectifs, passer, offertes, px, repondre, sonner, sous, suivre,
  toucher, tomber, unPas, voir, lire,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99;
const su = (id: string) => get().flags[`edoc-${id}`] === true;
const ou = () => get().scene?.id;
const possede = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).length;
/** `scene`, une partie avancée jusqu'aux drapeaux `flags`, dix couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, flags);
  creditBourse(get, banc.setState, get().party[0].id, { gold: 10, silver: 0, brass: 0 }, SOURCE_DE_TEST);
}

/** Un pas, et les pages que le lieu ouvre se referment. */
const entrer = () => { for (let k = 0; k < 4; k++) { unPas(); lire(); } };
/** La Königsplatz, l'arrivée et le passage de l'Empereur derrière soi. */
const surLaPlace = () => { aller(18, 7); lire(); aller(20, 12); lire(); };

describe('l’autre début (EDOC, page 43)', () => {
  /** Du portail du relais aux arbres : le virage reçoit `virage`, puis la soirée se rappelle à rebours. */
  function fuir(virage: number): void {
    lancer(duo()); if (!get().dialogue) unPas(); expect(dialogue()).toBe('edo-ch1-portail'); repondre('fuite');
    expect(dialogue()).toBe('edoc-fuite-au-galop');
    repondre('tirer', virage); expect(ou()).toBe('la-fuite'); unPas();
  }
  const seRappeler = () => {
    suivre('souffler', 'suite');
    if (get().pendingDesignationHeros) get().fenetreChoisir('designationHeros', 'heros', get().party[0].id);
    suivre('avis', 'suite', 'main', 'sac', 'ouvrir');
    for (let i = 0; i < 3 && get().document; i++) get().fenetreFermer('document');
    suivre('ou', 'altdorf');
  };

  it('le virage tient ou casse ; la soirée revient morceau par morceau, et l’héritage est dans le sac', () => {
    fuir(RATE); expect(dialogue()).toBe('edoc-fuite-ecrasee');
    seRappeler();
    expect([su('fuite-debout'), get().clues['edo-ch1-indice-heritage']?.stadeCourant, objectifs().includes('edoc-fuite')]).toEqual([true, 'poche', true]);
  });

  it('Maiers semée, on arrive à pied sur la Königsplatz, sans voiture ni cochers', () => {
    fuir(1); expect(dialogue()).toBe('edoc-fuite-posee'); seRappeler();
    aller(21, 10); expect(dialogue()).toBe('edoc-fuite-sabots');
    repondre('coucher'); expect(dialogue()).toBe('edoc-fuite-perdus'); repondre('fin');
    aller(33, 10); expect([ou(), su('fuite-jouee')]).toEqual(['altdorf-konigsplatz', true]);
    entrer(); expect(entite('konigsplatz-diligence')).toBeUndefined();
  });

  it('pris, on est rendu à la nuit par quelqu’un qui dit « Magister »', () => {
    fuir(1); seRappeler(); aller(21, 10); repondre('courir', RATE); tomber();
    expect([dialogue(), su('fuite-semes')]).toEqual(['edoc-fuite-delivres', true]);
  });

  it('à Weissbruck, Maiers est devant : les mains ouvertes, elle rentre enterrer ses hommes', () => {
    a('weissbruck', { 'edoc-fuite-jouee': true }); aller(26, 22);
    expect(dialogue()).toBe('edoc-maiers-le-papier');
    const avant = px(); repondre('papiers'); expect([dialogue(), gagnes(avant)]).toEqual(['edoc-maiers-manieres', [15, 15]]);
    repondre('fin'); expect(entite('sergent-maiers-a-weissbruck')).toBeUndefined();
  });

  it('ou on l’attend au bord du quai', () => {
    a('weissbruck', { 'edoc-fuite-jouee': true }); aller(26, 22); repondre('battre');
    abattre('sergent-maiers-a-weissbruck'); expect(dialogue()).toBe('edoc-maiers-vaincue');
  });
});

describe('Emmaretta (EDOC, pages 86 et 87)', () => {
  const RENCONTRE = 'emmaretta-a-la-croisee';
  function aLaCroisee(): void { a('croisee-des-chemins'); unPas(); suivre('laisser', 'percer', 'continuer', 'fin', 'suite', 'fin'); expect(dialogue()).toBe('edoc-emmaretta-apercue'); repondre('attendre'); expect([dialogue(), get().refus]).toEqual(['edoc-emmaretta-en-chemin', null]); }

  it('elle monte sur le toit, et Hultz conduit droit', () => {
    aLaCroisee(); suivre('ami', 'monter');
    expect([dialogue(), su('emmaretta-marche'), entite(RENCONTRE)]).toEqual(['edoc-emmaretta-sur-le-toit', true, undefined]);
  });

  it('la bourse coupée : les félins, un point de Corruption à craindre, et plus jamais Emmaretta', () => {
    aLaCroisee(); suivre('bourse', 'couper');
    const vie = get().party.map((h) => h.wounds.current); repondre('passer');
    expect(get().party.some((h, i) => h.wounds.current < vie[i])).toBe(true);
    expect([dialogue(), su('emmaretta-fachee'), entite(RENCONTRE)]).toEqual(['edoc-emmaretta-partie', true, undefined]);
    repondre('fin'); get().quitterLaScene('auberge-des-sept-rayons'); entrer(); expect(entite('emmaretta-au-feu')?.combat?.hiddenUntilCombat).toBe(true);
  });

  it('au feu, elle parle de Klaus ; la nuit de la lune se compte sur les doigts', () => {
    a('auberge-des-sept-rayons', { 'edoc-emmaretta-connue': true, 'edoc-emmaretta-marche': true }); apprend('savoir', 'astronomie');
    entrer(); voir('emmaretta-au-feu'); repondre('klaus'); expect(dialogue()).toBe('edoc-emmaretta-au-feu-confiance');
    suivre('suite', 'nuit'); expect(dialogue()).toBe('edoc-emmaretta-au-feu-lune');
    repondre('fin'); expect(su('emmaretta-au-feu-lune')).toBe(true);
  });

  it('trois rôdeurs pour vingt pistoles : deux grands chats se battent avec le groupe, puis il n’y a plus de chats', () => {
    a('auberge-des-sept-rayons', { 'edoc-emmaretta-connue': true, 'edoc-emmaretta-marche': true });
    entrer(); voir('emmaretta-au-feu'); suivre('dormir', 'aider');
    expect(get().battle!.combatants.filter((c) => c.id.startsWith('chat-d-emmaretta')).map((c) => c.faction ?? c.camp)).toHaveLength(2);
    abattre('rodeur-de-la-cour-1', 'rodeur-de-la-cour-2', 'rodeur-de-la-cour-3');
    expect([dialogue(), entite('chat-d-emmaretta-1'), su('emmaretta-amie')]).toEqual(['edoc-emmaretta-au-feu-fondus', undefined, true]);
  });

  const PLACE = { 'edo-ch1-clos': true, 'edoc-emmaretta-connue': true, 'edoc-emmaretta-marche': true };
  function auGuichet(): void { a('altdorf-konigsplatz', PLACE); surLaPlace(); aller(24, 10); expect(dialogue()).toBe('edoc-emmaretta-klaus-la-place'); }

  it('le registre penche : la bourse dessous, le guichetier a honte, Klaus sort, et quatre chats regardent passer les bateaux', () => {
    auGuichet(); repondre('oui'); voir('guichetier-du-guet'); suivre('klaus', 'penche', 'fin');
    suivre('klaus'); const avant = px(); repondre('honte');
    expect([dialogue(), gagnes(avant), su('emmaretta-klaus-libre')]).toEqual(['edoc-emmaretta-klaus-honte-ouvre', [25, 25], true]);
    suivre('fin', 'fin', 'fin'); expect([entite('klaus'), entite('emmaretta-sur-la-place')]).toEqual([undefined, undefined]);
    get().quitterLaScene('canal-de-weissbruck'); aller(33, 8); expect(dialogue()).toBe('edoc-emmaretta-sur-la-berge-quatre');
  });

  it('chaque façon ne se tente qu’une fois ; il reste toujours deux couronnes', () => {
    auGuichet(); repondre('oui');
    for (const id of ['loi', 'ami', 'serrure']) { voir('guichetier-du-guet'); repondre('klaus'); repondre(id, RATE); expect(dialogue()).toBe(`edoc-emmaretta-klaus-${id}-rate`); ferme(); }
    voir('guichetier-du-guet'); repondre('klaus'); expect(offertes()).toEqual(['penche', 'payer', 'partir']);
    const argent = sous(); repondre('payer'); expect([argent - sous(), su('emmaretta-klaus-libre')]).toEqual([480, true]);
  });

  it('laissé en cellule, ou retardé par les Lances croisées : la nouvelle attend à Weissbruck', () => {
    a('weissbruck', { 'edoc-emmaretta-connue': true, 'edoc-emmaretta-trop-tard': true }); aller(24, 17);
    expect(dialogue()).toBe('edoc-emmaretta-nouvelle-la-bete'); repondre('fin');
    a('altdorf-konigsplatz', { ...PLACE, 'edoc-emmaretta-trop-tard': true }); surLaPlace(); aller(24, 10); expect(dialogue()).not.toBe('edoc-emmaretta-klaus-la-place');
  });
});

describe('Un ami dans le besoin (EDOC, pages 88 et 89)', () => {
  function dansLesBois(clarte = 1): void {
    a('lances-croisees', { 'edoc-joyau-engage': true }); entrer(); sonner(22); aller(1, 26);
    expect(dialogue()).toBe('edoc-ami-depart-de-nuit'); repondre('partir'); unPas(); expect([ou(), dialogue()]).toEqual(['sanctuaire-de-taal', 'edoc-ami-la-bruine']);
    repondre('lanterne', clarte); ferme();
    aller(16, 12); expect(dialogue()).toBe('edoc-ami-la-hutte'); suivre('dehors', 'attendre'); expect(dialogue()).toBe('edoc-ami-aidez-moi');
  }

  it('ses os, sa tombe, sa sœur : quatre rubis', () => {
    dansLesBois(); repondre('rester'); suivre('suite', 'os', 'fin');
    toucher('ossements-de-johann', 'regarder'); passer(0); const avant = px(); suivre('nouer'); ferme(); expect([gagnes(avant), entite('johann-gespenst')]).toEqual([[10, 10], undefined]);
    aller(33, 14); repondre('jour'); expect([ou(), heureDuJour()]).toEqual(['auberge-des-sept-rayons', 8]);
    get().quitterLaScene('bogenhafen-gottenplatz'); entrer(); aller(39, 9); expect(dialogue()).toBe('edoc-ami-morr-le-paquet');
    const argent = sous(); suivre('tombe', 'fin'); expect(argent - sous()).toBe(480);
    get().quitterLaScene('bogenhafen-garten-weg'); sonner(23); ferme0(); expect(dialogue()).toBe('edoc-ami-la-nuit-bogenhafen-garten-weg-merci');
    suivre('fin', 'fin'); expect(objectifs()).toContain('edoc-greta');
    voir('greta-gespenst'); suivre('johann', 'cheval', 'prendre', 'fin'); expect(possede('rubis-de-johann')).toBeGreaterThan(0);
  });
  /** Un pas, la nuit tombée. */
  const ferme0 = () => { if (!get().dialogue) unPas(); };

  it('courir : la route appelle longtemps, et il n’y a plus personne à enterrer', () => {
    dansLesBois(RATE); repondre('fuir'); expect(dialogue()).toBe('edoc-ami-fuite'); repondre('fin');
    expect(entite('johann-gespenst')).toBeUndefined(); toucher('ossements-de-johann', 'regarder'); expect(dialogue()).toBe('edoc-ami-des-os');
  });
});
