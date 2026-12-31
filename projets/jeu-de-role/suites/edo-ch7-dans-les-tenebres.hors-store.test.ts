/**
 * Chapitre 7 (EDO 47 à EDO 54) sur le paquet RÉEL, joué de la plaque à la note de l’auberge : la descente, les canaux et leurs dangers,
 * le corps, le temple et son gardien, les Piques Croisées, le retour. Aucune donnée de fixture. #691
 */
import { afterEach, describe, expect, it } from 'vitest';
import { resetDesFixes, setDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import { constaterLesMisesHorsDeCombat } from '../../../src/noyau/combat/finDeCombat';
import { checkPartyWiped } from '../../../src/noyau/partyWipe';
import {
  abattre, agir, aller, banc, cachee, dialogue, duo, entite, gagnes, get, heureDuJour, jouerLaCampagne, lancer, objectifs, offertes, parler, passerLaNuit, px,
  repondre, sous, suivre, tomber,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(resetDesFixes);
const RUE = 'fin-du-voyage', EGOUTS = 'egouts-de-bogenhafen', CAVE = 'piques-croisees-la-cave';
const RATE = 99;
const su = (id: string) => get().flags[`edo-ch7-${id}`] === true;
const noeud = () => get().dialogue?.nodeId;
const porte = (heros: number, etat: string) => get().party[heros].conditions?.find((e) => e.id === etat)?.value ?? 0;
const effets = (heros: number) => (get().party[heros].activeEffects ?? []).map((e) => e.effectId).filter(Boolean);
const indices = () => Object.keys(get().clues ?? {}).filter((i) => i.startsWith('edo-ch7-')).map((i) => i.replace('edo-ch7-indice-', '')).sort();
const tient = (objet: string) => get().party.some((h) => h.items?.some((i) => i.trappingId === objet));

/** Apprend au premier héros la Compétence `id` (`spec`). */
const apprend = (id: string, spec: string) => banc.setState((s) => ({ party: s.party.map((h, i) => (i ? h : { ...h, skills: [...h.skills, { id, spec, characteristic: 'intelligence' as const, advances: 20 }] })) }));
/** Le groupe sous la plaque, une bourse en poche. */
function enBas(flags: Record<string, true> = {}): void {
  lancer(duo(), EGOUTS, { 'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch6-egouts': true, ...flags });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 5, silver: 0, brass: 0 });
}
/** Le groupe devant l’auberge, la nuit finie sous terre. */
function dehors(flags: Record<string, true> = {}): void {
  lancer(duo(), RUE, { 'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch6-egouts': true, 'edo-ch7-sorti': true, ...flags });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 5, silver: 0, brass: 0 });
}
/** Pose le groupe en (x, y), chaque dé du meneur à la valeur que `des` donne à son nom, à 1 sans elle. */
function pasTire(x: number, y: number, des: Record<string, number>): void {
  const vus = new Set<string>();
  setDesFixes(true);
  aller(x, y);
  for (let i = 0; i < 20 && get().pendingCascade; i++) {
    const p = get().pendingCascade!, etape = p.participants[p.cursor], nom = Object.keys(des).find((n) => String(etape.meta?.opsDeCle).includes(n));
    if (etape.kind !== 'valeurLieeDe') break;
    if (nom) vus.add(nom);
    get().jetImposerLeResultat('cascadeTirage', nom ? des[nom] : 1, etape.id);
    get().jetValider('cascade');
  }
  resetDesFixes();
  expect([...vus].sort(), 'dés tirés').toEqual(Object.keys(des).sort());
}

