import { Component, computed, signal, OnInit, OnDestroy, HostListener, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TranslationService } from '../../services/translation.service';
import { ApiService } from '../../services/api.service';
import { RevealDirective } from '../../directives/reveal.directive';
import { ScrambleDirective } from '../../directives/scramble.directive';

type Direction = { r: number; c: number };
type CellPos = { r: number; c: number };
type BoardCell = {
  letter: string;
  selected: boolean;
  found: boolean;
};

type Placement = { row: number; col: number; dir: Direction };

type WordItem = {
  word: string;
  found: boolean;
};

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DEFAULT_WORDS = [
  'JAVASCRIPT', 'TYPESCRIPT', 'ANGULAR', 'LARAVEL', 'PYTHON',
  'DOCKER', 'POSTGRES', 'JAVA', 'RUST', 'KOTLIN',
  'SWIFT', 'REACT', 'NODEJS', 'FLUTTER', 'GITHUB',
];

const DIRECTIONS: Direction[] = [
  { r: 0, c: 1 },
  { r: 0, c: -1 },
  { r: 1, c: 0 },
  { r: -1, c: 0 },
  { r: 1, c: 1 },
  { r: -1, c: -1 },
  { r: 1, c: -1 },
  { r: -1, c: 1 },
];

@Component({
  selector: 'app-mini-game',
  standalone: true,
  imports: [RevealDirective, ScrambleDirective],
  templateUrl: './mini-game.html',
  styleUrl: './mini-game.css',
})
export class MiniGame implements OnInit, OnDestroy {
  sourceWords: string[] = [];

  board = signal<BoardCell[][]>([]);
  words = signal<WordItem[]>([]);
  message = signal('');

  difficulty = signal<'easy' | 'medium' | 'hard'>('easy');

  gridSize = computed(() => {
    switch (this.difficulty()) {
      case 'easy': return 10;
      case 'medium': return 12;
      case 'hard': return 15;
    }
  });

  wordCount = computed(() => {
    switch (this.difficulty()) {
      case 'easy': return 5;
      case 'medium': return 8;
      case 'hard': return 12;
    }
  });

  allowedDirections = computed(() => {
    switch (this.difficulty()) {
      case 'easy':
        return [{ r: 0, c: 1 }, { r: 1, c: 0 }];
      case 'medium':
        return [{ r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: -1, c: 1 }];
      case 'hard':
        return DIRECTIONS;
    }
  });

  leaderboard = signal<any[]>([]);
  playerName = signal('');
  gameSaved = signal(false);
  isSaving = signal(false);
  saveError = signal('');
  startTime = 0;
  elapsedSeconds = signal(0);
  timeTaken = signal(0);
  hintsLeft = signal(3);
  bestTime = signal<number | null>(null);

  private startCell: CellPos | null = null;
  private isDragging = false;
  private dragEndCell: CellPos | null = null;
  private wordStarts = new Map<string, CellPos>();
  private wrongTimer?: ReturnType<typeof setTimeout>;
  private hintTimer?: ReturnType<typeof setTimeout>;
  private clockTimer?: ReturnType<typeof setInterval>;
  private readonly isBrowser: boolean;

  foundCount = computed(() => this.words().filter((w) => w.found).length);
  totalCount = computed(() => this.words().length);
  isCompleted = computed(() => this.foundCount() === this.totalCount() && this.totalCount() > 0);

