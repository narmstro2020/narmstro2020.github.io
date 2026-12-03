/*
  DECISIONS, DECISIONS, DECISIONS, PART 5 (optional) — activity data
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
    title: "Decisions, Decisions, Decisions: Part 5",
    course: "Intro to Business",
    minWhyLength: 10, // characters a student must type in "Why?" before locking a choice
    // false = students choose without seeing any dollar amounts; the amount for their
    // choice appears only after they lock it in. true = amounts show on every choice.
    showAmountsBeforeChoosing: false
  },

  parts: [
    /* ============================== PART 5 ============================== */
    {
      id: "part5",
      title: "Part 5",
      subtitle: "The long game",
      intro: "You are 40 years old. The business is steady, and you have $20,000 in personal savings. Over 20 situations you will save for retirement, protect your income, take out a mortgage, do your taxes, answer a relative who needs money, live through a stock market crash, guard your identity, and decide what happens to the business when you step away.",
      startLabel: "Savings",
      startBalance: 20000,
      reflection: {
        changeCount: 3,
        factors: [1, 2, 3, 7, 10]
      },
      situations: [
        {
          n: 1, type: "decision", topic: "Retirement Saving",
          prompt: "You can put $3,000 into a retirement account this year. Money in the account cannot be spent until you retire. The amount is what leaves your savings now.",
          think: "Money saved at 40 has 25 years to grow. How much does that time matter?",
          choices: [
            { key: "A", label: "Put $3,000 in the account and invest it in stock funds", detail: "The value rises and falls, sometimes sharply", amount: -3000 },
            { key: "B", label: "Put $3,000 in the account and invest it in bonds and bank certificates", detail: "The value grows slowly and steadily", amount: -3000 },
            { key: "C", label: "Wait and start saving for retirement later", detail: "You keep the $3,000 to use now", amount: 0 }
          ]
        },
        {
          n: 2, type: "decision", topic: "Protecting Your Income",
          prompt: "Your family depends on the money you earn. An insurance agent offers two kinds of protection. The amount is the yearly premium.",
          think: "Each kind of insurance covers one kind of loss. Which losses is your family most likely to face?",
          choices: [
            { key: "A", label: "Life insurance and disability insurance", detail: "Pays your family if you die, and pays you part of your income if you cannot work", amount: -950 },
            { key: "B", label: "Life insurance only", detail: "Pays your family if you die", amount: -350 },
            { key: "C", label: "Neither", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 3, type: "decision", topic: "A Bigger Home",
          prompt: "Your family buys a larger house and you need a mortgage. The amount is how much more you pay for housing this year than you did in your old home.",
          think: "The lowest payment today is one way to choose. What could each loan cost you over its whole life?",
          choices: [
            { key: "A", label: "30-year loan at a fixed interest rate", detail: "The payment never changes", amount: -1800 },
            { key: "B", label: "15-year loan at a fixed interest rate", detail: "Highest payment, and the loan is gone in half the time", amount: -3200 },
            { key: "C", label: "30-year loan at an adjustable interest rate", detail: "Lowest payment to start, and the rate can change after three years", amount: -1100 }
          ]
        },
        {
          n: 4, type: "random", topic: "Life Happens",
          prompt: "Some expenses and some good luck arrive without warning. Roll the die.",
          draws: [
            { amount: -700, text: "The furnace quits in January." },
            { amount: 400, text: "A relative leaves you a small inheritance." },
            { amount: -500, text: "The car needs a new transmission." },
            { amount: 300, text: "You sell furniture and equipment you no longer use." },
            { amount: -350, text: "A dental emergency." },
            { amount: 250, text: "You are refunded for a bill you overpaid." }
          ]
        },
        {
          n: 5, type: "decision", topic: "Doing Your Taxes",
          prompt: "As a homeowner and a business owner, your income tax return is more complicated than it used to be. Choose how to prepare it. The amount is the cost.",
          think: "You are paying for someone's knowledge. What might that knowledge be worth?",
          choices: [
            { key: "A", label: "Use tax software", detail: "It asks you questions and fills in the forms", amount: -80 },
            { key: "B", label: "Hire a tax professional", detail: "Highest cost", amount: -450 },
            { key: "C", label: "Fill in the paper forms yourself", detail: "Free", amount: 0 }
          ]
        },
        {
          n: 6, type: "consequence", topic: "An Injury", basedOn: [2],
          prompt: "You fall from a ladder and cannot work for four months. The bills keep coming. Your choice in Situation 2 decides who pays them.",
          outcomes: {
            A: { amount: -400, text: "After a one-month waiting period, your disability insurance replaces most of your income until you can work again." },
            B: { amount: -3800, text: "Life insurance pays only if you die. It pays nothing while you recover, and four months of bills come out of your savings." },
            C: { amount: -3800, text: "With no insurance, four months of bills come out of your savings." }
          }
        },
        {
          n: 7, type: "decision", topic: "A Family Loan",
          prompt: "A relative with a poor credit history needs a car to get to work. The dealer will approve the loan only if you co-sign it. A co-signer promises to pay if the borrower does not. The amount is what your choice costs today.",
          think: "This is a decision about money and about family. What are you promising in each choice, and to whom?",
          choices: [
            { key: "A", label: "Co-sign the loan", detail: "No cost today, and the full debt becomes yours if your relative stops paying", amount: 0 },
            { key: "B", label: "Lend your relative $2,000 yourself, with a written repayment plan", detail: "They buy a less expensive car", amount: -2000 },
            { key: "C", label: "Say no, and help your relative build a budget", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 8, type: "random", topic: "Interest Rates",
          prompt: "Over the next few years, interest rates move higher. That helps savers and hurts borrowers. Roll the die to see what it does to you.",
          adjust: {
            basedOn: 3,
            outcomes: {
              A: { amount: 0, text: "Your 30-year mortgage rate is fixed. Your payment does not change." },
              B: { amount: 0, text: "Your 15-year mortgage rate is fixed. Your payment does not change." },
              C: { amount: -1300, text: "Your adjustable mortgage rate resets higher, and your monthly payment jumps." }
            }
          },
          draws: [
            { amount: 250, text: "Your savings account pays more interest." },
            { amount: -200, text: "The balance on your credit card costs more to carry." },
            { amount: 150, text: "You open a savings certificate at a better rate than your last one." },
            { amount: -300, text: "You replace your car, and the loan costs more than your last one did." },
            { amount: 100, text: "Your checking account starts paying a little interest." },
            { amount: -100, text: "A small loan you took for home repairs costs more." }
          ]
        },
        {
          n: 9, type: "consequence", topic: "Tax Results", basedOn: [5],
          prompt: "Your tax return from Situation 5 has been filed and processed.",
          outcomes: {
            A: { amount: 300, text: "The software finds the common deductions for homeowners, and you receive a refund." },
            B: { amount: 1400, text: "The tax professional finds deductions for your business and your home that you did not know existed. Your refund is much larger." },
            C: { amount: -350, text: "You miss a deduction and make an arithmetic error. You owe more tax, plus a penalty and interest." }
          }
        },
        {
          n: 10, type: "decision", topic: "A Market Crash",
          prompt: "You own $10,000 of stock funds outside your retirement account. In three months the stock market falls 30 percent, and they are now worth $7,000. News reports say it could get worse. The amount is any new money you put in.",
          think: "A lower price is a loss for a seller and a bargain for a buyer. Which one are you?",
          choices: [
            { key: "A", label: "Sell everything before it falls further", detail: "You take $7,000 in cash and wait for calmer times", amount: 0 },
            { key: "B", label: "Leave your investments alone", detail: "No change", amount: 0 },
            { key: "C", label: "Buy $2,000 more while prices are low", detail: "Comes out of your savings", amount: -2000 }
          ]
        },
        {
          n: 11, type: "decision", topic: "Guarding Your Identity",
          prompt: "A company you have shopped with reports that its customer records were stolen, including your Social Security number. The amount is the yearly cost of your choice.",
          think: "One choice stops a problem before it starts and another reports it afterward. Which do you want?",
          choices: [
            { key: "A", label: "Freeze your credit and read your free credit reports every year", detail: "Free, and you must lift the freeze each time you apply for credit", amount: 0 },
            { key: "B", label: "Pay for a credit monitoring service", detail: "It alerts you when an account is opened in your name", amount: -240 },
            { key: "C", label: "Do nothing", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 12, type: "random", topic: "Cost of Living",
          prompt: "Inflation raises the price of the things your household buys every month. Roll the die.",
          draws: [
            { amount: -400, text: "Grocery prices jump." },
            { amount: -250, text: "Car insurance and repairs cost more." },
            { amount: -150, text: "Prices creep up a little across the board." },
            { amount: -600, text: "Your health insurance premium rises sharply." },
            { amount: 0, text: "Prices hold steady this year." },
            { amount: 150, text: "Gas prices fall." }
          ]
        },
        {
          n: 13, type: "consequence", topic: "The Loan Comes Due", basedOn: [7],
          prompt: "Two years have passed since your relative asked for help in Situation 7.",
          outcomes: {
            A: { amount: -2600, text: "Your relative loses hours at work and misses payments. The lender collects from you, and the late payments lower your own credit score." },
            B: { amount: 1400, text: "Your relative has paid back $1,400 so far, a little each month, and still has the car and the job." },
            C: { amount: 0, text: "Your relative was upset with you for months. They saved for a year and bought an older car with cash." }
          }
        },
        {
          n: 14, type: "consequence", topic: "The Market Recovers", basedOn: [10],
          prompt: "Two years after the crash in Situation 10, stock prices are higher than they were before it. The amount compares what you have now with the $10,000 you had before the crash.",
          outcomes: {
            A: { amount: -3000, text: "You sold at the lowest prices and kept the money in cash while the market climbed back. Your $3,000 loss is permanent." },
            B: { amount: 800, text: "Your funds dropped, recovered, and are now worth $10,800. You lost nothing by waiting." },
            C: { amount: 3800, text: "Your original funds are worth $10,800. The $2,000 of shares you bought at low prices are now worth $3,000." }
          }
        },
        {
          n: 15, type: "decision", topic: "The Future of the Business",
          prompt: "You want to work less in the coming years. Choose what happens to the business you built. The amount is the cost of legal and professional help to set it up.",
          think: "Money is one thing you can get out of the business. What else do you care about: your employees, your name, your time?",
          choices: [
            { key: "A", label: "Sell the business to a larger company", detail: "One payment, and the new owner makes every decision from then on", amount: -1500 },
            { key: "B", label: "Train a longtime employee to take over and buy you out over ten years", detail: "Smaller payments each year, and the business stays local", amount: -800 },
            { key: "C", label: "Franchise the business", detail: "Other owners pay to open locations under your name and follow your methods", amount: -4000 }
          ]
        },
        {
          n: 16, type: "consequence", topic: "Identity Theft", basedOn: [11],
          prompt: "A thief uses your stolen Social Security number to apply for credit cards in your name. Your choice in Situation 11 decides what happens next.",
          outcomes: {
            A: { amount: 0, text: "The card companies cannot open your frozen credit file, so every application is denied. You never hear about it." },
            B: { amount: -350, text: "Your monitoring service alerts you two days after a card is opened. You spend hours on the phone closing it and pay to replace your documents." },
            C: { amount: -1600, text: "You find out months later when a collection agency calls. You pay for legal help and lost work time to clear debts that were never yours." }
          }
        },
        {
          n: 17, type: "random", topic: "Investment Income",
          prompt: "Your investments pay dividends and interest each year. Roll the die to see how much.",
          draws: [
            { amount: 300, text: "The smallest payout." },
            { amount: 500, text: "A modest payout." },
            { amount: 650, text: "An average payout." },
            { amount: 800, text: "A good payout." },
            { amount: 1000, text: "A strong payout." },
            { amount: 1200, text: "The largest payout." }
          ]
        },
        {
          n: 18, type: "consequence", topic: "Home Equity", basedOn: [3],
          prompt: "Equity is the part of your house you own free of the loan. Here is the equity your payments from Situation 3 have built.",
          outcomes: {
            A: { amount: 2400, text: "In the early years of a 30-year loan, most of each payment is interest. You have built some equity." },
            B: { amount: 5600, text: "Your higher payments went mostly toward the loan itself. You own far more of the house, and you will pay much less interest in total." },
            C: { amount: 2000, text: "Your low starting payments built equity slowly, and the higher rate now sends more of each payment to interest." }
          }
        },
        {
          n: 19, type: "consequence", topic: "Stepping Away", basedOn: [15],
          prompt: "Your plan for the business from Situation 15 is now in effect. The amount is what you receive in the first year.",
          outcomes: {
            A: { amount: 12000, text: "The sale closes and you are paid. The new owner changes the name within a year and replaces two of your longtime employees." },
            B: { amount: 9500, text: "Your former employee makes the first yearly payment on time and keeps the whole staff. Nine more payments depend on the business doing well without you." },
            C: { amount: 11000, text: "Three franchise owners pay their fees and a share of their sales. One runs a poor shop, and customers blame your name for it." }
          }
        },
        {
          n: 20, type: "consequence", topic: "Twenty Years Later", basedOn: [1],
          prompt: "Twenty years pass and you are ready to retire. Here is what your choice in Situation 1 has become.",
          outcomes: {
            A: { amount: 11600, text: "Your $3,000 in stock funds grew to $11,600. Along the way it lost a third of its value twice and recovered both times." },
            B: { amount: 5400, text: "Your $3,000 in bonds and bank certificates grew to $5,400. It never lost value." },
            C: { amount: 0, text: "Later kept moving further away. The $3,000 was spent long ago, and it had no time to grow." }
          }
        }
      ]
    }
  ]
};
