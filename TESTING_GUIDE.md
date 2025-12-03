# Testing Guide - Plaid + Dwolla Integration

## Quick Start Testing

### Prerequisites

1. ✅ Node.js installed
2. ✅ Plaid sandbox credentials in `.env`
3. ✅ Dwolla sandbox credentials in `.env`

### Step-by-Step Test

#### 1. Install & Start

```bash
# Install dependencies
npm install

# Start server
npm start
```

You should see:
```
✅ Server running on http://localhost:4242

📋 Configuration:
   Plaid: sandbox ✅
   Dwolla: sandbox ✅
```

#### 2. Test Plaid Link Flow

```bash
# Open in browser
http://localhost:4242/p/ivan-001
```

**Steps**:
1. Click **"Оплатити"** (Pay) button
2. Ensure **"Instant Verification"** is selected (default)
3. Enter your name and email
4. Click **"Connect Your Bank Account"**
5. Plaid Link modal opens
6. Select any bank (e.g., "Chase")
7. Enter credentials:
   - Username: `user_good`
   - Password: `pass_good`
8. Select any account
9. Click "Continue"
10. Check authorization checkbox
11. Click **"Complete Payment"**

**Expected Result**:
- ✅ "Bank Account Connected" shown
- ✅ Green success message: "Subscription activated!"
- ✅ Button changes to "Subscription Active"

**Server Logs Should Show**:
```
📥 Create Plaid Link Token request
✅ Plaid Link token created
📥 Exchange Plaid Token request
🔄 Exchanging public token...
✅ Access token obtained, Item ID: ...
🔄 Creating processor token for Dwolla...
✅ Processor token created
🔄 Creating/getting Dwolla customer...
✅ Dwolla customer created: ...
🔄 Creating Dwolla funding source...
✅ Dwolla funding source created: ...
📥 Create Subscription request
✅ Subscription created: sub_...
💳 Initiating transfer for subscription sub_...
✅ Transfer initiated: ...
```

#### 3. Test Manual Entry Flow

```bash
# Open in browser
http://localhost:4242/p/olya-002
```

**Steps**:
1. Click **"Оплатити"** (Pay) button
2. Click **"✍️ Manual Entry"** tab
3. Enter:
   - Account Holder Name: `John Doe`
   - Routing Number: `222222226`
   - Account Number: `123456789`
   - Account Type: `Checking`
   - Email: `test@example.com`
4. Check authorization checkbox
5. Click **"Complete Payment"**

**Expected Result**:
- ⚠️ Orange message: "Bank account added successfully! Micro-deposit verification required..."
- Button shows "Verification Pending"

**Note**: In sandbox, you can simulate verification via Dwolla dashboard.

#### 4. Test Subscription Auto-Cancel

```bash
# Use the 1-month auto-cancel proposal
http://localhost:4242/p/ivan-001
```

This proposal has `cancellationMonths: 1`, so:
1. Complete payment (Plaid Link flow)
2. First transfer initiated immediately
3. Check subscription status:
   ```bash
   curl http://localhost:4242/api/subscriptions
   ```
4. Simulate webhook (transfer completed):
   - Subscription `billingCycleCount` increments to 1
   - Since `cancellationMonths = 1`, status changes to `cancelled`

#### 5. Test Webhook Handling

**Using ngrok** (recommended for local testing):

```bash
# Install ngrok
# Windows: choco install ngrok
# Mac: brew install ngrok

# Expose local server
ngrok http 4242

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)
```

**Configure in Dwolla Dashboard**:
1. Go to https://dashboard-sandbox.dwolla.com/applications
2. Select your application
3. Go to **Webhooks** tab
4. Add webhook URL: `https://abc123.ngrok.io/webhooks/dwolla`
5. Subscribe to events:
   - `customer_funding_source_verified`
   - `customer_transfer_completed`
   - `customer_transfer_failed`

**Test Webhook**:
1. Complete a payment (triggers transfer)
2. Watch ngrok terminal for incoming webhook
3. Check server logs:
   ```
   📥 Dwolla Webhook received
   📨 Event type: customer_transfer_created
   📨 Event ID: ...
   ```

#### 6. Verify in Dwolla Dashboard

```bash
# Open Dwolla sandbox dashboard
https://dashboard-sandbox.dwolla.com/
```

Check:
- **Customers**: See created customers
- **Funding Sources**: See linked bank accounts
- **Transfers**: See ACH transfers

#### 7. Test Error Handling

**Test: Missing credentials**
```bash
# Comment out Plaid credentials in .env
# PLAID_CLIENT_ID=
# PLAID_SECRET=

npm start
```

Expected:
```
❌ ERROR: Missing Plaid credentials in .env file
   Please set PLAID_CLIENT_ID and PLAID_SECRET
```

**Test: Invalid Plaid token**
- Try to submit payment without connecting bank
- Expected: "Please connect your bank account first"

**Test: Invalid routing number**
- Enter routing number: `12345` (only 5 digits)
- Expected: "Routing number must be exactly 9 digits"

## API Testing with cURL

### Get Plaid Link Token

```bash
curl -X POST http://localhost:4242/api/create-plaid-link-token \
  -H "Content-Type: application/json" \
  -d '{"userId":"test-user-123"}'
```

Expected:
```json
{
  "success": true,
  "linkToken": "link-sandbox-..."
}
```

### Create Dwolla Customer