describe('la plaque (EDO 48)', () => {
  function aLaPlaque(): void {
    lancer(duo(), RUE, { 'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch6-egouts': true });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: [] })) }));
    aller(28, 14); parler('recrue-a-la-plaque');
  }
  it('sans lumière on ne descend pas ; la lanterne de la recrue en main, on est en bas', () => {
    aLaPlaque();
    expect(offertes()).not.toContain('descendre');
    suivre('noir', 'lanterne', 'noter');
    expect([tient('lanterne'), su('carte')]).toEqual([true, true]);
    repondre('descendre');
    expect([get().scene?.id, objectifs().includes('edo-ch7-temple'), porte(0, 'a-terre')]).toEqual([EGOUTS, true, 0]);
  });

  it('l’échelle mal pendue : le premier tombe au canal, 5 PX, souillé jusqu’au bain', () => {
    aLaPlaque();
    const avant = px();
    suivre('noir', 'bougies'); repondre('descendre', RATE, 1);
    expect([get().scene?.id, gagnes(avant), su('souille'), effets(0), porte(0, 'a-terre'), porte(0, 'surpris')]).toEqual([EGOUTS, [5, 5], true, ['souille'], 0, 0]);
    const h = get().party[0], social = h.characteristics.sociabilite;
    expect(h.activeEffects?.find((e) => e.effectId === 'souille')?.passive).toEqual([{ op: 'charMod', characteristic: 'sociabilite', mod: -Math.floor(social / 2) }]);
  });
});

describe('les collecteurs (EDO 49)', () => {
  it('la piste du gobelin se trouve au conduit, se perd au carrefour, se retrouve', () => {
    enBas(); aller(51, 35); agir('conduit-du-gobelin', 'regarder');
    repondre('perception', 1); expect(dialogue()).toBe('edo-ch7-piste'); repondre('fin');
    aller(26, 21); if (dialogue() !== 'edo-ch7-piste-perdue') repondre('fin');
    expect(dialogue()).toBe('edo-ch7-piste-perdue');
    repondre('perception', 1); expect(dialogue()).toBe('edo-ch7-piste-reprise');
  });

  it('un canal se saute, d’une rive à l’autre et retour ; manqué, on boit la tasse', () => {
    enBas(); aller(25, 19); aller(24, 19);
    expect(dialogue()).toBe('edo-ch7-canal');
    repondre('sauter', 1);
    expect([dialogue(), get().partyPos]).toMatchObject([undefined, { x: 23, y: 19 }]);
    aller(24, 19); repondre('sauter', RATE);
    expect([get().partyPos, su('souille'), effets(0), effets(1)]).toMatchObject([{ x: 25, y: 19 }, true, ['souille'], ['souille']]);
    expect(get().party.every((h) => (h.diseases ?? []).length > 0)).toBe(true);
  });

  it('l’échelle du Guet fait un pont ; reculer rend la rive', () => {
    enBas(); aller(45, 19); if (dialogue()) repondre('fin'); agir('echelle-du-guet', 'regarder'); repondre('decrocher');
    aller(15, 19); aller(15, 20);
    repondre('echelle'); expect(get().partyPos).toMatchObject({ x: 15, y: 21 });
    aller(15, 20); repondre('fin'); expect([get().partyPos, su('souille')]).toMatchObject([{ x: 15, y: 21 }, false]);
    aller(45, 19); agir('echelle-du-guet', 'regarder'); expect(noeud()).toBe('barreaux');
    suivre('remonter', 'monter'); expect(dialogue()).toBe('edo-ch7-sortie');
  });

  it('un petit collecteur salit tout le monde, une demi-heure durant', () => {
    enBas({ 'edo-ch7-premier-danger': true });
    const t = get().gameTime;
    aller(32, 9); expect(dialogue()).toBe('edo-ch7-le-tuyau-du-nord');
    repondre('fin', 1);
    expect([get().gameTime - t >= 30, effets(0), effets(1)]).toEqual([true, ['souille'], ['souille']]);
  });
});

