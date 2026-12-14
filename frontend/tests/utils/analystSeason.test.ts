import { describe, expect, it } from 'vitest';
import { summarizeDriverSeason } from '../../src/utils/analystSeason';

describe('summarizeDriverSeason', () => {
    it('counts race wins, podiums, qualifying poles and non-finishes only', () => {
        expect(
            summarizeDriverSeason([
                { qualifying: 1, sprint: 2, race: 1 },
                { qualifying: 2, sprint: 1, race: 3 },
                { qualifying: 3, race: 'DNF' },
                { qualifying: 1, race: 'DSQ' },
                { qualifying: 4, race: 'DNS' },
                { qualifying: 5, sprint: 1, race: 4 },
            ])
        ).toEqual({ wins: 1, podiums: 2, poles: 2, nonFinishes: 3 });
    });

    it('returns zeroes when there are no classified rounds', () => {
        expect(summarizeDriverSeason([])).toEqual({
            wins: 0,
            podiums: 0,
            poles: 0,
            nonFinishes: 0,
        });
    });
});
