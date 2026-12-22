import { L } from './config.mjs';

// Soronként egy becenév; project-szintű együttműködésnél zárójelben a szint.
export function formatCoworkers(list) {
  if (!list.length) return L('Ezen a repón más, becenévvel rendelkező felhasználó nem dolgozik.', 'Nobody else with a nickname works on this repo.');
  return list.map((c) => (c.level === 'project' ? `${c.nickname} (project)` : c.nickname)).join('\n');
}

export const NO_REPO = L(
  'A könyvtár nem git-repó távoli címmel (vagy a szerver sója nem elérhető), így nem állapítható meg, kik dolgoznak rajta.',
  'The directory is not a git repo with a remote (or the server salt is unavailable), so co-workers cannot be determined.',
);

const LEVEL = { task: L('feladatszint', 'task level'), project: L('projektszint', 'project level') };
export const same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();

// A pár két projektje: „saját ↔ az övé”; a régi szerver csak a sajátot adja.
const pairOf = (x) => (x.their_project ? `${x.project ?? '-'} ↔ ${x.their_project}` : x.project ?? '-');

// A pár közös repói behúzott sorban (a régi szerver nem adja: akkor nincs sor).
function repoLine(c) {
  if (!Array.isArray(c.repos)) return [];
  return [`    ${c.repos.length ? `${L('közös repók', 'common repos')}: ${c.repos.join(', ')}` : L('nincs közös repó', 'no common repo')}`];
}

// Az offtrack cowork list kimenete: együttműködések (becenév, szint, a pár két projektje, közös repók) és függő felkérések.
export function formatCoworks({ coworks = [], incoming = [], outgoing = [] }) {
  const lines = coworks.flatMap((c) => [`${c.nickname}  ${LEVEL[c.level] ?? c.level}  ${L('saját projekt', 'own project')}: ${c.project ?? '-'}`
    + (c.their_project ? `  ↔  ${L('az övé', 'theirs')}: ${c.their_project}` : ''), ...repoLine(c)]);
  for (const r of incoming) {
    // régi felkérés becenév nélkül: csak a Fiókom oldalon utasítható el
    if (!r.nickname) {
      lines.push(L(`Bejövő felkérés: (nincs becenév) (${LEVEL[r.level]}). Elutasítás a Fiókom oldalon.`, `Incoming request: (no nickname) (${LEVEL[r.level]}). Decline it on the Your account page.`));
      continue;
    }
    const their = r.their_project ? L(`, az ő projektje: ${r.their_project}`, `, their project: ${r.their_project}`) : '';
    lines.push(L(`Bejövő felkérés: ${r.nickname} (${LEVEL[r.level]})${their}${r.project ? `, javasolt saját projekt: ${r.project}` : ''}. Elfogadás: offtrack cowork accept ${r.nickname}${r.project ? '' : ' --project <saját projekt>'}`,
      `Incoming request: ${r.nickname} (${LEVEL[r.level]})${their}${r.project ? `, suggested own project: ${r.project}` : ''}. Accept: offtrack cowork accept ${r.nickname}${r.project ? '' : ' --project <own project>'}`));
  }
  for (const r of outgoing) lines.push(L(`Kimenő felkérés: ${r.nickname ?? '(nincs becenév)'} (${LEVEL[r.level]}), saját projekt: ${r.project}`, `Outgoing request: ${r.nickname ?? '(no nickname)'} (${LEVEL[r.level]}), own project: ${r.project}`));
  return lines.length ? lines.join('\n') : L('Nincs együttműködésed és függő felkérésed.', 'You have no coworks and no pending requests.');
}

// Egy elem a becenév, és ha megadták, a saját projekt (project) és a munkatárs projektje (their) szerint;
// több találatnál hiba a párok felsorolásával.
function pick(list, nickname, { project, their }, none) {
  let found = list.filter((x) => same(x.nickname, nickname));
  if (project) found = found.filter((x) => same(x.project, project));
  if (their) found = found.filter((x) => same(x.their_project, their));
  if (found.length === 1) return { found: found[0] };
  if (!found.length) return { error: none };
  const names = found.map(pairOf).join(', ');
  return found.some((x) => x.their_project)
    ? { error: L(`${nickname} becenévhez több pár tartozik (${names}); válassz: --project <saját projekt>, --their-project <az ő projektje>.`,
      `${nickname} has several pairs with you (${names}); pick one: --project <own project>, --their-project <their project>.`) }
    : { error: L(`${nickname} becenévhez több pár tartozik (saját projekt: ${names}); add meg: --project <saját projekt>.`,
      `${nickname} has several pairs with you (own project: ${names}); give --project <own project>.`) };
}

const where = (project, their) => [project, their && `↔ ${their}`].filter(Boolean).join(' ');

export const pickCowork = (coworks, nickname, project, their) => pick(coworks, nickname, { project, their },
  L(`Nincs ilyen együttműködésed: ${nickname}${where(project, their) ? ` (${where(project, their)})` : ''}`,
    `No such cowork: ${nickname}${where(project, their) ? ` (${where(project, their)})` : ''}`));

// A bejövő felkérés becenév és a felkérő projektje (their) szerint; a project itt az elfogadó saját projektje,
// csak többértelműségnél szűr.
export function pickRequest(incoming, nickname, project, their) {
  const none = L(`Nincs függő felkérésed tőle: ${nickname}${their ? ` (${their})` : ''}`, `No pending request from: ${nickname}${their ? ` (${their})` : ''}`);
  const r = pick(incoming, nickname, { their }, none);
  return r.error && project && incoming.some((x) => same(x.nickname, nickname)) ? pick(incoming, nickname, { project, their }, r.error) : r;
}
