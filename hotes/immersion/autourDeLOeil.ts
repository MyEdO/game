/** Le dessin d'une ville au fil de la marche : l'horizon de chacun de ses morceaux, et ses vues plus fines à mesure que l'œil en
 *  approche. MyEdO/game#7374 */
import { VUES_DU_BATI, type VueDuBati } from '../../src/noyau/index';
import type { BoiteDuPlan } from '../../src/geometry/indexDeBoites';
import type { PorteesM } from './portee';

type Point = { x: number; y: number };
/** Un morceau dessiné, caché tant qu'on ne le montre pas. */
export interface Dessin { montrer(oui: boolean): void; oublier(): void }

/** Les distances (m) de l'œil à la boîte d'un morceau : une vue se lit sous `de`, juste avant que rien n'en paraisse, et se garde
 *  jusqu'à `a` ; la ville s'ouvre aux vues qu'il en faut sous `ouvre`. Entre deux morceaux, la plus petite `attente` passe d'abord. */
export const abordsM = ({ pres, dedans }: PorteesM): Readonly<Record<VueDuBati, { de: number; a: number; ouvre: number; attente: number }>> => ({
  horizon: { de: Infinity, a: Infinity, ouvre: 400, attente: 1 / 32 },
  ebauche: { de: 200, a: 230, ouvre: 200, attente: 1 / 4 },
  detail: { de: pres + 5, a: pres + 20, ouvre: pres, attente: 1 },
  dedans: { de: dedans + 5, a: dedans + 20, ouvre: dedans, attente: 1 },
});

const ecart = ({ x0, y0, x1, y1 }: BoiteDuPlan, { x, y }: Point) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));

