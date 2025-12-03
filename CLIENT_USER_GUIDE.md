# 💼 Client User Guide - Payment & Subscription System

## 📋 Overview
This system allows you to receive monthly payments from your clients automatically via bank transfer (ACH). No need for clients to manually pay each month - it's all automated!

---

## 🎯 How It Works (Simple Version)

### For You (The Business Owner)
1. Create a payment proposal for your client
2. Send them a unique payment link
3. Client connects their bank account (one time)
4. System automatically charges them monthly
5. Money appears in your bank account 3-5 days later

### For Your Clients
1. Click the payment link you send them
2. Connect their bank account (secure, one-time setup)
3. Authorize automatic monthly payments
4. Done! They get charged automatically each month

---

## 🚀 Getting Started (Production Setup)

### Step 1: Get Your Business Approved (One-Time Setup)

You need accounts with two services that handle the payment processing:

#### **A) Plaid Account** (Verifies Bank Accounts)
1. Go to: https://dashboard.plaid.com/signup
2. Sign up with your business email
3. Apply for "Production Access"
4. They'll ask for:
   - Your business name
   - Your website URL
   - Business tax ID (EIN)
   - What you'll use it for: "Monthly subscription payments"
5. **Wait 1-2 business days** for approval
6. Once approved, you'll get two codes (save these!)

#### **B) Dwolla Account** (Processes the Payments)
1. Go to: https://www.dwolla.com/get-started
2. Choose "Get Started" 
3. Select "Dwolla Balance" account type
4. Fill out business information:
   - Business name and address
   - Tax ID (EIN)
   - Bank account for receiving money
   - Business owner information
5. **Wait 1-3 business days** for approval
6. Once approved, you'll get two codes (save these!)

### Step 2: Update Your Website Settings

Send your developer these 4 codes to update your system:
- Plaid Client ID
- Plaid Secret
- Dwolla App Key
- Dwolla App Secret

**Cost**: About $0.50 per client signup + $0.25 per monthly payment

---

## 👤 How to Add a New Client

### Option 1: Create in Code (Ask Your Developer)

Your developer will add a new proposal to the `proposals.js` file:

```javascript
{
  id: "client-name-2025",           // Unique ID for the link
  clientName: "John Smith",          // Client's name
  title: "Monthly Retainer",         // What they're paying for
  description: "Monthly design services including:\n- Logo design\n- Brand guidelines\n- Social media graphics",
  amountNet: 500,                    // $5.00 (in cents)
  currency: "usd",
  recurring: true,                   // Monthly payments
  interval: "month",
  cancellationMonths: 12,            // Auto-cancel after 12 months
  trialDays: 0,                      // 0 = charge immediately
}
```

**Your unique payment link will be:**
`https://yourdomain.com/p/client-name-2025`

### Option 2: Using the Admin Dashboard (Coming Soon)
We can build you an admin panel where you can add clients with a simple form - no coding needed!

---

## 📅 Subscription Duration Options

### How Long to Charge Clients

When creating a client proposal, set `cancellationMonths`:

| Setting | What It Means |
|---------|---------------|
| `cancellationMonths: 1` | Charge only **once** (one-time payment) |
| `cancellationMonths: 3` | Charge for **3 months** then auto-cancel |
| `cancellationMonths: 6` | Charge for **6 months** then auto-cancel |
| `cancellationMonths: 12` | Charge for **12 months** (1 year) then auto-cancel |
| `cancellationMonths: 0` | Charge **forever** until you manually cancel |

**Example:**
```javascript
// Client pays $500/month for 6 months, then stops automatically
{
  clientName: "Jane Doe",
  amountNet: 50000,              // $500.00
  recurring: true,
  cancellationMonths: 6,         // Stops after 6 months
}
```

---

## 💳 Pricing Options

### Set Monthly Price

All amounts are in **cents** (1 dollar = 100 cents):

| Amount You Want | Set This Value |
|-----------------|----------------|
| $5.00/month | `amountNet: 500` |
| $50.00/month | `amountNet: 5000` |
| $500.00/month | `amountNet: 50000` |
| $1,000/month | `amountNet: 100000` |

### One-Time vs Recurring

**Monthly Subscription:**
```javascript
{
  recurring: true,
  interval: "month",
  cancellationMonths: 12,   // 12 monthly payments
}
```

**One-Time Payment:**
```javascript
{
  recurring: false,         // Just charge once
  cancellationMonths: 1,
}
```

---

## 📧 Sending Payment Links to Clients

### Method 1: Email Template

```
Subject: Set Up Your Monthly Payment - [Client Name]

Hi [Client Name],

To set up your monthly payment for [Service Description], please click the link below:

👉 [Your Payment Link]

This one-time setup will:
✅ Securely connect your bank account
✅ Authorize monthly payments of $[Amount]
✅ Start your subscription immediately

The setup takes less than 2 minutes!

Questions? Just reply to this email.

Thanks!
[Your Name]
```

### Method 2: Text Message Template

```
Hi [Name]! Please set up your monthly payment here: 
[Short Link] 

Takes 2 minutes. Let me know if you need help!
```

---

## 📊 Monitoring Payments

