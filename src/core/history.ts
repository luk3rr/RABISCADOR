/*
 * Filename: src/core/history.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { Scene } from './scene';
import type { Item } from './types';

/** One undoable change. Each carries what is needed to apply it and to reverse it. */
export type Command =
  | { readonly type: 'add'; readonly item: Item }
  | { readonly type: 'remove'; readonly item: Item; readonly position: number }
  | { readonly type: 'update'; readonly before: Item; readonly after: Item }
  | { readonly type: 'clear'; readonly items: readonly Item[] }
  /** Several commands that undo and redo as one step (a group move, a group delete). */
  | { readonly type: 'batch'; readonly commands: readonly Command[] };

const DEFAULT_LIMIT = 200;

function apply(scene: Scene, command: Command): void {
  switch (command.type) {
    case 'add':
      scene.add(command.item);
      break;
    case 'remove':
      scene.remove(command.item.id);
      break;
    case 'update':
      scene.replace(command.after);
      break;
    case 'clear':
      scene.clear();
      break;
    case 'batch':
      for (const inner of command.commands) apply(scene, inner);
      break;
  }
}

function reverse(scene: Scene, command: Command): void {
  switch (command.type) {
    case 'add':
      scene.remove(command.item.id);
      break;
    case 'remove':
      scene.add(command.item, command.position);
      break;
    case 'update':
      scene.replace(command.before);
      break;
    case 'clear':
      for (const item of command.items) scene.add(item);
      break;
    case 'batch':
      for (const inner of [...command.commands].reverse()) reverse(scene, inner);
      break;
  }
}

/** Undo and redo over a scene. Running a new command drops the redo stack. */
export class History {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly limit = DEFAULT_LIMIT,
  ) {}

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Applies a command to the scene and records it. */
  run(command: Command): void {
    apply(this.scene, command);
    this.undoStack.push(command);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }

  undo(): boolean {
    const command = this.undoStack.pop();
    if (!command) return false;
    reverse(this.scene, command);
    this.redoStack.push(command);
    return true;
  }

  redo(): boolean {
    const command = this.redoStack.pop();
    if (!command) return false;
    apply(this.scene, command);
    this.undoStack.push(command);
    return true;
  }

  /** Forgets everything that can be undone or redone, e.g. after the scene was reloaded. */
  reset(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
