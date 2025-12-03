/*
 * ============================================================================
 * PAYMENT PROPOSAL SYSTEM - STRIPE DEBIT CARD SUBSCRIPTIONS
 * ============================================================================
 */

require('dotenv').config();
const express = require("express");
const path = require("path");
const fs = require("fs");

// Load proposals dynamically
let proposals = require("./proposals");

// Validate Stripe keys
if (!process.env.STRIPE_SECRET_KEY) {
  console.error('❌ STRIPE_SECRET_KEY is not set in environment variables!');
  console.error('Please add it in Vercel dashboard: Settings → Environment Variables');
}

if (!process.env.STRIPE_PUBLISHABLE_KEY) {
  console.error('❌ STRIPE_PUBLISHABLE_KEY is not set in environment variables!');
}

// Stripe SDK
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const app = express();

// ============================================================================
// CONFIGURATION
// ============================================================================

const PORT = process.env.PORT || 4242;
const APP_BASE_URL = process.env.APP_BASE_URL || `http://localhost:${PORT}`;

// In-memory storage (replace with database in production)
const customers = new Map(); // email -> Stripe customer ID
const subscriptions = new Map(); // subscription ID -> details

// ============================================================================
// MIDDLEWARE
// ============================================================================

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function calculateAmount(proposal) {
  return proposal.amountNet; // Amount in cents
}

function getBillingNote(proposal) {
  // Use custom billing note if provided
  if (proposal.billingNote) {
    return proposal.billingNote;
  }
  
  // Otherwise, generate default note
  if (!proposal.recurring) {
    return 'One-time payment';
  }
  if (proposal.cancellationMonths > 0) {
    return `Monthly subscription for ${proposal.cancellationMonths} months`;
  }
  return 'Monthly subscription (recurring until cancelled)';
}

// ============================================================================
// ROUTES - PROPOSAL PAGES
// ============================================================================

// Proposal details page (shown first)
app.get('/p/:id', (req, res) => {
  const proposal = proposals.find(p => p.id === req.params.id);
  
  if (!proposal) {
    return res.status(404).send('Proposal not found');
  }

  let html = fs.readFileSync(path.join(__dirname, 'proposal-details.html'), 'utf8');
  
  const amount = calculateAmount(proposal);
  const billingNote = getBillingNote(proposal);
  
  // Replace placeholders
  html = html.replace(/{{PROPOSAL_ID}}/g, proposal.id);
  html = html.replace(/{{CLIENT_NAME_HEADER}}/g, proposal.clientName);
  html = html.replace(/{{PROPOSAL_TITLE}}/g, proposal.title);
  html = html.replace(/{{PROPOSAL_DESCRIPTION}}/g, proposal.description);
  html = html.replace(/{{AMOUNT}}/g, `$${(amount / 100).toFixed(2)}`);
  html = html.replace(/{{BILLING_NOTE}}/g, billingNote);
  html = html.replace(/{{TITLE}}/g, `Proposal - ${proposal.clientName}`);
  
  res.send(html);
});

// Payment form page (after clicking Pay)
app.get('/pay/:id', (req, res) => {
  const proposal = proposals.find(p => p.id === req.params.id);
  
  if (!proposal) {
    return res.status(404).send('Proposal not found');
  }

  let html = fs.readFileSync(path.join(__dirname, 'payment-form-stripe.html'), 'utf8');
  
  const amount = calculateAmount(proposal);
  const billingNote = getBillingNote(proposal);
  
  // Replace placeholders
  html = html.replace(/{{PROPOSAL_ID}}/g, proposal.id);
  html = html.replace(/{{CLIENT_NAME}}/g, proposal.clientName);
  html = html.replace(/{{PROPOSAL_TITLE}}/g, proposal.title);
  html = html.replace(/{{PROPOSAL_DESCRIPTION}}/g, proposal.description);
  html = html.replace(/{{AMOUNT}}/g, `$${(amount / 100).toFixed(2)}`);
  html = html.replace(/{{BILLING_NOTE}}/g, billingNote);
  html = html.replace(/{{IS_RECURRING}}/g, proposal.recurring ? 'true' : 'false');
  html = html.replace(/{{TITLE}}/g, `Payment - ${proposal.clientName}`);
  html = html.replace(/{{BACKGROUND_IMAGE}}/g, proposal.backgroundImage || '');
  html = html.replace(/{{STRIPE_PUBLISHABLE_KEY}}/g, process.env.STRIPE_PUBLISHABLE_KEY);
  
  res.send(html);
});

