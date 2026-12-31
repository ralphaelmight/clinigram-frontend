// Mirrors policy.js on the server, only to hide what a role can't do. The server decides.
// Day-to-day desk and care work: everyone except HR, so job titles the clinic types in keep working.
const CARE = { not: ["HR"] };
const permits = (rule, role) => (Array.isArray(rule) ? rule.includes(role) : !!rule && !!role && !rule.not.includes(role));

const RULES = {
  "patients.read": CARE,
  "patients.write": CARE,
  "patients.delete": [],
  "visits.write": CARE,
  "payments.take": CARE,
  "payments.void": ["Accounts"],
  "balance.writeoff": [],       // Super Admin only, see SUPER_ONLY
  "money.log": CARE,
  "money.history": ["Accounts", "Nurse"],
  "money.expense": { not: ["HR", "Nurse"] },
  "stock.add": ["Pharmacist", "Nurse"],
  "stock.correct": ["Pharmacist"],
  "stock.delete": [],
  "allergies.edit": ["Doctor", "Nurse", "Pharmacist", "Paramedic"],
};

// Rules an ordinary Admin doesn't get either.
const SUPER_ONLY = new Set(["balance.writeoff"]);

export const can = (user, rule) =>
  SUPER_ONLY.has(rule)
    ? user?.role === "Super Admin"
    : user?.role === "Admin" || user?.role === "Super Admin" || permits(RULES[rule], user?.role);