describe('les rencontres (EDO 50)', () => {
  /** Le premier tronçon foulé, son danger tiré sur `egout`. */
  const danger = (egout: number, des: Record<string, number> = {}, [x, y] = [36, 21]) => { enBas(); pasTire(x, y, { egout, ...des }); };

  it('l’amibe : la flamme la chasse, 10 PX ; l’arme aussi ; ou la fuite', () => {
    danger(3); expect([dialogue(), cachee('amibe-des-egouts')]).toEqual(['edo-ch7-amibe', false]);
    let avant = px();
    repondre('flamme'); expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch7-amibe-recule', [10, 10]]);
    danger(3); avant = px();
    repondre('battre'); abattre('amibe-des-egouts');
    expect([dialogue(), gagnes(avant), entite('amibe-des-egouts')]).toEqual(['edo-ch7-amibe-vaincue', [10, 10], undefined]);
    repondre('fin');
    danger(3); repondre('ceder', 1); expect(dialogue()).toBe('edo-ch7-amibe-semee');
  });

  it('l’amibe a le dessus : on se réveille dans la gelée', () => {
    danger(3); repondre('battre'); tomber();
    expect([dialogue(), get().party.every((h) => h.wounds.current > 0)]).toEqual(['edo-ch7-amibe-repue', true]);
  });

  it('chauves-souris et rats : chacun esquive, ou tombe', () => {
    danger(10); expect(dialogue()).toBe('edo-ch7-chauves-souris'); repondre('fin', 1); expect(get().pendingCascade ?? null).toBeNull();
    danger(30); expect(dialogue()).toBe('edo-ch7-rats'); repondre('fin', RATE);
    expect([su('souille'), porte(0, 'a-terre')]).toEqual([true, 0]);
  });

  it('la moisissure reste où elle est, et se contourne', () => {
    danger(20, { couleur: 2 }); expect(dialogue()).toBe('edo-ch7-moisissure');
    repondre('passer'); expect(dialogue()).toBe('edo-ch7-spores'); repondre('fin', 1);
    aller(37, 21); aller(36, 21); expect(dialogue()).toBe('edo-ch7-moisissure');
    repondre('contourner', 1); expect(dialogue()).toBe('edo-ch7-moisissure-evitee');
  });

  it('le méthane : compris, on passe dans le noir, 5 PX ; sinon, il fait très clair', () => {
    danger(45); expect(dialogue()).toBe('edo-ch7-methane');
    const avant = px();
    expect(offertes()).not.toContain('savoir'); apprend('savoir', 'geologie');
    repondre('savoir', 1); expect(dialogue()).toBe('edo-ch7-methane-compris');
    repondre('eteindre'); expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch7-methane-passe', [5, 5]]);
    const des = () => { for (let i = 0; i < 6 && get().pendingCascade; i++) { get().jetImposerLeResultat('cascadeTirage', 40, get().pendingCascade!.participants[get().pendingCascade!.cursor].id); get().jetValider('cascade'); } };
    danger(45); setDesFixes(true); get().fenetreChoisir('dialogue', 'reponse', 'avancer'); des(); resetDesFixes();
    expect(dialogue()).toBe('edo-ch7-explosion'); repondre('fin', RATE);
    expect([noeud(), su('gaz-brule'), porte(0, 'a-terre'), porte(0, 'assourdi') > 0]).toEqual(['apres', true, 0, true]);
  });

  it('l’obstacle, le chemin qui cède, le voleur', () => {
    danger(95); expect(dialogue()).toBe('edo-ch7-obstacle'); repondre('fin', RATE);
    expect(dialogue()).toBe('edo-ch7-obstacle-senti'); repondre('fin', 1); expect(porte(0, 'surpris')).toBe(0);
    danger(60); expect(dialogue()).toBe('edo-ch7-chemin'); repondre('fin', RATE);
    expect(dialogue()).toBe('edo-ch7-chemin-cede'); repondre('fin', 1); repondre('fin');
    aller(37, 21); aller(36, 21); expect(dialogue()).toBe('edo-ch7-chemin-encore');
    danger(38); expect(dialogue()).toBe('edo-ch7-voleur'); repondre('suivre', 1);
    expect([dialogue(), get().partyPos]).toMatchObject(['edo-ch7-voleur-perdu-la', { x: 23, y: 32 }]);
  });
});

describe('le corps dans le canal (EDO 51 l.56-68)', () => {
  it('Gottri reconnu, 5 PX ; les griffes comparées ; la plaque scellée', () => {
    enBas({ 'edo-ch6-pilori-vu': true, 'edo-ch5-corps-vu': true }); aller(33, 19);
    expect(dialogue()).toBe('edo-ch7-rat'); suivre('attendre', 'fin');
    const avant = px();
    agir('corps-dans-le-canal', 'regarder'); repondre('repecher', 1);
    expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch7-gottri', [5, 5]]); suivre('regarder', 'fin');
    agir('corps-dans-le-canal', 'regarder'); expect(noeud()).toBe('la');
    repondre('comparer', 1); expect(dialogue()).toBe('edo-ch7-comparaison-fine'); repondre('fin');
    agir('corps-dans-le-canal', 'regarder'); suivre('plaque'); repondre('grimper', 1); repondre('traces', 1); repondre('fin');
    expect(indices()).toEqual(['gottri', 'griffes', 'plaque']);
  });

  it('le rat se défend', () => {
    enBas(); aller(33, 19); repondre('chasser'); abattre('rat-sur-le-corps');
    expect(dialogue()).toBe('edo-ch7-rat-mort'); repondre('fin', 1);
    agir('corps-dans-le-canal', 'regarder'); repondre('repecher', 1);
    expect(dialogue()).toBe('edo-ch7-gottri');
  });
});

