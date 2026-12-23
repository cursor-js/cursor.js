export type Player = 'you' | 'cursor';
export type Cells = readonly (Player | null)[];

export const EMPTY: Cells = Array<null>(9).fill(null);

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

export function winningLine(cells: Cells) {
  return LINES.find(([a, b, c]) => cells[a] && cells[a] === cells[b] && cells[a] === cells[c]);
}

export const freeCells = (cells: Cells) =>
  cells.flatMap((player, index) => (player === null ? [index] : []));

/** The cell that completes a line for a player. */
function completes(cells: Cells, player: Player) {
  return freeCells(cells).find((index) =>
    winningLine(cells.map((owner, i) => (i === index ? player : owner))),
  );
}

const pick = <T>(options: readonly T[]) => options[Math.floor(Math.random() * options.length)];

/** Plays well, but not perfectly. Nobody likes to play against someone who never loses. */
export function chooseCell(cells: Cells): number {
  const isAttentive = Math.random() < 0.72;
  const win = completes(cells, 'cursor');
  if (win !== undefined) return win;
  const block = completes(cells, 'you');
  if (block !== undefined && isAttentive) return block;

  const free = freeCells(cells);
  const corners = free.filter((index) => [0, 2, 6, 8].includes(index));
  if (free.includes(4) && Math.random() < 0.6) return 4;
  return pick(corners.length > 0 ? corners : free);
}

/** Another cell to look at first, the way people do. */
export const considerCell = (cells: Cells, chosen: number) =>
  pick(freeCells(cells).filter((index) => index !== chosen));
