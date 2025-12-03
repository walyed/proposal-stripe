# 🎨 Admin Panel User Guide

## 🚀 Quick Start

### **Access Your Admin Panel**

Go to: **http://localhost:4242/admin** (or **https://yourdomain.com/admin** in production)

**No login required yet** - you can add password protection later if needed.

---

## 📋 Admin Panel Features

### ✅ What You Can Do

1. **Create New Proposals** - Add clients without touching code
2. **Manage Existing Proposals** - View, edit, delete proposals  
3. **View Active Subscriptions** - See who's paying
4. **Track Analytics** - Revenue, customer count, etc.
5. **Generate Payment Links** - Instantly copy links to send clients

---

## 👤 How to Add a New Client (Step-by-Step)

### **1. Open Admin Panel**
Go to: http://localhost:4242/admin

### **2. Fill Out the Form**

#### **Proposal ID** (Required)
- Must be unique and URL-friendly
- Use lowercase letters, numbers, hyphens
- **Example**: `john-smith-2025` or `acme-corp-retainer`
- This becomes part of the payment link

#### **Client Name** (Required)
- Your client's full name or company name
- **Example**: `John Smith` or `Acme Corporation`

#### **Service Title** (Required)
- What you're providing
- **Example**: `Monthly Design Retainer` or `SEO Services Package`

#### **Service Description** (Required)
- Detailed list of what's included
- Use line breaks to separate items
- **Example**:
  ```
  Monthly design services including:
  - Logo design
  - Brand guidelines  
  - Social media graphics
  - Unlimited revisions
  ```

#### **Monthly Amount** (Required)
- Enter in dollars (e.g., `500.00` for $500/month)
- The system automatically converts to cents

#### **Payment Type**
- **Recurring (Monthly)**: Charges every month
- **One-Time Payment**: Charges just once

#### **Subscription Duration** (For Recurring Only)
- **Forever**: Charges until you cancel manually
- **1 Month**: One payment, then stops
- **3 Months**: 3 payments, then auto-cancels
- **6 Months**: 6 payments, then auto-cancels
- **12 Months**: 12 payments (1 year), then auto-cancels
- **24 Months**: 24 payments (2 years), then auto-cancels
- **36 Months**: 36 payments (3 years), then auto-cancels

#### **Trial Period** (Optional)
- Number of free days before first charge
- **0** = Charge immediately (recommended)
- **7** = 7-day free trial, then charge
- **30** = 30-day free trial, then charge

### **3. Click "Create Proposal & Generate Link"**

You'll see a success message with your unique payment link!

**Example Link**:
```
http://localhost:4242/p/john-smith-2025
```

### **4. Copy & Send to Client**

Click the **"📋 Copy Link"** button, then send it to your client via:
- Email
- Text message
- Invoice
- Contract

---

## 📊 Example Scenarios

### **Scenario 1: Monthly Retainer (1 Year)**

**Client**: Sarah Johnson  
**Service**: Social Media Management  
**Amount**: $1,500/month  
**Duration**: 12 months

**Settings**:
```
Proposal ID: sarah-johnson-social-2025
Client Name: Sarah Johnson
Service Title: Social Media Management - Monthly Retainer
Monthly Amount: 1500.00
Payment Type: Recurring (Monthly)
Subscription Duration: 12 Months
Trial Period: 0
```

**Result**: Sarah pays $1,500/month for 12 months = $18,000 total, then auto-cancels

---

### **Scenario 2: One-Time Project**

**Client**: Tech Startup Inc  
**Service**: Website Design  
**Amount**: $5,000  

**Settings**:
```
Proposal ID: tech-startup-website
Client Name: Tech Startup Inc
Service Title: Complete Website Design & Development
Monthly Amount: 5000.00
Payment Type: One-Time Payment
```

**Result**: One payment of $5,000, done!

---

### **Scenario 3: Unlimited Subscription**

**Client**: Law Firm LLC  
**Service**: Monthly Legal Consulting  
**Amount**: $3,000/month  
**Duration**: Ongoing

**Settings**:
```
Proposal ID: law-firm-consulting
Client Name: Law Firm LLC  
Service Title: Monthly Legal Consulting Retainer
Monthly Amount: 3000.00
Payment Type: Recurring (Monthly)
Subscription Duration: Forever
```

**Result**: Charges $3,000 every month until you manually cancel

---

## 🔧 Managing Existing Proposals

### **View All Proposals**
1. Click **"📋 Manage Proposals"** tab
2. See all your proposals in cards
3. Each card shows:
   - Client name
   - Service description
   - Amount and payment type
   - Payment link (click to copy)

### **Delete a Proposal**
1. Find the proposal in the list
2. Click **"🗑️ Delete"** button
3. Confirm deletion
4. ✅ Proposal removed from system

⚠️ **Note**: Deleting a proposal doesn't cancel active subscriptions - those will continue

### **Edit a Proposal** (Coming Soon)
Currently, to edit: Delete old proposal → Create new one with updated info

---

## 💳 Viewing Active Subscriptions

### **Check Who's Paying**
1. Click **"💳 Active Subscriptions"** tab
2. See table with all subscriptions:
   - Customer name
   - Which proposal they signed up for
   - Monthly amount
   - Status (active, past_due, canceled)
   - Billing cycle (e.g., 5 / 12 = on payment 5 of 12)
   - Next billing date

