export const columns = 23
export const rows = 14
export const moves = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

export function newGame() {
  const head = 7 * columns + 6
  return {
    body: [head, head - 1, head - 2],
    direction: 'right',
    turns: [],
    food: head + 4,
    eaten: 0,
    score: 0,
    status: 'ready',
  }
}

export function turn(game, direction) {
  if (game.status !== 'playing' || game.turns.length >= 2) return game
  const last = game.turns.at(-1) ?? game.direction
  if (moves[last][0] === moves[direction][0] || moves[last][1] === moves[direction][1]) return game
  return { ...game, turns: [...game.turns, direction] }
}

export function advance(game) {
  if (game.status !== 'playing') return game
  const direction = game.turns[0] ?? game.direction
  const [dx, dy] = moves[direction]
  const x = (game.body[0] % columns) + dx,
    y = Math.floor(game.body[0] / columns) + dy
  const next = y * columns + x
  const eating = next === game.food
  const rest = eating ? game.body : game.body.slice(0, -1)
  if (x < 0 || x >= columns || y < 0 || y >= rows || rest.includes(next))
    return { ...game, status: 'lost' }
  const body = [next, ...rest]
  const result = { ...game, body, direction, turns: game.turns.slice(1) }
  if (!eating) return result
  const eaten = game.eaten + 1
  const vacant = Array.from({ length: columns * rows }, (_, i) => i).filter(
    (i) => !body.includes(i),
  )
  return {
    ...result,
    eaten,
    score: game.score + (eaten % 4 === 0 ? 3 : 1),
    food: vacant[Math.floor(Math.random() * vacant.length)],
    status: vacant.length ? 'playing' : 'won',
  }
}
