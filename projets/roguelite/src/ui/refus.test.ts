// @vitest-environment jsdom
import { texteDe } from '../../../../src/lib/insecables.testkit';
import { mettreEnForme } from '../../../../hotes/kit/survols';
import { rendre } from '../../../../hotes/ancien/renduDAventure';
import { beforeAll, describe, expect, it } from 'vitest';
import { determinationDe, varierLaReserve } from '../../../../src/engine/talentEffects';
import * as J from '../jeu';
import { poserLaBourse, poserLesTrophees } from '../jeu/bourse.testkit';
import { poserLeNiveau } from '../jeu/hameau.testkit';
import { tombeDeTest } from '../../../../src/engine/combattantDeTest.testkit';
import { installerLesBulles, texteDeLApercu } from '../../../../hotes/ancien/aventure.testkit';
import { ecranDuHeros, type Onglet } from './fiche';
import { ecranDeLExpedition, ecranDuHameau, type ChoixDeSalle } from './lieux';
import { panneauDeService, type Emplacement, type Service } from './services';
import { poserLesBlessures } from '../../../../src/engine/characteristics';

beforeAll(installerLesBulles);

/** Une partie sous la 4e où presque tout se ferme : la bourse vide, les établissements au premier palier, le Cartographe et l'hospice
 *  en ruine selon `ruines`, un héros à l'hospice, un autre hors de combat, sans PX. */
function partieFermee(ruines: boolean): J.PartieDuRoguelite {
  const e = J.nouvellePartie(3, '4e');
  poserLaBourse(e, 0);
  poserLesTrophees(e, 0);
  if (!ruines) for (const { id } of J.ETABLISSEMENTS) poserLeNiveau(e, id, 1);
  e.roster[1].sejour = { ou: 'hospice', reste: 3, total: 7 };
  tombeDeTest(e.roster[2].c);
  for (const h of e.roster) h.c.xp = 0;
  return e;
}

const SERVICES: Service[] = ['relais', 'hospice', 'salle', 'forge', 'cartographe', 'chronique'];
const EMPLACEMENTS: Emplacement[] = ['main', 'secondaire', 'tir', 'armure'];
const ONGLETS: Onglet[] = ['progression', 'talents', 'sorts', 'equipement'];

/** Chaque écran du hameau sur la partie `e` : chaque service pour chaque héros servi (la forge à chaque emplacement),
 *  le départ, et chaque onglet de la fiche de chaque héros. */
function ecransDuHameau(e: J.PartieDuRoguelite): [string, string][] {
  const ctx = (client: string, emplacement: Emplacement = 'main') => ({ e, client, emplacement, dest: J.DESTINATIONS[0].id, choix: new Set([e.roster[0].c.id]), congediement: null });
  return e.roster.flatMap((h) => [
    ...SERVICES.flatMap((s) => (s === 'forge' ? EMPLACEMENTS : ['main' as const]).map((k): [string, string] => [`${s} ${k} · ${h.c.label}`, rendre(ecranDuHameau(e, '', panneauDeService(ctx(h.c.id, k), s), ''))])),
    ...ONGLETS.map((o): [string, string] => [`fiche ${o} · ${h.c.label}`, rendre(ecranDuHameau(e, ecranDuHeros({ e, congediement: null }, h.c.id, o), null, ''))]),
  ]).concat([['départ', rendre(ecranDuHameau(e, '', panneauDeService(ctx(e.roster[0].c.id), 'depart'), ''))]]);
}

/** La fiche du dernier héros d'une compagnie, qui ne se renvoie pas. */
function ficheDuDernier(): [string, string] {
  const e = J.nouvellePartie(3);
  for (const h of e.roster.slice(1)) e.envoyer({ type: 'renvoyerLeHeros', args: [h.c.id] });
  return ['fiche · dernier héros', rendre(ecranDuHameau(e, ecranDuHeros({ e, congediement: null }, e.roster[0].c.id, 'talents'), null, ''))];
}

/** Chaque écran d'une expédition sous la 4e dont le seul héros qui sait désarmer est hors de combat, dans une salle à choix de
 *  `type` ou entre deux salles (`null`), chaque héros parti en pleine santé avec chaque potion et remède de l'hospice :
 *  la salle, le socle qui attend le héros de chaque action (le blessé du soin de la nonne, entre deux salles), et la
 *  fiche de chaque héros en route. */
function ecransDeLExpedition(type: J.TypeDeSalle | null): [string, string][] {
  const e = J.nouvellePartie(3, '4e');
  poserLaBourse(e, 1000);
  poserLeNiveau(e, 'hospice', 1);
  for (const h of e.roster) for (const a of J.provisionsEnVente(e)) expect(J.acheterUneProvision(e, h.c.id, a.id)).toBeNull();
  expect(J.partir(e, J.DESTINATIONS[0].id, e.roster.map((h) => h.c.id))).toBeNull();
  const x = e.expedition!;
  if (type) x.salles[x.index] = { type, ennemis: [], faite: false, ouverte: true };
  const groupe = J.herosDuGroupe(e);
  tombeDeTest(groupe[3].c);
  const actions: ChoixDeSalle[] = !type ? [{ action: 'soigner', soigneur: groupe[1].c.id }]
    : type === 'camp' ? [] : (Object.keys(J.EPREUVES[type as J.SalleAJet].actions) as J.IdActionAJet[]).map((action) => ({ action }));
  return [
    [`salle ${type ?? 'à venir'}`, rendre(ecranDeLExpedition(e, '', null, '', null))],
    ...actions.map((c): [string, string] => [`salle ${type ?? 'à venir'} · ${c.action}`, rendre(ecranDeLExpedition(e, '', null, '', c))]),
    ...groupe.map((h): [string, string] => [`fiche en route · ${h.c.label}`, rendre(ecranDeLExpedition(e, ecranDuHeros({ e, congediement: null }, h.c.id, null), null, '', null))]),
  ];
}

