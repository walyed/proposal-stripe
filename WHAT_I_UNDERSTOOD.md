# Summary: Stripe to Plaid + Dwolla Migration

## What I Understood

### Your Original System (Stripe-based)

**Architecture:**
- Node.js/Express server serving payment forms
- Stripe.js frontend for bank account collection
- Stripe API backend for payment processing
- Multiple proposal pages with unique URLs
- Support for one-time payments and subscriptions
- Auto-cancellation after N billing cycles

**Key Files:**
1. `server.js` - Express server with Stripe integration
2. `payment-form.html` - Custom bank authorization form with Stripe.js
3. `proposals.js` - Proposal data (unchanged)
4. `.env` - Stripe API keys

**Payment Flow (Original):**
```
Customer → Payment Form
         → Enter bank details manually
         → Stripe.js creates PaymentMethod
         → Backend creates Customer + SetupIntent/PaymentIntent
         → Frontend confirms with Stripe
         → Backend creates Subscription (if recurring)
         → Stripe handles verification (micro-deposits)
         → Webhook tracks billing cycles
         → Auto-cancel after N months
```

**Features:**
- ✅ Manual bank account entry (routing/account number)
- ✅ Stripe automatic verification
- ✅ One-time payments
- ✅ Monthly subscriptions
- ✅ Trial periods
- ✅ Auto-cancel after N billing cycles
- ✅ Fee calculation (2.9% + $0.30)
- ✅ Webhook-based subscription management

### Your Requirements

**Replace Stripe with Plaid + Dwolla:**
1. Keep custom form UX
2. Add Plaid Link for instant verification (preferred)
3. Keep manual entry as fallback
4. Use Dwolla for ACH transfers
5. Implement server-side subscriptions
6. Support auto-cancel after N months
7. Handle Dwolla webhooks
8. Sandbox-ready for testing

## What I Changed

### 1. Dependencies (`package.json`)

**Removed:**
```json
"stripe": "^19.3.1"
```

**Added:**
```json
"plaid": "^28.0.0",        // Bank verification
"dwolla-v2": "^4.1.0",     // ACH transfers
"node-cron": "^3.0.3"      // Subscription billing
```

### 2. Environment Variables (`.env`)

**Removed:**
```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
BASE_URL=http://localhost:4242
```

**Added:**
```env
# Plaid credentials
PLAID_CLIENT_ID=TODO_YOUR_PLAID_CLIENT_ID
PLAID_SECRET=TODO_YOUR_PLAID_SECRET
PLAID_ENV=sandbox

# Dwolla credentials
DWOLLA_APP_KEY=TODO_YOUR_DWOLLA_APP_KEY
DWOLLA_APP_SECRET=TODO_YOUR_DWOLLA_APP_SECRET
DWOLLA_ENV=sandbox

# App config
APP_BASE_URL=http://localhost:4242
PORT=4242
```

### 3. Backend (`server.js`)

**Complete rewrite with:**

#### Initialization:
```javascript
// Plaid SDK initialization
const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');
const plaidClient = new PlaidApi(plaidConfig);

// Dwolla SDK initialization
const dwolla = require('dwolla-v2');
const dwollaClient = new dwolla.Client({
  key: DWOLLA_KEY,
  secret: DWOLLA_SECRET,
  environment: DWOLLA_ENV,
});
```

#### New API Endpoints:

1. **`POST /api/create-plaid-link-token`**
   - Creates Plaid Link token for frontend
   - Replaces: Stripe publishable key usage
   
2. **`POST /api/exchange-plaid-token`**
   - Exchanges Plaid public_token → access_token
   - Creates processor_token for Dwolla
   - Creates Dwolla customer
   - Creates Dwolla funding source
   - Replaces: `/api/process-manual-payment` (Stripe)

3. **`POST /api/create-dwolla-customer`**
   - Creates Dwolla customer (manual fallback)
   - Replaces: `stripe.customers.create()`

4. **`POST /api/create-dwolla-funding-source`**
   - Creates funding source with manual bank details
   - Replaces: Stripe PaymentMethod creation

5. **`POST /api/create-subscription`**
   - Creates custom subscription record
   - Initiates first Dwolla transfer
   - Replaces: `stripe.subscriptions.create()`

6. **`POST /webhooks/dwolla`**
   - Handles Dwolla webhook events:
     - `customer_funding_source_verified`
     - `customer_transfer_completed`
     - `customer_transfer_failed`
   - Updates subscription state
   - Auto-cancels when billing cycle limit reached
   - Replaces: `/webhook` (Stripe)

