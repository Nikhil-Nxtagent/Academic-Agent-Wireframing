/** Deterministic sample dataset shared by the interactive lesson widgets. */
export type StudentRow = {
  id: string;
  name: string;
  branch: string;
  city: string;
  credits: number;
  score: number;
  fee: "Paid" | "Due";
};

export const STUDENTS: StudentRow[] = [
  { id: "S101", name: "Aarav Menon", branch: "CSE", city: "Vijayawada", credits: 22, score: 88, fee: "Paid" },
  { id: "S102", name: "Diya Rao", branch: "CSE", city: "Hyderabad", credits: 20, score: 74, fee: "Due" },
  { id: "S103", name: "Kabir Shah", branch: "ECE", city: "Vijayawada", credits: 18, score: 61, fee: "Paid" },
  { id: "S104", name: "Meera Iyer", branch: "CSE", city: "Chennai", credits: 24, score: 93, fee: "Paid" },
  { id: "S105", name: "Rohan Das", branch: "MECH", city: "Guntur", credits: 16, score: 47, fee: "Due" },
  { id: "S106", name: "Sara Khan", branch: "ECE", city: "Hyderabad", credits: 21, score: 79, fee: "Paid" },
  { id: "S107", name: "Vihaan Patel", branch: "MECH", city: "Chennai", credits: 19, score: 55, fee: "Due" },
  { id: "S108", name: "Ananya Bose", branch: "CSE", city: "Guntur", credits: 23, score: 84, fee: "Paid" },
];

export const COLUMNS: { key: keyof StudentRow; label: string; numeric?: boolean }[] = [
  { key: "id", label: "student_id" },
  { key: "name", label: "name" },
  { key: "branch", label: "branch" },
  { key: "city", label: "city" },
  { key: "credits", label: "credits", numeric: true },
  { key: "score", label: "score", numeric: true },
  { key: "fee", label: "fee_status" },
];