/** Un geste fermé : un contrôle désactivé, ou une ligne refusée, qui ne se presse pas. */
const FERMES = ':disabled, .ligne-de-liste.refusee';

/** Ce que le survol de `el` montre : la bulle, sinon le pied de l'aperçu. */
function ditAuSurvol(el: HTMLElement): string {
  el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  const bulle = document.querySelector<HTMLElement>('.bulle-du-jeu')!;
  return texteDe(bulle.hidden ? document.querySelector('.apercu-du-jeu .pied') : bulle) ?? '';
}

/** La raison `raison` telle que la bulle la montre, ses sommes en pièces. */
function enPieces(raison: string): string {
  const el = document.createElement('div');
  el.textContent = raison;
  mettreEnForme(el);
  return texteDe(el)!;
}

/** Tout ce qu'un écran dit hors de la raison de ses gestes fermés : son texte, ses bulles et ses aperçus. */
function ditAilleurs(hote: HTMLElement): string[] {
  const bulles = [...hote.querySelectorAll<HTMLElement>(`[data-bulle]:not(${FERMES})`)].map((el) => el.dataset.bulle!);
  const apercus = [...hote.querySelectorAll<HTMLElement>('[data-apercu]')].map((el) => {
    return texteDeLApercu(el);
  });
  return [hote.textContent ?? '', ...bulles, ...apercus];
}

describe('chaque geste fermé dit sa raison une fois, au survol', () => {
  const ecrans = [...ecransDuHameau(partieFermee(false)), ...ecransDuHameau(partieFermee(true)), ficheDuDernier(), ...ecransDeLExpedition('tresor'), ...ecransDeLExpedition('camp'), ...ecransDeLExpedition(null)];

  it('les écrans éprouvés ferment des gestes de chaque sorte', () => {
    const hote = document.createElement('div');
    const fermes = new Set<string>();
    for (const [, html] of ecrans) {
      hote.innerHTML = html;
      for (const el of hote.querySelectorAll<HTMLElement>(FERMES)) fermes.add(el.dataset.primitive ?? el.classList[0]);
    }
    expect([...fermes].sort()).toEqual(['boite-objet', 'carte', 'lien', 'ligneDeListe', 'piece-epreuve', 'plaque']);
  });

  it.each(ecrans)('%s', (_, html) => {
    const hote = document.createElement('div');
    document.body.append(hote);
    hote.innerHTML = html;
    for (const el of hote.querySelectorAll<HTMLElement>(FERMES)) {
      const raison = el.dataset.bulle;
      const geste = `${el.className} « ${el.textContent?.trim().slice(0, 40)} »`;
      expect(raison, geste).toBeTruthy();
      expect(ditAuSurvol(el), geste).toBe(enPieces(raison!));
      expect(ditAilleurs(hote).filter((d) => d.includes(raison!)), `${geste} : « ${raison} » redit`).toEqual([]);
    }
    hote.remove();
  });
});

describe('entre deux salles, la Guérison refusée dit la raison du noyau au survol', () => {
  it('la case du soigneur, puis chaque blessé que le noyau lui refuse', () => {
    const e = J.nouvellePartie(3);
    expect(J.partir(e, J.DESTINATIONS[0].id, e.roster.map((h) => h.c.id))).toBeNull();
    const groupe = J.herosDuGroupe(e);
    const soigneur = groupe.find((h) => J.refusDuSoigneur(e, h) === 'Personne à soigner.')!;
    const hote = document.createElement('div');
    document.body.append(hote);
    const survol = (selecteur: string) => ditAuSurvol(hote.querySelector<HTMLElement>(`${selecteur}:disabled`)!);
    hote.innerHTML = rendre(ecranDeLExpedition(e, '', null, '', null));
    expect(survol(`.sacs [data-a="soigneur"][data-id="${soigneur.c.id}"]`)).toBe('Personne à soigner.');

    const blesse = groupe.find((h) => h !== soigneur)!;
    poserLesBlessures(blesse.c, { ...blesse.c.wounds, current: 1 });
    hote.innerHTML = rendre(ecranDeLExpedition(e, '', null, '', { action: 'soigner', soigneur: soigneur.c.id }));
    const refuses = groupe.filter((h) => J.refusDuPatient(soigneur, h, e));
    expect(refuses.map((h) => h.c.id)).toEqual(groupe.filter((h) => h !== blesse).map((h) => h.c.id));
    for (const h of refuses) expect(survol(`.socle-compagnie [data-a="tenter"][data-id="${h.c.id}"]`), h.c.label).toBe(J.refusDuPatient(soigneur, h, e));
    hote.remove();
  });
});

describe('entre deux salles, « Se relever » sans Détermination dit la raison du noyau au survol (LDB 17 l.61)', () => {
  it('la case du héros À Terre', () => {
    const e = J.nouvellePartie(3, '4e');
    expect(J.partir(e, J.DESTINATIONS[0].id, e.roster.map((h) => h.c.id))).toBeNull();
    const h = J.herosDuGroupe(e)[0];
    tombeDeTest(h.c);
    varierLaReserve(h.c, 'determination', 0 - determinationDe(h.c));
    const hote = document.createElement('div');
    document.body.append(hote);
    hote.innerHTML = rendre(ecranDeLExpedition(e, '', null, '', null));
    const raison = J.refusDeSeRelever(h);
    expect(raison).toBeTruthy();
    expect(ditAuSurvol(hote.querySelector<HTMLElement>(`.sacs [data-a="relever"][data-id="${h.c.id}"]:disabled`)!)).toBe(raison);
    hote.remove();
  });
});
