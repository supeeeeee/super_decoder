// pages/index/index.js
const COLORS = ['red', 'green', 'orange', 'blue', 'yellow', 'purple', 'cyan'];
const ROWS = 7;
const COLS = 4;
const TIMER_OPTIONS = [30, 45, 60, 90];

const createBoard = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null));

const pickUniqueColors = (count) => {
  const pool = [...COLORS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
};

const evaluateDotHints = (guess, target) => {
  const targetCopy = [...target];
  const guessCopy = [...guess];
  let greenCount = 0;
  let whiteCount = 0;

  for (let i = 0; i < COLS; i++) {
    if (guessCopy[i] === targetCopy[i]) {
      greenCount++;
      guessCopy[i] = null;
      targetCopy[i] = null;
    }
  }

  for (let i = 0; i < COLS; i++) {
    if (guessCopy[i] !== null) {
      const targetIndex = targetCopy.indexOf(guessCopy[i]);
      if (targetIndex !== -1) {
        whiteCount++;
        targetCopy[targetIndex] = null;
      }
    }
  }

  const rowHints = [];
  for (let i = 0; i < greenCount; i++) rowHints.push('clue-green');
  for (let i = 0; i < whiteCount; i++) rowHints.push('clue-white');
  while (rowHints.length < COLS) rowHints.push(null);

  return { rowHints, greenCount };
};

const evaluateLineHints = (guess, target) => {
  const targetCopy = [...target];
  const guessCopy = [...guess];
  const rowHints = Array(COLS).fill(null);

  for (let i = 0; i < COLS; i++) {
    if (guessCopy[i] === targetCopy[i]) {
      rowHints[i] = 'clue-green';
      guessCopy[i] = null;
      targetCopy[i] = null;
    }
  }

  for (let i = 0; i < COLS; i++) {
    if (guessCopy[i] !== null) {
      const targetIndex = targetCopy.indexOf(guessCopy[i]);
      if (targetIndex !== -1) {
        rowHints[i] = 'clue-white';
        targetCopy[targetIndex] = null;
      }
    }
  }

  const greenCount = rowHints.filter((hint) => hint === 'clue-green').length;
  return { rowHints, greenCount };
};

Page({
  timer: null,

  data: {
    level: 1,
    formattedLevel: '001',
    gameMode: 'single', // 'single' | 'dual'
    dualPhase: 'breaker', // 'setter' | 'breaker'
    hintMode: 'line', // 'line' | 'dot'
    hintModeLabel: '初级',
    paletteColors: COLORS,
    timerOptions: TIMER_OPTIONS,
    timerOptionIndex: 2,
    selectedSeconds: 60,
    timeLeft: 0,
    timerPercent: 100,
    grid: createBoard(),
    hints: createBoard(),
    currentRow: 0,
    focusCol: 0,
    setterCode: Array(COLS).fill(null),
    targetColors: [],
    gameState: 'playing', // 'playing' | 'won' | 'lost'
    topRedLight: 'off', // 'off' | 'on' | 'blink'
    topGreenLight: 'off',
    isCurrentRowFull: false
  },

  onLoad() {
    this.initSingleGame(false);
  },

  onUnload() {
    this.stopTimer();
  },

  initSingleGame(keepLevel) {
    this.stopTimer();
    const nextLevel = keepLevel ? this.data.level : 1;
    const formattedLevel = String(nextLevel).padStart(3, '0');

    this.setData({
      level: nextLevel,
      formattedLevel,
      gameMode: 'single',
      dualPhase: 'breaker',
      selectedSeconds: TIMER_OPTIONS[this.data.timerOptionIndex],
      timeLeft: 0,
      timerPercent: 100,
      grid: createBoard(),
      hints: createBoard(),
      currentRow: 0,
      focusCol: 0,
      setterCode: Array(COLS).fill(null),
      targetColors: pickUniqueColors(COLS),
      gameState: 'playing',
      topRedLight: 'off',
      topGreenLight: 'off',
      isCurrentRowFull: false
    });
  },

  initDualSetter() {
    this.stopTimer();
    this.setData({
      gameMode: 'dual',
      dualPhase: 'setter',
      selectedSeconds: TIMER_OPTIONS[this.data.timerOptionIndex],
      timeLeft: 0,
      timerPercent: 100,
      grid: createBoard(),
      hints: createBoard(),
      currentRow: 0,
      focusCol: 0,
      setterCode: Array(COLS).fill(null),
      targetColors: [],
      gameState: 'playing',
      topRedLight: 'on',
      topGreenLight: 'off',
      isCurrentRowFull: false
    });
  },

  beginBreakerRound() {
    const selectedSeconds = TIMER_OPTIONS[this.data.timerOptionIndex];
    this.setData({
      dualPhase: 'breaker',
      selectedSeconds,
      timeLeft: selectedSeconds,
      timerPercent: 100,
      grid: createBoard(),
      hints: createBoard(),
      currentRow: 0,
      focusCol: 0,
      gameState: 'playing',
      topRedLight: 'off',
      topGreenLight: 'on',
      isCurrentRowFull: false
    });
    this.startTimer();
  },

  startTimer() {
    if (this.data.gameMode !== 'dual' || this.data.dualPhase !== 'breaker') return;
    this.stopTimer();
    const total = this.data.selectedSeconds;
    this.timer = setInterval(() => {
      const next = this.data.timeLeft - 1;
      const percent = Math.max(0, (next / total) * 100);
      if (next <= 0) {
        this.stopTimer();
        this.setData({ timeLeft: 0, timerPercent: 0 });
        this.finishGame('lost');
        return;
      }
      this.setData({ timeLeft: next, timerPercent: percent });
    }, 1000);
  },

  stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  },

  findNextEmptyIndex(row, startFrom) {
    for (let i = startFrom + 1; i < row.length; i++) {
      if (!row[i]) return i;
    }
    for (let i = 0; i <= startFrom; i++) {
      if (!row[i]) return i;
    }
    return startFrom; // Default to stay if all full
  },

  onModeSwitch(e) {
    const mode = e.currentTarget.dataset.mode;
    if (!mode || mode === this.data.gameMode) return;
    if (mode === 'single') {
      this.initSingleGame(false);
      return;
    }
    this.initDualSetter();
  },

  onToggleHintMode() {
    wx.vibrateShort({ type: 'light' });
    const nextMode = this.data.hintMode === 'line' ? 'dot' : 'line';
    this.setData({
      hintMode: nextMode,
      hintModeLabel: nextMode === 'line' ? '初级' : '高级'
    });
  },

  onTimerKnobTap() {
    if (this.data.gameMode !== 'dual' || this.data.dualPhase !== 'setter') return;
    const timerOptionIndex = (this.data.timerOptionIndex + 1) % TIMER_OPTIONS.length;
    this.setData({
      timerOptionIndex,
      selectedSeconds: TIMER_OPTIONS[timerOptionIndex]
    });
  },

  onPegTap(e) {
    if (this.data.gameState !== 'playing') return;
    wx.vibrateShort({ type: 'light' });
    const col = Number(e.currentTarget.dataset.col);

    if (this.data.gameMode === 'dual' && this.data.dualPhase === 'setter') {
      this.setData({ focusCol: col });
      return;
    }

    const row = Number(e.currentTarget.dataset.row);
    if (row !== this.data.currentRow) return;

    this.setData({ focusCol: col });
  },

  onPaletteTap(e) {
    if (this.data.gameState !== 'playing') return;
    wx.vibrateShort({ type: 'light' });
    const color = e.currentTarget.dataset.color;
    const col = this.data.focusCol;

    if (this.data.gameMode === 'dual' && this.data.dualPhase === 'setter') {
      const setterCode = [...this.data.setterCode];
      setterCode[col] = color;
      const nextCol = this.findNextEmptyIndex(setterCode, col);
      const isFull = !setterCode.includes(null);
      this.setData({ setterCode, focusCol: nextCol, isCurrentRowFull: isFull });
      return;
    }

    const row = this.data.currentRow;
    const grid = [...this.data.grid];
    grid[row] = [...grid[row]];
    grid[row][col] = color;
    const nextCol = this.findNextEmptyIndex(grid[row], col);
    const isFull = !grid[row].includes(null);
    this.setData({ grid, focusCol: nextCol, isCurrentRowFull: isFull });
  },

  onSubmitTap() {
    wx.showToast({ title: '长按提交', icon: 'none' });
  },

  onSubmitLongPress() {
    if (this.data.gameState !== 'playing') return;
    wx.vibrateShort({ type: 'medium' });

    if (this.data.gameMode === 'dual' && this.data.dualPhase === 'setter') {
      const code = this.data.setterCode;
      if (code.includes(null)) {
        wx.showToast({ title: '红方需设置4色密码', icon: 'none' });
        return;
      }
      if (new Set(code).size !== COLS) {
        wx.showToast({ title: '密码颜色不能重复', icon: 'none' });
        return;
      }
      this.setData({ targetColors: [...code], isCurrentRowFull: false });
      this.beginBreakerRound();
      return;
    }

    const currentRowIndex = this.data.currentRow;
    const guess = this.data.grid[currentRowIndex];
    if (guess.includes(null)) {
      wx.showToast({ title: '请先填满本行', icon: 'none' });
      return;
    }

    const result = this.data.hintMode === 'line'
      ? evaluateLineHints(guess, this.data.targetColors)
      : evaluateDotHints(guess, this.data.targetColors);

    const hints = [...this.data.hints];
    hints[currentRowIndex] = result.rowHints;

    this.setData({ hints });

    if (result.greenCount === COLS) {
      this.finishGame('won');
      return;
    }

    if (currentRowIndex >= ROWS - 1) {
      this.finishGame('lost');
      return;
    }

    const nextRow = currentRowIndex + 1;
    this.setData({ currentRow: nextRow, focusCol: 0, isCurrentRowFull: false });
  },

  finishGame(state) {
    this.stopTimer();
    wx.vibrateShort({ type: 'medium' });

    const topRedLight = state === 'lost' ? 'blink' : 'off';
    const topGreenLight = state === 'won' ? 'blink' : 'off';

    this.setData({
      gameState: state,
      topRedLight,
      topGreenLight,
      isCurrentRowFull: false
    });
  },

  onNextLevel() {
    if (this.data.gameMode !== 'single') {
      this.initDualSetter();
      return;
    }
    const level = this.data.level + 1;
    this.setData({ level, formattedLevel: String(level).padStart(3, '0') }, () => {
      this.initSingleGame(true);
    });
  },

  onRetry() {
    if (this.data.gameMode === 'single') {
      this.initSingleGame(false);
      return;
    }
    this.initDualSetter();
  }
});
