import type { MouseEvent } from 'react';
import type { Cells } from './game';

const X = ['M22 19C41 38 60 59 80 82', 'M81 18C62 37 40 59 19 81'];
const O = 'M55 14C31 11 13 29 14 52C15 74 32 88 52 86C74 84 88 68 86 47C84 27 68 13 47 16';

/** The game, as large as the page allows. The marks of the cursor wait for it to draw them. */
export function Board({
  cells,
  line,
  isYourTurn,
  onPick,
}: {
  cells: Cells;
  line: readonly number[] | undefined;
  isYourTurn: boolean;
  onPick: (index: number, event: MouseEvent<HTMLElement>) => void;
}) {
  const strike =
    line && [line[0], line[2]].map((cell) => [(cell % 3) + 0.5, ((cell / 3) | 0) + 0.5]);

  return (
    <div className="home-board" data-your-turn={isYourTurn ? '' : undefined}>
      <svg viewBox="0 0 300 300" aria-hidden="true" className="home-board-lines">
        <path pathLength="1" d="M101 7C99 102 102 197 100 293" />
        <path pathLength="1" d="M200 8C202 104 198 200 201 292" />
        <path pathLength="1" d="M7 100C102 102 199 98 293 101" />
        <path pathLength="1" d="M8 201C104 198 197 202 292 200" />
      </svg>

      {cells.map((owner, index) => (
        <button
          key={index}
          id={`cell-${index}`}
          type="button"
          aria-label={`Row ${((index / 3) | 0) + 1}, column ${(index % 3) + 1}: ${
            owner === 'you' ? 'yours' : owner === 'cursor' ? 'taken by the cursor' : 'free'
          }`}
          aria-disabled={owner !== null}
          onClick={(event) => onPick(index, event)}
          className="home-cell"
          data-free={owner === null ? '' : undefined}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {owner === 'you' && (
              <g className="home-x">
                {X.map((d) => (
                  <path key={d} pathLength="1" d={d} />
                ))}
              </g>
            )}
            {owner === null && isYourTurn && (
              <g className="home-x-ghost">
                {X.map((d) => (
                  <path key={d} d={d} />
                ))}
              </g>
            )}
            {owner === 'cursor' && (
              <g id={`mark-${index}`} className="home-o">
                <path pathLength="1" d={O} />
                <path pathLength="1" d={O} />
              </g>
            )}
          </svg>
        </button>
      ))}

      {strike && line && (
        <svg viewBox="0 0 3 3" aria-hidden="true" className="home-strike">
          <g id="strike" data-by={cells[line[0]]}>
            {[0, 1].map((layer) => (
              <path
                key={layer}
                pathLength="1"
                d={`M${stretch(strike[0], strike[1])}L${stretch(strike[1], strike[0])}`}
              />
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}

/** Lets the line start a bit before the middle of the first cell. */
function stretch([x, y]: number[], [toX, toY]: number[]) {
  return `${x - (toX - x) * 0.16} ${y - (toY - y) * 0.16}`;
}
