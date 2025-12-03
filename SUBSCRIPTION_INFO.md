# Stripe Subscription System - How It Works

## ✅ **Fixed Issues**
1. **Amount Display**: Fixed $5.00 showing as $500 in Stripe (was multiplying by 100 twice)
2. **Form Height**: Reduced padding/spacing so form fits on screen without scrolling

---

## 💳 **Subscription Features**

### **Auto-Charging**
- ✅ **YES** - Stripe automatically charges the customer's card every month
- Billing happens on the same day each month (e.g., if subscribed on Jan 15, charges on Feb 15, Mar 15, etc.)
- Customer receives email receipts automatically

### **Auto-Cancel After X Months**
- ✅ **YES** - Fully implemented using Stripe's `cancel_at` parameter
- When creating subscription, code calculates cancellation date:
  ```javascript
  if (proposal.cancellationMonths > 0) {
    const cancelAt = new Date();
    cancelAt.setMonth(cancelAt.getMonth() + proposal.cancellationMonths);
    subscriptionData.cancel_at = Math.floor(cancelAt.getTime() / 1000);
  }
  ```

---

## 📋 **Proposal Examples**

### **1-Month Subscription (Ivan)**
```javascript
{
  id: "ivan-001",
  recurring: true,
  cancellationMonths: 1  // Auto-cancels after 1 month
}
```
- Customer charged once
- Subscription cancels automatically after 1 month
- No further charges

### **4-Month Subscription (John)**
```javascript
{
  id: "client-4months",
  recurring: true,
  cancellationMonths: 4  // Auto-cancels after 4 months
}
```
- Customer charged monthly for 4 months
- Total: 4 payments
- Cancels automatically after month 4

### **Unlimited Subscription (Alex)**
```javascript
{
  id: "client-unlimited",
  recurring: true,
  cancellationMonths: 0  // 0 = infinite, never auto-cancels
}
```
- Customer charged monthly forever
- Must manually cancel in Stripe Dashboard or via API

### **One-Time Payment (Olya, Petro)**
```javascript
{
  id: "olya-002",
  recurring: false  // Not a subscription
}
```
- Single charge only
- No recurring billing

---

## 🔄 **What Happens Each Month**

1. **Stripe automatically charges** the saved payment method
2. **Invoice created** and sent to customer email
3. **Webhook fired** to your server (`invoice.payment_succeeded`)
4. If payment fails:
   - Stripe retries automatically (configurable in Dashboard)
   - `invoice.payment_failed` webhook fired
   - After all retries fail, subscription cancels

---

## 🛑 **Cancellation**

### **Auto-Cancel (Scheduled)**
- Set via `cancellationMonths` in proposal
- Stripe cancels automatically at end of final billing period
- Customer keeps access until cancellation date

### **Manual Cancel**
- Via Stripe Dashboard: Subscriptions → Select → Cancel
- Via API: `stripe.subscriptions.cancel(subscriptionId)`

---

## 🧪 **Testing**

### **Test Cards**
- **Success**: `4242 4242 4242 4242`
- **Declined**: `4000 0000 0000 0002`
- **Requires 3D Secure**: `4000 0025 0000 3155`

Use any future expiry (e.g., 12/34) and any 3-digit CVC.

### **Test Subscription Flow**
1. Go to http://localhost:4242/p/ivan-001
2. Enter test card
3. Complete payment
4. Check Stripe Dashboard → Subscriptions
5. Verify `cancel_at` date is set to 1 month from now

---

## 📊 **Monitoring**

### **View All Subscriptions**
```
GET http://localhost:4242/api/subscriptions
```

Returns:
```json
{
  "count": 2,
  "subscriptions": [
    {
      "subscriptionId": "sub_xxx",
      "customerId": "cus_xxx",
      "proposalId": "ivan-001",
      "amount": 1000,
      "status": "active",
      "nextBillingDate": "2026-01-28T...",
      "cancelAt": "2026-02-28T..."  // Auto-cancel date
    }
  ]
}
```

### **Stripe Dashboard**
- View all subscriptions: https://dashboard.stripe.com/test/subscriptions
- See payment history, retry attempts, cancellations
- Manually cancel or modify subscriptions

---

## ⚠️ **Important Notes**

1. **Webhooks**: Set up webhook endpoint in Stripe Dashboard for production:
   - URL: `https://yourdomain.com/webhooks/stripe`
   - Events: `payment_intent.succeeded`, `invoice.payment_failed`, `customer.subscription.deleted`

2. **Emails**: Stripe sends automatic emails for:
   - Payment receipts
   - Failed payments
   - Subscription cancellations

3. **Proration**: If subscription is modified mid-cycle, Stripe handles proration automatically

4. **Trial Periods**: Set `trialDays` in proposal for free trial before first charge
