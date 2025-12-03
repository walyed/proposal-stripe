# Production Deployment Guide

## 🎯 Overview
This guide walks you through deploying your ACH subscription system to production to receive real payments.

## ⚠️ CRITICAL: Production Requirements

### **1. Business Requirements**
- [ ] Registered business entity (LLC, Corporation, etc.)
- [ ] Business bank account
- [ ] EIN (Employer Identification Number)
- [ ] Business address
- [ ] Website with Terms of Service & Privacy Policy

### **2. Plaid Production Access**
**Apply for Production**: https://dashboard.plaid.com/overview/production

**Requirements:**
- Business name and website
- Use case description
- Expected monthly volume
- Security questionnaire
- Privacy policy URL
- Terms of service URL

**Approval Time**: 1-2 business days

**Costs** (as of 2025):
- Identity Verification: ~$0.25/verification
- Auth (bank verification): ~$0.25/verification  
- Ongoing: ~$0.10/month per connected account

**Production Environment Variables:**
```env
PLAID_ENV=production
PLAID_CLIENT_ID=your_production_client_id
PLAID_SECRET=your_production_secret
```

### **3. Dwolla Production Access**
**Sign Up**: https://www.dwolla.com/get-started

**Account Types:**
1. **Dwolla Balance** (Recommended for receiving payments)
   - Your business has a Dwolla balance account
   - Receive ACH payments from customers
   - Transfer to your bank account weekly/daily
   - Faster settlement

2. **Access API** (White label solution)
   - More control over flow
   - Direct bank-to-bank transfers
   - Your customers don't see "Dwolla"

**Requirements:**
- Business verification (KYC)
- Bank account verification
- Beneficial owner information
- Business documentation
- ACH agreement

**Approval Time**: 1-3 business days

**Costs**:
- Setup: $0 (pay-as-you-go)
- ACH transfers: $0.25 per transaction
- Same-day ACH: $0.75 per transaction
- No monthly fees

**Production Environment Variables:**
```env
DWOLLA_ENV=production
DWOLLA_APP_KEY=your_production_key
DWOLLA_APP_SECRET=your_production_secret
DWOLLA_MASTER_ACCOUNT=https://api.dwolla.com/accounts/YOUR_ACCOUNT_ID
```

## 📊 Step 1: Set Up Database

Replace in-memory Maps with PostgreSQL or MongoDB.

### **Option A: PostgreSQL Setup**

#### **Install Dependencies**
```bash
npm install pg
npm install dotenv
```

#### **Database Schema**
```sql
-- Create database
CREATE DATABASE payment_subscriptions;

-- Customers table
CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    dwolla_customer_url VARCHAR(500) UNIQUE,
    plaid_access_token TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Funding sources table
CREATE TABLE funding_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    dwolla_funding_source_url VARCHAR(500) UNIQUE NOT NULL,
    plaid_account_id VARCHAR(255),
    name VARCHAR(255),
    status VARCHAR(50) DEFAULT 'unverified',
    verified_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Subscriptions table
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    funding_source_id UUID REFERENCES funding_sources(id),
    proposal_id VARCHAR(100) NOT NULL,
    amount INTEGER NOT NULL, -- in cents
    currency VARCHAR(3) DEFAULT 'USD',
    interval VARCHAR(20) DEFAULT 'month',
    status VARCHAR(50) DEFAULT 'active',
    billing_cycle_count INTEGER DEFAULT 0,
    cancellation_months INTEGER,
    next_billing_date TIMESTAMP NOT NULL,
    last_transfer_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    canceled_at TIMESTAMP,
    
    -- Metadata
    metadata JSONB
);

-- Transfers table
CREATE TABLE transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id UUID REFERENCES subscriptions(id),
    dwolla_transfer_url VARCHAR(500) UNIQUE,
    amount INTEGER NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    status VARCHAR(50) DEFAULT 'pending',
    failure_reason TEXT,
    individual_ach_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    
    -- Metadata from Dwolla
    metadata JSONB
);

-- Webhook events table (for debugging)
CREATE TABLE webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id VARCHAR(255) UNIQUE,
    topic VARCHAR(100),
    resource_url VARCHAR(500),
    payload JSONB,
    processed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_funding_sources_customer ON funding_sources(customer_id);
CREATE INDEX idx_subscriptions_customer ON subscriptions(customer_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_transfers_subscription ON transfers(subscription_id);
CREATE INDEX idx_transfers_status ON transfers(status);
```

