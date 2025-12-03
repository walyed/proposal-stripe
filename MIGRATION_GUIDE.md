# Migration Complete: Stripe → Plaid + Dwolla

## ✅ What Changed

Your payment system has been successfully migrated from **Stripe** to **Plaid + Dwolla**:

- **Plaid**: Handles instant bank account verification via Plaid Link
- **Dwolla**: Processes ACH transfers and manages subscriptions
- **Custom subscriptions**: Server-side subscription logic with auto-cancellation

## 📦 New Dependencies

### Installed Packages
```json
{
  "plaid": "^28.0.0",       // Plaid SDK for bank verification
  "dwolla-v2": "^4.1.0",    // Dwolla SDK for ACH transfers
  "node-cron": "^3.0.3"     // Cron jobs for subscription billing
}
```

### Removed Packages
- ❌ `stripe`: No longer needed

## 🔑 Environment Variables

### Required (Update your `.env` file):

```env
# Plaid Configuration (Sandbox)
# Sign up at: https://dashboard.plaid.com/signup
# Get keys from: https://dashboard.plaid.com/team/keys
PLAID_CLIENT_ID=your_plaid_client_id_here
PLAID_SECRET=your_plaid_secret_here
PLAID_ENV=sandbox

# Dwolla Configuration (Sandbox)
# Sign up at: https://accounts-sandbox.dwolla.com/sign-up
# Get keys from: https://dashboard-sandbox.dwolla.com/applications
DWOLLA_APP_KEY=your_dwolla_app_key_here
DWOLLA_APP_SECRET=your_dwolla_app_secret_here
DWOLLA_ENV=sandbox

# Application Configuration
APP_BASE_URL=http://localhost:4242
PORT=4242
```

### Old Variables (Removed):
- ❌ `STRIPE_SECRET_KEY`
- ❌ `STRIPE_PUBLISHABLE_KEY`

## 🚀 Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Sandbox Credentials

#### Get Plaid Credentials:
1. Sign up at https://dashboard.plaid.com/signup
2. Navigate to **Team Settings** → **Keys**
3. Copy **client_id** and **secret** (sandbox)
4. Update `.env` with your credentials

#### Get Dwolla Credentials:
1. Sign up at https://accounts-sandbox.dwolla.com/sign-up
2. Create an application at https://dashboard-sandbox.dwolla.com/applications
3. Copy **Key** and **Secret**
4. Update `.env` with your credentials

### 3. Start the Server

```bash
npm start
```

Server will run on: http://localhost:4242

## 🔄 How It Works Now

### User Flow (Plaid - Recommended):

1. **Customer visits payment page** → `/pay/{proposal-id}`
2. **Clicks "Connect Your Bank Account"** → Plaid Link opens
3. **Selects bank and logs in** → Plaid verifies instantly
4. **Backend receives public_token** → Exchanges for access_token
5. **Creates Dwolla funding source** → Instantly verified via Plaid
6. **Creates subscription** → Initiates first ACH transfer
7. **Done!** → Customer sees success message

### User Flow (Manual Entry - Fallback):

1. **Customer visits payment page** → `/pay/{proposal-id}`
2. **Selects "Manual Entry"** → Enters bank details
3. **Backend creates Dwolla customer** → Creates funding source
4. **Micro-deposit verification** → In sandbox: instant, Production: 1-2 days
5. **Creates subscription** → After verification
6. **Done!** → Customer sees pending/success message

## 🏗️ Architecture Changes

### Frontend (`payment-form.html`)

**Before (Stripe):**
```javascript
// Load Stripe.js
const stripe = Stripe('pk_test_...');

// Create payment method
const { paymentMethod } = await stripe.createPaymentMethod({
  type: 'us_bank_account',
  us_bank_account: { ... }
});

// Confirm setup
await stripe.confirmUsBankAccountSetup(clientSecret);
```

**After (Plaid + Dwolla):**
```javascript
// Load Plaid Link
const handler = Plaid.create({
  token: linkToken,
  onSuccess: (public_token, metadata) => {
    // Send to backend for processing
    exchangePlaidToken(public_token, metadata.account_id);
  }
});

// Exchange token and create funding source
await fetch('/api/exchange-plaid-token', { ... });

// Create subscription
await fetch('/api/create-subscription', { ... });
```

### Backend (`server.js`)

**Before (Stripe):**
```javascript
// Stripe SDK
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Create customer + payment method
const customer = await stripe.customers.create({ ... });
const setupIntent = await stripe.setupIntents.create({ ... });
const subscription = await stripe.subscriptions.create({ ... });
```

