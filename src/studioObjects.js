export const drinkSurface = [1.535, 1.554, -0.66]
export const shelfTop = 3.06
export const globeCenter = [0.92, shelfTop + 0.188, -1.96]
export const bookSpines = ['#b85b42', '#e5b871', '#425e62', '#f0d5a9', '#658e84'].map(
  (color, i) => ({
    color,
    x: 1.22 + i * 0.133,
    z: -1.875,
    width: 0.116,
    height: 0.37 + 0.09 * Math.sin(i * 1.8),
  }),
)

// Front faces shared by the room mesh and its projected, keyboard-accessible buttons.
const screenHeight = 1.26

export const objects = {
  handheld: {
    label: '桌上的小游戏机，玩贪吃蛇',
    x: 1.99,
    y: 1.326,
    z: -0.77,
    width: 0.43,
    height: 0.21,
    horizontal: true,
  },
  portrait: {
    label: '桌面相框：查看 liihuu 的个人介绍和联系方式',
    x: 2.13,
    y: 1.4656,
    z: -1.43,
    width: 0.2632,
    height: 0.312,
    rake: 0.18,
  },
  monitorSwitch: {
    label: '显示器下边框中央电源键',
    x: 0.05,
    y: 1.4985,
    z: -1.317,
    width: 0.16,
    height: 0.14,
  },
  project: { x: 0.05, y: 2.196, z: -1.318, width: (screenHeight * 16) / 8, height: screenHeight },
}

export const profile = {
  name: 'liihuu',
  role: '前端开发工程师',
  bio: '多年金融行业经验，擅长行情交易类产品开发。',
  email: 'hu_li888@foxmail.com',
  github: 'https://github.com/liihuu',
  project: 'https://github.com/klinecharts/KLineChart',
}
