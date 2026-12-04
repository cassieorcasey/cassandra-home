import { expect, test } from 'vitest';
import { islandTitle } from './island';

test('island shows the suite name when no app is focused', () => expect(islandTitle(null)).toBe('cassandra.suite'));
test('island shows the focused app name', () => expect(islandTitle('Lemma')).toBe('Lemma'));
