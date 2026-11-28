/** A minimal test runner that works in the browser without any dependencies. */

const tests = [];

export function test(name, fn) {
  tests.push({ name, fn });
}

export const assert = {
  ok(value, message = 'Expected value to be truthy') {
    if (!value) throw new Error(message);
  },
  equal(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(message ?? `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
  },
  deepEqual(actual, expected, message) {
    const a = JSON.stringify(actual);
    const b = JSON.stringify(expected);
    if (a !== b) throw new Error(message ?? `Expected ${b}, got ${a}`);
  },
  /** Passes if fn throws (or rejects with) an error of the given type. */
  async throws(fn, ErrorType, messagePart) {
    try {
      await fn();
    } catch (error) {
      if (ErrorType && !(error instanceof ErrorType)) {
        throw new Error(`Expected ${ErrorType.name}, got ${error.name}: ${error.message}`);
      }
      if (messagePart && !error.message.includes(messagePart)) {
        throw new Error(`Expected error message to include "${messagePart}", got "${error.message}"`);
      }
      return;
    }
    throw new Error(`Expected ${ErrorType?.name ?? 'an error'} to be thrown`);
  },
};

export async function run(output) {
  const results = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      results.push({ name, passed: true });
    } catch (error) {
      results.push({ name, passed: false, error: error.message });
    }
  }

  const failed = results.filter((r) => !r.passed);
  const summary = document.createElement('p');
  summary.className = failed.length ? 'summary fail' : 'summary pass';
  summary.textContent = `${results.length - failed.length} passed, ${failed.length} failed`;

  const list = document.createElement('ul');
  for (const result of results) {
    const item = document.createElement('li');
    item.className = result.passed ? 'pass' : 'fail';
    item.textContent = `${result.passed ? '✓' : '✗'} ${result.name}${result.passed ? '' : ` — ${result.error}`}`;
    list.append(item);
  }
  output.replaceChildren(summary, list);

  window.testResults = { passed: results.length - failed.length, failed: failed.length, failures: failed };
  return window.testResults;
}
