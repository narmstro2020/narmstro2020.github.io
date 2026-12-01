/*
  DECISIONS, DECISIONS, DECISIONS, PART 1 — activity data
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
    title: "Decisions, Decisions, Decisions: Part 1",
    course: "Intro to Business",
    minWhyLength: 10, // characters a student must type in "Why?" before locking a choice
    // false = students choose without seeing any dollar amounts; the amount for their
    // choice appears only after they lock it in. true = amounts show on every choice.
    showAmountsBeforeChoosing: false
  },

  parts: [
    /* ============================== PART 1 ============================== */
    {
      id: "part1",
      title: "Part 1",
      subtitle: "Career, housing, and business",
      intro: "You just finished high school. Over 29 situations you will choose a path, find a place to live, vote, shop, change careers, and start a business. You begin with nothing in the bank.",
      startLabel: "Starting balance",
      startBalance: 0,
      reflection: {
        changeCount: 5,
        factors: [1, 2, 15, 17, 20]
      },
      situations: [
        {
          n: 1, type: "decision", topic: "After High School",
          prompt: "Graduation is behind you. What you do this first year sets up many of the options you will have later. The amount is what you earn this year.",
          think: "Which choice pays the most now? Which one could pay the most five years from now?",
          choices: [
            { key: "A", label: "Keep going to school and work part-time", detail: "Part-time paycheck this year", amount: 9000 },
            { key: "B", label: "Take a full-time job at a local business", detail: "Full-time paycheck this year", amount: 24000 },
            { key: "C", label: "Start your own business", detail: "First-year earnings after startup costs", amount: 14000 }
          ]
        },
        {
          n: 2, type: "decision", topic: "Rent or Buy",
          prompt: "You need a place to live. Renting costs less up front. Buying costs more up front but you own something at the end.",
          think: "What do you pay today? Who pays when something breaks? What do you have to show for it in a few years?",
          choices: [
            { key: "A", label: "Rent an apartment", detail: "Security deposit plus first month's rent", amount: -2400 },
            { key: "B", label: "Buy a house that has had earlier owners", detail: "Down payment", amount: -8000 },
            { key: "C", label: "Buy a brand-new condominium", detail: "Down payment", amount: -10000 }
          ]
        },
        {
          n: 3, type: "random", topic: "Supply and Demand in Action",
          prompt: "When something is scarce or suddenly popular, its price goes up. Roll the die to see which price change hits your budget.",
          draws: [
            { amount: -60, text: "A late freeze wipes out much of the orange crop. Juice and fruit cost more all season." },
            { amount: -250, text: "A new phone launches with very few in stock. You pay well over the normal price to get one." },
            { amount: -120, text: "Gasoline supplies run tight before a holiday weekend and pump prices jump." },
            { amount: -180, text: "A concert sells out in minutes. You buy your ticket from a reseller." },
            { amount: -300, text: "A lumber shortage raises the price of the furniture you ordered." },
            { amount: -90, text: "Everyone wants the same pair of shoes. Stores stop discounting them." }
          ]
        },
        {
          n: 4, type: "decision", topic: "Selecting a Computer",
          prompt: "Work and home both require a computer. Pick how you will get access to one. You will be charged the cost for the year.",
          think: "Lowest monthly cost is not the same as lowest total cost. Who fixes it? What happens if you need more time on it?",
          choices: [
            { key: "A", label: "Buy a computer on a payment plan", detail: "Monthly payments until it is paid off, then it is yours", amount: -1080 },
            { key: "B", label: "Rent a computer", detail: "A monthly rental charge for as long as you keep it", amount: -720 },
            { key: "C", label: "Pay a computing service for time as you need it", detail: "A monthly charge for a set number of hours", amount: -420 }
          ]
        },
        {
          n: 5, type: "consequence", topic: "A Previous Decision", basedOn: [1],
          prompt: "A year has passed since you chose what to do after high school.",
          outcomes: {
            A: { amount: 18000, text: "You finish a credential and move into a full-time job that pays more than you could have earned without it." },
            B: { amount: 2000, text: "Your employer gives you a modest raise for a solid first year." },
            C: { amount: 6000, text: "Your business picks up repeat customers and second-year sales grow." }
          }
        },
        {
          n: 6, type: "random", topic: "Moving Expenses",
          prompt: "Moving day. How much it costs depends on how much stuff you have and how much help you get. Roll the die.",
          draws: [
            { amount: -80, text: "Friends with a pickup truck help. You buy the pizza." },
            { amount: -220, text: "You rent a small truck for the day and buy boxes." },
            { amount: -450, text: "Truck rental, boxes, and a month in a storage unit because the dates did not line up." },
            { amount: -700, text: "You hire movers for the heavy furniture and handle the rest yourself." },
            { amount: -1100, text: "Full-service movers pack, load, and unload everything." },
            { amount: -380, text: "Truck rental plus a utility deposit at the new address." }
          ]
        },
        {
          n: 7, type: "decision", topic: "A Vote on Taxes",
          prompt: "Your city is short on money for community services and puts a tax question on the ballot. The amount is what the vote costs you in taxes this year.",
          think: "Paying less tax feels good today. Which services do you use, and what would it cost to replace them yourself?",
          choices: [
            { key: "A", label: "Vote for the full tax increase", detail: "Keeps every current public service running", amount: -900 },
            { key: "B", label: "Vote for a smaller tax increase", detail: "Protects roads and schools; other services may be cut", amount: -500 },
            { key: "C", label: "Vote against any tax increase", detail: "No new tax; many services may be reduced", amount: 0 }
          ]
        },
        {
          n: 8, type: "random", topic: "Interest Rates",
          prompt: "Interest rates move up and down. That helps savers and hurts borrowers, or the other way around. Roll the die.",
          draws: [
            { amount: 180, text: "Savings rates rise and your account earns more than you expected." },
            { amount: -240, text: "Your credit card raises its rate and your balance costs more to carry." },
            { amount: 320, text: "Rates drop and you refinance a loan at a lower rate." },
            { amount: -400, text: "A variable-rate loan resets higher." },
            { amount: 90, text: "A promotional savings rate pays you a little extra for a few months." },
            { amount: -150, text: "Rates climb just before you need to borrow." }
          ]
        },
        {
          n: 9, type: "decision", topic: "Additional Career Training",
          prompt: "You can go back for more training, or keep working as you are. The amount is tuition, books, and fees.",
          think: "Training costs money now. What does each option do to your pay later?",
          choices: [
            { key: "A", label: "Get advanced training in the career you already have", detail: "Tuition and fees", amount: -2500 },
            { key: "B", label: "Train for a different career with strong job growth", detail: "Tuition and fees; you start over in a new field", amount: -3500 },
            { key: "C", label: "No more training for now", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 10, type: "consequence", topic: "Computer Costs", basedOn: [4],
          prompt: "Time to see how your computer choice from Situation 4 is working out.",
          outcomes: {
            A: { amount: 300, text: "The payment plan ends and the computer is yours. It still has resale value." },
            B: { amount: -240, text: "The rental company raises its monthly rate when your agreement renews." },
            C: { amount: -450, text: "You needed far more hours than your plan covered and paid overage charges." }
          }
        },
        {
          n: 11, type: "random", topic: "Salary Increase",
          prompt: "Review time at work. Raises depend on the company's year as much as on yours. Roll the die.",
          draws: [
            { amount: 600, text: "A small cost-of-living raise." },
            { amount: 900, text: "A standard annual raise." },
            { amount: 1200, text: "A good review earns a raise a little above average." },
            { amount: 1600, text: "You take on extra duties and your pay goes up to match." },
            { amount: 2000, text: "The company has a strong year and shares it." },
            { amount: 2800, text: "A promotion comes with a real jump in pay." }
          ]
        },
        {
          n: 12, type: "decision", topic: "Product Purchase",
          prompt: "You are buying a television for your new place. The amount is the price at the register.",
          think: "What does the price tag leave out? Think about warranty, repairs, and how long it will last.",
          choices: [
            { key: "A", label: "A national brand everyone has heard of", detail: "Highest price, longest warranty", amount: -700 },
            { key: "B", label: "The store's own brand", detail: "Middle price, shorter warranty", amount: -480 },
            { key: "C", label: "A brand you have never heard of", detail: "Lowest price, very limited warranty", amount: -300 }
          ]
        },
        {
          n: 13, type: "random", topic: "Computer Time Savings",
          prompt: "Using a computer for bills, records, and work saves you hours. Roll the die to see what that time was worth.",
          draws: [
            { amount: 150, text: "You save a few hours a month on paperwork." },
            { amount: 250, text: "Online bill pay ends your late fees." },
            { amount: 350, text: "You do your own taxes instead of paying a preparer." },
            { amount: 450, text: "You pick up paid side work you can do from home." },
            { amount: 600, text: "A spreadsheet shows you where money was leaking and you plug it." },
            { amount: 800, text: "Faster work on the computer frees up time for extra paid hours." }
          ]
        },
        {
          n: 14, type: "consequence", topic: "Home Repair", basedOn: [2],
          prompt: "Something breaks where you live. Who pays depends on your choice in Situation 2.",
          outcomes: {
            A: { amount: 0, text: "The water heater fails. Your landlord replaces it at no cost to you." },
            B: { amount: -2800, text: "The furnace in your older house gives out and part of the roof needs patching. You own it, so you pay." },
            C: { amount: -400, text: "The builder's warranty covers the repair. You still owe a condo association assessment." }
          }
        },
        {
          n: 15, type: "decision", topic: "Foreign Trade",
          prompt: "Your company wants to grow sales and you get to make the call. The amount is your share of the cost: travel, training, and time.",
          think: "More markets can mean more sales and more risk. What could go wrong in each plan?",
          choices: [
            { key: "A", label: "Grow sales in other countries", detail: "Keep business at home at its current level", amount: -1500 },
            { key: "B", label: "Grow sales at home only", detail: "No business in other countries", amount: -800 },
            { key: "C", label: "Grow both at once", detail: "Largest effort and largest cost", amount: -2500 }
          ]
        },
        {
          n: 16, type: "consequence", topic: "Training Results", basedOn: [9],
          prompt: "Your training decision from Situation 9 shows up in your paycheck.",
          outcomes: {
            A: { amount: 5000, text: "Your advanced training qualifies you for a higher-paying position." },
            B: { amount: 4500, text: "You land an entry job in a growing field. Pay starts lower but rises quickly." },
            C: { amount: 0, text: "Without new training, your pay stays where it was." }
          }
        },
        {
          n: 17, type: "decision", topic: "New Career Choice",
          prompt: "You are thinking about changing careers. Switching costs money for moving and retraining.",
          think: "How much of what you already know carries over? What is the cost of standing still?",
          choices: [
            { key: "A", label: "Move to a new career close to your current work", detail: "Some retraining", amount: -1200 },
            { key: "B", label: "Move to a completely different kind of work", detail: "Relocation and full retraining", amount: -3000 },
            { key: "C", label: "Stay in the career you have", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 18, type: "random", topic: "Changing Government Services",
          prompt: "Budgets change and so do public services. When one goes away, you pay to replace it. Roll the die.",
          draws: [
            { amount: -60, text: "The library cuts its hours. You pay for a subscription you used to get free." },
            { amount: -320, text: "Your bus route is dropped. You pay for rides to work." },
            { amount: -110, text: "The parks department starts charging for programs that were free." },
            { amount: -150, text: "The city ends large-item trash pickup. You pay a hauler." },
            { amount: -85, text: "License and registration fees go up." },
            { amount: -260, text: "The community college raises fees after its funding is cut." }
          ]
        },
        {
          n: 19, type: "consequence", topic: "Television Repair", basedOn: [12],
          prompt: "Your television from Situation 12 stops working.",
          outcomes: {
            A: { amount: 0, text: "The manufacturer's warranty covers the repair in full." },
            B: { amount: -90, text: "The store covers parts. You pay for labor." },
            C: { amount: -320, text: "No one stocks parts for it. You end up replacing the set." }
          }
        },
        {
          n: 20, type: "decision", topic: "Store Choice",
          prompt: "Pick the store where you will buy most of your clothes. The amount is a year of travel to get there.",
          think: "Count the trip as part of the price. What are you getting for higher prices: service, quality, convenience?",
          choices: [
            { key: "A", label: "Full-service department store", detail: "8 miles away", amount: -160 },
            { key: "B", label: "Full-service local specialty shop", detail: "3 miles away", amount: -60 },
            { key: "C", label: "Factory outlet", detail: "13 miles away", amount: -260 }
          ]
        },
        {
          n: 21, type: "consequence", topic: "Computer Repair", basedOn: [4],
          prompt: "The computer you use breaks down. Your choice in Situation 4 decides who pays.",
          outcomes: {
            A: { amount: -350, text: "You own it, so the repair bill is yours." },
            B: { amount: 0, text: "The rental company swaps in a working machine at no charge." },
            C: { amount: -75, text: "The service is down for two days and you lose some paid work." }
          }
        },
        {
          n: 22, type: "decision", topic: "Type of Business Organization",
          prompt: "You are opening a business and must choose its legal form. The amount is the cost to set it up.",
          think: "Who shares the profit? Who is responsible if the business owes money? How easy is it to raise more money later?",
          choices: [
            { key: "A", label: "Sole proprietorship", detail: "You own it alone", amount: -300 },
            { key: "B", label: "Partnership", detail: "You share ownership with a partner", amount: -900 },
            { key: "C", label: "Corporation", detail: "Owned by shareholders", amount: -2200 }
          ]
        },
        {
          n: 23, type: "consequence", topic: "Clothing Costs", basedOn: [20],
          prompt: "Here is what a year of clothes cost at the store you picked in Situation 20.",
          outcomes: {
            A: { amount: -1400, text: "Department store prices, with a few good sales." },
            B: { amount: -1900, text: "Specialty shop prices are the highest, though the clothes fit well and last." },
            C: { amount: -900, text: "Outlet prices are low. Selection was hit or miss." }
          }
        },
        {
          n: 24, type: "random", topic: "Economic Conditions",
          prompt: "The economy slows down and you are laid off for a while. Roll the die to see how much pay you lose.",
          draws: [
            { amount: -500, text: "You are out of work for one week." },
            { amount: -1000, text: "You are out of work for two weeks." },
            { amount: -1500, text: "You are out of work for three weeks." },
            { amount: -2000, text: "You are out of work for four weeks." },
            { amount: -3000, text: "You are out of work for six weeks." },
            { amount: -4000, text: "You are out of work for eight weeks." }
          ]
        },
        {
          n: 25, type: "consequence", topic: "Government Costs", basedOn: [7],
          prompt: "The results of the tax vote in Situation 7 reach your street.",
          outcomes: {
            A: { amount: 0, text: "Services continue as before. Nothing extra to pay." },
            B: { amount: -350, text: "Roads and schools are fine. Trash pickup and park programs now carry fees." },
            C: { amount: -1300, text: "You pay for private trash service, school activity fees, and a tire ruined by an unrepaired road." }
          }
        },
        {
          n: 26, type: "random", topic: "Profit or Loss",
          prompt: "Your business from Situation 22 closes its books for the year. Roll the die to see whether it made or lost money.",
          draws: [
            { amount: 3200, text: "A strong year. The business turns a healthy profit." },
            { amount: -1400, text: "A competitor opens nearby and sales drop. The business loses money." },
            { amount: 1100, text: "A steady year with a small profit." },
            { amount: -600, text: "Costs rise faster than sales. A small loss." },
            { amount: 4500, text: "A big contract comes through. Your best year yet." },
            { amount: -2600, text: "A major customer never pays its bill. A painful loss." }
          ]
        },
        {
          n: 27, type: "consequence", topic: "Housing Equity", basedOn: [2],
          prompt: "Years later, what is your housing choice from Situation 2 worth to you?",
          outcomes: {
            A: { amount: 0, text: "Rent bought you a place to live and nothing more. You have no equity." },
            B: { amount: 13000, text: "Your house has gained value and your payments have built equity." },
            C: { amount: 12500, text: "Your condo has gained value and your payments have built equity." }
          }
        },
        {
          n: 28, type: "consequence", topic: "New Career Success", basedOn: [17],
          prompt: "Your career decision from Situation 17 pays off, or does not.",
          outcomes: {
            A: { amount: 3500, text: "Your experience carries over and you earn a solid raise in the related field." },
            B: { amount: 5500, text: "The new field is growing fast and your pay rises with it." },
            C: { amount: 1000, text: "You stay put and receive a routine raise." }
          }
        },
        {
          n: 29, type: "consequence", topic: "Business Ownership and Expansion", basedOn: [15, 22],
          prompt: "Two earlier choices meet here: where the company expanded (Situation 15) and how your business is organized (Situation 22).",
          outcomes: {
            "A+A": { amount: 4500, text: "Sales abroad grow, and as sole owner you keep all of your share." },
            "A+B": { amount: 5200, text: "Sales abroad grow, and your partner's contacts open extra markets." },
            "A+C": { amount: 6500, text: "Sales abroad grow, and the corporation raises money to meet the demand." },
            "B+A": { amount: 3300, text: "Sales at home grow steadily. You keep all of your share." },
            "B+B": { amount: 4000, text: "Sales at home grow steadily and two owners cover more ground." },
            "B+C": { amount: 5300, text: "Sales at home grow steadily and the corporation funds new locations." },
            "C+A": { amount: 5000, text: "Both markets grow, but one owner is stretched thin and misses some orders." },
            "C+B": { amount: 7000, text: "Both markets grow. One partner runs each side." },
            "C+C": { amount: 8300, text: "Both markets grow and the corporation has the money and people to keep up." }
          }
        }
      ]
    }
  ]
};