#### **Environment Variables**
```env
DATABASE_URL=postgresql://username:password@localhost:5432/payment_subscriptions
```

#### **Update server.js - Database Connection**
```javascript
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Replace Map storage with database queries
// Example: Create customer
async function createCustomer(email, firstName, lastName, dwollaCustomerUrl) {
  const query = `
    INSERT INTO customers (email, first_name, last_name, dwolla_customer_url)
    VALUES ($1, $2, $3, $4)
    RETURNING *
  `;
  const result = await pool.query(query, [email, firstName, lastName, dwollaCustomerUrl]);
  return result.rows[0];
}

// Example: Get customer by email
async function getCustomerByEmail(email) {
  const query = 'SELECT * FROM customers WHERE email = $1';
  const result = await pool.query(query, [email]);
  return result.rows[0];
}
```

### **Option B: MongoDB Setup**

```bash
npm install mongodb mongoose
```

See MongoDB schema in separate file if needed.

## 🔐 Step 2: Security Enhancements

### **Enable Webhook Signature Verification**

```javascript
const crypto = require('crypto');

// Dwolla webhook verification
app.post('/webhooks/dwolla', (req, res) => {
  const signature = req.headers['x-request-signature-sha-256'];
  const payload = JSON.stringify(req.body);
  
  const hash = crypto
    .createHmac('sha256', process.env.DWOLLA_WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');
  
  if (hash !== signature) {
    console.error('Invalid webhook signature');
    return res.status(401).send('Unauthorized');
  }
  
  // Process webhook...
  res.sendStatus(200);
});
```

### **Environment Variables for Webhooks**
```env
DWOLLA_WEBHOOK_SECRET=your_webhook_secret_from_dashboard
```

### **HTTPS Required**
- Production must use HTTPS
- Use Let's Encrypt (free) or your hosting provider's SSL
- Update `APP_BASE_URL` to use `https://`

### **Rate Limiting**
```bash
npm install express-rate-limit
```

```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

app.use('/api/', limiter);
```

## 🌐 Step 3: Deploy to Production

### **Option A: Vercel (Recommended for this setup)**

1. **Install Vercel CLI**
```bash
npm install -g vercel
```

2. **Deploy**
```bash
vercel
```

3. **Set Environment Variables** in Vercel Dashboard:
- Go to your project → Settings → Environment Variables
- Add all your production env vars

4. **Update `vercel.json`**
Your existing `vercel.json` is already configured!

### **Option B: Railway**

1. Go to https://railway.app/
2. Create new project → Deploy from GitHub
3. Add environment variables
4. Railway provides PostgreSQL add-on (click "New" → PostgreSQL)

### **Option C: DigitalOcean/AWS/Heroku**

Standard Node.js deployment process.

## 📧 Step 4: Set Up Email Notifications

```bash
npm install nodemailer
npm install @sendgrid/mail  # or use SendGrid
```

```javascript
const sgMail = require('@sendgrid/mail');
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

async function sendPaymentConfirmation(email, amount, subscriptionId) {
  const msg = {
    to: email,
    from: 'payments@yourdomain.com',
    subject: 'Payment Confirmation',
    html: `
      <h2>Payment Confirmed</h2>
      <p>Amount: $${(amount / 100).toFixed(2)}</p>
      <p>Subscription ID: ${subscriptionId}</p>
      <p>Your payment will process within 3-5 business days.</p>
    `,
  };
  
  await sgMail.send(msg);
}
```

## 🔔 Step 5: Configure Production Webhooks

### **Dwolla Webhook Setup**
1. Go to https://dashboard.dwolla.com/applications
2. Click your application
3. Add webhook URL: `https://yourdomain.com/webhooks/dwolla`
4. Save webhook secret to environment variables

### **Important Events to Handle**
- `customer_transfer_created` - Transfer initiated
- `customer_transfer_completed` - Money received!
- `customer_transfer_failed` - Retry or notify customer
- `customer_funding_source_verified` - Bank verified

## 📊 Step 6: Monitoring & Error Tracking

### **Error Tracking with Sentry**
```bash
npm install @sentry/node
```

```javascript
const Sentry = require("@sentry/node");

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
});

app.use(Sentry.Handlers.errorHandler());
```

### **Logging**
```bash
npm install winston
```

## 💰 Step 7: Handle Failed Payments

