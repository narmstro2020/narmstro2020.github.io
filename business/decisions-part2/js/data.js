/*
  DECISIONS, DECISIONS, DECISIONS, PART 2 — activity data
  ------------------------------------------------
  Everything students read and every dollar amount lives in this file.
  To change a number, edit it here, save, and push to GitHub. No other file needs to change.

  Rules for editing:
    - Money in = positive number, money out = negative number (no $ or commas).
    - "decision"    : three choices, each with its own amount.
    - "consequence" : "basedOn" lists the earlier decision(s) it depends on.
                      "outcomes" has one entry per choice letter ("A", "B", "C").
                      If it depends on two decisions, the keys are "A+B" style
                      (first decision's letter + second decision's letter).
    - "random"      : six outcomes, one for each face of the die the student rolls.
                      Optional "adjust" adds an extra amount based on an earlier decision.

  The amounts below come from the teacher copy of the activity. The wording is this site's own.
*/
window.DECISIONS_DATA = {
  settings: {
    title: "Decisions, Decisions, Decisions: Part 2",
    course: "Intro to Business",
    minWhyLength: 10, // characters a student must type in "Why?" before locking a choice
    // false = students choose without seeing any dollar amounts; the amount for their
    // choice appears only after they lock it in. true = amounts show on every choice.
    showAmountsBeforeChoosing: false
  },

  parts: [
    /* ============================== PART 2 ============================== */
    {
      id: "part2",
      title: "Part 2",
      subtitle: "Credit, insurance, and investing",
      intro: "You have $6,000 in savings. Over 17 situations you will set up a household, borrow for a car, buy insurance, keep records, and invest.",
      startLabel: "Savings",
      startBalance: 6000,
      reflection: {
        changeCount: 2,
        factors: [2, 3, 8, 12]
      },
      situations: [
        {
          n: 1, type: "decision", topic: "Family Status",
          prompt: "Choose your household. Every choice starts with the same $6,000 in savings, but later costs will depend on who is in your home.",
          think: "More people can mean more income and more expenses. Which grows faster?",
          choices: [
            { key: "A", label: "Single, sharing an apartment with a roommate", detail: "", amount: 0 },
            { key: "B", label: "Married, no children", detail: "", amount: 0 },
            { key: "C", label: "Married with a two-year-old", detail: "", amount: 0 }
          ]
        },
        {
          n: 2, type: "decision", topic: "Using Credit",
          prompt: "You want a loan to buy a two-year-old car. Each lender asks for a different down payment and charges a different interest rate.",
          think: "A small down payment is easier today. What does the interest rate do to the total you pay?",
          choices: [
            { key: "A", label: "Bank loan", detail: "Largest down payment, average interest rate", amount: -2200 },
            { key: "B", label: "Credit union loan", detail: "Medium down payment, lower interest rate for members", amount: -1800 },
            { key: "C", label: "Consumer finance company loan", detail: "Smallest down payment, much higher interest rate", amount: -900 }
          ]
        },
        {
          n: 3, type: "decision", topic: "Automobile Insurance",
          prompt: "The car needs insurance. More coverage costs more. The amount is the premium.",
          think: "Insurance trades a small certain cost for protection from a large uncertain one. How big a repair bill could you cover yourself?",
          choices: [
            { key: "A", label: "Full coverage with no deductible", detail: "The insurer pays for all damage", amount: -350 },
            { key: "B", label: "Full coverage with a $100 deductible", detail: "You pay the first $100 of damage to your car", amount: -250 },
            { key: "C", label: "Liability only", detail: "Covers injury and damage you cause to others, nothing for your own car", amount: -200 }
          ]
        },
        {
          n: 4, type: "random", topic: "Inflation or Deflation",
          prompt: "Prices in general can rise (inflation) or fall (deflation). Roll the die to see what happens to your cost of living.",
          draws: [
            { amount: -15, text: "Low inflation. Prices rise a little." },
            { amount: -25, text: "Moderate inflation. Prices rise." },
            { amount: 0, text: "No inflation. Prices hold steady." },
            { amount: 20, text: "Slight deflation. Prices slip and your money goes further." },
            { amount: -60, text: "High inflation. Prices jump." },
            { amount: -10, text: "Low inflation. Prices creep up." }
          ]
        },
        {
          n: 5, type: "consequence", topic: "Family Expenses", basedOn: [1],
          prompt: "Your household from Situation 1 has extra living expenses.",
          outcomes: {
            A: { amount: -275, text: "Entertainment and meals in restaurants." },
            B: { amount: -225, text: "Entertainment and restaurants." },
            C: { amount: -250, text: "Entertainment and child care." }
          }
        },
        {
          n: 6, type: "decision", topic: "Financial Records",
          prompt: "You need a way to track what you earn and spend. Pick a record-keeping method.",
          think: "The cheapest tool is not always the cheapest outcome. Which one will you really keep up with?",
          choices: [
            { key: "A", label: "Use your checkbook register as your only record", detail: "Free", amount: 0 },
            { key: "B", label: "Buy a paper record book with columns for each category", detail: "One-time cost", amount: -20 },
            { key: "C", label: "Buy budgeting software", detail: "One-time cost", amount: -65 }
          ]
        },
        {
          n: 7, type: "random", topic: "Increased or Decreased Savings",
          prompt: "Unexpected events add to your savings or take from it. Roll the die.",
          draws: [
            { amount: -70, text: "Unexpected medical expenses." },
            { amount: 50, text: "An unexpected tax refund." },
            { amount: -60, text: "You owe more in taxes than you planned." },
            { amount: 100, text: "An unexpected salary bonus." },
            { amount: 80, text: "An unexpected tax refund." },
            { amount: -40, text: "You owe more in taxes than you planned." }
          ]
        },
        {
          n: 8, type: "decision", topic: "Health Insurance",
          prompt: "Your employer's health plan only covers certain situations. You can buy more coverage or go without. The amount is the premium.",
          think: "What is the most a hospital stay could cost you under each choice?",
          choices: [
            { key: "A", label: "Add insurance that pays 90 percent of medical costs", detail: "You pay the other 10 percent", amount: -220 },
            { key: "B", label: "Add full coverage for all medical and hospital costs", detail: "Highest premium", amount: -350 },
            { key: "C", label: "No extra health insurance", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 9, type: "random", topic: "Your Credit Rating",
          prompt: "How you handle debt changes your credit rating, and your rating changes what borrowing costs you. Roll the die.",
          draws: [
            { amount: 70, text: "You pay early and earn a lower finance charge." },
            { amount: -20, text: "One late payment brings a penalty." },
            { amount: 30, text: "Early payments save you money." },
            { amount: 50, text: "Early payments save you money." },
            { amount: 25, text: "Early payments save you a little." },
            { amount: -40, text: "Late payments cost you." }
          ]
        },
        {
          n: 10, type: "consequence", topic: "Auto Accident", basedOn: [3],
          prompt: "Your car is damaged in an accident. Your insurance choice in Situation 3 decides who pays for the repair.",
          outcomes: {
            A: { amount: 0, text: "Full coverage with no deductible pays the whole repair bill." },
            B: { amount: -100, text: "You pay the $100 deductible and the insurer pays the rest." },
            C: { amount: -270, text: "Liability coverage pays nothing for your own car. The repair bill is yours." }
          }
        },
        {
          n: 11, type: "random", topic: "Salary Bonus",
          prompt: "Your job performance earns you a salary bonus. Roll the die to see how much.",
          draws: [
            { amount: 400, text: "A good bonus." },
            { amount: 650, text: "A large bonus." },
            { amount: 350, text: "The smallest bonus." },
            { amount: 500, text: "A solid bonus." },
            { amount: 850, text: "The largest bonus." },
            { amount: 550, text: "A solid bonus." }
          ]
        },
        {
          n: 12, type: "decision", topic: "Investment Choice",
          prompt: "You decide to invest $300 of your savings. Pick where it goes.",
          think: "Higher possible return usually comes with higher risk. How would you feel if this $300 shrank?",
          choices: [
            { key: "A", label: "Buy stocks worth $300", detail: "Plus a broker commission", amount: -340 },
            { key: "B", label: "Put $300 in a mutual fund", detail: "No commission", amount: -300 },
            { key: "C", label: "Put $300 in a savings certificate at a local bank or credit union", detail: "Fixed interest rate", amount: -300 }
          ]
        },
        {
          n: 13, type: "random", topic: "Insurance Rates",
          prompt: "Your driving record changes what you pay for car insurance. Roll the die.",
          draws: [
            { amount: 40, text: "A good driving record lowers your rate." },
            { amount: -70, text: "Several accidents raise your rate." },
            { amount: 30, text: "A good driving record lowers your rate." },
            { amount: -40, text: "A speeding ticket raises your rate." },
            { amount: 50, text: "You complete a driver's education course and earn a discount." },
            { amount: 30, text: "A good driving record lowers your rate." }
          ]
        },
        {
          n: 14, type: "consequence", topic: "Medical Expenses", basedOn: [8],
          prompt: "Unexpected hospital and doctor bills arrive. Your choice in Situation 8 decides your share.",
          outcomes: {
            A: { amount: -70, text: "Your added insurance pays most of it. You pay what it does not cover." },
            B: { amount: 0, text: "Full coverage pays the entire bill." },
            C: { amount: -170, text: "Your employer's basic plan leaves a larger share for you to pay." }
          }
        },
        {
          n: 15, type: "random", topic: "Investment Return",
          prompt: "Your past investments have earned dividends and interest. Roll the die to see how much.",
          draws: [
            { amount: 600, text: "The largest payout." },
            { amount: 450, text: "A strong payout." },
            { amount: 150, text: "The smallest payout." },
            { amount: 200, text: "A modest payout." },
            { amount: 300, text: "An average payout." },
            { amount: 550, text: "A strong payout." }
          ]
        },
        {
          n: 16, type: "consequence", topic: "Budget Problems", basedOn: [6],
          prompt: "You look over your financial records. The method you picked in Situation 6 decides what you find.",
          outcomes: {
            A: { amount: -20, text: "Your checkbook alone did not keep clear records, and you pay bank service charges." },
            B: { amount: 0, text: "Your record book kept everything in order. No expense." },
            C: { amount: 0, text: "Your budgeting program kept everything in order. No expense." }
          }
        },
        {
          n: 17, type: "consequence", topic: "Investment Return", basedOn: [12],
          prompt: "You cash out the investment you made in Situation 12. The amount is what you get back.",
          outcomes: {
            A: { amount: 280, text: "Your stock is now worth $280. After the commission, that is a loss of $60." },
            B: { amount: 340, text: "Your mutual fund is now worth $340, a gain of $40." },
            C: { amount: 320, text: "Your savings certificate paid interest and is worth $320, a gain of $20." }
          }
        }
      ]
    }
  ]
};