describe('le temple (EDO 51 l.78-106)', () => {
  /** Devant le gardien, la peur surmontée. */
  function devantLui(): void {
    enBas(); aller(11, 21); expect(dialogue()).toBe('edo-ch7-porte'); repondre('bois', 1); repondre('fin');
    aller(10, 24); expect(dialogue()).toBe('edo-ch7-temple');
    suivre('suite', 'suite'); repondre('fin', 1);
    expect([dialogue(), cachee('gardien-du-temple')]).toEqual(['edo-ch7-demon', false]);
  }
  it('il parle : le bassin, le mouchoir, et l’on ressort, 20 PX', () => {
    devantLui(); apprend('savoir', 'theologie');
    const avant = px();
    repondre('theologie', 1); expect(dialogue()).toBe('edo-ch7-demon-nomme'); suivre('fin', 'entendu', 'os');
    repondre('mouchoir', 1); expect(dialogue()).toBe('edo-ch7-demon-cede'); repondre('fin');
    expect([get().partyPos, gagnes(avant), tient('bassin-a-trois-cavites'), tient('mouchoir-brode-f-s')]).toMatchObject([{ x: 11, y: 21 }, [20, 20], true, true]);
    expect(indices()).toEqual(['bassin', 'empreinte', 'heraut', 'mouchoir', 'octogramme']);
  });

  it('attaqué et vaincu, 20 PX, et le buffet s’ouvre une fois', () => {
    devantLui();
    const avant = px();
    repondre('attaquer'); abattre('gardien-du-temple');
    expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch7-demon-vaincu', [20, 20]]); repondre('fin', 1);
    aller(15, 30); agir('mouchoir-de-soie', 'regarder'); repondre(offertes()[0]);
    expect(tient('mouchoir-brode-f-s')).toBe(true);
  });

  it('vainqueur, il jette tout le monde dehors et referme', () => {
    devantLui(); repondre('attaquer'); tomber();
    expect([dialogue(), get().partyPos]).toMatchObject(['edo-ch7-demon-vainqueur', { x: 11, y: 21 }]);
    repondre('fin', 1); aller(11, 23);
    expect(dialogue()).toBe('edo-ch7-demon-encore');
  });
});

