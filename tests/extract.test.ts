// Run: npm run test:extract
import assert from "node:assert/strict";
import { basicExtract, asksForFee } from "../lib/extract";

const today = new Date(2026, 11, 20); // 20 Dec 2026, a Sunday
const read = (t: string) => basicExtract(t, today);
let n = 0;
const eq = (name: string, got: unknown, want: unknown) => { assert.deepEqual(got, want, name); n++; };

// Dates
eq("Dec 24", read("Walk-in at Acme Tech for Java Developer on Dec 24, 10 AM").date, "2026-12-24");
eq("24/12", read("Walk-in at Acme Tech for Java Developer on 24/12 at 10 AM").date, "2026-12-24");
eq("24th December", read("Walk-in at Acme Tech for Java Developer on 24th December, 10 AM").date, "2026-12-24");
eq("24 Dec 2026", read("Walk-in at Acme Tech on 24 Dec 2026").date, "2026-12-24");
eq("tomorrow", read("Walk-in at Acme Tech for Java Developer tomorrow 10 AM").date, "2026-12-21");
eq("today", read("Walk-in at Acme Tech today 10 AM").date, "2026-12-20");
eq("a date just passed stays in the past", read("Walk-in at Acme Tech on Dec 18").date, "2026-12-18");
eq("January without a year rolls to next year", read("Walk-in at Acme Tech on 5 Jan").date, "2027-01-05");
eq("range starts on the first day", read("Mega drive 22nd to 24th Dec at Acme Tech").date, "2026-12-22");
eq("no date found", read("Walk-in at Acme Tech for Java Developer").date, undefined);

// Area and landmark
const post = read("Walk-in drive at Acme Tech for Junior Java Developer on 29 Dec 2026, 10:00 AM to 1:00 PM. Venue: Mindspace, Madhapur, Hyderabad. Carry 2 resumes and ID proof. No fees.");
eq("area written in the post wins over a landmark nickname", post.area, "Madhapur");
eq("landmark is read from the venue", post.landmark, "Mindspace");
eq("company", post.company, "Acme Tech");
eq("role", post.role, "Junior Java Developer");
eq("times", [post.startTime, post.endTime], ["10:00", "13:00"]);
eq("a nickname alone still resolves", read("Walk-in at Acme Tech, Mindspace, 10 AM").area, "Hitech City");
eq("venue on its own line", read("Company: Acme Tech\nVenue: Cyber Towers, Hitech City\nDate: 24 Dec").landmark, "Cyber Towers");
eq("area alone gives no landmark", read("Company: Acme Tech\nVenue: Madhapur, Hyderabad").landmark, undefined);

// Fees
eq("fee post", asksForFee("Registration fee Rs 500 to be paid at venue"), true);
eq("no-fee wording is not a fee", asksForFee("No registration fee. Carry resume."), false);

console.log(`extract: ${n} checks passed`);

// Fee wording a post can use (each must be caught) and money words that are not a fee (each must pass).
{
  let m = 0;
  for (const t of ["Refundable deposit required", "refundable deposit of Rs 1000", "Training kit charges Rs 500", "training kit charges apply", "Pay 300 for ID card", "Rs.200 for uniform", "one time amount of 999 to be paid", "caution money 2000", "Bring Rs 500 demand draft", "DD of Rs 1000 in favour of the company", "laptop security deposit after joining", "application fee: 100", "pay via UPI 500", "Registration fee Rs 500 to be paid at venue", "₹250 towards verification", "interview slot booking charges"]) {
    assert.equal(asksForFee(t), true, `should be flagged: ${t}`); m++;
  }
  for (const t of ["No fees. Free entry.", "Salary Rs 15000 per month", "CTC 3 LPA, deposit your documents at the desk", "Pay 15000 per month plus incentives", "Pay 18k in hand", "No registration fee and no deposit", "Free of cost. Carry 2 resumes and ID card", "Stipend Rs 12,000. Training provided.", "Application form available at the venue", "Package 2.4 LPA. Interview rounds: aptitude, HR"]) {
    assert.equal(asksForFee(t), false, `should not be flagged: ${t}`); m++;
  }
  console.log(`fee wording: ${m} checks passed`);
}
