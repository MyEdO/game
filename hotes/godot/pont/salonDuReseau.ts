/** Le salon d'un pont sur les ports de son hôte, chaque levée du réseau dite au lieu d'être perdue. */
import { type PortsDuSalon, creerLeSalon } from '../../../src/hote/coop/salon';
import type { SocketLike } from '../../../src/hote/coop/relay';

/** Le réseau que l'hôte donne au pont : les ports du salon (`PortsDuSalon`, `src/hote/coop/salon.ts`) qui ne sont
 *  pas ceux de la partie. */
export type ReseauDuPont = Pick<PortsDuSalon, 'relais' | 'fetch' | 'socket' | 'minuterie' | 'compression' | 'stockage'>;

/** `f`, dont la levée est dite (`dire`). */
const enrobee = <A extends unknown[]>(dire: (erreur: unknown) => void, f: (...a: A) => void) => (...a: A): void => {
  try {
    f(...a);
  } catch (erreur) {
    dire(erreur);
  }
};

/** La socket `ws` du réseau, dont la levée de chaque écouteur posé est dite (`dire`) ; `bufferedAmount` relu, `send` et
 *  `close` délégués. */
const socketEnrobee = (dire: (erreur: unknown) => void, ws: SocketLike): SocketLike => {
  const ecouteur = <A extends unknown[]>(f: ((...a: A) => void) | null) => f && enrobee(dire, f);
  return {
    send: (data) => ws.send(data),
    close: (code, reason) => ws.close(code, reason),
    get bufferedAmount() { return ws.bufferedAmount; },
    get onopen() { return ws.onopen; },
    set onopen(f: SocketLike['onopen']) { ws.onopen = ecouteur(f); },
    get onmessage() { return ws.onmessage; },
    set onmessage(f: SocketLike['onmessage']) { ws.onmessage = ecouteur(f); },
    get onclose() { return ws.onclose; },
    set onclose(f: SocketLike['onclose']) { ws.onclose = ecouteur(f); },
    get onerror() { return ws.onerror; },
    set onerror(f: SocketLike['onerror']) { ws.onerror = ecouteur(f); },
  };
};

/** Le salon d'un pont sur les ports de `reseau`, dont chaque levée hors d'un appel de Godot est dite (`dire`), et sur la
 *  partie que `abonner` écoute. */
export const salonSurLeReseau = (reseau: ReseauDuPont, dire: (erreur: unknown) => void, abonner: PortsDuSalon['abonner']) => creerLeSalon({
  ...reseau,
  socket: (url) => socketEnrobee(dire, reseau.socket(url)),
  minuterie: { programmer: (suite, delai) => reseau.minuterie.programmer(enrobee(dire, suite), delai) },
  panne: dire,
  abonner,
});
export type Salon = ReturnType<typeof salonSurLeReseau>;
