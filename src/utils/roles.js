// Mirrors policy.js on the server, only to hide what a role can't do. The server decides.
// Day-to-day desk and care work: everyone except HR, so job titles the clinic types in keep working.
const CARE = { not: ["HR"] };
const permits = (rule, role) => (Array.isArray(rule) ? rule.includes(role) : !!rule && !!role && !rule.not.includes(role));

const RULES = {
  "patients.write": CARE,
  "patients.delete": [],
  "visits.write": CARE,
  "payments.take": CARE,
  "payments.void": ["Accounts"],
  "balance.writeoff": ["Accounts"],
  "money.log": CARE,
  "money.history": ["Accounts"],
  "stock.add": ["Pharmacist", "Nurse"],
  "stock.correct": ["Pharmacist"],
  "stock.delete": [],
  "allergies.edit": ["Doctor", "Nurse", "Pharmacist", "Paramedic"],
};

export const can = (user, rule) =>
  user?.role === "Admin" || user?.role === "Super Admin" || permits(RULES[rule], user?.role);