```javascript
async function handleTransferFailed(event) {
  const transferUrl = event._links.resource.href;
  const transferId = transferUrl.split('/').pop();
  
  // Update database
  await pool.query(
    'UPDATE transfers SET status = $1, failure_reason = $2 WHERE dwolla_transfer_url = $3',
    ['failed', event.resourceId, transferUrl]
  );
  
  // Get subscription
  const subscription = await pool.query(
    'SELECT * FROM subscriptions WHERE last_transfer_id = $1',
    [transferId]
  );
  
  if (subscription.rows.length > 0) {
    const sub = subscription.rows[0];
    
    // Mark as past due
    await pool.query(
      'UPDATE subscriptions SET status = $1 WHERE id = $2',
      ['past_due', sub.id]
    );
    
    // Send email to customer
    await sendPaymentFailedEmail(sub.customer_email, sub.amount);
    
    // Retry logic (optional)
    // - Retry up to 3 times with exponential backoff
    // - If all fail, cancel subscription and notify customer
  }
}
```

## 🧪 Step 8: Testing Production

### **Test Mode Even in Production**
Both Plaid and Dwolla support test mode in production:

**Plaid Sandbox** in production:
```javascript
const plaidConfig = new Configuration({
  basePath: PlaidEnvironments.sandbox, // Use sandbox for testing
  // ... rest of config
});
```

**Create Test Transactions:**
1. Use Plaid test credentials
2. Use Dwolla test routing numbers
3. Process small amounts first ($0.01)

## 📝 Step 9: Legal Requirements

### **Required Pages**
- [ ] **Privacy Policy** - How you handle user data
- [ ] **Terms of Service** - Payment terms, refund policy
- [ ] **Cookie Policy** - If you use cookies
- [ ] **ACH Authorization** - User consent for ACH debits

### **Sample ACH Authorization Text**
```
By clicking "Authorize", you authorize [Your Company Name] to 
electronically debit your account for the amount indicated, and 
for recurring monthly charges as outlined in your subscription. 
You may cancel at any time by contacting us at support@yourcompany.com.
```

## 🎯 Final Production Checklist

- [ ] Plaid production credentials configured
- [ ] Dwolla production credentials configured
- [ ] Database set up (PostgreSQL/MongoDB)
- [ ] HTTPS enabled
- [ ] Webhook signature verification enabled
- [ ] Error tracking (Sentry) configured
- [ ] Email notifications configured
- [ ] Rate limiting enabled
- [ [ Logging configured
- [ ] Privacy Policy published
- [ ] Terms of Service published
- [ ] ACH authorization language added
- [ ] Production webhooks configured
- [ ] Failed payment handling implemented
- [ ] Customer portal for subscription management
- [ ] Testing completed with small amounts
- [ ] Backup strategy in place
- [ ] Monitoring alerts configured

## 💵 Expected Costs (Monthly)

### **Low Volume** (100 customers, 100 ACH/month)
- Plaid: ~$35/month ($0.25 × 100 verifications + $10 ongoing)
- Dwolla: ~$25/month ($0.25 × 100 ACH transfers)
- Hosting: ~$10-20/month (Vercel/Railway)
- Database: ~$10/month (Railway PostgreSQL)
- Email: ~Free (SendGrid free tier = 100/day)
- **Total: ~$80-90/month**

### **Medium Volume** (1,000 customers, 1,000 ACH/month)
- Plaid: ~$350/month
- Dwolla: ~$250/month
- Hosting: ~$20-50/month
- Database: ~$25/month
- Email: ~$15/month
- **Total: ~$660-690/month**

### **High Volume** (10,000+ customers)
- Negotiate custom pricing with Plaid and Dwolla
- Expect significant volume discounts

## 🚨 Important Notes

1. **Test Thoroughly**: Always test in sandbox before production
2. **Start Small**: Process small amounts first to verify everything works
3. **Monitor Closely**: Watch for failed payments and handle them quickly
4. **Customer Support**: Have a plan for customer questions about ACH timing
5. **Compliance**: Ensure you comply with all ACH rules and regulations
6. **Backups**: Backup your database regularly
7. **Fraud Prevention**: Monitor for suspicious activity

## 📞 Support Resources

- **Plaid Support**: https://dashboard.plaid.com/support
- **Dwolla Support**: https://www.dwolla.com/contact-sales
- **ACH Rules**: https://www.nacha.org/rules

## 🎉 You're Ready!

Once you complete this checklist, your system will be ready to receive real payments from real customers!

**Next Steps:**
1. Apply for Plaid production access (1-2 days)
2. Apply for Dwolla production access (1-3 days)
3. Set up database while waiting for approvals
4. Test everything in sandbox mode
5. Deploy to production
6. Process your first real payment! 🚀
