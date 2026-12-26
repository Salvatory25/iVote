import * as XLSX from 'xlsx';

export interface ParsedVoterRow {
  rowNumber: number;
  registration_number: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  department: string | null;
  faculty: string | null;
  class_name: string | null;
  membership_category: string | null;
  eligibility_status: 'eligible' | 'pending_review' | 'ineligible' | 'suspended';
  errors: string[];
}

export interface VoterImportPreview {
  filename: string;
  totalRows: number;
  validRows: ParsedVoterRow[];
  rejectedRows: ParsedVoterRow[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function pickField(raw: Record<string, unknown>, candidates: string[]): string {
  for (const key of Object.keys(raw)) {
    const normalized = key.trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (candidates.includes(normalized)) {
      const val = raw[key];
      return val === null || val === undefined ? '' : String(val).trim();
    }
  }
  return '';
}

export function validateVoterRecords(
  rawRows: Record<string, unknown>[],
  existingRegNumbers: Set<string>,
  filename: string
): VoterImportPreview {
  const seenInFile = new Set<string>();
  const validRows: ParsedVoterRow[] = [];
  const rejectedRows: ParsedVoterRow[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header row
    const regNo = pickField(raw, [
      'registrationnumber',
      'regno',
      'regnumber',
      'studentid',
      'memberid',
      'membershipnumber',
      'idnumber',
    ]);
    const fullName = pickField(raw, ['fullname', 'name', 'votername', 'studentname', 'membername']);
    const email = pickField(raw, ['email', 'emailaddress']);
    const phone = pickField(raw, ['phone', 'phonenumber', 'mobile', 'msisdn']);
    const department = pickField(raw, ['department', 'dept']);
    const faculty = pickField(raw, ['faculty', 'school', 'college', 'division']);
    const className = pickField(raw, ['class', 'classname', 'year', 'cohort', 'level']);
    const category = pickField(raw, ['category', 'membershipcategory', 'type', 'group']);
    const statusRaw = pickField(raw, ['status', 'eligibilitystatus']).toLowerCase();

    const errors: string[] = [];

    if (!regNo) {
      errors.push('Missing registration number');
    } else {
      const regKey = regNo.toLowerCase();
      if (seenInFile.has(regKey)) {
        errors.push(`Duplicate registration number in file (${regNo})`);
      } else if (existingRegNumbers.has(regKey)) {
        errors.push(`Already exists in institutional voter register (${regNo})`);
      }
      seenInFile.add(regKey);
    }

    if (!fullName || fullName.length < 2) {
      errors.push('Missing or invalid full name');
    }

    if (email && !EMAIL_RE.test(email)) {
      errors.push(`Invalid email format (${email})`);
    }

    if (!email && !phone) {
      errors.push('Provide at least an email address or phone number for OTP verification');
    }

    const allowedStatuses = ['eligible', 'pending_review', 'ineligible', 'suspended'] as const;
    const eligibility_status = allowedStatuses.includes(statusRaw as (typeof allowedStatuses)[number])
      ? (statusRaw as (typeof allowedStatuses)[number])
      : 'eligible';

    const parsed: ParsedVoterRow = {
      rowNumber,
      registration_number: regNo,
      full_name: fullName,
      email: email ? email.toLowerCase() : null,
      phone: phone || null,
      department: department || null,
      faculty: faculty || null,
      class_name: className || null,
      membership_category: category || null,
      eligibility_status,
      errors,
    };

    if (errors.length > 0) {
      rejectedRows.push(parsed);
    } else {
      validRows.push(parsed);
    }
  });

  return {
    filename,
    totalRows: rawRows.length,
    validRows,
    rejectedRows,
  };
}

export async function parseVoterSpreadsheetFile(
  file: File,
  existingRegNumbers: Set<string>
): Promise<VoterImportPreview> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded file contains no worksheets.');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawRows.length === 0) {
    throw new Error('The uploaded file contains no voter rows.');
  }
  return validateVoterRecords(rawRows, existingRegNumbers, file.name);
}

export function generateVoterCsvTemplate(): string {
  return [
    'registration_number,full_name,email,phone,faculty,department,class_name,membership_category',
    'REG-2026-001,Amina Hassan,amina.hassan@example.org,+255712000001,Engineering,Computer Science,Year 3,Undergraduate',
    'REG-2026-002,Joseph Mwakasege,joseph.m@example.org,+255712000002,Business,Finance,Year 2,Undergraduate',
  ].join('\n');
}
