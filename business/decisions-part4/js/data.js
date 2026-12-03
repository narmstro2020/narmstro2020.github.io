/*
  DECISIONS, DECISIONS, DECISIONS, PART 4 (optional) — activity data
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
    title: "Decisions, Decisions, Decisions: Part 4",
    course: "Intro to Business",
    minWhyLength: 10, // characters a student must type in "Why?" before locking a choice
    // false = students choose without seeing any dollar amounts; the amount for their
    // choice appears only after they lock it in. true = amounts show on every choice.
    showAmountsBeforeChoosing: false
  },

  parts: [
    /* ============================== PART 4 ============================== */
    {
      id: "part4",
      title: "Part 4",
      subtitle: "Leading a growing company",
      intro: "Your business is five years old, has six employees, and has $12,000 in the bank. You can no longer do or watch everything yourself. Over 20 situations you will choose how to manage people, decide who makes your product, sell on credit, protect customer data and your brand, answer to your community, and take on a very large order.",
      startLabel: "Business cash",
      startBalance: 12000,
      reflection: {
        changeCount: 3,
        factors: [1, 4, 6, 10, 13]
      },
      situations: [
        {
          n: 1, type: "decision", topic: "Management Style",
          prompt: "With six employees, you have to decide how decisions get made. The amount is what your choice costs for the period.",
          think: "What happens to the business on a day you are not there?",
          choices: [
            { key: "A", label: "Make every decision yourself", detail: "Fast and consistent, and everything waits for your answer", amount: 0 },
            { key: "B", label: "Ask the team for ideas, then decide", detail: "A paid staff meeting every week", amount: -600 },
            { key: "C", label: "Promote an employee to manager", detail: "A raise for the manager, who runs daily operations while you plan ahead", amount: -2400 }
          ]
        },
        {
          n: 2, type: "decision", topic: "Making Your Product",
          prompt: "You want to sell your best-selling item under your own brand instead of buying it from a supplier. Choose who will make it. The amount is the cost to get production started.",
          think: "Cost per item is one part of this. Also think about quality, delivery time, and what you can fix yourself.",
          choices: [
            { key: "A", label: "Make it yourself in a rented workshop", detail: "You buy the equipment and control every step", amount: -3000 },
            { key: "B", label: "Hire a manufacturer in your state", detail: "They make it to your design and deliver in a week", amount: -1500 },
            { key: "C", label: "Hire a factory in another country", detail: "Lowest cost per item, six weeks by ship, and you pay in the factory's currency", amount: -1000 }
          ]
        },
        {
          n: 3, type: "random", topic: "The Business Cycle",
          prompt: "The whole economy moves through good times and slow times, and your sales move with it. Roll the die.",
          draws: [
            { amount: 800, text: "Expansion. Jobs are easy to find and customers spend freely." },
            { amount: -900, text: "Recession. Customers cut back to the basics." },
            { amount: 400, text: "Recovery. Spending picks up after a slow stretch." },
            { amount: -400, text: "The economy slows and customers put off big purchases." },
            { amount: 600, text: "Peak. Sales are as high as they have been in years." },
            { amount: -200, text: "Growth flattens and sales dip a little." }
          ]
        },
        {
          n: 4, type: "decision", topic: "Selling on Credit",
          prompt: "Several local companies want to place large orders, but only if you send a bill and let them pay later. The amount is what your choice costs now.",
          think: "A sale is not money until the customer pays. How long can you pay your own bills while you wait?",
          choices: [
            { key: "A", label: "Accept cash and cards only", detail: "You are paid at the time of every sale", amount: 0 },
            { key: "B", label: "Bill customers who pass a credit check, due in 30 days", detail: "You pay for a credit report on each company", amount: -150 },
            { key: "C", label: "Bill any company that asks, due in 90 days", detail: "No credit checks", amount: 0 }
          ]
        },
        {
          n: 5, type: "consequence", topic: "Production Results", basedOn: [2],
          prompt: "Your first production run from Situation 2 has been sold. The amount is the profit it brought in.",
          outcomes: {
            A: { amount: 4800, text: "You keep the profit a manufacturer would have taken, and you fix a stitching problem the same day you spot it. You also spend many of your own evenings in the workshop." },
            B: { amount: 3400, text: "The manufacturer delivers on time and the quality is good. Their fee takes a share of every item." },
            C: { amount: 3600, text: "Each item costs very little to make. The shipment arrives three weeks late, and you miss part of your busiest season." }
          }
        },
        {
          n: 6, type: "decision", topic: "Protecting Customer Data",
          prompt: "Your online store holds customer names, addresses, and payment details. The amount is the yearly cost of protecting them.",
          think: "This information belongs to your customers. Who pays if it is stolen?",
          choices: [
            { key: "A", label: "Pay a security service", detail: "They watch your systems, install updates, and keep backups", amount: -1100 },
            { key: "B", label: "Use free security software and train employees yourself", detail: "An afternoon of training on passwords and fake emails", amount: -200 },
            { key: "C", label: "Keep things as they are", detail: "No added cost", amount: 0 }
          ]
        },
        {
          n: 7, type: "decision", topic: "Employee Training",
          prompt: "The business has new products, new software, and new work to learn. Choose how your employees will learn it. The amount is the cost of training.",
          think: "What does an untrained employee cost you? What does a trained one do that an untrained one cannot?",
          choices: [
            { key: "A", label: "Pay for outside courses", detail: "Highest cost, taught by experts, and employees are away from work while they attend", amount: -1800 },
            { key: "B", label: "Have experienced employees teach the others on the job", detail: "Lower cost, and people learn only what your own staff already know", amount: -600 },
            { key: "C", label: "No formal training", detail: "Employees work it out as they go", amount: 0 }
          ]
        },
        {
          n: 8, type: "random", topic: "Workplace Surprises",
          prompt: "A business with employees has good and bad surprises that come from its people. Roll the die.",
          draws: [
            { amount: -600, text: "Your most experienced employee moves away, and you pay to hire and train a replacement." },
            { amount: 500, text: "An employee finds a faster way to pack orders." },
            { amount: -350, text: "Flu season. You pay overtime to cover missed shifts." },
            { amount: 300, text: "An employee brings in a friend who turns out to be a great hire, and you skip the cost of advertising the job." },
            { amount: -450, text: "An employee is hurt lifting a box, and your workers' compensation insurance costs more." },
            { amount: 200, text: "No one misses a shift all season." }
          ]
        },
        {
          n: 9, type: "consequence", topic: "Getting Paid", basedOn: [4],
          prompt: "The large orders from Situation 4 have come and gone. The amount is the profit you collected from them.",
          outcomes: {
            A: { amount: 500, text: "One company places a small order and pays by card. The others buy from a competitor that was willing to bill them." },
            B: { amount: 2600, text: "Two companies pass the credit check, place large orders, and pay within 30 days. One fails the check, and you turn it down." },
            C: { amount: 700, text: "Four companies place large orders. Two pay on time. One pays months late, and you borrow on a credit card to cover your own bills while you wait. One closes without paying at all." }
          }
        },
        {
          n: 10, type: "decision", topic: "Community and Environment",
          prompt: "Customers and neighbors are asking local businesses to cut down on waste. Your shop throws out a large amount of plastic packaging. The amount is what your choice costs.",
          think: "A business answers to more than its owner. Who else is affected by how yours operates?",
          choices: [
            { key: "A", label: "Switch to recyclable packaging and energy-saving equipment", detail: "Changes how the business operates", amount: -1400 },
            { key: "B", label: "Sponsor a park cleanup and advertise that you care about the environment", detail: "Nothing about your packaging changes", amount: -500 },
            { key: "C", label: "Change nothing", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 11, type: "random", topic: "Global Trade",
          prompt: "Exchange rates, tariffs, and shipping costs change the price of anything that crosses a border. Even a local business buys some supplies made in other countries. Roll the die.",
          adjust: {
            basedOn: 2,
            outcomes: {
              A: { amount: 0, text: "You make your product yourself, so nothing more changes." },
              B: { amount: -150, text: "Your in-state manufacturer passes along a small increase in the cost of imported materials." },
              C: { amount: -1100, text: "Your whole product crosses a border. A new tariff and a weaker dollar raise the cost of your next order from the factory." }
            }
          },
          draws: [
            { amount: -300, text: "The dollar weakens. Imported supplies cost more." },
            { amount: 250, text: "The dollar strengthens. Imported supplies cost less." },
            { amount: -400, text: "A slowdown at the port delays your supplies, and you pay for rush shipping." },
            { amount: 200, text: "A trade agreement removes a tariff on materials you use." },
            { amount: -150, text: "Fuel prices raise shipping costs." },
            { amount: 100, text: "Shipping rates fall." }
          ]
        },
        {
          n: 12, type: "consequence", topic: "Team Performance", basedOn: [1, 7],
          prompt: "Two earlier choices meet here: how you manage (Situation 1) and how your employees were trained (Situation 7). The amount is the profit your team brought in.",
          outcomes: {
            "A+A": { amount: 3000, text: "Your employees come back from their courses with new skills, then wait for you to approve every step. Much of what they learned goes unused." },
            "A+B": { amount: 2400, text: "Your employees know the basics and follow your instructions well. When you are away, work stops until you answer your phone." },
            "A+C": { amount: 1200, text: "No one was trained and every decision waits for you. Mistakes pile up on the days you are out." },
            "B+A": { amount: 5600, text: "Employees bring ideas from their courses to your weekly meetings. You choose the best ones, and the people who suggested them make sure they work." },
            "B+B": { amount: 4200, text: "The team shares what it knows and suggests small improvements. No one brings in ideas from outside the business." },
            "B+C": { amount: 2600, text: "Your employees have plenty of ideas in meetings and lack the skills to carry most of them out." },
            "C+A": { amount: 7600, text: "Your manager and a well-trained team run the daily work. You spend your time finding new customers, and the business grows." },
            "C+B": { amount: 5600, text: "Your manager keeps the daily work moving and teaches the others. You have time to plan, though the team's skills stop at what the manager knows." },
            "C+C": { amount: 1800, text: "You handed daily control to a manager who leads an untrained team. Errors go unnoticed for weeks because you are no longer watching." }
          }
        },
        {
          n: 13, type: "decision", topic: "Protecting Your Brand",
          prompt: "Customers now know your product by its name and logo. A trademark is the legal claim to a name and logo. The amount is what your choice costs.",
          think: "What is a name worth once customers trust it? What could someone else do with it?",
          choices: [
            { key: "A", label: "Hire a lawyer to register the trademark", detail: "Highest cost", amount: -900 },
            { key: "B", label: "File the trademark forms yourself", detail: "You pay only the government filing fee", amount: -350 },
            { key: "C", label: "Do not register it", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 14, type: "consequence", topic: "A Data Breach", basedOn: [6],
          prompt: "Someone tries to break into your online store's customer records. Your choice in Situation 6 decides how far they get.",
          outcomes: {
            A: { amount: -100, text: "The security service blocks the attack and restores one damaged file from a backup. You pay a small service fee." },
            B: { amount: -1200, text: "One employee spots the fake email. Another clicks it, and some customer records are stolen. You pay to notify those customers and repair the system." },
            C: { amount: -4200, text: "The attacker copies every customer record. You pay to notify every customer and to provide a year of credit monitoring, and you lose sales while the store is offline." }
          }
        },
        {
          n: 15, type: "decision", topic: "A Very Large Order",
          prompt: "A regional retail chain offers to carry your product. It wants three times your normal output delivered in 60 days. The amount is the extra cost of filling the order.",
          think: "What do you give up to say yes? What do you give up to say no?",
          choices: [
            { key: "A", label: "Accept the whole order", detail: "Overtime pay, rush orders for materials, and less time for your regular customers", amount: -3000 },
            { key: "B", label: "Offer to fill half the order", detail: "Some overtime", amount: -1200 },
            { key: "C", label: "Turn the order down", detail: "No added cost", amount: 0 }
          ]
        },
        {
          n: 16, type: "random", topic: "Operating Costs",
          prompt: "Rent, utilities, and insurance are bills a business pays whether sales are good or bad. Roll the die.",
          draws: [
            { amount: -500, text: "Your landlord raises the rent when the lease renews." },
            { amount: 300, text: "You negotiate a lower price for internet and phone service." },
            { amount: -350, text: "A hot summer doubles the electric bill." },
            { amount: 250, text: "The utility company pays a rebate for efficient equipment." },
            { amount: -250, text: "Your insurance premium goes up." },
            { amount: 150, text: "A mild winter cuts the heating bill." }
          ]
        },
        {
          n: 17, type: "consequence", topic: "Community Reaction", basedOn: [10],
          prompt: "The city passes a rule limiting plastic packaging, and customers pay closer attention to what businesses do. Your choice in Situation 10 decides how ready you are.",
          outcomes: {
            A: { amount: 1600, text: "You already meet the new rule. Your energy bills are lower, and some customers choose you because of the change." },
            B: { amount: -700, text: "Customers point out that your advertising does not match your packaging. You pay rush prices to meet the new rule." },
            C: { amount: -1100, text: "You pay rush prices to replace your packaging before the deadline, and a fine for the weeks you miss it." }
          }
        },
        {
          n: 18, type: "consequence", topic: "A Copycat", basedOn: [13],
          prompt: "A company in another state starts selling a similar product under a name almost identical to yours. Your choice in Situation 13 decides what you can do about it.",
          outcomes: {
            A: { amount: -100, text: "Your lawyer sends one letter that cites your registered trademark. The other company changes its name." },
            B: { amount: -600, text: "Your trademark is registered, but your forms listed the wrong product category. You pay a lawyer to correct the filing, and then the other company changes its name." },
            C: { amount: -2500, text: "You cannot prove a legal claim to the name outside your own area. The other company registers it first, and you pay for a new name, new signs, and new packaging." }
          }
        },
        {
          n: 19, type: "consequence", topic: "Large Order Results", basedOn: [15],
          prompt: "The 60 days for the retail chain's order in Situation 15 are over. The amount is the profit that followed.",
          outcomes: {
            A: { amount: 5400, text: "You deliver on time, and the chain orders again. Your employees are worn out from overtime, and some regular customers waited longer than usual." },
            B: { amount: 2800, text: "The chain takes half the order and tests your product in a few stores. Your regular customers notice no change." },
            C: { amount: 400, text: "Your regular customers get your full attention and buy a little more. The chain signs with one of your competitors." }
          }
        },
        {
          n: 20, type: "random", topic: "Closing the Books",
          prompt: "Your accountant finishes the income statement for the year: all sales minus all costs. Roll the die to see the profit that had not been counted yet.",
          draws: [
            { amount: 500, text: "Costs rose almost as fast as sales." },
            { amount: 900, text: "A small profit." },
            { amount: 1300, text: "An average year." },
            { amount: 1700, text: "A good year." },
            { amount: 2200, text: "Sales grew while costs held steady." },
            { amount: 3000, text: "The best year the business has had." }
          ]
        }
      ]
    }
  ]
};
