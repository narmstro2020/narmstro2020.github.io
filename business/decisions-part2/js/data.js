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

  All amounts below are invented for this site. Replace them with your own if you like.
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
          prompt: "Choose your household. Every choice starts with the same $6,000, but later costs will depend on who is in your home. The amount is household income for this period.",
          think: "More people can mean more income and more expenses. Which grows faster?",
          choices: [
            { key: "A", label: "Single, sharing an apartment with a roommate", detail: "One income, split rent", amount: 2600 },
            { key: "B", label: "Married, no children", detail: "Two incomes", amount: 4800 },
            { key: "C", label: "Married with a two-year-old", detail: "One full-time and one part-time income", amount: 4200 }
          ]
        },
        {
          n: 2, type: "decision", topic: "Using Credit",
          prompt: "You want a loan to buy a two-year-old car. Each lender asks for a different down payment and charges a different interest rate.",
          think: "A small down payment is easier today. What does the interest rate do to the total you pay?",
          choices: [
            { key: "A", label: "Bank loan", detail: "Largest down payment, average interest rate", amount: -1500 },
            { key: "B", label: "Credit union loan", detail: "Medium down payment, lower interest rate for members", amount: -1000 },
            { key: "C", label: "Consumer finance company loan", detail: "Smallest down payment, much higher interest rate", amount: -500 }
          ]
        },
        {
          n: 3, type: "decision", topic: "Automobile Insurance",
          prompt: "The car needs insurance. More coverage costs more each year. The amount is the yearly premium.",
          think: "Insurance trades a small certain cost for protection from a large uncertain one. How big a repair bill could you cover yourself?",
          choices: [
            { key: "A", label: "Full coverage with no deductible", detail: "The insurer pays for all damage", amount: -1400 },
            { key: "B", label: "Full coverage with a $100 deductible", detail: "You pay the first $100 of damage to your car", amount: -1100 },
            { key: "C", label: "Liability only", detail: "Covers injury and damage you cause to others, nothing for your own car", amount: -600 }
          ]
        },
        {
          n: 4, type: "random", topic: "Inflation or Deflation",
          prompt: "Prices in general can rise (inflation) or fall (deflation). Roll the die to see what happens to your cost of living.",
          draws: [
            { amount: -320, text: "Prices rise about 4 percent across the board." },
            { amount: 140, text: "Prices slip a little and your paycheck goes further." },
            { amount: -450, text: "Grocery and utility bills spike." },
            { amount: 60, text: "Prices hold steady and a few things get cheaper." },
            { amount: 180, text: "Gasoline prices fall sharply for several months." },
            { amount: -240, text: "Rent and food both creep up." }
          ]
        },
        {
          n: 5, type: "consequence", topic: "Family Expenses", basedOn: [1],
          prompt: "Your household from Situation 1 has bills to pay: food, clothing, utilities, and more.",
          outcomes: {
            A: { amount: -1500, text: "One person's expenses, with rent and utilities split two ways." },
            B: { amount: -2600, text: "Two adults cost more to feed, clothe, and insure than one." },
            C: { amount: -3900, text: "Two adults and a toddler: child care, diapers, and doctor visits add up quickly." }
          }
        },
        {
          n: 6, type: "decision", topic: "Financial Records",
          prompt: "You need a way to track what you earn and spend. Pick a record-keeping method.",
          think: "The cheapest tool is not always the cheapest outcome. Which one will you really keep up with?",
          choices: [
            { key: "A", label: "Use your checkbook register as your only record", detail: "Free", amount: 0 },
            { key: "B", label: "Buy a paper record book with columns for each category", detail: "One-time cost", amount: -15 },
            { key: "C", label: "Buy budgeting software", detail: "One-time cost", amount: -60 }
          ]
        },
        {
          n: 7, type: "random", topic: "Increased or Decreased Savings",
          prompt: "Some months you add to savings and some months you dip into it. Roll the die.",
          draws: [
            { amount: 400, text: "Your automatic transfer to savings adds up." },
            { amount: -350, text: "You pull from savings for a trip." },
            { amount: 550, text: "You put your whole tax refund in savings." },
            { amount: -500, text: "Holiday spending comes out of savings." },
            { amount: 250, text: "A month of spending only on needs leaves extra to save." },
            { amount: -300, text: "Your phone breaks and savings covers the replacement." }
          ]
        },
        {
          n: 8, type: "decision", topic: "Health Insurance",
          prompt: "Your employer's health plan only covers certain situations. You can buy more coverage or go without. The amount is the yearly premium.",
          think: "What is the most a hospital stay could cost you under each choice?",
          choices: [
            { key: "A", label: "Add insurance that pays 90 percent of medical costs", detail: "You pay the other 10 percent", amount: -900 },
            { key: "B", label: "Add full coverage for all medical and hospital costs", detail: "Highest premium", amount: -1500 },
            { key: "C", label: "No extra health insurance", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 9, type: "random", topic: "Your Credit Rating",
          prompt: "How you handle debt changes your credit rating, and your rating changes what borrowing costs you. Roll the die.",
          adjust: {
            basedOn: 2,
            outcomes: {
              A: { amount: 0, text: "Your bank loan carries an average rate. No extra change." },
              B: { amount: 80, text: "Your credit union's lower rate saves you interest on the car loan." },
              C: { amount: -420, text: "The finance company's high rate adds a lot of interest to the car loan." }
            }
          },
          draws: [
            { amount: 200, text: "Every payment on time. A lender offers you a lower rate." },
            { amount: -260, text: "Two late payments bring fees and a higher rate." },
            { amount: 120, text: "You pay off a card and your score climbs." },
            { amount: -180, text: "You run a card up to its limit and your score drops." },
            { amount: 150, text: "A clean credit report gets a utility deposit waived." },
            { amount: -340, text: "A missed bill goes to a collection agency." }
          ]
        },
        {
          n: 10, type: "consequence", topic: "Auto Accident", basedOn: [3],
          prompt: "You slide on a wet road and hit a guardrail. No one is hurt, but your car needs $2,400 of repairs. Your insurance choice in Situation 3 decides who pays.",
          outcomes: {
            A: { amount: 0, text: "Full coverage with no deductible pays the whole repair bill." },
            B: { amount: -100, text: "You pay the $100 deductible and the insurer pays the rest." },
            C: { amount: -2400, text: "Liability coverage pays nothing for your own car. The full repair bill is yours." }
          }
        },
        {
          n: 11, type: "random", topic: "Salary Bonus",
          prompt: "Your employer hands out bonuses. Roll the die to see yours.",
          draws: [
            { amount: 200, text: "A small year-end thank-you." },
            { amount: 350, text: "A bonus for perfect attendance." },
            { amount: 500, text: "Your team hits its goal." },
            { amount: 750, text: "You bring in a new customer." },
            { amount: 1000, text: "The company has a record year." },
            { amount: 1500, text: "Your idea saves the company money and you get a share." }
          ]
        },
        {
          n: 12, type: "decision", topic: "Investment Choice",
          prompt: "You decide to invest $300 of your savings. Pick where it goes.",
          think: "Higher possible return usually comes with higher risk. How would you feel if this $300 shrank?",
          choices: [
            { key: "A", label: "Buy stocks worth $300", detail: "Plus a broker commission", amount: -325 },
            { key: "B", label: "Put $300 in a mutual fund", detail: "No commission", amount: -300 },
            { key: "C", label: "Put $300 in a savings certificate at a local bank or credit union", detail: "Fixed interest rate", amount: -300 }
          ]
        },
        {
          n: 13, type: "random", topic: "Insurance Rates",
          prompt: "Insurance companies adjust rates every year. Roll the die.",
          draws: [
            { amount: 120, text: "A clean driving record earns a safe-driver discount." },
            { amount: -150, text: "Claims rise in your zip code and so do rates." },
            { amount: 90, text: "You bundle two policies with one company and save." },
            { amount: -280, text: "A speeding ticket raises your premium." },
            { amount: 60, text: "A loyalty discount for staying with your insurer." },
            { amount: -110, text: "Your insurer raises rates statewide." }
          ]
        },
        {
          n: 14, type: "consequence", topic: "Medical Expenses", basedOn: [8],
          prompt: "Someone in your household needs an emergency room visit and a short hospital stay. The bill is $3,500. Your choice in Situation 8 decides your share.",
          outcomes: {
            A: { amount: -350, text: "Your added insurance pays 90 percent. You pay the remaining 10 percent." },
            B: { amount: 0, text: "Full coverage pays the entire bill." },
            C: { amount: -2800, text: "Your employer's basic plan covers only a small part. Most of the bill is yours." }
          }
        },
        {
          n: 15, type: "random", topic: "Investment Return",
          prompt: "Investments pay dividends or interest along the way. Roll the die to see what yours paid this period.",
          draws: [
            { amount: 15, text: "A small payout in a slow quarter." },
            { amount: 25, text: "A modest payout." },
            { amount: 40, text: "An average payout." },
            { amount: 60, text: "A better-than-average payout." },
            { amount: 85, text: "A strong payout." },
            { amount: 120, text: "A special one-time payout." }
          ]
        },
        {
          n: 16, type: "consequence", topic: "Budget Problems", basedOn: [6],
          prompt: "A busy few months test the record-keeping method you picked in Situation 6.",
          outcomes: {
            A: { amount: -450, text: "With only a checkbook register, you lose track, overdraw your account twice, and miss a bill." },
            B: { amount: -150, text: "Your record book catches most problems. One forgotten entry leads to a late fee." },
            C: { amount: -40, text: "The software warns you before your balance runs low. One small fee slips through." }
          }
        },
        {
          n: 17, type: "consequence", topic: "Investment Return", basedOn: [12],
          prompt: "You cash out the investment you made in Situation 12. The amount is what you get back.",
          outcomes: {
            A: { amount: 420, text: "Your stocks rose in value. Stocks could just as easily have fallen." },
            B: { amount: 375, text: "Your mutual fund spread the risk across many companies and grew steadily." },
            C: { amount: 318, text: "Your savings certificate paid exactly the interest it promised." }
          }
        }
      ]
    }
  ]
};