### Where to Check Payment Status

**Option 1: Dwolla Dashboard** (Easiest)
1. Go to: https://dashboard.dwolla.com/
2. Click "Transfers" in sidebar
3. See all payments:
   - **Pending** = Processing (3-5 days)
   - **Processed** = Money received! ✅
   - **Failed** = Payment didn't go through ❌

**Option 2: Your Website** (If developer set up admin panel)
1. Go to: `https://yourdomain.com/api/subscriptions`
2. See all active subscriptions

**Option 3: Email Notifications** (Recommended - ask developer to set up)
- Get email when payment starts processing
- Get email when payment completes
- Get email if payment fails

---

## ⏰ Payment Timeline

### What Happens When

**Day 1 (Client Signs Up):**
- Client clicks your link
- Connects bank account
- Authorizes payments
- First payment **initiates immediately**

**Day 4-6 (First Payment Settles):**
- Money appears in your Dwolla account
- You can transfer to your bank

**Day 30 (Second Payment):**
- System automatically charges client again
- No action needed from you or client!

**Repeat monthly** until subscription ends or is cancelled

---

## ❌ Handling Failed Payments

### Why Payments Fail
- Insufficient funds (most common)
- Closed bank account
- Invalid account details
- Bank security hold

### What Happens When Payment Fails

1. **You get notified** (via Dwolla dashboard or email)
2. **System marks subscription as "Past Due"**
3. **You contact the client:**

**Email Template:**
```
Subject: Payment Issue - Action Required

Hi [Client Name],

We tried to process your monthly payment of $[Amount] but it was declined by your bank.

Common reasons:
• Insufficient funds
• Bank security hold
• Account changes

Please:
1. Check your bank account
2. Update payment method if needed: [Payment Link]

Questions? Just reply!

Thanks,
[Your Name]
```

4. **System can auto-retry** (if developer configured it)

---

## 💰 Getting Your Money

### From Dwolla to Your Bank Account

**Option A: Automatic Daily Transfer** (Recommended)
- Ask developer to set up automatic daily transfers
- Money moves from Dwolla → Your bank every night
- Arrives in your bank 1-2 business days later

**Option B: Manual Transfer** (Dwolla Dashboard)
1. Log into https://dashboard.dwolla.com/
2. Click "Transfer Funds"
3. Select amount to withdraw
4. Choose your bank account
5. Submit
6. Money arrives in 1-2 business days

---

## 🎯 Quick Reference

### Monthly Costs (Approximate)

| Clients | Monthly Payments | Your Cost |
|---------|-----------------|-----------|
| 10 | 10 | ~$5 |
| 50 | 50 | ~$15 |
| 100 | 100 | ~$35 |
| 500 | 500 | ~$150 |

**You keep the rest!** If you charge clients $50/month and have 100 clients = $5,000/month revenue, minus ~$35 fees = **$4,965 profit**

### Important Links

- **Dwolla Dashboard**: https://dashboard.dwolla.com/
- **Check Payments**: Click "Transfers"
- **Check Clients**: Click "Customers"
- **Support**: support@dwolla.com

---

## 🆘 Common Questions

### "How do I cancel a client's subscription?"
Ask your developer to update the client's status to "cancelled" in the system, or wait for the auto-cancellation period.

### "Can clients pay with credit cards?"
No, this system only does bank transfers (ACH). Credit cards have much higher fees (~3% vs ~$0.25 flat).

### "How long do payments take?"
3-5 business days from initiation to money in your bank account.

### "What if a client wants to cancel?"
They can email you, and you ask your developer to cancel their subscription. The system will stop charging them immediately.

### "Can I change the monthly amount?"
Yes! Ask your developer to update the amount in the system. Next month's charge will use the new amount.

### "Is this secure?"
Yes! Plaid (used by Venmo, Robinhood) handles bank verification, and Dwolla is a regulated payment processor. No bank passwords are stored on your server.

### "What's the difference between sandbox and production?"
- **Sandbox** = Test mode with fake money (what you're using now)
- **Production** = Real mode with real money (after approval from Plaid/Dwolla)

---

## 📞 Need Help?

### For Technical Issues
Contact your developer

### For Payment Issues  
- Dwolla Support: https://www.dwolla.com/contact-sales
- Or check dashboard: https://dashboard.dwolla.com/

### For Your Clients
Create a help email like: `payments@yourdomain.com` where clients can ask questions about their subscriptions.

---

## ✅ Launch Checklist

Before sending links to real clients:

- [ ] Got Plaid production approval
- [ ] Got Dwolla production approval  
- [ ] Developer updated environment to production
- [ ] Tested with small payment ($1-5) first
- [ ] Created email templates for clients
- [ ] Set up email notifications for failed payments
- [ ] Know how to check Dwolla dashboard
- [ ] Have support email for client questions

---

## 🎉 You're Ready!

Once you complete the setup steps:

1. ✅ Your system can receive real payments
2. ✅ Clients can set up automatic monthly payments  
3. ✅ Money flows into your bank account automatically
4. ✅ You can track everything in the Dwolla dashboard

**Questions?** Ask your developer to help you get started!

---

*Last Updated: November 2025*
