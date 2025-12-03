# Stripe Webhook Setup Guide

## 🚨 Why Webhooks Are Critical

Webhooks notify your server when events happen in Stripe (payments, subscription renewals, cancellations, etc.). Without them:
- You won't know when monthly subscription charges succeed/fail
- Can't track when auto-cancellation happens
- Miss important events like chargebacks or disputes

---

## 🧪 Local Testing (Development)

### Step 1: Install Stripe CLI
Download from: https://stripe.com/docs/stripe-cli

Or use package manager:
```powershell
# Windows (with Scoop)
scoop bucket add stripe https://github.com/stripe/scoop-stripe-cli.git
scoop install stripe

# Or download installer from Stripe website
```

### Step 2: Login to Stripe CLI
```powershell
stripe login
```
This opens browser to authenticate.

### Step 3: Forward Webhooks to Localhost
```powershell
stripe listen --forward-to localhost:4242/webhooks/stripe
```

You'll see output like:
```
> Ready! Your webhook signing secret is whsec_xxxxxxxxxxxxx
```

### Step 4: Add Secret to .env
Copy the `whsec_xxxxxxxxxxxxx` and add to `.env`:
```
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxx
```

### Step 5: Restart Server
```powershell
npm start
```

### Step 6: Test
In another terminal:
```powershell
stripe trigger payment_intent.succeeded
```

Your server will log: `📥 Webhook received: payment_intent.succeeded`

---

## 🌐 Production Setup

### Step 1: Deploy Your Server
Deploy to Vercel, Heroku, Railway, or any hosting platform.
Example: `https://your-app.vercel.app`

### Step 2: Configure Webhook in Stripe Dashboard

1. Go to: https://dashboard.stripe.com/webhooks
2. Click **"Add endpoint"**
3. Enter your webhook URL:
   ```
   https://your-app.vercel.app/webhooks/stripe
   ```
4. Select events to listen for:
   - ✅ `payment_intent.succeeded`
   - ✅ `payment_intent.payment_failed`
   - ✅ `invoice.payment_succeeded`
   - ✅ `invoice.payment_failed`
   - ✅ `customer.subscription.deleted`
   - ✅ `customer.subscription.updated`
   - ✅ `charge.refunded`
   - ✅ `charge.dispute.created`

5. Click **"Add endpoint"**

### Step 3: Get Webhook Signing Secret

After creating endpoint, click on it and reveal the **Signing secret** (starts with `whsec_`).

### Step 4: Add to Production Environment Variables

In your hosting platform, add:
```
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxx
```

**Vercel**: Settings → Environment Variables  
**Heroku**: Settings → Config Vars  
**Railway**: Variables tab

### Step 5: Test Production Webhook

In Stripe Dashboard → Webhooks → Your endpoint → Click **"Send test webhook"**

---

## 📋 What Each Webhook Does

### `payment_intent.succeeded`
- **When**: One-time payment completed successfully
- **Use**: Send confirmation email, fulfill order, update database

### `invoice.payment_succeeded`
- **When**: Subscription payment (monthly charge) succeeded
- **Use**: Extend service access, send receipt, log payment

### `invoice.payment_failed`
- **When**: Subscription payment failed
- **Use**: Send dunning email, notify customer, suspend service

### `customer.subscription.deleted`
- **When**: Subscription cancelled (manual or auto-cancel)
- **Use**: Revoke access, send goodbye email, archive data

### `customer.subscription.updated`
- **When**: Subscription status changed (trial → active, active → past_due)
- **Use**: Update database, change user permissions

---

## 🧪 Testing Webhooks

### Test with Stripe CLI
```powershell
# Test single event
stripe trigger payment_intent.succeeded

# Test subscription created
stripe trigger customer.subscription.created

# Test failed payment
stripe trigger invoice.payment_failed
```

### Test with Real Card
1. Create subscription with test card `4242 4242 4242 4242`
2. Check server logs for webhook events
3. Verify in Stripe Dashboard → Webhooks → Recent deliveries

### Simulate Monthly Billing
Can't actually wait 1 month, so use Stripe CLI:
```powershell
# Create subscription
# Then immediately trigger next invoice
stripe subscriptions update sub_xxxxx --billing-cycle-anchor now
```

---

## 🔒 Security Best Practices

### 1. Always Verify Webhook Signature
Already implemented in server.js:
```javascript
const event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
```
This prevents attackers from sending fake webhooks.

### 2. Use Webhook Secret
Never hardcode - always use environment variable:
```javascript
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
```

### 3. Handle Idempotency
Webhooks can be sent multiple times. Use event IDs to prevent duplicate processing:
```javascript
const processedEvents = new Set();

if (processedEvents.has(event.id)) {
  return res.json({ received: true }); // Already processed
}
processedEvents.add(event.id);
```

### 4. Return 200 Quickly
Process webhook asynchronously:
```javascript
app.post('/webhooks/stripe', async (req, res) => {
  // Verify signature
  const event = stripe.webhooks.constructEvent(...);
  
  // Return 200 immediately
  res.json({ received: true });
  
  // Process event async (don't await)
  processWebhookAsync(event).catch(console.error);
});
```

---

## 🐛 Troubleshooting

### "Webhook signature verification failed"
- ✅ Check `STRIPE_WEBHOOK_SECRET` is set correctly in `.env`
- ✅ Make sure using `express.raw()` middleware for webhook route
- ✅ Restart server after adding secret

### "Webhook not receiving events"
- ✅ Check URL is publicly accessible (not localhost)
- ✅ Verify endpoint is enabled in Stripe Dashboard
- ✅ Check server logs for errors
- ✅ Test with "Send test webhook" in Dashboard

### "Events showing as failed"
- ✅ Server must return 200 status within 30 seconds
- ✅ Check server logs for errors
- ✅ View error details in Dashboard → Webhooks → Recent deliveries

---

## 📊 Monitoring

### View Webhook Logs
Stripe Dashboard → Developers → Webhooks → Select endpoint → Recent deliveries

Shows:
- Event type
- Timestamp
- Response status
- Response time
- Raw payload

### Retry Failed Webhooks
Stripe automatically retries failed webhooks for 72 hours with exponential backoff.

Manual retry: Click on failed event → "Resend event"

---

## ✅ Quick Start Commands

### Local Development
```powershell
# Terminal 1: Start Stripe listener
stripe listen --forward-to localhost:4242/webhooks/stripe

# Terminal 2: Start your server
npm start

# Terminal 3: Test webhook
stripe trigger invoice.payment_succeeded
```

### Check Webhook Status
```powershell
stripe webhooks list
```

---

## 🎯 Next Steps

1. ✅ Set up local webhook testing with Stripe CLI
2. ✅ Test all subscription flows (create, renew, cancel)
3. ✅ Add email notifications in webhook handlers
4. ✅ Store webhook events in database (replace in-memory storage)
5. ✅ Set up production webhooks when deploying
