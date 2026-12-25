import { buildSchedule, firstDueDate } from "../src/modules/loans/emiCalculator.js";

const fmt = (p) =>
  (p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function show(title, input) {
  const plan = buildSchedule(input);
  console.log(`\n=== ${title} ===`);
  console.table(
    plan.installments.map((i) => ({
      No: i.number,
      Due: i.dueDate.toISOString().slice(0, 10),
      Principal: fmt(i.principalPaise),
      Interest: fmt(i.interestPaise),
      EMI: fmt(i.amountPaise),
      Balance: fmt(i.balanceAfterPaise),
    }))
  );
  console.log(
    "EMI:", fmt(plan.emiAmountPaise),
    "| Total interest:", fmt(plan.totalInterestPaise),
    "| Total payable:", fmt(plan.totalPayablePaise)
  );

  const principalSum = plan.installments.reduce((s, i) => s + i.principalPaise, 0);
  const lastBalance = plan.installments[plan.installments.length - 1].balanceAfterPaise;
  console.log(
    "CHECK principal adds up:", principalSum === input.principal * 100,
    "| final balance is zero:", lastBalance === 0
  );
}

const start = new Date(Date.UTC(2027, 0, 10)); // 10 Jan 2027

show("REDUCING: 1,00,000 at 12% for 12 months, due on the 5th", {
  principal: 100000, annualRate: 12, tenureMonths: 12,
  interestType: "REDUCING", startDate: start, dueDay: 5,
});

show("FLAT: 1,00,000 at 12% for 12 months, due on the 5th", {
  principal: 100000, annualRate: 12, tenureMonths: 12,
  interestType: "FLAT", startDate: start, dueDay: 5,
});

show("REDUCING with 0% interest: 12,000 for 6 months", {
  principal: 12000, annualRate: 0, tenureMonths: 6,
  interestType: "REDUCING", startDate: start, dueDay: 5,
});

console.log("\n=== First due date rule (due day = 5th) ===");
for (const day of [10, 25]) {
  const s = new Date(Date.UTC(2027, 0, day));
  console.log(
    `Loan starts ${s.toISOString().slice(0, 10)} -> first EMI ${firstDueDate(s, 5).toISOString().slice(0, 10)}`
  );
}