**After (Plaid + Dwolla):**
```javascript
// Plaid + Dwolla SDKs
const { PlaidApi } = require('plaid');
const dwolla = require('dwolla-v2');

// Exchange Plaid token
const accessToken = await plaidClient.itemPublicTokenExchange({ ... });
const processorToken = await plaidClient.processorTokenCreate({ ... });

// Create Dwolla funding source
const customer = await dwollaClient.post('customers', { ... });
const fundingSource = await dwollaClient.post(`${customer}/funding-sources`, {
  plaidToken: processorToken
});

// Create subscription (custom logic)
const subscription = { id, customerId, fundingSourceId, ... };
subscriptions.set(subscriptionId, subscription);

// Initiate transfer
await dwollaClient.post('transfers', { ... });
```

## 📡 API Endpoints

### New Endpoints:

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/create-plaid-link-token` | Get Plaid Link token |
| POST | `/api/exchange-plaid-token` | Exchange Plaid token → Dwolla funding source |
| POST | `/api/create-dwolla-customer` | Create Dwolla customer (manual) |
| POST | `/api/create-dwolla-funding-source` | Create funding source (manual) |
| POST | `/api/create-subscription` | Create subscription + initiate transfer |
| POST | `/webhooks/dwolla` | Dwolla webhook handler |
| GET | `/api/subscriptions` | View all subscriptions (debug) |
| GET | `/api/customers` | View all customers (debug) |

### Removed Endpoints:
- ❌ `/api/process-manual-payment` (Stripe-specific)
- ❌ `/api/complete-subscription` (Stripe-specific)
- ❌ `/api/create-customer` (Stripe Checkout)
- ❌ `/webhook` (Stripe webhooks)

## 🧪 Testing in Sandbox

### Plaid Sandbox Testing:

1. **Test Credentials** (work with any bank):
   - Username: `user_good`
   - Password: `pass_good`
   - MFA: `1234` (if prompted)

2. **Test Banks**:
   - Select any bank from the list
   - All accounts are verified instantly in sandbox

3. **Docs**: https://plaid.com/docs/sandbox/test-credentials/

### Dwolla Sandbox Testing:

1. **Test Bank Accounts**:
   - Routing Number: `222222226`
   - Account Number: `123456789`
   - Type: Checking or Savings

2. **Transfer Simulation**:
   - All transfers process instantly in sandbox
   - Check status at: https://dashboard-sandbox.dwolla.com/

3. **Webhook Testing**:
   - Use ngrok to expose local server:
     ```bash
     ngrok http 4242
     ```
   - Configure webhook in Dwolla dashboard:
     `https://your-ngrok-url.ngrok.io/webhooks/dwolla`

4. **Docs**: https://developers.dwolla.com/docs/balance/test-funding-sources

### Test a Complete Flow:

```bash
# 1. Start server
npm start

# 2. Visit proposal page
open http://localhost:4242/p/ivan-001

# 3. Click "Pay" button

# 4. Click "Connect Your Bank Account"

# 5. In Plaid Link:
#    - Select any bank
#    - Username: user_good
#    - Password: pass_good
#    - Select any account

# 6. Fill in your name and email

# 7. Check authorization checkbox

# 8. Click "Complete Payment"

# 9. Check server logs for:
#    ✅ Plaid Link token created
#    ✅ Access token obtained
#    ✅ Processor token created
#    ✅ Dwolla customer created
#    ✅ Dwolla funding source created
#    ✅ Subscription created
#    ✅ Transfer initiated
```

## 📊 Subscription Management

### How Subscriptions Work:

1. **Creation**: `POST /api/create-subscription`
   - Creates in-memory subscription record
   - Initiates first transfer (if no trial)

2. **Billing Cycle**:
   - Cron job runs every hour
   - Checks subscriptions with `nextBillingDate <= now`
   - Initiates Dwolla transfer
   - Increments `billingCycleCount`

3. **Auto-Cancellation**:
   - When `billingCycleCount >= cancellationMonths`
   - Sets `status = 'cancelled'`
   - No more transfers initiated

4. **Webhook Updates**:
   - `customer_transfer_completed` → Update subscription status
   - `customer_transfer_failed` → Mark as `past_due`
   - `customer_funding_source_verified` → Update funding source status

### View Subscriptions:

