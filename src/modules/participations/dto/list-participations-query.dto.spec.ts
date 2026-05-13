import { parseParticipationStatusCsv } from './list-participations-query.dto';

describe('parseParticipationStatusCsv', () => {
  it('parses single and multiple statuses', () => {
    expect(parseParticipationStatusCsv('ACTIVE')).toEqual(['ACTIVE']);
    expect(parseParticipationStatusCsv('ACTIVE,PENDING_DEPOSIT')).toEqual([
      'ACTIVE',
      'PENDING_DEPOSIT',
    ]);
  });

  it('returns undefined for empty', () => {
    expect(parseParticipationStatusCsv(undefined)).toBeUndefined();
    expect(parseParticipationStatusCsv('  ')).toBeUndefined();
  });

  it('throws on invalid token', () => {
    expect(() => parseParticipationStatusCsv('FOO')).toThrow('Invalid status');
  });
});
