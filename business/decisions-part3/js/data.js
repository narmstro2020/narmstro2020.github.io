/*
  DECISIONS, DECISIONS, DECISIONS, PART 3 — activity data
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
    title: "Decisions, Decisions, Decisions: Part 3",
    course: "Intro to Business",
    minWhyLength: 10, // characters a student must type in "Why?" before locking a choice
    // false = students choose without seeing any dollar amounts; the amount for their
    // choice appears only after they lock it in. true = amounts show on every choice.
    showAmountsBeforeChoosing: false
  },

  parts: [
    /* ============================== PART 3 ============================== */
    {
      id: "part3",
      title: "Part 3",
      subtitle: "Running the business",
      intro: "Your small retail business is two years old and has $5,000 in the bank. Over 21 situations you will pay for growth, set prices, advertise, hire and pay workers, buy insurance, handle a product problem, and expand.",
      startLabel: "Business cash",
      startBalance: 5000,
      reflection: {
        changeCount: 3,
        factors: [1, 2, 9, 10, 13]
      },
      situations: [
        {
          n: 1, type: "decision", topic: "Financing Growth",
          prompt: "You want new equipment and more inventory so the business can grow. That takes about $8,000 you do not have. The amount is the outside money you receive now.",
          think: "Money from other people always comes with a price. What does each source want back, and for how long?",
          choices: [
            { key: "A", label: "Take a bank loan", detail: "You repay the full amount plus interest, and the bank has no say in your business", amount: 8000 },
            { key: "B", label: "Bring in an investor", detail: "Nothing to repay, but the investor owns 40 percent of the business from now on", amount: 8000 },
            { key: "C", label: "Use only your own profits", detail: "No debt and no partner, but you can afford less equipment", amount: 0 }
          ]
        },
        {
          n: 2, type: "decision", topic: "Pricing Strategy",
          prompt: "You need a pricing strategy for your main product line. The amount is your profit for the first season.",
          think: "Price changes two things at once: how many customers buy, and how much you keep from each sale.",
          choices: [
            { key: "A", label: "Price below your competitors", detail: "More customers, small profit on each sale", amount: 3400 },
            { key: "B", label: "Match your competitors' prices", detail: "Average number of customers, average profit on each sale", amount: 3000 },
            { key: "C", label: "Charge premium prices", detail: "Fewer customers, larger profit on each sale, and you must offer better quality and service", amount: 2600 }
          ]
        },
        {
          n: 3, type: "random", topic: "Customer Demand",
          prompt: "Demand for what you sell rises and falls for reasons you do not control. Roll the die.",
          draws: [
            { amount: 900, text: "A local news story features your shop." },
            { amount: -500, text: "A rainy month keeps shoppers at home." },
            { amount: 600, text: "A new trend makes your main product popular." },
            { amount: -700, text: "Road construction blocks your entrance for three weeks." },
            { amount: 350, text: "Repeat customers start bringing their friends." },
            { amount: -300, text: "A national chain runs a big sale the same week as yours." }
          ]
        },
        {
          n: 4, type: "decision", topic: "Marketing Plan",
          prompt: "Customers cannot buy from a business they have never heard of. Choose how to promote yours. The amount is what the plan costs.",
          think: "Who are your customers, and where do they spend their attention?",
          choices: [
            { key: "A", label: "Run paid social media ads", detail: "Reaches many people quickly, including many who live too far away to visit", amount: -700 },
            { key: "B", label: "Sponsor a youth team and local events", detail: "Costs the most and builds your name slowly with people nearby", amount: -1200 },
            { key: "C", label: "Rely on word of mouth", detail: "Free", amount: 0 }
          ]
        },
        {
          n: 5, type: "consequence", topic: "A New Competitor", basedOn: [2],
          prompt: "A similar business opens three blocks away. How much it hurts depends on the pricing strategy you chose in Situation 2.",
          outcomes: {
            A: { amount: -600, text: "The new shop cannot beat your prices, so you keep your customers. Your profit was already thin, and the fight for bargain shoppers makes it thinner." },
            B: { amount: -1600, text: "With the same prices and nothing else to set you apart, customers try the new shop and many do not come back." },
            C: { amount: -200, text: "Your customers pay for quality and service, and the new shop does not offer either. Almost all of them stay." }
          }
        },
        {
          n: 6, type: "decision", topic: "Hiring Help",
          prompt: "You cannot do everything yourself anymore. Choose how to add help. The amount is the cost of wages or fees for the period.",
          think: "You are paying for hours, but also for how well the person knows your business.",
          choices: [
            { key: "A", label: "Hire one full-time employee", detail: "Highest cost, one person who learns the whole business", amount: -4200 },
            { key: "B", label: "Hire two part-time employees", detail: "Medium cost, flexible schedules, fewer hours each", amount: -3000 },
            { key: "C", label: "Pay an independent contractor only when needed", detail: "Lowest cost, and the contractor also works for other businesses", amount: -1800 }
          ]
        },
        {
          n: 7, type: "random", topic: "Supplier Prices",
          prompt: "What you pay your suppliers changes what you keep from every sale. Roll the die.",
          draws: [
            { amount: -450, text: "Your main supplier raises prices 8 percent." },
            { amount: 300, text: "You qualify for a bulk-order discount." },
            { amount: -600, text: "A shortage forces you to buy from a more expensive backup supplier." },
            { amount: 200, text: "A new supplier offers lower prices to win your business." },
            { amount: -250, text: "Shipping costs go up." },
            { amount: 150, text: "You pay invoices early and earn a discount." }
          ]
        },
        {
          n: 8, type: "consequence", topic: "Marketing Results", basedOn: [4],
          prompt: "The results are in for the marketing plan you chose in Situation 4. The amount is the extra profit it brought in.",
          outcomes: {
            A: { amount: 1900, text: "Thousands of people see your ads. Many live too far away to shop with you, but enough nearby people come in to more than cover the cost." },
            B: { amount: 2600, text: "Families see your name on jerseys and banners all season. They live close, they come in, and they keep coming back." },
            C: { amount: 400, text: "Happy customers tell their friends, but word travels slowly and brings in only a few new faces." }
          }
        },
        {
          n: 9, type: "decision", topic: "Pay and Benefits",
          prompt: "Decide what you will offer the people who work for you. The amount is the added cost above the wages or fees you already chose.",
          think: "What does it cost a business when a trained worker quits?",
          choices: [
            { key: "A", label: "Pay the lowest rate you legally can, with no benefits", detail: "No added cost", amount: 0 },
            { key: "B", label: "Pay above the going rate", detail: "Higher pay, no benefits", amount: -900 },
            { key: "C", label: "Pay the going rate and add benefits", detail: "Paid time off and help with health insurance", amount: -1500 }
          ]
        },
        {
          n: 10, type: "decision", topic: "Business Insurance",
          prompt: "Your insurance agent offers three levels of coverage for the business. The amount is the yearly premium.",
          think: "Which losses could the business survive on its own, and which could close it?",
          choices: [
            { key: "A", label: "Property and liability coverage with a $250 deductible", detail: "Covers your building contents and injuries to other people", amount: -1300 },
            { key: "B", label: "Liability coverage only", detail: "Covers injuries to other people, nothing for your own property", amount: -500 },
            { key: "C", label: "No insurance", detail: "No cost", amount: 0 }
          ]
        },
        {
          n: 11, type: "random", topic: "Equipment and Technology",
          prompt: "Equipment and technology can save a business money or cost it money. Roll the die.",
          draws: [
            { amount: -800, text: "Your checkout system fails and has to be replaced." },
            { amount: 400, text: "New scheduling software saves hours of paperwork every week." },
            { amount: -350, text: "The delivery van needs new brakes." },
            { amount: 250, text: "Energy-saving lights cut your electric bill." },
            { amount: -500, text: "A computer virus shuts you down for a day and you pay a technician to fix it." },
            { amount: 300, text: "Online ordering lets customers buy while the shop is closed." }
          ]
        },
        {
          n: 12, type: "consequence", topic: "Employee Performance", basedOn: [6, 9],
          prompt: "Two earlier choices meet here: who you hired (Situation 6) and what you offered them (Situation 9). The amount is the profit your help brought in.",
          outcomes: {
            "A+A": { amount: 2600, text: "Your full-time employee learns the job, then leaves for better pay. You lose sales while you hire and train a replacement." },
            "A+B": { amount: 6000, text: "Your full-time employee stays, learns the whole business, and runs the shop well when you are away." },
            "A+C": { amount: 7200, text: "Your full-time employee values the benefits, stays, and becomes the person customers ask for by name." },
            "B+A": { amount: 2200, text: "One part-timer quits without notice and the other cannot cover the hours. You close early several days." },
            "B+B": { amount: 4600, text: "Both part-timers stay and cover your busiest hours. Neither is there enough to learn every part of the job." },
            "B+C": { amount: 5000, text: "Both part-timers stay. Paid time off matters to them, though they work too few hours to use much of it." },
            "C+A": { amount: 1500, text: "Your contractor takes better-paying jobs first. Your work waits, and some sales are lost." },
            "C+B": { amount: 2900, text: "Good pay puts you at the top of your contractor's list. The work gets done on time, but only the work you ask for." },
            "C+C": { amount: 2700, text: "A contractor is not your employee and cannot use the benefits you set up. You paid for a plan that did little for the business." }
          }
        },
        {
          n: 13, type: "decision", topic: "A Product Problem",
          prompt: "You learn that a batch of products you already sold has a defect. It is not dangerous, but the product will wear out far too soon. Only a few customers have noticed so far. The amount is what your choice costs now.",
          think: "Who is affected by this choice besides you? What happens if every customer finds out?",
          choices: [
            { key: "A", label: "Contact every buyer and replace the product for free", detail: "Highest cost today", amount: -1500 },
            { key: "B", label: "Replace it only for customers who complain", detail: "Low cost today", amount: -300 },
            { key: "C", label: "Say nothing and keep selling what is left", detail: "No cost today", amount: 0 }
          ]
        },
        {
          n: 14, type: "random", topic: "Taxes and Regulations",
          prompt: "Government sets rules and taxes that every business has to follow. Roll the die.",
          draws: [
            { amount: -400, text: "The city raises its business license fee." },
            { amount: 350, text: "You qualify for a tax credit for small businesses that add jobs." },
            { amount: -550, text: "A new safety rule requires upgrades to your shop." },
            { amount: 200, text: "The state lowers a tax on business equipment." },
            { amount: -300, text: "You file your sales tax late and pay a penalty." },
            { amount: 150, text: "You pass a surprise inspection and avoid a re-inspection fee." }
          ]
        },
        {
          n: 15, type: "consequence", topic: "A Burst Pipe", basedOn: [10],
          prompt: "A pipe bursts overnight. Water ruins $3,000 of inventory, and the next morning a customer slips on the wet floor and has $2,000 in medical bills. Your insurance choice in Situation 10 decides who pays.",
          outcomes: {
            A: { amount: -250, text: "You pay the $250 deductible. Your insurer covers the ruined inventory and the customer's medical bills." },
            B: { amount: -3000, text: "Liability coverage pays the customer's medical bills. It pays nothing for your own property, so the ruined inventory is your loss." },
            C: { amount: -5000, text: "With no insurance, you pay for the ruined inventory and the customer's medical bills yourself." }
          }
        },
        {
          n: 16, type: "decision", topic: "Expanding Your Market",
          prompt: "The business has room to grow. Choose a direction. The amount is the cost to get started.",
          think: "Growth adds sales and it adds costs. Which choice adds more of the first than the second?",
          choices: [
            { key: "A", label: "Open an online store and ship anywhere in the country", detail: "Website, packaging, and shipping setup", amount: -1200 },
            { key: "B", label: "Open a second location across town", detail: "A second lease, more inventory, and more staff hours", amount: -4000 },
            { key: "C", label: "Stay in one location and improve it", detail: "New displays and a better layout", amount: -500 }
          ]
        },
        {
          n: 17, type: "consequence", topic: "Customer Reaction", basedOn: [13],
          prompt: "More of the defective products from Situation 13 start to fail, and customers talk to each other.",
          outcomes: {
            A: { amount: 1400, text: "Customers post about the business that fixed a problem before they even noticed it. New customers come in because of those reviews." },
            B: { amount: -500, text: "The customers who complained are satisfied. Others find out they could have had a replacement and were never told, and some stop shopping with you." },
            C: { amount: -2600, text: "The failures pile up. You pay refunds, answer a complaint filed with a consumer protection agency, and lose regular customers to bad reviews." }
          }
        },
        {
          n: 18, type: "random", topic: "Interest Rates",
          prompt: "Interest rates change what it costs to borrow and how freely customers spend. Roll the die.",
          adjust: {
            basedOn: 1,
            outcomes: {
              A: { amount: -700, text: "You also pay this year's interest on your bank loan." },
              B: { amount: 0, text: "Your investor's money carries no interest. No extra change." },
              C: { amount: 150, text: "You owe no one, and the cash you kept in the bank earns a little interest." }
            }
          },
          draws: [
            { amount: -300, text: "Rates climb. The balance on your business credit card costs more." },
            { amount: 180, text: "Rates fall. Buying inventory on credit costs less." },
            { amount: -180, text: "Rates edge up and customers who buy on credit spend less." },
            { amount: 250, text: "Low rates bring out shoppers making big purchases." },
            { amount: -90, text: "Rates rise slightly." },
            { amount: 90, text: "Rates dip slightly." }
          ]
        },
        {
          n: 19, type: "consequence", topic: "Expansion Results", basedOn: [16],
          prompt: "A year has passed since you chose how to expand in Situation 16. The amount is the extra profit the expansion brought in.",
          outcomes: {
            A: { amount: 3100, text: "Orders arrive from other states at all hours. Shipping costs and returns take a share of every sale." },
            B: { amount: 5200, text: "Sales nearly double. So do rent, utilities, and payroll, and you spend your days driving between two shops." },
            C: { amount: 1300, text: "The improved shop sells a little more to the customers you already had. It was the safest choice, with the smallest gain." }
          }
        },
        {
          n: 20, type: "random", topic: "Year-End Sales",
          prompt: "The last two months of the year are the busiest for most retailers. Roll the die to see how yours went.",
          draws: [
            { amount: 400, text: "A slow season. Shoppers held on to their money." },
            { amount: 700, text: "Sales were a little below last year." },
            { amount: 1000, text: "An average holiday season." },
            { amount: 1400, text: "A gift guide lists one of your products." },
            { amount: 1800, text: "Your best December yet." },
            { amount: 2500, text: "A product sells out twice and you restock in time both times." }
          ]
        },
        {
          n: 21, type: "consequence", topic: "Paying for Growth", basedOn: [1],
          prompt: "The growth you paid for in Situation 1 has had time to work, and the source of the money now gets what it was promised. The amount is what the growth earned minus what you owe.",
          outcomes: {
            A: { amount: 3000, text: "The new equipment and inventory earned $11,000. You repay the $8,000 loan. The debt is finished and the business is still entirely yours." },
            B: { amount: 2800, text: "The new equipment and inventory earned $11,000. Your investor's 40 percent share of the whole year's profit is $8,200, and the investor will take a share every year from now on." },
            C: { amount: 7500, text: "With only your own money you bought less equipment, and it earned $7,500. You owe nothing and share the business with no one." }
          }
        }
      ]
    }
  ]
};