describe('les Piques Croisées par derrière (EDO 51 l.21-54)', () => {
  it('le signe, la clef ; un siège, une fosse, une promesse : 10 PX, et la porte ne s’ouvre plus', () => {
    enBas({ 'edo-ch7-gottri-trouve': true }); aller(22, 32); expect(dialogue()).toBe('edo-ch7-renfoncement'); repondre('fin');
    agir('brique-au-symbole', 'regarder'); repondre('chercher', 1); expect(dialogue()).toBe('edo-ch7-signe');
    suivre('tirer', 'loin'); expect(tient('cle-des-piques-croisees')).toBe(true);
    aller(20, 32); expect(get().scene?.id).toBe(CAVE);
    aller(9, 6); expect(dialogue()).toBe('edo-ch7-cave');
    const avant = px();
    suivre('asseoir', 'fin', 'fin'); expect(dialogue()).toBe('edo-ch7-chambre');
    suivre('suite', 'suite', 'suite', 'promettre', 'nain', 'fin', 'fin');
    expect(dialogue()).toBe('edo-ch7-relaches'); repondre('fin');
    expect([get().scene?.id, gagnes(avant), su('secret-promis')]).toEqual([EGOUTS, [10, 10], true]);
    aller(20, 32); expect([get().scene?.id, dialogue()]).toEqual([EGOUTS, 'edo-ch7-caisses']);
  });

  it('refuser deux fois tue ; seul le Destin ramène', () => {
    lancer(duo(), CAVE, { 'edo-ch6-clos': true }); aller(9, 6);
    const destin = get().party.map((h) => h.fate ?? 0);
    suivre('asseoir', 'fin', 'fin', 'suite', 'suite', 'suite', 'refuser', 'mourir'); repondre('fin');
    for (const h of get().party) {
      constaterLesMisesHorsDeCombat(get, banc.setState); checkPartyWiped(get, banc.setState);
      expect(get().pendingFateSave?.heroId).toBe(h.id);
      get().fenetreChoisir('destin', 'issue', 'survivre');
    }
    checkPartyWiped(get, banc.setState);
    expect(get().party.map((h, i) => destin[i] - (h.fate ?? 0))).toEqual([1, 1]);
    expect(dialogue()).toBe('edo-ch7-au-fond'); repondre('fin');
    expect([get().scene?.id, get().partyWiped, get().party.map((h) => h.wounds.current)]).toEqual([EGOUTS, false, [1, 1]]);
  });

  it('les armes sorties : battus ou vainqueurs, c’est la fosse', () => {
    lancer(duo(), CAVE, { 'edo-ch6-clos': true }); aller(9, 6); repondre('attaquer'); tomber();
    expect(dialogue()).toBe('edo-ch7-fosse-meritee'); repondre('fin'); expect(dialogue()).toBe('edo-ch7-chambre');
    lancer(duo(), CAVE, { 'edo-ch6-clos': true }); aller(9, 6); repondre('attaquer'); abattre('franz-baumann', 'reinhold', 'reinhardt');
    expect(dialogue()).toBe('edo-ch7-fosse-meritee');
  });
});

describe('le retour (EDO 52)', () => {
  it('remonter : deux heures du matin, la rue, la porte de l’auberge', () => {
    enBas(); aller(45, 19); if (dialogue()) repondre('fin'); agir('echelle-du-guet', 'regarder'); suivre('remonter', 'monter'); repondre('fin', RATE);
    expect([get().scene?.id, heureDuJour(), porte(0, 'extenue')]).toEqual([RUE, 2, 1]);
    aller(18, 18); expect(dialogue()).toBe('edo-ch7-nuit');
  });

  it('sale, la rivière d’abord ; propre, un lit, puis la note : dix pistoles et un bain', () => {
    dehors({ 'edo-ch7-souille': true }); aller(18, 18); repondre('auberge');
    expect(noeud()).toBe('sale'); suivre('riviere', 'fin'); expect(su('souille')).toBe(false);
    aller(19, 9); parler('patronne-de-la-fin-du-voyage'); expect(noeud()).toBe('lit'); repondre('dormir'); passerLaNuit();
    expect([noeud(), su('clos'), objectifs().includes('edo-ch7-hotel-de-ville'), indices()]).toEqual(['facture', true, true, ['officiel']]);
    const argent = sous();
    suivre('entrepot', 'bain', 'payer-0-bain'); expect([noeud(), argent - sous()]).toEqual(['payee', 132]);
  });

  it('la note se discute, une fois', () => {
    dehors(); aller(18, 18); suivre('auberge', 'dormir'); passerLaNuit(); repondre('marchander', 30); repondre('fin');
    expect(offertes()).not.toContain('marchander');
    const argent = sous();
    repondre(offertes().find((i) => i.startsWith('payer'))!); expect([108, 96]).toContain(argent - sous());
  });

  it('chez Josef : à l’eau, puis au lit ; le matin a déjà sa rumeur', () => {
    dehors({ 'edo-ch7-souille': true }); aller(18, 18); repondre('quais');
    aller(29, 27); expect([dialogue(), noeud()]).toEqual(['edo-ch5-josef', 'ivre']);
    repondre('entrer'); expect([noeud(), su('souille')]).toEqual(['eau', false]);
    repondre('dormir'); passerLaNuit(); expect([noeud(), su('clos')]).toEqual(['rumeur', true]);
  });

  it('dehors, tels quels : une nuit froide, et la version officielle au réveil', () => {
    dehors({ 'edo-ch7-souille': true }); aller(18, 18); repondre('auberge'); repondre('dehors', 1); passerLaNuit();
    expect([dialogue(), su('clos'), su('souille')]).toEqual(['edo-ch7-reveil-dehors', true, true]);
  });
});