#### In-Memory Data Stores:
```javascript
const dwollaCustomers = new Map();    // email → customerUrl
const plaidTokens = new Map();         // customerId → {accessToken, accountId}
const subscriptions = new Map();       // subscriptionId → subscription object
const fundingSources = new Map();      // customerId → funding source info
```

**Note:** Replace with database (PostgreSQL/MongoDB) in production

#### Subscription Logic:
```javascript
// Cron job runs every hour
cron.schedule('0 * * * *', async () => {
  // Check each subscription
  // If nextBillingDate <= now, initiate transfer
  // Increment billingCycleCount
  // Auto-cancel if billingCycleCount >= cancellationMonths
});
```

#### Helper Functions:
- `calculateTotalAmount()` - Fee calculation (simplified, no Stripe fee)
- `generateSubscriptionId()` - Unique subscription IDs
- `retryWithBackoff()` - Retry logic for API calls (3 attempts)
- `getDwollaMasterAccount()` - Get your Dwolla account for receiving funds
- `initiateSubscriptionTransfer()` - Create Dwolla transfer

### 4. Frontend (`payment-form.html`)

**Complete rewrite with:**

#### SDK Change:
```html
<!-- Removed Stripe.js -->
<script src="https://js.stripe.com/v3/"></script>

<!-- Added Plaid Link -->
<script src="https://cdn.plaid.com/link/v2/stable/link-initialize.js"></script>
```

#### New UI Elements:

1. **Payment Method Selector:**
   - 🏦 Instant Verification (Plaid) - **Recommended**
   - ✍️ Manual Entry (fallback)

2. **Plaid Link Section:**
   - Name/email inputs
   - "Connect Your Bank Account" button
   - Bank connected status display
   - Secured by Plaid badge

3. **Manual Entry Section:**
   - Account holder name
   - Routing number (9 digits)
   - Account number
   - Account type (checking/savings)
   - Email
   - Warning about micro-deposit verification

#### JavaScript Flow:

**Plaid Link Initialization:**
```javascript
// Get link token from backend
const response = await fetch('/api/create-plaid-link-token');
const { linkToken } = await response.json();

// Initialize Plaid Link
const handler = Plaid.create({
  token: linkToken,
  onSuccess: async (public_token, metadata) => {
    // Store bank account data
    bankAccountData = {
      publicToken: public_token,
      accountId: metadata.account_id,
      accountName: metadata.account.name,
      institutionName: metadata.institution.name,
    };
    // Show connected status
    showBankConnected(metadata.institution.name);
  }
});
```

**Payment Submission (Plaid):**
```javascript
// Exchange Plaid token for Dwolla funding source
const exchangeResponse = await fetch('/api/exchange-plaid-token', {
  method: 'POST',
  body: JSON.stringify({
    publicToken: bankAccountData.publicToken,
    accountId: bankAccountData.accountId,
    email, name, proposalId
  })
});

// Create subscription
const subscriptionResponse = await fetch('/api/create-subscription', {
  method: 'POST',
  body: JSON.stringify({
    proposalId,
    customerId: exchangeResult.customerId,
    fundingSourceId: exchangeResult.fundingSourceId
  })
});
```

**Payment Submission (Manual):**
```javascript
// Create Dwolla customer
const customerResponse = await fetch('/api/create-dwolla-customer', {
  method: 'POST',
  body: JSON.stringify({ email, firstName, lastName })
});

// Create funding source
const fundingSourceResponse = await fetch('/api/create-dwolla-funding-source', {
  method: 'POST',
  body: JSON.stringify({
    customerId, routingNumber, accountNumber, accountType, name
  })
});

// Create subscription (if verified)
if (fundingSourceResult.verified) {
  const subscriptionResponse = await fetch('/api/create-subscription', ...);
}
```

### 5. Documentation

**Created:**
1. `MIGRATION_GUIDE.md` - Complete migration documentation
2. `TESTING_GUIDE.md` - Testing procedures and examples

**Backed Up:**
1. `server.js.stripe-backup` - Original Stripe server
2. `payment-form.html.stripe-backup` - Original Stripe frontend

## Key Differences: Stripe vs Plaid+Dwolla

