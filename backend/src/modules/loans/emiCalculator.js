const toPaise = (rupees) => Math.round(rupees * 100);

export const formatPaise = (paise) => (paise / 100).toFixed(2);

// Split a whole number into n parts that add up to EXACTLY the total
function splitEvenly(total, n) {
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

function reducingParts(P, annualRate, n) {
  const r = annualRate / 12 / 100;
  const emi =
    r === 0
      ? P / n
      : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const emiPaise = Math.round(emi);

  let balance = P;
  const parts = [];
  for (let i = 1; i <= n; i++) {
    const interest = Math.round(balance * r);
    // Last installment clears whatever is left, so the balance ends at exactly 0
    const principal = i === n ? balance : emiPaise - interest;
    parts.push({ principal, interest });
    balance -= principal;
  }
  return parts;
}

function flatParts(P, annualRate, n) {
  const totalInterest = Math.round((P * annualRate * n) / (12 * 100));
  const principals = splitEvenly(P, n);
  const interests = splitEvenly(totalInterest, n);
  return principals.map((principal, i) => ({ principal, interest: interests[i] }));
}

// First EMI falls on the lender's due day, but never less than 15 days after the start
export function firstDueDate(startDate, dueDay) {
  const minGap = 15 * 24 * 60 * 60 * 1000;
  let monthOffset = 0;
  let due;
  do {
    due = new Date(
      Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + monthOffset, dueDay)
    );
    monthOffset += 1;
  } while (due.getTime() - startDate.getTime() < minGap);
  return due;
}

export function buildSchedule({ principal, annualRate, tenureMonths, interestType, startDate, dueDay }) {
  const P = toPaise(principal);
  const n = tenureMonths;
  const first = firstDueDate(startDate, dueDay);

  const dueOf = (i) =>
    new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, dueDay));

  const parts =
    interestType === "FLAT" ? flatParts(P, annualRate, n) : reducingParts(P, annualRate, n);

  let balance = P;
  const installments = parts.map((p, i) => {
    balance -= p.principal;
    return {
      number: i + 1,
      dueDate: dueOf(i),
      principalPaise: p.principal,
      interestPaise: p.interest,
      amountPaise: p.principal + p.interest,
      balanceAfterPaise: balance,
    };
  });

  const totalInterestPaise = installments.reduce((sum, i) => sum + i.interestPaise, 0);

  return {
    installments,
    emiAmountPaise: installments[0].amountPaise,
    totalInterestPaise,
    totalPayablePaise: P + totalInterestPaise,
  };
}