/** Dessine les morceaux de `boites` autour de l'œil parti de `depart`, `travaux` à la fois, les plus proches d'abord. */
export function dessinerAutour(depart: Point, { boites, porteesM, travaux, dessiner, changer }: {
  boites: readonly BoiteDuPlan[];
  porteesM: PorteesM;
  travaux: number;
  dessiner: (rang: number, vue: VueDuBati) => Promise<Dessin>;
  /** Un morceau change de dessin. `remplacement` signale la relève d'un dehors visible. */
  changer: (remplacement: boolean) => void;
}) {
  const abords = abordsM(porteesM), morceaux = boites.map((boite, rang) => ({
    boite, rang, distance: ecart(boite, depart), occupe: false, reprendreAuLoin: false,
    dehors: undefined as VueDuBati | undefined, dessins: new Map<VueDuBati, Dessin>(), pannes: new Set<VueDuBati>(),
  }));
  type Morceau = (typeof morceaux)[number];
  let oeil = depart, coupe = 0, enCours = 0, enMarche = false, arrete = false, auPlus = 0;
  /** Ce que la ville coupée au-dessus de ses dedans en ouvre à l'œil. */
  const enPlus = (vue: VueDuBati) => (vue === 'dedans' ? Math.max(0, Math.min(coupe, abords.detail.de) - abords.dedans.de) : 0);
  const detailProche = (m: Morceau) => m.dessins.has('detail') && m.distance <= abords.detail.de;
  const secours = (m: Morceau, vue: VueDuBati) => vue === 'ebauche' && m.dessins.has('detail') && !m.dessins.has('horizon');
  const manque = (m: Morceau, vue: VueDuBati, distance: number) => (m.distance <= distance || secours(m, vue)) && !m.dessins.has(vue) && !m.pannes.has(vue)
    && (vue !== 'ebauche' || (!detailProche(m) && (m.distance > abords.detail.ouvre || m.pannes.has('detail'))));
  const manquants = () => morceaux.reduce((n, m) => n + VUES_DU_BATI.filter((vue) => manque(m, vue, abords[vue].ouvre)).length, 0);
  let attente: { part: number; avancer: (part: number) => void; finir: () => void; refuser: (raison: unknown) => void } | undefined;

  function verifier() {
    if (!attente) return;
    const reste = manquants();
    attente.part = Math.max(attente.part, 1 - reste / auPlus);
    attente.avancer(attente.part);
    if (reste) return;
    attente.finir();
    attente = undefined;
  }
  /** Montre de `m` la plus fine de ses vues du dehors, et son dedans. */
  function montrer(m: Morceau) {
    const { dessins, dehors: precedent } = m;
    const dehors = [...VUES_DU_BATI].reverse().find((vue) => vue !== 'dedans' && dessins.has(vue));
    for (const [vue, dessin] of dessins) dessin.montrer(vue === dehors || vue === 'dedans');
    m.dehors = dehors;
    changer(precedent !== undefined && dehors !== undefined && precedent !== dehors);
  }
  /** Une ébauche en route prend le relais du détail dès qu'elle est prête. */
  function accorder(m: Morceau, arrivee = false) {
    if (m.distance <= abords.ebauche.de && m.pannes.has('horizon')) m.reprendreAuLoin = true;
    if (m.reprendreAuLoin && m.distance > abords.ebauche.a) {
      m.reprendreAuLoin = false;
      m.pannes.clear();
    }
    let change = arrivee;
    for (const [vue, dessin] of m.dessins) {
      if (vue === 'detail' && (manque(m, 'ebauche', abords.ebauche.de) || (!m.dessins.has('ebauche') && !m.dessins.has('horizon')))) continue;
      if (vue === 'ebauche' && !m.dessins.has('horizon') && m.distance > abords.ebauche.a) continue;
      if (m.distance <= abords[vue].a + enPlus(vue) && !(vue === 'ebauche' && m.dessins.has('detail') && m.distance <= 0.75 * porteesM.pres)) continue;
      m.dessins.delete(vue);
      dessin.oublier();
      change = true;
    }
    if (change) montrer(m);
  }
  function prochain() {
    let choisi: { m: Morceau; vue: VueDuBati } | undefined, meilleur = Infinity;
    for (const m of morceaux) {
      const vue = m.occupe ? undefined : VUES_DU_BATI.find((v) => manque(m, v, enMarche ? abords[v].de + enPlus(v) : abords[v].ouvre));
      if (!vue) continue;
      const rang = m.distance * abords[vue].attente;
      if (rang < meilleur) [choisi, meilleur] = [{ m, vue }, rang];
    }
    return choisi;
  }
  async function avancerLe(m: Morceau, vue: VueDuBati) {
    const dessin = await dessiner(m.rang, vue);
    if (arrete || (m.distance > abords[vue].a + enPlus(vue) && !secours(m, vue))) return dessin.oublier();
    m.dessins.set(vue, dessin);
    accorder(m, true);
  }
  function lancer() {
    while (!arrete && (attente || enMarche) && enCours < travaux) {
      const suivant = prochain();
      if (!suivant) return;
      const { m, vue } = suivant;
      enCours++;
      m.occupe = true;
      avancerLe(m, vue).catch((raison: unknown) => {
        if (arrete) return;
        m.pannes.add(vue);
        if (attente && !m.dessins.size) {
          attente.refuser(raison);
          attente = undefined;
          arrete = true;
          return;
        }
        accorder(m);
        console.warn(`Un quartier reste sans sa vue « ${vue} ».`, raison);
      }).finally(() => {
        m.occupe = false;
        enCours--;
        if (arrete) return;
        verifier();
        lancer();
      });
    }
  }
  return {
    /** Quand la rue de l'œil est dessinée ; `avancer` reçoit la part faite. */
    ouvrir(avancer: (part: number) => void): Promise<void> {
      return new Promise((finir, refuser) => {
        attente = { part: 0, avancer, finir, refuser };
        auPlus = Math.max(1, manquants());
        verifier();
        lancer();
      });
    },
    /** Après la préchauffe, engage aussi les vues au-delà de celles de l’ouverture. */
    reprendre() {
      enMarche = true;
      lancer();
    },
    /** L'œil va en `vers` ; `dedansM`, comme `suivreLaPortee`. */
    suivre(vers: Point, dedansM = 0) {
      if (arrete || (vers.x === oeil.x && vers.y === oeil.y && dedansM === coupe)) return;
      [oeil, coupe] = [vers, dedansM];
      for (const m of morceaux) {
        m.distance = ecart(m.boite, oeil);
        accorder(m);
      }
      lancer();
    },
    arreter() {
      arrete = true;
      attente?.refuser(new DOMException('Ouverture interrompue', 'AbortError'));
      attente = undefined;
      for (const { dessins } of morceaux) {
        for (const dessin of dessins.values()) dessin.oublier();
        dessins.clear();
      }
    },
  };
}
