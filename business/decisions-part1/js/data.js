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

  The amounts below come from the teacher copy of the activity. The wording is this site's own.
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
            { key: "A", label: "Keep going to school and work part-time", detail: "Part-time paycheck this year", amount: 7000 },
            { key: "B", label: "Take a full-time job at a local business", detail: "Full-time paycheck this year", amount: 16500 },
            { key: "C", label: "Start your own business", detail: "First-year earnings after startup costs", amount: 11700 }
          ]
        },
        {
          n: 2, type: "decision", topic: "Rent or Buy",
          prompt: "You need a place to live. Renting costs the least up front. Buying costs more up front but you own something at the end.",
          think: "What do you pay today? Who pays when something breaks? What do you have to show for it in a few years?",
          choices: [
            { key: "A", label: "Rent an apartment", detail: "Security deposit plus first month's rent", amount: -750 },
            { key: "B", label: "Buy a house that has had earlier owners", detail: "Down payment", amount: -4800 },
            { key: "C", label: "Buy a brand-new condominium", detail: "Down payment", amount: -2600 }
          ]
        },
        {
          n: 3, type: "random", topic: "Supply and Demand in Action",
          prompt: "Taxes, weather, technology, and wages all shift supply and demand, and prices move with them. Roll the die to see what the change costs you.",
          draws: [
            { amount: -80, text: "Taxes go down, people have more to spend, and demand pushes prices up." },
            { amount: -50, text: "Taxes go up and demand drops. Prices ease, but your tax bill is bigger." },
            { amount: -120, text: "Bad weather cuts the supply of things you buy and they cost more." },
            { amount: -100, text: "New technology raises supply, and you spend to keep up with it." },
            { amount: -90, text: "Heavy government spending adds to demand and prices climb." },
            { amount: -60, text: "Wages rise, people buy more, and prices follow." }
          ]
        },
        {
          n: 4, type: "decision", topic: "Selecting a Computer",
          prompt: "Work and home both require a computer. Pick how you will get access to one. The amount is the monthly charge.",
          think: "Lowest monthly cost is not the same as lowest total cost. Who fixes it? What happens if you need more time on it?",
          choices: [
            { key: "A", label: "Buy a computer on a payment plan", detail: "A monthly payment until it is paid off, then it is yours", amount: -150 },
            { key: "B", label: "Rent a computer", detail: "A monthly rental charge for as long as you keep it", amount: -200 },
            { key: "C", label: "Pay a computing service for time as you need it", detail: "A monthly charge for time on someone else's computer", amount: -125 }
          ]
        },
        {
          n: 5, type: "consequence", topic: "A Previous Decision", basedOn: [1],
          prompt: "Your choice after high school in Situation 1 now shows up as a raise.",
          outcomes: {
            A: { amount: 2000, text: "Your added education earns you a raise." },
            B: { amount: 1400, text: "You earn a promotion and a cost-of-living raise." },
            C: { amount: 1600, text: "Your company's profits grow and so does your pay." }
          }
        },
        {
          n: 6, type: "random", topic: "Moving Expenses",
          prompt: "Your new home needs utility deposits, kitchen supplies, and linens. Roll the die to see what it all costs.",
          draws: [
            { amount: -80, text: "Utility deposits and a few kitchen basics." },
            { amount: -50, text: "You already had most of what you needed." },
            { amount: -120, text: "Deposits, a full set of kitchen supplies, and linens for every room." },
            { amount: -100, text: "Deposits plus new pots, pans, and towels." },
            { amount: -90, text: "Kitchen supplies and bedding." },
            { amount: -60, text: "A utility deposit and some linens." }
          ]
        },
        {
          n: 7, type: "decision", topic: "A Vote on Taxes",
          prompt: "Your city is short on money for community services and puts a tax question on the ballot. The amount is what the vote costs you in taxes this year.",
          think: "Paying less tax feels good today. Which services do you use, and what would it cost to replace them yourself?",
          choices: [
            { key: "A", label: "Vote for the full tax increase", detail: "Keeps every current public service running", amount: -200 },
            { key: "B", label: "Vote for a smaller tax increase", detail: "Protects roads and schools; other services may be cut", amount: -120 },
            { key: "C", label: "Vote against any tax increase", detail: "No new tax; many services may be reduced", amount: 0 }
          ]
        },
        {
          n: 8, type: "random", topic: "Interest Rates",
          prompt: "Interest rates move up and down. That helps savers and hurts borrowers, or the other way around. Roll the die.",
          draws: [
            { amount: 50, text: "The money supply grows and interest rates fall. Your borrowing costs less." },
            { amount: -40, text: "The money supply shrinks and interest rates rise. Your borrowing costs more." },
            { amount: -70, text: "More people want loans and interest rates rise." },
            { amount: 80, text: "Fewer people want loans and interest rates fall." },
            { amount: -60, text: "Higher wages and spending push interest rates up." },
            { amount: 70, text: "The government borrows less and interest rates fall." }
          ]
        },
        {
          n: 9, type: "decision", topic: "Additional Career Training",
          prompt: "You can go back for more training, or keep working as you are. The amount is tuition, books, and fees.",
          think: "Training costs money now. What does each option do to your pay later?",
          choices: [
            { key: "A", label: "Get advanced training in the career you already have", detail: "Tuition and fees", amount: -400 },
            { key: "B", label: "Train for a different career with strong job growth", detail: "Tuition and fees; you start over in a new field", amount: -900 },
            { key: "C", label: "No more training for now", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 10, type: "consequence", topic: "Computer Costs", basedOn: [4],
          prompt: "Time to see how your computer choice from Situation 4 is working out.",
          outcomes: {
            A: { amount: -60, text: "You need additional software for the computer you bought." },
            B: { amount: -40, text: "The rental company adds to its monthly fee." },
            C: { amount: 20, text: "You need less computer time than you planned and get some money back." }
          }
        },
        {
          n: 11, type: "random", topic: "Salary Increase",
          prompt: "Your time and effort on the job earn you a pay increase. Roll the die to see how much.",
          draws: [
            { amount: 80, text: "A solid raise." },
            { amount: 50, text: "A modest raise." },
            { amount: 160, text: "The biggest raise on offer." },
            { amount: 100, text: "A good raise." },
            { amount: 30, text: "A small raise." },
            { amount: 120, text: "A strong raise." }
          ]
        },
        {
          n: 12, type: "decision", topic: "Product Purchase",
          prompt: "You are buying a television for your new place. The amount is the price at the register.",
          think: "What does the price tag leave out? Think about warranty, repairs, and how long it will last.",
          choices: [
            { key: "A", label: "A national brand everyone has heard of", detail: "Highest price, longest warranty", amount: -600 },
            { key: "B", label: "The store's own brand", detail: "Middle price, shorter warranty", amount: -450 },
            { key: "C", label: "A brand you have never heard of", detail: "Lowest price, very limited warranty", amount: -300 }
          ]
        },
        {
          n: 13, type: "random", topic: "Computer Time Savings",
          prompt: "Your computer is saving you money. Roll the die to see how much.",
          draws: [
            { amount: 70, text: "A fair amount saved." },
            { amount: 40, text: "A little saved." },
            { amount: 90, text: "A good amount saved." },
            { amount: 50, text: "Some savings." },
            { amount: 120, text: "Large savings." },
            { amount: 150, text: "The largest savings." }
          ]
        },
        {
          n: 14, type: "consequence", topic: "Home Repair", basedOn: [2],
          prompt: "The driveway where you live needs repair. Who pays depends on your choice in Situation 2.",
          outcomes: {
            A: { amount: 0, text: "Your landlord makes the repair. No cost to you." },
            B: { amount: -200, text: "It is your house, so you pay for the repair work." },
            C: { amount: 0, text: "The condo association makes the repair. No cost to you." }
          }
        },
        {
          n: 15, type: "decision", topic: "Foreign Trade",
          prompt: "Your company wants to grow sales and you get to make the call. The amount is your share of the cost: travel, training, and time.",
          think: "More markets can mean more sales and more risk. What could go wrong in each plan?",
          choices: [
            { key: "A", label: "Grow sales in other countries", detail: "Keep business at home at its current level", amount: -600 },
            { key: "B", label: "Grow sales at home only", detail: "No business in other countries", amount: -300 },
            { key: "C", label: "Grow both at once", detail: "Largest effort and largest cost", amount: -750 }
          ]
        },
        {
          n: 16, type: "consequence", topic: "Training Results", basedOn: [9],
          prompt: "Your training decision from Situation 9 shows up in your paycheck.",
          outcomes: {
            A: { amount: 1800, text: "Your updated skills earn you a salary bonus." },
            B: { amount: 2100, text: "Your new training lands you a job with a higher salary." },
            C: { amount: 600, text: "With no new training, you receive a cost-of-living raise." }
          }
        },
        {
          n: 17, type: "decision", topic: "New Career Choice",
          prompt: "You are thinking about changing careers. Switching costs money for moving and retraining.",
          think: "How much of what you already know carries over? What is the cost of standing still?",
          choices: [
            { key: "A", label: "Move to a new career close to your current work", detail: "Some retraining", amount: -400 },
            { key: "B", label: "Move to a completely different kind of work", detail: "Relocation and full retraining", amount: -850 },
            { key: "C", label: "Stay in the career you have", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 18, type: "random", topic: "Changing Government Services",
          prompt: "Tax revenue is down and some government services have been cut. You now pay for some things that used to be provided. Roll the die.",
          draws: [
            { amount: -20, text: "One small fee for a service that used to be free." },
            { amount: -50, text: "Several new fees." },
            { amount: -30, text: "A new fee or two." },
            { amount: -70, text: "The most new fees of anyone." },
            { amount: -40, text: "A few new fees." },
            { amount: -20, text: "One small fee for a service that used to be free." }
          ]
        },
        {
          n: 19, type: "consequence", topic: "Television Repair", basedOn: [12],
          prompt: "Your television from Situation 12 stops working.",
          outcomes: {
            A: { amount: -20, text: "The warranty covers the repair. You pay a service charge." },
            B: { amount: -50, text: "The store's service department makes the repair for a fee." },
            C: { amount: -150, text: "No warranty and no store service. You pay for parts and labor." }
          }
        },
        {
          n: 20, type: "decision", topic: "Store Choice",
          prompt: "Pick the store where you will buy most of your clothes. The amount is the cost of shopping there.",
          think: "Count the trip as part of the price. What are you getting for higher prices: service, quality, convenience?",
          choices: [
            { key: "A", label: "Full-service department store", detail: "8 miles away", amount: -70 },
            { key: "B", label: "Full-service local specialty shop", detail: "3 miles away", amount: -90 },
            { key: "C", label: "Factory outlet", detail: "13 miles away", amount: -60 }
          ]
        },
        {
          n: 21, type: "consequence", topic: "Computer Repair", basedOn: [4],
          prompt: "After heavy use, the computer you chose in Situation 4 needs repair.",
          outcomes: {
            A: { amount: -120, text: "You own it, so you pay for the repair, and you lose computing time while it is in the shop." },
            B: { amount: -50, text: "The rental company repairs it at no charge, but you lose computing time." },
            C: { amount: 0, text: "It is not your computer. No cost to you." }
          }
        },
        {
          n: 22, type: "decision", topic: "Type of Business Organization",
          prompt: "You are opening a business and must choose its legal form. The amount is the cost to set it up.",
          think: "Who shares the profit? Who is responsible if the business owes money? How easy is it to raise more money later?",
          choices: [
            { key: "A", label: "Sole proprietorship", detail: "You own it alone", amount: -150 },
            { key: "B", label: "Partnership", detail: "You share ownership with a partner", amount: -250 },
            { key: "C", label: "Corporation", detail: "Owned by shareholders", amount: -500 }
          ]
        },
        {
          n: 23, type: "consequence", topic: "Clothing Costs", basedOn: [20],
          prompt: "Here is what your clothes cost at the store you picked in Situation 20.",
          outcomes: {
            A: { amount: -100, text: "Department store prices, with a large selection." },
            B: { amount: -150, text: "Specialty shop prices are the highest." },
            C: { amount: -50, text: "Outlet prices are the lowest." }
          }
        },
        {
          n: 24, type: "random", topic: "Economic Conditions",
          prompt: "The economy slows down and you are laid off for a while. Roll the die to see how much pay you lose.",
          draws: [
            { amount: -300, text: "You are out of work for a short time." },
            { amount: -500, text: "You are out of work the longest." },
            { amount: -370, text: "You are out of work for a while." },
            { amount: -280, text: "You are out of work for the shortest time." },
            { amount: -440, text: "You are out of work for a long stretch." },
            { amount: -340, text: "You are out of work for a while." }
          ]
        },
        {
          n: 25, type: "consequence", topic: "Government Costs", basedOn: [7],
          prompt: "The results of the tax vote in Situation 7 reach your street.",
          outcomes: {
            A: { amount: 0, text: "Services continue as before. Nothing extra to pay." },
            B: { amount: -60, text: "Roads and schools are fine. You pay for some services the government no longer provides." },
            C: { amount: -150, text: "You pay for many services the government no longer provides." }
          }
        },
        {
          n: 26, type: "random", topic: "Profit or Loss",
          prompt: "Your business from Situation 22 closes its books for the year. Roll the die to see whether it made or lost money.",
          draws: [
            { amount: 700, text: "A strong year. The business turns a healthy profit." },
            { amount: 450, text: "A steady year with a profit." },
            { amount: -550, text: "A bad year. The business loses money." },
            { amount: -300, text: "Costs rise faster than sales. A loss." },
            { amount: -320, text: "Sales fall short. A loss." },
            { amount: 560, text: "A good year with a solid profit." }
          ]
        },
        {
          n: 27, type: "consequence", topic: "Housing Equity", basedOn: [2],
          prompt: "Years later, what is your housing choice from Situation 2 worth to you?",
          outcomes: {
            A: { amount: 0, text: "Rent bought you a place to live and nothing more. You have no equity." },
            B: { amount: 1800, text: "Your house has gained value." },
            C: { amount: 800, text: "Your condominium has gained value." }
          }
        },
        {
          n: 28, type: "consequence", topic: "New Career Success", basedOn: [17],
          prompt: "Your career decision from Situation 17 shows up in your pay.",
          outcomes: {
            A: { amount: 1200, text: "Your new, related career brings higher earnings." },
            B: { amount: 1500, text: "Your new field brings higher earnings." },
            C: { amount: 1300, text: "You stayed put, and there is strong demand for your talent and ability." }
          }
        },
        {
          n: 29, type: "consequence", topic: "Business Ownership and Expansion", basedOn: [15, 22],
          prompt: "Two earlier choices meet here: where the company expanded (Situation 15) and how your business is organized (Situation 22).",
          outcomes: {
            "A+A": { amount: 800, text: "Foreign expansion adds $1,000 in sales. Tax preparation for your sole proprietorship costs $200." },
            "A+B": { amount: 650, text: "Foreign expansion adds $1,000 in sales. Settling a disagreement with your partner costs $350." },
            "A+C": { amount: 50, text: "Foreign expansion adds $1,000 in sales. Legal costs during an attempted takeover of your corporation run $950." },
            "B+A": { amount: 450, text: "Domestic expansion adds $650 in sales. Tax preparation for your sole proprietorship costs $200." },
            "B+B": { amount: 300, text: "Domestic expansion adds $650 in sales. Settling a disagreement with your partner costs $350." },
            "B+C": { amount: -300, text: "Domestic expansion adds $650 in sales. Legal costs during an attempted takeover of your corporation run $950." },
            "C+A": { amount: 1200, text: "Expanding both ways adds $1,400 in sales. Tax preparation for your sole proprietorship costs $200." },
            "C+B": { amount: 1050, text: "Expanding both ways adds $1,400 in sales. Settling a disagreement with your partner costs $350." },
            "C+C": { amount: 450, text: "Expanding both ways adds $1,400 in sales. Legal costs during an attempted takeover of your corporation run $950." }
          }
        }
      ]
    }
  ]
};
