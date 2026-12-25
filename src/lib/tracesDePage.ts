/** Les traces d'une page web qui éclairent un problème (MyEdO/game#7765) : ses erreurs non rattrapées, ce que sa console
 *  dit, et ce que l'utilisateur y presse. */

/** Une erreur qu'une page n'a pas rattrapée (`error`, `unhandledrejection`) : son message, `source` valant
 *  `fichier:ligne`, `unhandledrejection` ou `null`, et sa pile quand le navigateur la donne. */
export interface ErreurDePage {
  message: string;
  source: string | null;
  pile: string | null;
}

/** Une alerte de la console, à son heure (ISO) : son niveau et son texte. */
export interface LigneDeConsole { quand: string; niveau: 'warn' | 'error'; texte: string }

/** Un élément que l'utilisateur presse, à son heure (ISO) : son texte et ses attributs `data-`. */
export interface Pression { quand: string; texte: string; attributs: Record<string, string> }

const TEXTE_AU_PLUS = 500;
const pileDe = (raison: unknown): string | null => (raison instanceof Error ? raison.stack ?? null : null);
const maintenant = (): string => new Date().toISOString();
const enTexte = (v: unknown): string => {
  if (typeof v === 'string') return v;
  if (v instanceof Error) return v.stack ?? v.message;
  try {
    return JSON.stringify(v) ?? String(v);
  } catch {
    return String(v);
  }
};

/** Rend à `recevoir` chaque erreur que la page `page` ne rattrape pas ; sans effet là où la page n'écoute rien. */
export function ecouterLesErreurs(recevoir: (erreur: ErreurDePage) => void, page = globalThis as { addEventListener?: (type: string, ecouteur: (ev: unknown) => void) => void }): void {
  page.addEventListener?.('error', (ev) => {
    const e = ev as { message?: string; filename?: string; lineno?: number; error?: unknown };
    recevoir({ message: e.message ?? String(ev), source: e.filename ? `${e.filename}:${e.lineno ?? 0}` : null, pile: pileDe(e.error) });
  });
  page.addEventListener?.('unhandledrejection', (ev) => {
    const raison = (ev as { reason?: unknown }).reason;
    recevoir({ message: raison instanceof Error ? raison.message : String(raison), source: 'unhandledrejection', pile: pileDe(raison) });
  });
}

/** Rend à `recevoir` chaque avertissement et chaque erreur que la console `sortie` écrit, qui les écrit toujours. */
export function ecouterLaConsole(recevoir: (ligne: LigneDeConsole) => void, sortie: Pick<Console, 'warn' | 'error'> = console): void {
  for (const niveau of ['warn', 'error'] as const) {
    const ecrire = sortie[niveau].bind(sortie);
    sortie[niveau] = (...dits: unknown[]) => {
      recevoir({ quand: maintenant(), niveau, texte: dits.map(enTexte).join(' ').slice(0, TEXTE_AU_PLUS) });
      ecrire(...dits);
    };
  }
}

/** Rend à `recevoir` chaque pression sur le document `page`, celle d'un bouton au clavier comprise, que le navigateur rend en
 *  clic. */
export function ecouterLesPressions(recevoir: (pression: Pression) => void, page: Document = document): void {
  page.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return;
    const element = target.closest('button, a, summary, label, [role="button"], [data-jeu], [data-geste], [data-a]') ?? target;
    recevoir({
      quand: maintenant(), texte: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 80),
      attributs: Object.fromEntries([...element.attributes].flatMap(({ name, value }) => (name.startsWith('data-') ? [[name, value.slice(0, 200)]] : []))),
    });
  }, true);
}