```bash
curl -X POST http://localhost:4242/api/create-dwolla-customer \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

Expected:
```json
{
  "success": true,
  "customerId": "...",
  "customerUrl": "https://api-sandbox.dwolla.com/customers/...",
  "existing": false
}
```

### Create Manual Funding Source

```bash
curl -X POST http://localhost:4242/api/create-dwolla-funding-source \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "YOUR_CUSTOMER_ID",
    "routingNumber": "222222226",
    "accountNumber": "123456789",
    "accountType": "checking",
    "name": "My Checking Account"
  }'
```

Expected:
```json
{
  "success": true,
  "fundingSourceId": "...",
  "verified": false,
  "message": "Funding source created. Micro-deposit verification required."
}
```

### View All Subscriptions

```bash
curl http://localhost:4242/api/subscriptions
```

Expected:
```json
{
  "count": 1,
  "subscriptions": [
    {
      "id": "sub_...",
      "proposalId": "ivan-001",
      "customerId": "...",
      "fundingSourceId": "...",
      "amount": 1000,
      "currency": "usd",
      "interval": "month",
      "recurring": true,
      "cancellationMonths": 1,
      "billingCycleCount": 0,
      "status": "active",
      "nextBillingDate": "2025-11-26T...",
      "metadata": {
        "clientName": "Іван",
        "title": "Підтримка сайту (1 місяць, без продовження)"
      }
    }
  ]
}
```

### View All Customers

```bash
curl http://localhost:4242/api/customers
```

Expected:
```json
{
  "count": 1,
  "customers": [
    {
      "email": "test@example.com",
      "customerId": "..."
    }
  ]
}
```

## Performance Testing

### Subscription Billing Cron Job

The cron job runs **every hour**. To test immediately:

**Option 1: Manually trigger** (add to server.js temporarily):
```javascript
// Add this endpoint for testing
app.post('/api/test-billing', async (req, res) => {
  // Run the billing check manually
  // ... billing logic from cron job
});
```

**Option 2: Adjust cron schedule**:
```javascript
// Change in server.js:
cron.schedule('* * * * *', async () => {  // Every minute
  console.log('⏰ Running subscription billing check...');
  // ...
});
```

**Option 3: Simulate past billing date**:
```javascript
// When creating subscription, set nextBillingDate to past:
const nextBillingDate = new Date();
nextBillingDate.setMinutes(nextBillingDate.getMinutes() - 1);
```

## Load Testing

### Simple Load Test

```bash
# Install autocannon
npm install -g autocannon

# Test link token creation
autocannon -c 10 -d 30 \
  -m POST \
  -H "Content-Type: application/json" \
  -b '{"userId":"test"}' \
  http://localhost:4242/api/create-plaid-link-token
```

### Expected Performance (Sandbox):
- Link token creation: ~200-500ms
- Token exchange: ~1-2s (multiple API calls)
- Subscription creation: ~500ms-1s
- Transfer initiation: ~500ms-1s

## Troubleshooting

### Issue: Plaid Link not opening

**Check**:
1. Browser console for errors
2. Plaid SDK loaded: `<script src="https://cdn.plaid.com/link/v2/stable/link-initialize.js"></script>`
3. Link token created successfully (check Network tab)

**Fix**:
```javascript
// Add error handler
plaidHandler = Plaid.create({
  token: plaidLinkToken,
  onSuccess: ...,
  onExit: (err, metadata) => {
    if (err) {
      console.error('Plaid error:', err);
      alert('Plaid error: ' + err.error_message);
    }
  }
});
```

### Issue: Transfer not initiated

**Check**:
1. Funding source is verified: `verified: true`
2. Customer exists in Dwolla
3. Dwolla master account accessible
4. Server logs for errors

**Fix**:
```bash
# Check Dwolla dashboard
https://dashboard-sandbox.dwolla.com/transfers

# Check subscription status
curl http://localhost:4242/api/subscriptions
```

### Issue: Webhook not received

**Check**:
1. ngrok is running
2. Webhook URL configured in Dwolla dashboard
3. HTTPS (not HTTP)
4. Webhook events subscribed

**Fix**:
```bash
# Test webhook manually
curl -X POST http://localhost:4242/webhooks/dwolla \
  -H "Content-Type: application/json" \
  -d '{
    "id": "test-event",
    "topic": "customer_transfer_completed",
    "_links": {
      "resource": {
        "href": "https://api-sandbox.dwolla.com/transfers/test-transfer-id"
      }
    }
  }'
```

## Sandbox Limits

### Plaid Sandbox:
- ✅ Unlimited link token requests
- ✅ 100 items per day (resets daily)
- ✅ All test credentials work
- ✅ Instant verification

### Dwolla Sandbox:
- ✅ Unlimited customers
- ✅ Unlimited funding sources
- ✅ Unlimited transfers (simulated)
- ✅ Instant processing
- ⚠️ No real money transferred

## Next Steps After Testing

1. ✅ Verify all flows work
2. ✅ Check webhook handling
3. ✅ Test subscription auto-cancel
4. ✅ Test error cases
5. 🔜 Add database persistence
6. 🔜 Add email notifications
7. 🔜 Switch to production when ready

---

**Happy Testing! 🎉**

For issues, check:
- Server logs for detailed error messages
- Browser console for frontend errors
- Plaid/Dwolla dashboards for API errors
