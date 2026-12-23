/**
 * The blank timesheets offered on /printable-timesheets/. The files are drawn by
 * scripts/make-timesheets.mjs, which uses the same ids.
 */
export interface PrintableSheet {
  id: string;
  name: string;
  summary: string;
}

export const printableSheets: readonly PrintableSheet[] = [
  { id: 'weekly', name: 'Weekly timesheet', summary: 'Seven days, one shift a day, with room for notes.' },
  { id: 'weekly-split', name: 'Weekly timesheet, split shifts', summary: 'Seven days with two start and end times a day.' },
  { id: 'biweekly', name: 'Biweekly timesheet', summary: 'Fourteen days with a subtotal for each week.' },
  { id: 'monthly', name: 'Monthly and semi-monthly timesheet', summary: 'Days 1 to 31 with a subtotal after the 15th.' },
];

export const sheetPdf = (sheet: PrintableSheet, paper: 'letter' | 'a4') => `/timesheets/${sheet.id}-timesheet-${paper}.pdf`;
export const sheetPreview = (sheet: PrintableSheet) => `/timesheets/${sheet.id}-timesheet.png`;
