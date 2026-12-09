/**
 * OK (Enter / the remote's centre button) as press-and-release, kept pure for tests.
 *
 * - A short press activates the element it started on, on **release**.
 * - Holding past the hold time fires the hold instead, and that release activates nothing.
 * - Key repeats while held are ignored.
 */
export class OkPress<T> {
  private target: T | null = null;
  private held = false;

  /** OK went down on `target`. Returns true if this starts a new press (start the hold timer). */
  down(target: T | null, repeat: boolean): boolean {
    if (repeat || this.target !== null || this.held) return false;
    if (target === null) return false;
    this.target = target;
    return true;
  }

  /** The hold timer ran out while OK was still down. Returns true if a hold should fire. */
  hold(): boolean {
    if (this.target === null) return false;
    this.target = null;
    this.held = true;
    return true;
  }

  /** True between a fired hold and its release (swallow everything until then). */
  get holding(): boolean {
    return this.held;
  }

  /** True while a press is in progress (down, not yet released or held). */
  get pressed(): boolean {
    return this.target !== null;
  }

  /** OK came up. Returns the element to activate, or null after a hold. */
  up(): T | null {
    const t = this.held ? null : this.target;
    this.target = null;
    this.held = false;
    return t;
  }

  /** Forget the current press (e.g. focus moved away mid-press). */
  cancel(): void {
    this.target = null;
  }
}