```bash
# Get all active subscriptions
curl http://localhost:4242/api/subscriptions

# Response:
{
  "count": 1,
  "subscriptions": [
    {
      "id": "sub_abc123...",
      "proposalId": "ivan-001",
      "customerId": "customer-id",
      "fundingSourceId": "funding-id",
      "amount": 1000,
      "currency": "usd",
      "interval": "month",
      "recurring": true,
      "cancellationMonths": 1,
      "billingCycleCount": 0,
      "status": "active",
      "nextBillingDate": "2025-11-26T...",
      "createdAt": "2025-11-26T...",
      "metadata": { ... }
    }
  ]
}
```

## 🔒 Security Considerations

### ✅ Implemented:

- **Plaid security**: Bank credentials never touch your server
- **Dwolla security**: Processor tokens used for instant verification
- **Retry logic**: 3 attempts with exponential backoff
- **Correlation IDs**: For transfer idempotency
- **Environment validation**: Warns if credentials missing

### 🔜 TODO for Production:

1. **Webhook signature verification**:
   ```javascript
   // Verify Dwolla webhook signatures
   const signature = req.headers['x-request-signature-sha-256'];
   // Compare with computed HMAC
   ```

2. **Replace in-memory storage with database**:
   - PostgreSQL, MongoDB, etc.
   - Store: subscriptions, customers, funding sources

3. **Add rate limiting**:
   ```bash
   npm install express-rate-limit
   ```

4. **Add logging/monitoring**:
   ```bash
   npm install winston
   npm install @sentry/node
   ```

5. **HTTPS only** in production

6. **Input sanitization** (already basic validation present)

## 🚨 Common Issues & Solutions

### Issue: "Missing Plaid credentials"
**Solution**: Update `.env` with your Plaid `client_id` and `secret`

### Issue: "Missing Dwolla credentials"
**Solution**: Update `.env` with your Dwolla `app_key` and `app_secret`

### Issue: "Plaid Link not opening"
**Solution**: Check browser console, ensure Plaid SDK loaded correctly

### Issue: "Transfer failed"
**Solution**: 
- Check Dwolla dashboard for error details
- Verify funding source is verified
- Check balance (sandbox has unlimited balance)

### Issue: "Subscription not billing"
**Solution**: 
- Cron job runs hourly - wait or adjust schedule
- Check `nextBillingDate` is in the past
- Verify subscription `status === 'active'`

## 📝 Migration Checklist

- [x] Install Plaid and Dwolla SDKs
- [x] Update `.env` with new credentials
- [x] Replace Stripe code in `server.js`
- [x] Replace Stripe.js in `payment-form.html`
- [x] Implement Plaid Link flow
- [x] Implement Dwolla funding source creation
- [x] Implement subscription logic with auto-cancel
- [x] Implement Dwolla webhooks
- [x] Add cron job for recurring billing
- [x] Create README and documentation
- [ ] Test in sandbox environment
- [ ] Configure webhooks in Dwolla dashboard
- [ ] Replace in-memory storage with database (production)
- [ ] Add webhook signature verification (production)
- [ ] Switch to production credentials (when ready)

## 🔗 Useful Links

### Plaid:
- Dashboard: https://dashboard.plaid.com/
- Docs: https://plaid.com/docs/
- Sandbox Testing: https://plaid.com/docs/sandbox/test-credentials/
- Link Guide: https://plaid.com/docs/link/web/

### Dwolla:
- Sandbox Dashboard: https://dashboard-sandbox.dwolla.com/
- Production Dashboard: https://dashboard.dwolla.com/
- Docs: https://developers.dwolla.com/
- Webhooks: https://developers.dwolla.com/docs/balance/webhooks
- Test Funding Sources: https://developers.dwolla.com/docs/balance/test-funding-sources

### Support:
- Plaid Support: https://support.plaid.com/
- Dwolla Support: https://support.dwolla.com/

## 💡 Next Steps

1. **Get Sandbox Credentials**:
   - Sign up for Plaid and Dwolla sandbox accounts
   - Update `.env` with your credentials

2. **Test the Flow**:
   - Run `npm install && npm start`
   - Test Plaid Link connection
   - Test manual entry
   - Verify webhooks (using ngrok)

3. **Customize**:
   - Adjust subscription logic as needed
   - Add email notifications
   - Customize error messages

4. **Production Ready**:
   - Switch to production credentials
   - Set up database for persistence
   - Configure production webhooks
   - Enable HTTPS
   - Add monitoring and logging

---

**Questions?** Check the inline comments in `server.js` and `payment-form.html` for detailed explanations of each step.

**Backup:** Original Stripe files saved as:
- `server.js.stripe-backup`
- `payment-form.html.stripe-backup`