### **Subscription Statuses**
- **active** = Everything good, charging normally
- **trialing** = In free trial period
- **past_due** = Last payment failed
- **canceled** = Subscription ended

---

## 📈 Analytics Dashboard

### **View Your Numbers**
1. Click **"📊 Analytics"** tab
2. See stats cards:
   - **Total Proposals**: How many offers created
   - **Total Customers**: Signed-up clients
   - **Active Subscriptions**: Currently paying
   - **Monthly Revenue**: Total monthly income

---

## 🔗 About Payment Links

### **Link Format**
```
https://yourdomain.com/p/PROPOSAL_ID
```

### **Link Behavior**
- Works immediately after creation
- Can be shared unlimited times
- Client enters info once, pays automatically monthly
- Link stays active until proposal deleted

### **Sending Links to Clients**

**Email Template**:
```
Subject: Payment Link - [Client Name]

Hi [Client Name],

Here's your secure payment link to set up automatic monthly payments:

👉 [PASTE LINK HERE]

This will:
✅ Securely connect your bank account
✅ Set up monthly payments of $[AMOUNT]
✅ Start your subscription immediately

Takes less than 2 minutes!

Questions? Just reply.

Thanks,
[Your Name]
```

---

## 🔐 Security Considerations

### **Admin Panel Access**
Currently, anyone with the link can access `/admin`. For production, you should:

1. **Add Password Protection**
   - Ask your developer to add basic auth
   - Or use middleware like `express-basic-auth`

2. **Restrict by IP**
   - Only allow access from your office IP
   - Or use VPN

3. **Add User Login**
   - Create proper authentication system
   - Different access levels (admin, viewer, etc.)

### **Recommended Protection (Quick)**
Ask your developer to add this to `server.js`:

```javascript
const basicAuth = require('express-basic-auth');

app.use('/admin', basicAuth({
  users: { 'admin': 'your-secure-password' },
  challenge: true
}));
```

Then install: `npm install express-basic-auth`

---

## 💡 Pro Tips

### **Naming Convention for Proposal IDs**
- Use client name + year: `john-smith-2025`
- Or service type: `seo-package-monthly`
- Or company: `acme-corp-retainer`
- Keep it short but descriptive

### **Testing Before Sending to Clients**
1. Create test proposal with small amount ($1.00)
2. Use the payment link yourself
3. Connect test bank account (Plaid sandbox)
4. Verify everything works
5. Delete test proposal
6. Create real proposal

### **Organizing Proposals**
- Add year to ID for easy tracking
- Use consistent naming pattern
- Delete old/unused proposals regularly

---

## ❓ Common Questions

### **Can I create proposals for different amounts?**
Yes! Each proposal can have its own amount, duration, etc.

### **Can the same client have multiple proposals?**
Yes! Just use different IDs (e.g., `john-smith-seo` and `john-smith-design`)

### **What happens if I delete a proposal with active subscriptions?**
The subscriptions continue! Deleting proposal only removes the signup link.

### **Can I change the amount mid-subscription?**
Not through admin panel yet. Ask your developer to update in database.

### **How do I cancel a client's subscription?**
Currently: Ask your developer. Coming soon: Cancel button in Subscriptions tab.

### **Can I see payment history?**
Yes! Go to Dwolla dashboard or `/api/transfers` endpoint

---

## 🚀 Next Steps

### **Production Deployment**

When you're ready for real clients:

1. **Get Production Credentials**
   - Plaid: https://dashboard.plaid.com/
   - Dwolla: https://dashboard.dwolla.com/

2. **Deploy Your Site**
   - Use Vercel, Railway, or your hosting
   - Update environment variables

3. **Secure Your Admin Panel**
   - Add password protection
   - Use HTTPS (automatic with most hosts)

4. **Create Your First Real Proposal**
   - Start with one trusted client
   - Test with small amount first
   - Verify payment arrives in Dwolla

5. **Scale Up!**
   - Add more clients
   - Monitor in Analytics tab
   - Watch money flow in! 💰

---

## 📞 Need Custom Features?

Ask your developer to add:

- ✏️ Edit proposals (not just create/delete)
- 🔐 User login system
- 📧 Automated email notifications
- 📊 Advanced analytics & charts
- 🎨 Customizable payment page branding
- 💬 Customer messaging system
- 📄 Invoice generation
- 🔔 Slack/Discord notifications
- 💾 Database instead of file storage
- 🌐 Multi-language support

---

## ✅ Quick Reference

| Task | Go To |
|------|-------|
| Create new client | `/admin` → Create tab |
| Copy payment link | `/admin` → Manage tab → Click link |
| Check if payment received | Dwolla dashboard or `/api/transfers` |
| See active subscriptions | `/admin` → Subscriptions tab |
| View revenue | `/admin` → Analytics tab |
| Delete proposal | `/admin` → Manage tab → Delete button |

---

**Access Your Admin Panel Now:**  
👉 **http://localhost:4242/admin**

(In production: https://yourdomain.com/admin)

---

*Admin Panel Version 1.0 - November 2025*
