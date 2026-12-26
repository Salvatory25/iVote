import { describe, expect, it } from 'vitest';
import { validateVoterRecords } from './voterParser';

describe('validateVoterRecords', () => {
  it('accepts valid rows and flags duplicates, missing fields, and invalid emails', () => {
    const existing = new Set(['reg-existing']);
    const result = validateVoterRecords(
      [
        {
          registration_number: 'REG-001',
          full_name: 'Amina Hassan',
          email: 'amina@institution.org',
          phone: '+255712000001',
          department: 'CS',
        },
        {
          registration_number: 'REG-001',
          full_name: 'Duplicate In File',
          email: 'dup@institution.org',
        },
        {
          registration_number: 'REG-EXISTING',
          full_name: 'Already Registered',
          email: 'already@institution.org',
        },
        {
          registration_number: '',
          full_name: 'No Reg Number',
          email: 'bad-email',
        },
        {
          registration_number: 'REG-004',
          full_name: 'No Contact Info',
          email: '',
          phone: '',
        },
      ],
      existing,
      'voters.csv'
    );

    expect(result.totalRows).toBe(5);
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0].registration_number).toBe('REG-001');
    expect(result.rejectedRows).toHaveLength(4);
    expect(result.rejectedRows[0].errors[0]).toMatch(/Duplicate registration number/i);
    expect(result.rejectedRows[1].errors[0]).toMatch(/Already exists/i);
    expect(result.rejectedRows[2].errors).toEqual(
      expect.arrayContaining(['Missing registration number', 'Invalid email format (bad-email)'])
    );
    expect(result.rejectedRows[3].errors[0]).toMatch(/at least an email address or phone/i);
  });
});
