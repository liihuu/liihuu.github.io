import { useEffect, useRef, useState } from 'react'
import { advance, columns, moves, newGame, rows, turn } from './snake'

const keys = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
}
const arrows = { up: ['↑', '向上'], left: ['←', '向左'], down: ['↓', '向下'], right: ['→', '向右'] }
const recordsKey = 'studio.snake.best'

export function DeskArcade({ onClose }) {
  const dialog = useRef(null),
    swipe = useRef(null)
  const [game, setGame] = useState(newGame)
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem(recordsKey)) || 0
    } catch {
      return 0
    }
  })
  const running = game.status === 'playing',
    paused = game.status === 'paused'
  const speed = Math.max(100, 260 - 20 * Math.floor(game.eaten / 3))
  useEffect(() => {
    dialog.current.showModal()
    function suspend() {
      setGame((g) => (g.status === 'playing' ? { ...g, status: 'paused' } : g))
    }
    function visibility() {
      if (document.hidden) suspend()
    }
    window.addEventListener('blur', suspend)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('blur', suspend)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setGame(advance), speed)
    return () => clearInterval(timer)
  }, [running, speed])
  useEffect(() => {
    if (game.score <= best) return
    setBest(game.score)
    try {
      localStorage.setItem(recordsKey, String(game.score))
    } catch {}
  }, [game.score, best])
  function toggle() {
    setGame((g) => {
      if (g.status === 'playing') return { ...g, status: 'paused' }
      return { ...(g.status === 'paused' ? g : newGame()), status: 'playing' }
    })
  }
  function key(e) {
    const direction = keys[e.key]
    if (direction) {
      e.preventDefault()
      if (!e.repeat) setGame((g) => turn(g, direction))
    } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      if (!e.repeat) toggle()
    }
  }
  const [dx, dy] = moves[game.direction]
  const status = {
    ready: '用方向键或滑动转向，避开墙和蛇身。',
    paused: '已暂停',
    lost: '撞到了，再来一局？',
    won: '填满棋盘了！',
  }
  return (
    <dialog
      ref={dialog}
      className="arcade"
      aria-labelledby="arcade-title"
      onKeyDown={key}
      onClose={onClose}
    >
      <header>
        <h2 id="arcade-title">贪吃蛇</h2>
        <button aria-label="收起游戏机" onClick={() => dialog.current.close()} />
      </header>
      <div className="arcade-screen">
        <div className="arcade-score">
          <span>
            得分 <b>{String(game.score).padStart(2, '0')}</b>
          </span>
          <span>
            最高 <b>{String(best).padStart(2, '0')}</b>
          </span>
        </div>
        <div
          className="arcade-board"
          style={{ '--cell-width': `${100 / columns}%`, '--cell-height': `${100 / rows}%` }}
          tabIndex="0"
          aria-label="贪吃蛇棋盘，方向键转向，空格暂停"
          onPointerDown={(e) => {
            swipe.current = [e.clientX, e.clientY]
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerCancel={() => {
            swipe.current = null
          }}
          onPointerUp={(e) => {
            if (!swipe.current) return
            const x = e.clientX - swipe.current[0],
              y = e.clientY - swipe.current[1]
            swipe.current = null
            if (Math.max(Math.abs(x), Math.abs(y)) < 10) return
            setGame((g) =>
              turn(
                g,
                Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up',
              ),
            )
          }}
        >
          <svg viewBox={`0 0 ${columns * 10} ${rows * 10}`} aria-hidden="true">
            {game.food !== undefined && (
              <g
                transform={`translate(${(game.food % columns) * 10 + 5} ${
                  Math.floor(game.food / columns) * 10 + 5
                })`}
              >
                {game.eaten % 4 === 3 ? (
                  <path fill="#a36718" d="M0 -5 2 -2 5 0 2 2 0 5 -2 2 -5 0 -2 -2Z" />
                ) : (
                  <circle r="3.6" fill="#a44633" />
                )}
              </g>
            )}
            {game.body.map((cell, i) => (
              <g
                key={cell}
                transform={`translate(${(cell % columns) * 10} ${Math.floor(cell / columns) * 10})`}
              >
                <rect
                  x=".4"
                  y=".4"
                  width="9.2"
                  height="9.2"
                  rx={i ? 2 : 3}
                  fill={i ? '#537058' : '#263f37'}
                />
                {!i && (
                  <circle cx={5 + dx * 2 + dy * 2} cy={5 + dy * 2 - dx * 2} r="1" fill="#fff8dd" />
                )}
              </g>
            ))}
          </svg>
        </div>
        <p role="status">
          {status[game.status] ??
            (game.eaten % 4 === 3 ? '菱形果实值 3 分。' : '圆果 1 分，每吃三颗加快一档。')}
        </p>
      </div>
      <button autoFocus className="arcade-action" onClick={toggle}>
        {running ? '暂停' : paused ? '继续' : game.status === 'ready' ? '开始' : '再来一局'}
      </button>
      <div className="arcade-pad">
        {Object.entries(arrows).map(([dir, [icon, label]]) => (
          <button
            key={dir}
            aria-label={label}
            disabled={!running}
            onClick={() => setGame((g) => turn(g, dir))}
          >
            {icon}
          </button>
        ))}
      </div>
    </dialog>
  )
}
