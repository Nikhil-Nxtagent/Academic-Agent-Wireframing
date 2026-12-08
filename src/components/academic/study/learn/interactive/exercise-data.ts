import type { Table } from "./sql-engine";
import { STUDENTS } from "./data";

/** The main practice table — same eight learners used by the other widgets. */
export const STUDENTS_TABLE: Table = {
  name: "students",
  columns: ["student_id", "name", "branch", "city", "credits", "score", "fee_status"],
  rows: STUDENTS.map((s) => ({
    student_id: s.id,
    name: s.name,
    branch: s.branch,
    city: s.city,
    credits: s.credits,
    score: s.score,
    fee_status: s.fee,
  })),
};

/**
 * A deliberately messy table: the same students as they would live in a
 * spreadsheet, with duplicated rows, an impossible score and a blank branch.
 * Used for the integrity exercise in "DBMS vs file systems".
 */
export const MESSY_TABLE: Table = {
  name: "records",
  columns: ["row_id", "student_id", "name", "city", "score", "fee_status"],
  rows: [
    { row_id: 1, student_id: "S101", name: "Aarav Menon", city: "Vijayawada", score: 88, fee_status: "Paid" },
    { row_id: 2, student_id: "S102", name: "Diya Rao", city: "Hyderabad", score: 74, fee_status: "Due" },
    { row_id: 3, student_id: "S101", name: "Aarav Menon", city: "Guntur", score: 88, fee_status: "Paid" },
    { row_id: 4, student_id: "S103", name: "Kabir Shah", city: "Vijayawada", score: 161, fee_status: "Paid" },
    { row_id: 5, student_id: "S104", name: "Meera Iyer", city: "Chennai", score: 93, fee_status: "Paid" },
    { row_id: 6, student_id: "S102", name: "Diya Rao", city: "Hyderabad", score: 74, fee_status: "Paid" },
    { row_id: 7, student_id: "S105", name: "Rohan Das", city: "Guntur", score: -4, fee_status: "Due" },
    { row_id: 8, student_id: "S106", name: "Sara Khan", city: "Hyderabad", score: 79, fee_status: "Due" },
  ],
};

export const TABLES: Record<string, Table> = {
  students: STUDENTS_TABLE,
  records: MESSY_TABLE,
};