  constructor(
    public translation: TranslationService,
    private apiService: ApiService,
    @Inject(PLATFORM_ID) platformId: Object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit() {
    this.sourceWords = [...DEFAULT_WORDS];
    this.newGame();
    this.fetchLeaderboard();
    this.apiService.getSettings().subscribe({
      next: (settings) => {
        if (settings && settings['game_words']) {
          const customWords = settings['game_words']
            .split(',')
            .map((w: string) => w.trim().toUpperCase())
            .filter((w: string) => w.length >= 2);
          if (customWords.length > 0) {
            this.sourceWords = customWords;
            this.newGame();
          }
        }
      },
      error: () => {},
    });
  }

  ngOnDestroy() {
    this.stopClock();
    clearTimeout(this.wrongTimer);
    clearTimeout(this.hintTimer);
  }

  fetchLeaderboard() {
    this.apiService.getScores().subscribe({
      next: (data) => this.leaderboard.set(data),
      error: () => {},
    });
  }

  newGame(): void {
    clearTimeout(this.wrongTimer);
    clearTimeout(this.hintTimer);
    this.stopClock();

    const generated = this.generateBoard();
    this.board.set(generated.board);
    this.words.set(generated.words.map((word) => ({ word, found: false })));
    this.wordStarts = generated.starts;
    this.message.set(this.translation.translate('game.ready'));
    this.startCell = null;
    this.isDragging = false;
    this.dragEndCell = null;

    this.startTime = Date.now();
    this.elapsedSeconds.set(0);
    this.hintsLeft.set(3);
    this.loadBestTime();
    this.gameSaved.set(false);
    this.isSaving.set(false);
    this.saveError.set('');
    this.timeTaken.set(0);
    this.playerName.set('');

    if (this.isBrowser) {
      this.clockTimer = setInterval(() => {
        if (!this.isCompleted()) {
          this.elapsedSeconds.set(Math.floor((Date.now() - this.startTime) / 1000));
        }
      }, 1000);
    }
  }

  private stopClock() {
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
      this.clockTimer = undefined;
    }
  }

  setDifficulty(level: 'easy' | 'medium' | 'hard') {
    this.difficulty.set(level);
    this.newGame();
  }

  rowTrackBy(index: number): number {
    return index;
  }

  cellTrackBy(index: number): number {
    return index;
  }

  onPointerDown(r: number, c: number, event: PointerEvent): void {
    if (this.isCompleted() || event.button > 0) return;
    clearTimeout(this.wrongTimer);

    // Si une première case était déjà sélectionnée (mode 2 clics), ce second clic valide la ligne
    if (this.startCell && (this.startCell.r !== r || this.startCell.c !== c)) {
      this.evaluateSelection(this.startCell, { r, c });
      this.isDragging = false;
      this.dragEndCell = null;
      return;
    }

    this.isDragging = true;
    this.startCell = { r, c };
    this.dragEndCell = { r, c };
    this.message.set(this.translation.translate('game.pick_end'));
    this.highlightCells([{ r, c }]);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.isDragging || !this.startCell || this.isCompleted() || !this.isBrowser) return;
    const el = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
    const cellBtn = el?.closest('[data-row][data-col]') as HTMLElement | null;
    if (!cellBtn) return;

    const r = Number(cellBtn.dataset['row']);
    const c = Number(cellBtn.dataset['col']);
    if (Number.isNaN(r) || Number.isNaN(c)) return;
    if (this.dragEndCell && this.dragEndCell.r === r && this.dragEndCell.c === c) return;