// ============================================================================
// API ENDPOINTS
// ============================================================================

/**
 * Create Payment Intent
 * For one-time or first subscription payment
 */
app.post('/api/create-payment-intent', async (req, res) => {
  try {
    const { proposalId, amount, email, name } = req.body;
    
    const proposal = proposals.find(p => p.id === proposalId);
    if (!proposal) {
      return res.status(404).json({ error: 'Proposal not found' });
    }

    // Use proposal amount (already in cents) instead of client-provided amount
    const amountInCents = proposal.amountNet;

    // Create or get customer
    let customerId = customers.get(email);
    
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: email,
        name: name,
        metadata: { proposalId: proposalId }
      });
      customerId = customer.id;
      customers.set(email, customerId);
      console.log('✅ Stripe customer created:', customerId);
    }

    // Create Payment Intent
    const paymentIntentParams = {
      amount: amountInCents,
      currency: 'usd',
      customer: customerId,
      payment_method_types: ['card'],
      metadata: {
        proposalId: proposalId,
        recurring: proposal.recurring.toString(),
      }
    };
    
    // Only add setup_future_usage if recurring
    if (proposal.recurring) {
      paymentIntentParams.setup_future_usage = 'off_session';
    }
    
    const paymentIntent = await stripe.paymentIntents.create(paymentIntentParams);

    console.log('✅ Payment Intent created:', paymentIntent.id);

    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      customerId: customerId
    });

  } catch (error) {
    console.error('❌ Error creating payment intent:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Create Subscription
 * For recurring monthly payments
 */
app.post('/api/create-subscription', async (req, res) => {
  try {
    const { proposalId, email, name, paymentMethodId } = req.body;
    
    const proposal = proposals.find(p => p.id === proposalId);
    if (!proposal) {
      return res.status(404).json({ error: 'Proposal not found' });
    }

    // Create or get customer
    let customerId = customers.get(email);
    
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: email,
        name: name,
        payment_method: paymentMethodId,
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
        metadata: { proposalId: proposalId }
      });
      customerId = customer.id;
      customers.set(email, customerId);
      console.log('✅ Stripe customer created:', customerId);
    } else {
      // Attach payment method to existing customer
      await stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId,
      });
      await stripe.customers.update(customerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });
    }

    // Create product if it doesn't exist
    const product = await stripe.products.create({
      name: proposal.title,
      description: proposal.description,
    });

    // Create price (monthly recurring)
    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: proposal.amountNet,
      currency: 'usd',
      recurring: {
        interval: 'month',
      },
    });

    // Create subscription
    const subscriptionData = {
      customer: customerId,
      items: [{ price: price.id }],
      metadata: {
        proposalId: proposalId,
        cancellationMonths: (proposal.cancellationMonths || 0).toString(),
        clientName: name,
        title: proposal.title,
        billingCycleCount: '0',
      },
      expand: ['latest_invoice.payment_intent'],
    };

    // Add trial period if specified
    if (proposal.trialDays && proposal.trialDays > 0) {
      subscriptionData.trial_period_days = proposal.trialDays;
    }

    const subscription = await stripe.subscriptions.create(subscriptionData);

    console.log('✅ Subscription created:', subscription.id);
    console.log(`   Duration: ${proposal.cancellationMonths || 'unlimited'} months`);

    // Store subscription
    const nextBillingTimestamp = subscription.current_period_end;
    const nextBillingDate = nextBillingTimestamp ? new Date(nextBillingTimestamp * 1000).toISOString() : null;
    
    subscriptions.set(subscription.id, {
      subscriptionId: subscription.id,
      customerId: customerId,
      proposalId: proposalId,
      amount: proposal.amountNet,
      status: subscription.status,
      createdAt: new Date().toISOString(),
      nextBillingDate: nextBillingDate,
      cancelAt: null, // Will be set by webhook after N billing cycles
      billingCycleCount: 0,
      cancellationMonths: proposal.cancellationMonths || 0,
      metadata: {
        clientName: name,
        title: proposal.title,
      }
    });

    // Get client secret from invoice payment intent
    const invoice = subscription.latest_invoice;
    let clientSecret = null;
    
    if (invoice && typeof invoice === 'object') {
      // If invoice is already paid, no client secret needed
      if (invoice.status === 'paid') {
        console.log('✅ Invoice already paid, no confirmation needed');
        clientSecret = 'paid'; // Mark as already paid
      } else if (invoice.payment_intent) {
        // If payment intent exists, get its client secret
        if (typeof invoice.payment_intent === 'string') {
          // Need to retrieve the full payment intent
          const pi = await stripe.paymentIntents.retrieve(invoice.payment_intent);
          clientSecret = pi.client_secret;
        } else {
          clientSecret = invoice.payment_intent.client_secret;
        }
      }
    }
    
    if (!clientSecret) {
      console.error('❌ No client secret and invoice not paid:', subscription);
      return res.status(500).json({ error: 'Failed to get payment confirmation' });
    }

    res.json({
      success: true,
      subscriptionId: subscription.id,
      clientSecret: clientSecret,
      status: subscription.status,
    });

  } catch (error) {
    console.error('❌ Error creating subscription:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get all subscriptions (for admin)
 */
app.get('/api/subscriptions', (req, res) => {
  const allSubscriptions = Array.from(subscriptions.values());
  res.json({
    count: allSubscriptions.length,
    subscriptions: allSubscriptions
  });
});

/**
 * Stripe Webhook Handler
 */
app.post('/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('❌ Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  console.log('📥 Webhook received:', event.type);

  // Handle the event
  switch (event.type) {
    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object;
      console.log('✅ Payment succeeded:', paymentIntent.id);
      break;

    case 'payment_intent.payment_failed':
      const failedPayment = event.data.object;
      console.log('❌ Payment failed:', failedPayment.id);
      break;

    case 'invoice.payment_succeeded':
      const invoice = event.data.object;
      console.log('✅ Invoice paid:', invoice.id);
      
      // Check if subscription should be auto-cancelled after N billing cycles
      if (invoice.subscription) {
        const subscription = await stripe.subscriptions.retrieve(invoice.subscription);
        const cancellationMonths = parseInt(subscription.metadata.cancellationMonths || '0');
        const currentCycle = parseInt(subscription.metadata.billingCycleCount || '0') + 1;
        
        // Update billing cycle count
        await stripe.subscriptions.update(subscription.id, {
          metadata: {
            ...subscription.metadata,
            billingCycleCount: currentCycle.toString(),
          }
        });
        
        // Cancel if reached the limit
        if (cancellationMonths > 0 && currentCycle >= cancellationMonths) {
          console.log(`🔔 Auto-cancelling subscription ${subscription.id} after ${currentCycle} billing cycles`);
          await stripe.subscriptions.cancel(subscription.id);
        }
      }
      break;

    case 'invoice.payment_failed':
      const failedInvoice = event.data.object;
      console.log('❌ Invoice payment failed:', failedInvoice.id);
      break;

    case 'customer.subscription.deleted':
      const deletedSub = event.data.object;
      console.log('🗑️ Subscription cancelled:', deletedSub.id);
      subscriptions.delete(deletedSub.id);
      break;

    case 'customer.subscription.updated':
      const updatedSub = event.data.object;
      console.log('🔄 Subscription updated:', updatedSub.id);
      if (subscriptions.has(updatedSub.id)) {
        const sub = subscriptions.get(updatedSub.id);
        sub.status = updatedSub.status;
        subscriptions.set(updatedSub.id, sub);
      }
      break;

    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  res.json({ received: true });
});

// ============================================================================
// ADMIN ROUTES
// ============================================================================

/**
 * Get all proposals
 */
app.get('/api/admin/proposals', (req, res) => {
  res.json({ success: true, proposals: proposals });
});

/**
 * Create new proposal
 */
app.post('/api/admin/proposals', (req, res) => {
  try {
    const newProposal = req.body;
    
    // Validate required fields
    if (!newProposal.id || !newProposal.clientName || !newProposal.title || !newProposal.amountNet) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Check if ID already exists
    if (proposals.find(p => p.id === newProposal.id)) {
      return res.status(400).json({ error: 'Proposal ID already exists' });
    }
    
    // Add to proposals array
    proposals.push(newProposal);
    
    // Try to write to proposals.js file (will fail on Vercel/read-only filesystems)
    try {
      const proposalsContent = `// proposals.js
// Тут ти просто додаєш/міняєш пропозали під клієнтів

module.exports = ${JSON.stringify(proposals, null, 2)};
`;
      
      fs.writeFileSync(path.join(__dirname, 'proposals.js'), proposalsContent, 'utf8');
      console.log('✅ Proposal saved to file:', newProposal.id);
    } catch (fsError) {
      // File write failed (expected on Vercel), but proposal is in memory
      console.log('⚠️ File write failed (read-only filesystem), proposal saved in memory only:', newProposal.id);
    }
    
    console.log('✅ Proposal created:', newProposal.id);
    res.json({ success: true, proposal: newProposal });
    
  } catch (error) {
    console.error('❌ Error creating proposal:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Delete proposal
 */
app.delete('/api/admin/proposals/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    const index = proposals.findIndex(p => p.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Proposal not found' });
    }
    
    // Remove from array
    proposals.splice(index, 1);
    
    // Try to write to proposals.js file (will fail on Vercel/read-only filesystems)
    try {
      const proposalsContent = `// proposals.js
// Тут ти просто додаєш/міняєш пропозали під клієнтів

module.exports = ${JSON.stringify(proposals, null, 2)};
`;
      
      fs.writeFileSync(path.join(__dirname, 'proposals.js'), proposalsContent, 'utf8');
      console.log('✅ Proposal deleted from file:', id);
    } catch (fsError) {
      // File write failed (expected on Vercel), but proposal is removed from memory
      console.log('⚠️ File write failed (read-only filesystem), proposal deleted from memory only:', id);
    }
    
    console.log('✅ Proposal deleted:', id);
    res.json({ success: true });
    
  } catch (error) {
    console.error('❌ Error deleting proposal:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get all customers
 */
app.get('/api/customers', (req, res) => {
  const customersList = Array.from(customers.entries()).map(([email, customerId]) => ({
    email,
    customerId
  }));
  
  res.json({
    success: true,
    count: customersList.length,
    customers: customersList
  });
});

/**
 * Admin dashboard page
 */
app.get('/admin', (req, res) => {
  const adminHtml = fs.readFileSync(path.join(__dirname, 'admin.html'), 'utf8');
  res.send(adminHtml);
});

// ============================================================================
// TEST ROUTES
// ============================================================================

app.get('/test', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    stripe: process.env.STRIPE_SECRET_KEY ? 'Configured ✅' : 'Not configured ❌',
    proposals: proposals.length,
  });
});

// ============================================================================
// START SERVER
// ============================================================================

app.listen(PORT, () => {
  console.log('\n✅ Server running on http://localhost:' + PORT);
  console.log('\n📋 Configuration:');
  console.log('   Stripe:', process.env.STRIPE_SECRET_KEY ? 'Configured ✅' : 'Not configured ❌');
  console.log('\n🔗 Available proposals:');
  proposals.forEach(p => {
    console.log(`   - ${p.clientName}: http://localhost:${PORT}/p/${p.id}`);
  });
  console.log('\n📚 API Endpoints:');
  console.log('   POST http://localhost:' + PORT + '/api/create-payment-intent');
  console.log('   POST http://localhost:' + PORT + '/api/create-subscription');
  console.log('   POST http://localhost:' + PORT + '/webhooks/stripe');
  console.log('   GET  http://localhost:' + PORT + '/api/subscriptions');
  console.log('\n🧪 Test endpoint:');
  console.log('   GET  http://localhost:' + PORT + '/test');
  console.log('\n');
});

// Export for Vercel serverless
module.exports = app;
