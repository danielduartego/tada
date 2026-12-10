/**
 * Deploy plan for the GitHub deploy workflow (TASK-030).
 *
 *   git diff --name-only A B | tsx functions/scripts/deployPlan.ts   # a push: targets from paths
 *   tsx functions/scripts/deployPlan.ts --choice tv                  # a manual run
 *
 * Prints `targets=<space list>` and `only=<firebase --only value>`, and appends them to
 * $GITHUB_OUTPUT when it is set.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { isManualChoice, onlyArg, targetsForChanges, targetsForChoice } from './deployTargets';

const i = process.argv.indexOf('--choice');
const choice = i >= 0 ? (process.argv[i + 1] ?? '') : null;
if (choice !== null && !isManualChoice(choice)) {
  console.error(`Unknown deploy choice "${choice}"`);
  process.exit(1);
}
const targets =
  choice !== null
    ? targetsForChoice(choice)
    : targetsForChanges(readFileSync(0, 'utf8').split('\n'));

const lines = [`targets=${targets.join(' ')}`, `only=${onlyArg(targets)}`];
console.log(lines.join('\n'));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n');