    this.dragEndCell = { r, c };
    const path = this.getLinePath(this.startCell, this.dragEndCell);
    if (path.length > 0) {
      this.highlightCells(path);
    }
  }

  @HostListener('window:pointerup')
  onPointerUp(): void {
    if (!this.isDragging || !this.startCell) return;
    this.isDragging = false;

    const end = this.dragEndCell;
    this.dragEndCell = null;

    // Si l'utilisateur a glissé jusqu'à une autre case, on valide immédiatement
    if (end && (end.r !== this.startCell.r || end.c !== this.startCell.c)) {
      this.evaluateSelection(this.startCell, end);
    }
  }

  onCellClick(r: number, c: number): void {
    // Géré via pointer events, conservé pour accessibilité clavier (Entrée / Espace)
    if (this.isCompleted() || this.isDragging) return;
    if (!this.startCell) {
      this.startCell = { r, c };
      this.message.set(this.translation.translate('game.pick_end'));
      this.highlightCells([{ r, c }]);
      return;
    }
    if (this.startCell.r === r && this.startCell.c === c) return;
    this.evaluateSelection(this.startCell, { r, c });
  }

  private evaluateSelection(start: CellPos, end: CellPos): void {
    const path = this.getLinePath(start, end);
    if (path.length === 0) {
      this.clearSelection();
      this.message.set(this.translation.translate('game.invalid_line'));
      return;
    }

    const letters = path.map((p) => this.board()[p.r][p.c].letter).join('');
    const reversed = letters.split('').reverse().join('');
    const target = this.words().find((w) => !w.found && (w.word === letters || w.word === reversed));

    if (target) {
      this.markFound(path, target.word);
      if (this.isBrowser && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(20);
      }
      this.message.set(this.translation.translate('game.word_found').replace('{word}', target.word));
      if (this.isCompleted()) {
        this.stopClock();
        const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
        this.elapsedSeconds.set(elapsed);
        this.timeTaken.set(elapsed);
        this.updateBestTime(elapsed);
        this.message.set(this.translation.translate('game.completed'));
      }
    } else {
      this.highlightCells(path);
      clearTimeout(this.wrongTimer);
      this.wrongTimer = setTimeout(() => this.clearSelection(), 450);
      this.message.set(this.translation.translate('game.not_word'));
    }

    this.startCell = null;
  }

  giveHint(): void {
    if (this.isCompleted() || this.hintsLeft() <= 0) return;
    const remaining = this.words().find((w) => !w.found);
    if (!remaining) return;
    const pos = this.wordStarts.get(remaining.word);
    if (!pos) return;

    this.hintsLeft.update((n) => n - 1);
    this.startCell = null;
    this.highlightCells([pos]);
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => this.clearSelection(), 1200);
  }

  private loadBestTime(): void {
    if (!this.isBrowser || typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(`mini_game_best_${this.difficulty()}`);
    const parsed = raw ? Number(raw) : NaN;
    this.bestTime.set(Number.isFinite(parsed) && parsed >= 0 ? parsed : null);
  }

  private updateBestTime(elapsed: number): void {
    if (!this.isBrowser || typeof localStorage === 'undefined') return;
    const current = this.bestTime();
    if (current === null || elapsed < current) {
      this.bestTime.set(elapsed);
      localStorage.setItem(`mini_game_best_${this.difficulty()}`, String(elapsed));
    }
  }

  saveScore() {
    const name = this.playerName().trim();
    if (!name || this.isSaving() || this.gameSaved()) return;

    this.isSaving.set(true);
    this.saveError.set('');
    const scoreData = {
      player_name: name,
      score: this.foundCount(),
      time_taken: this.timeTaken(),
    };

    this.apiService.saveScore(scoreData).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.gameSaved.set(true);
        this.fetchLeaderboard();
      },
      error: () => {
        this.isSaving.set(false);
        this.saveError.set(this.translation.translate('game.save_error'));
      },
    });
  }

  updatePlayerName(event: Event) {
    this.playerName.set((event.target as HTMLInputElement).value);
  }

  clearSelection(): void {
    const board = this.board().map((row) => row.map((cell) => ({ ...cell, selected: false })));
    this.board.set(board);
    this.startCell = null;
    this.isDragging = false;
    this.dragEndCell = null;
  }

  private highlightCells(path: CellPos[]): void {
    const board = this.board().map((row) => row.map((cell) => ({ ...cell, selected: false })));
    for (const p of path) {
      board[p.r][p.c].selected = true;
    }
    this.board.set(board);
  }

  private markFound(path: CellPos[], word: string): void {
    const nextWords = this.words().map((w) => (w.word === word ? { ...w, found: true } : w));
    this.words.set(nextWords);

    const board = this.board().map((row) => row.map((cell) => ({ ...cell, selected: false })));
    for (const p of path) {
      board[p.r][p.c].found = true;
    }
    this.board.set(board);
  }

  private getLinePath(start: CellPos, end: CellPos): CellPos[] {
    const dr = end.r - start.r;
    const dc = end.c - start.c;

    const absR = Math.abs(dr);
    const absC = Math.abs(dc);

    if (!(dr === 0 || dc === 0 || absR === absC)) {
      return [];
    }

    const stepR = dr === 0 ? 0 : dr / absR;
    const stepC = dc === 0 ? 0 : dc / absC;
    const len = Math.max(absR, absC);

    const path: CellPos[] = [];
    for (let i = 0; i <= len; i++) {
      path.push({ r: start.r + stepR * i, c: start.c + stepC * i });
    }
    return path;
  }

  private generateBoard(): { board: BoardCell[][]; words: string[]; starts: Map<string, CellPos> } {
    const size = this.gridSize();
    const board: string[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => '')
    );
    const candidates = [...this.sourceWords]
      .filter((w) => w.length <= size)
      .sort(() => Math.random() - 0.5);

    const placedWords: string[] = [];
    const starts = new Map<string, CellPos>();

    for (const word of candidates) {
      if (placedWords.length >= this.wordCount()) break;
      const placedPos = this.tryPlaceWord(board, word);
      if (placedPos) {
        placedWords.push(word);
        starts.set(word, placedPos);
      }
    }

    this.fillRandomLetters(board);

    return {
      words: placedWords,
      starts,
      board: board.map((row) => row.map((letter) => ({ letter, selected: false, found: false }))),
    };
  }

  private fillRandomLetters(board: string[][]): void {
    const size = this.gridSize();
    const totalCells = size * size;
    for (let i = 0; i < totalCells; i++) {
      const r = Math.floor(i / size);
      const c = i % size;
      if (!board[r][c]) {
        board[r][c] = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
      }
    }
  }

  private tryPlaceWord(board: string[][], word: string): CellPos | null {
    return this.tryPlaceWordRandomly(board, word) ?? this.tryPlaceWordFallback(board, word);
  }

  private tryPlaceWordRandomly(board: string[][], word: string): CellPos | null {
    const MAX_TRIES = 250;
    const size = this.gridSize();
    const dirs = this.allowedDirections();
    for (let tries = 0; tries < MAX_TRIES; tries++) {
      const placement = {
        dir: dirs[Math.floor(Math.random() * dirs.length)],
        row: Math.floor(Math.random() * size),
        col: Math.floor(Math.random() * size),
      };

      if (this.canPlaceWord(board, word, placement)) {
        this.placeWord(board, word, placement);
        return { r: placement.row, c: placement.col };
      }
    }
    return null;
  }

  private tryPlaceWordFallback(board: string[][], word: string): CellPos | null {
    const size = this.gridSize();
    const maxCols = size - word.length + 1;
    if (maxCols <= 0) return null;
    const totalCells = size * maxCols;
    for (let i = 0; i < totalCells; i++) {
      const r = Math.floor(i / maxCols);
      const c = i % maxCols;
      const placement = { row: r, col: c, dir: { r: 0, c: 1 } };
      if (this.canPlaceWord(board, word, placement)) {
        this.placeWord(board, word, placement);
        return { r, c };
      }
    }
    return null;
  }

  private canPlaceWord(board: string[][], word: string, placement: Placement): boolean {
    const { row, col, dir } = placement;
    const size = this.gridSize();
    for (let i = 0; i < word.length; i++) {
      const rr = row + dir.r * i;
      const cc = col + dir.c * i;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) return false;
      const current = board[rr][cc];
      if (current && current !== word[i]) return false;
    }
    return true;
  }

  private placeWord(board: string[][], word: string, placement: Placement): void {
    const { row, col, dir } = placement;
    for (let i = 0; i < word.length; i++) {
      const rr = row + dir.r * i;
      const cc = col + dir.c * i;
      board[rr][cc] = word[i];
    }
  }
}