| Aspect | Stripe | Plaid + Dwolla |
|--------|--------|----------------|
| **Bank Verification** | Automatic micro-deposits | Plaid instant or Dwolla micro-deposits |
| **Payment Processing** | Stripe Checkout | Dwolla ACH transfers |
| **Subscriptions** | Built-in subscription objects | Custom server-side logic |
| **Fee Structure** | 2.9% + $0.30 | Dwolla: $0.50/transfer (sandbox: free) |
| **Verification Time** | 1-2 business days | Plaid: Instant, Manual: 1-2 days |
| **SDK** | Stripe.js | Plaid Link |
| **Webhooks** | Stripe webhooks | Dwolla webhooks |
| **Test Environment** | Stripe test mode | Plaid sandbox + Dwolla sandbox |

## Flow Comparison

### Before (Stripe):
```
1. Customer enters bank details manually
2. Stripe.js creates PaymentMethod
3. Backend creates SetupIntent
4. Frontend confirms with Stripe
5. Stripe verifies (micro-deposits)
6. Backend creates Subscription
7. Stripe handles recurring billing
8. Webhook tracks cycles
```

### After (Plaid + Dwolla):
```
1. Customer clicks "Connect Bank" (Plaid Link)
2. Plaid verifies instantly
3. Backend exchanges token
4. Backend creates Dwolla customer
5. Backend creates Dwolla funding source (verified)
6. Backend creates subscription record
7. Backend initiates first transfer
8. Cron job handles recurring billing
9. Webhook updates subscription status
```

## What Stayed the Same

- ✅ Proposal data structure (`proposals.js`)
- ✅ Proposal display pages (`/p/:id`)
- ✅ Payment form pages (`/pay/:id`)
- ✅ Custom form design and styling
- ✅ Authorization checkbox
- ✅ One-time and subscription support
- ✅ Trial periods
- ✅ Auto-cancel after N months
- ✅ Success/error messaging
- ✅ Vercel deployment compatibility

## What's Better

### Advantages of Plaid + Dwolla:

1. **Instant Verification**: Plaid verifies bank accounts instantly (no waiting for micro-deposits)
2. **Better UX**: Plaid Link provides trusted bank login interface
3. **Lower Fees**: Dwolla charges flat fee (not percentage-based)
4. **More Control**: Custom subscription logic, not locked into provider's system
5. **Flexibility**: Can switch payment processors without changing front-end flow
6. **ACH Focus**: Specialized for bank transfers, not general payments

### Potential Challenges:

1. **Custom Subscription Logic**: You manage the billing schedule (not automatic)
2. **Persistence**: Need to add database for production (currently in-memory)
3. **Two Providers**: Manage both Plaid and Dwolla accounts
4. **Webhook Complexity**: More events to handle than Stripe

## Next Steps for Production

1. **Get Credentials**:
   - Sign up for Plaid: https://dashboard.plaid.com/signup
   - Sign up for Dwolla: https://accounts-sandbox.dwolla.com/sign-up
   - Update `.env` with your sandbox credentials

2. **Install & Test**:
   ```bash
   npm install
   npm start
   ```

3. **Test Flows**:
   - Plaid Link connection
   - Manual entry
   - Subscription creation
   - Webhook handling (with ngrok)

4. **Add Database**:
   - Replace in-memory Maps with PostgreSQL/MongoDB
   - Store subscriptions, customers, funding sources

5. **Production Preparation**:
   - Switch to production credentials
   - Add webhook signature verification
   - Enable HTTPS
   - Add error monitoring (Sentry)
   - Add logging (Winston)

6. **Deploy**:
   - Same Vercel deployment works
   - Configure webhook URLs in Dwolla dashboard
   - Monitor transfers in Dwolla dashboard

## Files Summary

### Modified:
- ✅ `package.json` - New dependencies
- ✅ `.env` - New credentials
- ✅ `server.js` - Complete Plaid+Dwolla integration
- ✅ `payment-form.html` - Plaid Link UI

### Created:
- ✅ `MIGRATION_GUIDE.md` - This document
- ✅ `TESTING_GUIDE.md` - Testing procedures
- ✅ `server.js.stripe-backup` - Original backup
- ✅ `payment-form.html.stripe-backup` - Original backup

### Unchanged:
- ✅ `proposals.js` - Proposal data
- ✅ `proposal-details.html` - Proposal display page
- ✅ `README.md` - (consider updating)
- ✅ `vercel.json` - Deployment config
- ✅ `public/` - Static assets

---

**Migration Status: ✅ COMPLETE**

The system is now ready for testing with Plaid and Dwolla sandbox credentials. All Stripe code has been removed and replaced with Plaid + Dwolla integration while maintaining the same user-facing features and proposal structure.
