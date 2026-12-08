# Ring Toss

Land your rings on the necks of the bottles at the back of the booth.

## How to play

- Move the mouse to aim, and click to throw a ring. The aim marker sways a
  little around the pointer, so time your throw: the ring lands where the
  marker was when you clicked.
- One ring flies at a time, and you have 8 rings a round.
- A ring that lands on a bottle neck rings it. Anything else is a miss.
- The round ends when the last ring has landed. Click again on the game over
  screen to play another round.

## Scoring

There are three rows of five bottles. Bottles further back are smaller, so
harder to ring, and score more:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

A bottle can be ringed more than once, and scores every time. Your final score
is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `toss`, `step`, `sway`, `bottleAt`,
  `ringPosition`) and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
